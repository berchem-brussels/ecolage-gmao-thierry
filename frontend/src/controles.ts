/**
 * Contrôles réglementaires côté interface (0.37.0, étape 30 ; CTL-01, CTL-05) : types et petites règles d'affichage. Aucune
 * règle légale ici : textes, articles et fréquences viennent du serveur, qui contrôle chaque appel.
 */
import dayjs from 'dayjs';
import type { UniteFrequence } from './preventif';

export const FAMILLES_CONTROLE = ['electricite', 'ascenseurs', 'chauffage', 'incendie', 'eclairage_secours', 'aires_jeux', 'levage', 'legionelle', 'autre'] as const;
export type FamilleControle = typeof FAMILLES_CONTROLE[number];
type UniteControle = UniteFrequence;

export interface VersionControle {
  id: number; numero: number; date_effet: string | null; texte_fr: string; texte_nl: string; article: string | null; source_url: string | null;
  frequence_nombre: number | null; frequence_unite: UniteControle | null; organisme_agree: 0 | 1; precision_fr: string | null; precision_nl: string | null;
  verifiee_le: string | null; validee_le: string | null;
}
export interface TypeControle {
  id: number; entite_id: number; code: string; famille: FamilleControle; libelle_fr: string; libelle_nl: string; is_active: 0 | 1; motif_desactivation: string | null;
  version: VersionControle | null; prochaine_version_le: string | null; versions?: VersionControle[];
}

/** Garde des réponses inattendues du serveur : seules les lignes qui ressemblent à un type passent. */
export const estType = (x: unknown): x is TypeControle => !!x && typeof x === 'object' && typeof (x as TypeControle).code === 'string' && typeof (x as TypeControle).libelle_fr === 'string';
export const typesValides = (r: unknown): TypeControle[] => (Array.isArray(r) ? r.filter(estType) : []);

export const jourFr = (iso: string | null | undefined) => (iso ? dayjs(iso).format('DD/MM/YYYY') : '');

/** « Tous les ans », « Tous les 6 mois », ou « Non fixée par le texte ». */
export function frequenceControle(t: (k: string) => string, v: Pick<VersionControle, 'frequence_nombre' | 'frequence_unite'> | null): string {
  if (!v || !v.frequence_nombre || !v.frequence_unite) return t('tcr.frequence.libre');
  return v.frequence_nombre === 1 ? t(`prev.freq.${v.frequence_unite}.un`) : t(`prev.freq.${v.frequence_unite}.n`).replace('{n}', String(v.frequence_nombre));
}

/** Texte légal et son article, dans la langue de l'écran. */
export const texteLegal = (t: (k: string) => string, v: VersionControle | null, lang: string) => (v
  ? `${lang === 'nl' ? v.texte_nl : v.texte_fr}${v.article ? `, ${t('tcr.article').replace('{article}', v.article)}` : ''}` : '');

/** Seule une adresse https s'ouvre depuis la fiche. */
export const sourceSure = (url: string | null | undefined) => (url && /^https:\/\//.test(url) ? url : null);

// ---------------------------------------------------------------------------------------------------------------------
// Point 2 (CTL-02, CTL-03) : contrôles suivis, passages, rapports, remarques.
export const ETATS_CONTROLE = ['echu', 'proche', 'a_jour'] as const;
export type EtatControle = typeof ETATS_CONTROLE[number];
export const RESULTATS_CONTROLE = ['conforme', 'remarques', 'non_conforme'] as const;
export type ResultatControle = typeof RESULTATS_CONTROLE[number];
export const COULEUR_ECHEANCE: Record<EtatControle, string> = { a_jour: 'green', proche: 'orange', echu: 'red' };
export const COULEUR_RESULTAT: Record<ResultatControle, string> = { conforme: 'green', remarques: 'orange', non_conforme: 'red' };

export interface RemarqueControle {
  id: number; passage_id: number; ordre: number; texte: string; delai_le: string | null; etat: 'ouverte' | 'levee'; levee_le: string | null; explication: string | null;
  demande_id: number | null; demande_numero: string | null; demande_etat: string | null;
}
export interface RemarqueListe extends RemarqueControle {
  en_retard: 0 | 1; controle_id: number; reference: string; date_controle: string; type_libelle_fr: string; type_libelle_nl: string; lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string;
  equipement_code: string | null; equipement_nom_fr: string | null; equipement_nom_nl: string | null;
}
export interface RapportControle { id: number; numero: number; nom: string; type: string; octets: number; created_at: string }
export interface PassageControle {
  id: number; date_controle: string; prestataire_id: number | null; organisme: string | null; resultat: ResultatControle; commentaire: string | null; prochaine_echeance: string;
  raison_echeance: string | null; annule: 0 | 1; motif_annulation: string | null; version_numero: number | null; remarques: RemarqueControle[]; rapports: RapportControle[];
}
export interface Controle {
  id: number; reference: string; type_id: number; type_code: string; type_libelle_fr: string; type_libelle_nl: string; famille: FamilleControle; lieu_id: number; lieu_code: string;
  lieu_nom_fr: string; lieu_nom_nl: string; equipement_id: number | null; equipement_code: string | null; equipement_nom_fr: string | null; equipement_nom_nl: string | null;
  batiment_id: number | null; batiment_code: string | null; batiment_nom_fr: string | null; batiment_nom_nl: string | null; prestataire_id: number | null; prestataire_nom: string | null;
  prochaine_echeance: string; etat: EtatControle; jours_restants: number; is_active: 0 | 1; motif_desactivation: string | null; cible_active: 0 | 1; frequence_nombre: number | null;
  frequence_unite: UniteFrequence | null; organisme_agree: 0 | 1; reference_validee: 0 | 1; dernier_passage: { id: number; date_controle: string; resultat: ResultatControle } | null;
  remarques_ouvertes: number; passages?: PassageControle[]; passage_id?: number;
}

export const estControle = (x: unknown): x is Controle => !!x && typeof x === 'object' && typeof (x as Controle).reference === 'string' && typeof (x as Controle).prochaine_echeance === 'string';
export const controlesValides = (r: unknown): Controle[] => (Array.isArray(r) ? r.filter(estControle) : []);
export const remarquesValides = (r: unknown): RemarqueListe[] => (Array.isArray(r) ? r.filter((x): x is RemarqueListe => !!x && typeof x === 'object' && typeof (x as RemarqueListe).texte === 'string') : []);

export const libelleType = (c: { type_libelle_fr: string; type_libelle_nl: string }, lang: string) => (lang === 'nl' ? c.type_libelle_nl : c.type_libelle_fr);
type Cible = Pick<Controle, 'lieu_code' | 'lieu_nom_fr' | 'lieu_nom_nl' | 'equipement_code' | 'equipement_nom_fr' | 'equipement_nom_nl'>;
/** Équipement et son lieu, ou le lieu seul. */
export const cibleControle = (c: Cible, lang: string) => {
  const lieu = `${c.lieu_code} · ${lang === 'nl' ? c.lieu_nom_nl : c.lieu_nom_fr}`;
  return c.equipement_code ? `${c.equipement_code} · ${lang === 'nl' ? c.equipement_nom_nl : c.equipement_nom_fr} (${lieu})` : lieu;
};
/** « dans 12 jours », « aujourd'hui », « depuis 3 jours ». */
export function delaiEnMots(t: (k: string) => string, jours: number): string {
  if (jours === 0) return t('ctr.jours.aujourdhui');
  const n = Math.abs(jours);
  return t(`ctr.jours.${jours > 0 ? 'dans' : 'depuis'}.${n === 1 ? 'un' : 'n'}`).replace('{n}', String(n));
}
export const fichierRapport = (id: number) => `/api/controles/rapports/${id}/fichier`;

// ---------------------------------------------------------------------------------------------------------------------
// Point 3 (CTL-04) : tableau de conformité par bâtiment.
export const COMPTES_CONFORMITE = ['total', 'a_jour', 'proches', 'echus', 'non_conformes', 'sans_resultat', 'remarques_ouvertes', 'remarques_en_retard'] as const;
export type CompteConformite = typeof COMPTES_CONFORMITE[number];
export interface LigneConformite extends Record<CompteConformite, number> {
  batiment_id: number | null; batiment_code: string | null; batiment_nom_fr: string | null; batiment_nom_nl: string | null; is_active: 0 | 1; prochaine_echeance: string | null;
  references_a_valider: number; a_traiter: 0 | 1;
}
export interface TableauConformite { etabli_le: string; lignes: LigneConformite[]; totaux: Record<CompteConformite | 'batiments' | 'sans_controle' | 'references_a_valider', number> }
export const tableauValide = (r: unknown): TableauConformite | null => (!!r && typeof r === 'object' && Array.isArray((r as TableauConformite).lignes) && !!(r as TableauConformite).totaux ? r as TableauConformite : null);
