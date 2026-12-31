/**
 * Tâches d'une demande d'intervention, ou ordres de travail (version 0.20.0, étape 16, point 1 ; cahier des charges
 * CYC-03, GES-04 ; décision DV-160).
 *   1. Une demande porte zéro, une ou plusieurs tâches, numérotées dans la demande (rang 1, 2, 3…, jamais réutilisé).
 *      Chaque tâche a un titre (3 à 200 caractères), des consignes à l'ouvrier (2 000 au plus), un corps de métier
 *      (liste « corps_metier » de l'entité ; proposé par celui de la demande), une durée estimée (15 minutes à 7 jours,
 *      comme à la qualification), un lieu d'enlèvement du matériel (0.33.0, 200 caractères au plus, imprimé sur le
 *      bon de travail ; texte jamais au journal), une échéance « prête pour » sans heure imposée et un nombre d'ouvriers
 *      prévus (0.33.0, point 3 ; une échéance changée peut être signalée de nouveau, services/avis.js règle 16) et un état : à faire, en cours, terminée, annulée (motif obligatoire,
 *      TACHE_MOTIF_REQUIS). L'affectation à un ouvrier, à plusieurs ou à une équipe vient au point 2 ; les heures
 *      réalisées, avec le pointage (étape 18).
 *   2. Droits : lecture « demandes:entite » (service technique) ; écriture « demandes:traiter » (gestionnaire,
 *      responsable). Cloison : la demande doit être de l'entité active (404 inconnue, 403 autre entité, SEC-01). Le
 *      demandeur ne lit jamais les tâches (travail interne au service).
 *   3. États de la demande où les tâches se modifient : reçue par le service et pas encore « Travaux terminés » (à
 *      qualifier, rouverte, qualifiée, planifiée, en cours, en attente, confiée à une entreprise) ; sinon 409
 *      TACHES_FIGEES. Après « Travaux terminés », on repasse la demande « En cours » (passage avec commentaire) pour
 *      rouvrir ou ajouter une tâche.
 *   4. Passages d'une tâche : à faire → en cours, terminée, annulée ; en cours → à faire, terminée, annulée ; terminée ou
 *      annulée → à faire (rouvrir). Tout autre passage : 409 TACHE_PASSAGE_INTERDIT. Annuler exige un motif (500
 *      caractères), gardé sur la tâche et jamais au journal (DV-116).
 *   5. Effet sur la demande, par la table des passages seulement (services/cycle.js, passageAuto) : une tâche qui démarre
 *      fait passer la demande « En cours » si le passage existe depuis son état (qualifiée, en attente…) ; quand la
 *      dernière tâche ouverte se termine ou s'annule et qu'au moins une tâche est terminée, la demande passe « Travaux
 *      terminés » si le passage existe (qualifiée, planifiée, en cours ; rouverte et en attente depuis la 0.21.3). Une demande
 *      sans tâche garde le passage manuel.
 *   6. « Travaux terminés » demandé à la main pendant qu'une tâche est à faire ou en cours : 409 TACHES_OUVERTES.
 *   6 bis. 0.21.3 (CYC-03, DV-181) : sur une demande « À qualifier », une tâche se crée et se prépare, mais ne démarre ni ne
 *      se termine (409 DEMANDE_A_QUALIFIER) ; « Rouverte » et « En attente » passent « Travaux terminés » comme « En cours ».
 *   7. Une demande qui se ferme (annulée, refusée, regroupée, refusée par le valideur) annule ses tâches encore
 *      ouvertes ; la tâche garde l'état de la demande qui l'a annulée (annulation_auto).
 *   8. Journal : création (titre en longueur seulement, corps de métier, durée), champs changés (changements(), sans
 *      les textes), passage d'une tâche (de, vers, motif donné 0 ou 1), annulations automatiques ; numéro de la demande
 *      et rang de la tâche à chaque ligne.
 *   9. Aucune suppression (CYC-05) : une tâche s'annule.
 *  10. Affectation (point 2 ; PLA-01, DV-161) : une tâche ouverte se confie à une équipe active de l'entité, ou à un à dix
 *      ouvriers (comptes actifs qui ont, dans l'entité, un rôle portant « interventions:realiser »), jamais aux deux à la
 *      fois (409 AFFECTATION_DOUBLE, OUVRIER_INVALIDE, EQUIPE_INVALIDE) ; date prévue et heure de début (heure de
 *      Bruxelles ; une heure demande une date, 409 HEURE_SANS_DATE) ; la durée estimée peut s'y préciser. Une date nouvelle
 *      n'est jamais dans le passé (409 DATE_PASSEE) ; une date déjà notée se garde. L'affectation envoyée remplace la
 *      précédente en entier ; tout vide la retire. Journal : champs changés, avec les identifiants (nommés à la lecture).
 *  11. Effet sur la demande (DV-161, qui remplace DV-118 pour « Planifiée ») : par la table des passages (via
 *      « affecter »), une demande « Qualifiée » dont une tâche ouverte a une date passe « Planifiée » ; une demande
 *      « Planifiée » dont plus aucune tâche ouverte n'a de date revient « Qualifiée ». Le demandeur lit la première date
 *      prévue des tâches ouvertes (intervention_prevue_le), jamais le nom des ouvriers.
 *  12. Suggestion d'affectation (point 3 ; PLA-02, DV-162) : pour une tâche et un jour (celui de la tâche, sinon
 *      aujourd'hui), les ouvriers de l'entité avec leur corps de métier, leurs compétences et leurs équipes ; disponible
 *      si le jour est travaillé pour eux : une équipe à horaire propre a un créneau ce jour-là (jours fériés et fermetures
 *      de l'entité sans effet, DV-28), ou l'ouvrier suit l'horaire de l'entité (sans équipe, ou une équipe qui le suit) et
 *      le jour est ouvré (horaire, jours fériés, congés, fermetures) ; charge planifiée : durées estimées des tâches
 *      ouvertes datées de ce jour qui lui sont confiées, directement ou par une de ses équipes (la tâche elle-même
 *      exclue). Ordre : même corps de métier que la tâche, disponible, charge croissante, nom. Filtre facultatif par
 *      compétence. Rien n'est écrit ; le gestionnaire choisit. Depuis la 0.21.0 (point 2, PLA-04) : une indisponibilité de
 *      la journée rend l'ouvrier non disponible ; une demi-journée est rendue (indisponible : 'matin' ou 'apres_midi')
 *      sans changer la disponibilité ; jamais le motif. Depuis la 0.21.0 (point 4, PLA-06), l'affectation rend aussi les
 *      conflits du jour (services/planning.js, règle 8), sans bloquer.
 *  13. Heures réelles (0.21.0, point 1 ; R5 de la recette de la 0.20.0, DV-164), en UTC : « Démarrer » note l'heure de
 *      début ; « Terminer » une tâche en cours note l'heure de fin (une tâche démarrée avant la 0.21.0 reste sans heure de
 *      début) ; « Terminer » une tâche à faire exige l'heure de début et l'heure de fin (debut, fin), pour un encodage après
 *      coup : fin après début (409 TACHE_FIN_AVANT_DEBUT), ni l'une ni l'autre dans le futur (409 TACHE_HEURE_FUTURE,
 *      une minute de tolérance pour l'horloge du poste), les deux ou aucune (409 TACHE_HEURES_REQUISES) ; debut et fin
 *      sont refusés pour tout autre passage (409 TACHE_HEURES_INUTILES). Remettre à faire une tâche en cours efface le
 *      début ; rouvrir une tâche terminée ou annulée efface les deux heures ; une annulation les garde. Lues par le service,
 *      l'API et le MCP (debut_reel, fin_reelle) ; nommées au journal du passage, jamais de texte libre. Base des heures
 *      réalisées de l'ouvrier (étape 18) et des statistiques (étape 36).
 *  14. Date prévue annoncée au demandeur et mention de son changement (0.21.0, point 5 ; SUI-03) : voir suivreDate().
 *  15. Interventions (0.22.0, étape 18, point 1 ; OUV-01, OUV-02, OUV-03, E-55, DV-209). Intervenant d'une tâche : l'ouvrier
 *      à qui elle est confiée, directement ou par une équipe dont il est membre (rôle portant « interventions:realiser »
 *      dans l'entité active) ; et le chef d'une équipe active (« equipes:diriger ») pour les tâches confiées à son équipe
 *      ou à un de ses membres. Le service technique (« demandes:entite ») lit toutes les tâches de l'entité.
 *      - GET /api/taches : vue « jour » (tâches du jour non annulées, et tâches en cours), « a_venir » (à faire, datées plus
 *        tard ou sans date), « en_retard » (à faire, datées avant aujourd'hui), « toutes » (ouvertes) ; jour de Bruxelles ;
 *        filtre ouvrier_id (soi-même, un membre de ses équipes pour le chef, tout ouvrier pour le service ; sinon 404).
 *      - GET /api/taches/:id/intervention : fiche limitée (OUV-02) : la tâche, la demande (numéro, priorité, danger,
 *        catégorie, lieu et sa photo, description, consignes, date souhaitée, créneau, pièces jointes du demandeur), le
 *        contact du demandeur (nom et adresse électronique) ; jamais le fil, les notes internes, le motif de la priorité,
 *        les autres tâches. Autre entité 403 ; tâche de l'entité qui ne lui revient pas 404.
 *      - Passage : l'intervenant démarre (en_cours) ou termine (terminee) une tâche qui lui revient, mêmes règles qu'au
 *        service (heures, « À qualifier », passages automatiques de la demande par la table des passages) ; ni
 *        annulation, ni retour à faire, ni réouverture, ni affectation (403). Le chef qui agit sur une tâche qui n'est pas
 *        la sienne est noté au journal « pour » les ouvriers ou l'équipe de la tâche (pour_ouvriers, pour_equipe_id).
 *  16. Pause, reprise et correction des heures (0.22.0, étape 18, point 2 ; OUV-03, DV-210). Par l'intervenant (règle 15)
 *      ou le service (« demandes:traiter ») :
 *      - Pause d'une tâche en cours (une pause ouverte à la fois, 409 TACHE_PAS_EN_COURS, TACHE_DEJA_EN_PAUSE) ; reprise
 *        (409 TACHE_PAS_EN_PAUSE). La tâche reste « en cours », dite « en pause » (en_pause). Terminer ou annuler ferme la
 *        pause ouverte ; remettre à faire ou rouvrir efface les pauses avec les heures. Temps travaillé (duree_travail_min)
 *        : de début à fin (ou maintenant pour une tâche en cours), pauses retirées.
 *      - Correction des heures réelles (début ; et fin d'une tâche terminée) : mêmes contrôles qu'au passage (fin après
 *        début, rien dans le futur), les pauses restent dans les heures (409 TACHE_PAUSE_HORS_HEURES) ; tâche en cours ou
 *        terminée seulement (409 TACHE_HEURES_ETAT). L'intervenant corrige le jour même seulement (jour de Bruxelles de la
 *        fin, ou du début d'une tâche en cours ; sinon 403 HEURES_JOUR_MEME) ; le service sans limite. Journal : heures
 *        avant et après, « pour » comme au passage. Les pauses ne se corrigent pas.
 *  17. Avis à l'ouvrier (0.22.0, étape 18, point 3 ; OUV-13, M-05) : à l'affectation, les personnes nouvelles (ouvriers,
 *      membres et chef de l'équipe) reçoivent « tâche confiée », celles qui ne l'ont plus « retirée », les autres
 *      « modifiée » quand la date ou l'heure change ; une tâche annulée, à la main ou par la fermeture de sa demande,
 *      prévient ses personnes. Cloche et courriel (services/avis.js, tache) ; jamais l'auteur de l'action.
 *  18. Compte rendu (0.23.0, étape 19, point 1 ; OUV-04, CLO-01) : texte libre facultatif de 2 000 caractères au plus sur la
 *      tâche, écrit ou dicté par l'intervenant (règle 15) ; vide le retire. L'intervenant l'écrit sur une tâche à faire ou en
 *      cours, et sur une tâche terminée le jour même (jour de Bruxelles de la fin ; sinon 403 COMPTE_RENDU_JOUR_MEME) ; le
 *      service (« demandes:traiter ») le lit et le corrige à tout moment. Jamais sur une tâche annulée (409 TACHE_FERMEE) ni
 *      sur une demande fermée (409 COMPTE_RENDU_FIGE). Il peut aussi partir avec « Terminer » (compte_rendu du passage vers
 *      terminee ; 409 TACHE_COMPTE_RENDU_INUTILE avec un autre passage). La tâche garde qui l'a écrit en dernier, quand, et s'il
 *      agissait comme service (compte_rendu_service : « corrigé par le service » sur la fiche d'intervention). Lu par le
 *      service et l'intervenant seulement : jamais par le demandeur, ni dans une notification, un courriel ou la GRC ; le
 *      journal note sa longueur (0 : retiré), jamais le texte, avec « pour » comme au passage.
 *  19. Mise en attente (0.23.0, étape 19, point 2 ; OUV-05) : l'intervenant (règle 15) ou le service met une tâche ouverte
 *      en attente avec un motif de la liste « motif_attente » de l'entité (valeur active) et un commentaire facultatif
 *      (500 caractères, lu par le service et l'intervenant, jamais par le demandeur ni au journal), sur une demande
 *      qualifiée, planifiée, en cours ou déjà en attente (409 ATTENTE_IMPOSSIBLE ; « À qualifier » : DEMANDE_A_QUALIFIER) ;
 *      une seule fois (409 TACHE_DEJA_EN_ATTENTE). Une tâche en cours garde une pause ouverte pendant l'attente : le temps
 *      d'attente n'est pas du travail (règle 16). La demande passe « En attente » avec le même motif, faite pour
 *      l'intervenant (passage de la table, cycle.passageAuto avec motif : suspension du délai selon le motif, avis au
 *      demandeur par le changement d'état) ; le gestionnaire et le responsable reçoivent « tache.attente » (cloche,
 *      courriel ; jamais l'auteur). Reprise (fin-attente) par l'intervenant ou le service : la tâche reprend (pause
 *      fermée) ; si plus aucune tâche de la demande n'attend, la demande quitte « En attente » (« En cours » si la tâche est
 *      en cours, sinon « Qualifiée » puis « Planifiée » selon les dates). Tant que la tâche attend, l'intervenant ne la
 *      démarre, ne la met en pause ni ne la termine (409 TACHE_EN_ATTENTE) ; un passage par le service lève son attente.
 *      Une demande qui quitte « En attente » par un autre chemin (gestionnaire) lève l'attente de toutes ses tâches.
 *      Journal : tache.attente (motif_id, commentaire_donne, « pour ») et tache.fin_attente.
 *  20. Demande signalée sur place (0.23.0, étape 19, point 3 ; OUV-08) : l'intervenant d'une tâche non annulée (ou le
 *      service) crée une demande pour un autre problème vu sur place ; elle est la sienne (demandeur), part du lieu de
 *      l'intervention (ou d'un autre lieu de l'entité), passe par services/demandes.js et son circuit (validation du chef
 *      de service selon la catégorie, avis au service), garde la tâche d'origine (origine_tache_id, lue par le service)
 *      et ne touche jamais au brouillon du formulaire de son auteur. Réglage de l'entité « demandes.terrain_qualifiee » :
 *      « qualifiee » qualifie d'office la demande arrivée « À qualifier » à la priorité proposée (journal auto = terrain)
 *      et confie à son auteur une tâche du jour (titre : début de la description), qui la fait passer « Planifiée ».
 *  21. Répartition par le chef d'équipe (0.23.0, étape 19, point 3 ; OUV-10) : le chef (« equipes:diriger ») affecte et
 *      déplace (date, heure) les tâches ouvertes de ses équipes actives (confiées à l'une d'elles ou à un de leurs
 *      membres), par la même affectation que le service (règles 10, 11, 17), entre les membres de ses équipes, lui-même ou
 *      une de ses équipes ; jamais « personne » (409 AFFECTATION_REQUISE), ni hors de ses équipes (409 OUVRIER_HORS_EQUIPE,
 *      EQUIPE_INVALIDE), ni la durée estimée (gardée) ; une tâche hors de ses équipes : 404.
 *  22. Signature du responsable du local (0.23.0, étape 19, point 4 ; OUV-09) : quand la catégorie de la demande l'exige,
 *      l'intervenant ne termine pas la tâche sans elle (409 SIGNATURE_REQUISE) ; le service technique n'est pas bloqué.
 *      Dépôt, lecture et fichier dans services/signatures-taches.js.
 *  23. Intervenant montré au demandeur (0.23.0, point 4 ; SUI-07) : réglage de l'entité « demandes.intervenant_montre »
 *      (« equipe » par défaut : nom de l'équipe ; « prenom » : prénom des ouvriers) ; jamais le nom de famille.
 *  24. Tâche confiée à un prestataire (0.25.0, étape 21 A, point 1 ; EXT-01, EXT-03). Par l'affectation du service
 *      (« demandes:traiter »), une tâche ouverte se confie à un prestataire actif de l'entité (prestataire_id), jamais avec
 *      une équipe ou des ouvriers (409 AFFECTATION_DOUBLE, PRESTATAIRE_INVALIDE ; un prestataire désactivé depuis reste
 *      tant qu'on ne le change pas) ; le chef d'équipe ne confie jamais à un prestataire (403). La date prévue est la date
 *      d'intervention annoncée par le prestataire. Retirer le prestataire efface la référence et les coûts. Référence du bon
 *      de commande ou du marché, coûts prévu et réel, rapports et envoi : services/prestations.js. Effet sur la demande
 *      (via « affecter ») : « Qualifiée » ou « Planifiée » passe « Confiée à une entreprise extérieure » dès qu'une tâche
 *      ouverte est confiée à un prestataire ; quand il n'y en a plus, elle revient « Planifiée » ou « Qualifiée » (règle 11).
 *      Le service termine une tâche à faire confiée à un prestataire sans heures (heures facultatives, mêmes contrôles si
 *      données) ; la tâche n'entre ni dans « Ma journée », ni dans le planning des ouvriers.
 */
const { getDb } = require('../database');
const horloge = require('../horloge');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { avecTrace } = require('./trace');
const listes = require('./listes-valeurs');
const { porteurs } = require('./equipes');

/** Jour à Bruxelles, « AAAA-MM-JJ ». */
const jourBruxelles = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(date);

const ETATS = ['a_faire', 'en_cours', 'terminee', 'annulee'];
const OUVERTS = ['a_faire', 'en_cours'];
/** Règle 3 : états de la demande où ses tâches se modifient. */
const DEMANDE_MODIFIABLE = ['a_qualifier', 'rouverte', 'qualifiee', 'planifiee', 'en_cours', 'en_attente', 'externe'];
/** Règle 4 : passages permis d'une tâche. */
const PASSAGES = {
  a_faire: ['en_cours', 'terminee', 'annulee'],
  en_cours: ['a_faire', 'terminee', 'annulee'],
  terminee: ['a_faire'],
  annulee: ['a_faire'],
};

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const versSql = (date) => date.toISOString().replace('T', ' ').slice(0, 19);

function entiteActive(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  return user.entiteId;
}
function lecteur(user) {
  entiteActive(user);
  if (!peut(user, 'demandes:entite')) throw new AppError(403, 'FORBIDDEN');
}

/** Règle 15 : tâches confiées à la personne, directement ou par une équipe dont elle est membre (constantes et « ? »). */
const A_LUI = `(t.id IN (SELECT tache_id FROM tache_ouvriers WHERE user_id = ?) OR t.equipe_id IN (SELECT equipe_id FROM equipe_membres WHERE user_id = ?))`;
/** Règle 15 : tâches des équipes actives que la personne dirige, ou de leurs membres. */
const DE_SES_EQUIPES = `(t.equipe_id IN (SELECT id FROM equipes WHERE chef_id = ? AND is_active = 1)
  OR t.id IN (SELECT o.tache_id FROM tache_ouvriers o JOIN equipe_membres m ON m.user_id = o.user_id JOIN equipes e ON e.id = m.equipe_id
    WHERE e.chef_id = ? AND e.is_active = 1))`;

/** Règle 15 : portée de la personne : null (service, toute l'entité) ou une clause ; 403 sans aucun droit. */
function portee(user) {
  entiteActive(user);
  if (peut(user, 'demandes:entite')) return null;
  if (!peut(user, 'interventions:realiser') && !peut(user, 'equipes:diriger')) throw new AppError(403, 'FORBIDDEN');
  const parts = [A_LUI];
  const params = [user.id, user.id];
  if (peut(user, 'equipes:diriger')) { parts.push(DE_SES_EQUIPES); params.push(user.id, user.id); }
  return { sql: `(${parts.join(' OR ')})`, params };
}

/** Règle 15 : la tâche est-elle confiée à la personne (directement ou par son équipe) ? */
function estALui(user, tacheId) {
  const sql = A_LUI;
  return !!getDb().prepare(`SELECT 1 FROM demande_taches t WHERE t.id = ? AND ${sql}`).get(tacheId, user.id, user.id);
}

/** Règle 15 : la tâche revient-elle à la personne (à elle, ou à une de ses équipes pour un chef) ? */
function intervenant(user, tacheId) {
  const p = portee(user);
  if (!p) return false;
  const { sql } = p;
  return !!getDb().prepare(`SELECT 1 FROM demande_taches t WHERE t.id = ? AND ${sql}`).get(tacheId, ...p.params);
}

/** Règle 15 : la personne intervient-elle sur une tâche non annulée de la demande (pièces jointes du demandeur) ? */
function intervientSur(user, demandeId) {
  let p;
  try { p = portee(user); } catch (e) { return false; }
  if (!p) return false;
  const { sql } = p;
  return !!getDb().prepare(`SELECT 1 FROM demande_taches t WHERE t.demande_id = ? AND t.etat <> 'annulee' AND ${sql}`).get(demandeId, ...p.params);
}
function gestion(user) {
  entiteActive(user);
  if (!peut(user, 'demandes:traiter')) throw new AppError(403, 'FORBIDDEN');
}

/**
 * Règles 15 et 16 : la personne agit-elle sur cette tâche, comme service (« demandes:traiter ») ou comme intervenant ?
 * Rend la tâche, sa demande, parIntervenant et le « pour » du journal. Service en lecture seule : 403 ; tâche de l'entité
 * qui ne revient pas à l'intervenant : 404 ; autre entité : 403.
 */
function controlerIntervenant(user, id) {
  entiteActive(user);
  const t = load(user, id);
  let parIntervenant = false;
  if (!peut(user, 'demandes:traiter')) {
    if (!intervenant(user, t.id)) throw new AppError(peut(user, 'demandes:entite') ? 403 : 404, peut(user, 'demandes:entite') ? 'FORBIDDEN' : 'NOT_FOUND');
    parIntervenant = true;
  }
  const d = demandeDe(user, t.demande_id);
  const pour = parIntervenant && !estALui(user, t.id)
    ? { pour_ouvriers: ouvriersDe(t.id).map((o) => o.id), ...(t.equipe_id ? { pour_equipe_id: t.equipe_id } : {}) } : {};
  return { t, d, parIntervenant, pour };
}

/** Demande de l'entité active (404, 403). */
function demandeDe(user, demandeId) {
  const d = getDb().prepare('SELECT id, entite_id, numero, etat, corps_metier_id FROM demandes WHERE id = ?').get(demandeId);
  if (!d) throw new AppError(404, 'NOT_FOUND');
  if (d.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  return d;
}
function modifiable(d) {
  if (!DEMANDE_MODIFIABLE.includes(d.etat)) throw new AppError(409, 'TACHES_FIGEES', { etat: d.etat });
}

const COLUMNS = `t.id, t.demande_id, t.entite_id, t.rang, t.titre, t.consignes, t.lieu_enlevement, t.echeance, t.ouvriers_prevus, t.corps_metier_id, t.duree_estimee_min, t.etat,
  t.motif_annulation, t.annulation_auto, t.etat_depuis, t.debut_reel, t.fin_reelle, t.created_by, t.updated_by, t.created_at, t.updated_at,
  v.code AS corps_metier_code, v.libelle_fr AS corps_metier_libelle_fr, v.libelle_nl AS corps_metier_libelle_nl,
  t.equipe_id, t.date_prevue, t.heure_debut, q.code AS equipe_code, q.nom_fr AS equipe_nom_fr, q.nom_nl AS equipe_nom_nl,
  t.compte_rendu, t.compte_rendu_le, t.compte_rendu_par, t.compte_rendu_service,
  cr.first_name AS compte_rendu_par_prenom, cr.last_name AS compte_rendu_par_nom,
  t.attente_motif_id, t.attente_depuis, t.attente_commentaire, am.code AS attente_motif_code, am.libelle_fr AS attente_motif_libelle_fr,
  am.libelle_nl AS attente_motif_libelle_nl,
  t.prestataire_id, t.prestation_reference, t.cout_prevu_cents, t.cout_reel_cents, pr.nom AS prestataire_nom, pr.langue AS prestataire_langue,
  pr.is_active AS prestataire_actif`;
const FROM = `FROM demande_taches t LEFT JOIN listes_valeurs v ON v.id = t.corps_metier_id LEFT JOIN equipes q ON q.id = t.equipe_id
  LEFT JOIN users cr ON cr.id = t.compte_rendu_par LEFT JOIN listes_valeurs am ON am.id = t.attente_motif_id
  LEFT JOIN prestataires pr ON pr.id = t.prestataire_id`;

/** Ouvriers d'une tâche (règle 10), par nom. */
const ouvriersDe = (tacheId) => getDb().prepare(`SELECT u.id, u.first_name AS prenom, u.last_name AS nom FROM tache_ouvriers o
  JOIN users u ON u.id = o.user_id WHERE o.tache_id = ? ORDER BY u.last_name, u.first_name`).all(tacheId);

function fiche(user, t) {
  const demandeEtat = getDb().prepare('SELECT etat FROM demandes WHERE id = ?').get(t.demande_id)?.etat;
  return { ...avecTrace(user, t), passages: PASSAGES[t.etat], ouvriers: ouvriersDe(t.id), ...temps(t),
    compte_rendu_modifiable: compteRenduModifiable(user, t, demandeEtat), ...attenteDe(user, t, demandeEtat),
    signature: require('./signatures-taches').deTache(user, t) };
}

/** Règle 19 : états de la demande où une tâche se met en attente. */
const ATTENTE_DEPUIS = ['qualifiee', 'planifiee', 'en_cours', 'en_attente'];

/** Règle 19 : attente de la tâche, pour l'écran (en_attente 0 ou 1, motif, depuis ; attente_possible 0 ou 1). */
function attenteDe(user, t, demandeEtat) {
  const enAttente = t.attente_motif_id ? 1 : 0;
  const agit = peut(user, 'demandes:traiter') || peut(user, 'interventions:realiser') || peut(user, 'equipes:diriger');
  return {
    en_attente: enAttente,
    attente_motif: enAttente ? { id: t.attente_motif_id, code: t.attente_motif_code, libelle_fr: t.attente_motif_libelle_fr, libelle_nl: t.attente_motif_libelle_nl } : null,
    attente_depuis: t.attente_depuis || null, attente_commentaire: t.attente_commentaire || null,
    attente_possible: !enAttente && agit && OUVERTS.includes(t.etat) && ATTENTE_DEPUIS.includes(demandeEtat) ? 1 : 0,
  };
}

/** Règle 18 : états fermés de la demande (configuration du cycle de vie). */
const fermee = (etat) => require('./cycle').FERMES.includes(etat);

/** Règle 18 : la personne peut-elle écrire le compte rendu de cette tâche ? 0 ou 1, pour l'écran (le serveur refait tout). */
function compteRenduModifiable(user, t, demandeEtat) {
  if (fermee(demandeEtat) || t.etat === 'annulee') return 0;
  if (peut(user, 'demandes:traiter')) return 1;
  if (!peut(user, 'interventions:realiser') && !peut(user, 'equipes:diriger')) return 0;
  if (t.etat === 'terminee') return t.fin_reelle && jourBruxelles(new Date(instant(t.fin_reelle))) === jourBruxelles() ? 1 : 0;
  return 1;
}

/** Règle 16 : pauses d'une tâche, par début. */
const pausesDe = (tacheId) => getDb().prepare('SELECT id, debut, fin FROM tache_pauses WHERE tache_id = ? ORDER BY debut, id').all(tacheId);
const instant = (sql) => new Date(`${sql.replace(' ', 'T')}Z`).getTime();

/**
 * Règle 16 : pauses, en_pause et temps travaillé en minutes (null sans début, ou terminée sans fin). 0.38.0 (point 0) : pendant le
 * travail, l'heure du moment est prise à la minute entière, comme l'heure de fin proposée à l'écran ; le temps affiché ne recule plus
 * une fois la tâche terminée (« 1 min » puis « 0 min », remarque de la recette de la 0.37.1).
 */
function temps(t, maintenant = new Date()) {
  const pauses = pausesDe(t.id);
  const enPause = t.etat === 'en_cours' && pauses.some((p) => !p.fin) ? 1 : 0;
  let duree = null;
  const fin = t.fin_reelle ? instant(t.fin_reelle) : (t.etat === 'en_cours' ? Math.floor(maintenant.getTime() / 60000) * 60000 : null);
  if (t.debut_reel && fin !== null) {
    const debut = instant(t.debut_reel);
    let ms = Math.max(0, fin - debut);
    for (const p of pauses) {
      const a = Math.max(debut, instant(p.debut));
      const b = Math.min(fin, p.fin ? instant(p.fin) : fin);
      if (b > a) ms -= b - a;
    }
    duree = Math.max(0, Math.round(ms / 60000));
  }
  return { pauses, en_pause: enPause, duree_travail_min: duree };
}

function load(user, id) {
  const t = getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE t.id = ?`).get(id);
  if (!t) throw new AppError(404, 'NOT_FOUND');
  if (t.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  return t;
}

/** Tâches d'une demande, par rang (lecture brute, sans contrôle : appelée par une fonction qui a contrôlé). */
const deDemande = (demandeId) => getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE t.demande_id = ? ORDER BY t.rang`).all(demandeId);

/** Résumé pour la fiche de la demande : nombre de tâches et nombre de tâches ouvertes. */
function compte(demandeId) {
  const r = getDb().prepare(`SELECT COUNT(*) AS total, SUM(CASE WHEN etat IN ('a_faire', 'en_cours') THEN 1 ELSE 0 END) AS ouvertes
    FROM demande_taches WHERE demande_id = ?`).get(demandeId);
  return { total: r.total, ouvertes: r.ouvertes || 0 };
}

function list(user, demandeId) {
  lecteur(user);
  demandeDe(user, demandeId);
  return deDemande(demandeId).map((t) => fiche(user, t));
}

function get(user, id) {
  lecteur(user);
  return fiche(user, load(user, id));
}

/** 0.33.0 (point 3) : une échéance est une date qui existe (le schéma ne contrôle que la forme) ; sinon 400. */
function controlerEcheance(echeance) {
  if (!echeance) return;
  const d = new Date(`${echeance.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== echeance.slice(0, 10)) throw new AppError(400, 'VALIDATION', { champ: 'echeance' });
}

/** Corps de métier : valeur active de la liste de l'entité ; une valeur déjà portée reste admise désactivée. */
function controlerCorps(entiteId, id, actuel) {
  if (id === null || id === undefined) return;
  listes.assertUsable(entiteId, 'corps_metier', id, actuel);
}

function create(user, demandeId, data, channel = 'api') {
  gestion(user);
  const d = demandeDe(user, demandeId);
  modifiable(d);
  // Règle 1 : le corps de métier de la demande est proposé ; une valeur explicite (même null) l'emporte.
  const corps = data.corps_metier_id !== undefined ? data.corps_metier_id : d.corps_metier_id;
  controlerCorps(d.entite_id, corps);
  controlerEcheance(data.echeance);
  const db = getDb();
  const id = db.transaction(() => {
    const rang = (db.prepare('SELECT MAX(rang) AS m FROM demande_taches WHERE demande_id = ?').get(d.id).m || 0) + 1;
    const r = db.prepare(`INSERT INTO demande_taches (demande_id, entite_id, rang, titre, consignes, lieu_enlevement, echeance, ouvriers_prevus, corps_metier_id,
      duree_estimee_min, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(d.id, d.entite_id, rang, data.titre, data.consignes || null,
      data.lieu_enlevement || null, data.echeance || null, data.ouvriers_prevus ?? null, corps ?? null, data.duree_estimee_min ?? null, user.id, user.id);
    logAudit(user.id, 'tache.create', 'tache', r.lastInsertRowid, {
      numero: d.numero, rang, titre_longueur: data.titre.length, consignes_donnees: data.consignes ? 1 : 0, lieu_enlevement_donne: data.lieu_enlevement ? 1 : 0,
      echeance: data.echeance || null, ouvriers_prevus: data.ouvriers_prevus ?? null,
      corps_metier_id: corps ?? null, duree_estimee_min: data.duree_estimee_min ?? null,
    }, channel, d.entite_id);
    return r.lastInsertRowid;
  })();
  return get(user, id);
}

function update(user, id, data, channel = 'api') {
  gestion(user);
  const t = load(user, id);
  const d = demandeDe(user, t.demande_id);
  modifiable(d);
  if (!OUVERTS.includes(t.etat)) throw new AppError(409, 'TACHE_FERMEE', { etat: t.etat });
  if (data.corps_metier_id !== undefined) controlerCorps(d.entite_id, data.corps_metier_id, t.corps_metier_id);
  controlerEcheance(data.echeance);
  const champs = {};
  for (const k of ['titre', 'consignes', 'lieu_enlevement', 'echeance', 'ouvriers_prevus', 'corps_metier_id', 'duree_estimee_min']) {
    if (data[k] === undefined) continue;
    const v = data[k] === '' ? null : data[k];
    if (v !== t[k]) champs[k] = v;
  }
  if (!Object.keys(champs).length) return fiche(user, t);
  const db = getDb();
  db.transaction(() => {
    const sets = Object.keys(champs).map((k) => `${k} = ?`);
    // 0.33.0 (point 3) : une échéance changée peut être signalée de nouveau.
    if (champs.echeance !== undefined) sets.push('echeance_signalee = NULL');
    db.prepare(`UPDATE demande_taches SET ${sets.join(', ')}, updated_by = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(...Object.values(champs), user.id, t.id);
    // Textes jamais au journal (DV-116) : on note qu'ils ont changé ; corps de métier et durée avec leurs valeurs.
    const details = { numero: d.numero, rang: t.rang };
    for (const k of Object.keys(champs)) {
      if (k === 'titre' || k === 'consignes' || k === 'lieu_enlevement') details[`${k}_modifie`] = 1;
      else { details.avant = { ...(details.avant || {}), [k]: t[k] }; details.apres = { ...(details.apres || {}), [k]: champs[k] }; }
    }
    logAudit(user.id, 'tache.update', 'tache', t.id, details, channel, d.entite_id);
  })();
  return get(user, id);
}

/** Règle 15 : passages permis à l'intervenant qui n'a pas « demandes:traiter ». */
const PASSAGES_INTERVENANT = ['en_cours', 'terminee'];

/** Contrôles d'un passage de tâche (règles 2 à 4 ; règle 15 pour l'intervenant), sans rien écrire. */
function controlerPassage(user, id, { etat, motif, debut, fin, compte_rendu: compteRendu }) {
  const { t, d, parIntervenant, pour } = controlerIntervenant(user, id);
  // Règle 18 : un compte rendu ne part qu'avec « Terminer ».
  if (compteRendu !== undefined && etat !== 'terminee') throw new AppError(409, 'TACHE_COMPTE_RENDU_INUTILE');
  if (parIntervenant && !PASSAGES_INTERVENANT.includes(etat)) throw new AppError(403, 'FORBIDDEN');
  // Règle 19 : une tâche en attente reprend d'abord (fin-attente) ; le service, lui, lève l'attente par son passage.
  if (parIntervenant && t.attente_motif_id) throw new AppError(409, 'TACHE_EN_ATTENTE');
  modifiable(d);
  if (!(PASSAGES[t.etat] || []).includes(etat)) throw new AppError(409, 'TACHE_PASSAGE_INTERDIT', { de: t.etat, vers: etat });
  // 0.21.3 (M-01 de l'audit, CYC-03, DV-181) : la qualification vient avant les travaux.
  if (d.etat === 'a_qualifier' && (etat === 'en_cours' || etat === 'terminee')) throw new AppError(409, 'DEMANDE_A_QUALIFIER');
  const m = (motif || '').trim();
  if (etat === 'annulee' && !m) throw new AppError(409, 'TACHE_MOTIF_REQUIS');
  if (etat !== 'annulee' && m) throw new AppError(409, 'TACHE_MOTIF_INUTILE');
  // Règle 22 : signature exigée par la catégorie ; l'intervenant ne termine pas sans elle, le service n'est pas bloqué.
  if (parIntervenant && etat === 'terminee' && require('./signatures-taches').manque(t)) throw new AppError(409, 'SIGNATURE_REQUISE');
  // 0.36.0 (étapes 28 et 29, point 5 ; PRE-04) : liste de contrôle complète avant « Terminée », pour tous.
  if (etat === 'terminee') {
    const manquants = require('./controles-taches').manquants(t.id);
    if (manquants.length) throw new AppError(409, 'CONTROLES_INCOMPLETS', { ordres: manquants });
  }
  return { t, d, motif: m || null, heures: controlerHeures(t, etat, debut, fin), parIntervenant, pour,
    compteRendu: compteRendu === undefined ? undefined : texteCompteRendu(compteRendu) };
}

/** Règle 13 : heures saisies pour terminer une tâche à faire, rendues en UTC « AAAA-MM-JJ HH:MM:SS » ; null sinon. */
function controlerHeures(t, etat, debut, fin) {
  const saisie = debut !== undefined || fin !== undefined;
  if (!(t.etat === 'a_faire' && etat === 'terminee')) {
    if (saisie) throw new AppError(409, 'TACHE_HEURES_INUTILES');
    return null;
  }
  // Règle 24 : une tâche confiée à un prestataire se termine sans heures (le service ne les connaît pas toujours).
  if (t.prestataire_id && !saisie) return { debut: null, fin: null };
  if (!debut || !fin) throw new AppError(409, 'TACHE_HEURES_REQUISES');
  const d0 = new Date(debut);
  const d1 = new Date(fin);
  if (Number.isNaN(d0.getTime()) || Number.isNaN(d1.getTime())) throw new AppError(409, 'TACHE_HEURES_REQUISES');
  if (d0.getTime() > Date.now() + 60000 || d1.getTime() > Date.now() + 60000) throw new AppError(409, 'TACHE_HEURE_FUTURE');
  if (d1.getTime() <= d0.getTime()) throw new AppError(409, 'TACHE_FIN_AVANT_DEBUT');
  return { debut: versSql(d0), fin: versSql(d1) };
}

/**
 * 0.24.0 (étape 20, point 2 ; OUV-07) : un geste fait sans réseau porte son heure (horloge.js). Il ne peut pas précéder
 * le début de la tâche, de sa pause ou de son attente : l'écart viendrait d'une horloge de téléphone fausse ou d'une
 * action rejouée dans le désordre ; le serveur le refuse plutôt que d'écrire une durée négative.
 */
function pasAvant(instant, reference) {
  if (horloge.geste() && reference && instant < reference) {
    throw new AppError(409, 'GESTE_AVANT', { reference }, { fr: "L'heure de ce geste précède le début de la tâche ou de sa pause : vérifiez l'heure du téléphone.",
      nl: 'Het tijdstip van deze handeling ligt vóór het begin van de taak of van haar pauze: controleer het uur van de telefoon.' });
  }
}

/** Règle 13 : heures réelles après le passage. */
function heuresApres(t, etat, heures, maintenant) {
  if (heures) return { debut: heures.debut, fin: heures.fin };
  if (etat === 'en_cours') return { debut: maintenant, fin: null };
  if (etat === 'terminee') return { debut: t.debut_reel, fin: maintenant };
  if (etat === 'a_faire') return { debut: null, fin: null };
  return { debut: t.debut_reel, fin: t.fin_reelle };
}

/** Effet d'un passage, sans l'écrire : première étape de l'annulation par le MCP (API-06). */
function decrirePassage(user, id, data) {
  const { t, d, heures } = controlerPassage(user, id, data);
  const restantes = deDemande(d.id).filter((x) => x.id !== t.id && OUVERTS.includes(x.etat)).length;
  return { action: 'change_etat_tache', demande: { id: d.id, numero: d.numero }, tache: { id: t.id, rang: t.rang }, de: t.etat, vers: data.etat,
    motif: data.motif ? 1 : 0, ...(heures ? { debut_reel: heures.debut, fin_reelle: heures.fin } : {}),
    taches_encore_ouvertes: OUVERTS.includes(data.etat) ? restantes + 1 : restantes };
}

/**
 * Passage d'une tâche (règle 4) et son effet sur la demande (règle 5), dans une seule transaction. Rend la tâche à jour
 * et l'état de la demande après le passage.
 */
function passer(user, id, data, channel = 'api') {
  // Règle 15 : le chef qui agit sur une tâche qui n'est pas la sienne agit « pour » ses ouvriers ou son équipe (pour).
  const { t, d, motif, heures, parIntervenant, pour, compteRendu } = controlerPassage(user, id, data);
  const opts = { parIntervenant };
  const db = getDb();
  const maintenant = versSql(horloge.maintenant());
  if (data.etat === 'terminee' && !heures) pasAvant(maintenant, t.debut_reel);
  const h = heuresApres(t, data.etat, heures, maintenant);
  let demandeVers = null;
  db.transaction(() => {
    db.prepare(`UPDATE demande_taches SET etat = ?, etat_depuis = ?, motif_annulation = ?, annulation_auto = NULL, debut_reel = ?, fin_reelle = ?,
      attente_motif_id = NULL, attente_depuis = NULL, attente_commentaire = NULL, updated_by = ?, updated_at = ? WHERE id = ?`)
      .run(data.etat, maintenant, data.etat === 'annulee' ? motif : null, h.debut, h.fin, user.id, maintenant, t.id);
    // Règle 16 : terminer ou annuler ferme la pause ouverte ; remettre à faire ou rouvrir efface les pauses avec les heures.
    if (data.etat === 'a_faire') db.prepare('DELETE FROM tache_pauses WHERE tache_id = ?').run(t.id);
    else db.prepare('UPDATE tache_pauses SET fin = ? WHERE tache_id = ? AND fin IS NULL').run(maintenant, t.id);
    // Règle 17 (0.22.0) : une tâche annulée à la main prévient ses personnes.
    if (data.etat === 'annulee') avisAnnulation(db, t, d.id, user.id);
    // Règle 13 : heures nommées au journal quand le passage les note (démarrer, terminer).
    const notees = data.etat === 'en_cours' ? { debut_reel: h.debut } : data.etat === 'terminee' ? { debut_reel: h.debut, fin_reelle: h.fin } : {};
    logAudit(user.id, 'tache.etat', 'tache', t.id, { numero: d.numero, rang: t.rang, de: t.etat, vers: data.etat, motif_donne: motif ? 1 : 0, ...notees, ...pour }, channel, d.entite_id);
    // Règle 18 : compte rendu écrit avec « Terminer », dans la même transaction.
    if (compteRendu !== undefined && compteRendu !== (t.compte_rendu ?? null)) ecrireCompteRendu(db, user, t, d, compteRendu, { parIntervenant, pour, channel });
    const cycle = require('./cycle');
    if (data.etat === 'en_cours') demandeVers = cycle.passageAuto(db, user, d.id, 'en_cours', channel, opts);
    else if (!OUVERTS.includes(data.etat)) {
      const toutes = db.prepare('SELECT etat FROM demande_taches WHERE demande_id = ?').all(d.id).map((x) => x.etat);
      if (!toutes.some((e) => OUVERTS.includes(e)) && toutes.includes('terminee')) demandeVers = cycle.passageAuto(db, user, d.id, 'terminee', channel, opts);
    }
    // Règle 11 : une tâche fermée ou rouverte change les dates des tâches ouvertes.
    if (!demandeVers) demandeVers = replanifier(db, user, d.id, channel, opts);
    suivreDate(db, user, d.id, channel);
  })();
  const etat = getDb().prepare('SELECT etat FROM demandes WHERE id = ?').get(d.id).etat;
  const tache = parIntervenant ? intervention(user, id).tache : get(user, id);
  return { ...tache, demande_etat: etat, demande_passage_auto: demandeVers };
}

/**
 * Règle 11 : « Planifiée » si une tâche ouverte a une date, retour à « Qualifiée » sinon, par la table des passages ;
 * dans la transaction de l'appelant. Rend l'état d'arrivée ou null.
 */
function replanifier(db, user, demandeId, channel, { parIntervenant = false } = {}) {
  const datee = db.prepare(`SELECT 1 FROM demande_taches WHERE demande_id = ? AND etat IN ('a_faire', 'en_cours') AND date_prevue IS NOT NULL`).get(demandeId);
  const cycle = require('./cycle');
  // Règle 24 : une tâche ouverte confiée à un prestataire met la demande « Confiée à une entreprise extérieure ».
  const externe = db.prepare(`SELECT 1 FROM demande_taches WHERE demande_id = ? AND etat IN ('a_faire', 'en_cours') AND prestataire_id IS NOT NULL`).get(demandeId);
  if (externe) return cycle.passageAuto(db, user, demandeId, 'externe', channel, { parIntervenant });
  const etat = db.prepare('SELECT etat FROM demandes WHERE id = ?').get(demandeId)?.etat;
  if (etat === 'externe') return cycle.passageAuto(db, user, demandeId, datee ? 'planifiee' : 'qualifiee', channel, { seulementDepuis: 'externe', parIntervenant });
  return datee ? cycle.passageAuto(db, user, demandeId, 'planifiee', channel, { parIntervenant })
    : cycle.passageAuto(db, user, demandeId, 'qualifiee', channel, { seulementDepuis: 'planifiee', parIntervenant });
}

/**
 * Règle 14 (0.21.0, point 5 ; SUI-03) : la date prévue lue par le demandeur (première date des tâches ouvertes) est
 * gardée sur la demande (date_prevue_connue). Quand une date déjà annoncée change, la demande garde la date d'avant et
 * le moment du changement, le journal le note (sans texte) et le demandeur, le bénéficiaire et les personnes qui suivent
 * reçoivent l'avis « demande.date_prevue » (cloche et courriel, jamais le nom des ouvriers). La première date passe par
 * l'avis « Planifiée » ; une date retirée efface la mention (la demande revient « Qualifiée », avec son avis).
 * Dans la transaction de l'appelant (passage d'une tâche, affectation).
 */
function suivreDate(db, user, demandeId, channel) {
  const d = db.prepare('SELECT id, numero, entite_id, date_prevue_connue FROM demandes WHERE id = ?').get(demandeId);
  const nouvelle = interventionPrevue(demandeId);
  const ancienne = d.date_prevue_connue || null;
  if (nouvelle === ancienne) return null;
  if (ancienne && nouvelle) {
    db.prepare(`UPDATE demandes SET date_prevue_connue = ?, date_prevue_avant = ?, date_prevue_modifiee_le = ? WHERE id = ?`)
      .run(nouvelle, ancienne, versSql(new Date()), d.id);
    logAudit(user.id, 'demande.date_prevue', 'demande', d.id, { numero: d.numero, avant: { date_prevue: ancienne }, apres: { date_prevue: nouvelle } }, channel, d.entite_id);
    require('./avis').datePrevue(db, { demandeId: d.id, auteurId: user.id });
    return 'modifiee';
  }
  db.prepare('UPDATE demandes SET date_prevue_connue = ?, date_prevue_avant = NULL, date_prevue_modifiee_le = NULL WHERE id = ?').run(nouvelle, d.id);
  return nouvelle ? 'fixee' : 'retiree';
}

/** Première date prévue des tâches ouvertes (lue par le demandeur, règle 11), ou null. */
const interventionPrevue = (demandeId) => getDb().prepare(`SELECT MIN(date_prevue) AS d FROM demande_taches WHERE demande_id = ?
  AND etat IN ('a_faire', 'en_cours') AND date_prevue IS NOT NULL`).get(demandeId).d || null;

/**
 * Règle 23 (SUI-07) : qui intervient, tel que montré au demandeur, selon le réglage de l'entité : nom de l'équipe de la tâche
 * (ou, pour une tâche confiée à des ouvriers, d'une équipe active de chacun d'eux) ; ou prénom des ouvriers (l'équipe quand
 * la tâche n'a qu'une équipe). Tâches non annulées. Rend une liste sans doublon de { fr, nl } ; vide si personne.
 */
function intervenantsMontres(demandeId) {
  const db = getDb();
  const d = db.prepare('SELECT entite_id FROM demandes WHERE id = ?').get(demandeId);
  if (!d) return [];
  const prenom = require('./parametres-entite').valeur(d.entite_id, 'demandes.intervenant_montre') === 'prenom';
  const vus = new Map();
  const ajouter = (fr, nl) => { if (fr && !vus.has(`${fr}|${nl}`)) vus.set(`${fr}|${nl}`, { fr, nl }); };
  const equipeDe = (uid) => db.prepare(`SELECT e.nom_fr, e.nom_nl FROM equipe_membres m JOIN equipes e ON e.id = m.equipe_id
    WHERE m.user_id = ? AND e.entite_id = ? AND e.is_active = 1 ORDER BY e.ordre, e.nom_fr LIMIT 1`).get(uid, d.entite_id);
  for (const t of db.prepare(`SELECT t.id, q.nom_fr, q.nom_nl FROM demande_taches t LEFT JOIN equipes q ON q.id = t.equipe_id
    WHERE t.demande_id = ? AND t.etat <> 'annulee' ORDER BY t.rang`).all(demandeId)) {
    const ouvriers = ouvriersDe(t.id);
    if (prenom && ouvriers.length) { for (const o of ouvriers) ajouter(o.prenom, o.prenom); continue; }
    if (t.nom_fr) { ajouter(t.nom_fr, t.nom_nl); continue; }
    for (const o of ouvriers) { const e = equipeDe(o.id); if (e) ajouter(e.nom_fr, e.nom_nl); }
  }
  return [...vus.values()];
}

/** Affectation d'une tâche (règles 10 et 11). data : ouvriers, equipe_id, date_prevue, heure_debut, duree_estimee_min. */
function affecter(user, id, data, channel = 'api') {
  // Règle 21 (0.23.0, OUV-10) : le chef d'équipe répartit les tâches de ses équipes.
  const chef = !peut(user, 'demandes:traiter');
  if (chef) {
    entiteActive(user);
    if (!peut(user, 'equipes:diriger')) throw new AppError(403, 'FORBIDDEN');
  }
  const t = load(user, id);
  const sql = DE_SES_EQUIPES;
  if (chef && !getDb().prepare(`SELECT 1 FROM demande_taches t WHERE t.id = ? AND ${sql}`).get(t.id, user.id, user.id)) throw new AppError(404, 'NOT_FOUND');
  const d = demandeDe(user, t.demande_id);
  modifiable(d);
  if (!OUVERTS.includes(t.etat)) throw new AppError(409, 'TACHE_FERMEE', { etat: t.etat });
  const ouvriers = [...new Set(data.ouvriers || [])];
  const equipe = data.equipe_id ?? null;
  // Règle 24 : prestataire, seul ; jamais par le chef d'équipe.
  const prestataire = data.prestataire_id ?? null;
  if (ouvriers.length && equipe) throw new AppError(409, 'AFFECTATION_DOUBLE');
  if (prestataire && (ouvriers.length || equipe)) throw new AppError(409, 'AFFECTATION_DOUBLE');
  if (chef && prestataire) throw new AppError(403, 'FORBIDDEN');
  if (prestataire && prestataire !== t.prestataire_id
    && !getDb().prepare('SELECT 1 FROM prestataires WHERE id = ? AND entite_id = ? AND is_active = 1').get(prestataire, d.entite_id)) {
    throw new AppError(409, 'PRESTATAIRE_INVALIDE', { prestataire_id: prestataire });
  }
  if (chef) {
    const r = repartition(user, d.entite_id);
    if (!ouvriers.length && !equipe) throw new AppError(409, 'AFFECTATION_REQUISE');
    const hors = ouvriers.find((o) => !r.membres.some((m) => m.id === o));
    if (hors) throw new AppError(409, 'OUVRIER_HORS_EQUIPE', { user_id: hors });
    if (equipe && !r.equipes.some((q) => q.id === equipe)) throw new AppError(409, 'EQUIPE_INVALIDE', { equipe_id: equipe });
    if (data.duree_estimee_min !== undefined && data.duree_estimee_min !== t.duree_estimee_min) throw new AppError(403, 'FORBIDDEN');
  }
  const admis = porteurs(d.entite_id, 'interventions:realiser');
  const fautif = ouvriers.find((o) => !admis.has(o));
  if (fautif) throw new AppError(409, 'OUVRIER_INVALIDE', { user_id: fautif });
  if (equipe && !getDb().prepare('SELECT 1 FROM equipes WHERE id = ? AND entite_id = ? AND is_active = 1').get(equipe, d.entite_id)) {
    throw new AppError(409, 'EQUIPE_INVALIDE', { equipe_id: equipe });
  }
  const date = data.date_prevue ?? null;
  const heure = data.heure_debut ?? null;
  if (heure && !date) throw new AppError(409, 'HEURE_SANS_DATE');
  if (date && date !== t.date_prevue && date < jourBruxelles()) throw new AppError(409, 'DATE_PASSEE', { date_prevue: date });
  const duree = data.duree_estimee_min === undefined ? t.duree_estimee_min : data.duree_estimee_min;
  const avantOuvriers = getDb().prepare('SELECT user_id FROM tache_ouvriers WHERE tache_id = ? ORDER BY user_id').all(t.id).map((x) => x.user_id);
  const apresOuvriers = [...ouvriers].sort((a, b) => a - b);
  const avant = { ouvriers: avantOuvriers, equipe_id: t.equipe_id, prestataire_id: t.prestataire_id ?? null, date_prevue: t.date_prevue, heure_debut: t.heure_debut, duree_estimee_min: t.duree_estimee_min };
  const apres = { ouvriers: apresOuvriers, equipe_id: equipe, prestataire_id: prestataire, date_prevue: date, heure_debut: heure, duree_estimee_min: duree ?? null };
  const changes = Object.keys(avant).filter((k) => JSON.stringify(avant[k]) !== JSON.stringify(apres[k]));
  if (!changes.length) return { ...fiche(user, t), demande_etat: d.etat, demande_passage_auto: null, conflits: require('./planning').conflitsAffectation(d.entite_id, fiche(user, t)) };
  const db = getDb();
  let demandeVers = null;
  db.transaction(() => {
    db.prepare(`UPDATE demande_taches SET equipe_id = ?, prestataire_id = ?, date_prevue = ?, heure_debut = ?, duree_estimee_min = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(equipe, prestataire, date, heure, duree ?? null, user.id, t.id);
    // Règle 24 : la référence et les coûts appartiennent à la prestation ; changer ou retirer le prestataire les efface.
    if (changes.includes('prestataire_id') && t.prestataire_id) {
      db.prepare('UPDATE demande_taches SET prestation_reference = NULL, cout_prevu_cents = NULL, cout_reel_cents = NULL WHERE id = ?').run(t.id);
    }
    db.prepare('DELETE FROM tache_ouvriers WHERE tache_id = ?').run(t.id);
    for (const o of apresOuvriers) db.prepare('INSERT INTO tache_ouvriers (tache_id, user_id, created_by) VALUES (?, ?, ?)').run(t.id, o, user.id);
    logAudit(user.id, 'tache.affecter', 'tache', t.id, {
      numero: d.numero, rang: t.rang,
      avant: Object.fromEntries(changes.map((k) => [k, avant[k]])), apres: Object.fromEntries(changes.map((k) => [k, apres[k]])),
    }, channel, d.entite_id);
    demandeVers = replanifier(db, user, d.id, channel, { parIntervenant: chef });
    suivreDate(db, user, d.id, channel);
    // Règle 17 (0.22.0, OUV-13) : confiée aux personnes nouvelles, retirée à celles qui ne l'ont plus, modifiée pour les
    // autres quand la date ou l'heure change.
    const avantP = personnesDe(db, { ouvriers: avantOuvriers, equipeId: t.equipe_id });
    const apresP = personnesDe(db, { ouvriers: apresOuvriers, equipeId: equipe });
    const quandChange = changes.includes('date_prevue') || changes.includes('heure_debut');
    const destinataires = [
      ...[...apresP].filter((u) => !avantP.has(u)).map((userId) => ({ userId, variante: 'defaut' })),
      ...[...avantP].filter((u) => !apresP.has(u)).map((userId) => ({ userId, variante: 'retiree' })),
      ...(quandChange ? [...apresP].filter((u) => avantP.has(u)).map((userId) => ({ userId, variante: 'modifiee' })) : []),
    ];
    require('./avis').tache(db, { demandeId: d.id, tacheId: t.id, date, heure, destinataires, auteurId: user.id });
  })();
  const etat = getDb().prepare('SELECT etat FROM demandes WHERE id = ?').get(d.id).etat;
  // Règle 21 : le chef d'équipe reçoit la fiche d'intervention (il ne lit pas la fiche du service).
  const apresTache = chef ? intervention(user, id).tache : get(user, id);
  // 0.21.0 (point 4, PLA-06) : conflits du jour pour les personnes concernées, sans bloquer.
  return { ...apresTache, demande_etat: etat, demande_passage_auto: demandeVers, conflits: require('./planning').conflitsAffectation(d.entite_id, apresTache) };
}

/** Règle 12 : suggestion d'affectation pour une tâche (lecture seule). */
function suggestions(user, id, { date, competence_id: competence } = {}) {
  gestion(user);
  const t = load(user, id);
  demandeDe(user, t.demande_id);
  const jour = date || t.date_prevue || jourBruxelles();
  const entiteId = t.entite_id;
  const db = getDb();
  const ids = [...porteurs(entiteId, 'interventions:realiser')];
  const jourSemaine = ((new Date(`${jour}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  const entiteOuvre = require('./echeances').jourOuvre(entiteId, jour);
  const affectes = new Set(db.prepare('SELECT user_id FROM tache_ouvriers WHERE tache_id = ?').all(t.id).map((x) => x.user_id));
  const lignes = ids.map((uid) => {
    const u = db.prepare('SELECT id, first_name, last_name FROM users WHERE id = ?').get(uid);
    const corps = db.prepare(`SELECT v.id, v.code, v.libelle_fr, v.libelle_nl FROM ouvrier_profils p JOIN listes_valeurs v ON v.id = p.corps_metier_id
      WHERE p.user_id = ? AND p.entite_id = ?`).get(uid, entiteId) || null;
    const competences = db.prepare(`SELECT v.id, v.code, v.libelle_fr, v.libelle_nl FROM ouvrier_competences c JOIN listes_valeurs v ON v.id = c.valeur_id
      WHERE c.user_id = ? AND c.entite_id = ? ORDER BY v.ordre, v.libelle_fr`).all(uid, entiteId);
    const equipes = db.prepare(`SELECT q.id, q.code, q.nom_fr, q.nom_nl,
        (SELECT COUNT(*) FROM equipe_horaires h WHERE h.equipe_id = q.id) AS creneaux,
        (SELECT COUNT(*) FROM equipe_horaires h WHERE h.equipe_id = q.id AND h.jour = ?) AS creneau_du_jour
      FROM equipe_membres m JOIN equipes q ON q.id = m.equipe_id WHERE m.user_id = ? AND q.entite_id = ? AND q.is_active = 1 ORDER BY q.ordre, q.nom_fr`)
      .all(jourSemaine, uid, entiteId);
    const suitEntite = !equipes.length || equipes.some((q) => !q.creneaux);
    // 0.21.0 (point 2, PLA-04) : une indisponibilité de la journée rend l'ouvrier indisponible ; une demi-journée est dite.
    const indisponible = require('./indisponibilites').duJour(entiteId, uid, jour);
    const disponible = indisponible !== 'journee' && (equipes.some((q) => q.creneaux && q.creneau_du_jour) || (suitEntite && entiteOuvre));
    const charge = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(t.duree_estimee_min), 0) AS minutes FROM demande_taches t
      WHERE t.entite_id = ? AND t.date_prevue = ? AND t.etat IN ('a_faire', 'en_cours') AND t.id <> ?
        AND (EXISTS (SELECT 1 FROM tache_ouvriers o WHERE o.tache_id = t.id AND o.user_id = ?)
          OR t.equipe_id IN (SELECT m.equipe_id FROM equipe_membres m WHERE m.user_id = ?))`).get(entiteId, jour, t.id, uid, uid);
    return {
      id: u.id, prenom: u.first_name, nom: u.last_name, corps_metier: corps, competences,
      equipes: equipes.map(({ id: qid, code, nom_fr: nf, nom_nl: nn }) => ({ id: qid, code, nom_fr: nf, nom_nl: nn })),
      meme_corps: t.corps_metier_id && corps && corps.id === t.corps_metier_id ? 1 : 0,
      disponible: disponible ? 1 : 0, indisponible, charge_min: charge.minutes, nb_taches: charge.n, deja_affecte: affectes.has(uid) ? 1 : 0,
    };
  }).filter((x) => !competence || x.competences.some((c) => c.id === competence));
  lignes.sort((a, b) => b.meme_corps - a.meme_corps || b.disponible - a.disponible || a.charge_min - b.charge_min
    || a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr'));
  return { tache: { id: t.id, rang: t.rang, corps_metier_id: t.corps_metier_id, duree_estimee_min: t.duree_estimee_min }, date: jour, jour_ouvre_entite: entiteOuvre ? 1 : 0, ouvriers: lignes };
}

/** Règle 6 : appelée par le passage manuel « Travaux terminés » (services/cycle.js). */
function assertToutesFinies(demandeId) {
  const { ouvertes } = compte(demandeId);
  if (ouvertes) throw new AppError(409, 'TACHES_OUVERTES', { ouvertes });
}

/** Règle 7 : appelée par cycle.ecrire() quand la demande se ferme, dans sa transaction. */
function annulerOuvertes(db, { demandeId, entiteId, userId, vers, channel = 'api' }) {
  const ouvertes = db.prepare(`SELECT id, rang, etat, equipe_id, date_prevue, heure_debut FROM demande_taches WHERE demande_id = ? AND etat IN ('a_faire', 'en_cours')`).all(demandeId);
  if (!ouvertes.length) return;
  const maintenant = versSql(new Date());
  const numero = db.prepare('SELECT numero FROM demandes WHERE id = ?').get(demandeId)?.numero;
  for (const t of ouvertes) {
    db.prepare(`UPDATE demande_taches SET etat = 'annulee', etat_depuis = ?, annulation_auto = ?, motif_annulation = NULL, updated_by = ?, updated_at = ? WHERE id = ?`)
      .run(maintenant, vers, userId || null, maintenant, t.id);
    logAudit(userId || null, 'tache.etat', 'tache', t.id, { numero, rang: t.rang, de: t.etat, vers: 'annulee', auto: vers }, channel, entiteId);
    // Règle 17 (0.22.0) : les personnes de la tâche apprennent son annulation.
    avisAnnulation(db, t, demandeId, userId || null);
  }
}

/**
 * Règle 17 (0.22.0, étape 18, point 3 ; OUV-13) : personnes concernées par une tâche : ses ouvriers, les membres et le chef
 * de son équipe (équipe active).
 */
function personnesDe(db, { ouvriers = [], equipeId = null }) {
  const ids = new Set(ouvriers);
  if (equipeId) {
    const e = db.prepare('SELECT chef_id, is_active FROM equipes WHERE id = ?').get(equipeId);
    if (e && e.is_active) {
      if (e.chef_id) ids.add(e.chef_id);
      for (const r of db.prepare('SELECT user_id FROM equipe_membres WHERE equipe_id = ?').all(equipeId)) ids.add(r.user_id);
    }
  }
  return ids;
}

/** Règle 17 : avis aux personnes d'une tâche annulée (à la main ou par la fermeture de sa demande). */
function avisAnnulation(db, t, demandeId, auteurId) {
  const ouvriers = db.prepare('SELECT user_id FROM tache_ouvriers WHERE tache_id = ?').all(t.id).map((x) => x.user_id);
  const qui = personnesDe(db, { ouvriers, equipeId: t.equipe_id });
  require('./avis').tache(db, { demandeId, tacheId: t.id, date: t.date_prevue, heure: t.heure_debut, auteurId,
    destinataires: [...qui].map((userId) => ({ userId, variante: 'annulee' })) });
}

/** Règle 16 : réponse après une action, au format de la personne (fiche d'intervention ou fiche du service). */
const reponse = (user, id, parIntervenant) => (parIntervenant ? intervention(user, id).tache : get(user, id));

/** Règle 16 : pause d'une tâche en cours. */
function pause(user, id, channel = 'api') {
  const { t, d, parIntervenant, pour } = controlerIntervenant(user, id);
  modifiable(d);
  if (t.etat !== 'en_cours') throw new AppError(409, 'TACHE_PAS_EN_COURS', { etat: t.etat });
  if (t.attente_motif_id) throw new AppError(409, 'TACHE_EN_ATTENTE');
  const db = getDb();
  if (db.prepare('SELECT 1 FROM tache_pauses WHERE tache_id = ? AND fin IS NULL').get(t.id)) throw new AppError(409, 'TACHE_DEJA_EN_PAUSE');
  const maintenant = versSql(horloge.maintenant());
  pasAvant(maintenant, t.debut_reel);
  db.transaction(() => {
    db.prepare('INSERT INTO tache_pauses (tache_id, debut, created_by) VALUES (?, ?, ?)').run(t.id, maintenant, user.id);
    logAudit(user.id, 'tache.pause', 'tache', t.id, { numero: d.numero, rang: t.rang, ...pour }, channel, d.entite_id);
  })();
  return reponse(user, id, parIntervenant);
}

/** Règle 16 : reprise après une pause. */
function reprendre(user, id, channel = 'api') {
  const { t, d, parIntervenant, pour } = controlerIntervenant(user, id);
  modifiable(d);
  const db = getDb();
  const p = db.prepare('SELECT id, debut FROM tache_pauses WHERE tache_id = ? AND fin IS NULL').get(t.id);
  if (t.attente_motif_id) throw new AppError(409, 'TACHE_EN_ATTENTE');
  if (t.etat !== 'en_cours' || !p) throw new AppError(409, 'TACHE_PAS_EN_PAUSE');
  const maintenant = versSql(horloge.maintenant());
  pasAvant(maintenant, p.debut);
  db.transaction(() => {
    db.prepare('UPDATE tache_pauses SET fin = ? WHERE id = ?').run(maintenant, p.id);
    logAudit(user.id, 'tache.reprise', 'tache', t.id, { numero: d.numero, rang: t.rang, ...pour }, channel, d.entite_id);
  })();
  return reponse(user, id, parIntervenant);
}

/** Règle 16 : correction des heures réelles (début ; fin d'une tâche terminée). */
function corrigerHeures(user, id, { debut, fin }, channel = 'api') {
  const { t, d, parIntervenant, pour } = controlerIntervenant(user, id);
  if (!['en_cours', 'terminee'].includes(t.etat)) throw new AppError(409, 'TACHE_HEURES_ETAT', { etat: t.etat });
  if (t.etat === 'en_cours' && fin !== undefined) throw new AppError(409, 'TACHE_HEURES_INUTILES');
  if (parIntervenant) {
    const reference = t.etat === 'terminee' ? t.fin_reelle : t.debut_reel;
    if (!reference || jourBruxelles(new Date(instant(reference))) !== jourBruxelles()) throw new AppError(403, 'HEURES_JOUR_MEME');
  }
  const lire = (v) => {
    const x = new Date(v);
    if (Number.isNaN(x.getTime())) throw new AppError(409, 'TACHE_HEURES_REQUISES');
    return x;
  };
  const nDebut = debut !== undefined ? lire(debut) : (t.debut_reel ? new Date(instant(t.debut_reel)) : null);
  const nFin = t.etat === 'terminee' ? (fin !== undefined ? lire(fin) : (t.fin_reelle ? new Date(instant(t.fin_reelle)) : null)) : null;
  if (!nDebut || (t.etat === 'terminee' && !nFin)) throw new AppError(409, 'TACHE_HEURES_REQUISES');
  const limite = Date.now() + 60000;
  if (nDebut.getTime() > limite || (nFin && nFin.getTime() > limite)) throw new AppError(409, 'TACHE_HEURE_FUTURE');
  if (nFin && nFin.getTime() <= nDebut.getTime()) throw new AppError(409, 'TACHE_FIN_AVANT_DEBUT');
  const borneFin = nFin ? nFin.getTime() : Date.now() + 60000;
  for (const p of pausesDe(t.id)) {
    if (instant(p.debut) < nDebut.getTime() || (p.fin ? instant(p.fin) : Date.now()) > borneFin) throw new AppError(409, 'TACHE_PAUSE_HORS_HEURES');
  }
  const apres = { debut_reel: versSql(nDebut), ...(t.etat === 'terminee' ? { fin_reelle: versSql(nFin) } : {}) };
  const avant = { debut_reel: t.debut_reel, ...(t.etat === 'terminee' ? { fin_reelle: t.fin_reelle } : {}) };
  const av = {};
  const ap = {};
  for (const k of Object.keys(apres)) if (apres[k] !== avant[k]) { av[k] = avant[k]; ap[k] = apres[k]; }
  if (!Object.keys(ap).length) return reponse(user, id, parIntervenant);
  const db = getDb();
  db.transaction(() => {
    db.prepare(`UPDATE demande_taches SET debut_reel = ?, fin_reelle = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(apres.debut_reel, t.etat === 'terminee' ? apres.fin_reelle : t.fin_reelle, user.id, t.id);
    logAudit(user.id, 'tache.heures', 'tache', t.id, { numero: d.numero, rang: t.rang, avant: av, apres: ap, ...pour }, channel, d.entite_id);
  })();
  return reponse(user, id, parIntervenant);
}

/** Règle 18 : texte du compte rendu, sans espaces aux bords ; vide ou null le retire. */
const texteCompteRendu = (v) => {
  const s = typeof v === 'string' ? v.trim() : '';
  if (s.length > 2000) throw new AppError(400, 'VALIDATION');
  return s || null;
};

/** Règle 18 : écriture du compte rendu, dans la transaction de l'appelant ; le journal note la longueur, jamais le texte. */
function ecrireCompteRendu(db, user, t, d, texte, { parIntervenant, pour, channel }) {
  db.prepare(`UPDATE demande_taches SET compte_rendu = ?, compte_rendu_le = ?, compte_rendu_par = ?, compte_rendu_service = ?, updated_by = ?,
    updated_at = datetime('now') WHERE id = ?`).run(texte, texte ? versSql(horloge.maintenant()) : null, texte ? user.id : null, texte && !parIntervenant ? 1 : 0, user.id, t.id);
  logAudit(user.id, 'tache.compte_rendu', 'tache', t.id, { numero: d.numero, rang: t.rang, compte_rendu_longueur: texte ? texte.length : 0, ...pour }, channel, d.entite_id);
}

/** Règle 18 : compte rendu d'une tâche, par l'intervenant ou le service. */
function compteRendu(user, id, { compte_rendu: valeur }, channel = 'api') {
  const { t, d, parIntervenant, pour } = controlerIntervenant(user, id);
  if (t.etat === 'annulee') throw new AppError(409, 'TACHE_FERMEE', { etat: t.etat });
  if (fermee(d.etat)) throw new AppError(409, 'COMPTE_RENDU_FIGE', { etat: d.etat });
  if (parIntervenant && !compteRenduModifiable(user, t, d.etat)) throw new AppError(403, 'COMPTE_RENDU_JOUR_MEME');
  const texte = texteCompteRendu(valeur);
  if (texte === (t.compte_rendu ?? null)) return reponse(user, id, parIntervenant);
  const db = getDb();
  db.transaction(() => ecrireCompteRendu(db, user, t, d, texte, { parIntervenant, pour, channel }))();
  return reponse(user, id, parIntervenant);
}

/** Règle 19 : mise en attente d'une tâche par l'intervenant ou le service. */
function mettreEnAttente(user, id, { motif_id: motifId, commentaire }, channel = 'api') {
  const { t, d, parIntervenant, pour } = controlerIntervenant(user, id);
  if (!OUVERTS.includes(t.etat)) throw new AppError(409, 'TACHE_FERMEE', { etat: t.etat });
  if (d.etat === 'a_qualifier') throw new AppError(409, 'DEMANDE_A_QUALIFIER');
  if (!ATTENTE_DEPUIS.includes(d.etat)) throw new AppError(409, 'ATTENTE_IMPOSSIBLE', { etat: d.etat });
  if (t.attente_motif_id) throw new AppError(409, 'TACHE_DEJA_EN_ATTENTE');
  listes.assertUsable(d.entite_id, 'motif_attente', motifId);
  const texte = typeof commentaire === 'string' && commentaire.trim() ? commentaire.trim() : null;
  const db = getDb();
  const maintenant = versSql(horloge.maintenant());
  if (t.etat === 'en_cours') pasAvant(maintenant, t.debut_reel);
  let demandeVers = null;
  db.transaction(() => {
    db.prepare(`UPDATE demande_taches SET attente_motif_id = ?, attente_depuis = ?, attente_commentaire = ?, updated_by = ?, updated_at = ? WHERE id = ?`)
      .run(motifId, maintenant, texte, user.id, maintenant, t.id);
    // Le temps d'attente n'est pas du travail : une tâche en cours garde une pause ouverte (règle 16).
    if (t.etat === 'en_cours' && !db.prepare('SELECT 1 FROM tache_pauses WHERE tache_id = ? AND fin IS NULL').get(t.id)) {
      db.prepare('INSERT INTO tache_pauses (tache_id, debut, created_by) VALUES (?, ?, ?)').run(t.id, maintenant, user.id);
    }
    logAudit(user.id, 'tache.attente', 'tache', t.id, { numero: d.numero, rang: t.rang, motif_id: motifId, commentaire_donne: texte ? 1 : 0, ...pour }, channel, d.entite_id);
    if (d.etat !== 'en_attente') demandeVers = require('./cycle').passageAuto(db, user, d.id, 'en_attente', channel, { parIntervenant, motifId });
    require('./avis').tacheAttente(db, { demandeId: d.id, auteurId: user.id });
  })();
  const etat = getDb().prepare('SELECT etat FROM demandes WHERE id = ?').get(d.id).etat;
  return { ...reponse(user, id, parIntervenant), demande_etat: etat, demande_passage_auto: demandeVers };
}

/** Règle 19 : reprise d'une tâche en attente ; la demande quitte « En attente » quand plus aucune de ses tâches n'attend. */
function reprendreApresAttente(user, id, channel = 'api') {
  const { t, d, parIntervenant, pour } = controlerIntervenant(user, id);
  if (!t.attente_motif_id) throw new AppError(409, 'TACHE_PAS_EN_ATTENTE');
  const db = getDb();
  const maintenant = versSql(horloge.maintenant());
  pasAvant(maintenant, t.attente_depuis);
  let demandeVers = null;
  db.transaction(() => {
    db.prepare(`UPDATE demande_taches SET attente_motif_id = NULL, attente_depuis = NULL, attente_commentaire = NULL, updated_by = ?, updated_at = ? WHERE id = ?`)
      .run(user.id, maintenant, t.id);
    db.prepare('UPDATE tache_pauses SET fin = ? WHERE tache_id = ? AND fin IS NULL').run(maintenant, t.id);
    logAudit(user.id, 'tache.fin_attente', 'tache', t.id, { numero: d.numero, rang: t.rang, ...pour }, channel, d.entite_id);
    const encore = db.prepare("SELECT 1 FROM demande_taches WHERE demande_id = ? AND attente_motif_id IS NOT NULL AND etat IN ('a_faire', 'en_cours')").get(d.id);
    if (d.etat === 'en_attente' && !encore) {
      const cycle = require('./cycle');
      const opts = { parIntervenant };
      demandeVers = t.etat === 'en_cours' ? cycle.passageAuto(db, user, d.id, 'en_cours', channel, opts) : cycle.passageAuto(db, user, d.id, 'qualifiee', channel, opts);
      if (demandeVers === 'qualifiee') demandeVers = replanifier(db, user, d.id, channel, opts) || demandeVers;
    }
  })();
  const etat = getDb().prepare('SELECT etat FROM demandes WHERE id = ?').get(d.id).etat;
  return { ...reponse(user, id, parIntervenant), demande_etat: etat, demande_passage_auto: demandeVers };
}

/** Règle 19 : appelée par cycle.ecrire() quand la demande quitte « En attente » : l'attente de ses tâches est levée. */
function leverAttentes(db, demandeId) {
  const maintenant = versSql(new Date());
  const ids = db.prepare('SELECT id FROM demande_taches WHERE demande_id = ? AND attente_motif_id IS NOT NULL').all(demandeId).map((x) => x.id);
  for (const tid of ids) {
    db.prepare('UPDATE demande_taches SET attente_motif_id = NULL, attente_depuis = NULL, attente_commentaire = NULL WHERE id = ?').run(tid);
    db.prepare('UPDATE tache_pauses SET fin = ? WHERE tache_id = ? AND fin IS NULL').run(maintenant, tid);
  }
}

/** Règle 21 : équipes actives que la personne dirige et leurs membres (elle comprise), pour la répartition. */
function repartition(user, entiteId) {
  const db = getDb();
  const equipes = db.prepare('SELECT id, code, nom_fr, nom_nl FROM equipes WHERE chef_id = ? AND entite_id = ? AND is_active = 1 ORDER BY ordre, nom_fr').all(user.id, entiteId);
  const ids = new Set([user.id]);
  for (const q of equipes) for (const m of db.prepare('SELECT user_id FROM equipe_membres WHERE equipe_id = ?').all(q.id)) ids.add(m.user_id);
  const membres = [...ids].map((uid) => db.prepare('SELECT id, first_name AS prenom, last_name AS nom FROM users WHERE id = ? AND is_active = 1').get(uid)).filter(Boolean)
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr'));
  return { equipes, membres };
}

/** Règle 21 : la personne peut-elle répartir cette tâche (chef d'une de ses équipes, tâche ouverte, demande modifiable) ? */
function repartissable(user, t, demandeEtat) {
  if (peut(user, 'demandes:traiter') || !peut(user, 'equipes:diriger')) return false;
  if (!OUVERTS.includes(t.etat) || !DEMANDE_MODIFIABLE.includes(demandeEtat)) return false;
  const sql = DE_SES_EQUIPES;
  return !!getDb().prepare(`SELECT 1 FROM demande_taches t WHERE t.id = ? AND ${sql}`).get(t.id, user.id, user.id);
}

/** Règle 21 : identifiants des tâches ouvertes que la personne peut déplacer au planning ; null pour le service, [] sans droit. */
function idsRepartissables(user) {
  if (peut(user, 'demandes:traiter')) return null;
  if (!peut(user, 'equipes:diriger')) return [];
  const inQ = DEMANDE_MODIFIABLE.map(() => '?').join(', ');
  const sql = DE_SES_EQUIPES;
  return getDb().prepare(`SELECT t.id FROM demande_taches t JOIN demandes d ON d.id = t.demande_id WHERE t.entite_id = ? AND t.etat IN ('a_faire', 'en_cours')
    AND d.etat IN (${inQ}) AND ${sql}`).all(user.entiteId, ...DEMANDE_MODIFIABLE, user.id, user.id).map((x) => x.id);
}

/** Règle 20 : demande signalée sur place depuis une tâche. data : description, categorie_id, lieu_id, danger. */
function signaler(user, id, data, channel = 'api') {
  const { t, d, parIntervenant } = controlerIntervenant(user, id);
  if (t.etat === 'annulee') throw new AppError(409, 'TACHE_FERMEE', { etat: t.etat });
  const lieuId = data.lieu_id ?? getDb().prepare('SELECT lieu_id FROM demandes WHERE id = ?').get(d.id).lieu_id;
  const demandes = require('./demandes');
  let nouvelle = demandes.create(user, { lieu_id: lieuId, categorie_id: data.categorie_id, description: data.description, danger: data.danger === 1 ? 1 : 0 },
    channel, { origineTacheId: t.id });
  let tacheId = null;
  const auto = require('./parametres-entite').valeur(d.entite_id, 'demandes.terrain_qualifiee') === 'qualifiee';
  if (auto && parIntervenant && nouvelle.etat === 'a_qualifier') {
    require('./qualification').qualifier(user, nouvelle.id, { categorie_id: data.categorie_id, lieu_id: lieuId, priorite: nouvelle.priorite }, channel, { terrain: true });
    const db = getDb();
    const n = db.prepare('SELECT id, numero, entite_id, corps_metier_id FROM demandes WHERE id = ?').get(nouvelle.id);
    const titre = data.description.length > 200 ? `${data.description.slice(0, 199).trimEnd()}…` : data.description;
    db.transaction(() => {
      const r = db.prepare(`INSERT INTO demande_taches (demande_id, entite_id, rang, titre, corps_metier_id, date_prevue, created_by, updated_by)
        VALUES (?, ?, 1, ?, ?, ?, ?, ?)`).run(n.id, n.entite_id, titre, n.corps_metier_id ?? null, jourBruxelles(), user.id, user.id);
      tacheId = r.lastInsertRowid;
      db.prepare('INSERT INTO tache_ouvriers (tache_id, user_id, created_by) VALUES (?, ?, ?)').run(tacheId, user.id, user.id);
      logAudit(user.id, 'tache.create', 'tache', tacheId, { numero: n.numero, rang: 1, titre_longueur: titre.length, consignes_donnees: 0,
        corps_metier_id: n.corps_metier_id ?? null, duree_estimee_min: null, auto: 'terrain' }, channel, n.entite_id);
      replanifier(db, user, n.id, channel, { parIntervenant: true });
      suivreDate(db, user, n.id, channel);
    })();
    nouvelle = demandes.get(user, nouvelle.id);
  }
  return { id: nouvelle.id, numero: nouvelle.numero, etat: nouvelle.etat, tache_id: tacheId, origine_tache_id: t.id };
}

/** Règle 20 : tâche d'origine d'une demande signalée sur place (numéro de la demande et rang), ou null. */
function origineDe(demandeId) {
  return getDb().prepare(`SELECT t.id AS tache_id, t.rang, o.id AS demande_id, o.numero FROM demandes n JOIN demande_taches t ON t.id = n.origine_tache_id
    JOIN demandes o ON o.id = t.demande_id WHERE n.id = ?`).get(demandeId) || null;
}

/** Règle 15 : colonnes de la demande et du lieu pour la liste des interventions (constantes). */
const LIST_COLUMNS = `d.numero AS demande_numero, d.etat AS demande_etat, d.priorite, d.danger, d.lieu_id,
  l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl,
  c.libelle_fr AS categorie_libelle_fr, c.libelle_nl AS categorie_libelle_nl`;
const VUES = ['jour', 'a_venir', 'en_retard', 'toutes'];

/** Règle 15 : clause de la vue (constantes et « ? »), et son ordre. */
function vueClause(vue, aujourdhui) {
  if (vue === 'jour') {
    return { sql: "((t.date_prevue = ? AND t.etat IN ('a_faire', 'en_cours', 'terminee')) OR t.etat = 'en_cours')", params: [aujourdhui],
      ordre: "CASE t.etat WHEN 'en_cours' THEN 0 WHEN 'a_faire' THEN 1 ELSE 2 END, t.heure_debut IS NULL, t.heure_debut" };
  }
  if (vue === 'en_retard') return { sql: "t.etat = 'a_faire' AND t.date_prevue < ?", params: [aujourdhui], ordre: 't.date_prevue, t.heure_debut IS NULL, t.heure_debut' };
  if (vue === 'a_venir') {
    return { sql: "t.etat = 'a_faire' AND (t.date_prevue > ? OR t.date_prevue IS NULL)", params: [aujourdhui],
      ordre: 't.date_prevue IS NULL, t.date_prevue, t.heure_debut IS NULL, t.heure_debut' };
  }
  return { sql: "t.etat IN ('a_faire', 'en_cours')", params: [], ordre: 't.date_prevue IS NULL, t.date_prevue, t.heure_debut IS NULL, t.heure_debut' };
}

/** Règle 15 : l'ouvrier demandé est-il visible par la personne ? Sinon 404. */
function controlerOuvrier(user, ouvrierId) {
  if (peut(user, 'demandes:entite') || ouvrierId === user.id) return;
  const membre = peut(user, 'equipes:diriger') && getDb().prepare(`SELECT 1 FROM equipe_membres m JOIN equipes e ON e.id = m.equipe_id
    WHERE m.user_id = ? AND e.chef_id = ? AND e.is_active = 1 AND e.entite_id = ?`).get(ouvrierId, user.id, user.entiteId);
  if (!membre) throw new AppError(404, 'NOT_FOUND');
}

/** Actions que la personne peut faire sur une tâche, pour l'écran (règle 15). */
function actionsDe(user, t, demandeEtat) {
  // Règle 19 : une tâche en attente ne se démarre ni ne se termine par l'intervenant avant sa reprise.
  if (t.attente_motif_id && !peut(user, 'demandes:traiter')) return [];
  const permis = peut(user, 'demandes:traiter') ? PASSAGES[t.etat] || [] : (PASSAGES[t.etat] || []).filter((e) => PASSAGES_INTERVENANT.includes(e));
  if (!DEMANDE_MODIFIABLE.includes(demandeEtat)) return [];
  if (demandeEtat === 'a_qualifier') return permis.filter((e) => e !== 'en_cours' && e !== 'terminee');
  return permis;
}

/** Règle 15 : interventions de la personne (GET /api/taches, E-55). */
function listInterventions(user, { vue = 'jour', ouvrier_id: ouvrierId, limit = 50, offset = 0 } = {}) {
  const p = portee(user);
  if (!VUES.includes(vue)) throw new AppError(400, 'VALIDATION');
  const entiteId = user.entiteId;
  const where = ['t.entite_id = ?'];
  const params = [entiteId];
  if (p) { where.push(p.sql); params.push(...p.params); }
  if (ouvrierId) {
    controlerOuvrier(user, ouvrierId);
    where.push(A_LUI);
    params.push(ouvrierId, ouvrierId);
  }
  const v = vueClause(vue, jourBruxelles());
  where.push(v.sql);
  params.push(...v.params);
  const db = getDb();
  const base = `WHERE ${where.join(' AND ')}`;
  const sql = base;
  const total = db.prepare(`SELECT COUNT(*) AS n FROM demande_taches t ${sql}`).get(...params).n;
  const clause = `${base} ORDER BY ${v.ordre}, d.priorite IS NULL, d.priorite, d.numero, t.rang LIMIT ? OFFSET ?`;
  const rows = db.prepare(`SELECT ${COLUMNS}, ${LIST_COLUMNS} ${FROM} JOIN demandes d ON d.id = t.demande_id
    LEFT JOIN lieux l ON l.id = d.lieu_id LEFT JOIN categories c ON c.id = d.categorie_id ${clause}`).all(...params, limit, offset);
  const demandes = require('./demandes');
  const cache = new Map();
  const out = rows.map((t) => ({
    id: t.id, demande_id: t.demande_id, demande_numero: t.demande_numero, demande_etat: t.demande_etat, rang: t.rang, titre: t.titre,
    etat: t.etat, date_prevue: t.date_prevue, heure_debut: t.heure_debut, duree_estimee_min: t.duree_estimee_min,
    debut_reel: t.debut_reel, fin_reelle: t.fin_reelle, priorite: t.priorite, danger: t.danger,
    categorie_libelle_fr: t.categorie_libelle_fr, categorie_libelle_nl: t.categorie_libelle_nl,
    lieu_chemin: t.lieu_id ? demandes.chemin(t.lieu_id, cache) : [],
    equipe_id: t.equipe_id, equipe_nom_fr: t.equipe_nom_fr, equipe_nom_nl: t.equipe_nom_nl, ouvriers: ouvriersDe(t.id),
    a_moi: estALui(user, t.id) ? 1 : 0, actions: actionsDe(user, t, t.demande_etat),
    en_pause: temps(t).en_pause, duree_travail_min: temps(t).duree_travail_min,
    // Règle 19 : attente de la tâche et son motif (pas le commentaire dans la liste).
    en_attente: t.attente_motif_id ? 1 : 0,
    attente_motif: t.attente_motif_id ? { id: t.attente_motif_id, code: t.attente_motif_code, libelle_fr: t.attente_motif_libelle_fr, libelle_nl: t.attente_motif_libelle_nl } : null,
  }));
  return { rows: out, pagination: { total, limit, offset }, vue, jour: jourBruxelles() };
}

/** Règle 19 : valeurs actives d'une liste de l'entité, par ordre (motifs d'attente proposés à l'intervenant). */
const listesActives = (entiteId, liste) => getDb().prepare(`SELECT id, code, libelle_fr, libelle_nl FROM listes_valeurs
  WHERE entite_id = ? AND liste = ? AND is_active = 1 ORDER BY ordre, libelle_fr`).all(entiteId, liste);

/** Règle 15 : fiche d'intervention (OUV-02), lue par l'intervenant ou le service technique. */
function intervention(user, id) {
  entiteActive(user);
  const t = load(user, id);
  if (!peut(user, 'demandes:entite') && !intervenant(user, t.id)) {
    portee(user); // 403 sans aucun droit
    throw new AppError(404, 'NOT_FOUND');
  }
  const db = getDb();
  const d = db.prepare(`SELECT d.id, d.numero, d.etat, d.priorite, d.danger, d.lieu_id, d.description, d.consignes, d.date_souhaitee, d.creneau,
    d.demandeur_id, d.beneficiaire_id, d.beneficiaire_texte, c.libelle_fr AS categorie_libelle_fr, c.libelle_nl AS categorie_libelle_nl
    FROM demandes d LEFT JOIN categories c ON c.id = d.categorie_id WHERE d.id = ?`).get(t.demande_id);
  const personne = (uid) => (uid ? db.prepare('SELECT id, first_name AS prenom, last_name AS nom, email, telephone FROM users WHERE id = ?').get(uid) || null : null);
  const demandes = require('./demandes');
  const chemin = d.lieu_id ? demandes.chemin(d.lieu_id) : [];
  const pieces = db.prepare(`SELECT id, nom, type, octets, created_at FROM pieces_jointes WHERE demande_id = ? AND message_id IS NULL AND attente_message = 0
    ORDER BY id`).all(d.id);
  return {
    tache: {
      id: t.id, rang: t.rang, titre: t.titre, consignes: t.consignes, lieu_enlevement: t.lieu_enlevement, echeance: t.echeance, ouvriers_prevus: t.ouvriers_prevus,
      duree_estimee_min: t.duree_estimee_min, etat: t.etat,
      date_prevue: t.date_prevue, heure_debut: t.heure_debut, debut_reel: t.debut_reel, fin_reelle: t.fin_reelle,
      corps_metier_libelle_fr: t.corps_metier_libelle_fr, corps_metier_libelle_nl: t.corps_metier_libelle_nl,
      equipe_id: t.equipe_id, equipe_nom_fr: t.equipe_nom_fr, equipe_nom_nl: t.equipe_nom_nl, ouvriers: ouvriersDe(t.id),
      a_moi: estALui(user, t.id) ? 1 : 0, actions: actionsDe(user, t, d.etat), ...temps(t),
      // Règle 18 : le compte rendu, sans le nom de qui l'a corrigé au service.
      compte_rendu: t.compte_rendu, compte_rendu_le: t.compte_rendu_le, compte_rendu_service: t.compte_rendu_service,
      compte_rendu_modifiable: compteRenduModifiable(user, t, d.etat),
      // Règle 19 : attente, son motif, son commentaire ; motifs proposés (valeurs actives de la liste de l'entité).
      ...attenteDe(user, t, d.etat),
      motifs_attente: listesActives(t.entite_id, 'motif_attente'),
      // Règle 21 : le chef d'équipe répartit cette tâche entre les membres de ses équipes.
      repartition: repartissable(user, t, d.etat) ? repartition(user, t.entite_id) : null,
      // Règle 22 : signature du responsable du local (exigée, donnée, nom du signataire, possible).
      signature: require('./signatures-taches').deTache(user, t),
      // 0.36.0 (point 5 ; PRE-04) : liste de contrôle copiée du plan préventif, réponses et totaux.
      controles: require('./controles-taches').bilan(t.id),
    },
    demande: {
      id: d.id, numero: d.numero, etat: d.etat, priorite: d.priorite, danger: d.danger,
      categorie_libelle_fr: d.categorie_libelle_fr, categorie_libelle_nl: d.categorie_libelle_nl,
      description: d.description, consignes: d.consignes, date_souhaitee: d.date_souhaitee, creneau: d.creneau,
      lieu_chemin: chemin, photo_lieu: demandes.photoDuLieu(chemin), acces: require('./lieux').accesDuChemin(chemin), pieces,
      demandeur: personne(d.demandeur_id), beneficiaire: d.beneficiaire_id ? personne(d.beneficiaire_id) : (d.beneficiaire_texte ? { texte: d.beneficiaire_texte } : null),
      // 0.32.0 (étape 26 bis) : disposition, consigne, plan et éléments à installer d'une demande de logistique de réservation.
      mise_en_place: require('./logistique-salles').miseEnPlaceDe(d.id),
    },
  };
}

module.exports = { temps,
  ETATS, OUVERTS, PASSAGES, DEMANDE_MODIFIABLE, VUES, list, get, create, update, decrirePassage, passer, affecter, suggestions, interventionPrevue, deDemande, compte,
  assertToutesFinies, annulerOuvertes, listInterventions, intervention, intervientSur, pause, reprendre, corrigerHeures, compteRendu,
  mettreEnAttente, reprendreApresAttente, leverAttentes, signaler, origineDe, repartition, idsRepartissables, intervenantsMontres,
  // 0.22.0 (point 5 bis) : contrôles partagés avec services/photos-taches.js (et signatures-taches.js, 0.23.0).
  controlerIntervenant, intervenant, charger: load,
  // 0.29.0 (point 1) : date annoncée et passage « Planifiée » par la date, pour la logistique des réservations et la qualification.
  suivreDate, replanifier,
};
