/**
 * Consommations (0.37.0, étape 31, point 4 ; CPT-03) : pour chaque énergie, le total de l'année, l'écart avec l'année d'avant
 * sur les seuls mois complets des deux années, le graphique et le tableau des mois. Sert à l'onglet « Consommations » (bâtiment
 * ou entité, avec le tableau par compteur et l'export) et à la fiche d'un compteur.
 */
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, Button, Select, Skeleton, Space, Table, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import api, { qs } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import OutilsListe from '../OutilsListe';
import { TYPES_COMPTEUR, avecUnite, consommationValide, ecart, nomCompteur, nomMois, type Consommation, type MoisConso, type SerieConso, type TypeCompteur } from '../../compteurs';

const Graphique = lazy(() => import('./GraphiqueConsommation'));

function Serie({ s, annee, niveau }: { s: SerieConso; annee: number; niveau: 2 | 3 }) {
  const { t, lang } = useI18n();
  const cellule = (m: MoisConso | undefined) => (m && m.quantite !== null
    ? <>{avecUnite(m.quantite, s.unite, lang, 1)}{!m.complet && <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>{t('cpt.incomplet')}</Typography.Text>}</>
    : <Typography.Text type="secondary">{t('cpt.sans_releve')}</Typography.Text>);
  const colonnes: ColumnsType<MoisConso> = [
    { title: t('cpt.mois'), key: 'mois', render: (_, m) => nomMois(m.mois, lang) },
    { title: String(annee), key: 'courant', align: 'right', render: (_, m) => cellule(m) },
    { title: String(annee - 1), key: 'precedent', align: 'right', render: (_, m) => cellule(s.precedente[m.mois - 1]) },
  ];
  const c = s.comparaison;
  const mois = c.mois.length;
  return (
    <section aria-label={`${t(`cpt.type.${s.type}`)} (${s.unite})`} style={{ marginBottom: 32 }}>
      <Typography.Title level={niveau} style={{ fontSize: 17, marginBottom: 4 }}>{t(`cpt.type.${s.type}`)} · {avecUnite(s.total, s.unite, lang, 1)}</Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>
        {mois && c.ecart_pct !== null
          ? t(mois === 1 ? 'cpt.comparaison.un' : 'cpt.comparaison').replace('{ecart}', ecart(c.ecart_pct, lang)).replace('{annee}', String(annee - 1)).replace('{n}', String(mois)).replace('{mois}', nomMois(c.mois[0], lang))
          : t('cpt.comparaison.aucune').replace('{annee}', String(annee - 1))}
      </Typography.Paragraph>
      <Suspense fallback={<Skeleton active title={false} paragraph={{ rows: 5 }} />}><Graphique serie={s} annee={annee} /></Suspense>
      <Table<MoisConso> rowKey="mois" size="small" style={{ marginTop: 12, maxWidth: 560 }} pagination={false} columns={colonnes} dataSource={s.mois} />
    </section>
  );
}

const ANNEES = 10;

export default function Consommations({ compteurId, lieuId, choixBatiment, version, enImpression, onImprimer, onOuvrir }: {
  compteurId?: number; lieuId?: number; choixBatiment?: ReactNode; version?: unknown; enImpression?: boolean; onImprimer?: () => void; onOuvrir?: (id: number) => void;
}) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const cetteAnnee = dayjs().year();
  const [annee, setAnnee] = useState(cetteAnnee);
  /** 0.37.1 (V2) : en début d'année, aucun mois complet encore : la première ouverture montre l'année précédente plutôt que des zéros. */
  const choisie = useRef(false);
  const choisir = (a: number) => { choisie.current = true; setAnnee(a); };
  const [type, setType] = useState<TypeCompteur | undefined>();
  const [donnees, setDonnees] = useState<Consommation | null | undefined>(undefined);
  const filtres = { annee, type, lieu_id: compteurId ? undefined : lieuId, compteur_id: compteurId };
  useEffect(() => {
    let actuel = true;
    api.get<Consommation>(`/compteurs/consommation${qs(filtres)}`).then((r) => {
      if (!actuel) return;
      const c = consommationValide(r);
      const lus = (m: MoisConso[]) => m.some((x) => x.complet && x.quantite !== null);
      const debutAnnee = !choisie.current && annee === cetteAnnee && !!c?.series.length && !c.series.some((s) => lus(s.mois)) && c.series.some((s) => lus(s.precedente));
      choisie.current = true;
      if (debutAnnee) setAnnee(cetteAnnee - 1); else setDonnees(c);
    }).catch(() => { if (actuel) setDonnees(null); });
    return () => { actuel = false; };
  }, [annee, type, lieuId, compteurId, version, user?.entite_active_id]);

  const lignes = donnees?.compteurs || [];
  type Ligne = Consommation['compteurs'][number];
  const colonnes: ColumnsType<Ligne> = [
    { title: t('cpt.compteur'), key: 'nom', width: 230, render: (_, c) => (
      <Space direction="vertical" size={0}>
        <Button type="link" onClick={() => onOuvrir?.(c.id)} style={{ padding: 0, height: 'auto', whiteSpace: 'normal', textAlign: 'start', fontWeight: 600 }}>{nomCompteur(c, lang)}</Button>
        <Typography.Text type="secondary" style={{ fontSize: 13 }}>{c.reference} · {t(`cpt.type.${c.type}`)}</Typography.Text>
      </Space>
    ) },
    { title: t('prev.filtre.batiment'), key: 'batiment', width: 200, render: (_, c) => (c.batiment_code ? `${c.batiment_code} · ${lang === 'nl' ? c.batiment_nom_nl : c.batiment_nom_fr}` : `${c.lieu_code} · ${lang === 'nl' ? c.lieu_nom_nl : c.lieu_nom_fr}`) },
    { title: String(annee), key: 'total', width: 130, align: 'right', render: (_, c) => avecUnite(c.total, c.unite, lang, 1) || t('cpt.sans_releve') },
    { title: String(annee - 1), key: 'precedent', width: 130, align: 'right', render: (_, c) => avecUnite(c.total_precedent, c.unite, lang, 1) || t('cpt.sans_releve') },
  ];
  return (
    <div>
      <Space wrap style={{ marginBottom: 16 }}>
        <Select aria-label={t('cpt.annee')} value={annee} onChange={choisir} style={{ width: 110 }} options={Array.from({ length: ANNEES }, (_, i) => ({ value: cetteAnnee - i, label: String(cetteAnnee - i) }))} />
        {!compteurId && choixBatiment}
        {!compteurId && <Select allowClear aria-label={t('cpt.type')} placeholder={t('cpt.type')} value={type} onChange={setType} style={{ minWidth: 190 }} options={TYPES_COMPTEUR.map((x) => ({ value: x, label: t(`cpt.type.${x}`) }))} />}
        {onImprimer && <OutilsListe chemin="/compteurs/consommation/export" filtres={filtres} onImprimer={onImprimer} />}
      </Space>
      {donnees === undefined && <Skeleton active title={false} />}
      {donnees === null && <Alert type="error" showIcon message={t('common.error')} />}
      {donnees && !donnees.series.length && <Alert type="info" showIcon message={t('cpt.conso.aucune')} style={{ marginBottom: 16 }} />}
      {donnees?.series.map((s) => <Serie key={`${s.type}-${s.unite}`} s={s} annee={donnees.annee} niveau={compteurId ? 3 : 2} />)}
      {donnees && !compteurId && lignes.length > 0 && (
        <>
          <Typography.Title level={2} style={{ fontSize: 17 }}>{t('cpt.par_compteur')}</Typography.Title>
          <Table<Ligne> rowKey="id" size="small" columns={colonnes} dataSource={lignes} scroll={{ x: 690 }} pagination={enImpression ? false : { pageSize: 50, hideOnSinglePage: true, showSizeChanger: false }} />
        </>
      )}
    </div>
  );
}
