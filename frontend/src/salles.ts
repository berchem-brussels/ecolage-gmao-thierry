/**
 * Salles réservables côté interface (0.27.0, étape 22, point 1 ; SAL-01, SAL-02). Les règles font foi côté serveur
 * (backend/src/services/salles.js) ; ces types et petites fonctions servent l'écran « Salles ».
 */
export interface ValeurSalle { id: number; code: string; libelle_fr: string; libelle_nl: string; is_active: number }
export interface CapaciteSalle { configuration_id: number; capacite: number; code: string; libelle_fr: string; libelle_nl: string; is_active: number;
  // 0.32.0 (étape 26 bis) : consigne de mise en place FR et NL et plan de la disposition.
  consigne_fr: string | null; consigne_nl: string | null; has_plan: number; plan_at: string | null;
  /** 0.33.0 (« démo », point 3) : durée d'installation de la configuration, en minutes ; point 4 : disposition fixe. */
  duree_installation_min?: number | null; fixe?: 0 | 1 }
export interface HoraireSalle { jour: number; debut: string; fin: string }
export interface LieuChemin { id: number; nature?: string; code: string; nom_fr: string; nom_nl: string }
export interface Salle {
  id: number; entite_id: number; lieu_id: number; mode_confirmation: 'validation' | 'immediate'; pmr: number;
  regles_fr: string | null; regles_nl: string | null; tampon_avant_min: number; tampon_apres_min: number;
  duree_min_min: number; duree_max_min: number; prevenance_min_h: number; prevenance_max_j: number; annulation_delai_h: number;
  is_active: number; motif_desactivation: string | null; is_demo: number;
  lieu: LieuChemin | null; chemin: LieuChemin[]; photo: { lieu_id: number; photo_at: string | null; du_lieu: number } | null;
  capacites: CapaciteSalle[]; capacite_max: number; equipements: ValeurSalle[]; installations: ValeurSalle[]; horaires: HoraireSalle[];
  capacite_retenue?: number; places_libres?: number | null;
}
/** Occupation d'une salle : heures pour tous ; numéro, état et objet pour le demandeur et qui gère les salles. */
export interface Occupation { date: string; debut: string; fin: string; reservation_id?: number; numero?: string; etat?: 'en_attente' | 'confirmee'; objet?: string; mienne?: number }
/** 0.29.0 (SAL-11) : fermeture d'un jour (heures, ou toute la journée si debut est vide) ; jour non ouvré de l'administration. */
export interface FermetureJour { id: number; debut: string | null; fin: string | null; motif_libelle_fr: string; motif_libelle_nl: string; toutes: number }
export interface NonOuvre { nature: 'ferie' | 'conge' | 'fermeture'; libelle_fr: string; libelle_nl: string }
export interface JourSemaine { date: string; jour: number; ouverture: { debut: string; fin: string } | null; occupations: Occupation[];
  fermetures?: FermetureJour[]; non_ouvre?: NonOuvre | null }
/** 0.29.0 (SAL-11) : fermeture d'une salle ou de toutes les salles de l'entité. */
export interface Fermeture {
  id: number; entite_id: number; salle_id: number | null; du: string; au: string; heure_debut: string | null; heure_fin: string | null; motif_id: number;
  motif_code: string; motif_libelle_fr: string; motif_libelle_nl: string; is_active: number; levee_le: string | null; created_at: string;
  lieu_code: string | null; lieu_nom_fr: string | null; lieu_nom_nl: string | null;
}
/** Réservation que touche une fermeture (aperçu, SAL-11). */
export interface ReservationTouchee { id: number; numero: string; salle_id: number; date: string; heure_debut: string; heure_fin: string; etat: string;
  lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string; demandeur: { id: number; prenom: string | null; nom: string | null } }
export interface SemaineSalle { salle_id: number; du: string; au: string; aujourd_hui: string; jours: JourSemaine[] }

/** Jours ISO de la semaine, lundi d'abord. */
export const JOURS = [1, 2, 3, 4, 5, 6, 7];

/** Nom d'une salle : celui de son local, dans la langue de l'écran. */
export const nomSalle = (s: Pick<Salle, 'lieu'>, lang: string) => (s.lieu ? (lang === 'nl' ? s.lieu.nom_nl : s.lieu.nom_fr) : '');
/** Où se trouve la salle : les lieux au-dessus du local (site, bâtiment, niveau). */
export const ouSalle = (s: Pick<Salle, 'chemin'>, lang: string) => s.chemin.slice(0, -1).map((l) => (lang === 'nl' ? l.nom_nl : l.nom_fr)).join(' › ');

/** Durée en minutes, lisible : « 30 min », « 2 h », « 1 h 30 ». */
export function duree(min: number, lang: string): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} ${lang === 'nl' ? 'u' : 'h'}`;
}

/** Date AAAA-MM-JJ décalée de n jours (calcul à midi UTC : aucun effet du changement d'heure). */
export const plusJours = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** Position et hauteur d'un créneau dans la grille (en % de la plage affichée). */
export function bande(debut: string, fin: string, plage: { debut: number; fin: number }) {
  const m = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  const total = plage.fin - plage.debut;
  const haut = Math.max(0, m(debut) - plage.debut);
  const bas = Math.min(total, m(fin) - plage.debut);
  return { top: `${(haut / total) * 100}%`, height: `${(Math.max(0, bas - haut) / total) * 100}%` };
}

/** Plage horaire de la grille d'une semaine : de la plus tôt ouverture à la plus tardive fermeture, à l'heure ronde (8 h à 18 h si fermée). */
export function plageSemaine(jours: JourSemaine[]): { debut: number; fin: number } {
  const ouverts = jours.filter((j) => j.ouverture);
  if (!ouverts.length) return { debut: 8 * 60, fin: 18 * 60 };
  const m = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
  const debut = Math.min(...ouverts.map((j) => m(j.ouverture!.debut)));
  const fin = Math.max(...ouverts.map((j) => m(j.ouverture!.fin)));
  return { debut: Math.floor(debut / 60) * 60, fin: Math.ceil(fin / 60) * 60 };
}
