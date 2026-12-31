/**
 * Écran « Préventif » (0.36.0, étapes 28 et 29, point 1 ; PRE-01, PRE-03) : plans préventifs de l'entité active, par
 * échéance, filtrés par bâtiment et par état ; fiche d'un plan (quoi, où, quand, qui, liste de contrôle) ; suspension,
 * reprise, annulation motivée et remise en route pour qui gère le préventif ; export et impression de la liste.
 * Point 2 (PRE-02) : « Lancer la génération » (entité active) et, sur un plan actif sans fiche pour son échéance, « Créer la
 * fiche maintenant » ; la fiche d'un plan montre sa dernière fiche générée, avec le lien vers elle.
 * Lecture : service technique (« preventif:gerer » ou « demandes:traiter ») ; le serveur contrôle chaque appel.
 * Sur téléphone, le titre vient en premier et la liste défile de côté dans son cadre.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button, Descriptions, Drawer, Form, Grid, Input, List, Modal, Select, Space, Table, Tag, Typography, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { EditOutlined, EyeOutlined, FileAddOutlined, PlusOutlined, PauseCircleOutlined, PlayCircleOutlined, StopOutlined, SyncOutlined, UndoOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import OutilsListe, { EnteteImpression, useImpression } from '../components/OutilsListe';
import AssistantPlanPreventif from '../components/AssistantPlanPreventif';
import {
  COULEUR_ETAT_PLAN, ETATS_PLAN, ciblePlan, faitPar, frequencePlan, plansValides, type EtatPlan, type PlanPreventif,
} from '../preventif';
import { avecUnite } from '../compteurs';
import BoutonImport from '../components/BoutonImport';

interface Lieu { id: number; code: string; nom_fr: string; nom_nl: string }

const jour = (iso: string | null | undefined) => (iso ? dayjs(iso).format('DD/MM/YYYY') : '');
const nombre = (v: string | null) => (v && /^[1-9][0-9]*$/.test(v) ? Number(v) : undefined);

/** Lecture et gestion selon les rôles de l'entité active (confort d'affichage). */
export function useDroitsPreventif() {
  const { roles, entite } = useAuth();
  const catalogue = useRoles();
  const gere = !!entite && hasPermission(catalogue, roles, 'preventif:gerer');
  const lit = gere || (!!entite && hasPermission(catalogue, roles, 'demandes:traiter'));
  return { lit, gere };
}

export default function PreventifPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { lit, gere } = useDroitsPreventif();
  const [params] = useSearchParams();
  const [lieuId, setLieuId] = useState<number | undefined>(nombre(params.get('lieu')));
  // 0.36.0 (point 3) : filtre « échéance au plus tard », venu du compteur du tableau de bord ; affiché et retirable.
  const [echeanceAvant, setEcheanceAvant] = useState<string | undefined>(/^\d{4}-\d{2}-\d{2}$/.test(params.get('echeance_avant') || '') ? params.get('echeance_avant')! : undefined);
  const [etat, setEtat] = useState<EtatPlan | undefined>(ETATS_PLAN.includes(params.get('etat') as EtatPlan) ? params.get('etat') as EtatPlan : undefined);
  const [plans, setPlans] = useState<PlanPreventif[] | null>(null);
  const [batiments, setBatiments] = useState<Lieu[]>([]);
  const [ouvert, setOuvert] = useState<number | null>(nombre(params.get('plan')) ?? null);
  const [lancement, setLancement] = useState(false);
  const [assistant, setAssistant] = useState(false);
  const [bilan, setBilan] = useState<string | null>(null);
  const { enImpression, imprimer } = useImpression();
  // Grid.useBreakpoint() est vide au premier rendu : seul « md === false » dit téléphone.
  const mobile = Grid.useBreakpoint().md === false;

  const filtres = useMemo(() => ({ lieu_id: lieuId, etat, echeance_avant: echeanceAvant }), [lieuId, etat, echeanceAvant]);
  const charger = useCallback(() => {
    if (!lit) return;
    api.page<PlanPreventif>(`/plans-preventifs${qs({ ...filtres, limit: 200 })}`).then((r) => setPlans(plansValides(r.data))).catch(() => setPlans([]));
  }, [lit, filtres]);
  useEffect(() => { charger(); }, [charger, user?.entite_active_id]);
  useEffect(() => {
    if (!lit) return;
    api.page<Lieu>(`/lieux${qs({ nature: 'batiment', limit: 200 })}`).then((r) => setBatiments(Array.isArray(r.data) ? r.data : [])).catch(() => setBatiments([]));
  }, [lit, user?.entite_active_id]);

  if (!lit) return null;

  const lancer = async () => {
    setLancement(true);
    try {
      const r = await api.post<{ creees: number; numeros: string[] }>('/plans-preventifs/generation', {});
      const n = Number(r?.creees) || 0;
      const numeros = Array.isArray(r?.numeros) ? r.numeros : [];
      setBilan(n === 0 ? t('prev.generation.aucune') : (n === 1 ? t('prev.generation.une') : t('prev.generation.n')).replace('{n}', String(n)).replace('{numeros}', numeros.join(', ')));
      charger();
    } catch (e) { erreur(t)(e); } finally { setLancement(false); }
  };

  const colonnesBase: ColumnsType<PlanPreventif> = [
    {
      title: t('prev.col.echeance'), key: 'echeance', width: 140, render: (_, p) => (
        <Space direction="vertical" size={0}>
          <Typography.Text strong>{jour(p.prochaine_echeance)}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 13 }}>{t('prev.fiche_le').replace('{date}', jour(p.generation_le))}</Typography.Text>
        </Space>
      ),
    },
    { title: t('prev.col.reference'), dataIndex: 'reference', key: 'reference', width: 90 },
    {
      // 0.36.0 (livraison) : largeur minimale, sinon le titre se coupait lettre à lettre à 1280 px (capture de l'aide).
      title: t('prev.champ.titre'), key: 'titre', width: 240, onHeaderCell: () => ({ style: { minWidth: 200 } }), onCell: () => ({ style: { minWidth: 200 } }), render: (_, p) => (
        <Space direction="vertical" size={0}>
          <Typography.Text>{p.titre}</Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 13 }}>{lang === 'nl' ? p.categorie_libelle_nl : p.categorie_libelle_fr}</Typography.Text>
        </Space>
      ),
    },
    { title: t('prev.col.cible'), key: 'cible', width: 220, render: (_, p) => ciblePlan(p, lang) },
    { title: t('prev.col.frequence'), key: 'frequence', width: 140, render: (_, p) => frequencePlan(t, p) },
    { title: t('prev.col.fait_par'), key: 'fait_par', width: 170, render: (_, p) => faitPar(p, lang) },
    { title: t('prev.champ.priorite'), dataIndex: 'priorite', key: 'priorite', width: 80 },
    { title: t('prev.champ.etat'), key: 'etat', width: 110, render: (_, p) => <Tag color={COULEUR_ETAT_PLAN[p.etat]} style={{ marginInlineEnd: 0 }}>{t(`prev.etat.${p.etat}`)}</Tag> },
    {
      title: t('common.actions'), key: 'actions', width: 80, render: (_, p) => (
        <Button size="small" icon={<EyeOutlined />} onClick={() => setOuvert(p.id)} aria-label={`${t('prev.voir')} · ${p.reference}`} />
      ),
    },
  ];
  const colonnes = mobile ? [...colonnesBase.filter((c) => c.key === 'titre'), ...colonnesBase.filter((c) => c.key !== 'titre')] : colonnesBase;

  return (
    <div>
      <Typography.Title level={1} style={{ fontSize: 22, marginBottom: 8 }}>{t('nav.preventif')}</Typography.Title>
      <Typography.Paragraph type="secondary">{t('prev.intro')}</Typography.Paragraph>
      <EnteteImpression titre={t('nav.preventif')} />
      <Space wrap style={{ marginBottom: 16 }}>
        <Select allowClear showSearch optionFilterProp="label" aria-label={t('prev.filtre.batiment')} placeholder={t('prev.filtre.batiment')} value={lieuId}
          onChange={setLieuId} options={batiments.map((b) => ({ value: b.id, label: `${b.code} · ${lang === 'nl' ? b.nom_nl : b.nom_fr}` }))} style={{ minWidth: 220 }} />
        <Select allowClear aria-label={t('prev.champ.etat')} placeholder={t('prev.champ.etat')} value={etat} onChange={setEtat}
          options={ETATS_PLAN.map((e) => ({ value: e, label: t(`prev.etat.${e}`) }))} style={{ minWidth: 160 }} />
        <OutilsListe chemin="/plans-preventifs/export" filtres={filtres} onImprimer={imprimer} />
        {gere && <BoutonImport liste="plans_preventifs" />}
        {gere && <Button type="primary" icon={<PlusOutlined />} onClick={() => setAssistant(true)}>{t('prev.nouveau')}</Button>}
        {gere && <Button icon={<SyncOutlined />} loading={lancement} onClick={lancer}>{t('prev.lancer')}</Button>}
        {echeanceAvant && (
          <Space size={4}>
            <Tag color="blue" style={{ marginInlineEnd: 0 }}>{t('prev.filtre.echeance').replace('{date}', jour(echeanceAvant))}</Tag>
            <Button size="small" type="link" onClick={() => setEcheanceAvant(undefined)}>{t('prev.filtre.retirer')}</Button>
          </Space>
        )}
      </Space>
      {bilan && <Typography.Paragraph role="status" type="success">{bilan}</Typography.Paragraph>}
      <Table<PlanPreventif> rowKey="id" size="small" columns={colonnes} dataSource={plans || []} loading={plans === null}
        scroll={{ x: 1300 }} pagination={enImpression ? false : { pageSize: 50, hideOnSinglePage: true }}
        locale={{ emptyText: t('prev.aucun') }} />
      {ouvert !== null && <FichePlan id={ouvert} gere={gere} onClose={() => setOuvert(null)} onChange={charger} />}
      {assistant && <AssistantPlanPreventif onClose={() => setAssistant(false)} onDone={(p) => { charger(); if (p && typeof p.id === 'number') setOuvert(p.id); }} />}
    </div>
  );
}

const erreur = (t: (k: string) => string) => (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));

/** Fiche d'un plan : quoi, où, quand, qui, liste de contrôle ; suspension, reprise, annulation, remise en route. */
export function FichePlan({ id, gere, onClose, onChange }: { id: number; gere: boolean; onClose: () => void; onChange: () => void }) {
  const { t, lang } = useI18n();
  const [plan, setPlan] = useState<PlanPreventif | null>(null);
  const [annuler, setAnnuler] = useState(false);
  const [creee, setCreee] = useState<string | null>(null);
  const [creation, setCreation] = useState(false);
  const [modifier, setModifier] = useState(false);
  const charger = useCallback(() => {
    api.get<PlanPreventif>(`/plans-preventifs/${id}`).then((p) => setPlan(p && typeof p === 'object' && typeof p.reference === 'string' ? p : null)).catch(() => setPlan(null));
  }, [id]);
  useEffect(() => { charger(); }, [charger]);
  const changerEtat = async (etat: 'actif' | 'suspendu') => {
    try {
      await api.put(`/plans-preventifs/${id}`, { etat });
      message.success(t(etat === 'suspendu' ? 'prev.suspendu.ok' : 'prev.repris.ok'));
      charger(); onChange();
    } catch (e) { erreur(t)(e); }
  };
  const creerMaintenant = async () => {
    setCreation(true);
    try {
      const r = await api.post<{ id: number; numero: string; echeance: string }>(`/plans-preventifs/${id}/generer`, {});
      setCreee(t('prev.cree').replace('{numero}', r?.numero || '').replace('{date}', jour(r?.echeance)));
      charger(); onChange();
    } catch (e) { erreur(t)(e); } finally { setCreation(false); }
  };
  const points = plan?.points || [];
  const derniere = plan?.derniere_fiche || null;
  const dejaCreee = !!derniere && derniere.echeance === plan?.prochaine_echeance;
  return (
    <Drawer open onClose={onClose} width={560} title={plan ? `${plan.reference} · ${plan.titre}` : t('prev.fiche')} destroyOnHidden>
      {!plan ? null : (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Space wrap>
            <Tag color={COULEUR_ETAT_PLAN[plan.etat]}>{t(`prev.etat.${plan.etat}`)}</Tag>
            {gere && plan.etat !== 'annule' && <Button icon={<EditOutlined />} onClick={() => setModifier(true)}>{t('prev.modifier')}</Button>}
            {gere && plan.etat === 'actif' && <Button icon={<PauseCircleOutlined />} onClick={() => changerEtat('suspendu')}>{t('prev.suspendre')}</Button>}
            {gere && plan.etat === 'suspendu' && <Button icon={<PlayCircleOutlined />} onClick={() => changerEtat('actif')}>{t('prev.reprendre')}</Button>}
            {gere && plan.etat !== 'annule' && <Button danger icon={<StopOutlined />} onClick={() => setAnnuler(true)}>{t('prev.annuler')}</Button>}
            {gere && plan.etat === 'annule' && <Button icon={<UndoOutlined />} onClick={() => changerEtat('actif')}>{t('prev.remettre')}</Button>}
            {gere && plan.etat === 'actif' && !dejaCreee && (
              <Button icon={<FileAddOutlined />} loading={creation} onClick={creerMaintenant}>{t('prev.creer_maintenant')}</Button>
            )}
          </Space>
          {creee && <Typography.Paragraph role="status" type="success" style={{ marginBottom: 0 }}>{creee}</Typography.Paragraph>}
          {plan.etat === 'annule' && plan.motif_annulation && (
            <Typography.Paragraph type="secondary">{t('prev.motif_annulation').replace('{motif}', plan.motif_annulation)}</Typography.Paragraph>
          )}
          <Descriptions size="small" column={1} bordered items={[
            { key: 'quoi', label: t('prev.etape.quoi'), children: (
              <Space direction="vertical" size={0}>
                <span>{plan.titre}</span>
                <Typography.Text type="secondary">{lang === 'nl' ? plan.categorie_libelle_nl : plan.categorie_libelle_fr} · {plan.priorite}
                  {plan.duree_estimee_min ? ` · ${t('prev.duree').replace('{n}', String(plan.duree_estimee_min))}` : ''}</Typography.Text>
                {plan.consignes && <Typography.Text style={{ whiteSpace: 'pre-wrap' }}>{plan.consignes}</Typography.Text>}
              </Space>
            ) },
            { key: 'ou', label: t('prev.etape.ou'), children: ciblePlan(plan, lang) },
            { key: 'quand', label: t('prev.etape.quand'), children: (
              <Space direction="vertical" size={0}>
                <span>{frequencePlan(t, plan)}</span>
                {plan.compteur_id && (
                  <span><Link to={`/compteurs?compteur=${plan.compteur_id}`}>{plan.compteur_reference} · {lang === 'nl' ? plan.compteur_nom_nl : plan.compteur_nom_fr}</Link> : {t('prev.compteur.prochain')
                    .replace('{seuil}', avecUnite(plan.prochain_seuil, 'h', lang)).replace('{index}', avecUnite(plan.compteur_index, 'h', lang) || t('prev.compteur.sans_index'))}</span>
                )}
                <span>{t('prev.prochaine').replace('{date}', jour(plan.prochaine_echeance))}</span>
                <Typography.Text type="secondary">{t('prev.fiche_le').replace('{date}', jour(plan.generation_le))} · {t(`prev.base.${plan.base_calcul}`)}</Typography.Text>
              </Space>
            ) },
            { key: 'qui', label: t('prev.etape.qui'), children: faitPar(plan, lang) },
            { key: 'derniere', label: t('prev.derniere'), children: derniere ? (
              <Space wrap size={6}>
                <Link to={`/demandes-entite?demande=${derniere.id}`}>{derniere.numero}</Link>
                <Typography.Text type="secondary">{t('prev.derniere.echeance').replace('{date}', jour(derniere.echeance))}</Typography.Text>
                <Tag style={{ marginInlineEnd: 0 }}>{t(`demande.etat_service.${derniere.etat}`)}</Tag>
              </Space>
            ) : <Typography.Text type="secondary">{t('prev.derniere.aucune')}</Typography.Text> },
          ]} />
          <div>
            <Typography.Title level={2} style={{ fontSize: 16 }}>{t('prev.points').replace('{n}', String(points.length))}</Typography.Title>
            {points.length ? (
              <List size="small" bordered dataSource={points} renderItem={(x) => (
                <List.Item key={x.ordre}>
                  <Space direction="vertical" size={0}>
                    <span>{x.ordre}. {x.libelle}</span>
                    <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                      {t(`prev.point.${x.type}`)}{x.unite ? ` · ${x.unite}` : ''}
                      {x.valeur_min !== null && x.valeur_min !== undefined ? ` · ${t('prev.point.min')} ${x.valeur_min}` : ''}
                      {x.valeur_max !== null && x.valeur_max !== undefined ? ` · ${t('prev.point.max')} ${x.valeur_max}` : ''}
                    </Typography.Text>
                  </Space>
                </List.Item>
              )} />
            ) : <Typography.Paragraph type="secondary">{t('prev.points.aucun')}</Typography.Paragraph>}
          </div>
        </Space>
      )}
      {modifier && plan && <AssistantPlanPreventif plan={plan} onClose={() => setModifier(false)} onDone={() => { charger(); onChange(); }} />}
      {annuler && plan && <AnnulationModal plan={plan} onClose={() => setAnnuler(false)} onDone={() => { charger(); onChange(); }} />}
    </Drawer>
  );
}

function AnnulationModal({ plan, onClose, onDone }: { plan: PlanPreventif; onClose: () => void; onDone: () => void }) {
  const { t, hint } = useI18n();
  const [form] = Form.useForm<{ motif: string }>();
  const [envoi, setEnvoi] = useState(false);
  const valider = async (v: { motif: string }) => {
    setEnvoi(true);
    try { await api.del(`/plans-preventifs/${plan.id}`, { motif: v.motif.trim() }); message.success(t('prev.annule.ok')); onClose(); onDone(); } catch (e) {
      erreur(t)(e);
    } finally { setEnvoi(false); }
  };
  return (
    <Modal open onCancel={onClose} destroyOnHidden title={`${t('prev.annuler')} · ${plan.reference}`} okText={t('prev.annuler')} cancelText={t('common.cancel')}
      okButtonProps={{ danger: true, htmlType: 'submit', form: 'prev-annulation', loading: envoi }}>
      <Typography.Paragraph type="secondary">{t('prev.annulation.aide')}</Typography.Paragraph>
      <Form id="prev-annulation" form={form} layout="vertical" onFinish={valider}>
        <Form.Item name="motif" label={t('prev.motif')} tooltip={hint('prev.motif')} rules={[{ required: true, whitespace: true, message: t('prev.requis') }, { max: 500 }]}>
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
