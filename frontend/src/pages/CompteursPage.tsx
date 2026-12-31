/**
 * Écran « Compteurs » (0.37.0, étape 31, point 4 ; CPT-01 à CPT-04).
 *   - Compteurs : un par ligne, son dernier index, « Relever » d'un geste (téléphone de l'ouvrier) ; filtres, export.
 *   - Consommations (qui porte « compteurs:gerer ») : graphiques et tableaux, components/compteurs/Consommations.tsx.
 *   - Fiche (?compteur=) : emplacement, entretiens déclenchés, relevés, consommation ; gestion pour « compteurs:gerer ».
 * Le serveur contrôle tout.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Button, Checkbox, Descriptions, Drawer, Grid, Input, Select, Space, Table, Tabs, Tag, Typography, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { EditOutlined, PlusOutlined, RollbackOutlined, StopOutlined, SwapOutlined, UndoOutlined } from '@ant-design/icons';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import OutilsListe, { EnteteImpression, useImpression } from '../components/OutilsListe';
import Consommations from '../components/compteurs/Consommations';
import { FormulaireCompteur, MotifCompteur, Relever, RemplacerCompteur } from '../components/compteurs/FormulairesCompteur';
import { cibleControle, jourFr } from '../controles';
import { TYPES_COMPTEUR, avecUnite, compteursValides, estCompteur, nomCompteur, relevesValides, uniteAffichee, type Compteur, type Releve, type TypeCompteur } from '../compteurs';
import BoutonImport from '../components/BoutonImport';

const PAGE = 50;
interface Lieu { id: number; code: string; nom_fr: string; nom_nl: string }
const entier = (v: string | null) => (v && /^[1-9]\d*$/.test(v) ? Number(v) : undefined);

export default function CompteursPage() {
  const { t, lang } = useI18n();
  const { user, roles, entite } = useAuth();
  const catalogue = useRoles();
  const gere = !!entite && hasPermission(catalogue, roles, 'compteurs:gerer');
  const lit = gere || (!!entite && hasPermission(catalogue, roles, 'compteurs:relever'));
  const mobile = Grid.useBreakpoint().md === false;
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [lieuId, setLieuId] = useState<number | undefined>(entier(params.get('lieu')));
  const [type, setType] = useState<TypeCompteur | undefined>();
  const [arretes, setArretes] = useState(false);
  const [batiments, setBatiments] = useState<Lieu[]>([]);
  const [lignes, setLignes] = useState<Compteur[] | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [creer, setCreer] = useState(false);
  const [relever, setRelever] = useState<Compteur | null>(null);
  const [version, setVersion] = useState(0);
  const { enImpression, imprimer } = useImpression();
  const onglet = gere && params.get('onglet') === 'consommations' ? 'consommations' : 'compteurs';
  const ouvert = entier(params.get('compteur')) ?? null;
  const setParam = (cle: string, v: string | null) => {
    const p = new URLSearchParams(params);
    if (v) p.set(cle, v); else p.delete(cle);
    setParams(p, { replace: true });
  };
  const ouvrir = (id: number | null) => setParam('compteur', id ? String(id) : null);

  const filtres = useMemo(() => ({ q: q.trim() || undefined, lieu_id: lieuId, type, is_active: arretes ? 0 : undefined }), [q, lieuId, type, arretes]);
  const [filtresVus, setFiltresVus] = useState(filtres);
  if (filtresVus !== filtres) { setFiltresVus(filtres); setPage(1); }
  const demande = useRef(0);
  const charger = useCallback(() => {
    if (!lit) return;
    const n = ++demande.current;
    api.page<Compteur>(`/compteurs${qs({ ...filtres, limit: PAGE, offset: (page - 1) * PAGE })}`)
      .then((r) => { if (n === demande.current) { setLignes(compteursValides(r.data)); setTotal(Number(r.pagination?.total) || 0); } })
      .catch(() => { if (n === demande.current) { setLignes([]); setTotal(0); } });
  }, [lit, filtres, page]);
  useEffect(() => { if (lignes && !lignes.length && page > 1) setPage(page - 1); }, [lignes]);
  useEffect(() => { const m = window.setTimeout(charger, filtres.q ? 300 : 0); return () => window.clearTimeout(m); }, [charger, filtres.q, user?.entite_active_id]);
  useEffect(() => {
    if (!lit) return;
    api.page<Lieu>(`/lieux${qs({ nature: 'batiment', limit: 200 })}`).then((r) => setBatiments(Array.isArray(r.data) ? r.data : [])).catch(() => setBatiments([]));
  }, [lit, user?.entite_active_id]);
  const change = () => { charger(); setVersion((v) => v + 1); };

  if (!lit) return null;
  const dernier = (c: Compteur) => (
    <Space direction="vertical" size={4}>
      {c.dernier_releve ? <span>{avecUnite(c.dernier_releve.valeur, c.unite, lang)}<Typography.Text type="secondary" style={{ display: 'block', fontSize: 13 }}>{jourFr(c.dernier_releve.date_releve)}</Typography.Text></span>
        : <Typography.Text type="secondary">{t('cpt.jamais')}</Typography.Text>}
      {c.is_active === 1 && <Button size={mobile ? 'middle' : 'small'} onClick={() => setRelever(c)} aria-label={`${t('cpt.relever')} · ${nomCompteur(c, lang)}`}>{t('cpt.relever')}</Button>}
    </Space>
  );
  // Téléphone : index et « Relever » sous le nom, visibles sans faire défiler le tableau.
  const colonnes: ColumnsType<Compteur> = [
    { title: t('cpt.compteur'), key: 'nom', width: 230, onHeaderCell: () => ({ style: { minWidth: 170 } }), render: (_, c) => (
      <Space direction="vertical" size={0}>
        <Button type="link" onClick={() => ouvrir(c.id)} style={{ padding: 0, height: 'auto', whiteSpace: 'normal', textAlign: 'start', fontWeight: 600 }}>{nomCompteur(c, lang)}</Button>
        <Typography.Text type="secondary" style={{ fontSize: 13 }}>{c.reference} · {t(`cpt.type.${c.type}`)}</Typography.Text>
        {mobile && dernier(c)}
      </Space>
    ) },
    ...(mobile ? [] : [{ title: t('cpt.dernier'), key: 'dernier', width: 170, render: (_: unknown, c: Compteur) => dernier(c) }]),
    { title: t('prev.col.cible'), key: 'cible', width: 260, render: (_, c) => (
      <Space direction="vertical" size={0}>
        <span>{cibleControle(c, lang)}</span>
        {c.emplacement && <Typography.Text type="secondary" style={{ fontSize: 13 }}>{c.emplacement}</Typography.Text>}
        {c.batiment_id && c.batiment_id !== c.lieu_id && <Typography.Text type="secondary" style={{ fontSize: 13 }}>{c.batiment_code} · {lang === 'nl' ? c.batiment_nom_nl : c.batiment_nom_fr}</Typography.Text>}
      </Space>
    ) },
  ];
  const choixBatiment = (
    <Select allowClear showSearch optionFilterProp="label" aria-label={t('prev.filtre.batiment')} placeholder={t('prev.filtre.batiment')} value={lieuId} onChange={setLieuId} style={{ minWidth: 210 }}
      options={batiments.map((b) => ({ value: b.id, label: `${b.code} · ${lang === 'nl' ? b.nom_nl : b.nom_fr}` }))} />
  );
  const liste = (
    <>
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search allowClear aria-label={t('cpt.chercher')} placeholder={t('cpt.chercher')} value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 230 }} />
        {choixBatiment}
        <Select allowClear aria-label={t('cpt.type')} placeholder={t('cpt.type')} value={type} onChange={setType} style={{ minWidth: 190 }} options={TYPES_COMPTEUR.map((x) => ({ value: x, label: t(`cpt.type.${x}`) }))} />
        <Checkbox checked={arretes} onChange={(e) => setArretes(e.target.checked)}>{t('cpt.arretes')}</Checkbox>
        <OutilsListe chemin="/compteurs/export" filtres={filtres} onImprimer={imprimer} />
        {gere && <BoutonImport liste="compteurs" />}
        {gere && <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreer(true)}>{t('cpt.creer')}</Button>}
      </Space>
      <Table<Compteur> rowKey="id" size="small" columns={colonnes} dataSource={lignes || []} loading={lignes === null} scroll={{ x: mobile ? 490 : 660 }} locale={{ emptyText: t('cpt.aucun') }}
        pagination={enImpression ? false : { current: page, pageSize: PAGE, total, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }} />
    </>
  );
  return (
    <div>
      <Typography.Title level={1} style={{ fontSize: 22, marginBottom: 8 }}>{t('nav.compteurs')}</Typography.Title>
      <Typography.Paragraph type="secondary">{t(gere ? 'cpt.intro' : 'cpt.intro.ouvrier')}</Typography.Paragraph>
      <EnteteImpression titre={onglet === 'consommations' ? `${t('nav.compteurs')} · ${t('cpt.onglet.consommations')}` : t('nav.compteurs')} affichees={onglet === 'compteurs' ? lignes?.length : undefined} total={onglet === 'compteurs' ? total : undefined} />
      {gere ? (
        <Tabs activeKey={onglet} onChange={(k) => setParam('onglet', k === 'compteurs' ? null : k)} items={[
          { key: 'compteurs', label: t('cpt.onglet.compteurs'), children: onglet === 'compteurs' ? liste : null },
          { key: 'consommations', label: t('cpt.onglet.consommations'), children: onglet === 'consommations'
            ? <Consommations lieuId={lieuId} choixBatiment={choixBatiment} version={version} enImpression={enImpression} onImprimer={imprimer} onOuvrir={ouvrir} /> : null },
        ]} />
      ) : liste}
      {ouvert !== null && <FicheCompteur key={ouvert} id={ouvert} gere={gere} version={version} onClose={() => ouvrir(null)} onChange={change} />}
      {relever && <Relever compteur={relever} onClose={() => setRelever(null)} onDone={change} />}
      {creer && <FormulaireCompteur onClose={() => setCreer(false)} onDone={(c) => { change(); ouvrir(c.id); }} />}
    </div>
  );
}

type Action = { f: 'relever' | 'remplacer' | 'modifier' | 'arreter' } | { f: 'annuler'; releve: Releve };

function FicheCompteur({ id, gere, version, onClose, onChange }: { id: number; gere: boolean; version: number; onClose: () => void; onChange: () => void }) {
  const { t, lang } = useI18n();
  const mobile = Grid.useBreakpoint().md === false;
  const [c, setC] = useState<Compteur | null | undefined>(undefined);
  const [releves, setReleves] = useState<Releve[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [annules, setAnnules] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [envoi, setEnvoi] = useState(false);
  useEffect(() => {
    let actuel = true;
    api.get<Compteur>(`/compteurs/${id}`).then((r) => { if (actuel) setC(estCompteur(r) ? r : null); }).catch(() => { if (actuel) setC(null); });
    return () => { actuel = false; };
  }, [id, version]);
  useEffect(() => {
    let actuel = true;
    api.page<Releve>(`/compteurs/${id}/releves${qs({ limit: PAGE, offset: (page - 1) * PAGE, annules: annules ? 1 : undefined })}`)
      .then((r) => { if (actuel) { setReleves(relevesValides(r.data)); setTotal(Number(r.pagination?.total) || 0); } }).catch(() => { if (actuel) { setReleves([]); setTotal(0); } });
    return () => { actuel = false; };
  }, [id, version, page, annules]);
  const actif = c?.is_active === 1;
  const reprendre = async () => {
    setEnvoi(true);
    try { await api.put(`/compteurs/${id}`, { is_active: 1 }); message.success(t('cpt.reprendre.ok')); onChange(); } catch (e) { message.error(e instanceof ApiError ? e.message : t('common.error')); } finally { setEnvoi(false); }
  };
  const colonnes: ColumnsType<Releve> = [
    { title: t('cpt.releve_le'), key: 'date', width: 120, render: (_, r) => <>{jourFr(r.date_releve)}{r.releve_par && <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>{r.releve_par}</Typography.Text>}</> },
    { title: t('cpt.index'), key: 'valeur', width: 170, render: (_, r) => (
      <Space direction="vertical" size={2}>
        <Typography.Text delete={r.annule === 1}>{avecUnite(r.valeur, c?.unite || '', lang)}</Typography.Text>
        {r.remplacement === 1 && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('cpt.remplace').replace('{valeur}', avecUnite(r.valeur_fin, c?.unite || '', lang))}</Typography.Text>}
        {r.confirme === 1 && <Tag style={{ whiteSpace: 'normal' }}>{t('cpt.confirme')}</Tag>}
        {r.annule === 1 && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{t('cpt.annule').replace('{motif}', r.motif_annulation || '')}</Typography.Text>}
        {r.commentaire && <Typography.Text type="secondary" style={{ fontSize: 12 }}>{r.commentaire}</Typography.Text>}
      </Space>
    ) },
    { title: t('cpt.depuis'), key: 'conso', width: 150, render: (_, r) => (r.consommation === null ? '' : <>{avecUnite(r.consommation, c?.unite || '', lang)}<Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>{t(r.jours === 1 ? 'cpt.jours.un' : 'cpt.jours').replace('{n}', String(r.jours))}</Typography.Text></>) },
    ...(gere && actif ? [{ title: t('cpt.actions'), key: 'actions', width: 110, render: (_: unknown, r: Releve) => (r.annule ? null
      : <Button size="small" icon={<RollbackOutlined />} onClick={() => setAction({ f: 'annuler', releve: r })} aria-label={`${t('cpt.annuler')} · ${jourFr(r.date_releve)}`}>{t('cpt.annuler.court')}</Button>) }] : []),
  ];
  const fermer = () => setAction(null);
  const suite = c ? { compteur: c, onClose: fermer, onDone: onChange } : null;
  return (
    <Drawer open onClose={onClose} width={mobile ? '100%' : 720} destroyOnHidden title={c ? `${c.reference} · ${nomCompteur(c, lang)}` : t('cpt.compteur')}>
      {c === null && <Alert type="error" showIcon message={t('common.error')} />}
      {c && (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          {!actif && <Alert type="info" showIcon message={t('cpt.arrete').replace('{motif}', c.motif_desactivation || '')} />}
          <Space wrap>
            {actif && <Button type="primary" onClick={() => setAction({ f: 'relever' })}>{t('cpt.relever')}</Button>}
            {gere && actif && <Button icon={<EditOutlined />} onClick={() => setAction({ f: 'modifier' })}>{t('cpt.modifier')}</Button>}
            {gere && actif && c.dernier_releve && <Button icon={<SwapOutlined />} onClick={() => setAction({ f: 'remplacer' })}>{t('cpt.remplacer')}</Button>}
            {gere && actif && <Button danger icon={<StopOutlined />} onClick={() => setAction({ f: 'arreter' })}>{t('cpt.arreter')}</Button>}
            {gere && !actif && <Button icon={<UndoOutlined />} loading={envoi} onClick={reprendre}>{t('cpt.reprendre')}</Button>}
          </Space>
          <Descriptions size="small" column={1} bordered items={[
            { key: 'type', label: t('cpt.type'), children: `${t(`cpt.type.${c.type}`)} (${uniteAffichee(c.unite, lang)})` },
            { key: 'cible', label: t('prev.col.cible'), children: cibleControle(c, lang) },
            ...(c.emplacement ? [{ key: 'emplacement', label: t('cpt.emplacement'), children: c.emplacement }] : []),
            ...(c.ean ? [{ key: 'ean', label: t('cpt.ean'), children: c.ean }] : []),
            ...(c.numero_serie ? [{ key: 'serie', label: t('audit.detail.numero_serie'), children: c.numero_serie }] : []),
            ...(c.type !== 'heures' ? [{ key: 'principal', label: t('cpt.principal.titre'), children: t(c.principal ? 'cpt.principal.oui' : 'cpt.principal.non') }] : []),
            ...(c.plans?.length ? [{ key: 'plans', label: t('cpt.plans'), children: (
              <ul style={{ margin: 0, paddingInlineStart: 18 }}>{c.plans.map((p) => (
                <li key={p.id}>{gere ? <Link to={`/preventif?plan=${p.id}`}>{p.titre}</Link> : p.titre} : {t('cpt.plan.seuil').replace('{seuil}', avecUnite(p.prochain_seuil, 'h', lang)).replace('{date}', jourFr(p.prochaine_echeance))}</li>
              ))}</ul>
            ) }] : []),
          ]} />
          <div>
            <Typography.Title level={2} style={{ fontSize: 16 }}>{t('cpt.releves')}</Typography.Title>
            <Checkbox checked={annules} onChange={(e) => { setAnnules(e.target.checked); setPage(1); }} style={{ marginBottom: 8 }}>{t('cpt.releves.annules')}</Checkbox>
            <Table<Releve> rowKey="id" size="small" columns={colonnes} dataSource={releves} scroll={{ x: gere ? 550 : 440 }} locale={{ emptyText: t('cpt.dernier.aucun') }}
              pagination={{ current: page, pageSize: PAGE, total, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true }} />
          </div>
          {gere && c.dernier_releve && (
            <div>
              <Typography.Title level={2} style={{ fontSize: 16 }}>{t('cpt.conso')}</Typography.Title>
              <Consommations compteurId={c.id} version={version} />
            </div>
          )}
        </Space>
      )}
      {suite && action?.f === 'relever' && <Relever {...suite} />}
      {suite && action?.f === 'remplacer' && <RemplacerCompteur {...suite} />}
      {suite && action?.f === 'modifier' && <FormulaireCompteur {...suite} />}
      {suite && action?.f === 'arreter' && <MotifCompteur {...suite} />}
      {suite && action?.f === 'annuler' && <MotifCompteur {...suite} releve={action.releve} />}
    </Drawer>
  );
}
