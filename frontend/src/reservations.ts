/**
 * Réservations de salles côté interface (0.27.0, étape 23, point 2 ; SAL-03 à 06, 12, 13). Les règles font foi côté
 * serveur (backend/src/services/reservations.js).
 */
export type EtatReservation = 'en_attente' | 'confirmee' | 'refusee' | 'annulee';
export interface Reservation {
  id: number; entite_id: number; numero: string; salle_id: number; demandeur_id: number; date: string; heure_debut: string; heure_fin: string;
  objet: string; nombre: number; configuration_id: number; configuration_libelle_fr: string; configuration_libelle_nl: string;
  beneficiaire: 'interne' | 'tiers'; beneficiaire_nom: string | null; beneficiaire_contact: string | null; services_remarque: string | null;
  etat: EtatReservation; motif: string | null; decide_le: string | null; annule_le: string | null; created_at: string;
  lieu_id: number; lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string; mode_confirmation: 'validation' | 'immediate';
  demandeur: { id: number; prenom: string | null; nom: string | null };
  services: { id: number; code: string; libelle_fr: string; libelle_nl: string }[];
  // 0.32.0 (étape 26 bis) : éléments à installer et mise en place de la configuration choisie.
  installations?: { id: number; code: string; libelle_fr: string; libelle_nl: string }[];
  mise_en_place?: { consigne_fr: string | null; consigne_nl: string | null; has_plan: number } | null;
  passee: number; annulation_jusqu_au: string; peut_annuler: number; peut_decider: number;
  // 0.27.0 (point 3 ; SAL-04) : série.
  serie_id: number | null; serie_frequence: 'hebdomadaire' | 'mensuelle' | null; serie_jusqu_au: string | null; traitees?: number;
  // 0.29.0 (point 1 ; SAL-07) : demande de logistique créée pour les services liés.
  logistique?: { id: number; numero: string; etat: string } | null;
  // 0.29.0 (point 2 ; SAL-03) : participants invités.
  participants?: { id: number; prenom: string | null; nom: string | null }[];
  // 0.29.0 (point 3 ; SAL-09) : clés et badges remis pour la réservation.
  cles?: import('./cles').CleDeReservation[];
  // 0.30.0 (étape 25, point 4 ; MAT-09) : prêt de matériel joint à la réservation.
  pret?: import('./materiel').PretDeReservation | null;
}

/** Couleur d'étiquette Ant Design de chaque état (le texte dit toujours l'état : la couleur n'est jamais seule). */
export const COULEUR_ETAT: Record<EtatReservation, string> = { en_attente: 'gold', confirmee: 'green', refusee: 'red', annulee: 'default' };

/** « 2026-12-16 » → « 16/12/2026 ». */
export const jourFr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
/** « AAAA-MM-JJ HH:MM » → « 16/12/2026 à 10:00 » (FR) ou « 16/12/2026 om 10:00 » (NL). */
export const momentLisible = (s: string, lang: string) => `${jourFr(s.slice(0, 10))} ${lang === 'nl' ? 'om' : 'à'} ${s.slice(11, 16)}`;
export const nomSalleReservation = (r: Pick<Reservation, 'lieu_code' | 'lieu_nom_fr' | 'lieu_nom_nl'>, lang: string) => (lang === 'nl' ? r.lieu_nom_nl : r.lieu_nom_fr);
