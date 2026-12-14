/**
 * Sortie et retour du matériel prêté (0.31.0, étape 26, points 2 et 3 ; MAT-05, MAT-06 ; services/prets.js, règles 10 et
 * 11). Qui gère le matériel :
 *   - RemisePret : « Remettre le matériel » d'un prêt accordé : quantité sortie de chaque article (accordée par défaut),
 *     numéros des unités d'un article suivi à l'unité, nom de la personne qui reçoit, puis signature sur l'écran
 *     (facultative ; « Remettre sans signature ») ;
 *   - RetourPret : « Enregistrer le retour » d'un prêt remis : quantités manquante et abîmée (le reste revient complet),
 *     état de chaque unité, montant au barème calculé en direct (le serveur fait foi), demande de réparation de l'abîmé,
 *     remarque ; ensuite signature du retour et photos possibles depuis la fiche ;
 *   - SignaturePret : fenêtre « Faire signer » (nom, canevas) pour la remise ou le retour ;
 *   - BlocSortieRetour : sur la fiche du prêt, ce qui est sorti et revenu, le montant, les signatures, les photos du
 *     retour, la demande de logistique et le bon PDF (demandeur et qui gère).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Descriptions, Form, Grid, Image, Input, InputNumber, List, Modal, Popconfirm, Radio, Select, Space, Tag, Typography, message } from 'antd';
import { CameraOutlined, ClearOutlined, DeleteOutlined, EditOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import api, { ApiError } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { reduirePhoto } from '../../photo';
import { Canevas } from '../demandes/SignatureTache';
import BoutonBon from '../BoutonBon';
import { euros, moment, nomArticle, type Article, type LignePret, type Pret } from '../../materiel';

dayjs.extend(utc);
// Un Radio.Group nommé par aria-label porte role="radiogroup" (DV-145) ; le type d'Ant Design refuse role en propriété directe.
const GROUPE_RADIO = { role: 'radiogroup' } as Record<string, string>;
const local = (sql: string) => dayjs.utc(sql.replace(' ', 'T')).local();
const msg = (t: (k: string) => string, e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));

/** Fenêtre « Faire signer » de la remise ou du retour. */
export function SignaturePret({ pret, moment: m, nomPropose = '', ouvert, onFermer, onSigne }:
  { pret: Pret; moment: 'remise' | 'retour'; nomPropose?: string; ouvert: boolean; onFermer: () => void; onSigne: (p: Pret) => void }) {
  const { t, hint } = useI18n();
  const [nom, setNom] = useState(nomPropose);
  const [vide, setVide] = useState(true);
  const [effacer, setEffacer] = useState(0);
  const [envoi, setEnvoi] = useState(false);
  const zone = useRef<HTMLDivElement>(null);
  const surTrace = useCallback((v: boolean) => setVide(v), []);
  useEffect(() => { if (ouvert) setNom(nomPropose); }, [ouvert, nomPropose]);
  const enregistrer = async () => {
    const c = zone.current?.querySelector('canvas');
    if (!c || vide) { message.warning(t('signature.vide')); return; }
    setEnvoi(true);
    try {
      const p = await api.post<Pret>(`/prets/${pret.id}/signature`, { moment: m, signataire: nom.trim(), image: c.toDataURL('image/png') });
      message.success(t('signature.enregistree'));
      onSigne(p);
    } catch (e) { msg(t, e); } finally { setEnvoi(false); }
  };
  return (
    <Modal open={ouvert} onCancel={onFermer} destroyOnHidden width={460} title={t(`pret.signature.${m}`)} confirmLoading={envoi} onOk={enregistrer}
      okText={t('common.save')} cancelText={t('pret.signature.plus_tard')} okButtonProps={{ disabled: vide || nom.trim().length < 2, className: 'pret-signer' }}>
      <Typography.Paragraph type="secondary">{`${pret.numero} · ${t(`pret.signature.${m}.aide`)}`}</Typography.Paragraph>
      <Form layout="vertical" component="div">
        <Form.Item label={t('signature.nom')} tooltip={hint('pret.signataire')} htmlFor={`pret-signataire-${m}`} style={{ marginBottom: 12 }}>
          <Input id={`pret-signataire-${m}`} value={nom} onChange={(e) => setNom(e.target.value)} maxLength={120} autoComplete="off" />
        </Form.Item>
      </Form>
      <Typography.Paragraph style={{ marginBottom: 6 }}>{t('signature.consigne')}</Typography.Paragraph>
      <div ref={zone}><Canevas onTrace={surTrace} effacer={effacer} label={t('signature.zone')} /></div>
      <Button type="link" icon={<ClearOutlined aria-hidden />} onClick={() => setEffacer((n) => n + 1)} style={{ marginTop: 6 }}>{t('signature.effacer')}</Button>
    </Modal>
  );
}

interface Sortie { quantite: number; unites: number[] }

/** « Remettre le matériel » : quantités, unités, personne qui reçoit ; puis signature proposée. */
export function RemisePret({ pret, ouvert, onFermer, onFait }: { pret: Pret; ouvert: boolean; onFermer: () => void; onFait: (p: Pret) => void }) {
  const { t, lang, hint } = useI18n();
  const lignes = pret.lignes.filter((l) => (l.quantite_accordee ?? 0) > 0);
  const [sorties, setSorties] = useState<Record<number, Sortie>>({});
  const [unites, setUnites] = useState<Record<number, { value: number; label: string }[]>>({});
  const [remisA, setRemisA] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [signer, setSigner] = useState<Pret | null>(null);
  useEffect(() => {
    if (!ouvert) return;
    setSorties(Object.fromEntries(lignes.map((l) => [l.article_id, { quantite: l.quantite_accordee ?? 0, unites: [] }])));
    setRemisA(pret.beneficiaire === 'tiers' ? '' : [pret.demandeur.prenom, pret.demandeur.nom].filter(Boolean).join(' '));
    // Unités disponibles des articles suivis à l'unité : actives, ni hors service ni sorties.
    Promise.all(lignes.filter((l) => l.suivi === 'unite').map((l) => api.get<Article>(`/materiel/${l.article_id}`).then((a) => [l.article_id,
      a.unites.filter((u) => u.is_active === 1 && u.hors_service !== 1 && u.sortie !== 1).map((u) => ({ value: u.id, label: u.numero }))] as const)))
      .then((r) => setUnites(Object.fromEntries(r))).catch(() => setUnites({}));
  }, [ouvert, pret.id]);
  const maj = (id: number, x: Partial<Sortie>) => setSorties((s) => ({ ...s, [id]: { ...s[id], ...x } }));
  const unitesManquantes = lignes.some((l) => l.suivi === 'unite' && (sorties[l.article_id]?.unites.length ?? 0) !== (sorties[l.article_id]?.quantite ?? 0));
  const rien = !lignes.some((l) => (sorties[l.article_id]?.quantite ?? 0) > 0);
  const valider = async () => {
    setEnvoi(true);
    try {
      const p = await api.post<Pret>(`/prets/${pret.id}/remise`, { remis_a: remisA.trim(),
        lignes: lignes.map((l) => ({ article_id: l.article_id, quantite_sortie: sorties[l.article_id]?.quantite ?? 0, ...(l.suivi === 'unite' ? { unites: sorties[l.article_id]?.unites ?? [] } : {}) })) });
      message.success(t('pret.ok.remis').replace('{numero}', p.numero));
      onFait(p);
      setSigner(p);
    } catch (e) { msg(t, e); } finally { setEnvoi(false); }
  };
  return (
    <>
      <Modal open={ouvert && !signer} onCancel={onFermer} title={t('pret.remise.titre')} okText={t('pret.remettre')} confirmLoading={envoi} onOk={valider} destroyOnHidden
        okButtonProps={{ disabled: rien || unitesManquantes || remisA.trim().length < 2, className: 'pret-remise-ok' }}>
        <Typography.Paragraph>{`${pret.numero} · ${moment(pret.debut)} → ${moment(pret.fin)}`}</Typography.Paragraph>
        <Typography.Paragraph type="secondary">{t('pret.remise.aide')}</Typography.Paragraph>
        <List size="small" dataSource={lignes} className="pret-remise-lignes" renderItem={(l) => (
          <List.Item key={l.article_id}>
            <div style={{ width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontWeight: 600 }}>{nomArticle(l, lang)}</div>
                  <div style={{ fontSize: 13 }}>{t('pret.remise.accorde').replace('{n}', String(l.quantite_accordee ?? 0))}</div>
                </div>
                <InputNumber min={0} max={l.quantite_accordee ?? 0} precision={0} value={sorties[l.article_id]?.quantite ?? 0} style={{ width: 110 }}
                  aria-label={t('pret.sorti.pour').replace('{article}', nomArticle(l, lang))}
                  onChange={(q) => maj(l.article_id, { quantite: q ?? 0, unites: (sorties[l.article_id]?.unites ?? []).slice(0, q ?? 0) })} />
              </div>
              {l.suivi === 'unite' && (sorties[l.article_id]?.quantite ?? 0) > 0 && (
                <Select mode="multiple" style={{ width: '100%', marginTop: 6 }} className="pret-remise-unites" placeholder={t('pret.remise.unites')}
                  aria-label={t('pret.remise.unites.pour').replace('{article}', nomArticle(l, lang))} options={unites[l.article_id] || []}
                  value={sorties[l.article_id]?.unites ?? []} maxCount={sorties[l.article_id]?.quantite ?? 0} onChange={(v) => maj(l.article_id, { unites: v })} />
              )}
            </div>
          </List.Item>
        )} />
        <Form layout="vertical" component="div" style={{ marginTop: 12 }}>
          <Form.Item label={t('pret.champ.remis_a')} tooltip={hint('pret.remis_a')} htmlFor="pret-remis-a" style={{ marginBottom: 0 }}>
            <Input id="pret-remis-a" value={remisA} onChange={(e) => setRemisA(e.target.value)} maxLength={120} autoComplete="off" />
          </Form.Item>
        </Form>
        {unitesManquantes && <Typography.Paragraph type="danger" style={{ marginTop: 8 }}>{t('pret.remise.unites.manque')}</Typography.Paragraph>}
      </Modal>
      {signer && <SignaturePret pret={signer} moment="remise" nomPropose={remisA.trim()} ouvert onFermer={() => { setSigner(null); onFermer(); }}
        onSigne={(p) => { onFait(p); setSigner(null); onFermer(); }} />}
    </>
  );
}

interface Saisie { manquante: number; abimee: number; unites: Record<number, 'complet' | 'manquant' | 'abime'> }

/** Montant d'une ligne au barème (aperçu ; le serveur fait foi). */
function montantLigne(l: LignePret, s: Saisie | undefined) {
  if (!s) return { manq: 0, abim: 0, montant: 0, sansBareme: false };
  const etats = Object.values(s.unites);
  const manq = l.suivi === 'unite' ? etats.filter((e) => e === 'manquant').length : s.manquante;
  const abim = l.suivi === 'unite' ? etats.filter((e) => e === 'abime').length : s.abimee;
  return { manq, abim, montant: manq * (l.bareme_manque_cents ?? 0) + abim * (l.bareme_degat_cents ?? 0),
    sansBareme: (manq > 0 && l.bareme_manque_cents == null) || (abim > 0 && l.bareme_degat_cents == null) };
}

/** « Enregistrer le retour » : article par article, montant au barème, réparation, remarque. */
export function RetourPret({ pret, ouvert, onFermer, onFait }: { pret: Pret; ouvert: boolean; onFermer: () => void; onFait: (p: Pret) => void }) {
  const { t, lang, hint } = useI18n();
  const lignes = pret.lignes.filter((l) => (l.quantite_sortie ?? 0) > 0);
  const [saisies, setSaisies] = useState<Record<number, Saisie>>({});
  const [remarque, setRemarque] = useState('');
  const [reparation, setReparation] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [signer, setSigner] = useState<Pret | null>(null);
  useEffect(() => {
    if (!ouvert) return;
    setSaisies(Object.fromEntries(lignes.map((l) => [l.article_id, { manquante: 0, abimee: 0, unites: Object.fromEntries((l.unites || []).map((u) => [u.unite_id, 'complet'])) }])));
    setRemarque(''); setReparation(true);
  }, [ouvert, pret.id]);
  const maj = (id: number, x: Partial<Saisie>) => setSaisies((s) => ({ ...s, [id]: { ...s[id], ...x } }));
  const calculs = lignes.map((l) => ({ l, ...montantLigne(l, saisies[l.article_id]) }));
  const total = calculs.reduce((n, c) => n + c.montant, 0);
  const trop = calculs.some((c) => c.l.suivi !== 'unite' && c.manq + c.abim > (c.l.quantite_sortie ?? 0));
  const abime = calculs.some((c) => c.abim > 0);
  const valider = async () => {
    setEnvoi(true);
    try {
      const p = await api.post<Pret>(`/prets/${pret.id}/retour`, { remarque: remarque.trim() || null, reparation: reparation && abime ? 1 : 0,
        lignes: lignes.map((l) => (l.suivi === 'unite'
          ? { article_id: l.article_id, unites: Object.entries(saisies[l.article_id]?.unites || {}).map(([u, e]) => ({ unite_id: Number(u), etat: e })) }
          : { article_id: l.article_id, quantite_manquante: saisies[l.article_id]?.manquante ?? 0, quantite_abimee: saisies[l.article_id]?.abimee ?? 0 })) });
      message.success(t('pret.ok.rendu').replace('{numero}', p.numero));
      if (p.prets_touches && p.prets_touches.length) message.warning(t('pret.retour.touches').replace('{prets}', p.prets_touches.map((x) => x.numero).join(', ')), 8);
      if (p.reparation && !p.reparation.id) message.warning(t('pret.retour.reparation.impossible'), 8);
      onFait(p);
      setSigner(p);
    } catch (e) { msg(t, e); } finally { setEnvoi(false); }
  };
  return (
    <>
      <Modal open={ouvert && !signer} onCancel={onFermer} title={t('pret.retour.titre')} okText={t('pret.rendre')} confirmLoading={envoi} onOk={valider} destroyOnHidden width={560}
        okButtonProps={{ disabled: trop, className: 'pret-retour-ok' }}>
        <Typography.Paragraph>{`${pret.numero} · ${moment(pret.debut)} → ${moment(pret.fin)}`}</Typography.Paragraph>
        <Typography.Paragraph type="secondary">{t('pret.retour.aide')}</Typography.Paragraph>
        <List size="small" dataSource={calculs} className="pret-retour-lignes" renderItem={({ l, manq, abim, montant, sansBareme }) => (
          <List.Item key={l.article_id}>
            <div style={{ width: '100%' }}>
              <div style={{ fontWeight: 600 }}>{`${l.quantite_sortie} × ${nomArticle(l, lang)}`}</div>
              {l.suivi === 'unite' ? (
                <Space direction="vertical" size={4} style={{ width: '100%', marginTop: 4 }}>
                  {(l.unites || []).map((u) => (
                    <div key={u.unite_id} style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ minWidth: 60 }}>{u.numero}</span>
                      <Radio.Group size="small" optionType="button" value={saisies[l.article_id]?.unites[u.unite_id] ?? 'complet'}
                        aria-label={t('pret.retour.unite').replace('{numero}', u.numero)} {...GROUPE_RADIO}
                        onChange={(e) => maj(l.article_id, { unites: { ...(saisies[l.article_id]?.unites || {}), [u.unite_id]: e.target.value } })}
                        options={(['complet', 'manquant', 'abime'] as const).map((v) => ({ value: v, label: t(`pret.retour.etat.${v}`) }))} />
                    </div>
                  ))}
                </Space>
              ) : (
                <Space wrap size={12} style={{ marginTop: 4 }}>
                  <label>{t('pret.retour.manquante')}{' '}
                    <InputNumber className="pret-retour-manquante" min={0} max={l.quantite_sortie ?? 0} precision={0} value={saisies[l.article_id]?.manquante ?? 0} style={{ width: 90 }}
                      aria-label={t('pret.retour.manquante.pour').replace('{article}', nomArticle(l, lang))} onChange={(q) => maj(l.article_id, { manquante: q ?? 0 })} />
                  </label>
                  <label>{t('pret.retour.abimee')}{' '}
                    <InputNumber className="pret-retour-abimee" min={0} max={l.quantite_sortie ?? 0} precision={0} value={saisies[l.article_id]?.abimee ?? 0} style={{ width: 90 }}
                      aria-label={t('pret.retour.abimee.pour').replace('{article}', nomArticle(l, lang))} onChange={(q) => maj(l.article_id, { abimee: q ?? 0 })} />
                  </label>
                </Space>
              )}
              <div style={{ fontSize: 13, marginTop: 4 }}>
                {`${t('pret.retour.complet').replace('{n}', String(Math.max(0, (l.quantite_sortie ?? 0) - manq - abim)))}${manq || abim ? ` · ${t('pret.montant')} ${euros(montant)}` : ''}`}
                {sansBareme ? <Tag style={{ marginLeft: 6 }}>{t('pret.sans_bareme')}</Tag> : null}
              </div>
            </div>
          </List.Item>
        )} />
        {trop && <Typography.Paragraph type="danger">{t('pret.retour.trop')}</Typography.Paragraph>}
        <Typography.Paragraph strong className="pret-retour-total">{`${t('pret.total')} ${euros(total)}`}</Typography.Paragraph>
        {abime && <Checkbox checked={reparation} onChange={(e) => setReparation(e.target.checked)} className="pret-retour-reparation">{t('pret.retour.reparation')}</Checkbox>}
        <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>{t('pret.retour.hs')}</Typography.Paragraph>
        <Form layout="vertical" component="div">
          <Form.Item label={t('pret.champ.remarque_retour')} tooltip={hint('pret.remarque_retour')} htmlFor="pret-retour-remarque" style={{ marginBottom: 0 }}>
            <Input.TextArea id="pret-retour-remarque" value={remarque} onChange={(e) => setRemarque(e.target.value)} maxLength={1000} rows={2} />
          </Form.Item>
        </Form>
      </Modal>
      {signer && <SignaturePret pret={signer} moment="retour" ouvert onFermer={() => { setSigner(null); onFermer(); }}
        onSigne={(p) => { onFait(p); setSigner(null); onFermer(); }} />}
    </>
  );
}

/** Sur la fiche d'un prêt : sortie, retour, montant, signatures, photos, logistique, bon. */
export function BlocSortieRetour({ pret, gerer, onChange }: { pret: Pret; gerer: boolean; onChange: (p: Pret) => void }) {
  const { t, lang } = useI18n();
  // Téléphone : libellé au-dessus de la valeur (mobile:check, 0.31.0 : à 320 px, le nom d'un article long poussait la valeur hors du volet).
  const etroit = Grid.useBreakpoint().sm === false;
  const [signer, setSigner] = useState<'remise' | 'retour' | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const entree = useRef<HTMLInputElement>(null);
  const remis = pret.etat === 'remis' || pret.etat === 'rendu';
  const rendu = pret.etat === 'rendu';
  const deposer = async (f: File) => {
    setEnvoi(true);
    try {
      const blob = await reduirePhoto(f);
      onChange(await api.upload<Pret>(`/prets/${pret.id}/photos`, blob, 'photo.jpg'));
      message.success(t('pret.photo.ajoutee'));
    } catch (e) { msg(t, e); } finally { setEnvoi(false); if (entree.current) entree.current.value = ''; }
  };
  const supprimer = async (id: number) => {
    try { onChange(await api.del<Pret>(`/prets/photos/${id}`)); } catch (e) { msg(t, e); }
  };
  const ligneRetour = (l: LignePret) => {
    if (l.suivi === 'unite' && l.unites?.length) return l.unites.map((u) => `${u.numero} : ${t(`pret.retour.etat.${u.etat_retour || 'complet'}`)}`).join(', ');
    const manq = l.quantite_manquante ?? 0;
    const abim = l.quantite_abimee ?? 0;
    return [t('pret.retour.complet').replace('{n}', String((l.quantite_sortie ?? 0) - manq - abim)),
      manq ? `${manq} ${t('pret.retour.etat.manquant').toLowerCase()}` : null, abim ? `${abim} ${t('pret.retour.etat.abime').toLowerCase()}` : null].filter(Boolean).join(', ');
  };
  const signature = (m: 'remise' | 'retour') => {
    const s = pret.signatures?.[m];
    if (s) return `${t('signature.par')} ${s.signataire}, ${local(s.le).format('DD/MM/YYYY HH:mm')}`;
    return t('pret.signature.aucune');
  };
  const peutSigner = (m: 'remise' | 'retour') => gerer && ((m === 'remise' && pret.etat === 'remis') || (m === 'retour' && rendu));
  return (
    <section className="pret-sortie-retour" style={{ marginTop: 16 }}>
      <Space wrap style={{ marginBottom: 8 }}>
        <BoutonBon chemin={`/prets/${pret.id}/bon`} libelle={t(rendu ? 'pret.bon.retour' : 'pret.bon')} size="small" className="pret-bon" />
        {pret.logistique ? <Tag color="blue" className="pret-logistique">{`${t('pret.logistique')} ${pret.logistique.numero}`}</Tag> : null}
      </Space>
      {remis && (
        <Descriptions size="small" column={1} bordered layout={etroit ? 'vertical' : 'horizontal'} title={<span style={{ fontSize: 15 }}>{t('pret.remise.titre')}</span>} items={[
          { key: 'le', label: t('pret.remis_le'), children: pret.remis_le ? moment(pret.remis_le) : '—' },
          { key: 'a', label: t('pret.champ.remis_a'), children: pret.remis_a || '—' },
          { key: 'sortie', label: t('pret.col.materiel'), children: (
            <Space direction="vertical" size={2}>
              {pret.lignes.filter((l) => (l.quantite_sortie ?? 0) > 0).map((l) => (
                <span key={l.article_id}>{`${l.quantite_sortie} × ${nomArticle(l, lang)}${l.unites?.length ? ` (${l.unites.map((u) => u.numero).join(', ')})` : ''}`}</span>
              ))}
            </Space>
          ) },
          { key: 'sig', label: t('pret.champ.signature'), children: (
            <Space wrap>{signature('remise')}{peutSigner('remise') ? <Button size="small" icon={<EditOutlined aria-hidden />} onClick={() => setSigner('remise')}>
              {t(pret.signatures?.remise ? 'signature.refaire' : 'signature.faire')}</Button> : null}</Space>
          ) },
        ]} />
      )}
      {rendu && (
        <Descriptions className="pret-retour-bloc" size="small" column={1} bordered layout={etroit ? 'vertical' : 'horizontal'} style={{ marginTop: 12 }} title={<span style={{ fontSize: 15 }}>{t('pret.retour.titre')}</span>} items={[
          { key: 'le', label: t('pret.rendu_le'), children: pret.rendu_le ? moment(pret.rendu_le) : '—' },
          ...pret.lignes.filter((l) => (l.quantite_sortie ?? 0) > 0).map((l) => ({ key: `l${l.article_id}`, label: nomArticle(l, lang), children: (
            <span>{ligneRetour(l)}{(l.quantite_manquante || l.quantite_abimee) ? ` · ${euros(l.montant_cents ?? 0)}` : ''}</span>
          ) })),
          ...(pret.montant_cents != null ? [{ key: 'total', label: t('pret.total').replace(/\s*:\s*$/, ''), children: <strong>{euros(pret.montant_cents)}</strong> }] : []),
          ...(pret.rendu_remarque ? [{ key: 'rem', label: t('pret.champ.remarque_retour'), children: <span style={{ whiteSpace: 'pre-wrap' }}>{pret.rendu_remarque}</span> }] : []),
          { key: 'sig', label: t('pret.champ.signature'), children: (
            <Space wrap>{signature('retour')}{peutSigner('retour') ? <Button size="small" icon={<EditOutlined aria-hidden />} onClick={() => setSigner('retour')}>
              {t(pret.signatures?.retour ? 'signature.refaire' : 'signature.faire')}</Button> : null}</Space>
          ) },
        ]} />
      )}
      {rendu && pret.montant_cents != null && <Alert type="info" showIcon style={{ marginTop: 8 }} message={t('pret.facturation.plus_tard')} />}
      {remis && ((pret.photos && pret.photos.length > 0) || pret.peut_photo === 1) && (
        <div style={{ marginTop: 12 }} className="pret-photos">
          <Typography.Text strong>{t('pret.photos')}</Typography.Text>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
            {(pret.photos || []).map((ph) => (
              <div key={ph.id} style={{ position: 'relative' }}>
                <Image src={`/api/prets/photos/${ph.id}/fichier`} width={96} height={96} style={{ objectFit: 'cover', borderRadius: 6 }} alt={t('pret.photo.alt').replace('{numero}', pret.numero)} />
                {gerer && (
                  <Popconfirm title={t('pret.photo.supprimer.confirmer')} onConfirm={() => supprimer(ph.id)} okText={t('pret.photo.supprimer')} cancelText={t('common.cancel')}>
                    <Button size="small" danger icon={<DeleteOutlined aria-hidden />} aria-label={t('pret.photo.supprimer')} style={{ position: 'absolute', top: 2, right: 2 }} />
                  </Popconfirm>
                )}
              </div>
            ))}
          </div>
          {pret.peut_photo === 1 && (
            <>
              <input ref={entree} type="file" accept="image/jpeg,image/png" capture="environment" style={{ display: 'none' }} aria-hidden tabIndex={-1}
                onChange={(e) => { const f = e.target.files?.[0]; if (f) deposer(f); }} />
              <Button size="small" icon={<CameraOutlined aria-hidden />} loading={envoi} style={{ marginTop: 6 }} className="pret-photo-ajouter"
                onClick={() => entree.current?.click()}>{t('pret.photo.ajouter')}</Button>
            </>
          )}
        </div>
      )}
      {signer && <SignaturePret pret={pret} moment={signer} nomPropose={signer === 'remise' ? pret.remis_a || '' : ''} ouvert onFermer={() => setSigner(null)}
        onSigne={(p) => { onChange(p); setSigner(null); }} />}
    </section>
  );
}
