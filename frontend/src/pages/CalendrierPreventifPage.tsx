/**
 * Écran « Calendrier préventif » (0.36.0, étapes 28 et 29, point 3 ; PRE-05) : les entretiens préventifs d'une année, un
 * tableau par bâtiment, une ligne par plan et une colonne par mois. Dans chaque case : les fiches déjà créées (numéro
 * lié à la fiche, « réalisée le » ou l'état en mots) et les échéances prévues (jour), « ≈ » quand la date est estimée
 * (plan compté depuis la réalisation). Sous les tableaux : la charge prévue par mois, en heures, avec le nombre
 * d'échéances sans durée. Filtres année (précédente, en cours, suivante), bâtiment, corps de métier ; impression.
 * Lecture : service technique ; le serveur contrôle chaque appel. Les tableaux défilent de côté dans leur cadre.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Select, Space, Spin, Typography } from 'antd';
import type { CSSProperties } from 'react';
import api, { qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { BoutonImprimer, EnteteImpression, useImpression } from '../components/OutilsListe';
import { useDroitsPreventif } from './PreventifPage';
import { ciblePlan, faitPar, frequencePlan, type PlanPreventif } from '../preventif';

interface Entree { jour: string; type: 'fiche' | 'prevue'; estimee: boolean; demande_id?: number; numero?: string; etat?: string; realisee_le?: string | null }
interface LigneCalendrier extends PlanPreventif { batiment_code: string | null; batiment_nom_fr: string | null; batiment_nom_nl: string | null; mois: Entree[][] }
interface Charge { mois: number; minutes: number; sans_duree: number; entrees: number }
interface Calendrier { annee: number; plans: LigneCalendrier[]; charge: Charge[] }
interface Lieu { id: number; code: string; nom_fr: string; nom_nl: string }
interface Valeur { id: number; code: string; libelle_fr: string; libelle_nl: string }

const cellule: CSSProperties = { border: '1px solid var(--ant-color-border-secondary, #f0f0f0)', padding: '4px 6px', verticalAlign: 'top', fontSize: 13, whiteSpace: 'nowrap' };
// 0.37.0 (D2 de la recette de la 0.36.0) : un état long passe à la ligne et les mois gardent la même largeur.
const celluleMois: CSSProperties = { ...cellule, minWidth: 64 };
const etatFiche: CSSProperties = { whiteSpace: 'normal', maxWidth: 130, lineHeight: 1.3 };
const jj = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const heures = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
};
const valide = (c: unknown): c is Calendrier => !!c && typeof c === 'object' && Array.isArray((c as Calendrier).plans) && Array.isArray((c as Calendrier).charge);

export default function CalendrierPreventifPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { lit } = useDroitsPreventif();
  const anneeCourante = new Date().getFullYear();
  const [annee, setAnnee] = useState(anneeCourante);
  const [lieuId, setLieuId] = useState<number | undefined>();
  const [corpsId, setCorpsId] = useState<number | undefined>();
  const [cal, setCal] = useState<Calendrier | null | undefined>(undefined);
  const [batiments, setBatiments] = useState<Lieu[]>([]);
  const [corps, setCorps] = useState<Valeur[]>([]);
  const { imprimer } = useImpression();

  useEffect(() => {
    if (!lit) return;
    setCal(undefined);
    api.get<Calendrier>(`/plans-preventifs/calendrier${qs({ annee, lieu_id: lieuId, corps_metier_id: corpsId })}`)
      .then((c) => setCal(valide(c) ? c : null)).catch(() => setCal(null));
  }, [lit, annee, lieuId, corpsId, user?.entite_active_id]);
  useEffect(() => {
    if (!lit) return;
    api.page<Lieu>(`/lieux${qs({ nature: 'batiment', limit: 200 })}`).then((r) => setBatiments(Array.isArray(r.data) ? r.data : [])).catch(() => setBatiments([]));
    api.page<Valeur>(`/listes-valeurs${qs({ liste: 'corps_metier', limit: 200 })}`).then((r) => setCorps(Array.isArray(r.data) ? r.data : [])).catch(() => setCorps([]));
  }, [lit, user?.entite_active_id]);

  const nomsMois = useMemo(() => Array.from({ length: 12 }, (_, i) => new Intl.DateTimeFormat(lang === 'nl' ? 'nl-BE' : 'fr-BE', { month: 'short' })
    .format(new Date(Date.UTC(2027, i, 15)))), [lang]);
  const groupes = useMemo(() => {
    const g: { cle: string; titre: string; lignes: LigneCalendrier[] }[] = [];
    for (const p of cal?.plans || []) {
      const cle = p.batiment_code || '~';
      const titre = p.batiment_code ? `${p.batiment_code} · ${(lang === 'nl' ? p.batiment_nom_nl : p.batiment_nom_fr) || ''}` : t('cal.sans_batiment');
      const dernier = g[g.length - 1];
      if (dernier && dernier.cle === cle) dernier.lignes.push(p); else g.push({ cle, titre, lignes: [p] });
    }
    return g;
  }, [cal, lang, t]);

  if (!lit) return null;

  const contenu = (e: Entree) => {
    if (e.type === 'fiche') {
      return (
        <div key={`f${e.demande_id}`}>
          <Link to={`/demandes-entite?demande=${e.demande_id}`} style={{ whiteSpace: 'nowrap' }}>{e.numero}</Link>
          <div style={etatFiche}><Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {e.realisee_le ? t('cal.realisee').replace('{date}', jj(e.realisee_le)) : t(`demande.etat_service.${e.etat}`)}
          </Typography.Text></div>
        </div>
      );
    }
    return <div key={`p${e.jour}`}>{e.estimee ? `≈ ${jj(e.jour)}` : jj(e.jour)}</div>;
  };

  return (
    <div>
      <Typography.Title level={1} style={{ fontSize: 22, marginBottom: 8 }}>{t('nav.calendrier_preventif')}</Typography.Title>
      <Typography.Paragraph type="secondary">{t('cal.intro')}</Typography.Paragraph>
      <EnteteImpression titre={`${t('nav.calendrier_preventif')} ${annee}`} />
      <Space wrap style={{ marginBottom: 16 }}>
        <Select aria-label={t('cal.annee')} value={annee} onChange={setAnnee} style={{ width: 110 }}
          options={[anneeCourante - 1, anneeCourante, anneeCourante + 1].map((a) => ({ value: a, label: String(a) }))} />
        <Select allowClear showSearch optionFilterProp="label" aria-label={t('prev.filtre.batiment')} placeholder={t('prev.filtre.batiment')} value={lieuId}
          onChange={setLieuId} options={batiments.map((b) => ({ value: b.id, label: `${b.code} · ${lang === 'nl' ? b.nom_nl : b.nom_fr}` }))} style={{ minWidth: 220 }} />
        <Select allowClear showSearch optionFilterProp="label" aria-label={t('cal.corps')} placeholder={t('cal.corps')} value={corpsId}
          onChange={setCorpsId} options={corps.map((c) => ({ value: c.id, label: lang === 'nl' ? c.libelle_nl : c.libelle_fr }))} style={{ minWidth: 200 }} />
        <BoutonImprimer onImprimer={imprimer} />
      </Space>
      <Typography.Paragraph type="secondary" style={{ fontSize: 13 }}>{t('cal.legende')}</Typography.Paragraph>
      {cal === undefined ? <Spin /> : !groupes.length ? <Typography.Paragraph>{t('cal.aucun')}</Typography.Paragraph> : (
        <>
          {groupes.map((g) => (
            <section key={g.cle} style={{ marginBottom: 20 }}>
              <Typography.Title level={2} style={{ fontSize: 17 }}>{g.titre}</Typography.Title>
              <div className="tableau-defile">
                <table aria-label={g.titre} style={{ borderCollapse: 'collapse', minWidth: '100%' }}>
                  <thead>
                    <tr>
                      <th scope="col" style={{ ...cellule, textAlign: 'left', minWidth: 220 }}>{t('cal.plan')}</th>
                      {nomsMois.map((m) => <th key={m} scope="col" style={celluleMois}>{m}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {g.lignes.map((p) => (
                      <tr key={p.id}>
                        <th scope="row" style={{ ...cellule, textAlign: 'left', fontWeight: 'normal', whiteSpace: 'normal' }}>
                          <div>{p.titre}</div>
                          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                            {[p.reference, ciblePlan(p, lang), frequencePlan(t, p), faitPar(p, lang),
                              p.etat !== 'actif' ? t(`prev.etat.${p.etat}`) : ''].filter(Boolean).join(' · ')}
                          </Typography.Text>
                        </th>
                        {(Array.isArray(p.mois) ? p.mois : []).map((m, i) => <td key={i} style={cellule}>{(Array.isArray(m) ? m : []).map(contenu)}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
          <Typography.Title level={2} style={{ fontSize: 17 }}>{t('cal.charge')}</Typography.Title>
          <div className="tableau-defile">
            <table aria-label={t('cal.charge')} style={{ borderCollapse: 'collapse', minWidth: '100%', fontVariantNumeric: 'tabular-nums' }}>
              <thead>
                <tr>
                  <th scope="col" style={{ ...cellule, textAlign: 'left' }}>{t('cal.charge.ligne')}</th>
                  {nomsMois.map((m) => <th key={m} scope="col" style={celluleMois}>{m}</th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row" style={{ ...cellule, textAlign: 'left', fontWeight: 'normal' }}>{t('cal.charge.heures')}</th>
                  {cal!.charge.map((c) => (
                    <td key={c.mois} style={cellule}>
                      {c.entrees ? [heures(c.minutes), c.sans_duree ? t('cal.sans_duree').replace('{n}', String(c.sans_duree)) : ''].filter(Boolean).join(' · ') : ''}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
