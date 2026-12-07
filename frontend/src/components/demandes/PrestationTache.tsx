/**
 * Prestation d'une tâche confiée à un prestataire, dans la fiche du service technique (version 0.25.0, étape 21 A,
 * point 1 ; cahier des charges EXT-01 à EXT-03). Lue par GET /api/taches/:id/prestation (services/prestations.js).
 * - Prestataire, marché ou contrat, contact, langue, adresse électronique.
 * - Référence du bon de commande ou du marché (lien avec 3P Procura, saisi à la main), coûts prévu et réel en euros
 *   (envoyés en centimes) ; modifiables tant que le serveur le permet (modifiable).
 * - Rapports du prestataire : liste, téléchargement, dépôt (PDF, JPEG, PNG), suppression confirmée.
 * - « Envoyer au prestataire » : fenêtre avec le destinataire, la langue, ce que porte le courriel, les photos à joindre
 *   (cases), un message facultatif ; en mode test, la fenêtre et le message de réussite disent que rien ne part.
 * - Envois faits : date, destinataire, nombre de photos, « simulé » en mode test.
 * - 0.25.0 (point 2, RGPD-11) : « Transmettre le nom et le téléphone du demandeur », décoché par défaut.
 * Le serveur refait tous les contrôles ; un refus s'affiche et la saisie reste (ERG-09). Rien n'est montré au demandeur
 * ni à l'ouvrier.
 */
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Form, Input, InputNumber, List, Modal, Popconfirm, Space, Tag, Typography, message } from 'antd';
import { DeleteOutlined, DownloadOutlined, MailOutlined, ShopOutlined, UploadOutlined } from '@ant-design/icons';
import api, { ApiError } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { instant } from '../../demandes';
import ZoneTexte from '../ZoneTexte';

interface Prestataire { id: number; nom: string; numero_entreprise: string | null; langue: 'fr' | 'nl'; contact_nom: string | null; telephone: string | null; courriel: string | null; reference_marche: string | null; is_active: 0 | 1 }
interface Rapport { id: number; nom: string; type: string; octets: number; created_at: string; auteur_prenom: string | null; auteur_nom: string | null }
interface Envoi { id: number; destinataire: string; langue: 'fr' | 'nl'; photos: number; message_donne: 0 | 1; demandeur_transmis?: 0 | 1; mode: 'test' | 'smtp'; created_at: string; auteur_prenom: string | null; auteur_nom: string | null }
interface PhotoPossible { source: 'piece' | 'tache'; id: number; nom: string; moment?: 'avant' | 'apres'; octets: number }
export interface Prestation {
  tache_id: number; prestataire: Prestataire | null; reference: string | null; cout_prevu_cents: number | null; cout_reel_cents: number | null;
  rapports: Rapport[]; envois: Envoi[]; photos: PhotoPossible[]; modifiable: 0 | 1; rapport_possible: 0 | 1; envoi_possible: 0 | 1;
  courriel_mode: 'test' | 'smtp'; rapports_max: number; photos_max: number;
}
interface SaisieCouts { reference?: string | null; cout_prevu?: number | null; cout_reel?: number | null }

const versCentimes = (v: number | null | undefined) => (v === null || v === undefined ? null : Math.round(v * 100));
const versEuros = (c: number | null) => (c === null ? null : c / 100);
const montant = (c: number | null, lang: string) => (c === null ? '—' : new Intl.NumberFormat(lang === 'nl' ? 'nl-BE' : 'fr-BE', { style: 'currency', currency: 'EUR' }).format(c / 100));
const taille = (o: number) => (o >= 1024 * 1024 ? `${(o / 1024 / 1024).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(o / 1024))} ko`);

export default function PrestationTache({ tacheId, version, onChange }: { tacheId: number; version: string; onChange: () => void }) {
  const { t, lang, hint } = useI18n();
  const [p, setP] = useState<Prestation | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [edition, setEdition] = useState(false);
  const [fenetre, setFenetre] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [texte, setTexte] = useState('');
  const [avecDemandeur, setAvecDemandeur] = useState(false);
  const [form] = Form.useForm<SaisieCouts>();
  const entree = useRef<HTMLInputElement>(null);

  const charger = () => api.get<Prestation>(`/taches/${tacheId}/prestation`).then(setP).catch((e) => setErreur(e instanceof ApiError ? e.message : t('common.error')));
  useEffect(() => { void charger(); }, [tacheId, version]);
  if (!p) return erreur ? <Alert type="error" showIcon message={erreur} /> : null;
  const pr = p.prestataire;
  if (!pr) return null;
  const echec = (e: unknown) => setErreur(e instanceof ApiError ? e.message : t('common.error'));

  const enregistrer = async (v: SaisieCouts) => {
    setEnvoi(true);
    setErreur(null);
    try {
      setP(await api.put<Prestation>(`/taches/${tacheId}/prestation`, { reference: v.reference?.trim() || null, cout_prevu_cents: versCentimes(v.cout_prevu), cout_reel_cents: versCentimes(v.cout_reel) }));
      message.success(t('common.saved'));
      setEdition(false);
      onChange();
    } catch (e) { echec(e); } finally { setEnvoi(false); }
  };
  const deposer = async (f: File | undefined) => {
    if (!f) return;
    setEnvoi(true);
    setErreur(null);
    try {
      await api.upload(`/taches/${tacheId}/rapports`, f, f.name);
      message.success(t('presta.rapport.depose'));
      await charger();
    } catch (e) { echec(e); } finally { setEnvoi(false); }
  };
  const supprimer = async (r: Rapport) => {
    setEnvoi(true);
    try { await api.del(`/taches/rapports/${r.id}`); await charger(); } catch (e) { echec(e); } finally { setEnvoi(false); }
  };
  const envoyer = async () => {
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await api.post<{ envoi: { mode: 'test' | 'smtp' }; prestation: Prestation }>(`/taches/${tacheId}/envoi-prestataire`, {
        photos: photos.map((k) => { const [source, id] = k.split(':'); return { source, id: Number(id) }; }), message: texte.trim() || null,
        demandeur: avecDemandeur ? 1 : 0,
      });
      setP(r.prestation);
      message.success(t(r.envoi.mode === 'test' ? 'presta.envoi.fait.test' : 'presta.envoi.fait'));
      setFenetre(false);
    } catch (e) { echec(e); } finally { setEnvoi(false); }
  };
  const nomPhoto = (x: PhotoPossible) => (x.source === 'tache' ? `${t(x.moment === 'apres' ? 'presta.envoi.photo.apres' : 'presta.envoi.photo.avant')} (${taille(x.octets)})` : `${x.nom} (${taille(x.octets)})`);

  return (
    <section className="tache-prestation" aria-label={t('presta.titre')} style={{ borderTop: '1px solid var(--ant-color-border-secondary, #f0f0f0)', paddingTop: 8 }}>
      <Typography.Text strong><ShopOutlined aria-hidden /> {`${t('presta.titre')} : ${pr.nom}`}</Typography.Text>
      {!pr.is_active && <Tag style={{ marginLeft: 8 }}>{t('tache.prestataire.inactif')}</Tag>}
      <Typography.Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 4, overflowWrap: 'anywhere' }}>
        {[pr.contact_nom, pr.telephone, pr.courriel, pr.reference_marche ? `${t('presta.marche')} ${pr.reference_marche}` : null].filter(Boolean).join(' · ')}
      </Typography.Paragraph>
      {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 8 }} />}
      {!edition && (
        <Space direction="vertical" size={2} style={{ width: '100%' }}>
          <Typography.Text style={{ fontSize: 13, overflowWrap: 'anywhere' }}>{`${t('presta.reference')} : ${p.reference || '—'}`}</Typography.Text>
          <Typography.Text style={{ fontSize: 13 }}>{`${t('presta.cout_prevu')} : ${montant(p.cout_prevu_cents, lang)} · ${t('presta.cout_reel')} : ${montant(p.cout_reel_cents, lang)}`}</Typography.Text>
        </Space>
      )}
      {edition && (
        <Form<SaisieCouts> form={form} layout="vertical" onFinish={enregistrer} requiredMark="optional" style={{ marginTop: 8 }}
          initialValues={{ reference: p.reference, cout_prevu: versEuros(p.cout_prevu_cents), cout_reel: versEuros(p.cout_reel_cents) }}>
          <Form.Item name="reference" label={t('presta.reference')} tooltip={hint('presta.reference')}>
            <Input maxLength={100} />
          </Form.Item>
          <Space wrap size={[16, 0]} align="start">
            <Form.Item name="cout_prevu" label={t('presta.cout_prevu')} tooltip={hint('presta.couts')}>
              <InputNumber min={0} max={10000000} step={0.01} precision={2} decimalSeparator="," addonAfter="€" style={{ width: 200, maxWidth: '100%' }} />
            </Form.Item>
            <Form.Item name="cout_reel" label={t('presta.cout_reel')} tooltip={hint('presta.couts')}>
              <InputNumber min={0} max={10000000} step={0.01} precision={2} decimalSeparator="," addonAfter="€" style={{ width: 200, maxWidth: '100%' }} />
            </Form.Item>
          </Space>
          <Space wrap>
            <Button type="primary" htmlType="submit" loading={envoi}>{t('common.save')}</Button>
            <Button onClick={() => setEdition(false)} disabled={envoi}>{t('common.cancel')}</Button>
          </Space>
        </Form>
      )}
      <Typography.Text strong style={{ display: 'block', fontSize: 13, marginTop: 8 }}>{t('presta.rapports')}</Typography.Text>
      <List<Rapport> size="small" dataSource={p.rapports} locale={{ emptyText: t('presta.rapports.aucun') }} className="tache-rapports"
        renderItem={(r) => (
          <List.Item style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a href={`/api/taches/rapports/${r.id}/fichier`} style={{ overflowWrap: 'anywhere', flex: 1, minWidth: 0 }}>
              <DownloadOutlined aria-hidden /> {`${r.nom} (${taille(r.octets)}) · ${instant(r.created_at)}`}
            </a>
            {p.modifiable === 1 && (
              <Popconfirm title={t('presta.rapport.supprimer.confirmer')} okText={t('presta.rapport.supprimer')} cancelText={t('common.cancel')} onConfirm={() => supprimer(r)}>
                <Button size="small" danger icon={<DeleteOutlined aria-hidden />} disabled={envoi}>{t('presta.rapport.supprimer')}</Button>
              </Popconfirm>
            )}
          </List.Item>
        )} />
      {p.envois.length > 0 && (
        <>
          <Typography.Text strong style={{ display: 'block', fontSize: 13, marginTop: 8 }}>{t('presta.envois')}</Typography.Text>
          <List<Envoi> size="small" dataSource={p.envois} className="tache-envois"
            renderItem={(e) => (
              <List.Item>
                <Typography.Text style={{ fontSize: 13, overflowWrap: 'anywhere' }}>
                  <MailOutlined aria-hidden /> {[instant(e.created_at), e.destinataire, e.langue.toUpperCase(), t('presta.envoi.photos_n').replace('{n}', String(e.photos)),
                    `${e.auteur_prenom || ''} ${e.auteur_nom || ''}`.trim()].filter(Boolean).join(' · ')}
                </Typography.Text>
                {e.mode === 'test' && <Tag style={{ marginLeft: 8 }}>{t('presta.envoi.simule')}</Tag>}
              </List.Item>
            )} />
        </>
      )}
      {p.modifiable === 1 && !pr.courriel && <Alert type="info" showIcon message={t('presta.envoi.sans_courriel')} style={{ marginTop: 8 }} />}
      {p.modifiable === 1 && !pr.is_active && <Alert type="info" showIcon message={t('presta.envoi.inactif')} style={{ marginTop: 8 }} />}
      {p.modifiable === 1 && (
        <Space wrap size={8} style={{ marginTop: 8 }}>
          {p.envoi_possible === 1 && (
            <Button size="small" type="primary" icon={<MailOutlined aria-hidden />} disabled={envoi} className="presta-envoyer"
              onClick={() => { setErreur(null); setPhotos([]); setTexte(''); setAvecDemandeur(false); setFenetre(true); }}>{t('presta.envoyer')}</Button>
          )}
          {!edition && <Button size="small" disabled={envoi} onClick={() => { form.resetFields(); setEdition(true); }}>{t('common.edit')}</Button>}
          {p.rapport_possible === 1 && (
            <>
              <Button size="small" icon={<UploadOutlined aria-hidden />} loading={envoi} onClick={() => entree.current?.click()}>{t('presta.rapport.deposer')}</Button>
              <input ref={entree} type="file" accept="application/pdf,image/jpeg,image/png" hidden aria-hidden="true" tabIndex={-1} style={{ display: 'none' }}
                data-testid="rapport-fichier" onChange={(e) => { void deposer(e.target.files?.[0]); e.target.value = ''; }} />
            </>
          )}
        </Space>
      )}
      {p.rapport_possible === 1 && <Typography.Paragraph type="secondary" style={{ fontSize: 13, marginTop: 4, marginBottom: 0 }}>{t('presta.rapport.aide')}</Typography.Paragraph>}
      <Modal open={fenetre} title={t('presta.envoi.titre')} onCancel={() => setFenetre(false)} destroyOnHidden okText={t('presta.envoyer')} cancelText={t('common.cancel')}
        onOk={envoyer} okButtonProps={{ loading: envoi }}>
        {p.courriel_mode === 'test' && <Alert type="warning" showIcon message={t('presta.envoi.test')} style={{ marginBottom: 12 }} />}
        {erreur && fenetre && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
        <Typography.Paragraph style={{ overflowWrap: 'anywhere' }}>{`${t('presta.envoi.destinataire')} : ${pr.nom} <${pr.courriel || ''}>`}</Typography.Paragraph>
        <Typography.Paragraph>{`${t('presta.envoi.langue')} : ${pr.langue === 'nl' ? 'Nederlands' : 'Français'}`}</Typography.Paragraph>
        <Typography.Paragraph type="secondary" style={{ fontSize: 13 }}>{t('presta.envoi.contenu')}</Typography.Paragraph>
        <fieldset style={{ border: 0, padding: 0, margin: '0 0 12px' }}>
          <legend style={{ fontSize: 14, marginBottom: 4 }}>{t('presta.envoi.photos')}</legend>
          {p.photos.length ? (
            <Checkbox.Group value={photos} onChange={(v) => setPhotos((v as string[]).slice(0, p.photos_max))} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}
              options={p.photos.map((x) => ({ value: `${x.source}:${x.id}`, label: nomPhoto(x) }))} />
          ) : <Typography.Text type="secondary">{t('presta.envoi.photos.aucune')}</Typography.Text>}
        </fieldset>
        {/* 0.25.0 (point 2, RGPD-11) : le demandeur n'est transmis que si le gestionnaire le choisit ; décoché par défaut. */}
        <Checkbox checked={avecDemandeur} onChange={(e) => setAvecDemandeur(e.target.checked)} className="presta-demandeur" style={{ marginBottom: 4 }}>
          {t('presta.envoi.demandeur')}
        </Checkbox>
        <Typography.Paragraph type="secondary" style={{ fontSize: 13 }}>{t('presta.envoi.demandeur.aide')}</Typography.Paragraph>
        <label htmlFor={`presta-message-${tacheId}`} style={{ display: 'block', marginBottom: 4 }}>{t('presta.envoi.message')}</label>
        <ZoneTexte id={`presta-message-${tacheId}`} rows={3} maxLength={1000} showCount value={texte} onChange={(e) => setTexte(e.target.value)} />
      </Modal>
    </section>
  );
}
