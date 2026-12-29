/**
 * Cloison entre entités (cahier des charges SEC-01, ROL-02, ROL-03 ; A-02).
 * Pour chaque ressource rattachée à une entité, une personne habilitée dans l'une tente d'atteindre l'objet de l'autre,
 * par l'API puis par le MCP : 403 attendu. La liste RESSOURCES s'allonge à chaque lot ; un test vérifie qu'aucune route
 * à identifiant d'entité n'y échappe.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
// 0.20.0 : ce fichier essaie chaque route cloisonnée par l'API et par le MCP avec le même gestionnaire ; avec les tâches,
// il dépasse le plafond de 60 appels MCP par minute et par personne (app.js), contrôlé à part dans mcp.test.js.
process.env.MCP_RATE_MAX = '1000';
const { startServer, setup, person } = require('./helpers');
const { jpeg, png } = require('./fixtures');
const { collectRoutes } = require('../src/openapi');

let srv;
let admin;
let ea;
let eb;
let gestA;
let gestB;
let multi;

/** Jour à N jours d'ici (AAAA-MM-JJ) : les salles refusent une réservation à plus de 180 jours (0.27.0). */
const dansJours = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

/** Objets créés dans chaque entité pour les essais : un lieu et une valeur de liste, par code d'entité. */
const objets = {};

/**
 * Ressources cloisonnées : route REST, outil MCP (null pour une route binaire hors MCP, écart E-17),
 * fabrique de l'identifiant dans l'entité visée.
 */
const RESSOURCES = [
  { route: 'GET /api/entites/:id/membres', tool: 'list_entite_membres', id: (ent) => ent.id },
  { route: 'GET /api/lieux/:id', tool: 'get_lieu', id: (ent) => objets[ent.code].lieu },
  { route: 'GET /api/lieux/:id/photo', tool: null, id: (ent) => objets[ent.code].lieu, statusOwn: 404 },
  // 0.35.0 (étape 27, points 1 et 2 ; REF-05, PAT-02) : équipements, historique d'un équipement et d'un lieu, leurs exports.
  { route: 'GET /api/lieux/:id/historique', tool: 'get_historique_lieu', id: (ent) => objets[ent.code].lieu },
  { route: 'GET /api/lieux/:id/historique/export', query: '?format=csv', tool: null, id: (ent) => objets[ent.code].lieu },
  // 0.35.0 (étape 27, point 3 ; PAT-01) : fiche de bâtiment ; le lieu d'essai est un site (409 LIEU_PAS_BATIMENT chez soi).
  { route: 'GET /api/lieux/:id/fiche-batiment', tool: 'get_fiche_batiment', id: (ent) => objets[ent.code].lieu, statusOwn: 409 },
  // 0.35.0 (étape 27, point 5 ; PAT-04) : plans d'étage d'un local (le local d'essai est sous un niveau ou non : 200 chez soi).
  { route: 'GET /api/lieux/:id/plans-etage', tool: 'get_plans_etage', id: (ent) => objets[ent.code].local },
  { route: 'GET /api/equipements/:id', tool: 'get_equipement', id: (ent) => objets[ent.code].equipement },
  { route: 'GET /api/equipements/:id/photo', tool: null, id: (ent) => objets[ent.code].equipement, statusOwn: 404 },
  { route: 'GET /api/equipements/:id/historique', tool: 'get_historique_equipement', id: (ent) => objets[ent.code].equipement },
  // 0.35.0 (étape 27, point 4 ; PAT-03) : document versionné d'un équipement et fichier d'une version (hors MCP, E-17).
  { route: 'GET /api/documents-patrimoine/:id', tool: 'get_document_patrimoine', id: (ent) => objets[ent.code].docPatrimoine },
  { route: 'GET /api/documents-patrimoine/versions/:id/fichier', tool: null, id: (ent) => objets[ent.code].versionPatrimoine },
  // 0.35.0 (étape 27, point 6 ; PAT-07) : action du plan pluriannuel d'un bâtiment.
  { route: 'GET /api/plan-pluriannuel/:id', tool: 'get_action_pluriannuelle', id: (ent) => objets[ent.code].actionPlan },
  // 0.36.0 (étapes 28 et 29, point 1 ; PRE-01) : plan préventif.
  { route: 'GET /api/plans-preventifs/:id', tool: 'get_plan_preventif', id: (ent) => objets[ent.code].planPreventif },
  // 0.37.0 (étape 30, point 1 ; CTL-01) : type de contrôle réglementaire.
  // Point 2 (CTL-02, CTL-03) : contrôle, rapport d'un passage.
  // Point 4 (CPT-01, CPT-02) : compteur et ses relevés.
  { route: 'GET /api/compteurs/:id', tool: 'get_compteur', id: (ent) => objets[ent.code].compteur },
  { route: 'GET /api/compteurs/:id/releves', tool: 'list_releves_compteur', id: (ent) => objets[ent.code].compteur },
  { route: 'GET /api/controles/:id', tool: 'get_controle', id: (ent) => objets[ent.code].controle },
  { route: 'GET /api/controles/rapports/:id/fichier', tool: null, id: (ent) => objets[ent.code].rapportControle },
  { route: 'GET /api/types-controle/:id', tool: 'get_type_controle', id: (ent) => objets[ent.code].typeControle },
  { route: 'GET /api/equipements/:id/historique/export', query: '?format=csv', tool: null, id: (ent) => objets[ent.code].equipement },
  { route: 'GET /api/listes-valeurs/:id', tool: 'get_liste_valeur', id: (ent) => objets[ent.code].valeur },
  { route: 'GET /api/categories/:id', tool: 'get_categorie', id: (ent) => objets[ent.code].categorie },
  { route: 'GET /api/jours-non-ouvres/:id', tool: 'get_jour_non_ouvre', id: (ent) => objets[ent.code].jour },
  { route: 'GET /api/demandes/:id', tool: 'get_demande', id: (ent) => objets[ent.code].demande },
  { route: 'GET /api/categories/:id/questions', tool: 'list_questions_categorie', id: (ent) => objets[ent.code].categorie },
  { route: 'GET /api/questions-categorie/:id', tool: 'get_question_categorie', id: (ent) => objets[ent.code].question },
  { route: 'GET /api/pieces/:id', tool: 'get_piece', id: (ent) => objets[ent.code].piece },
  { route: 'GET /api/pieces/:id/fichier', tool: null, id: (ent) => objets[ent.code].piece },
  // 0.11.0 (DV-97, DV-107) : question métier de l'entité, lue par son service technique et par personne d'autre.
  { route: 'GET /api/tickets/:id', tool: 'get_ticket', id: (ent) => objets[ent.code].ticket },
  { route: 'GET /api/tickets/:id/screenshot', tool: 'get_ticket_screenshot', id: (ent) => objets[ent.code].ticket, statusOwn: 404 },
  // 0.12.0 : entrée de la FAQ propre à une entité (les entrées communes se lisent partout).
  { route: 'GET /api/faq/:id', tool: 'get_faq', id: (ent) => objets[ent.code].faq },
  // 0.14.0 : historique d'une demande de l'autre entité.
  { route: 'GET /api/demandes/:id/historique', tool: 'get_historique_demande', id: (ent) => objets[ent.code].demande },
  // 0.15.0 : fil de messages d'une demande de l'autre entité, et pièces en attente du message.
  { route: 'GET /api/demandes/:id/messages', tool: 'list_messages_demande', id: (ent) => objets[ent.code].demande },
  { route: 'GET /api/demandes/:id/messages/pieces', tool: 'list_pieces_message', id: (ent) => objets[ent.code].demande },
  // 0.15.0 (point 4) : modèle de réponse de l'autre entité.
  { route: 'GET /api/modeles-reponse/:id', tool: 'get_modele_reponse', id: (ent) => objets[ent.code].modele },
  // 0.26.0 (point 1, DEM-14) : modèle de demande fréquente.
  { route: 'GET /api/modeles-demande/:id', tool: 'get_modele_demande', id: (ent) => objets[ent.code].modeleDemande },
  // 0.27.0 (étapes 22 et 23) : salle, semaine d'une salle et réservation de l'autre entité.
  { route: 'GET /api/salles/:id', tool: 'get_salle', id: (ent) => objets[ent.code].salle },
  { route: 'GET /api/salles/:id/semaine', tool: 'get_semaine_salle', id: (ent) => objets[ent.code].salle },
  { route: 'GET /api/reservations/:id', tool: 'get_reservation', id: (ent) => objets[ent.code].reservation },
  // 0.29.0 (étape 24) : fermeture, adresses d'agenda et d'écran d'une salle, fichier d'agenda d'une réservation de l'autre entité.
  { route: 'GET /api/salles/fermetures/:id', tool: 'get_fermeture_salle', id: (ent) => objets[ent.code].fermeture },
  { route: 'GET /api/salles/:id/jetons', tool: 'list_jetons_salle', id: (ent) => objets[ent.code].salle },
  { route: 'GET /api/reservations/:id/ical', tool: null, id: (ent) => objets[ent.code].reservation },
  { route: 'GET /api/salles/cles/:id', tool: 'get_cle_salle', id: (ent) => objets[ent.code].cle },
  { route: 'GET /api/salles/remises/:id', tool: 'get_remise_cle', id: (ent) => objets[ent.code].remise },
  // 0.30.0 (étape 25, points 1 et 2 ; MAT-01, MAT-02, MAT-08) : article, disponibilité, calendrier, photo (sans photo : 404
  // dans sa propre entité) et mise hors service de l'autre entité.
  { route: 'GET /api/materiel/:id', tool: 'get_materiel', id: (ent) => objets[ent.code].article },
  { route: 'GET /api/materiel/:id/disponibilite', query: '?debut=2099-05-04%2010:00&fin=2099-05-04%2012:00', args: { debut: '2099-05-04 10:00', fin: '2099-05-04 12:00' },
    tool: 'get_disponibilite_materiel', id: (ent) => objets[ent.code].article },
  { route: 'GET /api/materiel/:id/calendrier', tool: 'get_calendrier_materiel', id: (ent) => objets[ent.code].article },
  { route: 'GET /api/materiel/:id/photo', statusOwn: 404, id: (ent) => objets[ent.code].article },
  { route: 'GET /api/materiel/hors-service/:id', tool: 'get_hors_service_materiel', id: (ent) => objets[ent.code].horsService },
  // 0.30.0 (étape 25, point 3 ; MAT-03) : prêt de l'autre entité.
  { route: 'GET /api/prets/:id', tool: 'get_pret', id: (ent) => objets[ent.code].pret },
  // 0.31.0 (étape 26) : bon de prêt PDF et image d'une signature d'un prêt de l'autre entité (hors MCP, E-17).
  { route: 'GET /api/prets/:id/bon', tool: null, id: (ent) => objets[ent.code].pret },
  { route: 'GET /api/prets/:id/signature/:moment/fichier', tool: null, moment: 'remise', id: (ent) => objets[ent.code].pret, statusOwn: 404 },
  // 0.32.0 (étape 26 bis) : plan d'une configuration d'une salle de l'autre entité (hors MCP, E-17 ; sans plan : 404 chez soi).
  { route: 'GET /api/salles/:id/plans/:configuration_id', tool: null, configuration: (ent) => objets[ent.code].configuration, id: (ent) => objets[ent.code].salle, statusOwn: 404 },
  { route: 'GET /api/demandes/:id/messages/mentionnables', tool: 'list_mentionnables_demande', id: (ent) => objets[ent.code].demande },
  // 0.17.0 (étape 13) : notification de l'autre entité (accusé de réception de la demande encodée pour le demandeur).
  // Ressource personnelle : une autre personne habilitée dans l'entité reçoit 404 (personnel), jamais l'objet.
  { route: 'GET /api/notifications/:id', tool: 'get_notification', id: (ent) => objets[ent.code].notification, personnel: true },
  // 0.20.0 (point 1, CYC-03) : tâches d'une demande de l'autre entité, et une tâche de l'autre entité.
  { route: 'GET /api/demandes/:id/taches', tool: 'list_taches_demande', id: (ent) => objets[ent.code].demande },
  { route: 'GET /api/taches/:id', tool: 'get_tache', id: (ent) => objets[ent.code].tache },
  // 0.20.0 (point 3, PLA-02) : ouvriers proposés pour une tâche de l'autre entité.
  { route: 'GET /api/taches/:id/suggestions', tool: 'suggerer_affectation_tache', id: (ent) => objets[ent.code].tache },
  // 0.22.0 (étape 18, point 1 ; OUV-02) : fiche d'intervention d'une tâche de l'autre entité.
  { route: 'GET /api/taches/:id/intervention', tool: 'get_intervention', id: (ent) => objets[ent.code].tache },
  // 0.36.0 (point 5 ; PRE-04) : liste de contrôle d'une tâche.
  { route: 'GET /api/taches/:id/controles', tool: 'get_controles_tache', id: (ent) => objets[ent.code].tache },
  // 0.22.0 (point 5 bis, OUV-04) : photos avant et après d'une tâche.
  { route: 'GET /api/taches/:id/photos', tool: 'list_photos_tache', id: (ent) => objets[ent.code].tache },
  { route: 'GET /api/demandes/:id/photos-taches', tool: 'list_photos_demande', id: (ent) => objets[ent.code].demande },
  { route: 'GET /api/taches/photos/:id/fichier', tool: null, id: (ent) => objets[ent.code].photo },
  // 0.23.0 (point 4, OUV-09) : image de la signature d'une tâche de l'autre entité.
  { route: 'GET /api/taches/:id/signature/fichier', tool: null, id: (ent) => objets[ent.code].tache },
  // 0.25.0 (étape 21 A, point 1 ; PLA-07, EXT-01) : bon de travail PDF, prestation et rapport d'une tâche confiée à un prestataire.
  { route: 'GET /api/taches/:id/bon', tool: null, id: (ent) => objets[ent.code].tache },
  // 0.33.0 (« démo », point 1) : bon de travail d'une demande, aux rubriques du bon 3P.
  { route: 'GET /api/demandes/:id/bon', tool: null, id: (ent) => objets[ent.code].demande },
  { route: 'GET /api/taches/:id/prestation', tool: 'get_prestation_tache', id: (ent) => objets[ent.code].tacheExterne },
  { route: 'GET /api/taches/rapports/:id/fichier', tool: null, id: (ent) => objets[ent.code].rapport },
  // 0.25.0 (point 2, PLA-09) : garde de l'entité.
  { route: 'GET /api/gardes/:id', tool: 'get_garde', id: (ent) => objets[ent.code].garde },
  // 0.22.0 (point 7, AID-01) : document de référence et son fichier.
  { route: 'GET /api/documents/:id', tool: 'get_document', id: (ent) => objets[ent.code].document },
  { route: 'GET /api/documents/fichiers/:id', tool: null, id: (ent) => objets[ent.code].documentFichier },
  // 0.21.0 (point 2, PLA-04) : indisponibilité d'un ouvrier.
  { route: 'GET /api/indisponibilites/:id', tool: 'get_indisponibilite', id: (ent) => objets[ent.code].indispo },
];

/** Écritures cloisonnées : même attente, 403 depuis l'autre entité, et l'objet n'a pas bougé. */
const ECRITURES = [
  { route: 'PUT /api/lieux/:id', body: { nom_fr: 'Piraté' }, tool: 'update_lieu', id: (ent) => objets[ent.code].lieu },
  { route: 'DELETE /api/lieux/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_lieu', id: (ent) => objets[ent.code].lieu },
  { route: 'POST /api/lieux/:id/photo', raw: true, tool: null, id: (ent) => objets[ent.code].lieu },
  { route: 'DELETE /api/lieux/:id/photo', body: {}, tool: 'prepare_delete_lieu_photo', id: (ent) => objets[ent.code].lieu },
  // 0.35.0 (étape 27, point 3 ; PAT-01) : fiche de bâtiment.
  { route: 'PUT /api/lieux/:id/fiche-batiment', body: { annee_construction: 1990 }, tool: 'update_fiche_batiment', id: (ent) => objets[ent.code].lieu },
  // 0.35.0 (étape 27, point 1 ; REF-05) : écritures d'un équipement.
  { route: 'PUT /api/equipements/:id', body: { nom_fr: 'Piraté' }, tool: 'update_equipement', id: (ent) => objets[ent.code].equipement },
  { route: 'DELETE /api/equipements/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_equipement', id: (ent) => objets[ent.code].equipement },
  { route: 'POST /api/equipements/:id/photo', raw: true, tool: null, id: (ent) => objets[ent.code].equipement },
  { route: 'DELETE /api/equipements/:id/photo', body: {}, tool: 'prepare_delete_equipement_photo', id: (ent) => objets[ent.code].equipement },
  // 0.35.0 (étape 27, point 4 ; PAT-03) : écritures d'un document versionné.
  { route: 'PUT /api/documents-patrimoine/:id', body: { titre: 'Piraté' }, tool: 'update_document_patrimoine', id: (ent) => objets[ent.code].docPatrimoine },
  { route: 'DELETE /api/documents-patrimoine/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_document_patrimoine', id: (ent) => objets[ent.code].docPatrimoine },
  { route: 'POST /api/documents-patrimoine/:id/versions', raw: true, tool: null, id: (ent) => objets[ent.code].docPatrimoine },
  // 0.35.0 (étape 27, point 6 ; PAT-07) : écritures d'une action du plan pluriannuel.
  { route: 'PUT /api/plan-pluriannuel/:id', body: { titre: 'Piraté' }, tool: 'update_action_pluriannuelle', id: (ent) => objets[ent.code].actionPlan },
  { route: 'DELETE /api/plan-pluriannuel/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_action_pluriannuelle', id: (ent) => objets[ent.code].actionPlan },
  // 0.36.0 (point 1) : écritures d'un plan préventif.
  { route: 'PUT /api/plans-preventifs/:id', body: { titre: 'Piraté' }, tool: 'update_plan_preventif', id: (ent) => objets[ent.code].planPreventif },
  { route: 'DELETE /api/plans-preventifs/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_plan_preventif', id: (ent) => objets[ent.code].planPreventif },
  { route: 'PUT /api/compteurs/:id', body: { nom_fr: 'Piraté' }, tool: 'update_compteur', id: (ent) => objets[ent.code].compteur },
  { route: 'DELETE /api/compteurs/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_compteur', id: (ent) => objets[ent.code].compteur },
  { route: 'POST /api/compteurs/:id/releves', body: { valeur: 999 }, tool: 'enregistrer_releve_compteur', id: (ent) => objets[ent.code].compteur },
  { route: 'POST /api/compteurs/:id/remplacement', body: { valeur_fin: 999 }, tool: 'remplacer_compteur', id: (ent) => objets[ent.code].compteur },
  { route: 'POST /api/compteurs/releves/:id/annuler', body: { motif: 'Piraté' }, tool: 'prepare_annuler_releve_compteur', id: (ent) => objets[ent.code].releveCompteur },
  { route: 'PUT /api/controles/:id', body: { prochaine_echeance: '2035-01-01', raison: 'Piraté' }, tool: 'update_controle', id: (ent) => objets[ent.code].controle },
  { route: 'DELETE /api/controles/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_controle', id: (ent) => objets[ent.code].controle },
  { route: 'POST /api/controles/:id/passages', body: { date_controle: '2026-01-05', organisme: 'Piraté', resultat: 'conforme' }, tool: 'enregistrer_passage_controle', id: (ent) => objets[ent.code].controle },
  { route: 'POST /api/controles/passages/:id/annuler', body: { motif: 'Piraté' }, tool: 'prepare_annuler_passage_controle', id: (ent) => objets[ent.code].passageControle },
  { route: 'POST /api/controles/passages/:id/rapports', raw: true, tool: null, id: (ent) => objets[ent.code].passageControle },
  { route: 'POST /api/controles/remarques/:id/lever', body: { explication: 'Piraté' }, tool: 'lever_remarque_controle', id: (ent) => objets[ent.code].remarqueControle },
  { route: 'POST /api/controles/remarques/:id/rouvrir', body: { explication: 'Piraté' }, tool: 'rouvrir_remarque_controle', id: (ent) => objets[ent.code].remarqueControle },
  { route: 'POST /api/controles/remarques/:id/fiche', body: { categorie_id: 1 }, tool: 'creer_fiche_remarque_controle', id: (ent) => objets[ent.code].remarqueControle },
  { route: 'PUT /api/types-controle/:id', body: { libelle_fr: 'Piraté' }, tool: 'update_type_controle', id: (ent) => objets[ent.code].typeControle },
  { route: 'POST /api/types-controle/:id/versions', body: { date_effet: '2030-01-01', article: 'Piraté' }, tool: 'ajouter_version_type_controle', id: (ent) => objets[ent.code].typeControle },
  { route: 'POST /api/types-controle/:id/relecture', body: { numero: 1, validee_le: '2026-01-01' }, tool: 'noter_relecture_type_controle', id: (ent) => objets[ent.code].typeControle },
  { route: 'DELETE /api/types-controle/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_type_controle', id: (ent) => objets[ent.code].typeControle },
  { route: 'POST /api/plans-preventifs/:id/generer', body: {}, tool: 'generer_fiche_preventive', id: (ent) => objets[ent.code].planPreventif },
  { route: 'PUT /api/listes-valeurs/:id', body: { libelle_fr: 'Piraté' }, tool: 'update_liste_valeur', id: (ent) => objets[ent.code].valeur },
  { route: 'DELETE /api/listes-valeurs/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_liste_valeur', id: (ent) => objets[ent.code].valeur },
  { route: 'PUT /api/categories/:id', body: { libelle_fr: 'Piraté' }, tool: 'update_categorie', id: (ent) => objets[ent.code].categorie },
  { route: 'DELETE /api/categories/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_categorie', id: (ent) => objets[ent.code].categorie },
  { route: 'PUT /api/jours-non-ouvres/:id', body: { libelle_fr: 'Piraté' }, tool: 'update_jour_non_ouvre', id: (ent) => objets[ent.code].jour },
  { route: 'DELETE /api/jours-non-ouvres/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_jour_non_ouvre', id: (ent) => objets[ent.code].jour },
  { route: 'POST /api/demandes/:id/suivre', body: { remarque: 'Piraté' }, tool: 'suivre_demande', id: (ent) => objets[ent.code].demande },
  { route: 'POST /api/categories/:id/questions', body: { question_fr: 'Piraté', question_nl: 'Piraté', type: 'oui_non' }, tool: 'create_question_categorie', id: (ent) => objets[ent.code].categorie },
  { route: 'PUT /api/questions-categorie/:id', body: { question_fr: 'Piraté' }, tool: 'update_question_categorie', id: (ent) => objets[ent.code].question },
  { route: 'DELETE /api/questions-categorie/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_question_categorie', id: (ent) => objets[ent.code].question },
  { route: 'DELETE /api/pieces/:id', body: {}, tool: 'prepare_delete_piece', id: (ent) => objets[ent.code].piece },
  // 0.9.0 (GES-04) : qualification d'une demande de l'autre entité, avec une catégorie et un lieu de l'autre entité.
  { route: 'POST /api/demandes/:id/qualifier', body: { categorie_id: 1, lieu_id: 1, priorite: 'P3' }, tool: 'qualifier_demande', id: (ent) => objets[ent.code].demande },
  // 0.11.0 : traitement d'une question métier de l'autre entité.
  { route: 'PUT /api/tickets/:id', body: { priority: 'P1', reason: 'Piraté' }, tool: 'update_ticket', id: (ent) => objets[ent.code].ticket },
  { route: 'POST /api/tickets/:id/status', body: { to: 'in_progress' }, tool: 'prepare_change_ticket_status', id: (ent) => objets[ent.code].ticket },
  { route: 'POST /api/tickets/:id/messages', body: { body: 'Piraté' }, tool: 'add_ticket_message', id: (ent) => objets[ent.code].ticket },
  // 0.12.0 : FAQ de l'autre entité, et question métier de l'autre entité transformée en entrée.
  { route: 'PUT /api/faq/:id', body: { question_fr: 'Piraté' }, tool: 'update_faq', id: (ent) => objets[ent.code].faq },
  { route: 'DELETE /api/faq/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_faq', id: (ent) => objets[ent.code].faq },
  // 0.14.0 : changement d'état (annulation) d'une demande de l'autre entité.
  { route: 'POST /api/demandes/:id/transitions', body: { etat: 'annulee', commentaire: 'Piraté' }, tool: 'prepare_change_etat_demande', id: (ent) => objets[ent.code].demande },
  // 0.16.0 (GES-06) : fusion d'une demande de l'autre entité.
  { route: 'POST /api/demandes/:id/fusionner', body: { principale_id: 1 }, tool: 'prepare_fusionner_demande', id: (ent) => objets[ent.code].demande },
  { route: 'POST /api/demandes/:id/decouper', body: { parties: [{ description: 'Piraté, deuxième problème.' }] }, tool: 'prepare_decouper_demande', id: (ent) => objets[ent.code].demande },
  // 0.14.0, point 5 : complément, annulation et pièce ajoutée à une demande de l'autre entité.
  { route: 'PUT /api/demandes/:id', body: { complement: 'Piraté' }, tool: 'complete_demande', id: (ent) => objets[ent.code].demande },
  { route: 'DELETE /api/demandes/:id', body: { motif: 'Piraté' }, tool: 'prepare_cancel_demande', id: (ent) => objets[ent.code].demande },
  { route: 'POST /api/demandes/:id/pieces', raw: true, tool: null, id: (ent) => objets[ent.code].demande },
  { route: 'POST /api/demandes/:id/avis', body: { note: 1 }, tool: 'give_avis_demande', id: (ent) => objets[ent.code].demande },
  // 0.15.0 : message, commentaire interne et pièce de message sur une demande de l'autre entité.
  { route: 'POST /api/demandes/:id/messages', body: { texte: 'Piraté' }, tool: 'add_message_demande', id: (ent) => objets[ent.code].demande },
  { route: 'POST /api/demandes/:id/messages', body: { texte: 'Piraté', interne: true }, tool: 'add_message_demande', id: (ent) => objets[ent.code].demande },
  { route: 'POST /api/demandes/:id/messages/pieces', raw: true, tool: null, id: (ent) => objets[ent.code].demande },
  { route: 'PUT /api/modeles-reponse/:id', body: { titre_fr: 'Piraté' }, tool: 'update_modele_reponse', id: (ent) => objets[ent.code].modele },
  { route: 'DELETE /api/modeles-reponse/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_modele_reponse', id: (ent) => objets[ent.code].modele },
  // 0.26.0 (point 1, DEM-14, GES-10) : modèle de demande fréquente ; fiche fille d'une demande de l'autre entité.
  { route: 'PUT /api/modeles-demande/:id', body: { titre_fr: 'Piraté' }, tool: 'update_modele_demande', id: (ent) => objets[ent.code].modeleDemande },
  { route: 'DELETE /api/modeles-demande/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_modele_demande', id: (ent) => objets[ent.code].modeleDemande },
  { route: 'POST /api/demandes/:id/fille', body: { description: 'Piraté depuis l’autre entité' }, tool: 'create_demande_fille', id: (ent) => objets[ent.code].demande },
  // 0.27.0 (étapes 22 et 23) : salle modifiée ou désactivée, réservation confirmée, refusée ou annulée dans l'autre entité.
  { route: 'PUT /api/salles/:id', body: { regles_fr: 'Piraté', regles_nl: 'Gekaapt' }, tool: 'update_salle', id: (ent) => objets[ent.code].salle },
  { route: 'DELETE /api/salles/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_salle', id: (ent) => objets[ent.code].salle },
  { route: 'POST /api/reservations/:id/confirmer', body: {}, tool: 'confirmer_reservation', id: (ent) => objets[ent.code].reservation },
  { route: 'POST /api/reservations/:id/refuser', body: { motif: 'Piraté' }, tool: 'refuser_reservation', id: (ent) => objets[ent.code].reservation },
  { route: 'POST /api/reservations/:id/annuler', body: { motif: 'Piraté' }, tool: 'prepare_annuler_reservation', id: (ent) => objets[ent.code].reservation },
  // 0.29.0 (étape 24) : fermeture levée, adresse créée ou révoquée dans l'autre entité.
  { route: 'DELETE /api/salles/fermetures/:id', body: {}, tool: 'prepare_lever_fermeture_salle', id: (ent) => objets[ent.code].fermeture },
  { route: 'POST /api/salles/:id/jetons', body: { type: 'ecran' }, tool: 'create_jeton_salle', id: (ent) => objets[ent.code].salle },
  { route: 'DELETE /api/salles/jetons/:id', body: {}, tool: 'prepare_revoquer_jeton_salle', id: (ent) => objets[ent.code].jeton },
  // 0.29.0 (point 3 ; SAL-09) : clé corrigée ou désactivée, clé de l'autre entité rendue.
  { route: 'PUT /api/salles/cles/:id', body: { numero: 'Piraté' }, tool: 'update_cle_salle', id: (ent) => objets[ent.code].cle },
  { route: 'DELETE /api/salles/cles/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_cle_salle', id: (ent) => objets[ent.code].cle },
  { route: 'POST /api/salles/remises/:id/retour', body: {}, tool: 'rendre_cle', id: (ent) => objets[ent.code].remise },
  // 0.30.0 (étape 25, points 1 et 2) : article modifié, désactivé, photo déposée ou effacée, unité ajoutée, corrigée ou
  // désactivée, mise hors service ou remise en service dans l'autre entité.
  { route: 'PUT /api/materiel/:id', body: { nom_fr: 'Piraté' }, tool: 'update_materiel', id: (ent) => objets[ent.code].article },
  { route: 'DELETE /api/materiel/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_materiel', id: (ent) => objets[ent.code].article },
  { route: 'POST /api/materiel/:id/photo', raw: true, id: (ent) => objets[ent.code].article },
  { route: 'DELETE /api/materiel/:id/photo', body: {}, tool: 'prepare_delete_materiel_photo', id: (ent) => objets[ent.code].article },
  { route: 'POST /api/materiel/:id/unites', body: { numero: 'Piraté' }, tool: 'add_unite_materiel', id: (ent) => objets[ent.code].articleUnites },
  { route: 'PUT /api/materiel/unites/:id', body: { numero: 'Piraté' }, tool: 'update_unite_materiel', id: (ent) => objets[ent.code].unite },
  { route: 'DELETE /api/materiel/unites/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_unite_materiel', id: (ent) => objets[ent.code].unite },
  { route: 'POST /api/materiel/:id/hors-service', body: { quantite: 1, motif: 'Piraté' }, tool: 'mettre_hors_service_materiel', id: (ent) => objets[ent.code].article },
  { route: 'POST /api/materiel/hors-service/:id/remise', body: {}, tool: 'remise_en_service_materiel', id: (ent) => objets[ent.code].horsService },
  // 0.30.0 (étape 25, point 3) : prêt de l'autre entité accordé, refusé ou annulé.
  { route: 'POST /api/prets/:id/confirmer', body: {}, tool: 'confirmer_pret', id: (ent) => objets[ent.code].pret },
  { route: 'POST /api/prets/:id/refuser', body: { motif: 'Piraté' }, tool: 'refuser_pret', id: (ent) => objets[ent.code].pret },
  { route: 'POST /api/prets/:id/annuler', body: { motif: 'Piraté' }, tool: 'prepare_annuler_pret', id: (ent) => objets[ent.code].pret },
  // 0.31.0 (étape 26, points 2 et 3) : remise, retour, signature et photo d'un prêt de l'autre entité.
  { route: 'POST /api/prets/:id/remise', body: { remis_a: 'Piraté' }, tool: 'remettre_pret', id: (ent) => objets[ent.code].pret },
  { route: 'POST /api/prets/:id/retour', body: {}, tool: 'retour_pret', id: (ent) => objets[ent.code].pret },
  { route: 'POST /api/prets/:id/signature', body: { moment: 'remise', signataire: 'Piraté', image: `data:image/png;base64,${'A'.repeat(40)}` }, tool: null, id: (ent) => objets[ent.code].pret },
  { route: 'POST /api/prets/:id/photos', raw: true, tool: null, id: (ent) => objets[ent.code].pret },
  // 0.32.0 (étape 26 bis) : plan d'une configuration d'une salle de l'autre entité, déposé ou effacé.
  { route: 'POST /api/salles/:id/plans/:configuration_id', raw: true, tool: null, id: (ent) => objets[ent.code].salle },
  { route: 'DELETE /api/salles/:id/plans/:configuration_id', get body() { return { configuration_id: objets.BB.configuration }; }, tool: 'prepare_delete_plan_salle',
    id: (ent) => objets[ent.code].salle },
  { route: 'DELETE /api/demandes/:id/suivre', body: {}, tool: 'prepare_ne_plus_suivre_demande', id: (ent) => objets[ent.code].demande },
  { route: 'POST /api/demandes/:id/messages/lu', body: {}, tool: 'mark_messages_lus', id: (ent) => objets[ent.code].demande },
  { route: 'PUT /api/notifications/:id/lue', body: {}, tool: 'marquer_notification_lue', id: (ent) => objets[ent.code].notification },
  // 0.20.0 (point 1, CYC-03) : tâche ajoutée, modifiée ou passée sur une demande de l'autre entité.
  { route: 'POST /api/demandes/:id/taches', body: { titre: 'Piraté' }, tool: 'create_tache', id: (ent) => objets[ent.code].demande },
  { route: 'PUT /api/taches/:id', body: { titre: 'Piraté' }, tool: 'update_tache', id: (ent) => objets[ent.code].tache },
  { route: 'POST /api/taches/:id/etat', body: { etat: 'annulee', motif: 'Piraté' }, tool: 'prepare_change_etat_tache', id: (ent) => objets[ent.code].tache },
  { route: 'PUT /api/taches/:id/affectation', body: { date_prevue: '2099-01-01' }, tool: 'affecter_tache', id: (ent) => objets[ent.code].tache },
  // 0.22.0 (étape 18, point 2 ; OUV-03) : pause, reprise et heures d'une tâche de l'autre entité.
  { route: 'POST /api/taches/:id/pause', body: {}, tool: 'pause_tache', id: (ent) => objets[ent.code].tache },
  { route: 'POST /api/taches/:id/reprise', body: {}, tool: 'reprendre_tache', id: (ent) => objets[ent.code].tache },
  { route: 'POST /api/taches/:id/photos', raw: true, query: '?moment=avant', tool: null, id: (ent) => objets[ent.code].tache },
  { route: 'DELETE /api/taches/photos/:id', body: {}, tool: 'prepare_delete_photo_tache', id: (ent) => objets[ent.code].photo },
  { route: 'PUT /api/documents/:id', body: { titre_fr: 'Piraté' }, tool: 'update_document', id: (ent) => objets[ent.code].document },
  { route: 'DELETE /api/documents/:id', body: { motif: 'Piraté' }, tool: 'prepare_deactivate_document', id: (ent) => objets[ent.code].document },
  { route: 'POST /api/documents/:id/fichiers', raw: true, query: '?langue=fr', tool: null, id: (ent) => objets[ent.code].document },
  { route: 'PUT /api/taches/:id/heures', body: { debut: '2026-01-05T08:00:00Z' }, tool: 'corriger_heures_tache', id: (ent) => objets[ent.code].tache },
  // 0.23.0 (étape 19, point 1 ; OUV-04) : compte rendu d'une tâche de l'autre entité.
  { route: 'PUT /api/taches/:id/compte-rendu', body: { compte_rendu: 'Piraté' }, tool: 'set_compte_rendu_tache', id: (ent) => objets[ent.code].tache },
  // 0.36.0 (point 5 ; PRE-04) : réponses d'une liste de contrôle, fiche corrective d'un point.
  { route: 'PUT /api/taches/:id/controles', body: { reponses: [{ ordre: 1, coche: 1 }] }, tool: 'repondre_controles_tache', id: (ent) => objets[ent.code].tache },
  { route: 'POST /api/taches/:id/controles/:ordre/corrective', body: {}, ordre: 1, tool: 'creer_fiche_corrective', id: (ent) => objets[ent.code].tache },
  // 0.23.0 (point 2 ; OUV-05) : mise en attente et reprise d'une tâche de l'autre entité.
  { route: 'POST /api/taches/:id/attente', body: { motif_id: 1 }, tool: 'mettre_en_attente_tache', id: (ent) => objets[ent.code].tache },
  { route: 'POST /api/taches/:id/fin-attente', body: {}, tool: 'reprendre_apres_attente_tache', id: (ent) => objets[ent.code].tache },
  // 0.23.0 (point 3 ; OUV-08) : demande signalée depuis une tâche de l'autre entité.
  { route: 'POST /api/taches/:id/signature', body: { signataire: 'Piraté', image: `data:image/png;base64,${png().toString('base64')}` }, tool: null, id: (ent) => objets[ent.code].tache },
  { route: 'POST /api/taches/:id/demande', body: { description: 'Piraté depuis l’autre entité', categorie_id: 1 }, tool: 'signaler_depuis_tache', id: (ent) => objets[ent.code].tache },
  // 0.25.0 (étape 21 A, point 1 ; EXT-01, EXT-02).
  { route: 'PUT /api/taches/:id/prestation', body: { reference: 'Piraté' }, tool: 'set_prestation_tache', id: (ent) => objets[ent.code].tacheExterne },
  { route: 'POST /api/taches/:id/rapports', raw: true, tool: null, id: (ent) => objets[ent.code].tacheExterne },
  { route: 'POST /api/taches/:id/envoi-prestataire', body: {}, tool: 'prepare_envoyer_tache_prestataire', id: (ent) => objets[ent.code].tacheExterne },
  { route: 'DELETE /api/taches/rapports/:id', tool: 'prepare_delete_rapport_tache', id: (ent) => objets[ent.code].rapport },
  // 0.25.0 (point 2, PLA-09).
  { route: 'PUT /api/gardes/:id', body: { fin: '2099-12-31 08:00' }, tool: 'update_garde', id: (ent) => objets[ent.code].garde },
  { route: 'DELETE /api/gardes/:id', tool: 'prepare_delete_garde', id: (ent) => objets[ent.code].garde },
  { route: 'PUT /api/indisponibilites/:id', body: { motif: 'autre' }, tool: 'update_indisponibilite', id: (ent) => objets[ent.code].indispo },
  { route: 'DELETE /api/indisponibilites/:id', tool: 'prepare_delete_indisponibilite', id: (ent) => objets[ent.code].indispo },
  { route: 'POST /api/tickets/:id/faq', body: { question_fr: 'Piraté', question_nl: 'Piraté', answer_fr: 'Piraté', answer_nl: 'Piraté' }, tool: 'create_faq_from_ticket', id: (ent) => objets[ent.code].ticket },
];

/** Dépôt d'une pièce jointe au brouillon (formulaire multipart), comme le navigateur. */
async function deposerPiece(c) {
  const body = new FormData();
  body.append('fichier', new Blob([jpeg()], { type: 'image/jpeg' }), 'photo.jpg');
  const res = await fetch(`${srv.base}/api/demandes/brouillon/pieces`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body });
  return { status: res.status, body: await res.json() };
}

/** Dépôt d'une photo « avant » sur une tâche (formulaire multipart), comme le navigateur. */
async function deposerPhoto(c, tacheId) {
  const body = new FormData();
  body.append('fichier', new Blob([jpeg()], { type: 'image/jpeg' }), 'photo.jpg');
  const res = await fetch(`${srv.base}/api/taches/${tacheId}/photos?moment=avant`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body });
  return { status: res.status, body: await res.json() };
}

const tool = async (c, name, args) => JSON.parse((await c.mcp('tools/call', { name, arguments: args })).body.result.content[0].text);

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  // Gestionnaire et responsable dans leur seule entité : tous les droits d'écriture métier, aucun dans l'autre.
  gestA = await person(srv.base, admin, 'gest.a@exemple.test', ea.id, [[ea.id, 'gestionnaire'], [ea.id, 'responsable']]);
  gestB = await person(srv.base, admin, 'gest.b@exemple.test', eb.id, [[eb.id, 'gestionnaire'], [eb.id, 'responsable']]);
  multi = await person(srv.base, admin, 'multi@exemple.test', ea.id, [[ea.id, 'responsable'], [eb.id, 'responsable']]);
  for (const [c, ent] of [[gestA, ea], [gestB, eb]]) {
    const lieu = await c.post('/api/lieux', { nature: 'site', code: 'S1', nom_fr: `Site ${ent.code}`, nom_nl: `Site ${ent.code}` });
    assert.equal(lieu.status, 201, JSON.stringify(lieu.body));
    const valeur = (await c.get('/api/listes-valeurs?liste=type_lieu')).body.data[0];
    const categorie = (await c.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
    const jour = (await c.get('/api/jours-non-ouvres?nature=conge')).body.data[0];
    const piece = await deposerPiece(c);
    assert.equal(piece.status, 201, JSON.stringify(piece.body));
    const demande = await c.post('/api/demandes', { lieu_id: lieu.body.data.id, categorie_id: categorie.id, description: `Lampe en panne ${ent.code}` });
    assert.equal(demande.status, 201, JSON.stringify(demande.body));
    assert.equal(demande.body.data.pieces.length, 1, 'la pièce du brouillon passe à la demande');
    const plomberie = (await c.get('/api/categories?niveau=domaine&q=plomberie')).body.data[0];
    const question = (await c.get(`/api/categories/${plomberie.id}/questions`)).body.data[0];
    // Question métier déposée par un demandeur de l'entité : le gestionnaire de l'entité la traite, ce n'est pas la sienne.
    const demandeur = await person(srv.base, admin, `demandeur.${ent.code}@exemple.test`, ent.id);
    const ticket = await demandeur.post('/api/tickets', { type: 'question', title: `Question ${ent.code}` });
    assert.equal(ticket.status, 201, JSON.stringify(ticket.body));
    const faq = await c.post('/api/faq', { question_fr: `Question ${ent.code}`, question_nl: `Vraag ${ent.code}`, answer_fr: 'Réponse', answer_nl: 'Antwoord' });
    assert.equal(faq.status, 201, JSON.stringify(faq.body));
    const modele = (await c.get('/api/modeles-reponse')).body.data[0];
    const modeleDemande = await c.post('/api/modeles-demande', { titre_fr: `Ampoule ${ent.code}`, titre_nl: `Lamp ${ent.code}`, categorie_id: categorie.id });
    assert.equal(modeleDemande.status, 201, JSON.stringify(modeleDemande.body));
    // 0.17.0 : accusé de réception de la demande, dans la cloche de qui l'a déposée.
    const notification = (await c.get('/api/notifications')).body.data.find((n) => n.objet_id === demande.body.data.id);
    assert.ok(notification, 'accusé de réception de la demande');
    // 0.20.0 (point 1, CYC-03) : une tâche sur la demande de l'entité.
    const tache = await c.post(`/api/demandes/${demande.body.data.id}/taches`, { titre: `Tâche ${ent.code}` });
    assert.equal(tache.status, 201, JSON.stringify(tache.body));
    // 0.22.0 (point 5 bis, OUV-04) : une photo « avant » sur la tâche, déposée par le service.
    const photo = await deposerPhoto(c, tache.body.data.id);
    assert.equal(photo.status, 201, JSON.stringify(photo.body));
    // 0.23.0 (point 4, OUV-09) : une signature sur la tâche, donnée par le service.
    const signature = await c.post(`/api/taches/${tache.body.data.id}/signature`, { signataire: `Responsable ${ent.code}`, image: `data:image/png;base64,${png().toString('base64')}` });
    assert.equal(signature.status, 200, JSON.stringify(signature.body));
    // 0.22.0 (point 7, AID-01) : un document de référence et son fichier.
    const document = await c.post('/api/documents', { titre_fr: `Procédure ${ent.code}`, titre_nl: `Procedure ${ent.code}`, roles: ['gestionnaire'] });
    assert.equal(document.status, 201, JSON.stringify(document.body));
    const fd = new FormData();
    fd.append('fichier', new Blob([jpeg()], { type: 'image/jpeg' }), 'affiche.jpg');
    const docF = await fetch(`${srv.base}/api/documents/${document.body.data.id}/fichiers?langue=fr`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body: fd });
    assert.equal(docF.status, 201);
    const documentFichier = (await docF.json()).data.fichiers[0].id;
    // 0.21.0 (point 2, PLA-04) : un ouvrier de l'entité et son indisponibilité.
    const ouvrier = await person(srv.base, admin, `ouvrier.${ent.code}@exemple.test`, ent.id, [[ent.id, 'ouvrier']]);
    const indispo = await c.post('/api/indisponibilites', { user_id: ouvrier.id, du: '2099-03-02', motif: 'conge' });
    assert.equal(indispo.status, 201, JSON.stringify(indispo.body));
    // 0.25.0 (point 1, EXT-01) : une deuxième tâche confiée à un prestataire de l'entité, avec un rapport joint.
    const prestataire = await c.post('/api/prestataires', { nom: `Entreprise ${ent.code}`, langue: 'fr', courriel: `contact.${ent.code}@exemple.test` });
    assert.equal(prestataire.status, 201, JSON.stringify(prestataire.body));
    const tacheExterne = await c.post(`/api/demandes/${demande.body.data.id}/taches`, { titre: `Tâche externe ${ent.code}` });
    const confiee = await c.put(`/api/taches/${tacheExterne.body.data.id}/affectation`, { prestataire_id: prestataire.body.data.id });
    assert.equal(confiee.status, 200, JSON.stringify(confiee.body));
    const fr = new FormData();
    fr.append('fichier', new Blob([jpeg()], { type: 'image/jpeg' }), 'rapport.jpg');
    const rapportR = await fetch(`${srv.base}/api/taches/${tacheExterne.body.data.id}/rapports`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body: fr });
    assert.equal(rapportR.status, 201);
    const rapport = (await rapportR.json()).data.id;
    const garde = await c.post('/api/gardes', { user_id: ouvrier.id, debut: '2099-03-06 18:00', fin: '2099-03-09 07:00' });
    assert.equal(garde.status, 201, JSON.stringify(garde.body));
    // 0.27.0 (étapes 22 et 23) : une salle à valider sur un local de l'entité, et une réservation en attente.
    const typeSalle = (await c.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
    const local = await c.post('/api/lieux', { nature: 'local', code: 'SR1', nom_fr: `Salle ${ent.code}`, nom_nl: `Zaal ${ent.code}`, parent_id: lieu.body.data.id, type_id: typeSalle });
    assert.equal(local.status, 201, JSON.stringify(local.body));
    const reunion = (await c.get('/api/listes-valeurs?liste=configuration_salle&limit=200')).body.data.find((v) => v.code === 'reunion').id;
    const salle = await c.post('/api/salles', { lieu_id: local.body.data.id, capacites: [{ configuration_id: reunion, capacite: 20 }],
      horaires: [1, 2, 3, 4, 5, 6, 7].map((jour) => ({ jour, debut: '07:00', fin: '21:00' })) });
    assert.equal(salle.status, 201, JSON.stringify(salle.body));
    const reservation = await demandeur.post('/api/reservations', { salle_id: salle.body.data.id, date: dansJours(10), heure_debut: '10:00', heure_fin: '11:00',
      objet: `Réunion ${ent.code}`, nombre: 5, configuration_id: reunion, beneficiaire: 'interne', services: [] });
    assert.equal(reservation.status, 201, JSON.stringify(reservation.body));
    // 0.29.0 (étape 24) : une fermeture lointaine (elle n'annule pas la réservation) et une adresse d'écran.
    const motifFermeture = (await c.get('/api/listes-valeurs?liste=motif_fermeture_salle&limit=200')).body.data.find((v) => v.code === 'travaux').id;
    const fermeture = await c.post('/api/salles/fermetures', { salle_id: salle.body.data.id, du: dansJours(100), au: dansJours(101), motif_id: motifFermeture });
    assert.equal(fermeture.status, 201, JSON.stringify(fermeture.body));
    const jeton = await c.post(`/api/salles/${salle.body.data.id}/jetons`, { type: 'flux' });
    assert.equal(jeton.status, 201, JSON.stringify(jeton.body));
    // 0.29.0 (point 3) : une clé de la salle, remise pour la réservation.
    const cle = await c.post('/api/salles/cles', { salle_id: salle.body.data.id, type: 'cle', numero: `K-${ent.code}` });
    assert.equal(cle.status, 201, JSON.stringify(cle.body));
    const remise = await c.post('/api/salles/remises', { cle_id: cle.body.data.id, reservation_id: reservation.body.data.id, retour_prevu_le: `${dansJours(11)} 18:00` });
    assert.equal(remise.status, 201, JSON.stringify(remise.body));
    // 0.30.0 (étape 25) : un article en quantité (une mise hors service en cours) et un article à l'unité.
    const article = await c.post('/api/materiel', { code: `CH-${ent.code}`, nom_fr: `Chaises ${ent.code}`, nom_nl: `Stoelen ${ent.code}`, suivi: 'quantite', quantite_totale: 50 });
    assert.equal(article.status, 201, JSON.stringify(article.body));
    const articleUnites = await c.post('/api/materiel', { code: `SO-${ent.code}`, nom_fr: `Sono ${ent.code}`, nom_nl: `Geluid ${ent.code}`, suivi: 'unite', unites: ['1', '2'] });
    assert.equal(articleUnites.status, 201, JSON.stringify(articleUnites.body));
    const horsService = await c.post(`/api/materiel/${article.body.data.id}/hors-service`, { quantite: 2, motif: 'Cassées' });
    assert.equal(horsService.status, 201, JSON.stringify(horsService.body));
    const pret = await demandeur.post('/api/prets', { debut: `${dansJours(12)} 10:00`, fin: `${dansJours(12)} 18:00`, objet: `Fête ${ent.code}`, mode: 'retrait',
      lignes: [{ article_id: article.body.data.id, quantite: 5 }] });
    assert.equal(pret.status, 201, JSON.stringify(pret.body));
    // 0.35.0 (étape 27, point 1) : un équipement dans la salle.
    const equipement = await c.post('/api/equipements', { code: `EQ-${ent.code}`, nom_fr: `Projecteur ${ent.code}`, nom_nl: `Projector ${ent.code}`, lieu_id: local.body.data.id });
    assert.equal(equipement.status, 201, JSON.stringify(equipement.body));
    // 0.35.0 (étape 27, point 4) : un document versionné de l'équipement, une version déposée.
    const docPatrimoine = await c.post('/api/documents-patrimoine', { equipement_id: equipement.body.data.id, titre: `Notice ${ent.code}` });
    assert.equal(docPatrimoine.status, 201, JSON.stringify(docPatrimoine.body));
    const formVersion = new FormData();
    formVersion.append('fichier', new Blob([Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n')], { type: 'application/pdf' }), 'notice.pdf');
    const versionPatrimoine = await fetch(`${srv.base}/api/documents-patrimoine/${docPatrimoine.body.data.id}/versions`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body: formVersion });
    assert.equal(versionPatrimoine.status, 201);
    // 0.35.0 (étape 27, point 6) : un bâtiment sous le site et une action de son plan pluriannuel.
    const batimentPlan = await c.post('/api/lieux', { nature: 'batiment', code: 'BP1', nom_fr: `Bâtiment ${ent.code}`, nom_nl: `Gebouw ${ent.code}`, parent_id: lieu.body.data.id });
    assert.equal(batimentPlan.status, 201, JSON.stringify(batimentPlan.body));
    const anneePlan = Number(new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' }).slice(0, 4)) + 1;
    const actionPlan = await c.post('/api/plan-pluriannuel', { lieu_id: batimentPlan.body.data.id, annee: anneePlan, titre: `Toiture ${ent.code}`, cout_estime: 1000 });
    assert.equal(actionPlan.status, 201, JSON.stringify(actionPlan.body));
    // 0.36.0 (point 1) : un plan préventif de l'équipement.
    const categoriePlan = (await c.get('/api/categories?niveau=nature&q=extincteur')).body.data[0];
    const corpsPlan = (await c.get('/api/listes-valeurs?liste=corps_metier&limit=1')).body.data[0];
    const echeancePlan = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + 40 * 86400000));
    const planPreventif = await c.post('/api/plans-preventifs', { equipement_id: equipement.body.data.id, titre: `Entretien ${ent.code}`, categorie_id: categoriePlan.id,
      corps_metier_id: corpsPlan.id, frequence_nombre: 1, frequence_unite: 'annee', prochaine_echeance: echeancePlan });
    assert.equal(planPreventif.status, 201, JSON.stringify(planPreventif.body));
    const compteur = await c.post('/api/compteurs', { type: 'eau', unite: 'm³', nom_fr: `Eau ${ent.code}`, nom_nl: `Water ${ent.code}`, lieu_id: batimentPlan.body.data.id });
    assert.equal(compteur.status, 201, JSON.stringify(compteur.body));
    const releveCompteur = await c.post(`/api/compteurs/${compteur.body.data.id}/releves`, { valeur: 10, date_releve: '2026-01-05' });
    assert.equal(releveCompteur.status, 201, JSON.stringify(releveCompteur.body));
    const typeControle = (await c.get('/api/types-controle?q=ELEC-BT')).body.data[0].id;
    const controle = await c.post('/api/controles', { type_id: typeControle, equipement_id: equipement.body.data.id, prochaine_echeance: '2030-01-01' });
    assert.equal(controle.status, 201, JSON.stringify(controle.body));
    const passage = await c.post(`/api/controles/${controle.body.data.id}/passages`, { date_controle: '2025-01-06', organisme: 'Organisme fictif', resultat: 'remarques', remarques: [{ texte: 'Remarque fictive' }] });
    assert.equal(passage.status, 201, JSON.stringify(passage.body));
    const corpsRapport = new FormData();
    corpsRapport.append('fichier', new Blob([Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n')], { type: 'application/pdf' }), 'rapport.pdf');
    const rapportCtl = await (await fetch(`${srv.base}/api/controles/passages/${passage.body.data.passage_id}/rapports`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body: corpsRapport })).json();
    objets[ent.code] = { compteur: compteur.body.data.id, releveCompteur: releveCompteur.body.data.releve_id, controle: controle.body.data.id, passageControle: passage.body.data.passage_id, remarqueControle: passage.body.data.passages[0].remarques[0].id,
      rapportControle: rapportCtl.data.passages[0].rapports[0].id, typeControle, planPreventif: planPreventif.body.data.id, actionPlan: actionPlan.body.data.id, docPatrimoine: docPatrimoine.body.data.id, versionPatrimoine: (await versionPatrimoine.json()).data.version.id, equipement: equipement.body.data.id, configuration: reunion, pret: pret.body.data.id, article: article.body.data.id, articleUnites: articleUnites.body.data.id, unite: articleUnites.body.data.unites[0].id, horsService: horsService.body.data.id,
      cle: cle.body.data.id, remise: remise.body.data.id, fermeture: fermeture.body.data.id, jeton: jeton.body.data.id, salle: salle.body.data.id, reservation: reservation.body.data.id, local: local.body.data.id, modeleDemande: modeleDemande.body.data.id, garde: garde.body.data.id, tacheExterne: tacheExterne.body.data.id, rapport, document: document.body.data.id, documentFichier, photo: photo.body.data.photos[0].id, indispo: indispo.body.data.id, tache: tache.body.data.id, notification: notification.id, lieu: lieu.body.data.id, modele: modele.id, valeur: valeur.id, categorie: categorie.id, jour: jour.id, demande: demande.body.data.id, question: question.id, piece: piece.body.data.id, ticket: ticket.body.data.id, faq: faq.body.data.id };
  }
});
after(() => srv.stop());

for (const r of RESSOURCES) {
  test(`${r.route} : chaque entité voit la sienne et pas l'autre, par l'API et par le MCP`, async () => {
    const url = (ent) => r.route.split(' ')[1].replace(':id', r.id(ent)).replace(':moment', r.moment || '').replace(':configuration_id', r.configuration ? r.configuration(ent) : '') + (r.query || '');
    const own = r.statusOwn || 200;
    assert.equal((await gestA.get(url(ea))).status, own);
    assert.equal((await gestB.get(url(eb))).status, own);
    const ab = await gestA.get(url(eb));
    assert.equal(ab.status, 403);
    assert.equal(ab.body.code, 'FORBIDDEN');
    assert.equal((await gestB.get(url(ea))).status, 403);
    if (r.tool) {
      assert.equal((await tool(gestA, r.tool, { id: r.id(eb), ...(r.args || {}) })).code, 'FORBIDDEN');
      assert.equal((await tool(gestB, r.tool, { id: r.id(ea), ...(r.args || {}) })).code, 'FORBIDDEN');
    }
  });

  test(`${r.route} : une personne habilitée dans les deux entités ne voit que l'entité active`, async () => {
    const url = (ent) => r.route.split(' ')[1].replace(':id', r.id(ent)).replace(':moment', r.moment || '').replace(':configuration_id', r.configuration ? r.configuration(ent) : '') + (r.query || '');
    // Ressource personnelle (notification) : multi n'en est pas le destinataire, 404 dans l'entité active, 403 ailleurs.
    const own = r.personnel ? 404 : r.statusOwn || 200;
    await multi.put('/api/auth/entite', { entite_id: ea.id });
    assert.equal((await multi.get(url(ea))).status, own);
    assert.equal((await multi.get(url(eb))).status, 403, 'rôle dans BB, mais AA active');
    await multi.put('/api/auth/entite', { entite_id: eb.id });
    assert.equal((await multi.get(url(eb))).status, own);
    assert.equal((await multi.get(url(ea))).status, 403);
  });
}

for (const w of ECRITURES) {
  test(`${w.route} : une écriture sur l'objet de l'autre entité est refusée, par l'API et par le MCP`, async () => {
    const [method, pattern] = w.route.split(' ');
    const url = pattern.replace(':id', w.id(eb)).replace(':configuration_id', objets.BB.configuration).replace(':ordre', String(w.ordre || '')) + (w.query || '');
    let res;
    if (w.raw) {
      res = await fetch(srv.base + url, { method, headers: { Cookie: gestA.cookie, 'X-CSRF-Token': gestA.csrf, 'Content-Type': 'image/png' }, body: Buffer.from('x') });
    } else {
      res = await gestA[{ PUT: 'put', DELETE: 'del', POST: 'post' }[method]](url, w.body);
    }
    assert.equal(res.status, 403, `${w.route} : ${res.status}`);
    if (w.tool) assert.equal((await tool(gestA, w.tool, { id: w.id(eb), ...(w.ordre ? { ordre: w.ordre } : {}), ...w.body })).code, 'FORBIDDEN', w.tool);
    const lieu = (await gestB.get(`/api/lieux/${objets.BB.lieu}`)).body.data;
    assert.equal(lieu.nom_fr, 'Site BB');
    assert.equal(lieu.is_active, 1);
    const valeur = (await gestB.get(`/api/listes-valeurs/${objets.BB.valeur}`)).body.data;
    assert.notEqual(valeur.libelle_fr, 'Piraté');
    assert.equal(valeur.is_active, 1);
    const categorie = (await gestB.get(`/api/categories/${objets.BB.categorie}`)).body.data;
    assert.notEqual(categorie.libelle_fr, 'Piraté');
    assert.equal(categorie.is_active, 1);
    const jour = (await gestB.get(`/api/jours-non-ouvres/${objets.BB.jour}`)).body.data;
    assert.notEqual(jour.libelle_fr, 'Piraté');
    assert.equal(jour.is_active, 1);
    const question = (await gestB.get(`/api/questions-categorie/${objets.BB.question}`)).body.data;
    assert.notEqual(question.question_fr, 'Piraté');
    assert.equal(question.is_active, 1);
    assert.equal((await gestB.get(`/api/categories/${objets.BB.categorie}/questions?inclure_inactives=1`)).body.data.length, 0, 'aucune question ajoutée');
    assert.equal((await gestB.get(`/api/pieces/${objets.BB.piece}`)).status, 200, 'la pièce jointe est toujours là');
    assert.deepEqual((await gestB.get(`/api/taches/${objets.BB.tache}/photos`)).body.data.photos.map((x) => x.id), [objets.BB.photo], 'photos de la tâche inchangées');
    const docB = (await gestB.get(`/api/documents/${objets.BB.document}`)).body.data;
    assert.equal(docB.titre_fr, 'Procédure BB');
    assert.equal(docB.is_active, 1);
    assert.equal(docB.versions.length, 1, 'aucun fichier ajouté');
    const docPatrimoineB = (await gestB.get(`/api/documents-patrimoine/${objets.BB.docPatrimoine}`)).body.data;
    assert.deepEqual([docPatrimoineB.titre, docPatrimoineB.is_active, docPatrimoineB.versions.length], ['Notice BB', 1, 1], 'document versionné inchangé, aucune version ajoutée');
    const actionPlanB = (await gestB.get(`/api/plan-pluriannuel/${objets.BB.actionPlan}`)).body.data;
    assert.deepEqual([actionPlanB.titre, actionPlanB.etat], ['Toiture BB', 'prevue'], 'action du plan pluriannuel inchangée, pas abandonnée');
    const compteurB = (await gestB.get(`/api/compteurs/${objets.BB.compteur}`)).body.data;
    assert.deepEqual([compteurB.nom_fr, compteurB.is_active, compteurB.dernier_releve.id, compteurB.dernier_releve.valeur], ['Eau BB', 1, objets.BB.releveCompteur, 10], 'compteur et relevés inchangés');
    const controleB = (await gestB.get(`/api/controles/${objets.BB.controle}`)).body.data;
    assert.deepEqual([controleB.is_active, controleB.prochaine_echeance, controleB.passages.length, controleB.passages[0].annule, controleB.passages[0].rapports.length, controleB.passages[0].remarques[0].etat,
      controleB.passages[0].remarques[0].demande_id], [1, '2030-01-06', 1, 0, 1, 'ouverte', null], 'contrôle, passage, rapport et remarque inchangés');
    const typeControleB = (await gestB.get(`/api/types-controle/${objets.BB.typeControle}`)).body.data;
    assert.deepEqual([typeControleB.is_active, typeControleB.versions.length, typeControleB.version.validee_le], [1, 1, null], 'type de contrôle inchangé, aucune version ni validation');
    const planPreventifB = (await gestB.get(`/api/plans-preventifs/${objets.BB.planPreventif}`)).body.data;
    assert.deepEqual([planPreventifB.titre, planPreventifB.etat], ['Entretien BB', 'actif'], 'plan préventif inchangé, pas annulé');
    const demande = (await gestB.get(`/api/demandes/${objets.BB.demande}`)).body.data;
    assert.equal(demande.etat, 'a_qualifier', 'la demande n’a pas été qualifiée');
    assert.equal(demande.qualifiee_par, null);
    assert.equal((await gestB.get(`/api/demandes/${objets.BB.demande}/messages`)).body.data.length, 0, 'aucun message ajouté');
    const taches = (await gestB.get(`/api/demandes/${objets.BB.demande}/taches`)).body.data;
    assert.deepEqual(taches.map((t) => [t.titre, t.etat, t.date_prevue]), [['Tâche BB', 'a_faire', null], ['Tâche externe BB', 'a_faire', null]], 'aucune tâche ajoutée, modifiée, annulée ni datée');
    // 0.25.0 (point 1) : prestation, rapports et envois de l'autre entité inchangés.
    const prestation = (await gestB.get(`/api/taches/${objets.BB.tacheExterne}/prestation`)).body.data;
    assert.equal(prestation.reference, null, 'référence inchangée');
    assert.deepEqual(prestation.rapports.map((x) => x.id), [objets.BB.rapport], 'rapport toujours là');
    assert.deepEqual(prestation.envois, [], 'aucun envoi');
    const garde = (await gestB.get(`/api/gardes/${objets.BB.garde}`)).body.data;
    assert.deepEqual([garde.debut, garde.fin], ['2099-03-06 18:00', '2099-03-09 07:00'], 'garde inchangée');
    const ticket = (await gestB.get(`/api/tickets/${objets.BB.ticket}`)).body.data;
    assert.equal(ticket.status, 'new', 'le ticket n’a pas été pris en charge');
    const indispo = (await gestB.get(`/api/indisponibilites/${objets.BB.indispo}`)).body.data;
    assert.deepEqual([indispo.du, indispo.motif], ['2099-03-02', 'conge'], 'indisponibilité ni modifiée ni supprimée');
    assert.equal(ticket.priority, 'P4');
    assert.equal(ticket.messages.filter((m) => m.kind === 'message').length, 0, 'aucun message ajouté');
    assert.equal(ticket.faq_id, null, 'aucune entrée de FAQ née du ticket');
    // 0.26.0 (point 1) : modèle de demande inchangé ; aucune fiche fille.
    const modeleDemande = (await gestB.get(`/api/modeles-demande/${objets.BB.modeleDemande}`)).body.data;
    assert.deepEqual([modeleDemande.titre_fr, modeleDemande.is_active], ['Ampoule BB', 1]);
    assert.deepEqual((await gestB.get(`/api/demandes/${objets.BB.demande}`)).body.data.filles, [], 'aucune fiche fille');
    const modele = (await gestB.get(`/api/modeles-reponse/${objets.BB.modele}`)).body.data;
    assert.notEqual(modele.titre_fr, 'Piraté');
    assert.equal(modele.is_active, 1);
    const faq = (await gestB.get(`/api/faq/${objets.BB.faq}`)).body.data;
    assert.equal(faq.question_fr, 'Question BB');
    assert.equal(faq.is_active, 1);
  });
}

test('listes et arbre : chaque entité ne reçoit que ses lieux et ses valeurs', async () => {
  const la = (await gestA.get('/api/lieux')).body.data;
  assert.ok(la.length >= 1 && la.every((l) => l.entite_id === ea.id), 'lieux de AA seulement (site et local de la salle depuis 0.27.0)');
  const arbre = (await gestB.get('/api/lieux/arbre')).body.data;
  assert.deepEqual(arbre.racines.map((l) => l.nom_fr), ['Site BB']);
  const va = (await gestA.get('/api/listes-valeurs')).body.data;
  assert.ok(va.length >= 10);
  assert.ok(va.every((v) => v.entite_id === ea.id));
  assert.ok((await tool(gestB, 'list_lieux', {})).data.rows.every((l) => l.entite_id === eb.id));
  const ca = (await gestA.get('/api/categories?limit=200')).body.data;
  assert.ok(ca.length >= 35 && ca.every((c) => c.entite_id === ea.id));
  const cb = (await gestB.get('/api/categories/arbre')).body.data;
  assert.ok(cb.domaines.every((d) => d.entite_id === eb.id && d.natures.every((n) => n.entite_id === eb.id)));
  assert.ok((await tool(gestB, 'list_categories', {})).data.rows.every((c) => c.entite_id === eb.id));
  const da = (await gestA.get('/api/demandes?perimetre=entite')).body.data;
  assert.deepEqual(da.map((d) => d.entite_id), [ea.id]);
  assert.ok((await tool(gestB, 'list_demandes', { perimetre: 'entite' })).data.rows.every((d) => d.entite_id === eb.id));
});

test('demande déposée avec un lieu ou une catégorie de l’autre entité : refusée, aucun numéro consommé', async () => {
  const lb = await gestB.get('/api/demandes?perimetre=entite');
  assert.equal(lb.status, 200, JSON.stringify(lb.body));
  const avant = lb.body.pagination.total;
  const lieuB = await gestA.post('/api/demandes', { lieu_id: objets.BB.lieu, categorie_id: objets.AA.categorie, description: 'Lieu de l’autre entité' });
  assert.equal(lieuB.status, 403);
  const catB = await gestA.post('/api/demandes', { lieu_id: objets.AA.lieu, categorie_id: objets.BB.categorie, description: 'Catégorie de l’autre entité' });
  assert.equal(catB.status, 403);
  assert.equal((await tool(gestA, 'create_demande', { lieu_id: objets.BB.lieu, categorie_id: objets.BB.categorie, description: 'Par MCP vers l’autre entité' })).code, 'FORBIDDEN');
  assert.equal((await gestB.get('/api/demandes?perimetre=entite')).body.pagination.total, avant);
  const suivante = await gestA.post('/api/demandes', { lieu_id: objets.AA.lieu, categorie_id: objets.AA.categorie, description: 'Demande suivante AA' });
  assert.match(suivante.body.data.numero, /^AA-DI-\d{4}-00002$/, 'pas de trou après les refus');
});

test('demande déposée avec la réponse à une question de l’autre entité : refusée (DEM-05)', async () => {
  const plomberieA = (await gestA.get('/api/categories?niveau=nature&q=fuite_eau')).body.data[0];
  const r = await gestA.post('/api/demandes', { lieu_id: objets.AA.lieu, categorie_id: plomberieA.id, description: 'Fuite sous l’évier',
    reponses: [{ question_id: objets.BB.question, valeur: 'oui' }] });
  assert.equal(r.status, 409);
  assert.equal(r.body.code, 'QUESTION_INVALIDE');
});

test('création d’une nature sous un domaine de l’autre entité : refusée', async () => {
  const domB = (await gestB.get('/api/categories?niveau=domaine')).body.data[0];
  const r = await gestA.post('/api/categories', { parent_id: domB.id, code: 'intrus', libelle_fr: 'x', libelle_nl: 'x' });
  assert.equal(r.status, 409);
  assert.equal(r.body.code, 'CATEGORIE_PARENT');
});

test('le même code de lieu existe dans les deux entités sans rien partager (REF-02)', async () => {
  const a = (await gestA.get(`/api/lieux/${objets.AA.lieu}`)).body.data;
  const b = (await gestB.get(`/api/lieux/${objets.BB.lieu}`)).body.data;
  assert.equal(a.code, 'S1');
  assert.equal(b.code, 'S1');
  assert.notEqual(a.id, b.id);
});

test('création d’un lieu sous un parent ou avec un type de l’autre entité : refusée', async () => {
  const sousB = await gestA.post('/api/lieux', { nature: 'batiment', parent_id: objets.BB.lieu, code: 'X1', nom_fr: 'x', nom_nl: 'x' });
  assert.equal(sousB.status, 409);
  assert.equal(sousB.body.code, 'LIEU_PARENT');
  const typeB = await gestA.post('/api/lieux', { nature: 'local', parent_id: objets.AA.lieu, code: 'X2', nom_fr: 'x', nom_nl: 'x', type_id: objets.BB.valeur });
  assert.equal(typeB.status, 409);
  assert.equal(typeB.body.code, 'VALEUR_INVALIDE');
});

test('membres : contenu limité à l’entité, rôles de l’entité seulement', async () => {
  const l = (await gestA.get(`/api/entites/${ea.id}/membres`)).body.data;
  const emails = l.map((p) => p.email);
  assert.ok(emails.includes('gest.a@exemple.test'));
  assert.ok(!emails.includes('gest.b@exemple.test'));
  const m = l.find((p) => p.email === 'multi@exemple.test');
  assert.deepEqual(m.roles, ['agent', 'responsable']);
  assert.doesNotMatch(JSON.stringify(l), /password|hash/);
});

test('demandes du même bâtiment et « Moi aussi » (0.7.0) : rien de l’autre entité, par l’API et par le MCP', async () => {
  const r = await gestA.get(`/api/demandes/voisines?lieu_id=${objets.BB.lieu}`);
  assert.equal(r.status, 403);
  assert.equal((await tool(gestA, 'list_demandes_voisines', { lieu_id: objets.BB.lieu })).code, 'FORBIDDEN');
  const own = (await gestA.get(`/api/demandes/voisines?lieu_id=${objets.AA.lieu}`)).body.data;
  assert.ok(own.total >= 1);
  assert.ok(own.demandes.every((d) => !/BB/.test(d.extrait)), 'aucune demande de BB dans le bâtiment de AA');
  await multi.put('/api/auth/entite', { entite_id: ea.id });
  assert.equal((await multi.get(`/api/demandes/voisines?lieu_id=${objets.BB.lieu}`)).status, 403, 'rôle dans BB, mais AA active');
  assert.equal((await multi.post(`/api/demandes/${objets.BB.demande}/suivre`, {})).status, 403);
  assert.equal((await gestB.get(`/api/demandes/${objets.BB.demande}`)).body.data.nb_suiveurs, 0, 'aucun suiveur ajouté depuis l’autre entité');
});

test('salles et réservations (0.27.0) : liste, recherche et réservation limitées à l’entité active ; rien d’écrit dans l’autre', async () => {
  assert.ok(!(await gestA.get('/api/salles')).body.data.some((s) => s.id === objets.BB.salle), 'salle de BB absente de la liste de AA');
  const r = await gestA.get(`/api/salles/recherche?date=${dansJours(11)}&debut=10:00&fin=11:00`);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(!r.body.data.some((s) => s.id === objets.BB.salle), 'salle de BB absente de la recherche de AA');
  for (const perimetre of ['miennes', 'entite', 'a_valider']) {
    assert.ok(!(await gestA.get(`/api/reservations?perimetre=${perimetre}`)).body.data.some((x) => x.id === objets.BB.reservation), perimetre);
  }
  const reunionA = (await gestA.get('/api/listes-valeurs?liste=configuration_salle&limit=200')).body.data.find((v) => v.code === 'reunion').id;
  const corps = { salle_id: objets.BB.salle, date: dansJours(12), heure_debut: '10:00', heure_fin: '11:00', objet: 'Piraté', nombre: 2, configuration_id: reunionA, beneficiaire: 'interne', services: [] };
  const p = await gestA.post('/api/reservations', corps);
  assert.equal(p.status, 403, JSON.stringify(p.body));
  assert.equal((await tool(gestA, 'create_reservation', corps)).code, 'FORBIDDEN');
  assert.equal((await gestA.post('/api/reservations/serie', { ...corps, repetition: { frequence: 'hebdomadaire', jusqu_au: dansJours(40) } })).status, 403);
  assert.equal((await gestA.post('/api/salles', { lieu_id: objets.BB.local, capacites: [{ configuration_id: reunionA, capacite: 5 }] })).body.code, 'SALLE_LIEU_INVALIDE');
  const s = (await gestB.get(`/api/salles/${objets.BB.salle}`)).body.data;
  assert.deepEqual([s.is_active, s.regles_fr], [1, null], 'salle de BB intacte');
  assert.equal((await gestB.get(`/api/reservations/${objets.BB.reservation}`)).body.data.etat, 'en_attente', 'réservation de BB intacte');
  assert.equal((await gestB.get('/api/reservations?perimetre=entite')).body.pagination.total, 1, 'aucune réservation créée dans BB');
});

test('membres : un demandeur ne lit pas la liste de sa propre entité', async () => {
  const p = await person(srv.base, admin, 'simple@exemple.test', ea.id);
  assert.equal((await p.get(`/api/entites/${ea.id}/membres`)).status, 403);
});

test('l’administrateur d’instance n’a aucun rôle métier d’office', async () => {
  const me = (await admin.get('/api/auth/me')).body.data;
  assert.ok(me.entites.every((e) => e.roles.every((role) => role === 'agent')));
});

test('toute route qui porte un identifiant d’entité figure dans la liste des ressources cloisonnées', () => {
  const declared = new Set(RESSOURCES.map((r) => r.route));
  // Routes d'administration de l'instance : réservées à l'administrateur, hors cloison métier.
  const instance = new Set(['GET /api/entites/:id', 'PUT /api/entites/:id', 'DELETE /api/entites/:id']);
  const ecritures = new Set(ECRITURES.map((w) => w.route));
  for (const r of collectRoutes(srv.app)) {
    const key = `${r.method} ${r.path}`;
    if (/^\/api\/entites\/:id/.test(r.path) && !instance.has(key)) assert.ok(declared.has(key), `${key} hors de la liste`);
    // Ressources métier rattachées à une entité : toute route à identifiant est essayée depuis l'autre entité.
    if (/^\/api\/(lieux|listes-valeurs|categories|questions-categorie|jours-non-ouvres|demandes|pieces|tickets|notifications|taches|indisponibilites|documents|gardes|modeles-demande|salles|reservations|salles\/fermetures|salles\/jetons|salles\/cles|salles\/remises|materiel|materiel\/unites|materiel\/hors-service|prets|equipements|documents-patrimoine|documents-patrimoine\/versions|plan-pluriannuel|plans-preventifs|types-controle|compteurs|controles)\/:id/.test(r.path)) assert.ok(declared.has(key) || ecritures.has(key), `${key} hors de la liste`);
  }
});
