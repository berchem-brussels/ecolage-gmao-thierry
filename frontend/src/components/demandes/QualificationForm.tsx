/**
 * Qualification d'une demande sur un seul écran (version 0.9.0 ; cahier des charges GES-04, PRI-01 ; DV-90, DV-91).
 * Catégorie (recherche dans le catalogue de l'entité), priorité en boutons avec la priorité proposée rappelée, motif
 * obligatoire quand la priorité diffère de la proposition, lieu précisé (même choix que le formulaire de demande),
 * durée estimée, date convenue pour une priorité sans délai de fin, consignes à l'ouvrier, photos du service visibles
 * ou non par le demandeur. Le serveur refait tous les contrôles (services/qualification.js) ; un refus s'affiche et la
 * saisie reste (ERG-09). 0.19.0 (GES-04, REF-06) : corps de métier, proposé par la catégorie et changé avec elle tant
 * que la personne suit la proposition ; vide : aucun. Les tâches arrivent à l'étape 21. Pas de compteur de caractères
 * sous les zones de texte : il recouvrirait l'explication (même choix que les Réglages de l'entité, 0.7.0).
 * 0.26.0 (étape 21 B, point 1 ; PRI-05) : impact (une personne, un service, tout un bâtiment) et urgence (faible,
 * moyenne, forte), facultatifs mais ensemble ; notés, la priorité proposée est celle de la matrice de l'entité (rendue
 * par le serveur), la priorité suit la proposition tant que la personne ne s'en écarte pas, et le motif se compte par
 * rapport à elle. « Effacer » retire les deux.
 */
import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Form, InputNumber, Radio, Select, Space, Switch, TreeSelect, Typography, message } from 'antd';
import ZoneTexte from '../ZoneTexte';
import PhotoLieu from './PhotoLieu';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError, qs } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import type { ArbreCategories, Categorie, PrioriteFiche } from '../../referentiel';
import { type Demande, type LieuChoisi, type Impact, type Urgence, IMPACTS, URGENCES } from '../../demandes';
import LieuPicker from './LieuPicker';
import EquipementPicker from './EquipementPicker';
import { obligatoire } from '../../validation';
import { ChampDate, useSaisieRetenue } from '../ChampDate';

/** Rôle ARIA du groupe : Form.Item y pose aria-required, permis seulement sur un radiogroup (axe-core). */
const GROUPE_RADIO = { role: 'radiogroup' } as Record<string, string>;

interface ValeurListe { id: number; libelle_fr: string; libelle_nl: string; is_active: number }
interface Valeurs { impact?: Impact | null; urgence?: Urgence | null; corps_metier_id?: number | null; priorite: string; motif_priorite?: string; duree_heures?: number | null; consignes?: string; photos_visibles: boolean; date_convenue?: Dayjs | null }

export default function QualificationForm({ d, onDone, onCancel }: { d: Demande; onDone: (d: Demande) => void; onCancel: () => void }) {
  const { t, lang, hint } = useI18n();
  const verifierSaisie = useSaisieRetenue();
  const [form] = Form.useForm<Valeurs>();
  const [arbre, setArbre] = useState<Categorie[] | null>(null);
  const [priorites, setPriorites] = useState<PrioriteFiche[]>([]);
  const [categorieId, setCategorieId] = useState<number>(d.categorie_id);
  const [lieu, setLieu] = useState<LieuChoisi | null>({ id: d.lieu_id, code: d.lieu_code, nom_fr: d.lieu_nom_fr, nom_nl: d.lieu_nom_nl, chemin: d.lieu_chemin });
  // 0.35.0 (étape 27, point 2 ; GES-04, M-14) : équipement précisé ; le picker le retire s'il n'est pas dans le bâtiment du lieu.
  const [equipement, setEquipement] = useState<number | null>(d.equipement_id ?? null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const priorite = Form.useWatch('priorite', form);
  const impact = Form.useWatch('impact', form) ?? null;
  const urgence = Form.useWatch('urgence', form) ?? null;

  const [corpsListe, setCorpsListe] = useState<ValeurListe[]>([]);
  useEffect(() => {
    api.page<ValeurListe>(`/listes-valeurs${qs({ liste: 'corps_metier', limit: 200 })}`).then((r) => setCorpsListe(r.data)).catch(() => setCorpsListe([]));
    api.get<ArbreCategories>('/categories/arbre').then((r) => setArbre(r.domaines)).catch(() => setArbre([]));
    api.page<PrioriteFiche>('/priorites').then((r) => setPriorites(r.data)).catch(() => setPriorites([]));
  }, []);

  const lbl = (o: { libelle_fr: string; libelle_nl: string }) => (lang === 'nl' ? o.libelle_nl : o.libelle_fr);
  const categories = useMemo(() => (arbre || []).flatMap((dom) => [dom, ...(dom.natures || [])]), [arbre]);
  // Nature, ou domaine sans nature active : seules catégories admises (même règle que le dépôt).
  const arbreSelect = useMemo(() => (arbre || []).map((dom) => ({
    value: dom.id, title: lbl(dom), selectable: !(dom.natures || []).length,
    children: (dom.natures || []).map((n) => ({ value: n.id, title: `${lbl(n)}` })),
  })), [arbre, lang]);
  const cat = categories.find((c) => c.id === categorieId);
  // Priorité proposée : P1 si un danger est signalé, sinon celle de la matrice (impact et urgence notés), sinon celle de
  // la catégorie choisie.
  const parMatrice = (i: Impact | null, u: Urgence | null) => (i && u && d.matrice ? d.matrice[i]?.[u] || null : null);
  const propositionCategorie = cat?.priorite_effective || (categorieId === d.categorie_id && !d.impact ? d.priorite_proposee : null) || null;
  const proposee = d.danger === 1 ? 'P1' : parMatrice(impact, urgence) || propositionCategorie;
  const matriceIncomplete = (impact === null) !== (urgence === null);
  const motifRequis = !!proposee && !!priorite && priorite !== proposee;
  const prio = priorites.find((p) => p.code === priorite);
  const sansFin = !!prio && prio.fin === null;

  // Corps de métier proposé : celui de la catégorie (0.19.0). Une demande jamais qualifiée le reçoit quand l'arbre arrive.
  const corpsPropose = cat?.corps_metier_effectif_id ?? null;
  useEffect(() => {
    if (arbre && d.corps_metier_id == null && !form.isFieldTouched('corps_metier_id') && d.etat === 'a_qualifier') form.setFieldsValue({ corps_metier_id: corpsPropose });
  }, [arbre]);

  /** Impact ou urgence changé : tant que la personne suit la proposition, la priorité suit la nouvelle. */
  const changerMatrice = (champ: 'impact' | 'urgence', v: string | null) => {
    const i = champ === 'impact' ? (v as Impact | null) : impact;
    const u = champ === 'urgence' ? (v as Urgence | null) : urgence;
    const nouvelle = d.danger === 1 ? 'P1' : parMatrice(i, u) || propositionCategorie;
    if (nouvelle && form.getFieldValue('priorite') === proposee) form.setFieldsValue({ priorite: nouvelle });
  };

  const choisirCategorie = (id: number) => {
    setCategorieId(id);
    const c = categories.find((x) => x.id === id);
    // Tant que la personne suit la proposition, le corps de métier suit la nouvelle catégorie.
    if (c && (form.getFieldValue('corps_metier_id') ?? null) === corpsPropose) form.setFieldsValue({ corps_metier_id: c.corps_metier_effectif_id ?? null });
    // Tant que la personne suit la proposition, la priorité suit la nouvelle catégorie.
    const actuelle = form.getFieldValue('priorite');
    if (c && d.danger !== 1 && actuelle === proposee) form.setFieldsValue({ priorite: c.priorite_effective });
  };

  const envoyer = async (v: Valeurs) => {
    if (await verifierSaisie()) return; // 0.21.3 (DV-176) : date ou heure tapée non retenue : rien ne part.
    if (!lieu) return;
    if (matriceIncomplete) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const corps: Record<string, unknown> = {
        categorie_id: categorieId, lieu_id: lieu.id, priorite: v.priorite, corps_metier_id: v.corps_metier_id ?? null,
        // 0.35.0 : l'équipement ne part que s'il change (absent, le serveur garde celui déjà noté dans le même bâtiment).
        ...(equipement !== (d.equipement_id ?? null) ? { equipement_id: equipement } : {}),
        // Impact et urgence : seulement quand le serveur a rendu la matrice (service technique).
        ...(d.matrice ? { impact: v.impact ?? null, urgence: v.urgence ?? null } : {}),
        motif_priorite: motifRequis ? v.motif_priorite?.trim() || null : null,
        duree_estimee_minutes: v.duree_heures ? Math.round(v.duree_heures * 60) : null,
        consignes: v.consignes?.trim() || null,
        photos_visibles: v.photos_visibles ? 1 : 0,
        date_convenue: sansFin && v.date_convenue ? v.date_convenue.format('YYYY-MM-DD') : null,
      };
      const r = await api.post<Demande>(`/demandes/${d.id}/qualifier`, corps);
      message.success(t('qualif.ok'));
      onDone(r);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setEnvoi(false); }
  };

  return (
    <Form<Valeurs> form={form} layout="vertical" onFinish={envoyer} requiredMark="optional"
      initialValues={{
        impact: d.impact ?? null, urgence: d.urgence ?? null,
        corps_metier_id: d.corps_metier_id ?? null, priorite: d.priorite || proposee || 'P3', motif_priorite: d.motif_priorite || '', consignes: d.consignes || '',
        duree_heures: d.duree_estimee_minutes ? d.duree_estimee_minutes / 60 : null, photos_visibles: d.photos_visibles !== 0,
        date_convenue: d.date_convenue ? dayjs(d.date_convenue) : null,
      }}>
      <Typography.Paragraph type="secondary">{t('qualif.intro')}</Typography.Paragraph>
      {/* 0.13.0 (DV-101) : la photo de l'endroit aide à confirmer le lieu et à rédiger les consignes. */}
      {d.photo_lieu && <div style={{ marginBottom: 16 }}><PhotoLieu photo={d.photo_lieu} /></div>}
      <Form.Item label={t('qualif.categorie')} required>
        <TreeSelect<number> aria-label={t('qualif.categorie')} showSearch treeNodeFilterProp="title" treeDefaultExpandAll={false}
          value={categorieId} onChange={choisirCategorie} treeData={arbreSelect} loading={arbre === null} style={{ width: '100%' }}
          placeholder={t('qualif.categorie.placeholder')} />
      </Form.Item>
      <Form.Item name="corps_metier_id" label={t('qualif.corps')} tooltip={hint('qualif.corps')}
        extra={corpsPropose ? `${t('qualif.corps.propose')} ${lbl(corpsListe.find((x) => x.id === corpsPropose) || { libelle_fr: '', libelle_nl: '' })}` : t('qualif.corps.aucun_propose')}>
        <Select<number> className="qualif-corps" allowClear showSearch optionFilterProp="label" aria-label={t('qualif.corps')} placeholder={t('qualif.corps.aucun')}
          options={corpsListe.filter((v) => v.is_active || v.id === d.corps_metier_id).map((v) => ({ value: v.id, label: lbl(v) }))} />
      </Form.Item>
      {/* 0.26.0 (étape 21 B, point 1 ; PRI-05) : matrice impact et urgence, facultative. */}
      {d.matrice && (
        <fieldset className="qualif-matrice" style={{ border: 0, padding: 0, margin: 0 }}>
          <Form.Item name="impact" label={t('qualif.impact')} tooltip={hint('qualif.impact')}
            validateStatus={matriceIncomplete && !impact ? 'error' : undefined} help={matriceIncomplete && !impact ? t('qualif.matrice.les_deux') : undefined}>
            <Radio.Group {...GROUPE_RADIO} optionType="button" aria-label={t('qualif.impact')} onChange={(e) => changerMatrice('impact', e.target.value)}
              options={IMPACTS.map((x) => ({ value: x, label: t(`qualif.impact.${x}`) }))} />
          </Form.Item>
          <Form.Item name="urgence" label={t('qualif.urgence')} tooltip={hint('qualif.urgence')}
            validateStatus={matriceIncomplete && !urgence ? 'error' : undefined} help={matriceIncomplete && !urgence ? t('qualif.matrice.les_deux') : undefined}>
            <Radio.Group {...GROUPE_RADIO} optionType="button" aria-label={t('qualif.urgence')} onChange={(e) => changerMatrice('urgence', e.target.value)}
              options={URGENCES.map((x) => ({ value: x, label: t(`qualif.urgence.${x}`) }))} />
          </Form.Item>
          {(impact || urgence) && (
            <Button size="small" type="link" style={{ paddingInline: 0, marginTop: -12, marginBottom: 12 }}
              onClick={() => { form.setFieldsValue({ impact: null, urgence: null }); changerMatrice('impact', null); }}>{t('qualif.matrice.effacer')}</Button>
          )}
        </fieldset>
      )}
      <Form.Item name="priorite" label={t('qualif.priorite')} tooltip={hint('qualif.priorite')} rules={[obligatoire(t)]}
        extra={proposee ? `${t('qualif.proposee')} ${proposee}${d.danger === 1 ? ` (${t('qualif.proposee.danger')})` : parMatrice(impact, urgence) ? ` (${t('qualif.proposee.matrice')})` : ''}` : undefined}>
        <Radio.Group {...GROUPE_RADIO} className="qualif-priorite" optionType="button" buttonStyle="solid" aria-label={t('qualif.priorite')}
          options={(priorites.length ? priorites.map((p) => p.code) : ['P1', 'P2', 'P3', 'P4']).map((code) => {
            const p = priorites.find((x) => x.code === code);
            return { value: code, label: p ? `${code} · ${lbl(p)}` : code };
          })} />
      </Form.Item>
      {motifRequis && (
        <Form.Item name="motif_priorite" label={t('qualif.motif')} tooltip={hint('qualif.motif')} extra={t('qualif.motif.aide')}
          rules={[{ required: true, whitespace: true, message: t('qualif.motif.requis') }]}>
          <ZoneTexte rows={2} maxLength={500} />
        </Form.Item>
      )}
      <Form.Item label={t('qualif.lieu')} required>
        <LieuPicker value={lieu} onChange={setLieu} />
        <EquipementPicker lieu={lieu} value={equipement} onChange={setEquipement} />
      </Form.Item>
      <Form.Item name="duree_heures" label={t('qualif.duree')} tooltip={hint('qualif.duree')} extra={t('qualif.duree.aide')}>
        <InputNumber min={0.25} max={168} step={0.25} decimalSeparator="," addonAfter={t('qualif.duree.heures')} style={{ width: 200 }} />
      </Form.Item>
      {sansFin && (
        <Form.Item name="date_convenue" label={t('qualif.date_convenue')} tooltip={hint('qualif.date_convenue')} extra={t('qualif.date_convenue.aide')}>
          <ChampDate format="DD/MM/YYYY" disabledDate={(j) => j.isBefore(dayjs(), 'day') || j.isAfter(dayjs().add(2, 'year'))} />
        </Form.Item>
      )}
      <Form.Item name="consignes" label={t('qualif.consignes')} tooltip={hint('qualif.consignes')} extra={t('qualif.consignes.aide')}>
        <ZoneTexte rows={3} maxLength={2000} />
      </Form.Item>
      <Form.Item name="photos_visibles" label={t('qualif.photos')} tooltip={hint('qualif.photos')} valuePropName="checked" extra={t('qualif.photos.aide')}>
        <Switch aria-label={t('qualif.photos')} checkedChildren={t('qualif.oui')} unCheckedChildren={t('qualif.non')} />
      </Form.Item>
      {erreur && <Alert type="error" showIcon message={erreur} style={{ marginBottom: 12 }} role="alert" />}
      <Space wrap>
        <Button type="primary" htmlType="submit" loading={envoi}>{d.etat === 'a_qualifier' ? t('qualif.envoyer') : t('qualif.enregistrer')}</Button>
        <Button onClick={onCancel}>{t('common.cancel')}</Button>
      </Space>
    </Form>
  );
}
