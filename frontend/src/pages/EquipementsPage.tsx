/**
 * Équipements de l'entité active (0.35.0, étape 27, point 1 ; cahier des charges REF-05 ; module « patrimoine »).
 * Liste en arbre (équipement, sous-équipement, pièce), filtres gardés dans l'adresse (?lieu=, ?equipement=), fiche en
 * volet : photo, identité, chemin du lieu, équipement principal, sous-équipements. Lecture pour toute personne de
 * l'entité ; ajout, modification, photo, désactivation pour qui gère les lieux (gestionnaire technique, responsable).
 * En mode Simple, les champs secondaires sont repliés et la désactivation masquée (standard v3.2, section 12.5).
 * Sur téléphone, le tableau garde une colonne (code et nom, lieu dessous) et le volet prend la largeur de l'écran.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert, Button, Checkbox, Collapse, Descriptions, Drawer, Empty, Form, Grid, Image, Input, Modal, Popconfirm, Radio, Select,
  Space, Table, Tag, Typography, message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { CameraOutlined, DeleteOutlined, EditOutlined, ImportOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import { reduirePhoto } from '../photo';
import { type Lieu, type Valeur, ancestors, flatten } from '../lieux';
import {
  type Equipement, type Noeud, COULEUR_CRITICITE, CRITICITES, NATURES_EQUIPEMENT, STATUTS_EQUIPEMENT, enArbre, nomEquipement, ouEquipement,
} from '../equipements';
import { ChampDate, useSaisieRetenue } from '../components/ChampDate';
import ErreurObligatoire from '../components/ErreurObligatoire';
import { obligatoire, seulementEspaces, texteObligatoire } from '../validation';
import OutilsListe, { EnteteImpression, useImpression } from '../components/OutilsListe';
import HistoriquePatrimoine from '../components/HistoriquePatrimoine';
import { BoutonPlanEquipement } from '../components/AssistantPlanPreventif';
import DocumentsPatrimoine from '../components/DocumentsPatrimoine';
import BoutonsQr from '../components/BoutonsQr';

interface Prestataire { id: number; nom: string; is_active: number }
interface Valeurs {
  code: string; nom_fr: string; nom_nl: string; lieu_id?: number; categorie_id?: number | null; marque?: string | null; modele?: string | null;
  numero_serie?: string | null; mise_en_service?: Dayjs | null; garantie_fin?: Dayjs | null; fournisseur_id?: number | null;
  fournisseur_texte?: string | null; criticite?: string; statut?: string;
}
/** Formulaire ouvert : ajout (parent facultatif) ou modification. */
type Edition = ({ mode: 'ajout'; parent: Equipement | null } | { mode: 'modif'; equipement: Equipement }) & { initiales: Valeurs; cle: number };

const LIMITE = 200;

export default function EquipementsPage() {
  const { t, tField, hint, lang } = useI18n();
  const { user, roles } = useAuth();
  const catalogue = useRoles();
  const canEdit = hasPermission(catalogue, roles, 'lieux:gerer');
  // 0.35.0 (point 2 ; PAT-02) : historique pour le service technique (il lit les demandes de l'entité).
  const voitHistorique = hasPermission(catalogue, roles, 'demandes:entite');
  const voitPrestataires = hasPermission(catalogue, roles, 'prestataires:lire') || hasPermission(catalogue, roles, 'prestataires:gerer');
  const simple = user?.ui_mode !== 'complet';
  // Grid.useBreakpoint() est vide au premier rendu : on attend la vraie valeur (piège SAGA 84).
  const mobile = Grid.useBreakpoint().md === false;
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const lieuFiltre = Number(params.get('lieu')) || undefined;
  const ficheId = Number(params.get('equipement')) || null;
  const { imprimer } = useImpression();

  const [rows, setRows] = useState<Equipement[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState('');
  const [categorieFiltre, setCategorieFiltre] = useState<number | undefined>();
  const [statutFiltre, setStatutFiltre] = useState<string | undefined>();
  const [inactifs, setInactifs] = useState(false);
  const [lieux, setLieux] = useState<Lieu[]>([]);
  const [categories, setCategories] = useState<Valeur[]>([]);
  const [prestataires, setPrestataires] = useState<Prestataire[]>([]);
  const [fiche, setFiche] = useState<Equipement | null>(null);
  const [edition, setEdition] = useState<Edition | null>(null);
  const [motif, setMotif] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [form] = Form.useForm<Valeurs>();
  // 0.21.3 (DV-176) : une date tapée et non retenue bloque l'enregistrement.
  const verifierSaisie = useSaisieRetenue();
  const fail = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));

  const setParam = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) { if (v) next.set(k, v); else next.delete(k); }
    setParams(next, { replace: true });
  };

  const filtres = useMemo(() => ({
    q: q.trim() || undefined, lieu_id: lieuFiltre, categorie_id: categorieFiltre, statut: statutFiltre,
    is_active: canEdit && inactifs ? undefined : 1,
  }), [q, lieuFiltre, categorieFiltre, statutFiltre, inactifs, canEdit]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await api.page<Equipement>(`/equipements${qs({ ...filtres, limit: LIMITE })}`);
      setRows(r.data);
      setTotal(r.pagination.total);
    } catch (e) { fail(e); } finally { setLoading(false); }
  }, [filtres, t]);
  useEffect(() => { const m = window.setTimeout(load, filtres.q ? 300 : 0); return () => window.clearTimeout(m); }, [load, user?.entite_active_id]);

  useEffect(() => {
    api.get<{ racines: Lieu[] }>('/lieux/arbre').then((a) => setLieux(flatten(a.racines))).catch(() => setLieux([]));
    api.page<Valeur>(`/listes-valeurs${qs({ liste: 'categorie_equipement', limit: 200 })}`).then((r) => setCategories(r.data)).catch(() => setCategories([]));
    if (voitPrestataires) api.page<Prestataire>(`/prestataires${qs({ limit: 200 })}`).then((r) => setPrestataires(r.data)).catch(() => setPrestataires([]));
  }, [user?.entite_active_id, voitPrestataires]);

  const lireFiche = useCallback(async (id: number) => {
    try { setFiche(await api.get<Equipement>(`/equipements/${id}`)); } catch (e) { fail(e); setParam({ equipement: null }); }
  }, [t, params]);
  useEffect(() => { if (ficheId) lireFiche(ficheId); else setFiche(null); setMotif(''); }, [ficheId]);
  const ouvrir = (id: number) => setParam({ equipement: String(id) });
  const fermer = () => setParam({ equipement: null });
  const recharger = async () => { await load(); if (ficheId) await lireFiche(ficheId); };

  /* ---------- Choix ---------- */
  const byId = useMemo(() => new Map(lieux.map((l) => [l.id, l])), [lieux]);
  const nomLieu = (l: Lieu) => `${[...ancestors(l.id, byId).filter((a) => a.nature !== 'site').map((a) => a.code), l.code].join(' › ')} · ${tField(l as unknown as Record<string, unknown>, 'nom')}`;
  const lieuxEquipables = (garder?: number) => lieux.filter((l) => NATURES_EQUIPEMENT.includes(l.nature) && (l.is_active || l.id === garder))
    .map((l) => ({ value: l.id, label: nomLieu(l) })).sort((a, b) => a.label.localeCompare(b.label));
  const batiments = lieux.filter((l) => l.nature === 'batiment' && l.is_active).map((l) => ({ value: l.id, label: `${l.code} · ${tField(l as unknown as Record<string, unknown>, 'nom')}` }));
  const libelle = (v: Valeur) => tField(v as unknown as Record<string, unknown>, 'libelle');
  const categorieOptions = (garder?: number | null) => categories.filter((v) => v.is_active || v.id === garder).map((v) => ({ value: v.id, label: libelle(v) }));
  const prestataireOptions = (garder?: number | null) => prestataires.filter((p) => p.is_active || p.id === garder).map((p) => ({ value: p.id, label: p.nom }));
  const categorieDe = (e: Equipement) => (e.categorie_id ? (lang === 'nl' ? e.categorie_libelle_nl : e.categorie_libelle_fr) : null);
  const statutTag = (e: Equipement) => (e.statut === 'en_service' ? null : <Tag color={e.statut === 'reforme' ? 'default' : 'orange'}>{t(`equip.statut.${e.statut}`)}</Tag>);
  const garantieTag = (e: Equipement) => (e.sous_garantie === 1 ? <Tag color="green">{t('equip.sous_garantie')}</Tag> : null);

  /* ---------- Tableau ---------- */
  const arbre = useMemo(() => (filtres.q ? rows.map((r) => ({ ...r })) : enArbre(rows)), [rows, filtres.q]);
  const titreLigne = (e: Equipement) => (
    <span style={{ opacity: e.is_active ? 1 : 0.55 }}>
      <Typography.Link onClick={() => ouvrir(e.id)} style={{ fontWeight: 500 }}>{nomEquipement(e, lang)}</Typography.Link>
      {' '}{statutTag(e)}{e.criticite === 'haute' && <Tag color="red">{t('equip.criticite.haute')}</Tag>}
      {!e.is_active && <Tag>{t('common.inactive')}</Tag>}
      {mobile && <><br /><Typography.Text type="secondary" style={{ fontSize: 13 }}>{ouEquipement(e, lang)}</Typography.Text></>}
    </span>
  );
  const colonnes: ColumnsType<Noeud> = mobile
    ? [{ title: t('equip.col.equipement'), key: 'nom', render: (_, e) => titreLigne(e) }]
    : [
      { title: t('equip.col.equipement'), key: 'nom', render: (_, e) => titreLigne(e) },
      { title: t('equip.field.categorie'), key: 'cat', render: (_, e) => categorieDe(e) || '' },
      { title: t('equip.col.lieu'), key: 'lieu', render: (_, e) => ouEquipement(e, lang) },
      { title: t('equip.field.marque'), key: 'marque', render: (_, e) => [e.marque, e.modele].filter(Boolean).join(' ') },
      { title: t('equip.col.garantie'), key: 'garantie', render: (_, e) => (e.garantie_fin ? <>{dayjs(e.garantie_fin).format('DD/MM/YYYY')} {garantieTag(e)}</> : '') },
    ];

  /* ---------- Formulaire ---------- */
  // Le formulaire se monte avec ses valeurs de départ (initialValues), une clé nouvelle à chaque ouverture.
  const ouvrirAjout = (parent: Equipement | null) => {
    const lieuPropose = !parent && lieuFiltre && byId.get(lieuFiltre) && NATURES_EQUIPEMENT.includes(byId.get(lieuFiltre)!.nature) ? lieuFiltre : undefined;
    setEdition({ mode: 'ajout', parent, cle: Date.now(), initiales: { code: '', nom_fr: '', nom_nl: '', criticite: 'moyenne', statut: 'en_service', lieu_id: lieuPropose } });
  };
  const ouvrirModif = (e: Equipement) => {
    setEdition({ mode: 'modif', equipement: e, cle: Date.now(), initiales: {
      code: e.code, nom_fr: e.nom_fr, nom_nl: e.nom_nl, lieu_id: e.lieu_id, categorie_id: e.categorie_id, marque: e.marque, modele: e.modele,
      numero_serie: e.numero_serie, mise_en_service: e.mise_en_service ? dayjs(e.mise_en_service) : null, garantie_fin: e.garantie_fin ? dayjs(e.garantie_fin) : null,
      fournisseur_id: e.fournisseur_id, fournisseur_texte: e.fournisseur_texte, criticite: e.criticite, statut: e.statut,
    } });
  };
  const enregistrer = async (v: Valeurs) => {
    if (!edition) return;
    if (await verifierSaisie()) return;
    setEnvoi(true);
    try {
      const vide = (x: unknown) => (typeof x === 'string' ? (x.trim() || null) : (x ?? null));
      const body: Record<string, unknown> = {
        code: v.code.trim(), nom_fr: v.nom_fr.trim(), nom_nl: v.nom_nl.trim(), categorie_id: v.categorie_id ?? null,
        marque: vide(v.marque), modele: vide(v.modele), numero_serie: vide(v.numero_serie),
        mise_en_service: v.mise_en_service ? v.mise_en_service.format('YYYY-MM-DD') : null, garantie_fin: v.garantie_fin ? v.garantie_fin.format('YYYY-MM-DD') : null,
        fournisseur_id: v.fournisseur_id ?? null, fournisseur_texte: v.fournisseur_id ? null : vide(v.fournisseur_texte),
        criticite: v.criticite || 'moyenne', statut: v.statut || 'en_service',
      };
      let e: Equipement;
      if (edition.mode === 'ajout') {
        if (edition.parent) body.parent_id = edition.parent.id; else body.lieu_id = v.lieu_id;
        e = await api.post<Equipement>('/equipements', body);
      } else {
        // Un sous-équipement suit le lieu de son équipement principal : son lieu ne s'envoie pas.
        if (!edition.equipement.parent_id && v.lieu_id !== edition.equipement.lieu_id) body.lieu_id = v.lieu_id;
        e = await api.put<Equipement>(`/equipements/${edition.equipement.id}`, body);
      }
      message.success(t('common.saved'));
      setEdition(null);
      await load();
      if (ficheId === e.id) setFiche(e); else ouvrir(e.id);
    } catch (err) { fail(err); } finally { setEnvoi(false); }
  };

  /* ---------- Désactivation, photo ---------- */
  const desactiver = async () => {
    if (!fiche || !motif.trim()) return;
    try { await api.del(`/equipements/${fiche.id}`, { motif: motif.trim() }); setMotif(''); setInactifs(true); await recharger(); } catch (e) { fail(e); }
  };
  const reactiver = async () => {
    if (!fiche) return;
    try { await api.put(`/equipements/${fiche.id}`, { is_active: 1 }); await recharger(); } catch (e) { fail(e); }
  };
  const [photoEnvoi, setPhotoEnvoi] = useState(false);
  const choisirPhoto = async (file: File | undefined) => {
    if (!fiche || !file) return;
    setPhotoEnvoi(true);
    try {
      const blob = await reduirePhoto(file);
      setFiche(await api.upload<Equipement>(`/equipements/${fiche.id}/photo`, blob));
      message.success(t('lieux.photo.saved'));
      await load();
    } catch (e) {
      if (e instanceof ApiError) fail(e); else message.error(t('lieux.photo.unreadable'));
    } finally { setPhotoEnvoi(false); }
  };
  const supprimerPhoto = async () => {
    if (!fiche) return;
    try { setFiche(await api.del<Equipement>(`/equipements/${fiche.id}/photo`)); message.success(t('lieux.photo.deleted')); await load(); } catch (e) { fail(e); }
  };

  const champsSecondaires = (garderFournisseur?: number | null) => (
    <>
      <Form.Item name="marque" label={t('equip.field.marque')} tooltip={hint('equip.marque')} rules={[{ max: 100 }]}><Input autoComplete="off" /></Form.Item>
      <Form.Item name="modele" label={t('equip.field.modele')} tooltip={hint('equip.modele')} rules={[{ max: 100 }]}><Input autoComplete="off" /></Form.Item>
      <Form.Item name="numero_serie" label={t('equip.field.numero_serie')} tooltip={hint('equip.numero_serie')} rules={[{ max: 100 }]}><Input autoComplete="off" /></Form.Item>
      <Form.Item name="mise_en_service" label={t('equip.field.mise_en_service')} tooltip={hint('equip.mise_en_service')}>
        <ChampDate format="DD/MM/YYYY" style={{ width: 180 }} disabledDate={(j) => j.isAfter(dayjs().add(1, 'year'))} />
      </Form.Item>
      <Form.Item name="garantie_fin" label={t('equip.field.garantie_fin')} tooltip={hint('equip.garantie_fin')} dependencies={['mise_en_service']}
        rules={[({ getFieldValue }) => ({ validator: (_, val: Dayjs | null) => {
          const debut = getFieldValue('mise_en_service') as Dayjs | null;
          return !val || !debut || !val.isBefore(debut, 'day') ? Promise.resolve() : Promise.reject(new Error(t('equip.garantie.avant')));
        } })]}>
        <ChampDate format="DD/MM/YYYY" style={{ width: 180 }} />
      </Form.Item>
      {voitPrestataires && (
        <Form.Item name="fournisseur_id" label={t('equip.field.fournisseur')} tooltip={hint('equip.fournisseur')}>
          <Select allowClear showSearch optionFilterProp="label" options={prestataireOptions(garderFournisseur)} />
        </Form.Item>
      )}
      <Form.Item noStyle shouldUpdate={(a, b) => a.fournisseur_id !== b.fournisseur_id}>
        {({ getFieldValue }) => (getFieldValue('fournisseur_id') ? null : (
          <Form.Item name="fournisseur_texte" label={t('equip.field.fournisseur_texte')} tooltip={hint('equip.fournisseur_texte')} rules={[{ max: 150 }]}>
            <Input autoComplete="off" />
          </Form.Item>
        ))}
      </Form.Item>
      <Form.Item name="statut" label={t('equip.field.statut')} tooltip={hint('equip.statut')}>
        <Radio.Group optionType="button" options={STATUTS_EQUIPEMENT.map((s) => ({ value: s, label: t(`equip.statut.${s}`) }))} />
      </Form.Item>
    </>
  );

  const formulaire = edition && (() => {
    const e = edition.mode === 'modif' ? edition.equipement : null;
    const parent = edition.mode === 'ajout' ? edition.parent : null;
    const suitParent = parent || (e && e.parent_id ? e : null);
    return (
      <Form key={edition.cle} form={form} layout="vertical" onFinish={enregistrer} initialValues={edition.initiales}>
        <Form.Item name="code" label={t('equip.field.code')} tooltip={hint('equip.code')} extra={t('lieux.field.code.help')}
          rules={[texteObligatoire(t), { pattern: /^[A-Za-z0-9][A-Za-z0-9._+-]{0,29}$/, message: t('lieux.field.code.help') }]}>
          <Input maxLength={30} autoComplete="off" />
        </Form.Item>
        <Form.Item name="nom_fr" label={t('equip.field.nom_fr')} tooltip={hint('equip.nom')} rules={[texteObligatoire(t), { max: 200 }]}><Input lang="fr" /></Form.Item>
        <Form.Item name="nom_nl" label={t('equip.field.nom_nl')} tooltip={hint('equip.nom')} rules={[texteObligatoire(t), { max: 200 }]}><Input lang="nl" /></Form.Item>
        {suitParent ? (
          <Alert type="info" showIcon style={{ marginBottom: 16 }}
            message={t('equip.lieu.suit').replace('{p}', parent ? nomEquipement(parent, lang) : `${e!.parent_code ?? ''}`)} />
        ) : (
          <Form.Item name="lieu_id" label={t('equip.field.lieu')} tooltip={hint('equip.lieu')} rules={[obligatoire(t)]}>
            <Select showSearch optionFilterProp="label" options={lieuxEquipables(e?.lieu_id)} />
          </Form.Item>
        )}
        <Form.Item name="categorie_id" label={t('equip.field.categorie')} tooltip={hint('equip.categorie')}>
          <Select allowClear showSearch optionFilterProp="label" options={categorieOptions(e?.categorie_id)} />
        </Form.Item>
        <Form.Item name="criticite" label={t('equip.field.criticite')} tooltip={hint('equip.criticite')}>
          <Radio.Group optionType="button" options={CRITICITES.map((c) => ({ value: c, label: t(`equip.criticite.${c}`) }))} />
        </Form.Item>
        {simple
          ? <Collapse ghost items={[{ key: 'plus', label: t('common.more'), children: champsSecondaires(e?.fournisseur_id), forceRender: true }]} />
          : champsSecondaires(e?.fournisseur_id)}
      </Form>
    );
  })();

  /* ---------- Fiche ---------- */
  const volet = fiche && (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        {fiche.categorie_id && <Tag color="blue">{categorieDe(fiche)}</Tag>}
        <Tag color={COULEUR_CRITICITE[fiche.criticite]}>{t('equip.field.criticite')} : {t(`equip.criticite.${fiche.criticite}`)}</Tag>
        {statutTag(fiche)}{garantieTag(fiche)}
        {!fiche.is_active && <Tag>{t('common.inactive')}</Tag>}
        {fiche.is_demo === 1 && <Tag color="gold">{t('common.demo')}</Tag>}
      </Space>
      {/* 0.38.0 (étape 32, point 3) : en tête, car la fiche s'ouvre aussi en scannant l'équipement. */}
      {fiche.is_active === 1 && <BoutonsQr quoi="equipement" id={fiche.id} />}
      <div>
        {fiche.has_photo ? (
          <Image src={`/api/equipements/${fiche.id}/photo?v=${encodeURIComponent(fiche.photo_at || '')}`} alt={`${t('equip.photo.alt')} ${fiche.code}`}
            style={{ maxHeight: 260, maxWidth: '100%', objectFit: 'cover', borderRadius: 6 }} />
        ) : <Typography.Text type="secondary">{t('lieux.photo.none')}</Typography.Text>}
        {canEdit && fiche.is_active === 1 && (
          <Space wrap style={{ display: 'flex', marginTop: 8 }}>
            <Button icon={<CameraOutlined />} loading={photoEnvoi} onClick={() => document.getElementById('equipement-photo')?.click()}>
              {fiche.has_photo ? t('lieux.photo.replace') : t('lieux.photo.add')}
            </Button>
            <input id="equipement-photo" type="file" accept="image/*" aria-label={t('lieux.photo.add')} style={{ display: 'none' }}
              onChange={(ev) => { choisirPhoto(ev.target.files?.[0]); ev.target.value = ''; }} />
            {fiche.has_photo === 1 && (
              <Popconfirm title={t('lieux.photo.delete.confirm')} okText={t('yes')} cancelText={t('no')} onConfirm={supprimerPhoto}>
                <Button danger icon={<DeleteOutlined />}>{t('lieux.photo.delete')}</Button>
              </Popconfirm>
            )}
          </Space>
        )}
      </div>
      <Descriptions column={1} size="small" bordered>
        <Descriptions.Item label={t('equip.field.lieu')}>{ouEquipement(fiche, lang)}</Descriptions.Item>
        {(fiche.parents || []).length > 0 && (
          <Descriptions.Item label={t('equip.parent')}>
            {(fiche.parents || []).map((p, i) => (
              <span key={p.id}>{i > 0 && ' › '}<Typography.Link onClick={() => ouvrir(p.id)}>{nomEquipement(p, lang)}</Typography.Link></span>
            ))}
          </Descriptions.Item>
        )}
        {(fiche.marque || fiche.modele) && <Descriptions.Item label={t('equip.field.marque')}>{[fiche.marque, fiche.modele].filter(Boolean).join(' · ')}</Descriptions.Item>}
        {fiche.numero_serie && <Descriptions.Item label={t('equip.field.numero_serie')}>{fiche.numero_serie}</Descriptions.Item>}
        {fiche.mise_en_service && <Descriptions.Item label={t('equip.field.mise_en_service')}>{dayjs(fiche.mise_en_service).format('DD/MM/YYYY')}</Descriptions.Item>}
        {fiche.garantie_fin && <Descriptions.Item label={t('equip.field.garantie_fin')}>{dayjs(fiche.garantie_fin).format('DD/MM/YYYY')} {fiche.sous_garantie === 0 && <Tag>{t('equip.garantie.finie')}</Tag>}</Descriptions.Item>}
        {(fiche.fournisseur_nom || fiche.fournisseur_texte) && <Descriptions.Item label={t('equip.field.fournisseur')}>{fiche.fournisseur_nom || fiche.fournisseur_texte}</Descriptions.Item>}
        {fiche.motif_desactivation && <Descriptions.Item label={t('common.reason')}>{fiche.motif_desactivation}</Descriptions.Item>}
      </Descriptions>
      <div>
        <Typography.Title level={2} style={{ fontSize: 16 }}>{t('equip.sous')} ({(fiche.sous_equipements || []).filter((s) => s.is_active).length})</Typography.Title>
        {(fiche.sous_equipements || []).length ? (
          <ul style={{ paddingInlineStart: 20, margin: 0 }}>
            {(fiche.sous_equipements || []).map((s) => (
              <li key={s.id} style={{ opacity: s.is_active ? 1 : 0.55 }}>
                <Typography.Link onClick={() => ouvrir(s.id)}>{nomEquipement(s, lang)}</Typography.Link>{!s.is_active && <Tag style={{ marginInlineStart: 6 }}>{t('common.inactive')}</Tag>}
              </li>
            ))}
          </ul>
        ) : <Typography.Text type="secondary">{t('equip.sous.aucun')}</Typography.Text>}
      </div>
      {/* 0.35.0 (étape 27, point 4 ; PAT-03, REF-05) : documents versionnés de l'équipement (notices, attestations). */}
      <DocumentsPatrimoine key={fiche.id} equipementId={fiche.id} actif={fiche.is_active === 1} canEdit={canEdit} />
      {voitHistorique && (
        <Collapse items={[{ key: 'h', label: t('historique.titre'), children: <HistoriquePatrimoine base={`/equipements/${fiche.id}`} /> }]} />
      )}
      {canEdit && fiche.is_active === 1 && (
        <Space wrap>
          <Button icon={<EditOutlined />} onClick={() => ouvrirModif(fiche)}>{t('common.edit')}</Button>
          {(fiche.parents || []).length + 1 < 3 && <Button icon={<PlusOutlined />} onClick={() => ouvrirAjout(fiche)}>{t('equip.ajouter.sous')}</Button>}
        </Space>
      )}
      {/* 0.36.0 (point 4 ; PRE-06) : plan préventif de cet équipement, pour qui gère le préventif. */}
      {fiche.is_active === 1 && <BoutonPlanEquipement equipementId={fiche.id} />}
      {canEdit && !simple && (fiche.is_active ? (
        <div className="carte-desactivation">
          <Typography.Text strong>{t('equip.desactiver')}</Typography.Text>
          <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 8 }}>{t('equip.desactiver.aide')}</Typography.Paragraph>
          <Input.TextArea rows={2} aria-label={t('lieux.motif')} placeholder={t('lieux.motif')} value={motif} onChange={(ev) => setMotif(ev.target.value)}
            aria-invalid={seulementEspaces(motif) || undefined} aria-describedby={seulementEspaces(motif) ? 'motif-equipement-erreur' : undefined} />
          {seulementEspaces(motif) && <ErreurObligatoire id="motif-equipement-erreur" />}
          <Popconfirm title={t('equip.desactiver.confirm')} okText={t('yes')} cancelText={t('no')} onConfirm={desactiver} disabled={!motif.trim()}>
            <Button danger style={{ marginTop: 8 }} disabled={!motif.trim()}>{t('equip.desactiver')}</Button>
          </Popconfirm>
        </div>
      ) : <Button onClick={reactiver}>{t('equip.reactiver')}</Button>)}
    </Space>
  );

  const titreFormulaire = !edition ? '' : edition.mode === 'modif' ? `${t('common.edit')} : ${edition.equipement.code}`
    : edition.parent ? `${t('equip.ajouter.sous')} : ${edition.parent.code}` : t('equip.ajouter');

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
        <Typography.Title level={1} style={{ fontSize: 22, margin: 0, minWidth: 0 }}>{t('nav.equipements')}</Typography.Title>
        <Space wrap>
          <OutilsListe chemin="/equipements/export" filtres={filtres} onImprimer={imprimer} />
          {canEdit && <Button icon={<ImportOutlined aria-hidden />} onClick={() => navigate('/imports?liste=equipements')}>{t('imp.vers')}</Button>}
          {canEdit && <Button type="primary" icon={<PlusOutlined />} onClick={() => ouvrirAjout(null)}>{t('equip.ajouter')}</Button>}
        </Space>
      </div>
      <EnteteImpression titre={t('nav.equipements')} />
      <Typography.Paragraph type="secondary">{t('equip.intro')}</Typography.Paragraph>
      <Space wrap style={{ marginBottom: 12, width: '100%' }}>
        <Input.Search allowClear aria-label={t('equip.recherche')} placeholder={t('equip.recherche')} value={q} onChange={(ev) => setQ(ev.target.value)}
          style={{ width: mobile ? '100%' : 280 }} />
        <Select allowClear showSearch optionFilterProp="label" aria-label={t('equip.filtre.batiment')} placeholder={t('equip.filtre.batiment')}
          value={lieuFiltre} onChange={(v) => setParam({ lieu: v ? String(v) : null })} style={{ width: mobile ? '100%' : 240 }}
          options={lieuFiltre && !batiments.some((b) => b.value === lieuFiltre) && byId.get(lieuFiltre) ? [{ value: lieuFiltre, label: nomLieu(byId.get(lieuFiltre)!) }, ...batiments] : batiments} />
        <Select allowClear aria-label={t('equip.field.categorie')} placeholder={t('equip.field.categorie')} value={categorieFiltre} onChange={setCategorieFiltre}
          style={{ width: mobile ? '100%' : 220 }} options={categorieOptions()} />
        <Select allowClear aria-label={t('equip.field.statut')} placeholder={t('equip.field.statut')} value={statutFiltre} onChange={setStatutFiltre}
          style={{ width: mobile ? '100%' : 160 }} options={STATUTS_EQUIPEMENT.map((s) => ({ value: s, label: t(`equip.statut.${s}`) }))} />
        {canEdit && !simple && <Checkbox checked={inactifs} onChange={(ev) => setInactifs(ev.target.checked)}>{t('equip.inactifs')}</Checkbox>}
      </Space>
      {total > LIMITE && <Alert type="info" showIcon style={{ marginBottom: 12 }} message={t('equip.trop').replace('{n}', String(total)).replace('{max}', String(LIMITE))} />}
      <Table<Noeud> rowKey="id" size="small" loading={loading} columns={colonnes} dataSource={arbre} pagination={false}
        expandable={{ defaultExpandAllRows: true }} key={`${arbre.length}-${filtres.q || ''}`}
        locale={{ emptyText: <Empty description={filtres.q || lieuFiltre || categorieFiltre || statutFiltre ? t('equip.vide.filtre') : t('equip.vide')} /> }} />

      <Drawer open={!!fiche} onClose={fermer} width={mobile ? '100%' : 560} destroyOnHidden className="equipement-fiche"
        title={fiche ? nomEquipement(fiche, lang) : ''}>
        {volet}
      </Drawer>

      <Modal open={!!edition} title={titreFormulaire} okText={t('common.save')} cancelText={t('common.cancel')} confirmLoading={envoi}
        onOk={() => form.submit()} onCancel={() => setEdition(null)} destroyOnHidden width={mobile ? undefined : 560}>
        {formulaire}
      </Modal>
    </div>
  );
}
