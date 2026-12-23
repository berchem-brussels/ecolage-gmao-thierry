/**
 * Écran « Plan pluriannuel » (cahier des charges PAT-07 ; 0.35.0, étape 27, point 6 ; DV-244), pour le service technique.
 *   - Synthèse budgétaire : un tableau bâtiments × années (l'année en cours et les neuf suivantes), montants estimés TVAC,
 *     totaux par année et total général ; le nombre d'actions « à chiffrer » est dit à côté du bâtiment. Les actions
 *     abandonnées n'y comptent pas.
 *   - Liste des actions avec les mêmes filtres (bâtiment, priorité, état, nature) ; export Excel ou CSV pour le budget
 *     (mêmes filtres) ; impression. « Abandonnée » montre les actions abandonnées et leur motif, avec « Remettre en route ».
 *   - Qui gère les lieux ajoute, modifie et abandonne (formulaires du composant PlanPluriannuel).
 * Adresse : ?lieu=<id> choisit le bâtiment (lien « Voir tout le plan » de la fiche du bâtiment), ?etat=<état> l'état.
 * Sur téléphone, les tableaux défilent de côté.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, Grid, Select, Space, Table, Tag, Tooltip, Typography, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { EditOutlined, PlusOutlined, StopOutlined, UndoOutlined } from '@ant-design/icons';
import api, { ApiError, qs } from '../api';
import { useI18n } from '../contexts/I18nContext';
import { useAuth } from '../contexts/AuthContext';
import OutilsListe, { EnteteImpression, useImpression } from '../components/OutilsListe';
import {
  AbandonModal, ActionModal, COULEUR_PRIORITE, ETATS, EtatTag, PRIORITES, avec, euros, useDroitsPlan, valides,
  type ActionPlan, type EtatAction, type Priorite,
} from '../components/PlanPluriannuel';

interface LigneSynthese { lieu_id: number; code: string; nom_fr: string; nom_nl: string; montants: Record<string, number>; total: number; a_chiffrer: number; nombre: number }
interface Synthese { annees: number[]; batiments: LigneSynthese[]; totaux: Record<string, number>; total: number; a_chiffrer: number; nombre: number }
interface Lieu { id: number; code: string; nom_fr: string; nom_nl: string; is_active: number }
interface Valeur { id: number; libelle_fr: string; libelle_nl: string; is_active: number }

const syntheseValide = (s: unknown): s is Synthese => !!s && typeof s === 'object' && Array.isArray((s as Synthese).annees) && Array.isArray((s as Synthese).batiments)
  && !!(s as Synthese).totaux && typeof (s as Synthese).totaux === 'object';
const nombre = (v: string | null) => (v && /^[1-9][0-9]*$/.test(v) ? Number(v) : undefined);

type Modale = { type: 'ajout' } | { type: 'modif'; action: ActionPlan } | { type: 'abandon'; action: ActionPlan } | null;

export default function PlanPluriannuelPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { lit, gere } = useDroitsPlan();
  const [params] = useSearchParams();
  const [lieuId, setLieuId] = useState<number | undefined>(nombre(params.get('lieu')));
  const [priorite, setPriorite] = useState<Priorite | undefined>();
  const [etat, setEtat] = useState<EtatAction | undefined>(ETATS.includes(params.get('etat') as EtatAction) ? params.get('etat') as EtatAction : undefined);
  const [natureId, setNatureId] = useState<number | undefined>();
  const [actions, setActions] = useState<ActionPlan[] | null>(null);
  const [synthese, setSynthese] = useState<Synthese | null>(null);
  const [batiments, setBatiments] = useState<Lieu[]>([]);
  const [natures, setNatures] = useState<Valeur[]>([]);
  const [modale, setModale] = useState<Modale>(null);
  const { enImpression, imprimer } = useImpression();
  // Grid.useBreakpoint() est vide au premier rendu : seul « md === false » dit téléphone.
  const mobile = Grid.useBreakpoint().md === false;

  const filtres = useMemo(() => ({ lieu_id: lieuId, priorite, etat, nature_id: natureId }), [lieuId, priorite, etat, natureId]);
  const charger = useCallback(() => {
    if (!lit) return;
    api.page<ActionPlan>(`/plan-pluriannuel${qs({ ...filtres, limit: 200 })}`).then((r) => setActions(valides(r.data))).catch(() => setActions([]));
    api.get<Synthese>(`/plan-pluriannuel/synthese${qs({ ...filtres, etat: etat === 'abandonnee' ? undefined : etat })}`)
      .then((s) => setSynthese(syntheseValide(s) ? s : null)).catch(() => setSynthese(null));
  }, [lit, filtres, etat]);
  useEffect(() => { charger(); }, [charger, user?.entite_active_id]);
  useEffect(() => {
    if (!lit) return;
    api.page<Lieu>(`/lieux${qs({ nature: 'batiment', limit: 200 })}`).then((r) => setBatiments(Array.isArray(r.data) ? r.data : [])).catch(() => setBatiments([]));
    api.page<Valeur>(`/listes-valeurs${qs({ liste: 'nature_action_pluriannuelle', limit: 200 })}`).then((r) => setNatures(Array.isArray(r.data) ? r.data : [])).catch(() => setNatures([]));
  }, [lit, user?.entite_active_id]);

  const nom = (x: { nom_fr: string | null; nom_nl: string | null }) => (lang === 'nl' ? x.nom_nl : x.nom_fr) || '';
  const optionsBatiments = batiments.map((b) => ({ value: b.id, label: `${b.code} · ${nom(b)}` }));
  const remettre = async (a: ActionPlan) => {
    try { await api.put(`/plan-pluriannuel/${a.id}`, { etat: 'prevue' }); message.success(t('ppe.remise.ok')); charger(); } catch (e) {
      message.error(e instanceof ApiError ? e.message : t('common.error'));
    }
  };

  const colonnesBase: ColumnsType<ActionPlan> = [
    { title: t('ppe.champ.annee'), dataIndex: 'annee', key: 'annee', width: 72 },
    { title: t('ppe.col.reference'), dataIndex: 'reference', key: 'reference', width: 100 },
    { title: t('ppe.champ.batiment'), key: 'batiment', width: 170, render: (_, a) => `${a.batiment_code} · ${lang === 'nl' ? a.batiment_nom_nl : a.batiment_nom_fr}` },
    {
      // Titre, puis nature, équipement et motif d'abandon en petit : la colonne garde la place du texte.
      title: t('ppe.champ.titre'), key: 'titre', render: (_, a) => (
        <Space direction="vertical" size={0}>
          <Typography.Text>{a.titre}</Typography.Text>
          {(lang === 'nl' ? a.nature_libelle_nl : a.nature_libelle_fr) && <Typography.Text type="secondary" style={{ fontSize: 13 }}>{lang === 'nl' ? a.nature_libelle_nl : a.nature_libelle_fr}</Typography.Text>}
          {a.equipement_code && <Typography.Text type="secondary" style={{ fontSize: 13 }}>{`${a.equipement_code} · ${lang === 'nl' ? a.equipement_nom_nl : a.equipement_nom_fr}`}</Typography.Text>}
          {a.etat === 'abandonnee' && a.motif_abandon && <Typography.Text type="secondary" style={{ fontSize: 13 }}>{a.motif_abandon}</Typography.Text>}
        </Space>
      ),
    },
    { title: t('ppe.champ.priorite'), key: 'priorite', width: 120, render: (_, a) => <Tag color={COULEUR_PRIORITE[a.priorite]}>{t(`ppe.priorite.${a.priorite}`)}</Tag> },
    { title: t('ppe.champ.etat'), key: 'etat', width: 150, render: (_, a) => <EtatTag action={a} /> },
    {
      title: t('ppe.champ.cout'), key: 'cout', align: 'right', width: 130, render: (_, a) => (a.cout_estime === null ? <Tag>{t('ppe.a_chiffrer')}</Tag> : euros(a.cout_estime, lang)),
    },
    ...(gere ? [{
      title: t('common.actions'), key: 'actions', width: 96, render: (_: unknown, a: ActionPlan) => (a.etat === 'abandonnee' ? (
        <Tooltip title={t('ppe.remettre')}>
          <Button size="small" icon={<UndoOutlined />} onClick={() => remettre(a)} aria-label={`${t('ppe.remettre')} · ${a.reference}`} />
        </Tooltip>
      ) : (
        <Space size={4}>
          <Tooltip title={t('common.edit')}>
            <Button size="small" icon={<EditOutlined />} onClick={() => setModale({ type: 'modif', action: a })} aria-label={`${t('common.edit')} · ${a.reference}`} />
          </Tooltip>
          <Tooltip title={t('ppe.abandonner')}>
            <Button size="small" danger icon={<StopOutlined />} onClick={() => setModale({ type: 'abandon', action: a })} aria-label={`${t('ppe.abandonner')} · ${a.reference}`} />
          </Tooltip>
        </Space>
      )),
    }] : []),
  ];
  // Recette de la 0.35.0 : sur téléphone, le titre vient en premier pour être lu sans faire défiler la liste de côté.
  const colonnes = mobile ? [...colonnesBase.filter((c) => c.key === 'titre'), ...colonnesBase.filter((c) => c.key !== 'titre')] : colonnesBase;

  const montant = (n: number | undefined) => (n ? euros(n, lang) : '');
  const cellule = { padding: '6px 10px', borderBottom: '1px solid #f0f0f0', textAlign: 'right' as const, whiteSpace: 'nowrap' as const };

  return (
    <div>
      <Typography.Title level={1} style={{ fontSize: 22, marginBottom: 8 }}>{t('nav.plan_pluriannuel')}</Typography.Title>
      <Typography.Paragraph type="secondary">{t('ppe.intro')}</Typography.Paragraph>
      <EnteteImpression titre={t('nav.plan_pluriannuel')} />
      <Space wrap style={{ marginBottom: 16 }}>
        <Select allowClear showSearch optionFilterProp="label" aria-label={t('ppe.champ.batiment')} placeholder={t('ppe.champ.batiment')} value={lieuId}
          onChange={setLieuId} options={optionsBatiments} style={{ minWidth: 220 }} />
        <Select allowClear aria-label={t('ppe.champ.priorite')} placeholder={t('ppe.champ.priorite')} value={priorite} onChange={setPriorite}
          options={PRIORITES.map((p) => ({ value: p, label: t(`ppe.priorite.${p}`) }))} style={{ minWidth: 160 }} />
        <Select allowClear aria-label={t('ppe.champ.etat')} placeholder={t('ppe.champ.etat')} value={etat} onChange={setEtat}
          options={ETATS.map((e) => ({ value: e, label: t(`ppe.etat.${e}`) }))} style={{ minWidth: 160 }} />
        <Select allowClear aria-label={t('ppe.champ.nature')} placeholder={t('ppe.champ.nature')} value={natureId} onChange={setNatureId}
          options={natures.filter((v) => v.is_active || v.id === natureId).map((v) => ({ value: v.id, label: lang === 'nl' ? v.libelle_nl : v.libelle_fr }))} style={{ minWidth: 200 }} />
        <OutilsListe chemin="/plan-pluriannuel/export" filtres={filtres} onImprimer={imprimer} />
        {gere && <Button type="primary" icon={<PlusOutlined />} onClick={() => setModale({ type: 'ajout' })}>{t('ppe.ajouter')}</Button>}
      </Space>

      {synthese && (
        <section style={{ marginBottom: 24 }}>
          <Typography.Title level={2} style={{ fontSize: 17 }}>{t('ppe.synthese')}</Typography.Title>
          <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>
            {[t('ppe.synthese.aide'), synthese.a_chiffrer ? avec(t('ppe.a_chiffrer.total'), { n: synthese.a_chiffrer }) : ''].filter(Boolean).join(' ')}
          </Typography.Paragraph>
          {/* 0.35.0 (livraison) : dix années défilent dans ce cadre, jamais la page (comme les tableaux d'Ant Design). */}
          <div className="tableau-defile">
            <table aria-label={t('ppe.synthese')} style={{ borderCollapse: 'collapse', minWidth: '100%', fontVariantNumeric: 'tabular-nums' }}>
              <thead>
                <tr>
                  <th scope="col" style={{ ...cellule, textAlign: 'left' }}>{t('ppe.champ.batiment')}</th>
                  {synthese.annees.map((a) => <th key={a} scope="col" style={cellule}>{a}</th>)}
                  <th scope="col" style={cellule}>{t('ppe.total')}</th>
                </tr>
              </thead>
              <tbody>
                {synthese.batiments.map((b) => (
                  <tr key={b.lieu_id}>
                    <th scope="row" style={{ ...cellule, textAlign: 'left', fontWeight: 'normal', whiteSpace: 'normal' }}>
                      {`${b.code} · ${nom(b)}`}{b.a_chiffrer ? ` (${avec(t('ppe.a_chiffrer.n'), { n: b.a_chiffrer })})` : ''}
                    </th>
                    {synthese.annees.map((a) => <td key={a} style={cellule}>{montant(b.montants[a])}</td>)}
                    <td style={{ ...cellule, fontWeight: 600 }}>{montant(b.total)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row" style={{ ...cellule, textAlign: 'left' }}>{t('ppe.total')}</th>
                  {synthese.annees.map((a) => <td key={a} style={{ ...cellule, fontWeight: 600 }}>{montant(synthese.totaux[a])}</td>)}
                  <td style={{ ...cellule, fontWeight: 700 }}>{montant(synthese.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      <Typography.Title level={2} style={{ fontSize: 17 }}>{t('ppe.actions')}</Typography.Title>
      <Table<ActionPlan> rowKey="id" size="small" columns={colonnes} dataSource={actions || []} loading={actions === null && lit}
        scroll={{ x: 1000 }} pagination={enImpression ? false : { pageSize: 50, hideOnSinglePage: true }}
        locale={{ emptyText: t('ppe.aucune') }} />

      {gere && modale?.type === 'ajout' && <ActionModal lieuId={lieuId} batiments={optionsBatiments} onClose={() => setModale(null)} onDone={charger} />}
      {gere && modale?.type === 'modif' && <ActionModal action={modale.action} onClose={() => setModale(null)} onDone={charger} />}
      {gere && modale?.type === 'abandon' && <AbandonModal action={modale.action} onClose={() => setModale(null)} onDone={charger} />}
    </div>
  );
}
