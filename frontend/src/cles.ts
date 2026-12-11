/**
 * Clés et badges des salles (0.29.0, étape 24, point 3 ; SAL-09) : types et aides communes à l'écran « Clés et badges »,
 * à la fenêtre de remise et à la fiche d'une réservation. Heures de Bruxelles, « AAAA-MM-JJ HH:MM ».
 */
import { jourFr } from './reservations';

export type TypeCle = 'cle' | 'badge';
export type EtatRemise = 'en_cours' | 'en_retard' | 'rendue';

export interface Remise {
  id: number; cle_id: number; reservation_id: number; user_id: number; remise_le: string; retour_prevu_le: string; retour_le: string | null;
  type: TypeCle; numero: string; salle_id: number; lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string;
  reservation_numero: string; reservation_date: string; reservation_debut: string; reservation_fin: string;
  personne_prenom: string | null; personne_nom: string | null; etat: EtatRemise; en_retard: number;
}
export interface Cle {
  id: number; salle_id: number; type: TypeCle; numero: string; is_active: number; motif_desactivation: string | null;
  lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string; remise: Remise | null;
}
/** Clé remise pour une réservation, vue de la fiche de la réservation. */
export interface CleDeReservation {
  id: number; cle_id: number; type: TypeCle; numero: string; remise_le: string; retour_prevu_le: string; retour_le: string | null;
  prenom: string | null; nom: string | null; etat: EtatRemise;
}

export const COULEUR_REMISE: Record<EtatRemise, string> = { en_cours: 'blue', en_retard: 'red', rendue: 'default' };
/** « 2026-12-11 18:00 » → « 11/12/2026 18:00 ». */
export const heureLisible = (s: string | null) => (s ? `${jourFr(s.slice(0, 10))} ${s.slice(11, 16)}` : '');
export const personneDe = (p: { prenom?: string | null; nom?: string | null }) => [p.prenom, p.nom].filter(Boolean).join(' ');
