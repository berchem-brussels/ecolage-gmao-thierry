/**
 * Demandes d'intervention côté interface (version 0.5.0 ; cahier des charges DEM-01 à 03, SUI-01, ERG-08).
 * Types de l'API, libellé simple et couleur de chaque état tels que le demandeur les voit (cahier des charges,
 * section 8.1 ; libellés réglables par entité depuis la 0.14.0, CYC-04). Les règles font foi côté serveur
 * (backend/src/services/demandes.js).
 */
import type { BilanControles } from './preventif';
import dayjs from 'dayjs';

/** 0.23.0 (point 4 ; OUV-09) : signature du responsable du local d'une tâche, telle que le serveur la rend. */
export interface SignatureEtat {
  exigee: 0 | 1; donnee: 0 | 1; signataire: string | null; le: string | null; possible: 0 | 1;
  /** 0.24.0 (point 2) : signature faite sans réseau, montrée depuis l'appareil (adresse data:) jusqu'à l'envoi. */
  apercu?: string;
  /** Service technique seulement : qui a fait signer. */
  auteur_prenom?: string | null; auteur_nom?: string | null;
}

export type Etat = 'brouillon' | 'en_validation' | 'refusee_validation' | 'a_qualifier' | 'qualifiee' | 'planifiee' | 'en_cours'
  | 'en_attente' | 'externe' | 'terminee' | 'cloturee' | 'rouverte' | 'refusee' | 'fusionnee' | 'annulee';

/**
 * 0.17.0 (point 0, DV-137) : états dont le libellé du demandeur dit « votre chef de service ». Le chef de service
 * (« Demandes à valider ») lit à la place le libellé neutre « demande.etat_tiers.* ».
 */
export const ETATS_TIERS: ReadonlySet<Etat> = new Set<Etat>(['en_validation', 'refusee_validation']);

export const ETATS: Etat[] = ['brouillon', 'en_validation', 'refusee_validation', 'a_qualifier', 'qualifiee', 'planifiee', 'en_cours',
  'en_attente', 'externe', 'terminee', 'cloturee', 'rouverte', 'refusee', 'fusionnee', 'annulee'];

/** Couleur Ant Design de l'étiquette d'état ; le libellé dit toujours l'état, la couleur ne fait que l'appuyer. */
export const COULEUR_ETAT: Record<Etat, string> = {
  brouillon: 'default', en_validation: 'gold', refusee_validation: 'red', a_qualifier: 'blue', qualifiee: 'cyan',
  planifiee: 'geekblue', en_cours: 'purple', en_attente: 'orange', externe: 'purple', terminee: 'green', cloturee: 'default',
  rouverte: 'volcano', refusee: 'red', fusionnee: 'default', annulee: 'default',
};

export interface Etape { id: number; code: string; nom_fr: string; nom_nl: string; nature?: string }

export interface DelaiAnnonce {
  priorite: string; unite: string; delai_fin: number | null; date_convenue: boolean;
  fin_le: { utc: string; local: string } | null;
}

/** 0.26.0 (étape 21 B, point 1 ; PRI-05) : impact et urgence de la matrice. */
export const IMPACTS = ['personne', 'service', 'batiment'] as const;
export const URGENCES = ['faible', 'moyenne', 'forte'] as const;
export type Impact = typeof IMPACTS[number];
export type Urgence = typeof URGENCES[number];

export interface Demande {
  id: number; entite_id: number; numero: string; annee: number; sequence: number; description: string; langue: 'fr' | 'nl';
  etat: Etat; ouverte: 0 | 1; priorite: string | null; canal: string;
  /** « Danger pour les personnes ou les biens » (0.7.0, DEM-06) : P1, sans heure promise au demandeur. */
  danger: 0 | 1;
  /** « Pour » (0.7.0, DEM-07) : un collègue ou un texte ; date souhaitée et créneau (DEM-08). */
  beneficiaire_id?: number | null; beneficiaire_prenom?: string | null; beneficiaire_nom?: string | null; beneficiaire_texte?: string | null;
  date_souhaitee?: string | null; creneau?: string | null; pour_moi?: 0 | 1;
  lieu_id: number; lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string; lieu_nature: string; lieu_chemin: Etape[];
  /** 0.35.0 (étape 27, point 2 ; DEM-04, GES-04) : équipement concerné, facultatif. */
  equipement_id?: number | null; equipement_code?: string | null; equipement_nom_fr?: string | null; equipement_nom_nl?: string | null;
  /** 0.13.0 : photo de l'endroit, pour le service technique (absente pour le demandeur). */
  photo_lieu?: PhotoLieu | null;
  categorie_id: number; categorie_code: string; categorie_libelle_fr: string; categorie_libelle_nl: string; categorie_icone: string;
  /** 0.19.0 (GES-04) : corps de métier noté à la qualification ; service technique seulement. */
  corps_metier_id?: number | null; corps_metier_libelle_fr?: string | null; corps_metier_libelle_nl?: string | null;
  /** 0.20.0 (point 1, CYC-03) : tâches de la fiche et droit d'en ajouter ou d'en changer ; service technique seulement. */
  taches?: Tache[]; taches_modifiables?: 0 | 1;
  /** 0.20.0 (point 2, DV-161) : première date prévue des tâches ouvertes (« Prévue le »), lue par tous ceux qui lisent la demande. */
  intervention_prevue_le?: string | null;
  /** 0.23.0 (point 4, SUI-07) : qui intervient, selon le réglage de l'entité (nom de l'équipe ou prénom ; jamais le nom). */
  intervenants?: { fr: string; nl: string }[];
  /** 0.21.0 (point 5, SUI-03) : date annoncée avant le dernier changement et moment de ce changement (UTC). */
  intervention_prevue_avant?: string | null; intervention_modifiee_le?: string | null;
  domaine_libelle_fr: string | null; domaine_libelle_nl: string | null;
  /** Nuls pour une personne qui suit la demande d'un autre (« Moi aussi », 0.7.0) : le nom du demandeur ne lui est pas rendu. */
  demandeur_id: number | null; demandeur_prenom: string | null; demandeur_nom: string | null;
  is_demo: number; created_at: string; updated_at: string; delai_annonce: DelaiAnnonce | null;
  /** 1 si la personne suit cette demande sans l'avoir déposée (0.7.0). */
  suivie: 0 | 1;
  /** 0.15.0 (point 5, SUI-09) : source du suivi de la personne et « Suivre cette demande » proposé (fiche seulement). */
  suivi_source?: 'moi_aussi' | 'abonnement' | null; suivable?: 0 | 1;
  nb_suiveurs: number;
  /** Réponses aux questions de la catégorie (0.7.0, DEM-05), telles qu'au dépôt ; rendues par la fiche seulement. */
  reponses?: ReponseDemande[];
  /** Personnes qui suivent la demande, avec leur remarque : pour le gestionnaire et le responsable seulement. */
  suiveurs?: { user_id: number; prenom: string; nom: string; remarque: string | null; created_at: string; source?: 'moi_aussi' | 'abonnement' }[];
  /** Pièces jointes (0.8.0) : rendues au demandeur, au bénéficiaire et au service technique ; null pour qui suit seulement. */
  pieces?: Piece[] | null;
  /**
   * Qualification et échéances (0.9.0, GES-04, PRI-01, PRI-03). Les champs internes (priorité proposée, motif, durée,
   * consignes, qui a qualifié) et l'échéance qui compte ne sont rendus qu'au service technique.
   */
  priorite_proposee?: string | null; motif_priorite?: string | null;
  prise_en_charge_le?: string | null; echeance_le?: string | null; date_convenue?: string | null;
  duree_estimee_minutes?: number | null; consignes?: string | null; photos_visibles?: 0 | 1;
  qualifiee_par?: number | null; qualifiee_par_prenom?: string | null; qualifiee_par_nom?: string | null; qualifiee_le?: string | null;
  echeance_type?: 'prise_en_charge' | 'fin' | 'suspendu' | null; echeance_courante?: string | null; retard?: 0 | 1;
  /**
   * Cycle de vie (0.14.0, CYC-01, CYC-04, CLO-01) : état depuis quand, libellé de l'état réglé par l'entité ; pour le
   * service technique, passages permis depuis l'état courant, cause de la panne et compte rendu de la clôture.
   */
  etat_depuis?: string | null; etat_libelle_fr?: string | null; etat_libelle_nl?: string | null;
  transitions?: Transition[];
  /**
   * 0.16.0 (étape 11 ; DEM-15, ROL-04) : service du demandeur noté au dépôt ; 1 si la personne valide cette demande
   * (chef de service ou suppléant en période), avec les passages qu'elle peut faire (valider, refuser).
   */
  service_id?: number | null; service_nom_fr?: string | null; service_nom_nl?: string | null;
  valideur?: 0 | 1; transitions_valideur?: Transition[];
  /** 0.16.0 (GES-05) : qui a encodé une demande reçue par téléphone ou par courriel (service technique seulement). */
  encodee_par_prenom?: string | null; encodee_par_nom?: string | null;
  /** 0.16.0 (GES-06) : demande principale d'une demande regroupée ; demande d'origine d'une demande découpée. */
  fusionnee_dans?: number | null; fusionnee_dans_numero?: string | null; issue_de?: number | null; issue_de_numero?: string | null;
  /** Demandes regroupées dans celle-ci (service technique). */
  regroupees?: { id: number; numero: string; created_at: string; demandeur_prenom: string; demandeur_nom: string }[];
  /** 0.23.0 (point 3 ; OUV-08) : demande signalée sur place pendant une tâche d'une autre demande (service seulement). */
  origine?: { tache_id: number; rang: number; demande_id: number; numero: string } | null;
  /** 0.16.0 (GES-06) : demandes issues de celle-ci par découpage ; 1 si la personne peut la découper. */
  issues?: { id: number; numero: string; etat: Etat }[]; decoupable?: 0 | 1;
  /** 0.26.0 (étape 21 B, point 1 ; GES-10) : mère d'une fiche fille, fiches filles, création possible. */
  mere_id?: number | null; mere_numero?: string | null; filles?: { id: number; numero: string; etat: Etat }[]; fille_possible?: 0 | 1;
  /** 0.26.0 (PRI-05) : impact et urgence notés (service seulement) ; matrice de l'entité. */
  impact?: Impact | null; urgence?: Urgence | null; matrice?: Record<Impact, Record<Urgence, string>>;
  cause_id?: number | null; cause_code?: string | null; cause_libelle_fr?: string | null; cause_libelle_nl?: string | null; compte_rendu?: string | null;
  /** 0.14.0, point 5 (SUI-05) : compléments datés ; ce que le demandeur ou le bénéficiaire peut encore faire. */
  complements?: Complement[]; completable?: 0 | 1; annulable?: 0 | 1;
  /** 0.14.0, point 6 (SUI-06) : avis (du plus récent au plus ancien), avis encore possible, réouverture et sa limite. */
  avis?: Avis[]; avis_possible?: 0 | 1; reouvrable?: 0 | 1; reouvrable_jusqu_au?: string | null;
  /** Fil de messages (0.15.0, point 2) : droits de la personne (fiche seulement) et messages non lus (liste et fiche). */
  fil?: DroitsFil; messages_non_lus?: number;
  /** 0.21.5 (E-56, SUI-01) : dernière activité visible du demandeur (dépôt, état, message public, complément), UTC. */
  derniere_activite?: string;
}

/** Avis du demandeur ou du bénéficiaire à la clôture (0.14.0) : note de 1 à 5. */
export interface Avis { id: number; note: 1 | 2 | 3 | 4 | 5; commentaire: string | null; created_at: string; auteur: 'demandeur' | 'beneficiaire' }

/** Complément d'une demande par son demandeur ou son bénéficiaire (0.14.0). */
export interface Complement { id: number; texte: string; langue: 'fr' | 'nl'; created_at: string; auteur: 'demandeur' | 'beneficiaire' }

/** Passage permis d'un état à l'autre (0.14.0, table du serveur) : motif exigé, commentaire, compte rendu. */
export interface Transition {
  vers: Etat; via: 'qualifier' | 'fusionner' | 'decouper' | 'affecter' | null; motif_liste: 'motif_attente' | 'motif_refus' | 'cause_panne' | null;
  commentaire: 'interdit' | 'facultatif' | 'obligatoire'; commentaire_public: 0 | 1; compte_rendu: 0 | 1;
}

/** Étape de l'historique d'une demande (0.14.0, CYC-02) ; le demandeur ne reçoit ni nom d'agent ni canal. */
export interface EtapeHistorique {
  id: number; de_etat: Etat | null; vers_etat: Etat; auteur: 'demandeur' | 'service' | 'systeme';
  auteur_prenom?: string | null; auteur_nom?: string | null; canal?: string;
  motif_id: number | null; motif_code: string | null; motif_libelle_fr: string | null; motif_libelle_nl: string | null;
  commentaire: string | null; commentaire_public: 0 | 1; created_at: string; etat_libelle_fr: string | null; etat_libelle_nl: string | null;
}

/**
 * Libellé du bouton d'un passage (0.14.0) : « Reprendre » sort de l'attente, « Reprendre les travaux » revient de
 * l'attente ou de « Travaux terminés » vers « En cours ». Rend une clé de traduction.
 */
export function cleAction(de: Etat, vers: Etat): string {
  // 0.16.0 : le chef de service valide (vers « À qualifier ») ou refuse.
  if (de === 'en_validation' && vers === 'a_qualifier') return 'cycle.action.valider';
  if (vers === 'en_cours' && (de === 'en_attente' || de === 'terminee')) return 'cycle.action.reprendre_travaux';
  if (vers === 'qualifiee' && de === 'en_attente') return 'cycle.action.reprendre';
  return `cycle.action.${vers}`;
}

/** Qualification permise (0.14.0) : fiche « Qualifiée », ou passage vers « Qualifiée » fait par la qualification. */
// 0.20.0 (DV-161) : une demande « Planifiée » se requalifie aussi, sans changer d'état.
export const qualifiable = (d: Demande): boolean => d.etat === 'qualifiee' || d.etat === 'planifiee' || (d.transitions || []).some((x) => x.via === 'qualifier');
/**
 * 0.21.0, point 0, R3 (DV-164) : « Modifier la qualification » dès que la demande est qualifiée, « Planifiée » comprise
 * (la recette de la 0.20.0 montrait « Qualifier » sur une demande « Planifiée ») ; « Qualifier » pour une demande à qualifier
 * ou rouverte.
 */
export const dejaQualifiee = (d: Demande): boolean => d.etat === 'qualifiee' || d.etat === 'planifiee';

/** Tableau de bord du service technique (0.9.0, GES-01). */
export interface TableauBord {
  a_qualifier: number; en_retard: number; p1_p2: number; echeance_proche: number; limite_proche: string; jours_proches: number;
  /** 0.14.0 (GES-01, DV-119) : en attente depuis plus de N jours ouvrés (N réglé par l'entité), travaux terminés à clôturer. */
  attente_longue: number; jours_attente: number; a_cloturer: number;
  /** 0.15.0 (point 2) : demandes dont le fil a un message que la personne n'a pas lu. */
  messages_a_lire: number;
  /** 0.15.0 (point 3) : demandes où la personne est mentionnée dans une note qu'elle n'a pas lue. */
  mentions: number;
  /** 0.36.0 (point 3) : plans actifs dont l'échéance tombe d'ici jours_preventif jours ; null : module éteint. */
  preventif_proche?: number | null; preventif_jusqu_au?: string | null; jours_preventif?: number;
}

/** Filtres de la liste du service technique (0.9.0, GES-02) ; les mêmes clés forment une vue enregistrée. */
export interface FiltresGestion {
  etats?: string; priorites?: string; categorie_id?: number; batiment_id?: number; echeance?: 'retard' | 'proche' | 'sans';
  canal?: string; danger?: 0 | 1; q?: string; ouvertes?: 0 | 1; tri?: 'depot' | 'numero' | 'echeance' | 'priorite'; ordre?: 'asc' | 'desc';
  /** 0.14.0 : en attente depuis plus de N jours ouvrés. */
  attente?: 'longue';
  /** 0.15.0 : demandes dont le fil a un message non lu par la personne. */
  messages?: 'non_lus';
  /** 0.15.0 (point 3) : demandes où la personne est mentionnée dans une note qu'elle n'a pas lue. */
  mentions?: 'a_voir';
  /** 0.20.0 (point 4, DV-163) : demandes dont une tâche non annulée est confiée à l'équipe (ou à l'un de ses membres). */
  equipe_id?: number;
  /** 0.20.0 (point 4, DV-163) : demandes dont une tâche non annulée est confiée à l'ouvrier (ou à une de ses équipes). */
  ouvrier_id?: number;
}
export interface VueDemandes { id: number; nom: string; filtres: FiltresGestion; created_at: string; updated_at: string }

const NOMBRES: (keyof FiltresGestion)[] = ['categorie_id', 'batiment_id', 'danger', 'ouvertes', 'equipe_id', 'ouvrier_id'];
export const CLES_FILTRES: (keyof FiltresGestion)[] = ['etats', 'priorites', 'categorie_id', 'batiment_id', 'equipe_id', 'ouvrier_id', 'echeance', 'attente', 'messages', 'mentions', 'canal', 'danger', 'q', 'ouvertes', 'tri', 'ordre'];
export const CANAUX = ['ecran', 'telephone', 'courriel', 'grc', 'mcp', 'api', 'preventif'];

/**
 * Filtres lus dans l'adresse de la page. Sans « ouvertes » dans l'adresse, la liste montre les demandes en cours ;
 * « ouvertes=tout » montre aussi les fermées.
 */
export function filtresDepuisUrl(p: URLSearchParams): FiltresGestion {
  const f: Record<string, unknown> = {};
  for (const k of CLES_FILTRES) {
    const v = p.get(k);
    if (v === null || v === '' || v === 'tout') continue;
    f[k] = NOMBRES.includes(k) ? Number(v) : v;
  }
  if (!p.has('ouvertes')) f.ouvertes = 1;
  return f as FiltresGestion;
}

/** Adresse de la liste du service pour des filtres donnés (compteurs du tableau de bord, vues). */
export function urlGestion(f: FiltresGestion, extra: Record<string, string> = {}): string {
  const p = new URLSearchParams();
  for (const k of CLES_FILTRES) { const v = f[k]; if (v !== undefined && v !== null && v !== '') p.set(k, String(v)); }
  if (f.ouvertes === undefined) p.set('ouvertes', 'tout');
  for (const [k, v] of Object.entries(extra)) p.set(k, v);
  return `/demandes-entite?${p.toString()}`;
}

/** Filtres de chaque compteur du tableau de bord : un clic ouvre la liste filtrée, avec le même total. */
export const COMPTEURS: { cle: 'a_qualifier' | 'en_retard' | 'p1_p2' | 'echeance_proche' | 'attente_longue' | 'a_cloturer' | 'messages_a_lire' | 'mentions'; filtres: FiltresGestion }[] = [
  // 0.14.0 (point 6) : une demande rouverte revient dans la file à qualifier.
  { cle: 'a_qualifier', filtres: { etats: 'a_qualifier,rouverte', tri: 'echeance', ordre: 'asc' } },
  { cle: 'en_retard', filtres: { echeance: 'retard', tri: 'echeance', ordre: 'asc' } },
  { cle: 'p1_p2', filtres: { priorites: 'P1,P2', ouvertes: 1, tri: 'echeance', ordre: 'asc' } },
  { cle: 'echeance_proche', filtres: { echeance: 'proche', tri: 'echeance', ordre: 'asc' } },
  // 0.14.0 (GES-01, E-35) : mêmes totaux que les filtres attente=longue et etats=terminee.
  { cle: 'attente_longue', filtres: { attente: 'longue', tri: 'depot', ordre: 'asc' } },
  { cle: 'a_cloturer', filtres: { etats: 'terminee', tri: 'depot', ordre: 'asc' } },
  // 0.15.0 (point 2) : même total que le filtre messages=non_lus, demandes fermées comprises.
  { cle: 'messages_a_lire', filtres: { messages: 'non_lus', tri: 'depot', ordre: 'desc' } },
  // 0.15.0 (point 3, GES-08) : même total que le filtre mentions=a_voir.
  { cle: 'mentions', filtres: { mentions: 'a_voir', tri: 'depot', ordre: 'desc' } },
];

/** Instant de la base (UTC, « 2026-11-05 07:00:00 ») à l'heure du poste : « 05/11/2026 08:00 ». */
export const instant = (sql: string) => dayjs(`${sql.replace(' ', 'T')}Z`).format('DD/MM/YYYY HH:mm');

/** Durée estimée lisible : « 45 min », « 1 h 30 », « 2 h ». */
export function duree(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
}

/** 0.20.0 (point 1 ; CYC-03, DV-160) : tâche (ordre de travail) d'une demande, pour le service technique. */
export type EtatTache = 'a_faire' | 'en_cours' | 'terminee' | 'annulee';
export interface Tache {
  id: number; demande_id: number; rang: number; titre: string; consignes: string | null;
  /** 0.33.0 (« démo », point 1) : lieu d'enlèvement du matériel, imprimé sur le bon de travail. */
  lieu_enlevement?: string | null;
  /** 0.33.0 (point 3) : échéance « prête pour » (heure locale AAAA-MM-JJ HH:MM) et nombre d'ouvriers prévus. */
  echeance?: string | null; ouvriers_prevus?: number | null;
  corps_metier_id: number | null; corps_metier_code: string | null; corps_metier_libelle_fr: string | null; corps_metier_libelle_nl: string | null;
  duree_estimee_min: number | null; etat: EtatTache; motif_annulation: string | null; annulation_auto: Etat | null; etat_depuis: string;
  passages: EtatTache[]; trace?: import('./referentiel').Trace | null;
  /** 0.20.0 (point 2, PLA-01) : affectation (une équipe ou des ouvriers), date prévue et heure de début. */
  equipe_id: number | null; equipe_code: string | null; equipe_nom_fr: string | null; equipe_nom_nl: string | null;
  ouvriers: { id: number; prenom: string; nom: string }[]; date_prevue: string | null; heure_debut: string | null;
  /** 0.21.0 (point 1, R5) : heures réelles en UTC (« AAAA-MM-JJ HH:MM:SS ») ; absentes d'une tâche terminée avant la 0.21.0. */
  debut_reel?: string | null; fin_reelle?: string | null;
  /** 0.23.0 (point 1 ; OUV-04, CLO-01) : compte rendu de l'intervenant, qui l'a écrit en dernier et quand ; jamais au demandeur. */
  compte_rendu?: string | null; compte_rendu_le?: string | null; compte_rendu_par?: number | null; compte_rendu_service?: 0 | 1;
  compte_rendu_par_prenom?: string | null; compte_rendu_par_nom?: string | null; compte_rendu_modifiable?: 0 | 1;
  /** 0.23.0 (point 2 ; OUV-05) : tâche en attente, son motif, depuis quand, commentaire interne ; attente possible pour la personne. */
  en_attente?: 0 | 1; attente_motif?: MotifAttente | null; attente_depuis?: string | null; attente_commentaire?: string | null; attente_possible?: 0 | 1;
  /** 0.23.0 (point 4 ; OUV-09) : signature du responsable du local (service et intervenant ; jamais le demandeur). */
  signature?: SignatureEtat | null;
  /** 0.25.0 (étape 21 A, point 1 ; EXT-01) : prestataire de la tâche (seul), référence et coûts en centimes (service seulement). */
  prestataire_id?: number | null; prestataire_nom?: string | null; prestataire_langue?: 'fr' | 'nl' | null; prestataire_actif?: 0 | 1 | null;
  prestation_reference?: string | null; cout_prevu_cents?: number | null; cout_reel_cents?: number | null;
}
/** 0.23.0 (point 2 ; OUV-05) : motif d'attente (liste « motif_attente » de l'entité). */
export interface MotifAttente { id: number; code: string; libelle_fr: string; libelle_nl: string }
export const COULEUR_TACHE: Record<EtatTache, string> = { a_faire: 'default', en_cours: 'processing', terminee: 'success', annulee: 'error' };

/** 0.22.0 (point 4, OUV-01) : vue de « Ma journée » (GET /api/taches?vue=…). */
export type VueJournee = 'jour' | 'a_venir' | 'en_retard';

/** 0.22.0 (point 4, OUV-01) : une tâche de l'ouvrier ou de son équipe, telle que la liste les rend. */
export interface TacheJournee {
  id: number; demande_id: number; demande_numero: string; demande_etat: Etat; rang: number; titre: string; etat: EtatTache;
  date_prevue: string | null; heure_debut: string | null; duree_estimee_min: number | null; debut_reel: string | null; fin_reelle: string | null;
  priorite: string | null; danger: 0 | 1; categorie_libelle_fr: string | null; categorie_libelle_nl: string | null; lieu_chemin: Etape[];
  equipe_id: number | null; equipe_nom_fr: string | null; equipe_nom_nl: string | null; ouvriers: { id: number; prenom: string; nom: string }[];
  a_moi: 0 | 1; actions: EtatTache[]; en_pause: 0 | 1; duree_travail_min: number | null;
  /** 0.23.0 (point 2 ; OUV-05). */
  en_attente?: 0 | 1; attente_motif?: MotifAttente | null;
}

/** 0.22.0 (point 4, OUV-02) : fiche d'intervention (GET /api/taches/:id/intervention). */
export interface Intervention {
  tache: TacheJournee & {
    /** 0.36.0 (point 5 ; PRE-04) : liste de contrôle copiée du plan préventif, réponses et totaux. */
    controles?: BilanControles;
    consignes: string | null; lieu_enlevement?: string | null; corps_metier_libelle_fr: string | null; corps_metier_libelle_nl: string | null;
    /** 0.23.0 (point 1 ; OUV-04) : compte rendu ; compte_rendu_service = 1 : corrigé par le service (sans son nom). */
    compte_rendu: string | null; compte_rendu_le: string | null; compte_rendu_service: 0 | 1; compte_rendu_modifiable: 0 | 1;
    /** 0.23.0 (point 2 ; OUV-05) : attente de la tâche et motifs proposés. */
    en_attente: 0 | 1; attente_motif: MotifAttente | null; attente_depuis: string | null; attente_commentaire: string | null;
    attente_possible: 0 | 1; motifs_attente: MotifAttente[];
    /** 0.23.0 (point 3 ; OUV-10) : équipes et membres entre lesquels le chef d'équipe répartit la tâche ; null sinon. */
    repartition?: { equipes: { id: number; code: string; nom_fr: string; nom_nl: string }[]; membres: { id: number; prenom: string; nom: string }[] } | null;
    /** 0.23.0 (point 4 ; OUV-09) : signature exigée, donnée, signataire, possible. */
    signature?: SignatureEtat | null;
  };
  demande: {
    id: number; numero: string; etat: Etat; priorite: string | null; danger: 0 | 1;
    categorie_libelle_fr: string | null; categorie_libelle_nl: string | null; description: string; consignes: string | null;
    date_souhaitee: string | null; creneau: string | null; lieu_chemin: Etape[]; photo_lieu: PhotoLieu | null;
    acces: { lieu_id: number; code: string; nom_fr: string; nom_nl: string; texte: string; du_lieu: 0 | 1 } | null;
    pieces: { id: number; nom: string; type: string; octets: number; created_at: string }[];
    demandeur: { id: number; prenom: string; nom: string; email: string | null; telephone: string | null } | null;
    beneficiaire: { prenom?: string; nom?: string; telephone?: string | null; texte?: string } | null;
    /** 0.32.0 (étape 26 bis) : mise en place d'une demande de logistique de réservation ; null sinon. */
    mise_en_place?: {
      reservation_id: number; reservation_numero: string; salle_id: number; configuration_id: number; nombre: number;
      configuration_libelle_fr: string; configuration_libelle_nl: string; consigne_fr: string | null; consigne_nl: string | null;
      has_plan: number; plan_at: string | null; installations: { id: number; code: string; libelle_fr: string; libelle_nl: string }[];
      /** 0.33.0 (point 2) : écran et ordinateur demandés au service informatique ; point 4 : ajustement du demandeur. */
      informatique?: 0 | 1; ajustement?: import('./reservations').Ajustement | null;
    } | null;
  };
}

/** Pièce jointe d'une demande ou du brouillon (0.8.0, DEM-09) ; le fichier se lit par /api/pieces/:id/fichier. */
/** Ce que la personne peut faire du fil d'une demande (0.15.0) : lire, écrire, écrire une note interne (service). */
export interface DroitsFil { lecture: 0 | 1; ecriture: 0 | 1; interne: 0 | 1 }

/**
 * Message du fil d'une demande (0.15.0, SUI-04) : auteur « demandeur », « beneficiaire » ou « service » ; le nom d'un
 * agent du service n'est rendu qu'au service (SUI-07) ; interne = 1 : note du service, jamais rendue au demandeur.
 */
export interface Message {
  id: number; demande_id: number; auteur: 'demandeur' | 'beneficiaire' | 'service'; interne: 0 | 1; texte: string | null;
  langue: 'fr' | 'nl'; created_at: string; auteur_prenom: string | null; auteur_nom: string | null; canal?: string;
  de_moi: 0 | 1; non_lu: 0 | 1; pieces: Piece[];
  /** 0.15.0 (point 3, GES-08) : collègues mentionnés dans une note interne ; rendus au service seulement. */
  mentions: PersonneMentionnee[];
}

/** Modèle de réponse au demandeur (0.15.0, point 4 ; GES-09) : titre et texte en FR et en NL, réglés par le responsable. */
export interface ModeleReponse {
  id: number; entite_id: number; code: string | null; titre_fr: string; titre_nl: string; texte_fr: string; texte_nl: string; ordre: number;
  is_active: 0 | 1; motif_desactivation: string | null; created_at: string; updated_at: string; trace?: import('./referentiel').Trace;
}

/**
 * Texte d'un modèle prêt à insérer (0.15.0, point 4) : dans la langue du demandeur (celle de sa demande), variables
 * remplacées ({numero}, {lieu}, {etat}, {prenom}) ; un prénom inconnu ne laisse pas « Bonjour , ».
 * libelleEtat : libellé de l'état vu par le demandeur quand l'entité n'en a pas rendu (traduction de l'écran).
 */
export function texteModele(m: ModeleReponse, d: Demande, libelleEtat: (etat: Etat, lang: 'fr' | 'nl') => string): string {
  const lang = d.langue === 'nl' ? 'nl' : 'fr';
  const valeurs: Record<string, string> = {
    numero: d.numero,
    lieu: (lang === 'nl' ? d.lieu_nom_nl : d.lieu_nom_fr) || d.lieu_code || '',
    etat: (lang === 'nl' ? d.etat_libelle_nl : d.etat_libelle_fr) || libelleEtat(d.etat, lang),
    prenom: d.demandeur_prenom || '',
  };
  return (lang === 'nl' ? m.texte_nl : m.texte_fr).replace(/\{(numero|lieu|etat|prenom)\}/g, (_, k: string) => valeurs[k])
    .replace(/ +,/g, ',').replace(/ +\n/g, '\n');
}

/** Collègue du service mentionnable ou mentionné (0.15.0, point 3). */
export interface PersonneMentionnee { user_id: number; prenom: string; nom: string }

export interface Piece {
  id: number; entite_id: number; demande_id: number | null; auteur_id: number; nom: string;
  type: 'image/jpeg' | 'image/png' | 'application/pdf'; octets: number; largeur: number | null; hauteur: number | null;
  canal: string; created_at: string; brouillon: 0 | 1;
  /** Droit de la personne de retirer la pièce (DV-84), calculé par le serveur ; confort d'affichage. */
  peut_retirer?: 0 | 1;
}

/** Plafonds de l'entité pour les pièces jointes (Réglages de l'entité, DV-83). */
export interface PlafondsPieces { nombre: number; octets: number; types: string[] }

/** Adresse du fichier d'une pièce (cookie de session ; téléchargement en pièce jointe, aperçu par une balise image). */
export const fichierPiece = (id: number) => `/api/pieces/${id}/fichier`;

/** Taille lisible : « 850 ko », « 2,4 Mo ». */
export function taille(octets: number, lang: 'fr' | 'nl'): string {
  if (octets < 1024 * 1024) return `${Math.max(1, Math.round(octets / 1024))} ${lang === 'nl' ? 'kB' : 'ko'}`;
  return `${(octets / (1024 * 1024)).toFixed(1).replace('.', ',')} ${lang === 'nl' ? 'MB' : 'Mo'}`;
}

/** Réponse à une question de la catégorie, avec le texte de la question et de la réponse au moment du dépôt. */
export interface ReponseDemande { question_id: number; question_fr: string; question_nl: string; valeur: string; reponse_fr: string; reponse_nl: string }

/** Demande ouverte du même bâtiment, vue avant l'envoi (DEM-04, 0.7.0) : sans le nom du demandeur. */
/** Photo de l'endroit (0.13.0, DV-101) : du lieu choisi (du_lieu = 1) ou du plus proche lieu au-dessus ; service technique seulement. */
export interface PhotoLieu { lieu_id: number; nature: string; code: string; nom_fr: string; nom_nl: string; photo_at: string | null; du_lieu: 0 | 1 }

export interface DemandeVoisine {
  id: number; numero: string; etat: Etat; danger: 0 | 1; created_at: string;
  lieu_id: number; lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string;
  categorie_id: number; categorie_libelle_fr: string; categorie_libelle_nl: string; categorie_icone: string;
  extrait: string; meme_lieu: 0 | 1; propre: 0 | 1; suivie: 0 | 1;
  /** 0.21.5 (R6) : même catégorie que celle choisie ; proche = même local ou même catégorie. */
  meme_categorie?: 0 | 1; proche?: 0 | 1;
  /** 0.35.0 (point 2 ; M-14) : même équipement que celui choisi, en tête. */
  meme_equipement?: 0 | 1;
}

export interface Voisines {
  batiment: { id: number; nature: string; code: string; nom_fr: string; nom_nl: string };
  total: number;
  /** 0.21.5 (R6) : nombre de demandes au même local ou de la même catégorie (en tête de « demandes »). */
  proches?: number;
  /** 0.35.0 : nombre de demandes ouvertes sur le même équipement. */
  meme_equipement?: number;
  demandes: DemandeVoisine[];
}

/** Lieu proposé d'office (profil) ou choisi : identifiant et chemin de la racine au lieu. */
export interface LieuChoisi { id: number; code: string; nom_fr: string; nom_nl: string; chemin: Etape[]; source?: 'habituel' | 'derniere_demande' }

/** Chemin lisible d'un lieu : « Site › Bâtiment › Local » dans la langue de l'écran. */
export function cheminTexte(chemin: Etape[], lang: 'fr' | 'nl'): string {
  return chemin.map((e) => (lang === 'nl' ? e.nom_nl : e.nom_fr) || e.code).join(' › ');
}

/** Date et heure de dépôt (UTC en base) à l'heure du poste : « 26/10/2026 14:05 ». */
export function dateDepot(sql: string): string {
  return dayjs(`${sql.replace(' ', 'T')}Z`).format('DD/MM/YYYY HH:mm');
}

/** Échéance annoncée : « mardi 10 novembre », ou null pour une date à convenir ou un délai incalculable. */
export function finAnnoncee(d: DelaiAnnonce | null, lang: 'fr' | 'nl'): string | null {
  if (!d || d.date_convenue || !d.fin_le) return null;
  return dayjs(d.fin_le.utc).locale(lang).format('dddd D MMMM YYYY');
}

/** Bénéficiaire lisible : « Hélène Dupré » ou le texte saisi ; null s'il n'y en a pas. */
export const beneficiaireTexte = (d: Demande): string | null => (d.beneficiaire_id && d.beneficiaire_nom
  ? `${d.beneficiaire_prenom || ''} ${d.beneficiaire_nom}`.trim() : d.beneficiaire_texte || null);

/** Date souhaitée lisible : « vendredi 6 novembre 2026 ». */
export const dateSouhaitee = (iso: string, lang: 'fr' | 'nl') => dayjs(iso).locale(lang).format('dddd D MMMM YYYY');

/** Lien « tel: » d'un numéro saisi librement (espaces, points, barres retirés). */
export const lienTel = (n: string) => `tel:${n.replace(/[^+0-9]/g, '')}`;

/** Début d'un texte, pour les listes. */
export const extrait = (s: string, n = 90) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Longueur minimale de la description, comptée sans les espaces autour (même règle que le serveur, DV-37). */
export const DESCRIPTION_MIN = 10;
