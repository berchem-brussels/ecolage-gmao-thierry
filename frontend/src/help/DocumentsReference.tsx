/**
 * Onglet « Documents de référence » du centre d'aide (version 0.22.0, étape 18, point 7 ; cahier des charges AID-01,
 * standard section 13.2, M-06).
 *   - Lecture : les documents que la personne peut voir (le serveur filtre par rôle et par entité), groupés par
 *     catégorie, titre et description dans sa langue, recherche par le champ du centre d'aide ; le fichier de sa langue,
 *     sinon le bilingue, sinon l'autre langue, dit comme tel ; lien externe s'il y en a un.
 *   - Gestion (« documents:gerer », le responsable) : ajouter, modifier (titres et descriptions FR et NL, catégorie, date,
 *     lien, rôles qui voient), déposer un fichier par langue (les versions précédentes restent et se relisent ici),
 *     retirer avec un motif, remettre en ligne. Aucun rôle choisi : personne d'autre ne voit le document, l'écran le dit.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Empty, Form, Input, List, Modal, Select, Space, Switch, Tag, Typography, message } from 'antd';
import { DownloadOutlined, EditOutlined, LinkOutlined, PlusOutlined, StopOutlined, UndoOutlined, UploadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api, { ApiError, qs } from '../api';
import { useI18n } from '../contexts/I18nContext';
import { useAuth } from '../contexts/AuthContext';
import { hasPermission, useRoles } from '../useRoles';
import { taille } from '../demandes';

type Langue = 'fr' | 'nl' | 'fr_nl';
export interface FichierDoc { id: number; document_id: number; langue: Langue; nom: string; type: string; octets: number; created_at: string }
export interface DocumentRef {
  id: number; entite_id: number; categorie_id: number | null; categorie_code: string | null; categorie_libelle_fr: string | null; categorie_libelle_nl: string | null;
  titre_fr: string; titre_nl: string; description_fr: string | null; description_nl: string | null; lien: string | null; date_document: string | null;
  is_active: 0 | 1; motif_desactivation?: string | null; roles?: string[]; fichiers: FichierDoc[]; versions?: FichierDoc[];
}
interface Valeur { id: number; libelle_fr: string; libelle_nl: string; is_active: number }

export const LANGUES: Langue[] = ['fr', 'nl', 'fr_nl'];
export const fichierDocument = (id: number) => `/api/documents/fichiers/${id}`;
const sansAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Fichier à proposer : celui de la langue de l'écran, sinon le bilingue, sinon l'autre langue. */
export function fichierPour(d: Pick<DocumentRef, 'fichiers'>, lang: 'fr' | 'nl'): FichierDoc | null {
  const autre = lang === 'fr' ? 'nl' : 'fr';
  return d.fichiers.find((f) => f.langue === lang) || d.fichiers.find((f) => f.langue === 'fr_nl') || d.fichiers.find((f) => f.langue === autre) || null;
}

export default function DocumentsReference({ recherche }: { recherche: string }) {
  const { t, lang } = useI18n();
  const { roles, entite } = useAuth();
  const catalogue = useRoles();
  const gere = !!entite && hasPermission(catalogue, roles, 'documents:gerer');
  const [docs, setDocs] = useState<DocumentRef[] | null>(null);
  const [retires, setRetires] = useState(false);
  const [edition, setEdition] = useState<DocumentRef | 'nouveau' | null>(null);
  const [retrait, setRetrait] = useState<DocumentRef | null>(null);

  const charger = useCallback(() => {
    if (!entite) { setDocs([]); return; }
    api.get<DocumentRef[]>(`/documents${qs({ inclure_inactifs: gere && retires ? 1 : undefined })}`)
      .then((r) => setDocs(Array.isArray(r) ? r : [])).catch(() => setDocs([]));
  }, [entite?.id, gere, retires]);
  useEffect(() => { charger(); }, [charger]);

  const titre = (d: DocumentRef) => (lang === 'nl' ? d.titre_nl : d.titre_fr);
  const description = (d: DocumentRef) => (lang === 'nl' ? d.description_nl || d.description_fr : d.description_fr || d.description_nl);
  const categorie = (d: DocumentRef) => (d.categorie_id ? (lang === 'nl' ? d.categorie_libelle_nl : d.categorie_libelle_fr) || '' : t('documents.sans_categorie'));
  const q = sansAccents(recherche.trim());
  const visibles = (docs || []).filter((d) => !q || sansAccents([d.titre_fr, d.titre_nl, d.description_fr || '', d.description_nl || ''].join(' ')).includes(q));
  const groupes = useMemo(() => {
    const m = new Map<string, DocumentRef[]>();
    for (const d of visibles) { const k = categorie(d); m.set(k, [...(m.get(k) || []), d]); }
    return [...m.entries()];
  }, [visibles, lang]);

  const remettre = async (d: DocumentRef) => {
    try { await api.put(`/documents/${d.id}`, { is_active: 1 }); message.success(t('documents.remis')); charger(); } catch (e) {
      message.error(e instanceof ApiError ? e.message : t('common.error'));
    }
  };

  return (
    <div className="documents-reference">
      <Typography.Paragraph type="secondary">{t('documents.intro')}</Typography.Paragraph>
      {gere && (
        <Space wrap style={{ marginBottom: 12 }}>
          <Button icon={<PlusOutlined />} onClick={() => setEdition('nouveau')}>{t('documents.ajouter')}</Button>
          <Space><Switch checked={retires} onChange={setRetires} aria-label={t('documents.voir_retires')} /><span>{t('documents.voir_retires')}</span></Space>
        </Space>
      )}
      {docs !== null && !visibles.length && <Empty description={t(q ? 'documents.aucun_trouve' : 'documents.aucun')} />}
      {groupes.map(([cat, liste]) => (
        <section key={cat} aria-label={cat}>
          <Typography.Title level={2} style={{ fontSize: 16, marginTop: 8 }}>{cat}</Typography.Title>
          <List<DocumentRef> dataSource={liste} renderItem={(d) => {
            const f = fichierPour(d, lang);
            return (
              <List.Item className="document-ligne" actions={gere ? [
                ...(d.is_active ? [
                  <Button key="e" size="small" icon={<EditOutlined />} onClick={() => setEdition(d)} aria-label={`${t('common.edit')} ${titre(d)}`}>{t('common.edit')}</Button>,
                  <Button key="r" size="small" danger icon={<StopOutlined />} onClick={() => setRetrait(d)} aria-label={`${t('documents.retirer')} ${titre(d)}`}>{t('documents.retirer')}</Button>,
                ] : [<Button key="u" size="small" icon={<UndoOutlined />} onClick={() => remettre(d)}>{t('documents.remettre')}</Button>]),
              ] : undefined}>
                <div className="document-contenu">
                  <Typography.Title level={3} style={{ fontSize: 15, margin: 0 }}><Space wrap size={4}><span>{titre(d)}</span>
                    {d.date_document && <Typography.Text type="secondary" style={{ fontSize: 13 }}>{dayjs(d.date_document).locale(lang).format('L')}</Typography.Text>}
                    {!d.is_active && <Tag>{t('documents.retire')}</Tag>}
                    {gere && d.is_active === 1 && (d.roles || []).length === 0 && <Tag color="orange">{t('documents.personne')}</Tag>}
                  </Space></Typography.Title>
                  <Space direction="vertical" size={4}>
                      {description(d) && <span>{description(d)}</span>}
                      <Space wrap>
                        {f && (
                          <a href={fichierDocument(f.id)} className="document-telecharger">
                            <DownloadOutlined aria-hidden /> {t('documents.telecharger')} ({taille(f.octets, lang)})
                            {f.langue !== lang && f.langue !== 'fr_nl' ? ` · ${t(`documents.seulement.${f.langue}`)}` : ''}
                          </a>
                        )}
                        {d.lien && <a href={d.lien} target="_blank" rel="noopener noreferrer"><LinkOutlined aria-hidden /> {t('documents.lien')}</a>}
                        {!f && !d.lien && <Typography.Text type="secondary">{t('documents.sans_fichier')}</Typography.Text>}
                      </Space>
                      {gere && !d.is_active && d.motif_desactivation && <Typography.Text type="secondary">{t('documents.motif')} : {d.motif_desactivation}</Typography.Text>}
                  </Space>
                </div>
              </List.Item>
            );
          }} />
        </section>
      ))}
      {gere && <DocumentModal doc={edition} onClose={() => setEdition(null)} onSaved={charger} />}
      {gere && <RetraitModal doc={retrait} onClose={() => setRetrait(null)} onDone={charger} />}
    </div>
  );
}

interface Saisie { titre_fr: string; titre_nl: string; description_fr?: string; description_nl?: string; categorie_id?: number | null; date_document?: string; lien?: string; roles: string[] }

/** Création et modification d'un document ; fichiers par langue et versions pour un document existant. */
function DocumentModal({ doc, onClose, onSaved }: { doc: DocumentRef | 'nouveau' | null; onClose: () => void; onSaved: () => void }) {
  const { t, hint, lang, tField } = useI18n();
  const catalogue = useRoles();
  const [form] = Form.useForm<Saisie>();
  const [envoi, setEnvoi] = useState(false);
  const [courant, setCourant] = useState<DocumentRef | null>(null);
  const [categories, setCategories] = useState<Valeur[]>([]);
  const [langueDepot, setLangueDepot] = useState<Langue>('fr');
  const entree = useRef<HTMLInputElement>(null);
  const ouvert = doc !== null;

  useEffect(() => {
    if (!ouvert) return;
    api.page<Valeur>(`/listes-valeurs${qs({ liste: 'categorie_document', limit: 200 })}`).then((r) => setCategories(r.data || [])).catch(() => setCategories([]));
    const d = doc === 'nouveau' ? null : doc;
    setCourant(d);
    form.setFieldsValue(d ? {
      titre_fr: d.titre_fr, titre_nl: d.titre_nl, description_fr: d.description_fr || '', description_nl: d.description_nl || '',
      categorie_id: d.categorie_id, date_document: d.date_document || '', lien: d.lien || '', roles: d.roles || [],
    } : { titre_fr: '', titre_nl: '', description_fr: '', description_nl: '', categorie_id: null, date_document: '', lien: '', roles: [] });
  }, [doc]);

  const enregistrer = async (v: Saisie) => {
    setEnvoi(true);
    const vide = (x?: string) => (x && x.trim() ? x.trim() : null);
    const corps = { titre_fr: v.titre_fr.trim(), titre_nl: v.titre_nl.trim(), description_fr: vide(v.description_fr), description_nl: vide(v.description_nl),
      categorie_id: v.categorie_id ?? null, date_document: vide(v.date_document), lien: vide(v.lien), roles: v.roles || [] };
    try {
      const r = courant ? await api.put<DocumentRef>(`/documents/${courant.id}`, corps) : await api.post<DocumentRef>('/documents', corps);
      message.success(t('common.saved'));
      setCourant(r);
      onSaved();
    } catch (e) { message.error(e instanceof ApiError ? e.message : t('common.error')); } finally { setEnvoi(false); }
  };

  const deposer = async (f: File | undefined) => {
    if (!f || !courant) return;
    setEnvoi(true);
    try {
      const r = await api.upload<DocumentRef>(`/documents/${courant.id}/fichiers?langue=${langueDepot}`, f, f.name);
      if (r && Array.isArray(r.fichiers)) setCourant(r);
      message.success(t('documents.fichier.depose'));
      onSaved();
    } catch (e) { message.error(e instanceof ApiError ? e.message : t('common.error')); } finally { setEnvoi(false); }
  };

  const rolesEntite = catalogue.filter((r) => r.portee === 'entite').map((r) => ({ value: r.code, label: tField(r as unknown as Record<string, unknown>, 'label') }));
  const valeurs = categories.filter((c) => c.is_active || c.id === courant?.categorie_id)
    .map((c) => ({ value: c.id, label: lang === 'nl' ? c.libelle_nl : c.libelle_fr }));

  return (
    <Modal open={ouvert} onCancel={onClose} destroyOnHidden width={640} title={t(courant ? 'documents.modifier' : 'documents.ajouter')}
      okText={t('common.save')} cancelText={t('common.close')} okButtonProps={{ htmlType: 'submit', form: 'document-form', loading: envoi }}>
      <Form id="document-form" form={form} layout="vertical" onFinish={enregistrer}>
        <Form.Item name="titre_fr" label={t('documents.champ.titre_fr')} tooltip={hint('documents.titre')} rules={[{ required: true, whitespace: true, message: t('documents.requis') }, { max: 200 }]}>
          <Input lang="fr" maxLength={200} />
        </Form.Item>
        <Form.Item name="titre_nl" label={t('documents.champ.titre_nl')} tooltip={hint('documents.titre')} rules={[{ required: true, whitespace: true, message: t('documents.requis') }, { max: 200 }]}>
          <Input lang="nl" maxLength={200} />
        </Form.Item>
        <Form.Item name="description_fr" label={t('documents.champ.description_fr')} tooltip={hint('documents.description')} rules={[{ max: 1000 }]}>
          <Input.TextArea lang="fr" rows={2} maxLength={1000} />
        </Form.Item>
        <Form.Item name="description_nl" label={t('documents.champ.description_nl')} tooltip={hint('documents.description')} rules={[{ max: 1000 }]}>
          <Input.TextArea lang="nl" rows={2} maxLength={1000} />
        </Form.Item>
        <Form.Item name="categorie_id" label={t('documents.champ.categorie')} tooltip={hint('documents.categorie')}>
          <Select allowClear options={valeurs} />
        </Form.Item>
        <Form.Item name="date_document" label={t('documents.champ.date')} tooltip={hint('documents.date')}>
          <Input type="date" />
        </Form.Item>
        <Form.Item name="lien" label={t('documents.champ.lien')} tooltip={hint('documents.lien')}
          rules={[{ pattern: /^https:\/\/\S+$/, message: t('documents.lien.https') }, { max: 500 }]}>
          <Input type="url" inputMode="url" maxLength={500} />
        </Form.Item>
        <Form.Item name="roles" label={t('documents.champ.roles')} tooltip={hint('documents.roles')} extra={t('documents.roles.aide')}>
          <Checkbox.Group options={rolesEntite} />
        </Form.Item>
      </Form>
      {courant ? (
        <section aria-label={t('documents.fichiers')} className="document-fichiers">
          <Typography.Title level={3} style={{ fontSize: 15 }}>{t('documents.fichiers')}</Typography.Title>
          <Space wrap>
            <Select<Langue> value={langueDepot} onChange={setLangueDepot} aria-label={t('documents.langue')} style={{ minWidth: 160 }}
              options={LANGUES.map((l) => ({ value: l, label: t(`documents.langue.${l}`) }))} />
            <Button icon={<UploadOutlined />} loading={envoi} onClick={() => entree.current?.click()}>{t('documents.deposer')}</Button>
            <input ref={entree} type="file" accept="application/pdf,image/jpeg,image/png" hidden aria-hidden="true" tabIndex={-1} style={{ display: 'none' }}
              data-testid="document-fichier" onChange={(e) => { deposer(e.target.files?.[0]); e.target.value = ''; }} />
          </Space>
          <Typography.Paragraph type="secondary" style={{ fontSize: 13, marginTop: 4 }}>{t('documents.deposer.aide')}</Typography.Paragraph>
          <List<FichierDoc> size="small" dataSource={courant.versions || []} locale={{ emptyText: t('documents.sans_fichier') }} renderItem={(f) => {
            const enCours = courant.fichiers.some((x) => x.id === f.id);
            return (
              <List.Item>
                <a href={fichierDocument(f.id)}>{f.nom}</a>
                <span>{t(`documents.langue.${f.langue}`)} · {taille(f.octets, lang)} · {dayjs(`${f.created_at.replace(' ', 'T')}Z`).format('L LT')}</span>
                {enCours ? <Tag color="green">{t('documents.version.courante')}</Tag> : <Tag>{t('documents.version.remplacee')}</Tag>}
              </List.Item>
            );
          }} />
        </section>
      ) : <Alert type="info" showIcon message={t('documents.fichier.apres')} />}
    </Modal>
  );
}

function RetraitModal({ doc, onClose, onDone }: { doc: DocumentRef | null; onClose: () => void; onDone: () => void }) {
  const { t, hint, lang } = useI18n();
  const [form] = Form.useForm<{ motif: string }>();
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => { if (doc) form.resetFields(); }, [doc]);
  const retirer = async (v: { motif: string }) => {
    if (!doc) return;
    setEnvoi(true);
    try { await api.del(`/documents/${doc.id}`, { motif: v.motif.trim() }); message.success(t('documents.retire.ok')); onClose(); onDone(); } catch (e) {
      message.error(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setEnvoi(false); }
  };
  return (
    <Modal open={!!doc} onCancel={onClose} destroyOnHidden title={doc ? `${t('documents.retirer')} · ${lang === 'nl' ? doc.titre_nl : doc.titre_fr}` : ''}
      okText={t('documents.retirer')} okButtonProps={{ danger: true, htmlType: 'submit', form: 'document-retrait', loading: envoi }} cancelText={t('common.cancel')}>
      <Typography.Paragraph type="secondary">{t('documents.retirer.aide')}</Typography.Paragraph>
      <Form id="document-retrait" form={form} layout="vertical" onFinish={retirer}>
        <Form.Item name="motif" label={t('documents.motif')} tooltip={hint('documents.motif')} rules={[{ required: true, whitespace: true, message: t('documents.requis') }, { max: 500 }]}>
          <Input.TextArea rows={2} maxLength={500} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
