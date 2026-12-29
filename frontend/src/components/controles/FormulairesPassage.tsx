/**
 * Formulaires de l'échéancier des contrôles réglementaires (0.37.0, étape 30, point 2 ; CTL-02, CTL-03).
 *   - Suivre un contrôle : type, lieu ou équipement (recherche au serveur), organisme habituel, prochaine échéance.
 *   - Enregistrer un contrôle fait : date, organisme (liste ou nom), résultat, remarques (dès que le résultat n'est pas
 *     « conforme »), rapport, échéance suivante. Sans date donnée, le serveur la calcule par la fréquence légale.
 *   - Corriger l'échéance ou l'organisme ; motif (retrait, annulation d'un passage) ; explication (remarque levée, rouverte) ;
 *     fiche d'intervention d'une remarque.
 * Le rapport part après l'enregistrement : s'il est refusé, le passage reste et l'écran le dit. Le serveur contrôle tout.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button, Form, Input, Modal, Radio, Select, Space, TreeSelect, Typography, message } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError, qs } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { ChampDate, useSaisieRetenue } from '../ChampDate';
import { RESULTATS_CONTROLE, cibleControle, estControle, frequenceControle, typesValides, type Controle, type PassageControle, type RemarqueControle, type TypeControle } from '../../controles';

const FORMAT = 'DD/MM/YYYY';
const ACCEPT = 'application/pdf,image/jpeg,image/png';
const iso = (d: unknown) => (dayjs.isDayjs(d) ? d.format('YYYY-MM-DD') : undefined);
const net = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim() : undefined);
const futur = (d: Dayjs) => d.isAfter(dayjs(), 'day');
interface Option { value: number; label: string }
interface Lieu { id: number; code: string; nom_fr: string; nom_nl: string }
interface Equipement extends Lieu { lieu_code: string }
interface Nature { id: number; libelle_fr: string; libelle_nl: string; natures?: Nature[] }
type Valeurs = Record<string, unknown>;

/** Fenêtre commune : contrôle des dates tapées, des champs, envoi, message, fermeture. */
export function Fenetre({ titre, aide, bouton, danger, width = 560, initiales, onEnvoi, onClose, children }: {
  titre: string; aide?: string; bouton: string; danger?: boolean; width?: number; initiales?: Valeurs; onEnvoi: (v: Valeurs) => Promise<void>; onClose: () => void; children: ReactNode;
}) {
  const { t } = useI18n();
  const [form] = Form.useForm<Valeurs>();
  const [envoi, setEnvoi] = useState(false);
  const verifierSaisie = useSaisieRetenue();
  const envoyer = async () => {
    if (await verifierSaisie()) return;
    let v: Valeurs;
    try { v = await form.validateFields(); } catch { return; }
    setEnvoi(true);
    try { await onEnvoi(v); onClose(); } catch (e) { message.error(e instanceof ApiError ? e.message : t('common.error')); } finally { setEnvoi(false); }
  };
  return (
    <Modal open onCancel={onClose} destroyOnHidden width={width} title={<span style={{ display: 'block', paddingInlineEnd: 24 }}>{titre}</span>} okText={bouton} cancelText={t('common.cancel')} onOk={envoyer} confirmLoading={envoi} okButtonProps={{ danger }}>
      {aide && <Typography.Paragraph type="secondary">{aide}</Typography.Paragraph>}
      <Form form={form} layout="vertical" initialValues={initiales} scrollToFirstError>{children}</Form>
    </Modal>
  );
}

/** Choix obligatoire sans « required » : l'aria-required posé par antd sur le cadre d'un Select ou d'un groupe de boutons est refusé par axe-core. */
export function useChoisi() {
  const { t } = useI18n();
  return { validator: async (_: unknown, x: unknown) => { if (!x) throw new Error(t('prev.requis')); } };
}

function usePrestataires(garder?: { id: number | null; nom: string | null }): Option[] {
  const [liste, setListe] = useState<Option[]>([]);
  useEffect(() => {
    api.page<{ id: number; nom: string }>(`/prestataires${qs({ is_active: 1, limit: 200 })}`)
      .then((r) => setListe((Array.isArray(r.data) ? r.data : []).map((p) => ({ value: p.id, label: p.nom })))).catch(() => setListe([]));
  }, []);
  return garder?.id && !liste.some((p) => p.value === garder.id) ? [{ value: garder.id, label: garder.nom || '' }, ...liste] : liste;
}

/** Choix d'un lieu ou d'un équipement, cherché au serveur (le patrimoine dépasse une page). */
export function useRecherche(chemin: 'lieux' | 'equipements', nom: (x: Equipement) => string) {
  const [options, setOptions] = useState<Option[]>([]);
  const n = useRef(0);
  const chercher = (q = '') => {
    const i = ++n.current;
    api.page<Equipement>(`/${chemin}${qs({ is_active: 1, q: q.trim() || undefined, limit: 50 })}`)
      .then((r) => { if (i === n.current) setOptions((Array.isArray(r.data) ? r.data : []).map((x) => ({ value: x.id, label: nom(x) }))); }).catch(() => {});
  };
  useEffect(() => { chercher(); }, []);
  return { options, chercher };
}

export function SuivreControle({ onClose, onDone }: { onClose: () => void; onDone: (c: Controle) => void }) {
  const { t, lang, hint } = useI18n();
  const [types, setTypes] = useState<TypeControle[]>([]);
  const [cible, setCible] = useState<'lieu' | 'equipement'>('equipement');
  const nom = (x: Lieu) => `${x.code} · ${lang === 'nl' ? x.nom_nl : x.nom_fr}`;
  const lieux = useRecherche('lieux', nom);
  const equipements = useRecherche('equipements', (x) => `${nom(x)} (${x.lieu_code})`);
  const prestataires = usePrestataires();
  useEffect(() => { api.page<TypeControle>(`/types-controle${qs({ limit: 200 })}`).then((r) => setTypes(typesValides(r.data))).catch(() => setTypes([])); }, []);
  const choisi = useChoisi();
  const envoyer = async (v: Valeurs) => {
    const c = await api.post<Controle>('/controles', { type_id: v.type_id, ...(cible === 'lieu' ? { lieu_id: v.lieu_id } : { equipement_id: v.equipement_id }),
      ...(v.prestataire_id ? { prestataire_id: v.prestataire_id } : {}), prochaine_echeance: iso(v.prochaine_echeance) });
    message.success(t('ctr.suivre.ok').replace('{reference}', c?.reference || ''));
    if (estControle(c)) onDone(c);
  };
  return (
    <Fenetre titre={t('ctr.suivre')} aide={t('ctr.suivre.aide')} bouton={t('ctr.suivre.bouton')} onEnvoi={envoyer} onClose={onClose}>
      <Form.Item name="type_id" label={t('ctr.type')} tooltip={hint('ctr.type')} rules={[choisi]}>
        <Select showSearch optionFilterProp="label" options={types.map((x) => ({ value: x.id, label: `${lang === 'nl' ? x.libelle_nl : x.libelle_fr} (${frequenceControle(t, x.version)})` }))} />
      </Form.Item>
      <Form.Item label={t('ctr.cible')} tooltip={hint('ctr.cible')}>
        <Radio.Group value={cible} onChange={(e) => setCible(e.target.value)} aria-label={t('ctr.cible')}
          options={[{ value: 'equipement', label: t('prev.assistant.cible.equipement') }, { value: 'lieu', label: t('prev.assistant.cible.lieu') }]} />
      </Form.Item>
      {cible === 'lieu' ? (
        <Form.Item key="lieu" name="lieu_id" label={t('prev.champ.lieu')} tooltip={hint('ctr.lieu')} rules={[choisi]}>
          <Select showSearch filterOption={false} onSearch={lieux.chercher} options={lieux.options} />
        </Form.Item>
      ) : (
        <Form.Item key="equipement" name="equipement_id" label={t('prev.champ.equipement')} tooltip={hint('prev.equipement')} rules={[choisi]}>
          <Select showSearch filterOption={false} onSearch={equipements.chercher} options={equipements.options} />
        </Form.Item>
      )}
      <Form.Item name="prochaine_echeance" label={t('prev.col.echeance')} tooltip={hint('ctr.echeance')} rules={[{ required: true, message: t('prev.requis') }]}>
        <ChampDate format={FORMAT} style={{ width: 180 }} />
      </Form.Item>
      <Form.Item name="prestataire_id" label={t('ctr.organisme.habituel')} tooltip={hint('ctr.organisme.habituel')}>
        <Select allowClear showSearch optionFilterProp="label" options={prestataires} />
      </Form.Item>
    </Fenetre>
  );
}

/** Champ de fichier : bouton du navigateur, formats et taille dits en clair. */
function ChampFichier({ id, onChange }: { id: string; onChange: (f: File | null) => void }) {
  const { t } = useI18n();
  return (
    <Space wrap>
      <input id={id} type="file" accept={ACCEPT} onChange={(e) => onChange(e.target.files?.[0] || null)} />
      <Typography.Text type="secondary" style={{ fontSize: 13 }}>{t('docpat.fichier.aide')}</Typography.Text>
    </Space>
  );
}

export function EnregistrerPassage({ controle, onClose, onDone }: { controle: Controle; onClose: () => void; onDone: (c: Controle) => void }) {
  const { t, lang, hint } = useI18n();
  const [resultat, setResultat] = useState<string | undefined>();
  const [qui, setQui] = useState<'prestataire' | 'nom'>('prestataire');
  const [suite, setSuite] = useState<Dayjs | null>(null);
  const [fichier, setFichier] = useState<File | null>(null);
  const prestataires = usePrestataires({ id: controle.prestataire_id, nom: controle.prestataire_nom });
  const requis = { required: true, message: t('prev.requis') };
  const choisi = useChoisi();
  // Après « non conforme », la date du nouveau contrôle se donne : la fréquence légale la repousserait trop loin.
  const refuse = resultat === 'non_conforme';
  const frequence = !!controle.frequence_nombre;
  const legale = frequence && !refuse;
  const envoyer = async (v: Valeurs) => {
    const remarques = resultat === 'conforme' ? [] : ((v.remarques as Valeurs[]) || []).map((r) => ({ texte: net(r?.texte), ...(iso(r?.delai_le) && { delai_le: iso(r?.delai_le) }) }));
    let c = await api.post<Controle>(`/controles/${controle.id}/passages`, {
      date_controle: iso(v.date_controle), resultat, remarques, ...(qui === 'nom' ? { organisme: net(v.organisme) } : { prestataire_id: v.prestataire_id }),
      ...(net(v.commentaire) && { commentaire: net(v.commentaire) }), ...(iso(v.prochaine_echeance) && { prochaine_echeance: iso(v.prochaine_echeance) }),
      ...(net(v.raison_echeance) && iso(v.prochaine_echeance) && { raison_echeance: net(v.raison_echeance) }),
    });
    if (fichier && c?.passage_id) {
      try { c = await api.upload<Controle>(`/controles/passages/${c.passage_id}/rapports`, fichier, fichier.name); } catch (e) {
        message.warning(`${t('ctr.passage.sans_rapport')} ${e instanceof ApiError ? e.message : ''}`, 8);
      }
    }
    message.success(t('ctr.passage.ok').replace('{date}', dayjs(c?.prochaine_echeance).format(FORMAT)));
    if (estControle(c)) onDone(c);
  };
  return (
    <Fenetre titre={`${t('ctr.passage')} · ${controle.reference}`} aide={cibleControle(controle, lang)} bouton={t('ctr.passage.bouton')} width={640} onEnvoi={envoyer} onClose={onClose}
      initiales={{ prestataire_id: controle.prestataire_id ?? undefined, remarques: [{}] }}>
      <Form.Item name="date_controle" label={t('ctr.date')} tooltip={hint('ctr.date')} rules={[requis]}><ChampDate format={FORMAT} style={{ width: 180 }} disabledDate={futur} /></Form.Item>
      <Form.Item label={t('ctr.qui')} tooltip={hint('ctr.qui')}>
        <Radio.Group value={qui} onChange={(e) => setQui(e.target.value)} aria-label={t('ctr.qui')}
          options={[{ value: 'prestataire', label: t('ctr.qui.liste') }, { value: 'nom', label: t('ctr.qui.nom') }]} />
      </Form.Item>
      {qui === 'prestataire' ? (
        <Form.Item key="p" name="prestataire_id" label={t('prev.champ.prestataire')} tooltip={hint('ctr.qui')} rules={[choisi]}>
          <Select showSearch optionFilterProp="label" options={prestataires} />
        </Form.Item>
      ) : (
        <Form.Item key="n" name="organisme" label={t('ctr.organisme')} tooltip={hint('ctr.qui')} rules={[{ ...requis, whitespace: true }]}><Input maxLength={150} /></Form.Item>
      )}
      <Form.Item name="resultat" label={t('ctr.resultat')} tooltip={hint('ctr.resultat')} rules={[choisi]}>
        <Radio.Group onChange={(e) => setResultat(e.target.value)} options={RESULTATS_CONTROLE.map((r) => ({ value: r, label: t(`ctr.resultat.${r}`) }))} />
      </Form.Item>
      {resultat && resultat !== 'conforme' && (
        <Form.List name="remarques">
          {(champs, { add, remove }) => (
            <fieldset style={{ border: 0, padding: 0, margin: '0 0 16px', minWidth: 0 }}>
              <legend style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>{t('ctr.remarques')}</legend>
              {champs.map((c, i) => (
                <Space key={c.key} align="start" wrap style={{ width: '100%', marginBottom: 4 }}>
                  <Form.Item name={[c.name, 'texte']} label={t('ctr.remarque.n').replace('{n}', String(i + 1))} tooltip={hint('ctr.remarque')} rules={[{ ...requis, whitespace: true }]} style={{ marginBottom: 8, width: 'min(300px, 75vw)' }}>
                    <Input.TextArea autoSize={{ minRows: 1, maxRows: 5 }} maxLength={1000} />
                  </Form.Item>
                  <Form.Item name={[c.name, 'delai_le']} label={t('ctr.remarque.delai.n').replace('{n}', String(i + 1))} tooltip={hint('ctr.remarque.delai')} style={{ marginBottom: 8 }}>
                    <ChampDate format={FORMAT} style={{ width: 160 }} />
                  </Form.Item>
                  {champs.length > 1 && <Button icon={<DeleteOutlined />} onClick={() => remove(c.name)} aria-label={t('ctr.remarque.retirer').replace('{n}', String(i + 1))} style={{ marginTop: 30 }} />}
                </Space>
              ))}
              {champs.length < 50 && <Button icon={<PlusOutlined />} onClick={() => add({})}>{t('ctr.remarque.ajouter')}</Button>}
            </fieldset>
          )}
        </Form.List>
      )}
      <Form.Item label={t('ctr.rapport')} htmlFor="ctr-rapport" tooltip={hint('ctr.rapport')}><ChampFichier id="ctr-rapport" onChange={setFichier} /></Form.Item>
      <Form.Item name="prochaine_echeance" label={t(legale ? 'ctr.suivante.facultatif' : 'ctr.suivante')} tooltip={hint('ctr.suivante')} rules={legale ? [] : [requis]}
        extra={legale ? t('ctr.suivante.aide').replace('{frequence}', frequenceControle(t, { frequence_nombre: controle.frequence_nombre, frequence_unite: controle.frequence_unite }).toLowerCase()) : t(refuse ? 'ctr.suivante.refuse' : 'ctr.suivante.libre')}>
        <ChampDate format={FORMAT} style={{ width: 180 }} onChange={(d) => setSuite(dayjs.isDayjs(d) ? d : null)} />
      </Form.Item>
      {frequence && suite && <Form.Item name="raison_echeance" label={t('ctr.raison')} tooltip={hint('ctr.raison')}><Input maxLength={500} /></Form.Item>}
      <Form.Item name="commentaire" label={t('ctl.commentaire')} tooltip={hint('ctr.commentaire')}><Input.TextArea rows={2} maxLength={2000} /></Form.Item>
    </Fenetre>
  );
}

export function DeposerRapport({ passage, onClose, onDone }: { passage: PassageControle; onClose: () => void; onDone: (c: Controle) => void }) {
  const { t, hint } = useI18n();
  const [fichier, setFichier] = useState<File | null>(null);
  const envoyer = async () => {
    if (!fichier) throw new ApiError(400, 'FILE_MISSING', t('docpat.fichier.requis'));
    const c = await api.upload<Controle>(`/controles/passages/${passage.id}/rapports`, fichier, fichier.name);
    message.success(t('ctr.rapport.ok'));
    if (estControle(c)) onDone(c);
  };
  return (
    <Fenetre titre={t('ctr.rapport.deposer')} aide={passage.rapports.length ? t('ctr.rapport.aide') : undefined} bouton={t('docpat.deposer')} onEnvoi={envoyer} onClose={onClose}>
      <Form.Item label={t('ctr.rapport')} htmlFor="ctr-rapport-seul" tooltip={hint('ctr.rapport')}><ChampFichier id="ctr-rapport-seul" onChange={setFichier} /></Form.Item>
    </Fenetre>
  );
}

export function ModifierControle({ controle, onClose, onDone }: { controle: Controle; onClose: () => void; onDone: (c: Controle) => void }) {
  const { t, hint } = useI18n();
  const prestataires = usePrestataires({ id: controle.prestataire_id, nom: controle.prestataire_nom });
  const [change, setChange] = useState(false);
  const envoyer = async (v: Valeurs) => {
    const c = await api.put<Controle>(`/controles/${controle.id}`, { prestataire_id: v.prestataire_id ?? null, ...(change && { prochaine_echeance: iso(v.prochaine_echeance), raison: net(v.raison) }) });
    message.success(t('common.saved'));
    if (estControle(c)) onDone(c);
  };
  return (
    <Fenetre titre={`${t('common.edit')} · ${controle.reference}`} aide={t('ctr.modifier.aide')} bouton={t('common.save')} onEnvoi={envoyer} onClose={onClose}
      initiales={{ prestataire_id: controle.prestataire_id ?? undefined, prochaine_echeance: dayjs(controle.prochaine_echeance) }}>
      <Form.Item name="prestataire_id" label={t('ctr.organisme.habituel')} tooltip={hint('ctr.organisme.habituel')}><Select allowClear showSearch optionFilterProp="label" options={prestataires} /></Form.Item>
      <Form.Item name="prochaine_echeance" label={t('prev.col.echeance')} tooltip={hint('ctr.echeance')} rules={[{ required: true, message: t('prev.requis') }]}>
        <ChampDate format={FORMAT} style={{ width: 180 }} onChange={(d) => setChange(!!iso(d) && iso(d) !== controle.prochaine_echeance)} />
      </Form.Item>
      {change && <Form.Item name="raison" label={t('ctr.echeance.raison')} tooltip={hint('ctr.echeance.raison')} rules={[{ required: true, whitespace: true, message: t('prev.requis') }]}><Input maxLength={500} /></Form.Item>}
    </Fenetre>
  );
}

export type ActionTexte = { action: 'retirer' } | { action: 'annuler'; passage: PassageControle } | { action: 'lever' | 'rouvrir'; remarque: Pick<RemarqueControle, 'id' | 'texte'> };

/** Un motif ou une explication, puis l'action : retrait, annulation d'un passage, remarque levée ou rouverte. */
export function TexteAction({ controleId, choix, onClose, onDone }: { controleId?: number; choix: ActionTexte; onClose: () => void; onDone: (c: Controle) => void }) {
  const { t, hint } = useI18n();
  const a = choix.action;
  const envoyer = async (v: Valeurs) => {
    const x = net(v.texte);
    const c = choix.action === 'retirer' ? await api.del<Controle>(`/controles/${controleId}`, { motif: x })
      : choix.action === 'annuler' ? await api.post<Controle>(`/controles/passages/${choix.passage.id}/annuler`, { motif: x })
        : await api.post<Controle>(`/controles/remarques/${choix.remarque.id}/${choix.action}`, { explication: x, ...(choix.action === 'lever' && iso(v.levee_le) && { levee_le: iso(v.levee_le) }) });
    message.success(t(`ctr.${a}.ok`));
    if (estControle(c)) onDone(c);
  };
  return (
    <Fenetre titre={t(`ctr.${a}`)} aide={'remarque' in choix ? choix.remarque.texte : t(`ctr.${a}.aide`)} bouton={t(`ctr.${a}.bouton`)} danger={a === 'retirer' || a === 'annuler'}
      initiales={{ levee_le: dayjs() }} onEnvoi={envoyer} onClose={onClose}>
      {a === 'lever' && <Form.Item name="levee_le" label={t('ctr.lever.date')} tooltip={hint('ctr.lever.date')} rules={[{ required: true, message: t('prev.requis') }]}><ChampDate format={FORMAT} style={{ width: 180 }} disabledDate={futur} /></Form.Item>}
      <Form.Item name="texte" label={t(a === 'lever' ? 'ctr.lever.texte' : 'prev.motif')} tooltip={hint(`ctr.${a}`)} rules={[{ required: true, whitespace: true, message: t('prev.requis') }]}>
        <Input.TextArea rows={3} maxLength={a === 'lever' || a === 'rouvrir' ? 1000 : 500} />
      </Form.Item>
    </Fenetre>
  );
}

/** Fiche d'intervention d'une remarque : la catégorie seulement ; le lieu, l'équipement et le texte viennent du contrôle. */
export function FicheRemarque({ remarque, onClose, onDone }: { remarque: Pick<RemarqueControle, 'id' | 'texte'>; onClose: () => void; onDone: () => void }) {
  const { t, lang, hint } = useI18n();
  const choisi = useChoisi();
  const [arbre, setArbre] = useState<Nature[]>([]);
  useEffect(() => { api.get<{ domaines: Nature[] }>('/categories/arbre').then((r) => setArbre(Array.isArray(r?.domaines) ? r.domaines : [])).catch(() => setArbre([])); }, []);
  const choix = useMemo(() => arbre.map((d) => ({ value: d.id, title: lang === 'nl' ? d.libelle_nl : d.libelle_fr, selectable: !(d.natures || []).length,
    children: (d.natures || []).map((n) => ({ value: n.id, title: lang === 'nl' ? n.libelle_nl : n.libelle_fr })) })), [arbre, lang]);
  const envoyer = async (v: Valeurs) => {
    const d = await api.post<{ numero: string }>(`/controles/remarques/${remarque.id}/fiche`, { categorie_id: v.categorie_id });
    message.success(t('ctr.fiche.ok').replace('{numero}', d?.numero || ''));
    onDone();
  };
  return (
    <Fenetre titre={t('ctr.fiche')} aide={remarque.texte} bouton={t('ctr.fiche.bouton')} onEnvoi={envoyer} onClose={onClose}>
      <Form.Item name="categorie_id" label={t('prev.champ.categorie')} tooltip={hint('ctr.fiche')} rules={[choisi]}>
        <TreeSelect<number> showSearch treeNodeFilterProp="title" treeData={choix} style={{ width: '100%' }} />
      </Form.Item>
    </Fenetre>
  );
}
