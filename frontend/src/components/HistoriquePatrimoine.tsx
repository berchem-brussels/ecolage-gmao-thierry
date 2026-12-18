/**
 * 0.35.0 (étape 27, point 2 ; PAT-02) : historique d'un équipement (avec ses sous-équipements) ou d'un lieu (avec ce
 * qu'il contient), pour le service technique : demandes et tâches du plus récent au plus ancien, filtre par sorte de
 * ligne et par année, export Excel ou CSV et impression. Un numéro ouvre la fiche de la demande. Aucun nom de personne.
 * Sur téléphone, une liste compacte remplace le tableau.
 */
import { useEffect, useMemo, useState } from 'react';
import { Empty, Grid, List, Segmented, Select, Space, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { useNavigate } from 'react-router-dom';
import api, { qs } from '../api';
import { useI18n } from '../contexts/I18nContext';
import OutilsListe, { useImpression } from './OutilsListe';

export interface LigneHistorique {
  type: 'demande' | 'tache'; date: string; demande_id: number; numero: string; etat: string; priorite?: string | null;
  categorie_libelle_fr?: string | null; categorie_libelle_nl?: string | null; titre?: string | null; extrait?: string;
  lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string; equipement_code: string | null; equipement_nom_fr: string | null; equipement_nom_nl: string | null;
  cloturee_le?: string | null; cause_libelle_fr?: string | null; cause_libelle_nl?: string | null; cout_reel_cents?: number | null; tache_id?: number;
}

const PREMIERE_ANNEE = 2015;

export default function HistoriquePatrimoine({ base }: { base: string }) {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const mobile = Grid.useBreakpoint().md === false;
  const { imprimer } = useImpression();
  const [type, setType] = useState<'tout' | 'demande' | 'tache'>('tout');
  const [annee, setAnnee] = useState<number | undefined>();
  const [lignes, setLignes] = useState<LigneHistorique[]>([]);
  const [total, setTotal] = useState(0);
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState(false);

  const filtres = useMemo(() => ({
    type: type === 'tout' ? undefined : type, du: annee ? `${annee}-01-01` : undefined, au: annee ? `${annee}-12-31` : undefined,
  }), [type, annee]);

  useEffect(() => {
    let vivant = true;
    setChargement(true);
    api.page<LigneHistorique>(`${base}/historique${qs({ ...filtres, limit: 200 })}`)
      .then((r) => { if (vivant) { setLignes(r.data); setTotal(r.pagination.total); setErreur(false); } })
      .catch(() => { if (vivant) setErreur(true); })
      .finally(() => { if (vivant) setChargement(false); });
    return () => { vivant = false; };
  }, [base, filtres]);

  const annees = useMemo(() => {
    const out: number[] = [];
    for (let a = dayjs().year() + 1; a >= PREMIERE_ANNEE; a -= 1) out.push(a);
    return out;
  }, []);
  const quand = (l: LigneHistorique) => (l.date.length > 10 ? dayjs(`${l.date.replace(' ', 'T')}Z`).format('DD/MM/YYYY') : dayjs(l.date).format('DD/MM/YYYY'));
  const etat = (l: LigneHistorique) => (l.type === 'tache' ? t(`tache.etat.${l.etat}`) : t(`demande.etat_service.${l.etat}`));
  const quoi = (l: LigneHistorique) => (l.type === 'tache' ? l.titre || '' : (lang === 'nl' ? l.categorie_libelle_nl : l.categorie_libelle_fr) || '');
  const sur = (l: LigneHistorique) => (l.equipement_code ? `${l.equipement_code} · ${(lang === 'nl' ? l.equipement_nom_nl : l.equipement_nom_fr) || ''}`
    : `${l.lieu_code} · ${lang === 'nl' ? l.lieu_nom_nl : l.lieu_nom_fr}`);
  const detail = (l: LigneHistorique) => [l.extrait, l.cloturee_le ? `${t('historique.cloturee')} ${dayjs(`${l.cloturee_le.replace(' ', 'T')}Z`).format('DD/MM/YYYY')}` : '',
    (lang === 'nl' ? l.cause_libelle_nl : l.cause_libelle_fr) || '', l.cout_reel_cents != null ? `${(l.cout_reel_cents / 100).toFixed(2)} €` : ''].filter(Boolean).join(' · ');
  const sorte = (l: LigneHistorique) => <Tag color={l.type === 'tache' ? 'geekblue' : 'default'} style={{ marginInlineEnd: 0 }}>{t(`historique.type.${l.type}`)}</Tag>;
  const numero = (l: LigneHistorique) => (
    <Typography.Link href={`/demandes-entite?demande=${l.demande_id}`} onClick={(e) => { e.preventDefault(); navigate(`/demandes-entite?demande=${l.demande_id}`); }}>{l.numero}</Typography.Link>
  );
  const colonnes: ColumnsType<LigneHistorique> = [
    { title: t('historique.col.date'), key: 'date', render: (_, l) => quand(l), width: 110 },
    { title: t('historique.col.ligne'), key: 'type', render: (_, l) => sorte(l), width: 90 },
    { title: t('historique.col.demande'), key: 'numero', render: (_, l) => numero(l) },
    { title: t('historique.col.quoi'), key: 'quoi', render: (_, l) => quoi(l) },
    { title: t('historique.col.etat'), key: 'etat', render: (_, l) => etat(l) },
    { title: t('historique.col.sur'), key: 'sur', render: (_, l) => sur(l) },
    { title: t('historique.col.detail'), key: 'detail', render: (_, l) => detail(l) },
  ];

  return (
    <div className="historique-patrimoine">
      <Space wrap style={{ marginBottom: 12 }}>
        <Segmented value={type} onChange={(v) => setType(v as typeof type)} aria-label={t('historique.filtre.type')}
          options={[{ value: 'tout', label: t('historique.tout') }, { value: 'demande', label: t('historique.type.demande') }, { value: 'tache', label: t('historique.type.tache') }]} />
        <Select allowClear aria-label={t('historique.filtre.annee')} placeholder={t('historique.filtre.annee')} value={annee} onChange={setAnnee} style={{ width: 140 }}
          options={annees.map((a) => ({ value: a, label: String(a) }))} />
        <OutilsListe chemin={`${base}/historique/export`} filtres={filtres} onImprimer={imprimer} size="small" />
      </Space>
      {erreur ? <Typography.Text type="danger">{t('common.error')}</Typography.Text> : mobile ? (
        <List loading={chargement} dataSource={lignes} locale={{ emptyText: <Empty description={t('historique.vide')} /> }} renderItem={(l) => (
          <List.Item style={{ display: 'block' }}>
            <Space wrap size={4}>{sorte(l)}<span>{quand(l)}</span>{numero(l)}<Tag style={{ marginInlineEnd: 0 }}>{etat(l)}</Tag></Space>
            <div>{quoi(l)}</div>
            <Typography.Text type="secondary" style={{ fontSize: 13 }}>{[sur(l), detail(l)].filter(Boolean).join(' · ')}</Typography.Text>
          </List.Item>
        )} />
      ) : (
        <Table<LigneHistorique> rowKey={(l) => `${l.type}-${l.tache_id ?? l.demande_id}`} size="small" loading={chargement} columns={colonnes}
          dataSource={lignes} pagination={false} locale={{ emptyText: <Empty description={t('historique.vide')} /> }} />
      )}
      {total > lignes.length && <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>{t('historique.partiel').replace('{n}', String(lignes.length)).replace('{total}', String(total))}</Typography.Paragraph>}
    </div>
  );
}
