/**
 * Demander un prêt de matériel en trois étapes (0.30.0, étape 25, point 3 ; MAT-02, MAT-03) :
 *   1. Période : jour et heure du début et de la fin (heure de Bruxelles ; 60 jours au plus).
 *   2. Matériel : chaque article actif avec la quantité disponible sur la période, calculée par le serveur (préparation
 *      et retour compris) ; la quantité demandée ne peut pas la dépasser.
 *   3. Détails : objet, retrait au lieu de stockage ou livraison à un lieu de l'entité, bénéficiaire (son service, ou un
 *      tiers : nom exigé, contact facultatif), remarque ; récapitulatif, puis « Envoyer la demande ».
 * Le serveur contrôle tout ; un refus s'affiche en tête et la saisie reste. Le prêt naît « En attente » : le gestionnaire
 * des réservations accorde les quantités (il peut en accorder moins) ou refuse.
 */
import { useEffect, useState } from 'react';
import { Alert, Button, Descriptions, Drawer, Empty, Form, Grid, Input, InputNumber, List, Radio, Result, Select, Space, Steps, Tag, Typography } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { useNavigate } from 'react-router-dom';
import api, { ApiError, qs } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { ChampDate, ChampHeure, useSaisieRetenue } from '../ChampDate';
import type { Lieu } from '../../lieux';
import { nomArticle, periode, type Article, type Pret } from '../../materiel';

interface Saisie {
  du?: Dayjs | null; de?: Dayjs | null; au?: Dayjs | null; a?: Dayjs | null; objet?: string; mode: 'retrait' | 'livraison'; lieu_id?: number;
  beneficiaire: 'interne' | 'tiers'; beneficiaire_nom?: string; beneficiaire_contact?: string; remarque?: string;
}

export default function PretForm({ ouvert, onClose, onDone, articleDepart }: { ouvert: boolean; onClose: () => void; onDone: (p: Pret) => void; articleDepart?: Article | null }) {
  const { t, lang, hint } = useI18n();
  const mobile = Grid.useBreakpoint().md === false;
  const navigate = useNavigate();
  const [form] = Form.useForm<Saisie>();
  const [etape, setEtape] = useState(0);
  const [articles, setArticles] = useState<Article[]>([]);
  const [quantites, setQuantites] = useState<Record<number, number | null>>({});
  const [lieux, setLieux] = useState<Lieu[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [chargement, setChargement] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [fait, setFait] = useState<Pret | null>(null);
  const verifierSaisie = useSaisieRetenue();
  const mode = Form.useWatch('mode', form);
  const beneficiaire = Form.useWatch('beneficiaire', form);

  useEffect(() => {
    if (!ouvert) return;
    setEtape(0); setErreur(null); setFait(null); setArticles([]);
    setQuantites(articleDepart ? { [articleDepart.id]: null } : {});
    form.resetFields();
    form.setFieldsValue({ mode: 'retrait', beneficiaire: 'interne', de: dayjs('2000-01-01T09:00'), a: dayjs('2000-01-01T18:00') });
    api.page<Lieu>(`/lieux${qs({ is_active: 1, limit: 200 })}`).then((r) => setLieux(r.data)).catch(() => setLieux([]));
  }, [ouvert]);

  const bornes = () => {
    const v = form.getFieldsValue(true) as Saisie;
    if (!v.du || !v.de || !v.au || !v.a) return null;
    return { debut: `${v.du.format('YYYY-MM-DD')} ${v.de.format('HH:mm')}`, fin: `${v.au.format('YYYY-MM-DD')} ${v.a.format('HH:mm')}` };
  };
  const choisies = Object.entries(quantites).filter(([, q]) => q && q > 0).map(([id, q]) => ({ article_id: Number(id), quantite: q as number }));

  const suivant = async () => {
    setErreur(null);
    if (etape === 0) {
      if (await verifierSaisie()) return;
      try { await form.validateFields(['du', 'de', 'au', 'a']); } catch { return; }
      const b = bornes()!;
      if (b.fin <= b.debut) { setErreur(t('pret.periode.invalide')); return; }
      setChargement(true);
      try { setArticles((await api.page<Article>(`/materiel${qs({ ...b, limit: 200 })}`)).data.filter((a) => a.is_active)); }
      catch (e) { setErreur(e instanceof ApiError ? e.message : t('common.error')); return; } finally { setChargement(false); }
    }
    if (etape === 1 && !choisies.length) { setErreur(t('pret.lignes.vide')); return; }
    setEtape(etape + 1);
  };

  const envoyer = async () => {
    try { await form.validateFields(['objet', 'mode', 'lieu_id', 'beneficiaire', 'beneficiaire_nom', 'beneficiaire_contact', 'remarque']); } catch { return; }
    const v = form.getFieldsValue(true) as Saisie;
    setEnvoi(true); setErreur(null);
    try {
      const p = await api.post<Pret>('/prets', { ...bornes(), objet: v.objet!.trim(), mode: v.mode, lieu_id: v.mode === 'livraison' ? v.lieu_id : null, beneficiaire: v.beneficiaire,
        beneficiaire_nom: v.beneficiaire === 'tiers' ? v.beneficiaire_nom?.trim() || null : null, beneficiaire_contact: v.beneficiaire === 'tiers' ? v.beneficiaire_contact?.trim() || null : null,
        remarque: v.remarque?.trim() || null, lignes: choisies });
      setFait(p); onDone(p);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : t('common.error'));
      if (e instanceof ApiError && ['PRET_PASSE', 'PRET_DUREE', 'PERIODE_INVALIDE'].includes(e.code)) setEtape(0);
      if (e instanceof ApiError && ['PRET_INDISPONIBLE', 'PRET_LIGNES', 'MATERIEL_INACTIF'].includes(e.code)) setEtape(1);
    } finally { setEnvoi(false); }
  };

  const b = bornes();
  const v = form.getFieldsValue(true) as Saisie;
  const lieuChoisi = lieux.find((l) => l.id === v.lieu_id);

  return (
    <Drawer open={ouvert} onClose={onClose} width={mobile ? '100%' : 620} destroyOnHidden className="pret-form" title={t('pret.nouveau')}>
      {fait ? (
        <Result status="info" title={t('pret.fait').replace('{numero}', fait.numero)} subTitle={t('pret.fait.aide')}
          extra={[
            <Button key="voir" type="primary" onClick={() => { onClose(); navigate(`/prets?pret=${fait.id}`); }}>{t('pret.voir')}</Button>,
            <Button key="fermer" onClick={onClose}>{t('common.close')}</Button>,
          ]} />
      ) : (
        <>
          <Steps current={etape} size="small" direction={mobile ? 'vertical' : 'horizontal'} style={{ marginBottom: 16 }}
            items={[{ title: t('pret.etape.periode') }, { title: t('pret.etape.materiel') }, { title: t('pret.etape.details') }]} />
          {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
          <Form form={form} layout="vertical" requiredMark="optional">
            <div style={{ display: etape === 0 ? 'block' : 'none' }}>
              <Typography.Paragraph type="secondary">{t('pret.periode.aide')}</Typography.Paragraph>
              <Space wrap size={16}>
                <Form.Item name="du" label={t('pret.champ.du')} tooltip={hint('pret.du')} rules={[{ required: true, message: t('form.obligatoire') }]}>
                  <ChampDate format="DD/MM/YYYY" disabledDate={(d) => d.isBefore(dayjs(), 'day')} style={{ width: 150 }} />
                </Form.Item>
                <Form.Item name="de" label={t('pret.champ.de')} tooltip={hint('pret.de')} rules={[{ required: true, message: t('form.obligatoire') }]}>
                  <ChampHeure format="HH:mm" minuteStep={15} style={{ width: 110 }} />
                </Form.Item>
              </Space>
              <Space wrap size={16}>
                <Form.Item name="au" label={t('pret.champ.au')} tooltip={hint('pret.au')} rules={[{ required: true, message: t('form.obligatoire') }]}>
                  <ChampDate format="DD/MM/YYYY" disabledDate={(d) => d.isBefore(dayjs(), 'day')} style={{ width: 150 }} />
                </Form.Item>
                <Form.Item name="a" label={t('pret.champ.a')} tooltip={hint('pret.a')} rules={[{ required: true, message: t('form.obligatoire') }]}>
                  <ChampHeure format="HH:mm" minuteStep={15} style={{ width: 110 }} />
                </Form.Item>
              </Space>
            </div>
            <div style={{ display: etape === 1 ? 'block' : 'none' }}>
              {b && <Typography.Paragraph strong>{periode(b.debut, b.fin)}</Typography.Paragraph>}
              <Typography.Paragraph type="secondary">{t('pret.materiel.aide')}</Typography.Paragraph>
              <List<Article> loading={chargement} dataSource={articles} locale={{ emptyText: <Empty description={t('mat.vide')} /> }} className="pret-lignes"
                renderItem={(a) => (
                  <List.Item key={a.id}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, width: '100%', flexWrap: 'wrap' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600 }}>{nomArticle(a, lang)}</div>
                        <Tag color={a.disponible ? 'green' : 'red'}>{t('mat.disponible.n').replace('{n}', String(a.disponible ?? 0))}</Tag>
                      </div>
                      <InputNumber min={0} max={a.disponible ?? 0} precision={0} value={quantites[a.id] ?? null} disabled={!a.disponible}
                        aria-label={t('pret.quantite.pour').replace('{article}', nomArticle(a, lang))} placeholder="0" style={{ width: 110 }}
                        onChange={(q) => setQuantites((x) => ({ ...x, [a.id]: q }))} />
                    </div>
                  </List.Item>
                )} />
            </div>
            <div style={{ display: etape === 2 ? 'block' : 'none' }}>
              <Form.Item name="objet" label={t('pret.champ.objet')} tooltip={hint('pret.objet')} rules={[{ required: true, whitespace: true, message: t('form.obligatoire') }]}>
                <Input maxLength={200} showCount />
              </Form.Item>
              <Form.Item name="mode" label={t('pret.champ.mode')} tooltip={hint('pret.mode')}>
                <Radio.Group options={[{ value: 'retrait', label: t('pret.mode.retrait') }, { value: 'livraison', label: t('pret.mode.livraison') }]} />
              </Form.Item>
              {mode === 'livraison' && (
                // Règle par un contrôle plutôt que « required » : Ant Design poserait aria-required sur le cadre de la liste (refusé par axe-core).
                <Form.Item name="lieu_id" label={t('pret.champ.lieu')} tooltip={hint('pret.lieu')}
                  rules={[{ validator: (_, x) => (x ? Promise.resolve() : Promise.reject(new Error(t('form.obligatoire')))) }]}>
                  <Select showSearch optionFilterProp="label" className="pret-lieu"
                    options={lieux.map((l) => ({ value: l.id, label: `${l.code} · ${lang === 'nl' ? l.nom_nl : l.nom_fr}` }))} />
                </Form.Item>
              )}
              <Form.Item name="beneficiaire" label={t('pret.champ.beneficiaire')} tooltip={hint('pret.beneficiaire')}>
                <Radio.Group options={[{ value: 'interne', label: t('resa.beneficiaire.interne') }, { value: 'tiers', label: t('resa.beneficiaire.tiers') }]} />
              </Form.Item>
              {beneficiaire === 'tiers' && (
                <>
                  <Form.Item name="beneficiaire_nom" label={t('resa.champ.beneficiaire_nom')} tooltip={hint('resa.beneficiaire_nom')} rules={[{ required: true, whitespace: true, message: t('form.obligatoire') }]}>
                    <Input maxLength={200} />
                  </Form.Item>
                  <Form.Item name="beneficiaire_contact" label={t('resa.champ.beneficiaire_contact')} tooltip={hint('resa.beneficiaire_contact')}>
                    <Input maxLength={200} />
                  </Form.Item>
                </>
              )}
              <Form.Item name="remarque" label={t('resa.champ.remarque')} tooltip={hint('pret.remarque')}>
                <Input.TextArea rows={3} maxLength={1000} showCount />
              </Form.Item>
              {etape === 2 && b && (
                <Descriptions size="small" column={1} bordered title={t('resa.recap.titre')} items={[
                  { key: 'periode', label: t('pret.col.periode'), children: periode(b.debut, b.fin) },
                  { key: 'materiel', label: t('pret.col.materiel'), children: choisies.map((c) => `${c.quantite} × ${nomArticle(articles.find((a) => a.id === c.article_id) || { nom_fr: '', nom_nl: '' }, lang)}`).join(', ') },
                  { key: 'remise', label: t('pret.champ.mode'), children: mode === 'livraison' ? `${t('pret.mode.livraison')}${lieuChoisi ? ` · ${lieuChoisi.code}` : ''}` : t('pret.mode.retrait') },
                ]} />
              )}
            </div>
          </Form>
          <Space style={{ marginTop: 16, justifyContent: 'space-between', width: '100%' }}>
            <Button onClick={() => (etape ? setEtape(etape - 1) : onClose())}>{etape ? t('resa.precedent') : t('common.cancel')}</Button>
            {etape < 2
              ? <Button type="primary" onClick={suivant} loading={chargement} className="pret-suivant">{t('resa.suivant')}</Button>
              : <Button type="primary" loading={envoi} onClick={envoyer} className="pret-envoyer">{t('pret.envoyer')}</Button>}
          </Space>
        </>
      )}
    </Drawer>
  );
}
