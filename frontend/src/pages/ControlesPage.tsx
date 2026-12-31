/**
 * Écran « Contrôles réglementaires » (0.37.0, étape 30, point 2 ; CTL-02, CTL-03) : trois onglets.
 *   - Échéancier : un contrôle par ligne, le plus urgent d'abord ; échéance dite en jours et en mots (à jour, bientôt échu,
 *     échu), dernier résultat, remarques ouvertes ; filtres, export, impression.
 *   - Remarques à lever : toutes les remarques ouvertes de l'entité, par délai ; levée, fiche d'intervention.
 *   - Par bâtiment (point 3, CTL-04) : tableau de conformité, components/controles/TableauConformite.tsx.
 *   - Fiche : échéance, passages avec leurs rapports et leurs remarques ; actions de qui porte « controles:gerer ».
 * « À jour » parle de l'échéance seulement : l'écran ne dit jamais qu'un bâtiment est conforme. Le serveur contrôle tout.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Alert, Button, Checkbox, Descriptions, Drawer, Grid, Input, Select, Space, Table, Tabs, Tag, Typography, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { CheckOutlined, DownloadOutlined, EditOutlined, FileAddOutlined, FileDoneOutlined, PlusOutlined, RollbackOutlined, StopOutlined, UndoOutlined, UploadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import { taille } from '../demandes';
import OutilsListe, { EnteteImpression, useImpression } from '../components/OutilsListe';
import { DeposerRapport, EnregistrerPassage, FicheRemarque, ModifierControle, SuivreControle, TexteAction, type ActionTexte } from '../components/controles/FormulairesPassage';
import TableauConformite, { type CibleListe } from '../components/controles/TableauConformite';
import BoutonImport from '../components/BoutonImport';
import {
  RESULTATS_CONTROLE, COULEUR_ECHEANCE, COULEUR_RESULTAT, ETATS_CONTROLE, FAMILLES_CONTROLE, cibleControle, controlesValides, delaiEnMots, estControle, fichierRapport, frequenceControle, jourFr, libelleType,
  remarquesValides, type Controle, type EtatControle, type FamilleControle, type PassageControle, type RemarqueControle, type RemarqueListe, type ResultatControle,
} from '../controles';

/** Lignes par page, lues au serveur : l'entité peut suivre bien plus de 200 contrôles. */
const PAGE = 50;
const ONGLETS = ['echeancier', 'batiments', 'remarques'] as const;
interface Lieu { id: number; code: string; nom_fr: string; nom_nl: string }
const entier = (v: string | null) => (v && /^[1-9]\d*$/.test(v) ? Number(v) : undefined);

export function useDroitsEcheancier() {
  const { roles, entite } = useAuth();
  const catalogue = useRoles();
  const peut = (p: string) => !!entite && hasPermission(catalogue, roles, p);
  const gere = peut('controles:gerer');
  return { gere, lit: gere || peut('controles:regler') || peut('demandes:traiter') };
}

const Resultat = ({ r }: { r: ResultatControle }) => { const { t } = useI18n(); return <Tag color={COULEUR_RESULTAT[r]} style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}>{t(`ctr.resultat.${r}`)}</Tag>; };
function Echeance({ c }: { c: Controle }) {
  const { t } = useI18n();
  return (
    <Space direction="vertical" size={2}>
      <Typography.Text strong>{jourFr(c.prochaine_echeance)}</Typography.Text>
      <Typography.Text type="secondary" style={{ fontSize: 13 }}>{delaiEnMots(t, c.jours_restants)}</Typography.Text>
      <Tag color={COULEUR_ECHEANCE[c.etat]} style={{ marginInlineEnd: 0 }}>{t(`ctr.etat.${c.etat}`)}</Tag>
    </Space>
  );
}

export default function ControlesPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { lit, gere } = useDroitsEcheancier();
  const mobile = Grid.useBreakpoint().md === false;
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [lieuId, setLieuId] = useState<number | undefined>(entier(params.get('lieu')));
  const [famille, setFamille] = useState<FamilleControle | undefined>();
  const [etat, setEtat] = useState<EtatControle | undefined>(ETATS_CONTROLE.find((e) => e === params.get('etat')));
  const [resultat, setResultat] = useState<string | undefined>();
  const [avecRemarques, setAvecRemarques] = useState(false);
  const [retires, setRetires] = useState(false);
  const [batiments, setBatiments] = useState<Lieu[]>([]);
  const [lignes, setLignes] = useState<Controle[] | null>(null);
  const [remarques, setRemarques] = useState<RemarqueListe[] | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pageRemarques, setPageRemarques] = useState(1);
  const [totalRemarques, setTotalRemarques] = useState(0);
  const [suivre, setSuivre] = useState(false);
  const [version, setVersion] = useState(0);
  const { enImpression, imprimer } = useImpression();
  const onglet = ONGLETS.find((o) => o === params.get('onglet')) || 'echeancier';
  const ouvert = entier(params.get('controle')) ?? null;
  const setParam = (cle: string, v: string | null) => {
    const p = new URLSearchParams(params);
    if (v) p.set(cle, v); else p.delete(cle);
    setParams(p, { replace: true });
  };
  const ouvrir = (id: number | null) => setParam('controle', id ? String(id) : null);

  const filtres = useMemo(() => ({ q: q.trim() || undefined, lieu_id: lieuId, famille, etat, resultat, remarques: avecRemarques ? 1 : undefined, is_active: retires ? 0 : undefined }), [q, lieuId, famille, etat, resultat, avecRemarques, retires]);
  // Un filtre changé ramène à la première page, dans le même rendu : aucune requête ne part avec l'ancienne page.
  const [filtresVus, setFiltresVus] = useState(filtres);
  if (filtresVus !== filtres) { setFiltresVus(filtres); setPage(1); setPageRemarques(1); }
  const demande = useRef(0);
  const charger = useCallback(() => {
    if (!lit) return;
    const n = ++demande.current;
    const actuel = () => n === demande.current;
    api.page<Controle>(`/controles${qs({ ...filtres, limit: PAGE, offset: (page - 1) * PAGE })}`).then((r) => { if (actuel()) { setLignes(controlesValides(r.data)); setTotal(Number(r.pagination?.total) || 0); } })
      .catch(() => { if (actuel()) { setLignes([]); setTotal(0); } });
    api.page<RemarqueListe>(`/controles/remarques${qs({ lieu_id: filtres.lieu_id, limit: PAGE, offset: (pageRemarques - 1) * PAGE })}`)
      .then((r) => { if (actuel()) { setRemarques(remarquesValides(r.data)); setTotalRemarques(Number(r.pagination?.total) || 0); } }).catch(() => { if (actuel()) { setRemarques([]); setTotalRemarques(0); } });
  }, [lit, filtres, page, pageRemarques]);
  // Dernière ligne d'une page levée ou retirée : la page précédente s'affiche.
  useEffect(() => { if (lignes && !lignes.length && page > 1) setPage(page - 1); }, [lignes]);
  useEffect(() => { if (remarques && !remarques.length && pageRemarques > 1) setPageRemarques(pageRemarques - 1); }, [remarques]);
  useEffect(() => { const m = window.setTimeout(charger, filtres.q ? 300 : 0); return () => window.clearTimeout(m); }, [charger, filtres.q, user?.entite_active_id]);
  useEffect(() => {
    if (!lit) return;
    api.page<Lieu>(`/lieux${qs({ nature: 'batiment', limit: 200 })}`).then((r) => setBatiments(Array.isArray(r.data) ? r.data : [])).catch(() => setBatiments([]));
  }, [lit, user?.entite_active_id]);
  /** Un nombre du tableau par bâtiment ouvre l'échéancier avec ses filtres, et eux seuls. */
  const depuisTableau = (c: CibleListe) => {
    setQ(''); setRetires(false); setLieuId(c.lieu); setFamille(c.famille); setEtat(c.etat as EtatControle | undefined); setResultat(c.resultat); setAvecRemarques(!!c.remarques);
    setParam('onglet', null);
  };
  const change = () => { charger(); setVersion((v) => v + 1); };

  if (!lit) return null;
  const lien = (texte: string, id: number) => (
    <Button type="link" onClick={() => ouvrir(id)} style={{ padding: 0, height: 'auto', whiteSpace: 'normal', textAlign: 'start', fontWeight: 600 }}>{texte}</Button>
  );
  const colControle = {
    title: t('tcr.col.controle'), key: 'controle', width: 270, onHeaderCell: () => ({ style: { minWidth: 200 } }), render: (_: unknown, c: Controle) => (
      <Space direction="vertical" size={0}>
        {lien(libelleType(c, lang), c.id)}
        <Typography.Text type="secondary" style={{ fontSize: 13 }}>{c.reference} · {frequenceControle(t, c)}</Typography.Text>
      </Space>
    ),
  };
  const colEcheance = { title: t('prev.col.echeance'), key: 'echeance', width: 150, render: (_: unknown, c: Controle) => <Echeance c={c} /> };
  const colonnes: ColumnsType<Controle> = [
    ...(mobile ? [colControle, colEcheance] : [colEcheance, colControle]),
    { title: t('prev.col.cible'), key: 'cible', width: 240, render: (_, c) => (
      <Space direction="vertical" size={0}>
        <span>{cibleControle(c, lang)}</span>
        {c.batiment_id && c.batiment_id !== c.lieu_id && <Typography.Text type="secondary" style={{ fontSize: 13 }}>{c.batiment_code} · {lang === 'nl' ? c.batiment_nom_nl : c.batiment_nom_fr}</Typography.Text>}
        {!c.cible_active && <Tag>{t('ctr.cible_inactive')}</Tag>}
      </Space>
    ) },
    { title: t('ctr.dernier'), key: 'dernier', width: 170, render: (_, c) => (c.dernier_passage
      ? <Space direction="vertical" size={2}><span>{jourFr(c.dernier_passage.date_controle)}</span><Resultat r={c.dernier_passage.resultat} /></Space>
      : <Typography.Text type="secondary">{t('ctr.dernier.aucun')}</Typography.Text>) },
    { title: t('ctr.ouvertes'), key: 'ouvertes', width: 110, render: (_, c) => c.remarques_ouvertes || '' },
  ];
  const colonnesRemarques: ColumnsType<RemarqueListe> = [
    { title: t('ctr.remarque'), key: 'texte', width: 320, onHeaderCell: () => ({ style: { minWidth: 220 } }), render: (_, r) => <span style={{ whiteSpace: 'pre-wrap' }}>{r.texte}</span> },
    { title: t('ctr.remarque.delai'), key: 'delai', width: 130, render: (_, r) => (r.delai_le
      ? <Space direction="vertical" size={2}><span>{jourFr(r.delai_le)}</span>{r.en_retard === 1 && <Tag color="red">{t('ctr.en_retard')}</Tag>}</Space> : t('ctr.sans_delai')) },
    { title: t('tcr.col.controle'), key: 'controle', width: 260, render: (_, r) => (
      <Space direction="vertical" size={0}>{lien(`${r.reference} · ${libelleType(r, lang)}`, r.controle_id)}<Typography.Text type="secondary" style={{ fontSize: 13 }}>{jourFr(r.date_controle)}</Typography.Text></Space>
    ) },
    { title: t('prev.col.cible'), key: 'cible', width: 220, render: (_, r) => cibleControle(r, lang) },
    { title: t('ctr.fiche.col'), key: 'fiche', width: 160, render: (_, r) => <LienFiche r={r} /> },
  ];

  const choixBatiment = (
    <Select allowClear showSearch optionFilterProp="label" aria-label={t('prev.filtre.batiment')} placeholder={t('prev.filtre.batiment')} value={lieuId} onChange={setLieuId} style={{ minWidth: 210 }}
      options={batiments.map((b) => ({ value: b.id, label: `${b.code} · ${lang === 'nl' ? b.nom_nl : b.nom_fr}` }))} />
  );

  return (
    <div>
      <Typography.Title level={1} style={{ fontSize: 22, marginBottom: 8 }}>{t('nav.controles')}</Typography.Title>
      <Typography.Paragraph type="secondary">{t('ctr.intro')}</Typography.Paragraph>
      <EnteteImpression titre={onglet === 'batiments' ? `${t('nav.controles')} · ${t('ctr.onglet.batiments')}` : t('nav.controles')}
        affichees={onglet === 'echeancier' ? lignes?.length : onglet === 'remarques' ? remarques?.length : undefined} total={onglet === 'echeancier' ? total : onglet === 'remarques' ? totalRemarques : undefined} />
      <Tabs activeKey={onglet} onChange={(k) => setParam('onglet', k === 'echeancier' ? null : k)} items={[
        { key: 'echeancier', label: t('ctr.onglet.echeancier') },
        { key: 'batiments', label: t('ctr.onglet.batiments') },
        { key: 'remarques', label: t('ctr.onglet.remarques').replace('{n}', String(totalRemarques)) },
      ].map((x) => ({ ...x, children: x.key !== onglet ? null : onglet === 'batiments' ? (
        <TableauConformite lieuId={lieuId} choixBatiment={choixBatiment} enImpression={enImpression} onImprimer={imprimer} onOuvrir={depuisTableau} version={lignes} />
      ) : (
        <>
          <Space wrap style={{ marginBottom: 16 }}>
            {onglet === 'echeancier' && <Input.Search allowClear aria-label={t('tcr.chercher')} placeholder={t('tcr.chercher')} value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 230 }} />}
            {choixBatiment}
            {onglet === 'echeancier' && (
              <>
                <Select allowClear aria-label={t('tcr.famille')} placeholder={t('tcr.famille')} value={famille} onChange={setFamille} style={{ minWidth: 190 }} options={FAMILLES_CONTROLE.map((f) => ({ value: f, label: t(`tcr.famille.${f}`) }))} />
                <Select allowClear aria-label={t('prev.champ.etat')} placeholder={t('prev.champ.etat')} value={etat} onChange={setEtat} style={{ minWidth: 150 }} options={ETATS_CONTROLE.map((e) => ({ value: e, label: t(`ctr.etat.${e}`) }))} />
                <Select allowClear aria-label={t('ctr.dernier.resultat')} placeholder={t('ctr.dernier.resultat')} value={resultat} onChange={setResultat} style={{ minWidth: 190 }}
                  options={[...RESULTATS_CONTROLE, 'aucun'].map((r) => ({ value: r, label: t(r === 'aucun' ? 'ctr.dernier.aucun' : `ctr.resultat.${r}`) }))} />
                <Checkbox checked={avecRemarques} onChange={(e) => setAvecRemarques(e.target.checked)}>{t('ctr.avec_remarques')}</Checkbox>
                <Checkbox checked={retires} onChange={(e) => setRetires(e.target.checked)}>{t('ctr.retires')}</Checkbox>
              </>
            )}
            <OutilsListe chemin={onglet === 'echeancier' ? '/controles/export' : undefined} filtres={filtres} onImprimer={imprimer} />
            {gere && onglet === 'echeancier' && <BoutonImport liste="controles" />}
            {gere && onglet === 'echeancier' && <Button type="primary" icon={<PlusOutlined />} onClick={() => setSuivre(true)}>{t('ctr.suivre')}</Button>}
          </Space>
          {onglet === 'echeancier' ? (
            <Table<Controle> rowKey="id" size="small" columns={colonnes} dataSource={lignes || []} loading={lignes === null} scroll={{ x: 940 }}
              pagination={enImpression ? false : { current: page, pageSize: PAGE, total, onChange: setPage, showSizeChanger: false, hideOnSinglePage: true, showTotal: (x) => t('ctr.total').replace('{n}', String(x)) }} locale={{ emptyText: t('ctr.aucun') }} />
          ) : (
            <Table<RemarqueListe> rowKey="id" size="small" columns={colonnesRemarques} dataSource={remarques || []} loading={remarques === null} scroll={{ x: 1000 }}
              pagination={enImpression ? false : { current: pageRemarques, pageSize: PAGE, total: totalRemarques, onChange: setPageRemarques, showSizeChanger: false, hideOnSinglePage: true }} locale={{ emptyText: t('ctr.remarques.aucune') }} />
          )}
        </>
      ) }))} />
      {ouvert !== null && <FicheControle key={ouvert} id={ouvert} version={version} gere={gere} onClose={() => ouvrir(null)} onChange={charger} />}
      {suivre && <SuivreControle onClose={() => setSuivre(false)} onDone={(c) => { change(); ouvrir(c.id); }} />}
    </div>
  );
}

function LienFiche({ r }: { r: Pick<RemarqueControle, 'demande_id' | 'demande_numero' | 'demande_etat'> }) {
  const { t } = useI18n();
  if (!r.demande_id || !r.demande_numero) return null;
  return <Space wrap size={6}><Link to={`/demandes-entite?demande=${r.demande_id}`}>{r.demande_numero}</Link>{r.demande_etat && <Tag style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}>{t(`demande.etat_service.${r.demande_etat}`)}</Tag>}</Space>;
}

type Ouverte = { f: 'passage' } | { f: 'modifier' } | { f: 'rapport'; passage: PassageControle } | { f: 'fiche'; remarque: RemarqueControle } | { f: 'texte'; choix: ActionTexte } | null;

export function FicheControle({ id, version, gere, onClose, onChange }: { id: number; version: number; gere: boolean; onClose: () => void; onChange: () => void }) {
  const { t, lang } = useI18n();
  const mobile = Grid.useBreakpoint().md === false;
  const [c, setC] = useState<Controle | null>(null);
  const [fen, setFen] = useState<Ouverte>(null);
  const lire = useCallback(() => api.get<Controle>(`/controles/${id}`).then((r) => setC(estControle(r) ? r : null))
    .catch((e) => { message.error(e instanceof ApiError ? e.message : t('common.error')); }), [id]);
  useEffect(() => { lire(); }, [lire, version]);
  const recu = (r: Controle) => { setC(r); onChange(); };
  const remettre = async () => {
    try { recu(await api.put<Controle>(`/controles/${id}`, { is_active: 1 })); message.success(t('ctr.remettre.ok')); } catch (e) { message.error(e instanceof ApiError ? e.message : t('common.error')); }
  };
  const passages = Array.isArray(c?.passages) ? c.passages : [];
  const actif = c?.is_active === 1;
  const dernier = passages.find((p) => !p.annule);
  const texte = (choix: ActionTexte) => setFen({ f: 'texte', choix });
  const fermer = () => setFen(null);

  const remarque = (r: RemarqueControle, p: PassageControle) => (
    <li key={r.id} style={{ marginBottom: 8 }}>
      <span style={{ whiteSpace: 'pre-wrap' }}>{r.texte}</span>{' '}
      <Tag color={r.etat === 'levee' ? 'green' : 'orange'}>{r.etat === 'levee' ? t('ctr.levee_le').replace('{date}', jourFr(r.levee_le)) : t('ctr.ouverte')}</Tag>
      {r.delai_le && r.etat === 'ouverte' && <Typography.Text type="secondary">{t('ctr.avant_le').replace('{date}', jourFr(r.delai_le))} </Typography.Text>}
      {r.etat === 'ouverte' && !p.annule && r.delai_le && r.delai_le < dayjs().format('YYYY-MM-DD') && <Tag color="red">{t('ctr.en_retard')}</Tag>}
      {r.explication && <div><Typography.Text type="secondary">{r.explication}</Typography.Text></div>}
      <LienFiche r={r} />
      {gere && actif && !p.annule && (
        <Space wrap size={6} style={{ marginTop: 4 }}>
          {r.etat === 'ouverte'
            ? <Button size="small" icon={<CheckOutlined />} onClick={() => texte({ action: 'lever', remarque: r })} aria-label={`${t('ctr.lever')} · ${r.texte.slice(0, 60)}`}>{t('ctr.lever')}</Button>
            : <Button size="small" icon={<UndoOutlined />} onClick={() => texte({ action: 'rouvrir', remarque: r })} aria-label={`${t('ctr.rouvrir')} · ${r.texte.slice(0, 60)}`}>{t('ctr.rouvrir')}</Button>}
          {r.etat === 'ouverte' && !r.demande_id && <Button size="small" icon={<FileAddOutlined />} onClick={() => setFen({ f: 'fiche', remarque: r })} aria-label={`${t('ctr.fiche')} · ${r.texte.slice(0, 60)}`}>{t('ctr.fiche')}</Button>}
        </Space>
      )}
    </li>
  );

  return (
    <Drawer open onClose={onClose} width={660} title={c ? `${c.reference} · ${libelleType(c, lang)}` : t('nav.controles')} destroyOnHidden>
      {!c ? null : (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Space wrap>
            {gere && actif && <Button type="primary" icon={<FileDoneOutlined />} onClick={() => setFen({ f: 'passage' })}>{t('ctr.passage')}</Button>}
            {gere && actif && <Button icon={<EditOutlined />} onClick={() => setFen({ f: 'modifier' })}>{t('common.edit')}</Button>}
            {gere && actif && <Button danger icon={<StopOutlined />} onClick={() => texte({ action: 'retirer' })}>{t('ctr.retirer')}</Button>}
            {gere && !actif && <Button icon={<UndoOutlined />} onClick={remettre}>{t('prev.remettre')}</Button>}
          </Space>
          {!actif && c.motif_desactivation && <Typography.Paragraph type="secondary">{t('ctr.retire').replace('{motif}', c.motif_desactivation)}</Typography.Paragraph>}
          {!c.reference_validee && <Alert type="warning" showIcon message={t('ctr.reference_a_valider')} action={<Link to={`/types-controle?type=${c.type_id}`}>{t('ctr.voir_type')}</Link>} />}
          <Descriptions size="small" column={1} bordered layout={mobile ? 'vertical' : 'horizontal'} items={[
            { key: 'cible', label: t('prev.col.cible'), children: cibleControle(c, lang) },
            { key: 'echeance', label: t('prev.col.echeance'), children: <Echeance c={c} /> },
            { key: 'frequence', label: t('prev.col.frequence'), children: frequenceControle(t, c) },
            { key: 'organisme', label: t('ctr.organisme.habituel'), children: c.prestataire_nom || t('ctr.organisme.aucun') },
          ]} />
          <Typography.Title level={2} style={{ fontSize: 16, margin: 0 }}>{t('ctr.historique')}</Typography.Title>
          {!passages.length && <Typography.Paragraph type="secondary">{t('ctr.historique.aucun')}</Typography.Paragraph>}
          {passages.map((p) => (
            <section key={p.id} aria-label={t('ctr.passage.du').replace('{date}', jourFr(p.date_controle))} style={{ borderTop: '1px solid var(--ant-color-border-secondary, #ddd)', paddingTop: 12 }}>
              <Typography.Title level={3} style={{ fontSize: 15 }}>{jourFr(p.date_controle)} <Resultat r={p.resultat} /> {p.annule === 1 && <Tag>{t('ctr.annule')}</Tag>}</Typography.Title>
              {p.organisme && <div>{t('ctr.fait_par').replace('{nom}', p.organisme)}</div>}
              <Typography.Text type="secondary">{t('ctr.suivante.le').replace('{date}', jourFr(p.prochaine_echeance))}{p.raison_echeance ? ` · ${p.raison_echeance}` : ''}</Typography.Text>
              {p.commentaire && <Typography.Paragraph style={{ whiteSpace: 'pre-wrap', margin: '4px 0' }}>{p.commentaire}</Typography.Paragraph>}
              {p.annule === 1 && p.motif_annulation && <div>{t('ctr.annule.motif').replace('{motif}', p.motif_annulation)}</div>}
              {p.remarques.length > 0 && <ul style={{ margin: '8px 0', paddingInlineStart: 20 }}>{p.remarques.map((r) => remarque(r, p))}</ul>}
              <Space wrap style={{ marginTop: 6 }}>
                {p.rapports.map((r) => (
                  <a key={r.id} href={fichierRapport(r.id)} aria-label={`${t('ctr.rapport.version').replace('{n}', String(r.numero))} · ${jourFr(p.date_controle)}`}>
                    <DownloadOutlined aria-hidden /> {t('ctr.rapport.version').replace('{n}', String(r.numero))} ({taille(r.octets, lang)})
                  </a>
                ))}
                {!p.rapports.length && <Typography.Text type="secondary">{t('ctr.rapport.aucun')}</Typography.Text>}
                {gere && actif && !p.annule && <Button size="small" icon={<UploadOutlined />} onClick={() => setFen({ f: 'rapport', passage: p })} aria-label={`${t('ctr.rapport.deposer')} · ${jourFr(p.date_controle)}`}>{t('ctr.rapport.deposer')}</Button>}
                {gere && actif && dernier?.id === p.id && <Button size="small" icon={<RollbackOutlined />} onClick={() => texte({ action: 'annuler', passage: p })}>{t('ctr.annuler')}</Button>}
              </Space>
            </section>
          ))}
        </Space>
      )}
      {c && fen?.f === 'passage' && <EnregistrerPassage controle={c} onClose={fermer} onDone={recu} />}
      {c && fen?.f === 'modifier' && <ModifierControle controle={c} onClose={fermer} onDone={recu} />}
      {fen?.f === 'rapport' && <DeposerRapport passage={fen.passage} onClose={fermer} onDone={recu} />}
      {fen?.f === 'fiche' && <FicheRemarque remarque={fen.remarque} onClose={fermer} onDone={() => { lire(); onChange(); }} />}
      {fen?.f === 'texte' && <TexteAction controleId={id} choix={fen.choix} onClose={fermer} onDone={recu} />}
    </Drawer>
  );
}
