/**
 * Compteurs et relevés côté interface (0.37.0, étape 31, point 4 ; CPT-01 à CPT-04) : types et règles d'affichage. Le serveur
 * contrôle chaque appel et calcule toutes les consommations ; l'écran ne fait que les montrer.
 */
export const TYPES_COMPTEUR = ['electricite', 'gaz', 'mazout', 'eau', 'heures'] as const;
export type TypeCompteur = typeof TYPES_COMPTEUR[number];
export const UNITES_COMPTEUR: Record<TypeCompteur, string[]> = { electricite: ['kWh', 'MWh'], gaz: ['m³', 'kWh'], mazout: ['L'], eau: ['m³', 'L'], heures: ['h'] };

export interface PlanCompteur { id: number; reference: string; titre: string; etat: string; seuil_pas: number; prochain_seuil: number; prochaine_echeance: string }
export interface Compteur {
  id: number; reference: string; type: TypeCompteur; unite: string; nom_fr: string; nom_nl: string; lieu_id: number; lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string;
  equipement_id: number | null; equipement_code: string | null; equipement_nom_fr: string | null; equipement_nom_nl: string | null; batiment_id: number | null; batiment_code: string | null;
  batiment_nom_fr: string | null; batiment_nom_nl: string | null; ean: string | null; numero_serie: string | null; emplacement: string | null; principal: 0 | 1; is_active: 0 | 1;
  motif_desactivation: string | null; dernier_releve: { id: number; date_releve: string; valeur: number } | null; plans?: PlanCompteur[]; releve_id?: number;
  fiches?: { id: number; numero: string; plan: string; echeance: string }[];
}
export interface Releve {
  id: number; date_releve: string; valeur: number; valeur_fin: number | null; remplacement: 0 | 1; confirme: 0 | 1; commentaire: string | null; annule: 0 | 1; motif_annulation: string | null;
  releve_par: string | null; consommation: number | null; jours: number | null;
}
export interface MoisConso { mois: number; quantite: number | null; complet: boolean }
export interface SerieConso {
  type: TypeCompteur; unite: string; compteurs: number; mois: MoisConso[]; precedente: MoisConso[]; total: number;
  comparaison: { mois: number[]; quantite: number; precedente: number; ecart_pct: number | null };
}
export interface Consommation { annee: number; series: SerieConso[]; compteurs: (Compteur & { total: number | null; total_precedent: number | null; mois: MoisConso[] })[] }

/** Garde des réponses inattendues du serveur. */
export const estCompteur = (x: unknown): x is Compteur => !!x && typeof x === 'object' && typeof (x as Compteur).reference === 'string' && typeof (x as Compteur).unite === 'string';
export const compteursValides = (r: unknown): Compteur[] => (Array.isArray(r) ? r.filter(estCompteur) : []);
export const relevesValides = (r: unknown): Releve[] => (Array.isArray(r) ? r.filter((x): x is Releve => !!x && typeof (x as Releve).date_releve === 'string') : []);
export function consommationValide(r: unknown): Consommation | null {
  const c = r as Consommation | null;
  return c && Array.isArray(c.series) && Array.isArray(c.compteurs) ? { ...c, series: c.series.filter((s) => Array.isArray(s?.mois) && Array.isArray(s?.precedente) && !!s.comparaison) } : null;
}

export const nomCompteur = (c: Pick<Compteur, 'nom_fr' | 'nom_nl'>, lang: string) => (lang === 'nl' ? c.nom_nl : c.nom_fr);
/** Heures : « h » en français, « u » en néerlandais. */
export const uniteAffichee = (u: string, lang: string) => (u === 'h' && lang === 'nl' ? 'u' : u);
export const nombre = (n: number | null | undefined, lang: string, decimales = 3) => (typeof n === 'number' && Number.isFinite(n)
  ? new Intl.NumberFormat(lang === 'nl' ? 'nl-BE' : 'fr-BE', { maximumFractionDigits: decimales }).format(n) : '');
export const avecUnite = (n: number | null | undefined, unite: string, lang: string, decimales = 3) => (typeof n === 'number' ? `${nombre(n, lang, decimales)} ${uniteAffichee(unite, lang)}` : '');
export const nomMois = (m: number, lang: string, style: 'short' | 'long' = 'long') => new Intl.DateTimeFormat(lang === 'nl' ? 'nl-BE' : 'fr-BE', { month: style, timeZone: 'UTC' }).format(new Date(Date.UTC(2024, m - 1, 1)));
/** « +12,5 % », « −3 % ». */
export const ecart = (pct: number, lang: string) => `${pct > 0 ? '+' : pct < 0 ? '−' : ''}${nombre(Math.abs(pct), lang, 1)} %`;
