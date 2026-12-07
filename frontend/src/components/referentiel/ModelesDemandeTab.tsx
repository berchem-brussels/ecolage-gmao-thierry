/**
 * Onglet « Demandes fréquentes » du référentiel (version 0.26.0, étape 21 B, point 1 ; cahier des charges DEM-14,
 * manque M-07), sur le modèle de l'onglet « Modèles de réponse ».
 *   1. Modèles de l'entité active, actifs d'abord, en cartes (tenues dans 320 px) : titre dans la langue de l'écran,
 *      catégorie, début de la description, état, trace « Modifié le … par … ».
 *   2. Le responsable (« parametres:gerer ») ajoute un modèle (titre FR et NL, catégorie admise pour une demande, début
 *      de description FR et NL facultatif, ordre), le modifie, le désactive avec un motif ou le réactive ; le
 *      gestionnaire le lit seulement. Le serveur contrôle les droits et la catégorie ; un refus s'affiche, la saisie reste.
 *   3. Les modèles actifs sont proposés à tous les agents dans « Nouvelle demande » (Demandes fréquentes).
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Drawer, Form, Grid, Input, InputNumber, Modal, Popconfirm, Space, Tag, TreeSelect, Typography, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import api, { ApiError, qs } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { hasPermission, useRoles } from '../../useRoles';
import { extrait, type ModeleReponse as ModeleReponseRef } from '../../demandes';
import type { ArbreCategories, Categorie } from '../../referentiel';
import { seulementEspaces, texteObligatoire } from '../../validation';
import ErreurObligatoire from '../ErreurObligatoire';
import TraceFiche from './TraceFiche';

export interface ModeleDemandeFiche {
  id: number; titre_fr: string; titre_nl: string; categorie_id: number; categorie_libelle_fr: string; categorie_libelle_nl: string;
  description_fr: string | null; description_nl: string | null; ordre: number; is_active: 0 | 1; motif_desactivation: string | null;
  updated_at: string; trace?: ModeleReponseRef['trace'];
}
type ModeleReponse = ModeleDemandeFiche;
type Valeurs = { titre_fr: string; titre_nl: string; categorie_id: number; description_fr?: string | null; description_nl?: string | null; ordre?: number };

interface NoeudCategorie { value: number; title: string; selectable?: boolean; children?: NoeudCategorie[] }

function ChampsModele({ lecture, categories }: { lecture: boolean; categories: NoeudCategorie[] }) {
  const { t, hint } = useI18n();
  const titre = [texteObligatoire(t), { min: 2, max: 80 }];
  return (
    <>
      <Form.Item name="titre_fr" label={t('modeles.titre_fr')} tooltip={hint('frequentes.titre')} rules={titre}><Input lang="fr" maxLength={80} disabled={lecture} /></Form.Item>
      <Form.Item name="titre_nl" label={t('modeles.titre_nl')} tooltip={hint('frequentes.titre')} rules={titre}><Input lang="nl" maxLength={80} disabled={lecture} /></Form.Item>
      <Form.Item name="categorie_id" label={t('frequentes.categorie')} tooltip={hint('frequentes.categorie')} rules={[{ required: true, message: t('frequentes.categorie.requise') }]}>
        <TreeSelect<number> aria-label={t('frequentes.categorie')} showSearch treeNodeFilterProp="title" treeData={categories} disabled={lecture} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="description_fr" label={t('frequentes.description_fr')} tooltip={hint('frequentes.description')}><Input.TextArea lang="fr" autoSize={{ minRows: 2, maxRows: 6 }} maxLength={1000} disabled={lecture} /></Form.Item>
      <Form.Item name="description_nl" label={t('frequentes.description_nl')} tooltip={hint('frequentes.description')}><Input.TextArea lang="nl" autoSize={{ minRows: 2, maxRows: 6 }} maxLength={1000} disabled={lecture} /></Form.Item>
      <Form.Item name="ordre" label={t('listes.field.ordre')} tooltip={hint('ref.ordre')}><InputNumber min={0} max={100000} step={10} disabled={lecture} /></Form.Item>
    </>
  );
}

export default function ModelesDemandeTab() {
  const { t, tField, lang } = useI18n();
  const { user, roles } = useAuth();
  const catalogue = useRoles();
  const gere = hasPermission(catalogue, roles, 'parametres:gerer');
  const mobile = Grid.useBreakpoint().md === false;
  const [modeles, setModeles] = useState<ModeleReponse[]>([]);
  const [arbre, setArbre] = useState<Categorie[]>([]);
  useEffect(() => { api.get<ArbreCategories>('/categories/arbre').then((a) => setArbre(a.domaines)).catch(() => setArbre([])); }, [user?.entite_active_id]);
  const lbl = (o: { libelle_fr: string; libelle_nl: string }) => (lang === 'nl' ? o.libelle_nl : o.libelle_fr);
  // Une nature se choisit ; un domaine seulement s'il n'a aucune nature active (règle du dépôt).
  const categories = arbre.filter((x) => x.is_active).map((dom) => {
    const natures = (dom.natures || []).filter((n) => n.is_active);
    return { value: dom.id, title: lbl(dom), selectable: natures.length === 0, children: natures.map((n) => ({ value: n.id, title: lbl(n) })) };
  });
  const [nouveau, setNouveau] = useState(false);
  const [courant, setCourant] = useState<ModeleReponse | null>(null);
  const [motif, setMotif] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [formNouveau] = Form.useForm<Valeurs>();
  const [formFiche] = Form.useForm<Valeurs>();
  const texteErreur = (e: unknown) => (e instanceof ApiError ? e.message : t('common.error'));

  const charger = useCallback(async () => {
    try {
      const r = await api.page<ModeleReponse>(`/modeles-demande${qs({ limit: 200 })}`);
      setModeles(r.data);
    } catch (e) { message.error(texteErreur(e)); }
  }, [t]);
  useEffect(() => { charger(); }, [charger, user?.entite_active_id]);

  const ouvrir = (m: ModeleReponse) => { setCourant(m); setMotif(''); setErreur(null); };
  const apres = async (m: ModeleReponse) => { setCourant(m); setMotif(''); setErreur(null); await charger(); };
  const creer = async (v: Valeurs) => {
    setErreur(null);
    try { await api.post('/modeles-demande', v); message.success(t('common.saved')); setNouveau(false); charger(); } catch (e) { setErreur(texteErreur(e)); }
  };
  const enregistrer = async (v: Valeurs) => {
    if (!courant) return;
    setErreur(null);
    const corps = { ...v, ordre: v.ordre ?? courant.ordre, description_fr: v.description_fr?.trim() || '', description_nl: v.description_nl?.trim() || '' };
    try { await apres(await api.put<ModeleReponse>(`/modeles-demande/${courant.id}`, corps)); message.success(t('common.saved')); } catch (e) { setErreur(texteErreur(e)); }
  };
  const desactiver = async () => {
    if (!courant || !motif.trim()) return;
    try { await apres(await api.del<ModeleReponse>(`/modeles-demande/${courant.id}`, { motif: motif.trim() })); } catch (e) { setErreur(texteErreur(e)); }
  };
  const reactiver = async () => {
    if (!courant) return;
    try { await apres(await api.put<ModeleReponse>(`/modeles-demande/${courant.id}`, { is_active: 1 })); } catch (e) { setErreur(texteErreur(e)); }
  };

  const etat = (m: ModeleReponse) => (m.is_active ? <Tag color="green">{t('common.active')}</Tag> : <Tag>{t('common.inactive')}</Tag>);

  return (
    <div>
      <Space style={{ justifyContent: 'space-between', width: '100%', marginBottom: 8 }} wrap>
        <Typography.Paragraph type="secondary" style={{ margin: 0, maxWidth: 720 }}>{t('frequentes.intro')}</Typography.Paragraph>
        {gere && <Button type="primary" icon={<PlusOutlined />} onClick={() => { setErreur(null); setNouveau(true); }}>{t('frequentes.nouveau')}</Button>}
      </Space>
      <ul className="ref-grille frequentes-liste" aria-label={t('ref.tab.frequentes')}>
        {modeles.map((m) => (
          <li key={m.id}>
            <Card size="small" hoverable onClick={() => ouvrir(m)} style={{ height: '100%' }}
              title={<Button type="link" style={{ paddingInline: 0, whiteSpace: 'normal', textAlign: 'start', height: 'auto' }} onClick={(e) => { e.stopPropagation(); ouvrir(m); }}>{tField(m as unknown as Record<string, unknown>, 'titre')}</Button>}
              extra={etat(m)}>
              <Typography.Paragraph style={{ marginBottom: 4 }}>{lang === 'nl' ? m.categorie_libelle_nl : m.categorie_libelle_fr}</Typography.Paragraph>
              {tField(m as unknown as Record<string, unknown>, 'description') && (
                <Typography.Paragraph type="secondary" style={{ whiteSpace: 'pre-wrap', marginBottom: 6 }}>{extrait(tField(m as unknown as Record<string, unknown>, 'description'), 140)}</Typography.Paragraph>
              )}
              <TraceFiche trace={m.trace} style={{ fontSize: 12 }} />
            </Card>
          </li>
        ))}
      </ul>

      <Modal open={nouveau} destroyOnClose title={t('frequentes.nouveau')} okText={t('common.save')} cancelText={t('common.cancel')}
        onOk={() => formNouveau.submit()} onCancel={() => setNouveau(false)}>
          {erreur && <Alert type="error" showIcon message={erreur} style={{ marginBottom: 12 }} />}
        <Form form={formNouveau} layout="vertical" onFinish={(v) => creer({ ...v, description_fr: v.description_fr?.trim() || undefined, description_nl: v.description_nl?.trim() || undefined })} preserve={false}><ChampsModele lecture={false} categories={categories} /></Form>
      </Modal>

      <Drawer open={!!courant} width={mobile ? '100%' : 560} title={courant ? tField(courant as unknown as Record<string, unknown>, 'titre') : ''} onClose={() => setCourant(null)} destroyOnClose>
        {courant && (
          <>
            <Space wrap style={{ marginBottom: 12 }}>{etat(courant)}<TraceFiche trace={courant.trace} style={{ fontSize: 12 }} /></Space>
            {courant.motif_desactivation && <Typography.Paragraph type="secondary">{t('common.reason')} : {courant.motif_desactivation}</Typography.Paragraph>}
                  {erreur && <Alert type="error" showIcon message={erreur} style={{ marginBottom: 12 }} />}
            <Form key={`${courant.id}-${courant.updated_at}`} form={formFiche} layout="vertical" onFinish={enregistrer} preserve={false} initialValues={courant}>
              <ChampsModele lecture={!gere} categories={categories} />
              {gere && <Button type="primary" htmlType="submit">{t('common.save')}</Button>}
            </Form>
            {gere && (courant.is_active ? (
              <Card size="small" style={{ marginTop: 24 }} title={t('frequentes.desactiver')}>
                <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>{t('frequentes.desactiver.aide')}</Typography.Paragraph>
                <Input.TextArea rows={2} aria-label={t('listes.motif')} placeholder={t('listes.motif')} value={motif} onChange={(e) => setMotif(e.target.value)}
                  aria-invalid={seulementEspaces(motif) || undefined} aria-describedby={seulementEspaces(motif) ? 'motif-frequente-erreur' : undefined} />
                {seulementEspaces(motif) && <ErreurObligatoire id="motif-frequente-erreur" />}
                <Popconfirm title={t('frequentes.desactiver.confirm')} okText={t('yes')} cancelText={t('no')} onConfirm={desactiver} disabled={!motif.trim()}>
                  <Button danger style={{ marginTop: 8 }} disabled={!motif.trim()}>{t('frequentes.desactiver')}</Button>
                </Popconfirm>
              </Card>
            ) : (
              <Button style={{ marginTop: 24 }} onClick={reactiver}>{t('frequentes.reactiver')}</Button>
            ))}
          </>
        )}
      </Drawer>
    </div>
  );
}
