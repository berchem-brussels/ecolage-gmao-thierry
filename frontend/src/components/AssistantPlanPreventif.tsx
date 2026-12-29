/**
 * Création guidée d'un plan préventif (0.36.0, étapes 28 et 29, point 4 ; PRE-06, PRE-01), sur le modèle de l'assistant
 * de réservation : un volet, des étapes, un récapitulatif.
 *   - Quoi : titre, catégorie précise (nature, ou domaine sans nature), priorité de la fiche, durée estimée, consignes, liste
 *     de contrôle (ajouter, monter, descendre, retirer ; unité et bornes pour une mesure seulement).
 *   - Où (création seulement : la cible ne change pas) : un équipement actif, cherché par son code ou son nom, ou un lieu
 *     (bâtiment, niveau, local ; jamais un site).
 *   - Quand : « tous les N jours, semaines, mois, ans », première échéance (aujourd'hui ou plus tard), base de l'échéance
 *     suivante, délai de création de la fiche ; la phrase « Fiche créée le … pour l'échéance du … » se lit en clair.
 *   - Qui : un corps de métier ou une entreprise extérieure, l'un des deux.
 *   - Récapitulatif, puis « Créer le plan » (POST) ou « Enregistrer » (PUT) ; une erreur du serveur s'affiche dans le volet.
 * Le serveur contrôle tout (règles de services/preventif.js) ; ce volet n'est qu'un confort. Sur téléphone, les étapes
 * s'affichent l'une sous l'autre et le volet prend tout l'écran. BoutonPlanEquipement : le bouton de la fiche d'un
 * équipement, qui ouvre l'assistant avec l'équipement choisi (pour qui gère le préventif, module actif).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Descriptions, Drawer, Form, Grid, Input, InputNumber, Radio, Select, Space, Steps, TreeSelect, Typography, message } from 'antd';
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, PlusOutlined, ScheduleOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import { moduleActif, useModules } from '../moduleMap';
import { ChampDate, useSaisieRetenue } from './ChampDate';
import { avecUnite, compteursValides, nomCompteur, type Compteur } from '../compteurs';
import { TYPES_POINT, UNITES, frequencePlan, type PlanPreventif, type PrioritePlan, type TypePoint, type UniteFrequence } from '../preventif';

interface Nature { id: number; code: string; libelle_fr: string; libelle_nl: string; natures?: Nature[] }
interface Equipement { id: number; code: string; nom_fr: string; nom_nl: string; lieu_id: number; lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string }
interface Lieu { id: number; code: string; nom_fr: string; nom_nl: string; nature: string }
interface Valeur { id: number; libelle_fr: string; libelle_nl: string }
interface Prestataire { id: number; nom: string }
interface PointSaisi { libelle?: string; type?: TypePoint; unite?: string | null; valeur_min?: number | null; valeur_max?: number | null }
interface Saisie {
  titre?: string; categorie_id?: number; priorite?: PrioritePlan; duree_estimee_min?: number | null; consignes?: string; points?: PointSaisi[];
  cible?: 'equipement' | 'lieu'; equipement_id?: number; lieu_id?: number;
  declencheur?: 'calendrier' | 'compteur'; compteur_id?: number; seuil_pas?: number | null; prochain_seuil?: number | null;
  frequence_nombre?: number; frequence_unite?: UniteFrequence; prochaine_echeance?: Dayjs; base_calcul?: 'prevue' | 'realisation'; delai_generation_jours?: number;
  qui?: 'corps' | 'prestataire'; corps_metier_id?: number; prestataire_id?: number;
}

const tableau = <T,>(r: unknown): T[] => (Array.isArray(r) ? r as T[] : []);
const nombreOuNull = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Phrase seule sur sa ligne (récapitulatif) : le même texte suit « · » en minuscule sur la fiche du plan. */
const majuscule = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

export default function AssistantPlanPreventif({ plan, equipementId, onClose, onDone }: {
  plan?: PlanPreventif; equipementId?: number; onClose: () => void; onDone: (p: PlanPreventif) => void;
}) {
  const { t, lang, hint } = useI18n();
  const mobile = Grid.useBreakpoint().md === false;
  const modification = !!plan;
  const [form] = Form.useForm<Saisie>();
  const [etape, setEtape] = useState(0);
  const [arbre, setArbre] = useState<Nature[] | null>(null);
  const [equipements, setEquipements] = useState<Equipement[]>([]);
  const [lieux, setLieux] = useState<Lieu[]>([]);
  const [corps, setCorps] = useState<Valeur[]>([]);
  const [prestataires, setPrestataires] = useState<Prestataire[]>([]);
  const [compteurs, setCompteurs] = useState<Compteur[] | null>(null);
  const { modules } = useModules();
  const avecCompteurs = moduleActif(modules, 'compteurs') || !!plan?.compteur_id;
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const verifierSaisie = useSaisieRetenue();
  const recherche = useRef(0);

  const lbl = (o: { libelle_fr: string; libelle_nl: string }) => (lang === 'nl' ? o.libelle_nl : o.libelle_fr);
  const nomEq = (e: Equipement) => `${e.code} · ${lang === 'nl' ? e.nom_nl : e.nom_fr} (${e.lieu_code} · ${lang === 'nl' ? e.lieu_nom_nl : e.lieu_nom_fr})`;

  useEffect(() => {
    api.get<{ domaines: Nature[] }>('/categories/arbre').then((r) => setArbre(tableau<Nature>(r?.domaines))).catch(() => setArbre([]));
    api.page<Valeur>(`/listes-valeurs${qs({ liste: 'corps_metier', limit: 200 })}`).then((r) => setCorps(tableau(r.data))).catch(() => setCorps([]));
    api.page<Prestataire>(`/prestataires${qs({ is_active: 1, limit: 200 })}`).then((r) => setPrestataires(tableau(r.data))).catch(() => setPrestataires([]));
    if (!modification) {
      api.page<Equipement>(`/equipements${qs({ is_active: 1, limit: 50 })}`).then((r) => setEquipements(tableau(r.data))).catch(() => setEquipements([]));
      api.page<Lieu>(`/lieux${qs({ is_active: 1, limit: 200 })}`).then((r) => setLieux(tableau<Lieu>(r.data).filter((l) => l.nature !== 'site'))).catch(() => setLieux([]));
    }
  }, [modification]);
  // Équipement donné par la fiche d'un équipement : il doit figurer parmi les choix, même au-delà des 50 premiers.
  useEffect(() => {
    if (!equipementId || modification) return;
    api.get<Equipement | Equipement[]>(`/equipements/${equipementId}`).then((r) => {
      const e = Array.isArray(r) ? r.find((x) => x.id === equipementId) : r;
      if (e && typeof e.code === 'string') setEquipements((l) => (l.some((x) => x.id === e.id) ? l : [e, ...l]));
    }).catch(() => {});
  }, [equipementId, modification]);

  // 0.37.0 (CPT-04) : compteurs d'heures en service, cherchés au serveur ; celui du plan reste parmi les choix.
  const chercheCompteur = useRef(0);
  const chercherCompteurs = (q = '') => {
    const n = ++chercheCompteur.current;
    api.page<Compteur>(`/compteurs${qs({ type: 'heures', q: q.trim() || undefined, limit: 50 })}`)
      .then((r) => { if (n === chercheCompteur.current) setCompteurs((avant) => { const l = compteursValides(r.data); const choisi = (avant || []).find((x) => x.id === form.getFieldValue('compteur_id')); return choisi && !l.some((x) => x.id === choisi.id) ? [choisi, ...l] : l; }); })
      .catch(() => { if (n === chercheCompteur.current) setCompteurs((avant) => avant || []); });
  };
  const veutCompteur = (Form.useWatch('declencheur', form) ?? plan?.declencheur) === 'compteur';
  useEffect(() => {
    if (!veutCompteur) return;
    chercherCompteurs();
    if (plan?.compteur_id) api.get<Compteur>(`/compteurs/${plan.compteur_id}`).then((c) => { if (c?.reference) setCompteurs((l) => (l?.some((x) => x.id === c.id) ? l : [c, ...(l || [])])); }).catch(() => {});
  }, [veutCompteur, plan?.compteur_id]);

  const chercherEquipements = (q: string) => {
    const n = ++recherche.current;
    api.page<Equipement>(`/equipements${qs({ is_active: 1, q: q.trim() || undefined, limit: 50 })}`)
      .then((r) => { if (n === recherche.current) setEquipements((avant) => { const l = tableau<Equipement>(r.data); const choisi = avant.find((x) => x.id === form.getFieldValue('equipement_id')); return choisi && !l.some((x) => x.id === choisi.id) ? [choisi, ...l] : l; }); })
      .catch(() => {});
  };

  const arbreSelect = useMemo(() => (arbre || []).map((dom) => ({
    value: dom.id, title: lbl(dom), selectable: !(dom.natures || []).length,
    children: (dom.natures || []).map((n) => ({ value: n.id, title: lbl(n) })),
  })), [arbre, lang]);
  const categories = useMemo(() => (arbre || []).flatMap((d) => [d, ...(d.natures || [])]), [arbre]);

  const initiales: Saisie = plan ? {
    titre: plan.titre, categorie_id: plan.categorie_id, priorite: plan.priorite, duree_estimee_min: plan.duree_estimee_min, consignes: plan.consignes || '',
    points: (plan.points || []).map((p) => ({ libelle: p.libelle, type: p.type, unite: p.unite ?? null, valeur_min: p.valeur_min ?? null, valeur_max: p.valeur_max ?? null })),
    frequence_nombre: plan.frequence_nombre, frequence_unite: plan.frequence_unite, prochaine_echeance: dayjs(plan.prochaine_echeance), base_calcul: plan.base_calcul,
    declencheur: plan.declencheur || 'calendrier', compteur_id: plan.compteur_id ?? undefined, seuil_pas: plan.seuil_pas ?? undefined, prochain_seuil: plan.prochain_seuil ?? undefined,
    delai_generation_jours: plan.delai_generation_jours, qui: plan.prestataire_id ? 'prestataire' : 'corps',
    corps_metier_id: plan.corps_metier_id ?? undefined, prestataire_id: plan.prestataire_id ?? undefined,
  } : {
    priorite: 'P3', points: [], cible: 'equipement', equipement_id: equipementId, frequence_nombre: 1, frequence_unite: 'annee', base_calcul: 'prevue',
    declencheur: 'calendrier', delai_generation_jours: 14, qui: 'corps',
  };

  const ETAPES = modification ? ['quoi', 'quand', 'qui', 'recap'] : ['quoi', 'ou', 'quand', 'qui', 'recap'];
  const cle = ETAPES[etape];
  const v = Form.useWatch([], form) as Saisie | undefined;
  const points = Form.useWatch('points', form) as PointSaisi[] | undefined;
  const requis = { required: true, message: t('prev.requis') };
  // Choix sans « required » : l'aria-required qu'antd pose sur le cadre d'un Select ou d'un groupe de boutons est refusé par axe-core.
  const choix = { validator: async (_: unknown, x: unknown) => { if (!x) throw new Error(t('prev.requis')); } };

  const champsEtape = (c: string): (string | (string | number)[])[] => {
    if (c === 'quoi') {
      const n = (form.getFieldValue('points') as PointSaisi[] | undefined)?.length || 0;
      return ['titre', 'categorie_id', 'priorite', 'duree_estimee_min', 'consignes',
        ...Array.from({ length: n }, (_, i) => [['points', i, 'libelle'], ['points', i, 'type'], ['points', i, 'unite'], ['points', i, 'valeur_min'], ['points', i, 'valeur_max']]).flat()];
    }
    if (c === 'ou') return ['cible', 'equipement_id', 'lieu_id'];
    if (c === 'quand') return ['declencheur', 'compteur_id', 'seuil_pas', 'prochain_seuil', 'frequence_nombre', 'frequence_unite', 'prochaine_echeance', 'base_calcul', 'delai_generation_jours'];
    if (c === 'qui') return ['qui', 'corps_metier_id', 'prestataire_id'];
    return [];
  };
  const suivant = async () => {
    if (cle === 'quand' && (await verifierSaisie())) return;
    try { await form.validateFields(champsEtape(cle)); } catch { return; /* messages sous les champs */ }
    setErreur(null);
    setEtape(etape + 1);
  };

  const echeance = v?.prochaine_echeance && dayjs.isDayjs(v.prochaine_echeance) ? v.prochaine_echeance : null;
  const delai = typeof v?.delai_generation_jours === 'number' ? v.delai_generation_jours : 14;
  const phrase = echeance ? t('prev.assistant.phrase').replace('{generation}', echeance.subtract(delai, 'day').format('DD/MM/YYYY')).replace('{echeance}', echeance.format('DD/MM/YYYY')) : '';

  const enregistrer = async () => {
    const s = form.getFieldsValue(true) as Saisie;
    const commun = {
      titre: (s.titre || '').trim(), categorie_id: s.categorie_id, priorite: s.priorite, duree_estimee_min: nombreOuNull(s.duree_estimee_min),
      consignes: (s.consignes || '').trim() || null,
      points: (s.points || []).map((p) => {
        const mesure = p.type === 'mesure';
        return { libelle: (p.libelle || '').trim(), type: p.type || 'case', unite: mesure && p.unite?.trim() ? p.unite.trim() : null,
          valeur_min: mesure ? nombreOuNull(p.valeur_min) : null, valeur_max: mesure ? nombreOuNull(p.valeur_max) : null };
      }),
      frequence_nombre: s.frequence_nombre, frequence_unite: s.frequence_unite,
      prochaine_echeance: s.prochaine_echeance ? s.prochaine_echeance.format('YYYY-MM-DD') : undefined,
      ...(s.declencheur === 'compteur' ? { declencheur: 'compteur', compteur_id: s.compteur_id, seuil_pas: s.seuil_pas, ...(typeof s.prochain_seuil === 'number' && { prochain_seuil: s.prochain_seuil }) }
        : plan?.compteur_id ? { declencheur: 'calendrier' } : {}),
      base_calcul: s.base_calcul, delai_generation_jours: s.delai_generation_jours,
      prestataire_id: s.qui === 'prestataire' ? s.prestataire_id ?? null : null, corps_metier_id: s.qui === 'corps' ? s.corps_metier_id ?? null : null,
    };
    setEnvoi(true);
    setErreur(null);
    try {
      const p = modification
        ? await api.put<PlanPreventif>(`/plans-preventifs/${plan!.id}`, commun)
        : await api.post<PlanPreventif>('/plans-preventifs', { ...(s.cible === 'lieu' ? { lieu_id: s.lieu_id } : { equipement_id: s.equipement_id }), ...commun });
      message.success(modification ? t('common.saved') : t('prev.assistant.cree').replace('{reference}', p?.reference || ''));
      onDone(p);
      onClose();
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setEnvoi(false); }
  };

  const equipementChoisi = equipements.find((e) => e.id === v?.equipement_id);
  const lieuChoisi = lieux.find((l) => l.id === v?.lieu_id);
  const categorieChoisie = categories.find((c) => c.id === v?.categorie_id);
  const quiChoisi = v?.qui === 'prestataire' ? prestataires.find((p) => p.id === v?.prestataire_id)?.nom : corps.find((c) => c.id === v?.corps_metier_id);
  const cibleTexte = modification
    ? (plan!.equipement_code ? `${plan!.equipement_code} · ${lang === 'nl' ? plan!.equipement_nom_nl : plan!.equipement_nom_fr}` : `${plan!.lieu_code} · ${lang === 'nl' ? plan!.lieu_nom_nl : plan!.lieu_nom_fr}`)
    : v?.cible === 'lieu' ? (lieuChoisi ? `${lieuChoisi.code} · ${lang === 'nl' ? lieuChoisi.nom_nl : lieuChoisi.nom_fr}` : '') : (equipementChoisi ? nomEq(equipementChoisi) : '');

  return (
    <Drawer open onClose={onClose} width={mobile ? '100%' : 640} destroyOnHidden
      title={modification ? `${t('prev.modifier')} · ${plan!.reference}` : t('prev.nouveau')}>
      <Steps current={etape} size="small" direction={mobile ? 'vertical' : 'horizontal'} style={{ marginBottom: 16 }}
        items={ETAPES.map((e) => ({ title: t(e === 'recap' ? 'prev.etape.recap' : `prev.etape.${e}`) }))} />
      <Form form={form} layout="vertical" initialValues={initiales} preserve>
        <div style={{ display: cle === 'quoi' ? 'block' : 'none' }}>
          <Form.Item name="titre" label={t('prev.champ.titre')} tooltip={hint('prev.titre')} rules={[{ ...requis, whitespace: true }, { min: 3, message: t('prev.titre.court') }, { max: 200 }]}>
            <Input maxLength={200} autoComplete="off" />
          </Form.Item>
          <Form.Item name="categorie_id" label={t('prev.champ.categorie')} tooltip={hint('prev.categorie')} rules={[choix]}>
            <TreeSelect<number> aria-label={t('prev.champ.categorie')} showSearch treeNodeFilterProp="title" treeData={arbreSelect} loading={arbre === null} style={{ width: '100%' }} />
          </Form.Item>
          <Space wrap size={16}>
            <Form.Item name="priorite" label={t('prev.champ.priorite')} tooltip={hint('prev.priorite')} rules={[choix]}>
              <Select aria-label={t('prev.champ.priorite')} style={{ width: 120 }} options={['P1', 'P2', 'P3', 'P4'].map((p) => ({ value: p, label: p }))} />
            </Form.Item>
            <Form.Item name="duree_estimee_min" label={t('prev.champ.duree')} tooltip={hint('prev.duree')}>
              <InputNumber min={15} max={10080} step={15} precision={0} style={{ width: 160 }} />
            </Form.Item>
          </Space>
          <Form.Item name="consignes" label={t('prev.champ.consignes')} tooltip={hint('prev.consignes')} rules={[{ max: 2000 }]}>
            <Input.TextArea rows={2} maxLength={2000} />
          </Form.Item>
          <Typography.Title level={3} style={{ fontSize: 15 }}>{t('prev.points').replace('{n}', String(points?.length || 0))}</Typography.Title>
          <Typography.Paragraph type="secondary" style={{ fontSize: 13 }}>{t('prev.assistant.points.aide')}</Typography.Paragraph>
          <Form.List name="points">
            {(champs, { add, remove, move }) => (
              <>
                {champs.map((c, i) => {
                  const mesure = points?.[i]?.type === 'mesure';
                  const n = i + 1;
                  return (
                    <div key={c.key} style={{ border: '1px solid var(--ant-color-border-secondary, #f0f0f0)', borderRadius: 6, padding: 8, marginBottom: 8 }}>
                      <Space wrap align="start" size={8}>
                        <Form.Item name={[c.name, 'libelle']} label={t('prev.point.n').replace('{n}', String(n))} tooltip={hint('prev.point.libelle')} rules={[{ ...requis, whitespace: true }, { max: 200 }]} style={{ marginBottom: 4 }}>
                          <Input maxLength={200} style={{ width: mobile ? 240 : 260 }} />
                        </Form.Item>
                        <Form.Item name={[c.name, 'type']} label={t('prev.point.type').replace('{n}', String(n))} tooltip={hint('prev.point.type')} rules={[choix]} style={{ marginBottom: 4 }}>
                          <Select aria-label={t('prev.point.type').replace('{n}', String(n))} style={{ width: 200 }}
                            options={TYPES_POINT.map((x) => ({ value: x, label: t(`prev.point.${x}`) }))} />
                        </Form.Item>
                      </Space>
                      {mesure && (
                        <Space wrap size={8}>
                          <Form.Item name={[c.name, 'unite']} label={t('prev.point.unite').replace('{n}', String(n))} tooltip={hint('prev.point.unite')} rules={[{ max: 20 }]} style={{ marginBottom: 4 }}>
                            <Input maxLength={20} style={{ width: 100 }} />
                          </Form.Item>
                          <Form.Item name={[c.name, 'valeur_min']} label={t('prev.point.minimum').replace('{n}', String(n))} tooltip={hint('prev.point.bornes')} style={{ marginBottom: 4 }}>
                            <InputNumber style={{ width: 120 }} />
                          </Form.Item>
                          <Form.Item name={[c.name, 'valeur_max']} label={t('prev.point.maximum').replace('{n}', String(n))} tooltip={hint('prev.point.bornes')} style={{ marginBottom: 4 }}
                            dependencies={[['points', c.name, 'valeur_min']]}
                            rules={[({ getFieldValue }) => ({ validator: (_, max) => {
                              const min = getFieldValue(['points', c.name, 'valeur_min']);
                              return typeof min === 'number' && typeof max === 'number' && min > max ? Promise.reject(new Error(t('prev.point.bornes'))) : Promise.resolve();
                            } })]}>
                            <InputNumber style={{ width: 120 }} />
                          </Form.Item>
                        </Space>
                      )}
                      <Space size={4}>
                        <Button size="small" icon={<ArrowUpOutlined />} disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={t('prev.point.monter').replace('{n}', String(n))} />
                        <Button size="small" icon={<ArrowDownOutlined />} disabled={i === champs.length - 1} onClick={() => move(i, i + 1)} aria-label={t('prev.point.descendre').replace('{n}', String(n))} />
                        <Button size="small" danger icon={<DeleteOutlined />} onClick={() => remove(c.name)} aria-label={t('prev.point.retirer').replace('{n}', String(n))} />
                      </Space>
                    </div>
                  );
                })}
                <Button icon={<PlusOutlined />} disabled={champs.length >= 50} onClick={() => add({ type: 'case', unite: null, valeur_min: null, valeur_max: null })}>{t('prev.point.ajouter')}</Button>
              </>
            )}
          </Form.List>
        </div>

        {!modification && (
          <div style={{ display: cle === 'ou' ? 'block' : 'none' }}>
            <Form.Item name="cible" label={t('prev.assistant.cible')} tooltip={hint('prev.cible')} rules={[choix]}>
              <Radio.Group options={[{ value: 'equipement', label: t('prev.assistant.cible.equipement') }, { value: 'lieu', label: t('prev.assistant.cible.lieu') }]} />
            </Form.Item>
            {v?.cible !== 'lieu' ? (
              <Form.Item name="equipement_id" label={t('prev.champ.equipement')} tooltip={hint('prev.equipement')} rules={[choix]}>
                <Select aria-label={t('prev.champ.equipement')} showSearch filterOption={false} onSearch={chercherEquipements}
                  options={equipements.map((e) => ({ value: e.id, label: nomEq(e) }))} style={{ width: '100%' }} />
              </Form.Item>
            ) : (
              <Form.Item name="lieu_id" label={t('prev.champ.lieu')} tooltip={hint('prev.lieu')} rules={[choix]}>
                <Select aria-label={t('prev.champ.lieu')} showSearch optionFilterProp="label"
                  options={lieux.map((l) => ({ value: l.id, label: `${l.code} · ${lang === 'nl' ? l.nom_nl : l.nom_fr}` }))} style={{ width: '100%' }} />
              </Form.Item>
            )}
          </div>
        )}

        <div style={{ display: cle === 'quand' ? 'block' : 'none' }}>
          {avecCompteurs && (
            <Form.Item name="declencheur" label={t('prev.champ.declencheur')} tooltip={hint('prev.declencheur')}>
              <Radio.Group options={[{ value: 'calendrier', label: t('prev.declencheur.calendrier') }, { value: 'compteur', label: t('prev.declencheur.compteur') }]} />
            </Form.Item>
          )}
          {v?.declencheur === 'compteur' && (
            <>
              {compteurs && !compteurs.length && <Alert type="warning" showIcon message={t('prev.compteur.aucun')} style={{ marginBottom: 16 }} />}
              <Form.Item name="compteur_id" label={t('prev.champ.compteur')} tooltip={hint('prev.compteur')} rules={[choix]}>
                <Select showSearch filterOption={false} onSearch={chercherCompteurs} loading={compteurs === null} style={{ width: '100%' }} onChange={() => form.setFieldValue('prochain_seuil', undefined)}
                  options={(compteurs || []).map((c) => ({ value: c.id, label: `${c.reference} · ${nomCompteur(c, lang)}${c.dernier_releve ? ` (${avecUnite(c.dernier_releve.valeur, 'h', lang)})` : ''}` }))} />
              </Form.Item>
              <Space wrap size={8} align="start">
                <Form.Item name="seuil_pas" label={t('prev.champ.seuil_pas')} tooltip={hint('prev.seuil_pas')} rules={[requis]}><InputNumber min={1} max={1000000} decimalSeparator="," style={{ width: 140 }} /></Form.Item>
                <Form.Item name="prochain_seuil" label={t('prev.champ.prochain_seuil')} tooltip={hint('prev.prochain_seuil')}><InputNumber min={0} max={1000000000} decimalSeparator="," style={{ width: 160 }} /></Form.Item>
              </Space>
              <Typography.Paragraph type="secondary">{t('prev.compteur.aide')}</Typography.Paragraph>
            </>
          )}
          <Space wrap size={8} align="start">
            <Form.Item name="frequence_nombre" label={t('prev.champ.tous_les')} tooltip={hint('prev.frequence')} rules={[requis]}>
              <InputNumber min={1} max={999} precision={0} style={{ width: 100 }} />
            </Form.Item>
            <Form.Item name="frequence_unite" label={t('prev.champ.unite')} tooltip={hint('prev.frequence')} rules={[choix]}>
              <Select aria-label={t('prev.champ.unite')} style={{ width: 140 }} options={UNITES.map((u) => ({ value: u, label: t(`prev.unite.${u}`) }))} />
            </Form.Item>
          </Space>
          <Form.Item name="prochaine_echeance" label={t('prev.champ.premiere')} tooltip={hint('prev.premiere')} rules={[requis]}>
            <ChampDate format="DD/MM/YYYY" disabledDate={(d) => d.isBefore(dayjs(), 'day')} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item name="delai_generation_jours" label={t('prev.champ.delai')} tooltip={hint('prev.delai')} rules={[requis]}>
            <InputNumber min={0} max={365} precision={0} style={{ width: 120 }} />
          </Form.Item>
          {phrase && <Alert type="info" showIcon message={phrase} style={{ marginBottom: 16 }} />}
          <Form.Item name="base_calcul" label={t('prev.champ.base')} tooltip={hint('prev.base')} rules={[choix]}>
            <Radio.Group options={[{ value: 'prevue', label: t('prev.base.choix.prevue') }, { value: 'realisation', label: t('prev.base.choix.realisation') }]} />
          </Form.Item>
        </div>

        <div style={{ display: cle === 'qui' ? 'block' : 'none' }}>
          <Form.Item name="qui" label={t('prev.assistant.qui')} tooltip={hint('prev.qui')} rules={[choix]}>
            <Radio.Group options={[{ value: 'corps', label: t('prev.assistant.qui.corps') }, { value: 'prestataire', label: t('prev.assistant.qui.prestataire') }]} />
          </Form.Item>
          {v?.qui === 'prestataire' ? (
            <Form.Item name="prestataire_id" label={t('prev.champ.prestataire')} tooltip={hint('prev.prestataire')} rules={[choix]}>
              <Select aria-label={t('prev.champ.prestataire')} showSearch optionFilterProp="label" options={prestataires.map((p) => ({ value: p.id, label: p.nom }))} style={{ width: '100%' }} />
            </Form.Item>
          ) : (
            <Form.Item name="corps_metier_id" label={t('cal.corps')} tooltip={hint('prev.corps')} rules={[choix]}>
              <Select aria-label={t('cal.corps')} showSearch optionFilterProp="label" options={corps.map((c) => ({ value: c.id, label: lbl(c) }))} style={{ width: '100%' }} />
            </Form.Item>
          )}
        </div>
      </Form>

      {cle === 'recap' && (
        <Descriptions size="small" column={1} bordered style={{ marginBottom: 16 }} items={[
          { key: 'quoi', label: t('prev.etape.quoi'), children: (
            <Space direction="vertical" size={0}>
              <span>{v?.titre}</span>
              <Typography.Text type="secondary">{[categorieChoisie ? lbl(categorieChoisie) : '', v?.priorite,
                v?.duree_estimee_min ? t('prev.duree').replace('{n}', String(v.duree_estimee_min)) : ''].filter(Boolean).join(' · ')}</Typography.Text>
              <Typography.Text type="secondary">{t('prev.points').replace('{n}', String(points?.length || 0))}</Typography.Text>
            </Space>
          ) },
          { key: 'ou', label: t('prev.etape.ou'), children: cibleTexte },
          { key: 'quand', label: t('prev.etape.quand'), children: (
            <Space direction="vertical" size={0}>
              <span>{v?.frequence_nombre && v?.frequence_unite ? frequencePlan(t, { frequence_nombre: v.frequence_nombre, frequence_unite: v.frequence_unite, compteur_id: v.declencheur === 'compteur' ? v.compteur_id : null,
                seuil_pas: v.seuil_pas, compteur_reference: compteurs?.find((c) => c.id === v.compteur_id)?.reference }) : ''}</span>
              <Typography.Text type="secondary">{phrase}</Typography.Text>
              <Typography.Text type="secondary">{majuscule(t(`prev.base.${v?.base_calcul || 'prevue'}`))}</Typography.Text>
            </Space>
          ) },
          { key: 'qui', label: t('prev.etape.qui'), children: typeof quiChoisi === 'string' ? quiChoisi : quiChoisi ? lbl(quiChoisi) : '' },
        ]} />
      )}
      {erreur && <Alert type="error" showIcon message={erreur} style={{ marginBottom: 16 }} role="alert" />}
      <Space wrap style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button onClick={() => (etape ? setEtape(etape - 1) : onClose())}>{etape ? t('resa.precedent') : t('common.cancel')}</Button>
        {cle !== 'recap'
          ? <Button type="primary" onClick={suivant}>{t('resa.suivant')}</Button>
          : <Button type="primary" loading={envoi} onClick={enregistrer}>{modification ? t('common.save') : t('prev.assistant.creer')}</Button>}
      </Space>
    </Drawer>
  );
}

/** Fiche d'un équipement : « Créer un plan préventif » (qui gère le préventif, module actif). */
export function BoutonPlanEquipement({ equipementId }: { equipementId: number }) {
  const { t } = useI18n();
  const { roles, entite } = useAuth();
  const catalogue = useRoles();
  const { modules, loaded } = useModules();
  const [ouvert, setOuvert] = useState(false);
  if (!entite || !hasPermission(catalogue, roles, 'preventif:gerer') || (loaded && !moduleActif(modules, 'preventif'))) return null;
  return (
    <>
      <Button icon={<ScheduleOutlined />} onClick={() => setOuvert(true)}>{t('prev.creer_pour_equipement')}</Button>
      {ouvert && <AssistantPlanPreventif equipementId={equipementId} onClose={() => setOuvert(false)} onDone={() => {}} />}
    </>
  );
}
