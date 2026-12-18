/**
 * Documents versionnés d'un bâtiment ou d'un équipement (cahier des charges PAT-03, PAT-01, REF-05 ; 0.35.0, étape 27,
 * point 4 ; DV-242), sous la fiche d'un bâtiment (Patrimoine) et dans le volet d'un équipement.
 *   - Lecture : service technique et ouvriers (« lieux:gerer », « demandes:traiter », « interventions:realiser ») ; pour
 *     les autres, rien n'est affiché ni demandé au serveur. Chaque document : référence, titre, catégorie, validité de la
 *     version en cours (valable, à renouveler dans le délai d'alerte, échu), téléchargement de la version en cours et des
 *     versions précédentes (PAT-03 : l'ancienne reste consultable).
 *   - Gestion (« lieux:gerer », cible active) : ajouter un document (titre, catégorie, délai d'alerte, premier fichier et
 *     sa date de validité facultatifs), déposer une nouvelle version avec sa date, modifier, retirer avec un motif,
 *     remettre en ligne. Le serveur contrôle chaque écriture ; l'écran ne fait que proposer.
 *   - Point 5 (PAT-04, DV-243) : sous un niveau, ce sont les plans de l'étage (« Plans de l'étage », « Ajouter un plan ») ;
 *     l'ajout propose la catégorie « Plans » et aucune alerte (un plan n'a pas d'échéance). Ils se consultent depuis la
 *     fiche d'un local du niveau (composant PlanEtage).
 */
import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Form, Input, InputNumber, List, Modal, Select, Space, Tag, Typography, message } from 'antd';
import { DownloadOutlined, EditOutlined, PlusOutlined, StopOutlined, UndoOutlined, UploadOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import { taille } from '../demandes';
import { ChampDate, useSaisieRetenue } from './ChampDate';

export interface VersionDoc { id: number; numero: number; nom: string; type: string; octets: number; valide_jusqu_au: string | null; created_at: string }
export interface DocumentPatrimoine {
  id: number; reference: string; lieu_id: number | null; equipement_id: number | null; titre: string; categorie_id: number | null;
  categorie_libelle_fr: string | null; categorie_libelle_nl: string | null; alerte_jours: number; is_active: 0 | 1; motif_desactivation?: string | null;
  version: VersionDoc | null; versions: VersionDoc[]; valide_jusqu_au: string | null; validite: 'valide' | 'proche' | 'echue' | 'sans';
}
interface Valeur { id: number; code?: string; libelle_fr: string; libelle_nl: string; is_active: number }

/** Chemin du dépôt d'une version (api.upload), avec sa date de validité si elle est donnée. */
export const cheminVersion = (id: number, date: string | null | undefined) =>
  `/documents-patrimoine/${id}/versions${date ? `?valide_jusqu_au=${encodeURIComponent(date)}` : ''}`;
/** Adresse du fichier d'une version, en cours ou ancienne (téléchargement authentifié par le cookie). */
export const fichierVersion = (id: number) => `/api/documents-patrimoine/versions/${id}/fichier`;

const LECTURE = ['lieux:gerer', 'demandes:traiter', 'interventions:realiser'];
const COULEUR = { valide: 'green', proche: 'orange', echue: 'red' } as const;
const jj = (iso: string) => dayjs(iso).format('DD/MM/YYYY');
const ACCEPT = 'application/pdf,image/jpeg,image/png';
/** Réponse inattendue (serveur d'une autre version, erreur de réseau) : seules les lignes de la bonne forme, la page ne tombe pas. */
const valides = (r: unknown): DocumentPatrimoine[] => (Array.isArray(r) ? r.filter((d): d is DocumentPatrimoine => !!d && typeof d === 'object'
  && typeof (d as DocumentPatrimoine).reference === 'string' && Array.isArray((d as DocumentPatrimoine).versions)) : []);
/** Texte traduit avec ses valeurs ({date}, {n}). */
const avec = (texte: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), texte);

type Modale = { type: 'ajout' } | { type: 'version'; doc: DocumentPatrimoine } | { type: 'modif'; doc: DocumentPatrimoine } | { type: 'retrait'; doc: DocumentPatrimoine } | null;

export default function DocumentsPatrimoine({ lieuId, equipementId, actif, canEdit, niveau = false }: { lieuId?: number; equipementId?: number; actif: boolean; canEdit: boolean; niveau?: boolean }) {
  const { t, lang } = useI18n();
  const { roles, entite } = useAuth();
  const catalogue = useRoles();
  const lit = !!entite && LECTURE.some((p) => hasPermission(catalogue, roles, p));
  const gere = canEdit && !!entite && hasPermission(catalogue, roles, 'lieux:gerer');
  const [docs, setDocs] = useState<DocumentPatrimoine[] | null>(null);
  const [modale, setModale] = useState<Modale>(null);
  const [ouvertes, setOuvertes] = useState<number[]>([]);

  const charger = useCallback(() => {
    if (!lit) return;
    api.page<DocumentPatrimoine>(`/documents-patrimoine${qs({ lieu_id: lieuId, equipement_id: equipementId, inclure_inactifs: gere ? 1 : undefined, limit: 200 })}`)
      .then((r) => setDocs(valides(r.data))).catch(() => setDocs([]));
  }, [lit, gere, lieuId, equipementId]);
  useEffect(() => { charger(); }, [charger]);

  if (!lit || docs === null) return null;
  const categorie = (d: DocumentPatrimoine) => (lang === 'nl' ? d.categorie_libelle_nl : d.categorie_libelle_fr);
  const validite = (d: DocumentPatrimoine) => {
    if (!d.valide_jusqu_au || d.validite === 'sans') return null;
    const texte = d.validite === 'echue' ? avec(t('docpat.echu'), { date: jj(d.valide_jusqu_au) })
      : avec(t(d.validite === 'proche' ? 'docpat.proche' : 'docpat.valable'), { date: jj(d.valide_jusqu_au) });
    return <Tag color={COULEUR[d.validite]}>{texte}</Tag>;
  };
  const remettre = async (d: DocumentPatrimoine) => {
    try { await api.put(`/documents-patrimoine/${d.id}`, { is_active: 1 }); message.success(t('docpat.remis')); charger(); } catch (e) {
      message.error(e instanceof ApiError ? e.message : t('common.error'));
    }
  };
  const versionLien = (v: VersionDoc, courante: boolean) => (
    <a href={fichierVersion(v.id)}>
      <DownloadOutlined aria-hidden /> {avec(t(courante ? 'docpat.version.courante' : 'docpat.version'), { n: v.numero })} ({taille(v.octets, lang)})
    </a>
  );

  return (
    <Card size="small" style={{ marginBottom: 16 }} title={t(niveau ? 'docpat.titre.niveau' : lieuId ? 'docpat.titre.batiment' : 'docpat.titre.equipement')}
      extra={gere && actif ? <Button size="small" icon={<PlusOutlined />} onClick={() => setModale({ type: 'ajout' })}>{t(niveau ? 'docpat.ajouter_plan' : 'docpat.ajouter')}</Button> : null}>
      {!docs.length && <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>{t(niveau ? 'docpat.aucun.niveau' : 'docpat.aucun')}</Typography.Paragraph>}
      {docs.length > 0 && (
        <List<DocumentPatrimoine> size="small" dataSource={docs} renderItem={(d) => {
          const anciennes = d.versions.slice(1);
          const ouverte = ouvertes.includes(d.id);
          const actions = gere && actif ? (d.is_active ? [
            <Button key="v" size="small" icon={<UploadOutlined />} onClick={() => setModale({ type: 'version', doc: d })} aria-label={`${t('docpat.nouvelle_version')} · ${d.reference}`}>{t('docpat.nouvelle_version')}</Button>,
            <Button key="e" size="small" icon={<EditOutlined />} onClick={() => setModale({ type: 'modif', doc: d })} aria-label={`${t('common.edit')} · ${d.reference}`}>{t('common.edit')}</Button>,
            <Button key="r" size="small" danger icon={<StopOutlined />} onClick={() => setModale({ type: 'retrait', doc: d })} aria-label={`${t('docpat.retirer')} · ${d.reference}`}>{t('docpat.retirer')}</Button>,
          ] : [<Button key="u" size="small" icon={<UndoOutlined />} onClick={() => remettre(d)} aria-label={`${t('docpat.remettre')} · ${d.reference}`}>{t('docpat.remettre')}</Button>]) : undefined;
          return (
            <List.Item actions={actions} style={{ alignItems: 'flex-start', flexWrap: 'wrap', opacity: d.is_active ? 1 : 0.6 }}>
              <Space direction="vertical" size={2} style={{ minWidth: 0 }}>
                <Typography.Text strong>{`${d.reference} · ${d.titre}`}</Typography.Text>
                <Space wrap size={4}>
                  {categorie(d) && <Tag>{categorie(d)}</Tag>}
                  {validite(d)}
                  {!d.is_active && <Tag>{t('docpat.retire')}</Tag>}
                </Space>
                {d.version ? versionLien(d.version, true) : <Typography.Text type="secondary">{t('docpat.sans_fichier')}</Typography.Text>}
                {anciennes.length > 0 && (
                  <>
                    <Button type="link" size="small" style={{ padding: 0, height: 'auto', alignSelf: 'flex-start' }} aria-expanded={ouverte}
                      onClick={() => setOuvertes((o) => (ouverte ? o.filter((x) => x !== d.id) : [...o, d.id]))}>
                      {avec(t('docpat.precedentes'), { n: anciennes.length })}
                    </Button>
                    {ouverte && (
                      <ul style={{ margin: 0, paddingInlineStart: 20 }}>
                        {anciennes.map((v) => (
                          <li key={v.id}>
                            {versionLien(v, false)}
                            <Typography.Text type="secondary"> · {avec(t('docpat.deposee'), { date: dayjs(`${v.created_at.replace(' ', 'T')}Z`).format('DD/MM/YYYY') })}
                              {v.valide_jusqu_au ? ` · ${avec(t('docpat.valable'), { date: jj(v.valide_jusqu_au) })}` : ''}</Typography.Text>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
                {!d.is_active && d.motif_desactivation && <Typography.Text type="secondary">{t('docpat.motif')} : {d.motif_desactivation}</Typography.Text>}
              </Space>
            </List.Item>
          );
        }} />
      )}
      {gere && modale?.type === 'ajout' && <AjoutModal cible={{ lieu_id: lieuId, equipement_id: equipementId }} plan={niveau} onClose={() => setModale(null)} onDone={charger} />}
      {gere && modale?.type === 'version' && <VersionModal doc={modale.doc} onClose={() => setModale(null)} onDone={charger} />}
      {gere && modale?.type === 'modif' && <ModifModal doc={modale.doc} onClose={() => setModale(null)} onDone={charger} />}
      {gere && modale?.type === 'retrait' && <RetraitModal doc={modale.doc} onClose={() => setModale(null)} onDone={charger} />}
    </Card>
  );
}

const erreur = (t: (k: string) => string) => (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));
const date = (d: Dayjs | null | undefined) => (d ? d.format('YYYY-MM-DD') : null);

function useValeurs() {
  const [valeurs, setValeurs] = useState<Valeur[]>([]);
  useEffect(() => {
    api.page<Valeur>(`/listes-valeurs${qs({ liste: 'categorie_document_patrimoine', limit: 200 })}`).then((r) => setValeurs(r.data || [])).catch(() => setValeurs([]));
  }, []);
  return valeurs;
}
function useCategories(courante: number | null, valeursDonnees?: Valeur[]) {
  const { lang } = useI18n();
  const chargees = useValeurs();
  const valeurs = valeursDonnees || chargees;
  return valeurs.filter((v) => v.is_active || v.id === courante).map((v) => ({ value: v.id, label: lang === 'nl' ? v.libelle_nl : v.libelle_fr }));
}

/** Champ de fichier : bouton accessible, nom du fichier choisi affiché. */
function ChampFichier({ id, fichier, onChange }: { id: string; fichier: File | null; onChange: (f: File | null) => void }) {
  const { t } = useI18n();
  return (
    <Space wrap>
      <input id={id} type="file" accept={ACCEPT} onChange={(e) => onChange(e.target.files?.[0] || null)} />
      {fichier && <Typography.Text type="secondary">{fichier.name}</Typography.Text>}
      <Typography.Text type="secondary" style={{ fontSize: 13 }}>{t('docpat.fichier.aide')}</Typography.Text>
    </Space>
  );
}

interface SaisieAjout { titre: string; categorie_id?: number | null; alerte_jours: number; valide_jusqu_au?: Dayjs | null }

function AjoutModal({ cible, plan = false, onClose, onDone }: { cible: { lieu_id?: number; equipement_id?: number }; plan?: boolean; onClose: () => void; onDone: () => void }) {
  const { t, hint } = useI18n();
  const [form] = Form.useForm<SaisieAjout>();
  const [fichier, setFichier] = useState<File | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const valeurs = useValeurs();
  const categories = useCategories(null, valeurs);
  // Point 5 (PAT-04) : sur un niveau, la catégorie « Plans » est proposée tant que la personne n'en a pas choisi une autre.
  const planId = plan ? valeurs.find((v) => v.code === 'plan' && v.is_active)?.id : undefined;
  useEffect(() => {
    if (planId && !form.isFieldTouched('categorie_id')) form.setFieldsValue({ categorie_id: planId });
  }, [planId, form]);
  const verifierSaisie = useSaisieRetenue();
  const enregistrer = async (v: SaisieAjout) => {
    if (await verifierSaisie()) return;
    setEnvoi(true);
    try {
      const corps = { ...(cible.lieu_id ? { lieu_id: cible.lieu_id } : { equipement_id: cible.equipement_id }), titre: v.titre.trim(), categorie_id: v.categorie_id ?? null,
        alerte_jours: v.alerte_jours ?? (plan ? 0 : 30) };
      const d = await api.post<DocumentPatrimoine>('/documents-patrimoine', corps);
      if (fichier) await api.upload(cheminVersion(d.id, date(v.valide_jusqu_au)), fichier, fichier.name);
      message.success(t('common.saved'));
      onClose();
      onDone();
    } catch (e) { erreur(t)(e); onDone(); } finally { setEnvoi(false); }
  };
  return (
    <Modal open onCancel={onClose} destroyOnHidden width={560} title={t(plan ? 'docpat.ajouter_plan' : 'docpat.ajouter')} okText={t('common.save')} cancelText={t('common.cancel')}
      okButtonProps={{ htmlType: 'submit', form: 'docpat-ajout', loading: envoi }}>
      {plan && <Typography.Paragraph type="secondary">{t('docpat.plan.aide')}</Typography.Paragraph>}
      <Form id="docpat-ajout" form={form} layout="vertical" onFinish={enregistrer} initialValues={{ alerte_jours: plan ? 0 : 30, categorie_id: null }}>
        <Form.Item name="titre" label={t('docpat.champ.titre')} tooltip={hint('docpat.titre')} rules={[{ required: true, whitespace: true, message: t('docpat.requis') }, { max: 200 }]}>
          <Input maxLength={200} autoComplete="off" />
        </Form.Item>
        <Form.Item name="categorie_id" label={t('docpat.champ.categorie')} tooltip={hint('docpat.categorie')}>
          <Select allowClear options={categories} />
        </Form.Item>
        <Form.Item name="alerte_jours" label={t('docpat.champ.alerte')} tooltip={hint('docpat.alerte')} rules={[{ required: true, message: t('docpat.requis') }]}>
          <InputNumber min={0} max={365} precision={0} style={{ width: 160 }} />
        </Form.Item>
        <Form.Item label={t('docpat.champ.fichier')} htmlFor="docpat-ajout-fichier" tooltip={hint('docpat.fichier')}>
          <ChampFichier id="docpat-ajout-fichier" fichier={fichier} onChange={setFichier} />
        </Form.Item>
        <Form.Item name="valide_jusqu_au" label={t('docpat.champ.validite')} tooltip={hint('docpat.validite')}>
          <ChampDate format="DD/MM/YYYY" style={{ width: 180 }} disabled={!fichier} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

function VersionModal({ doc, onClose, onDone }: { doc: DocumentPatrimoine; onClose: () => void; onDone: () => void }) {
  const { t, hint } = useI18n();
  const [form] = Form.useForm<{ valide_jusqu_au?: Dayjs | null }>();
  const [fichier, setFichier] = useState<File | null>(null);
  const [manque, setManque] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const verifierSaisie = useSaisieRetenue();
  const deposer = async (v: { valide_jusqu_au?: Dayjs | null }) => {
    if (!fichier) { setManque(true); return; }
    if (await verifierSaisie()) return;
    setEnvoi(true);
    try {
      await api.upload(cheminVersion(doc.id, date(v.valide_jusqu_au)), fichier, fichier.name);
      message.success(t('docpat.version.deposee'));
      onClose();
      onDone();
    } catch (e) { erreur(t)(e); } finally { setEnvoi(false); }
  };
  return (
    <Modal open onCancel={onClose} destroyOnHidden width={520} title={`${t('docpat.nouvelle_version')} · ${doc.reference}`} okText={t('docpat.deposer')}
      cancelText={t('common.cancel')} okButtonProps={{ htmlType: 'submit', form: 'docpat-version', loading: envoi }}>
      <Typography.Paragraph type="secondary">{avec(t('docpat.version.aide'), { n: (doc.version?.numero || 0) + 1 })}</Typography.Paragraph>
      <Form id="docpat-version" form={form} layout="vertical" onFinish={deposer}>
        <Form.Item label={t('docpat.champ.fichier')} htmlFor="docpat-version-fichier" required tooltip={hint('docpat.fichier')}
          validateStatus={manque && !fichier ? 'error' : undefined} help={manque && !fichier ? t('docpat.fichier.requis') : undefined}>
          <ChampFichier id="docpat-version-fichier" fichier={fichier} onChange={(f) => { setFichier(f); setManque(false); }} />
        </Form.Item>
        <Form.Item name="valide_jusqu_au" label={t('docpat.champ.validite')} tooltip={hint('docpat.validite')}>
          <ChampDate format="DD/MM/YYYY" style={{ width: 180 }} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

interface SaisieModif { titre: string; categorie_id?: number | null; alerte_jours: number; valide_jusqu_au?: Dayjs | null }

function ModifModal({ doc, onClose, onDone }: { doc: DocumentPatrimoine; onClose: () => void; onDone: () => void }) {
  const { t, hint } = useI18n();
  const [form] = Form.useForm<SaisieModif>();
  const [envoi, setEnvoi] = useState(false);
  const categories = useCategories(doc.categorie_id);
  const verifierSaisie = useSaisieRetenue();
  const enregistrer = async (v: SaisieModif) => {
    if (await verifierSaisie()) return;
    setEnvoi(true);
    try {
      const corps: Record<string, unknown> = { titre: v.titre.trim(), categorie_id: v.categorie_id ?? null, alerte_jours: v.alerte_jours };
      if (doc.version) corps.valide_jusqu_au = date(v.valide_jusqu_au);
      await api.put(`/documents-patrimoine/${doc.id}`, corps);
      message.success(t('common.saved'));
      onClose();
      onDone();
    } catch (e) { erreur(t)(e); } finally { setEnvoi(false); }
  };
  return (
    <Modal open onCancel={onClose} destroyOnHidden width={560} title={`${t('common.edit')} · ${doc.reference}`} okText={t('common.save')} cancelText={t('common.cancel')}
      okButtonProps={{ htmlType: 'submit', form: 'docpat-modif', loading: envoi }}>
      <Form id="docpat-modif" form={form} layout="vertical" onFinish={enregistrer}
        initialValues={{ titre: doc.titre, categorie_id: doc.categorie_id, alerte_jours: doc.alerte_jours, valide_jusqu_au: doc.valide_jusqu_au ? dayjs(doc.valide_jusqu_au) : null }}>
        <Form.Item name="titre" label={t('docpat.champ.titre')} tooltip={hint('docpat.titre')} rules={[{ required: true, whitespace: true, message: t('docpat.requis') }, { max: 200 }]}>
          <Input maxLength={200} autoComplete="off" />
        </Form.Item>
        <Form.Item name="categorie_id" label={t('docpat.champ.categorie')} tooltip={hint('docpat.categorie')}>
          <Select allowClear options={categories} />
        </Form.Item>
        <Form.Item name="alerte_jours" label={t('docpat.champ.alerte')} tooltip={hint('docpat.alerte')} rules={[{ required: true, message: t('docpat.requis') }]}>
          <InputNumber min={0} max={365} precision={0} style={{ width: 160 }} />
        </Form.Item>
        {doc.version && (
          <Form.Item name="valide_jusqu_au" label={avec(t('docpat.champ.validite.courante'), { n: doc.version.numero })} tooltip={hint('docpat.validite')}>
            <ChampDate format="DD/MM/YYYY" style={{ width: 180 }} />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}

function RetraitModal({ doc, onClose, onDone }: { doc: DocumentPatrimoine; onClose: () => void; onDone: () => void }) {
  const { t, hint } = useI18n();
  const [form] = Form.useForm<{ motif: string }>();
  const [envoi, setEnvoi] = useState(false);
  const retirer = async (v: { motif: string }) => {
    setEnvoi(true);
    try { await api.del(`/documents-patrimoine/${doc.id}`, { motif: v.motif.trim() }); message.success(t('docpat.retire.ok')); onClose(); onDone(); } catch (e) {
      erreur(t)(e);
    } finally { setEnvoi(false); }
  };
  return (
    <Modal open onCancel={onClose} destroyOnHidden title={`${t('docpat.retirer')} · ${doc.reference}`} okText={t('docpat.retirer')} cancelText={t('common.cancel')}
      okButtonProps={{ danger: true, htmlType: 'submit', form: 'docpat-retrait', loading: envoi }}>
      <Typography.Paragraph type="secondary">{t('docpat.retirer.aide')}</Typography.Paragraph>
      <Form id="docpat-retrait" form={form} layout="vertical" onFinish={retirer}>
        <Form.Item name="motif" label={t('docpat.motif')} tooltip={hint('docpat.motif')} rules={[{ required: true, whitespace: true, message: t('docpat.requis') }, { max: 500 }]}>
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
