/**
 * Onglet « Par bâtiment » des contrôles réglementaires (0.37.0, étape 30, point 3 ; CTL-04) : tableau de conformité.
 *   - Une ligne par bâtiment, y compris ceux sans aucun contrôle suivi, dits en mots ; un nombre ouvre la liste filtrée.
 *   - Totaux, « À traiter seulement », famille ; export Excel en trois feuilles (bâtiments, contrôles, remarques) pour le
 *     conseiller en prévention ; impression.
 * Le tableau montre ce qui est encodé : une phrase le dit à l'écran et sur le papier, avec la date.
 */
import { useEffect, useState } from 'react';
import { Alert, Button, Checkbox, Select, Space, Statistic, Table, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import api, { qs } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import OutilsListe from '../OutilsListe';
import { FAMILLES_CONTROLE, jourFr, tableauValide, type CompteConformite, type FamilleControle, type LigneConformite, type TableauConformite as Tableau } from '../../controles';

export interface CibleListe { lieu: number; famille?: FamilleControle; etat?: string; resultat?: string; remarques?: boolean }
/** Filtre de la liste ouverte par un nombre du tableau. */
const CIBLES: Partial<Record<CompteConformite, Omit<CibleListe, 'lieu'>>> = { total: {}, a_jour: { etat: 'a_jour' }, proches: { etat: 'proche' }, echus: { etat: 'echu' },
  non_conformes: { resultat: 'non_conforme' }, sans_resultat: { resultat: 'aucun' }, remarques_ouvertes: { remarques: true } };
const COULEURS: Partial<Record<CompteConformite, string>> = { proches: 'orange', echus: 'red', non_conformes: 'red', remarques_ouvertes: 'orange' };

export default function TableauConformite({ lieuId, choixBatiment, enImpression, onImprimer, onOuvrir, version }: {
  lieuId?: number; choixBatiment: React.ReactNode; enImpression: boolean; onImprimer: () => void; onOuvrir: (c: CibleListe) => void; version: unknown;
}) {
  const { t, lang } = useI18n();
  const [famille, setFamille] = useState<FamilleControle | undefined>();
  const [aTraiter, setATraiter] = useState(false);
  const [tableau, setTableau] = useState<Tableau | null | undefined>(undefined);
  const filtres = { lieu_id: lieuId, famille, a_traiter: aTraiter ? 1 : undefined };
  useEffect(() => {
    let vivant = true;
    api.get<Tableau>(`/controles/conformite${qs(filtres)}`).then((r) => { if (vivant) setTableau(tableauValide(r)); }).catch(() => { if (vivant) setTableau(null); });
    return () => { vivant = false; };
  }, [lieuId, famille, aTraiter, version]);

  const nom = (l: LigneConformite) => (l.batiment_id ? `${l.batiment_code} · ${lang === 'nl' ? l.batiment_nom_nl : l.batiment_nom_fr}` : t('cfm.hors_batiment'));
  const nombre = (cle: CompteConformite, l: LigneConformite) => {
    const n = l[cle];
    if (!n) return <Typography.Text type="secondary">0</Typography.Text>;
    const couleur = COULEURS[cle];
    const valeur = couleur ? <Tag color={couleur} style={{ marginInlineEnd: 0, fontWeight: 600 }}>{n}</Tag> : n;
    const cible = CIBLES[cle];
    const { batiment_id: lieu } = l;
    if (!cible || !lieu) return valeur;
    return <Button type="link" style={{ padding: 0, height: 'auto' }} onClick={() => onOuvrir({ lieu, famille, ...cible })} aria-label={`${n} · ${t(`cfm.${cle}`)} · ${nom(l)}`}>{valeur}</Button>;
  };
  const colonne = (cle: CompteConformite, width = 95) => ({ title: t(`cfm.${cle}`), key: cle, width, sorter: (a: LigneConformite, b: LigneConformite) => a[cle] - b[cle], render: (_: unknown, l: LigneConformite) => nombre(cle, l) });
  const colonnes: ColumnsType<LigneConformite> = [
    { title: t('prev.filtre.batiment'), key: 'batiment', width: 230, onHeaderCell: () => ({ style: { minWidth: 160 } }), render: (_, l) => (
      <Space direction="vertical" size={2}>
        <Typography.Text strong>{nom(l)}</Typography.Text>
        {!l.total && <Tag color="orange" style={{ marginInlineEnd: 0 }}>{t(famille ? 'cfm.aucun_suivi.famille' : 'cfm.aucun_suivi')}</Tag>}
        {!l.is_active && <Tag style={{ marginInlineEnd: 0 }}>{t('cfm.desactive')}</Tag>}
      </Space>
    ) },
    colonne('total', 80), colonne('a_jour', 80), colonne('proches', 90), colonne('echus', 80), colonne('non_conformes', 110), colonne('sans_resultat', 105), colonne('remarques_ouvertes', 110),
    { title: t('prev.col.echeance'), key: 'echeance', width: 115, sorter: (a, b) => (a.prochaine_echeance || '9').localeCompare(b.prochaine_echeance || '9'), render: (_, l) => jourFr(l.prochaine_echeance) },
  ];
  const x = tableau?.totaux;
  return (
    <>
      <Space wrap style={{ marginBottom: 16 }}>
        {choixBatiment}
        <Select allowClear aria-label={t('tcr.famille')} placeholder={t('tcr.famille')} value={famille} onChange={setFamille} style={{ minWidth: 190 }} options={FAMILLES_CONTROLE.map((f) => ({ value: f, label: t(`tcr.famille.${f}`) }))} />
        <Checkbox checked={aTraiter} onChange={(e) => setATraiter(e.target.checked)}>{t('cfm.a_traiter')}</Checkbox>
        <OutilsListe chemin="/controles/conformite/export" filtres={filtres} onImprimer={onImprimer} />
      </Space>
      {tableau && x && (
        <>
          <Alert type="info" showIcon style={{ marginBottom: 16 }} message={`${t('cfm.avertissement').replace('{date}', jourFr(tableau.etabli_le))}${x.references_a_valider ? ` ${t('cfm.references').replace('{n}', String(x.references_a_valider)).replace('{m}', String(x.total))}` : ''}`} />
          <Space wrap size={[32, 12]} style={{ marginBottom: 16 }}>
            {([['batiments', x.batiments], ['sans_controle', x.sans_controle], ['echus', x.echus], ['non_conformes', x.non_conformes], ['remarques_ouvertes', x.remarques_ouvertes], ['remarques_en_retard', x.remarques_en_retard]] as const)
              .map(([k, n]) => <Statistic key={k} title={t(`cfm.${k}`)} value={n} valueStyle={{ fontSize: 22 }} />)}
          </Space>
        </>
      )}
      <Table<LigneConformite> rowKey={(l) => l.batiment_id ?? 'hors'} size="small" columns={colonnes} dataSource={tableau?.lignes || []} loading={tableau === undefined} scroll={{ x: 990 }}
        pagination={enImpression ? false : { pageSize: 50, hideOnSinglePage: true }} locale={{ emptyText: t(tableau === null ? 'common.error' : 'cfm.aucun') }} />
    </>
  );
}
