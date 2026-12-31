/** Codes QR des lieux et des équipements (0.38.0, étape 32, point 3 ; DEM-13, OUV-11, D-03) : adresse courte, lecture, étiquettes. */
import type { LieuChoisi } from './demandes';

export type QuoiQr = 'lieu' | 'equipement';
const LETTRE: Record<QuoiQr, string> = { lieu: 'l', equipement: 'e' };
/** Sens de la lettre lue dans l'adresse ; undefined si ce n'est pas un code de l'application. */
export const quoiDe = (lettre?: string): QuoiQr | undefined => (lettre === 'l' ? 'lieu' : lettre === 'e' ? 'equipement' : undefined);

/** Adresse mise dans le code : celle où l'application est ouverte, puis un numéro ; aucun nom, aucune donnée. */
export const adresseQr = (quoi: QuoiQr, id: number, origine: string = window.location.origin): string => `${origine}/qr/${LETTRE[quoi]}/${id}`;

/** Réponse de GET /api/qr/:quoi/:id. */
export interface CodeLu {
  quoi: QuoiQr; id: number; code: string; nom_fr: string; nom_nl: string; is_active: 0 | 1; demande: 0 | 1; ouvre: 'fiche' | 'demande' | null;
  entite: { id: number; code: string; nom_fr: string; nom_nl: string }; lieu: LieuChoisi & { nature: string; is_active: 0 | 1 };
}
/** Demande déjà remplie pour ce lieu ou cet équipement. */
export const versDemande = (quoi: QuoiQr, id: number) => `/demandes/nouvelle?${quoi}=${id}`;

export type Format = 'petite' | 'moyenne' | 'grande';
export const FORMATS: Format[] = ['petite', 'moyenne', 'grande'];
/** Côté du code en pixels CSS (96 par pouce) : 24, 34 et 60 mm sur le papier, lisible à bout de bras. */
export const COTE: Record<Format, number> = { petite: 91, moyenne: 129, grande: 227 };
