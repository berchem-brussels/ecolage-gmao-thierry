/**
 * Plans préventifs côté interface (0.36.0, étapes 28 et 29 ; PRE-01 à PRE-06) : types et petites règles d'affichage
 * communes à l'écran « Préventif », au calendrier et à la création guidée. Le serveur contrôle chaque appel.
 */
export type UniteFrequence = 'jour' | 'semaine' | 'mois' | 'annee';
export type EtatPlan = 'actif' | 'suspendu' | 'annule';
export type TypePoint = 'case' | 'mesure' | 'conformite';
export type PrioritePlan = 'P1' | 'P2' | 'P3' | 'P4';

export interface PointControle {
  id?: number; ordre?: number; libelle: string; type: TypePoint; unite?: string | null; valeur_min?: number | null; valeur_max?: number | null;
}

export interface PlanPreventif {
  id: number; entite_id: number; reference: string; lieu_id: number; batiment_id: number | null; equipement_id: number | null;
  titre: string; consignes: string | null; categorie_id: number; priorite: PrioritePlan; duree_estimee_min: number | null;
  corps_metier_id: number | null; prestataire_id: number | null; declencheur: 'calendrier' | 'compteur';
  frequence_nombre: number; frequence_unite: UniteFrequence; base_calcul: 'prevue' | 'realisation';
  prochaine_echeance: string; delai_generation_jours: number; generation_le: string; etat: EtatPlan; motif_annulation: string | null;
  lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string; lieu_nature: string;
  equipement_code: string | null; equipement_nom_fr: string | null; equipement_nom_nl: string | null;
  categorie_code: string; categorie_libelle_fr: string; categorie_libelle_nl: string;
  corps_metier_code: string | null; corps_metier_libelle_fr: string | null; corps_metier_libelle_nl: string | null;
  prestataire_nom: string | null; compteur_id?: number | null; seuil_pas?: number | null; prochain_seuil?: number | null; compteur_reference?: string | null;
  compteur_nom_fr?: string | null; compteur_nom_nl?: string | null; compteur_index?: number | null; created_at: string; updated_at: string; points?: PointControle[];
  derniere_fiche?: { id: number; numero: string; etat: string; echeance: string; realisee_le: string | null } | null;
}

export const UNITES: UniteFrequence[] = ['jour', 'semaine', 'mois', 'annee'];
export const ETATS_PLAN: EtatPlan[] = ['actif', 'suspendu', 'annule'];
export const TYPES_POINT: TypePoint[] = ['case', 'mesure', 'conformite'];
export const COULEUR_ETAT_PLAN: Record<EtatPlan, string | undefined> = { actif: 'green', suspendu: 'gold', annule: undefined };

/** Garde des réponses inattendues du serveur : seules les lignes qui ressemblent à un plan passent. */
export const plansValides = (r: unknown): PlanPreventif[] => (Array.isArray(r) ? r.filter((p): p is PlanPreventif => !!p && typeof p === 'object'
  && typeof (p as PlanPreventif).reference === 'string' && typeof (p as PlanPreventif).prochaine_echeance === 'string') : []);

/** « Tous les ans », « Tous les 6 mois » (clés prev.freq.<unité>.un et .n). */
export function libelleFrequence(t: (k: string) => string, nombre: number, unite: UniteFrequence): string {
  return nombre === 1 ? t(`prev.freq.${unite}.un`) : t(`prev.freq.${unite}.n`).replace('{n}', String(nombre));
}

/** Fréquence d'un plan, et ses heures : « Tous les ans, ou toutes les 500 h (CP-0001) » (0.37.0, CPT-04). */
export const frequencePlan = (t: (k: string) => string, p: Pick<PlanPreventif, 'frequence_nombre' | 'frequence_unite' | 'compteur_id' | 'seuil_pas' | 'compteur_reference'>) => {
  const f = libelleFrequence(t, p.frequence_nombre, p.frequence_unite);
  return p.compteur_id && p.seuil_pas ? `${f}, ${t('prev.compteur.phrase').replace('{n}', String(p.seuil_pas).replace('.', ',')).replace('{compteur}', p.compteur_reference || '')}` : f;
};

/** Qui fait le travail : l'entreprise, sinon le corps de métier. */
export const faitPar = (p: PlanPreventif, lang: string) => p.prestataire_nom || (lang === 'nl' ? p.corps_metier_libelle_nl : p.corps_metier_libelle_fr) || '';

/** Lieu, et équipement s'il y en a un. */
export const ciblePlan = (p: PlanPreventif, lang: string) => {
  const lieu = `${p.lieu_code} · ${lang === 'nl' ? p.lieu_nom_nl : p.lieu_nom_fr}`;
  return p.equipement_code ? `${p.equipement_code} · ${lang === 'nl' ? p.equipement_nom_nl : p.equipement_nom_fr} (${lieu})` : lieu;
};

// ---------------------------------------------------------------------------------------------------------------------
// 0.36.0 (point 5 ; PRE-04) : liste de contrôle d'une tâche (copiée du plan à la génération) et sa règle, la même que celle
// du serveur (services/controles-taches.js, règle 3), pour la copie de l'appareil en attendant le serveur.
export interface ControleTache {
  id: number; ordre: number; libelle: string; type: TypePoint; unite: string | null; valeur_min: number | null; valeur_max: number | null;
  coche: 0 | 1 | null; valeur: number | null; conforme: 0 | 1 | null; commentaire: string | null; repondu_par: number | null; repondu_le: string | null;
  demande_corrective_id: number | null; demande_corrective_numero: string | null; repondu: boolean; hors_bornes: boolean; non_conforme: boolean;
}
export interface BilanControles { points: ControleTache[]; total: number; repondus: number; non_conformes: number; complete: boolean }
export interface ReponseControle { ordre: number; coche?: 0 | 1 | null; valeur?: number | null; conforme?: 0 | 1 | null; commentaire?: string | null }

const CHAMP: Record<TypePoint, 'coche' | 'valeur' | 'conforme'> = { case: 'coche', mesure: 'valeur', conformite: 'conforme' };

/** État d'un point : répondu, hors bornes, non conforme. */
export function etatControle(p: ControleTache): ControleTache {
  const v = p[CHAMP[p.type]];
  const repondu = v !== null && v !== undefined;
  const horsBornes = p.type === 'mesure' && repondu && ((p.valeur_min !== null && (p.valeur as number) < p.valeur_min) || (p.valeur_max !== null && (p.valeur as number) > p.valeur_max));
  const nonConforme = repondu && ((p.type === 'case' && p.coche === 0) || (p.type === 'conformite' && p.conforme === 0) || horsBornes);
  return { ...p, repondu, hors_bornes: horsBornes, non_conforme: nonConforme };
}

/** Applique des réponses à un bilan et recalcule les totaux. */
export function recalculer(b: BilanControles, reponses: ReponseControle[]): BilanControles {
  const points = (Array.isArray(b?.points) ? b.points : []).map((p) => {
    const r = reponses.find((x) => x.ordre === p.ordre);
    if (!r) return etatControle(p);
    const champ = CHAMP[p.type];
    const suite = { ...p } as ControleTache;
    if (r[champ] !== undefined) (suite as unknown as Record<string, unknown>)[champ] = r[champ];
    if (r.commentaire !== undefined) suite.commentaire = typeof r.commentaire === 'string' && r.commentaire.trim() ? r.commentaire.trim() : null;
    return etatControle(suite);
  });
  const repondus = points.filter((p) => p.repondu).length;
  return { points, total: points.length, repondus, non_conformes: points.filter((p) => p.non_conforme).length, complete: repondus === points.length };
}
