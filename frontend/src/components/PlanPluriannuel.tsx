/**
 * Plan pluriannuel d'entretien (cahier des charges PAT-07 ; 0.35.0, étape 27, point 6 ; DV-244), sous la fiche d'un
 * bâtiment (Patrimoine) ; l'écran « Plan pluriannuel » (pages/PlanPluriannuelPage.tsx) en donne la synthèse.
 *   - Lecture : service technique (« lieux:gerer » ou « demandes:traiter ») ; pour les autres, rien n'est affiché ni
 *     demandé au serveur (les montants sont budgétaires). Actions groupées par année, avec le total de l'année et le
 *     nombre d'actions « à chiffrer » ; priorité, état, report (année initiale), équipement, nature, coût estimé TVAC.
 *   - Gestion (« lieux:gerer », bâtiment actif) : ajouter une action, la modifier (une année plus tardive la fait passer
 *     « reportée » côté serveur), l'abandonner avec un motif. Le serveur contrôle chaque écriture ; l'écran propose.
 * Les formulaires (ActionModal, AbandonModal) servent aussi à l'écran « Plan pluriannuel ».
 */
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, Form, Input, InputNumber, List, Modal, Select, Space, Tag, Typography, message } from 'antd';
import { EditOutlined, PlusOutlined, StopOutlined } from '@ant-design/icons';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import type { Lang } from '../i18n';

export type Priorite = 'obligatoire' | 'necessaire' | 'souhaitable';
export type EtatAction = 'prevue' | 'budgetee' | 'en_cours' | 'realisee' | 'reportee' | 'abandonnee';
export interface ActionPlan {
  id: number; entite_id: number; reference: string; lieu_id: number; batiment_code: string; batiment_nom_fr: string; batiment_nom_nl: string;
  equipement_id: number | null; equipement_code: string | null; equipement_nom_fr: string | null; equipement_nom_nl: string | null;
  annee: number; annee_initiale: number; titre: string; description: string | null; nature_id: number | null; nature_code: string | null;
  nature_libelle_fr: string | null; nature_libelle_nl: string | null; cout_estime: number | null; priorite: Priorite; etat: EtatAction;
  motif_abandon: string | null; created_at: string; updated_at: string;
}
export interface SaisieAction {
  lieu_id?: number; annee: number; titre: string; description?: string | null; nature_id?: number | null; cout_estime?: number | null;
  priorite: Priorite; equipement_id?: number | null; etat?: EtatAction;
}
interface Valeur { id: number; code?: string; libelle_fr: string; libelle_nl: string; is_active: number }
interface Equipement { id: number; code: string; nom_fr: string; nom_nl: string; is_active: number }

export const PRIORITES: Priorite[] = ['obligatoire', 'necessaire', 'souhaitable'];
export const ETATS: EtatAction[] = ['prevue', 'budgetee', 'en_cours', 'realisee', 'reportee', 'abandonnee'];
export const COULEUR_PRIORITE: Record<Priorite, string | undefined> = { obligatoire: 'red', necessaire: 'gold', souhaitable: undefined };
export const COULEUR_ETAT: Record<EtatAction, string | undefined> = {
  prevue: undefined, budgetee: 'blue', en_cours: 'processing', realisee: 'green', reportee: 'orange', abandonnee: 'default',
};
const LECTURE = ['lieux:gerer', 'demandes:traiter'];
const HORIZON = 10;

/** Montant en euros entiers, à la manière de la langue (« 192 500 € ») ; vide s'il est à chiffrer. */
export function euros(n: number | null | undefined, lang: Lang): string {
  if (n === null || n === undefined) return '';
  return new Intl.NumberFormat(lang === 'nl' ? 'nl-BE' : 'fr-BE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(n);
}

/** Année en cours à Bruxelles. */
export const anneeCourante = () => Number(new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' }).slice(0, 4));

/** Années proposées : l'année en cours et les neuf suivantes ; l'année déjà choisie d'une action reste proposée. */
export function anneesPlan(choisie?: number): number[] {
  const a = anneeCourante();
  const annees = Array.from({ length: HORIZON }, (_, k) => a + k);
  if (choisie && !annees.includes(choisie)) return [...annees, choisie].sort((x, y) => x - y);
  return annees;
}

/** Actions groupées par année (ordre du serveur gardé dans l'année) ; total chiffré et nombre d'actions « à chiffrer ». */
export function parAnnee(actions: ActionPlan[]) {
  const groupes = new Map<number, { annee: number; actions: ActionPlan[]; total: number; aChiffrer: number }>();
  for (const a of actions) {
    if (!groupes.has(a.annee)) groupes.set(a.annee, { annee: a.annee, actions: [], total: 0, aChiffrer: 0 });
    const g = groupes.get(a.annee)!;
    g.actions.push(a);
    if (a.cout_estime === null || a.cout_estime === undefined) g.aChiffrer += 1; else g.total += a.cout_estime;
  }
  return [...groupes.values()].sort((x, y) => x.annee - y.annee);
}

/** Corps envoyé : textes nettoyés, champs vides à null ; l'état seulement s'il est donné (modification). */
export function corpsAction(v: SaisieAction): Record<string, unknown> {
  const texte = (s: string | null | undefined) => (typeof s === 'string' && s.trim() ? s.trim() : null);
  const corps: Record<string, unknown> = {
    annee: v.annee, titre: v.titre.trim(), description: texte(v.description), nature_id: v.nature_id ?? null,
    cout_estime: v.cout_estime ?? null, priorite: v.priorite, equipement_id: v.equipement_id ?? null,
  };
  if (v.etat) corps.etat = v.etat;
  return corps;
}

/** Réponse inattendue (serveur d'une autre version, erreur de réseau) : seules les lignes de la bonne forme. */
export const valides = (r: unknown): ActionPlan[] => (Array.isArray(r) ? r.filter((a): a is ActionPlan => !!a && typeof a === 'object'
  && typeof (a as ActionPlan).reference === 'string' && typeof (a as ActionPlan).annee === 'number') : []);

/** Texte traduit avec ses valeurs ({n}, {annee}). */
export const avec = (texte: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), texte);

/** Lecture et gestion selon les rôles de l'entité active. */
export function useDroitsPlan(canEdit = true) {
  const { roles, entite } = useAuth();
  const catalogue = useRoles();
  const lit = !!entite && LECTURE.some((p) => hasPermission(catalogue, roles, p));
  const gere = canEdit && !!entite && hasPermission(catalogue, roles, 'lieux:gerer');
  return { lit, gere };
}

/** Étiquette d'état, avec l'année initiale quand l'action a changé d'année. */
export function EtatTag({ action }: { action: ActionPlan }) {
  const { t } = useI18n();
  const texte = t(`ppe.etat.${action.etat}`);
  return (
    <Tag color={COULEUR_ETAT[action.etat]} style={{ marginInlineEnd: 0 }}>
      {action.annee_initiale !== action.annee ? avec(t('ppe.etat.avec_initiale'), { etat: texte, annee: action.annee_initiale }) : texte}
    </Tag>
  );
}

type Modale = { type: 'ajout' } | { type: 'modif'; action: ActionPlan } | { type: 'abandon'; action: ActionPlan } | null;

export default function PlanPluriannuel({ lieuId, actif, canEdit }: { lieuId: number; actif: boolean; canEdit: boolean }) {
  const { t, lang } = useI18n();
  const { lit, gere } = useDroitsPlan(canEdit);
  const [actions, setActions] = useState<ActionPlan[] | null>(null);
  const [modale, setModale] = useState<Modale>(null);

  const charger = useCallback(() => {
    if (!lit) return;
    api.page<ActionPlan>(`/plan-pluriannuel${qs({ lieu_id: lieuId, limit: 200 })}`).then((r) => setActions(valides(r.data))).catch(() => setActions([]));
  }, [lit, lieuId]);
  useEffect(() => { charger(); }, [charger]);

  if (!lit || actions === null) return null;
  const nature = (a: ActionPlan) => (lang === 'nl' ? a.nature_libelle_nl : a.nature_libelle_fr);
  const groupes = parAnnee(actions);

  return (
    <Card size="small" style={{ marginBottom: 16 }} title={t('ppe.titre.batiment')}
      extra={(
        <Space wrap size={8}>
          <Link to={`/plan-pluriannuel${qs({ lieu: lieuId })}`}>{t('ppe.voir_tout')}</Link>
          {gere && actif && <Button size="small" icon={<PlusOutlined />} onClick={() => setModale({ type: 'ajout' })}>{t('ppe.ajouter')}</Button>}
        </Space>
      )}>
      {!actions.length && <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>{t('ppe.aucune.batiment')}</Typography.Paragraph>}
      {groupes.map((g) => (
        <div key={g.annee} style={{ marginBottom: 12 }}>
          <Typography.Title level={3} style={{ fontSize: 15, margin: '8px 0 4px' }}>
            {[String(g.annee), euros(g.total, lang), g.aChiffrer ? avec(t('ppe.a_chiffrer.n'), { n: g.aChiffrer }) : ''].filter(Boolean).join(' · ')}
          </Typography.Title>
          <List<ActionPlan> size="small" dataSource={g.actions} renderItem={(a) => (
            <List.Item style={{ alignItems: 'flex-start', flexWrap: 'wrap' }} actions={gere && actif ? [
              <Button key="e" size="small" icon={<EditOutlined />} onClick={() => setModale({ type: 'modif', action: a })} aria-label={`${t('common.edit')} · ${a.reference}`}>{t('common.edit')}</Button>,
              <Button key="a" size="small" danger icon={<StopOutlined />} onClick={() => setModale({ type: 'abandon', action: a })} aria-label={`${t('ppe.abandonner')} · ${a.reference}`}>{t('ppe.abandonner')}</Button>,
            ] : undefined}>
              <Space direction="vertical" size={2} style={{ minWidth: 0 }}>
                <Typography.Text strong>{`${a.reference} · ${a.titre}`}</Typography.Text>
                <Space wrap size={4}>
                  <Tag color={COULEUR_PRIORITE[a.priorite]} style={{ marginInlineEnd: 0 }}>{t(`ppe.priorite.${a.priorite}`)}</Tag>
                  <EtatTag action={a} />
                  {a.cout_estime === null ? <Tag style={{ marginInlineEnd: 0 }}>{t('ppe.a_chiffrer')}</Tag> : <Typography.Text>{euros(a.cout_estime, lang)}</Typography.Text>}
                </Space>
                {nature(a) && <Typography.Text type="secondary" style={{ fontSize: 13 }}>{nature(a)}</Typography.Text>}
                {a.equipement_code && <Typography.Text type="secondary" style={{ fontSize: 13 }}>{`${a.equipement_code} · ${lang === 'nl' ? a.equipement_nom_nl : a.equipement_nom_fr}`}</Typography.Text>}
                {a.description && <Typography.Text type="secondary" style={{ fontSize: 13, whiteSpace: 'pre-line' }}>{a.description}</Typography.Text>}
              </Space>
            </List.Item>
          )} />
        </div>
      ))}
      {gere && modale?.type === 'ajout' && <ActionModal lieuId={lieuId} onClose={() => setModale(null)} onDone={charger} />}
      {gere && modale?.type === 'modif' && <ActionModal action={modale.action} onClose={() => setModale(null)} onDone={charger} />}
      {gere && modale?.type === 'abandon' && <AbandonModal action={modale.action} onClose={() => setModale(null)} onDone={charger} />}
    </Card>
  );
}

const erreur = (t: (k: string) => string) => (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));

function useNatures(courante: number | null | undefined) {
  const { lang } = useI18n();
  const [valeurs, setValeurs] = useState<Valeur[]>([]);
  useEffect(() => {
    api.page<Valeur>(`/listes-valeurs${qs({ liste: 'nature_action_pluriannuelle', limit: 200 })}`).then((r) => setValeurs(Array.isArray(r.data) ? r.data : [])).catch(() => setValeurs([]));
  }, []);
  return valeurs.filter((v) => v.is_active || v.id === courante).map((v) => ({ value: v.id, label: lang === 'nl' ? v.libelle_nl : v.libelle_fr }));
}

/** Équipements actifs du bâtiment (et de tout ce qu'il contient) ; l'équipement déjà choisi reste proposé. */
function useEquipements(lieuId: number | undefined, courant: { id: number | null; code: string | null; nom_fr: string | null; nom_nl: string | null }) {
  const { lang } = useI18n();
  const [liste, setListe] = useState<Equipement[]>([]);
  useEffect(() => {
    if (!lieuId) { setListe([]); return; }
    api.page<Equipement>(`/equipements${qs({ lieu_id: lieuId, is_active: 1, limit: 200 })}`).then((r) => setListe(Array.isArray(r.data) ? r.data : [])).catch(() => setListe([]));
  }, [lieuId]);
  const options = liste.map((e) => ({ value: e.id, label: `${e.code} · ${lang === 'nl' ? e.nom_nl : e.nom_fr}` }));
  if (courant.id && !options.some((o) => o.value === courant.id)) {
    options.unshift({ value: courant.id, label: `${courant.code} · ${lang === 'nl' ? courant.nom_nl : courant.nom_fr}` });
  }
  return options;
}

/**
 * Ajout (lieuId fixé, ou bâtiment à choisir parmi « batiments » sur l'écran du plan) ou modification d'une action.
 * Le bâtiment ne change jamais après la création.
 */
export function ActionModal({ action, lieuId, batiments, onClose, onDone }: {
  action?: ActionPlan; lieuId?: number; batiments?: { value: number; label: string }[]; onClose: () => void; onDone: () => void;
}) {
  const { t, hint, lang } = useI18n();
  const [form] = Form.useForm<SaisieAction>();
  const [envoi, setEnvoi] = useState(false);
  const lieuChoisi = Form.useWatch('lieu_id', form);
  const batiment = action ? action.lieu_id : lieuId ?? lieuChoisi;
  const natures = useNatures(action?.nature_id);
  const equipements = useEquipements(batiment, { id: action?.equipement_id ?? null, code: action?.equipement_code ?? null,
    nom_fr: action?.equipement_nom_fr ?? null, nom_nl: action?.equipement_nom_nl ?? null });
  const requis = { required: true, message: t('ppe.requis') };
  // Liste de choix : contrôle par une règle sans « required » (antd poserait aria-required sur le bloc du Select, refusé par axe-core).
  const choisi = { validator: (_: unknown, v: unknown) => (v === undefined || v === null || v === '' ? Promise.reject(new Error(t('ppe.requis'))) : Promise.resolve()) };
  const enregistrer = async (v: SaisieAction) => {
    setEnvoi(true);
    try {
      if (action) await api.put(`/plan-pluriannuel/${action.id}`, corpsAction(v));
      else await api.post('/plan-pluriannuel', { lieu_id: lieuId ?? v.lieu_id, ...corpsAction({ ...v, etat: undefined }) });
      message.success(t('common.saved'));
      onClose();
      onDone();
    } catch (e) { erreur(t)(e); } finally { setEnvoi(false); }
  };
  const initiales: Partial<SaisieAction> = action ? {
    annee: action.annee, titre: action.titre, description: action.description, nature_id: action.nature_id, cout_estime: action.cout_estime,
    priorite: action.priorite, equipement_id: action.equipement_id, etat: action.etat === 'abandonnee' ? 'prevue' : action.etat,
  } : { annee: anneeCourante(), priorite: 'necessaire', nature_id: null, equipement_id: null, cout_estime: null };
  return (
    <Modal open onCancel={onClose} destroyOnHidden width={600} title={action ? `${t('common.edit')} · ${action.reference}` : t('ppe.ajouter')}
      okText={t('common.save')} cancelText={t('common.cancel')} okButtonProps={{ htmlType: 'submit', form: 'ppe-action', loading: envoi }}>
      {action && <Typography.Paragraph type="secondary">{`${action.batiment_code} · ${lang === 'nl' ? action.batiment_nom_nl : action.batiment_nom_fr}`} · {t('ppe.report.aide')}</Typography.Paragraph>}
      <Form id="ppe-action" form={form} layout="vertical" onFinish={enregistrer} initialValues={initiales}>
        {!action && !lieuId && (
          <Form.Item name="lieu_id" label={t('ppe.champ.batiment')} tooltip={hint('ppe.batiment')} rules={[choisi]}>
            <Select showSearch optionFilterProp="label" options={batiments || []} />
          </Form.Item>
        )}
        <Form.Item name="annee" label={t('ppe.champ.annee')} tooltip={hint('ppe.annee')} rules={[choisi]}>
          <Select options={anneesPlan(action?.annee).map((a) => ({ value: a, label: String(a) }))} style={{ width: 140 }} />
        </Form.Item>
        <Form.Item name="titre" label={t('ppe.champ.titre')} tooltip={hint('ppe.titre')} rules={[{ ...requis, whitespace: true }, { max: 200 }]}>
          <Input maxLength={200} autoComplete="off" />
        </Form.Item>
        <Form.Item name="description" label={t('ppe.champ.description')} tooltip={hint('ppe.description')} rules={[{ max: 2000 }]}>
          <Input.TextArea rows={2} maxLength={2000} />
        </Form.Item>
        <Space wrap size={16} align="start">
          <Form.Item name="nature_id" label={t('ppe.champ.nature')} tooltip={hint('ppe.nature')}>
            <Select allowClear options={natures} style={{ minWidth: 220 }} />
          </Form.Item>
          <Form.Item name="cout_estime" label={t('ppe.champ.cout')} tooltip={hint('ppe.cout')}>
            <InputNumber min={0} max={99999999} precision={0} step={500} style={{ width: 180 }} />
          </Form.Item>
        </Space>
        <Space wrap size={16} align="start">
          <Form.Item name="priorite" label={t('ppe.champ.priorite')} tooltip={hint('ppe.priorite')} rules={[choisi]}>
            <Select options={PRIORITES.map((p) => ({ value: p, label: t(`ppe.priorite.${p}`) }))} style={{ minWidth: 180 }} />
          </Form.Item>
          {action && (
            <Form.Item name="etat" label={t('ppe.champ.etat')} tooltip={hint('ppe.etat')} rules={[choisi]}>
              <Select options={ETATS.filter((e) => e !== 'abandonnee').map((e) => ({ value: e, label: t(`ppe.etat.${e}`) }))} style={{ minWidth: 180 }} />
            </Form.Item>
          )}
        </Space>
        <Form.Item name="equipement_id" label={t('ppe.champ.equipement')} tooltip={hint('ppe.equipement')}>
          <Select allowClear showSearch optionFilterProp="label" options={equipements} disabled={!batiment} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export function AbandonModal({ action, onClose, onDone }: { action: ActionPlan; onClose: () => void; onDone: () => void }) {
  const { t, hint } = useI18n();
  const [form] = Form.useForm<{ motif: string }>();
  const [envoi, setEnvoi] = useState(false);
  const abandonner = async (v: { motif: string }) => {
    setEnvoi(true);
    try { await api.del(`/plan-pluriannuel/${action.id}`, { motif: v.motif.trim() }); message.success(t('ppe.abandon.ok')); onClose(); onDone(); } catch (e) {
      erreur(t)(e);
    } finally { setEnvoi(false); }
  };
  return (
    <Modal open onCancel={onClose} destroyOnHidden title={`${t('ppe.abandonner')} · ${action.reference}`} okText={t('ppe.abandonner')} cancelText={t('common.cancel')}
      okButtonProps={{ danger: true, htmlType: 'submit', form: 'ppe-abandon', loading: envoi }}>
      <Typography.Paragraph type="secondary">{t('ppe.abandon.aide')}</Typography.Paragraph>
      <Form id="ppe-abandon" form={form} layout="vertical" onFinish={abandonner}>
        <Form.Item name="motif" label={t('ppe.motif')} tooltip={hint('ppe.motif')} rules={[{ required: true, whitespace: true, message: t('ppe.requis') }, { max: 500 }]}>
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
