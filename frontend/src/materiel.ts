/**
 * Matériel prêtable et prêts côté interface (0.30.0, étape 25 ; MAT-01 à 03, 08, 09). Les règles font foi côté serveur
 * (backend/src/services/materiel.js et prets.js) ; ces types et petites fonctions servent les écrans « Matériel » et
 * « Prêts » et l'assistant de réservation d'une salle. Heures de Bruxelles, « AAAA-MM-JJ HH:MM ».
 */
import { jourFr } from './reservations';

export interface UniteMateriel { id: number; numero: string; is_active: number; motif_desactivation: string | null; hors_service: number; sortie?: number }
export interface HorsService {
  id: number; article_id: number; unite_id: number | null; quantite: number; demande_id: number | null; depuis_le: string; fin_le?: string | null;
  unite_numero: string | null; demande_numero: string | null; demande_etat: string | null; etat?: 'en_cours' | 'reparee' | 'remise';
  article_code?: string; article_nom_fr?: string; article_nom_nl?: string;
  /** 0.31.1 (R4) : prêt d'où vient la mise hors service (retour avec manque ou dégât). */
  pret_id?: number | null; pret_numero?: string | null;
}
export interface Article {
  id: number; entite_id: number; code: string; nom_fr: string; nom_nl: string; description_fr: string | null; description_nl: string | null;
  conditions_fr: string | null; conditions_nl: string | null; suivi: 'quantite' | 'unite'; quantite_totale: number | null; lieu_stockage_id: number | null;
  preparation_h: number; retour_h: number; bareme_manque_cents?: number | null; bareme_degat_cents?: number | null; has_photo: number; photo_at: string | null; is_active: number; motif_desactivation: string | null; is_demo: number;
  stockage: { id: number; code: string; nom_fr: string; nom_nl: string } | null;
  quantite: number; hors_service: number; en_service: number; unites: UniteMateriel[]; hors_service_en_cours: HorsService[];
  disponible?: number; prete?: number;
}
export interface JourDisponible { date: string; disponible: number; prete: number }
export interface Calendrier { article_id: number; du: string; total: number; hors_service: number; jours: JourDisponible[] }

export type EtatPret = 'en_attente' | 'confirmee' | 'remis' | 'rendu' | 'refusee' | 'annulee';
/** 0.31.0 (MAT-05, MAT-06) : unité sortie avec un prêt et son état au retour. */
export interface UnitePret { unite_id: number; numero: string; etat_retour: 'complet' | 'manquant' | 'abime' | null }
export interface LignePret {
  article_id: number; quantite_demandee: number; quantite_accordee: number | null; code: string; nom_fr: string; nom_nl: string; suivi: 'quantite' | 'unite';
  has_photo?: number; disponible?: number;
  quantite_sortie?: number | null; quantite_manquante?: number | null; quantite_abimee?: number | null; montant_cents?: number | null;
  bareme_manque_cents?: number | null; bareme_degat_cents?: number | null; unites?: UnitePret[];
}
export interface SignaturePret { signataire: string; le: string }
export interface PhotoPret { id: number; article_id: number | null; type: string; octets: number; created_at: string }
export interface Pret {
  id: number; entite_id: number; numero: string; demandeur_id: number; debut: string; fin: string; objet: string; mode: 'retrait' | 'livraison';
  lieu_id: number | null; beneficiaire: 'interne' | 'tiers'; beneficiaire_nom: string | null; beneficiaire_contact: string | null; remarque: string | null;
  etat: EtatPret; motif: string | null; decide_le: string | null; annule_le: string | null; created_at: string; reservation_id: number | null;
  demandeur: { id: number; prenom: string | null; nom: string | null }; lieu: { id: number; code: string; nom_fr: string; nom_nl: string } | null;
  reservation: { id: number; numero: string } | null; lignes: LignePret[]; commence: number; passe: number; peut_annuler: number; peut_decider: number;
  // 0.31.0 (étape 26) : remise, retour, logistique.
  remis_le?: string | null; remis_a?: string | null; rendu_le?: string | null; rendu_remarque?: string | null; montant_cents?: number | null;
  en_retard?: number; peut_remettre?: number; peut_rendre?: number; peut_photo?: number;
  signatures?: { remise: SignaturePret | null; retour: SignaturePret | null }; photos?: PhotoPret[];
  logistique?: { id: number; numero: string; etat: string } | null;
  prets_touches?: { id: number; numero: string }[]; reparation?: { id: number | null; numero?: string; raison?: string | null } | null;
}
/** Prêt joint à une réservation de salle, vu de la fiche de la réservation (MAT-09). */
export interface PretDeReservation { id: number; numero: string; etat: EtatPret; lignes: Pick<LignePret, 'article_id' | 'code' | 'nom_fr' | 'nom_nl' | 'quantite_demandee' | 'quantite_accordee'>[] }

/** Couleur d'étiquette de chaque état (le texte dit toujours l'état : la couleur n'est jamais seule). */
export const COULEUR_PRET: Record<EtatPret, string> = { en_attente: 'gold', confirmee: 'green', remis: 'blue', rendu: 'default', refusee: 'red', annulee: 'default' };

/** Montant en euros : « 12,50 € » (FR comme NL). */
export const euros = (c: number) => `${(c / 100).toFixed(2).replace('.', ',')} €`;
/** Barème d'un article en texte : « Manque 25,00 € · Dégât 8,00 € », ou « Aucun barème ». */
export const baremeTexte = (a: { bareme_manque_cents?: number | null; bareme_degat_cents?: number | null }, t: (k: string) => string) => {
  const morceaux = [a.bareme_manque_cents != null ? `${t('mat.bareme.manque')} ${euros(a.bareme_manque_cents)}` : null,
    a.bareme_degat_cents != null ? `${t('mat.bareme.degat')} ${euros(a.bareme_degat_cents)}` : null].filter(Boolean);
  return morceaux.length ? morceaux.join(' · ') : t('mat.bareme.aucun');
};

export const nomArticle = (a: { nom_fr: string; nom_nl: string }, lang: string) => (lang === 'nl' ? a.nom_nl : a.nom_fr);
/** « 2026-12-19 09:00 » → « 19/12/2026 09:00 ». */
export const moment = (s: string) => `${jourFr(s.slice(0, 10))} ${s.slice(11, 16)}`;
/** Période d'un prêt : « 19/12/2026 09:00 → 20/12/2026 18:00 », ou « 19/12/2026 09:00–18:00 » sur un jour. */
export const periode = (debut: string, fin: string) => (debut.slice(0, 10) === fin.slice(0, 10) ? `${moment(debut)}–${fin.slice(11, 16)}` : `${moment(debut)} → ${moment(fin)}`);
/** Quantité retenue d'une ligne : sortie si le matériel est remis, accordée si le prêt est décidé, sinon demandée. */
export const quantiteLigne = (l: Pick<LignePret, 'quantite_demandee' | 'quantite_accordee'> & { quantite_sortie?: number | null }) => l.quantite_sortie ?? l.quantite_accordee ?? l.quantite_demandee;
/** Lignes en texte : « 60 × Chaise pliante, 2 × Sono ». */
export const lignesTexte = (lignes: Pick<LignePret, 'quantite_demandee' | 'quantite_accordee' | 'nom_fr' | 'nom_nl'>[], lang: string) =>
  lignes.filter((l) => quantiteLigne(l) > 0).map((l) => `${quantiteLigne(l)} × ${nomArticle(l, lang)}`).join(', ');
