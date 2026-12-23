/**
 * Demandes d'intervention, côté demandeur (cahier des charges DEM-01 à DEM-03, SUI-01, REF-04, NUM-01 à NUM-05 ;
 * décisions DV-39 à DV-46 du 26/10/2026).
 *   1. Toute personne qui a un rôle dans l'entité active dépose une demande dans cette entité (rôle « demandes:creer »,
 *      porté par tous les rôles d'entité) : un lieu, une catégorie, une description de 10 caractères au moins.
 *   2. Un seul lieu par demande (DV-39), actif, de l'entité active. Une catégorie active de l'entité : une nature, ou
 *      un domaine qui n'a aucune nature active (sinon il faut préciser).
 *   3. Le numéro est attribué dans la transaction d'enregistrement (services/numerotation.js).
 *   4. Circuit (0.16.0, étape 11 ; DEM-15, ROL-04, fin de E-22) : une demande d'une catégorie « à valider » (règle du
 *      domaine ou de la nature) arrive « En validation » chez le valideur du service du demandeur (services/services.js :
 *      titulaire, ou suppléant pendant sa période) ; il valide (« À qualifier », délais comptés depuis la validation) ou
 *      refuse avec un motif. Sans service ou sans valideur, ou si le demandeur est lui-même valideur de son service, elle
 *      arrive « À qualifier » et le journal dit pourquoi (validation « sans_valideur » ou « auteur_valideur »). Un danger
 *      (DEM-06) ne passe jamais par le chef : la demande arrive « À qualifier » en P1 et le journal note la validation
 *      « danger » (0.16.1, décision A de Thierry du 16/11/2026 : la validation contrôle un budget, elle ne retarde pas
 *      la mise en sécurité). Toute
 *      autre demande arrive « À qualifier ». Le service du demandeur est noté sur la demande. Le valideur lit les
 *      demandes de ses services (sans les champs internes ni le fil). La priorité proposée par la catégorie est notée ;
 *      le gestionnaire la confirme à la qualification (PRI-01).
 *   5. Lecture : le demandeur voit ses demandes (SEC-02 ; le filtre « Mon service » attend la lecture du service,
 *      DV-45) ; le gestionnaire et le responsable voient toutes celles de l'entité active, en lecture seule (DV-46,
 *      rôle « demandes:entite »). Une demande d'une autre entité répond 403, par l'API comme par le MCP (SEC-01).
 *   6. Lieu proposé d'office (REF-04, DV-42) : le lieu de travail habituel s'il est actif et de l'entité active, sinon
 *      le lieu de la dernière demande de la personne dans cette entité.
 *   7. Aucune suppression (CYC-05) ; la modification et l'annulation arrivent avec le cycle de vie (étape 9).
 *   8. « Moi aussi » (DEM-04, 0.7.0) : avant l'envoi, la personne voit les demandes ouvertes de l'entité dans le même
 *      bâtiment (le bâtiment du lieu choisi et tous ses locaux ; un site entier si le lieu n'est dans aucun bâtiment),
 *      sans le nom des demandeurs. Elle peut suivre l'une d'elles au lieu d'en créer une nouvelle : elle la lit ensuite
 *      dans « Mes demandes », sans le nom du demandeur ; sa remarque n'est lue que par le service technique.
 *   9. Danger (DEM-06, 0.7.0) : une demande cochée « Danger pour les personnes ou les biens » part en P1, quelle que soit
 *      la catégorie. Le demandeur lit « traitée en priorité absolue », sans heure ; l'échéance P1 n'est rendue qu'au
 *      service technique, qui confirmera la priorité (étape 8). L'alerte de la garde viendra aux étapes 13 et 17.
 *  10. « Pour » (DEM-07, 0.7.0) : la demande peut être faite pour un collègue de l'entité (il la lit dans « Mes
 *      demandes » et recevra les courriels à l'étape 13) ou pour un service ou une personne sans compte (texte libre,
 *      sans notification). Le demandeur reste celui qui dépose. Date souhaitée et créneau (DEM-08) sont facultatifs ;
 *      la date va d'aujourd'hui à un an (heure de Bruxelles) et ne remplace pas le délai de la priorité.
 *  11. Questions propres à la catégorie (DEM-05, 0.7.0) : les réponses sont contrôlées au dépôt (questions de la
 *      catégorie choisie et de son domaine, réponse permise, obligatoires remplies ; services/questions-categorie.js)
 *      et enregistrées avec la demande, texte compris. Elles sont lues sur la fiche par le demandeur et par le service.
 *  12. Pièces jointes (DEM-09, 0.8.0, services/pieces.js) : celles du brouillon passent à la demande dans la transaction
 *      d'envoi ; la fiche les rend au demandeur, au bénéficiaire et au service technique, pas à qui suit seulement.
 *  15. Encodage par le service technique (0.16.0, étape 12 ; GES-05) : le gestionnaire ou le responsable
 *      (« demandes:traiter ») dépose une demande reçue par téléphone ou par courriel pour un agent de l'entité active
 *      (compte actif qui y a un rôle) : demandeur_id et canal (« telephone » ou « courriel ») ensemble. La demande est
 *      celle de l'agent (il la lit dans « Mes demandes », son service décide du circuit de validation) ; le canal la
 *      marque, l'historique et la fiche du service disent qui l'a encodée. Ni brouillon ni pièce du brouillon de qui
 *      encode ; langue : celle du texte, sinon celle de l'agent.
 *  14. Cycle de vie (0.14.0, services/cycle.js) : le dépôt s'inscrit dans l'historique de la fiche ; la fiche rend
 *      l'état depuis quand, le libellé de l'état réglé par l'entité (CYC-04) et, pour le service technique, les passages
 *      que la personne peut faire, la cause de la panne et le compte rendu de la clôture (internes).
 *  13. Qualification et échéances (0.9.0, services/qualification.js) : les échéances de prise en charge et de fin sont
 *      enregistrées au dépôt ; la fiche rend l'échéance qui compte et le retard. Le service technique lit en plus la
 *      priorité proposée, le motif d'un changement, la durée estimée, les consignes à l'ouvrier et qui a qualifié ;
 *      le demandeur ne les reçoit pas. Liste du gestionnaire (GES-02) : filtres par états, priorités, catégorie (son
 *      domaine compris), bâtiment (ses locaux compris), échéance, source et danger ; tri par numéro, dépôt, échéance
 *      ou priorité.
 *  16. Raccourcis du formulaire (0.26.0, étape 21 B, point 1 ; DEM-14) : voir raccourcis().
 *  17. Fiche fille (0.26.0, étape 21 B, point 1 ; GES-10) : voir creerFille().
 * Module « demandes » du noyau : toujours actif ; le contrôle est posé pour l'ordre API-04.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { assertActif } = require('../modules');
const { rolesWith } = require('../roles');
const { rolesIn } = require('../auth');
const numerotation = require('./numerotation');
const echeances = require('./echeances');
const questions = require('./questions-categorie');
const qualification = require('./qualification');

const OUVERTE = "d.etat NOT IN ('cloturee', 'refusee', 'refusee_validation', 'fusionnee', 'annulee')";
const COLUMNS = `d.id, d.entite_id, d.numero, d.annee, d.sequence, d.description, d.langue, d.etat, d.priorite, d.danger, d.canal,
  d.lieu_id, l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl, l.nature AS lieu_nature,
  d.categorie_id, c.code AS categorie_code, c.libelle_fr AS categorie_libelle_fr, c.libelle_nl AS categorie_libelle_nl, c.icone AS categorie_icone,
  p.libelle_fr AS domaine_libelle_fr, p.libelle_nl AS domaine_libelle_nl,
  COALESCE(c.delai_fin_jours, p.delai_fin_jours) AS delai_fin_jours_categorie,
  d.demandeur_id, u.first_name AS demandeur_prenom, u.last_name AS demandeur_nom,
  d.beneficiaire_id, b.first_name AS beneficiaire_prenom, b.last_name AS beneficiaire_nom, d.beneficiaire_texte,
  d.date_souhaitee, d.creneau,
  d.priorite_proposee, d.motif_priorite, d.prise_en_charge_le, d.echeance_le, d.date_convenue, d.duree_estimee_minutes,
  d.corps_metier_id, cmd.code AS corps_metier_code, cmd.libelle_fr AS corps_metier_libelle_fr, cmd.libelle_nl AS corps_metier_libelle_nl,
  d.consignes, d.photos_visibles, d.qualifiee_par, qp.first_name AS qualifiee_par_prenom, qp.last_name AS qualifiee_par_nom, d.qualifiee_le,
  (SELECT COUNT(*) FROM demande_suiveurs s WHERE s.demande_id = d.id) AS nb_suiveurs,
  d.etat_depuis, ee.libelle_fr AS etat_libelle_fr, ee.libelle_nl AS etat_libelle_nl,
  d.cause_id, cp.code AS cause_code, cp.libelle_fr AS cause_libelle_fr, cp.libelle_nl AS cause_libelle_nl, d.compte_rendu,
  d.attente_suspend, d.suspendu_ouvrable_min, d.suspendu_calendaire_min,
  d.service_id, sv.nom_fr AS service_nom_fr, sv.nom_nl AS service_nom_nl,
  d.created_by, cb.first_name AS encodee_par_prenom, cb.last_name AS encodee_par_nom,
  d.fusionnee_dans, fm.numero AS fusionnee_dans_numero, d.issue_de, io.numero AS issue_de_numero,
  d.mere_id, me.numero AS mere_numero, d.impact, d.urgence,
  d.equipement_id, eq.code AS equipement_code, eq.nom_fr AS equipement_nom_fr, eq.nom_nl AS equipement_nom_nl,
  d.is_demo, d.created_at, d.updated_at`;
const FROM = `FROM demandes d JOIN lieux l ON l.id = d.lieu_id JOIN categories c ON c.id = d.categorie_id
  LEFT JOIN categories p ON p.id = c.parent_id JOIN users u ON u.id = d.demandeur_id LEFT JOIN users b ON b.id = d.beneficiaire_id
  LEFT JOIN users qp ON qp.id = d.qualifiee_par LEFT JOIN demande_etats ee ON ee.entite_id = d.entite_id AND ee.code = d.etat
  LEFT JOIN listes_valeurs cp ON cp.id = d.cause_id LEFT JOIN listes_valeurs cmd ON cmd.id = d.corps_metier_id
  LEFT JOIN services sv ON sv.id = d.service_id
  LEFT JOIN users cb ON cb.id = d.created_by AND d.created_by <> d.demandeur_id
  LEFT JOIN demandes fm ON fm.id = d.fusionnee_dans LEFT JOIN demandes io ON io.id = d.issue_de
  LEFT JOIN demandes me ON me.id = d.mere_id LEFT JOIN equipements eq ON eq.id = d.equipement_id`;
/** Champs internes au service technique (0.9.0) : retirés de la fiche rendue au demandeur et à qui suit la demande. */
const INTERNES = ['priorite_proposee', 'motif_priorite', 'duree_estimee_minutes', 'consignes', 'qualifiee_par', 'qualifiee_par_prenom', 'qualifiee_par_nom', 'qualifiee_le',
  'cause_id', 'cause_code', 'cause_libelle_fr', 'cause_libelle_nl', 'compte_rendu', 'attente_suspend', 'suspendu_ouvrable_min', 'suspendu_calendaire_min',
  'created_by', 'encodee_par_prenom', 'encodee_par_nom',
  // 0.19.0 (GES-04) : corps de métier noté à la qualification.
  'corps_metier_id', 'corps_metier_code', 'corps_metier_libelle_fr', 'corps_metier_libelle_nl',
  // 0.26.0 (étape 21 B, point 1 ; PRI-05) : impact et urgence notés à la qualification.
  'impact', 'urgence'];
const LIEU = 'SELECT id, entite_id, parent_id, nature, code, nom_fr, nom_nl, is_active FROM lieux WHERE id = ?';
const ETATS_FERMES = ['cloturee', 'refusee', 'refusee_validation', 'fusionnee', 'annulee'];
const SUIVIE = 'SELECT 1 FROM demande_suiveurs WHERE demande_id = ? AND user_id = ?';
const ETATS = ['brouillon', 'en_validation', 'refusee_validation', 'a_qualifier', 'qualifiee', 'planifiee', 'en_cours', 'en_attente', 'externe',
  'terminee', 'cloturee', 'rouverte', 'refusee', 'fusionnee', 'annulee'];

function entiteActive(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  return user.entiteId;
}

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
/** Règle 4 : la personne valide aujourd'hui les demandes du service de cette demande. */
const valideurDe = (user, d) => require('./services').valideurDe(user, d);

/** Instant SQL (UTC) d'une date JavaScript, et l'inverse. */
const versSql = (date) => date.toISOString().replace('T', ' ').slice(0, 19);
const depuisSql = (s) => new Date(`${s.replace(' ', 'T')}Z`);

/** Chemin d'un lieu, de la racine au lieu : [{ id, nature, code, nom_fr, nom_nl }]. */
function chemin(lieuId, cache = new Map()) {
  if (cache.has(lieuId)) return cache.get(lieuId);
  const out = [];
  let id = lieuId;
  for (let i = 0; i < 6 && id; i += 1) {
    const l = getDb().prepare(LIEU).get(id);
    if (!l) break;
    out.unshift({ id: l.id, nature: l.nature, code: l.code, nom_fr: l.nom_fr, nom_nl: l.nom_nl });
    id = l.parent_id;
  }
  cache.set(lieuId, out);
  return out;
}

/**
 * Photo qui montre l'endroit d'une demande (0.13.0, étape 8 ter, DV-101) : celle du lieu choisi ; à défaut, celle du
 * plus proche lieu au-dessus de lui (niveau, bâtiment, site). Rendue au seul service technique, avec de quoi dire d'où
 * elle vient ; null si aucun lieu du chemin n'a de photo. Le fichier se lit par GET /api/lieux/:id/photo, avec les
 * droits et la cloison des lieux ; photo_at sert à ne pas garder en cache une photo remplacée.
 */
function photoDuLieu(cheminLieu) {
  const ids = cheminLieu.map((l) => l.id);
  if (!ids.length) return null;
  const avecPhoto = new Map(getDb().prepare(`SELECT id, photo_at FROM lieux WHERE photo_fichier IS NOT NULL
    AND id IN (SELECT value FROM json_each(?))`).all(JSON.stringify(ids)).map((r) => [r.id, r.photo_at]));
  for (let i = cheminLieu.length - 1; i >= 0; i -= 1) {
    const l = cheminLieu[i];
    if (avecPhoto.has(l.id)) {
      return { lieu_id: l.id, nature: l.nature, code: l.code, nom_fr: l.nom_fr, nom_nl: l.nom_nl, photo_at: avecPhoto.get(l.id),
        du_lieu: i === cheminLieu.length - 1 ? 1 : 0 };
    }
  }
  return null;
}

/**
 * Délai annoncé : échéance de fin enregistrée sur la fiche (0.9.0 ; calculée au dépôt, recalculée à la qualification),
 * avec l'unité et le délai de la priorité ; null si la priorité manque.
 */
function delaiAnnonce(d) {
  if (!d.priorite) return null;
  const prio = getDb().prepare('SELECT code, unite, fin FROM priorites WHERE entite_id = ? AND code = ?').get(d.entite_id, d.priorite);
  if (!prio) return null;
  const fin = d.echeance_le ? depuisSql(d.echeance_le) : null;
  return {
    priorite: prio.code, unite: prio.unite,
    delai_fin: prio.unite === 'jours_ouvrables' && d.delai_fin_jours_categorie ? d.delai_fin_jours_categorie : prio.fin,
    fin_le: fin ? { utc: fin.toISOString(), local: echeances.texteLocal(fin) } : null,
    date_convenue: !fin,
  };
}

/**
 * Fiche rendue à la personne. Une personne qui suit la demande d'un autre (« Moi aussi ») ne reçoit pas le nom du
 * demandeur ; le gestionnaire et le responsable le reçoivent (DV-46).
 */
function fiche(d, cache, user) {
  const reste = { ...d };
  delete reste.delai_fin_jours_categorie;
  const autre = user && d.demandeur_id !== user.id;
  const pourMoi = !!user && d.beneficiaire_id === user.id;
  // Une personne qui suit seulement la demande (« Moi aussi ») ne reçoit ni le demandeur ni le bénéficiaire ; le
  // bénéficiaire voit qui a déposé la demande pour lui.
  if (autre && !pourMoi && !peut(user, 'demandes:entite') && !valideurDe(user, d)) {
    for (const k of ['demandeur_id', 'demandeur_prenom', 'demandeur_nom', 'beneficiaire_id', 'beneficiaire_prenom', 'beneficiaire_nom', 'beneficiaire_texte']) reste[k] = null;
  }
  // Champs internes du service technique (0.9.0) : ni pour le demandeur, ni pour le bénéficiaire, ni pour qui suit.
  const service = !!user && peut(user, 'demandes:entite');
  if (!service) for (const k of INTERNES) delete reste[k];
  return {
    ...reste,
    // Échéance qui compte et retard (0.9.0, PRI-03) : pour le service technique ; le demandeur garde le délai annoncé.
    ...(service ? qualification.etatEcheance(d) : {}),
    suivie: autre && !pourMoi && getDb().prepare(SUIVIE).get(d.id, user.id) ? 1 : 0,
    pour_moi: pourMoi ? 1 : 0,
    ouverte: !ETATS_FERMES.includes(d.etat) ? 1 : 0,
    lieu_chemin: chemin(d.lieu_id, cache),
    // Danger : pas d'heure promise au demandeur (DEM-06, décision du 28/10/2026) ; le service technique garde l'échéance P1.
    delai_annonce: d.danger && !(user && peut(user, 'demandes:entite')) ? null : delaiAnnonce(d),
  };
}

function row(id) {
  return getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE d.id = ?`).get(id);
}

/**
 * Charge une demande lisible par la personne : 404 inconnue, 403 autre entité, ou demande d'un autre qu'elle ne suit
 * pas (SEC-02).
 */
function load(user, id) {
  const d = row(id);
  if (!d) throw new AppError(404, 'NOT_FOUND');
  if (d.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  if (d.demandeur_id !== user.id && d.beneficiaire_id !== user.id && !peut(user, 'demandes:entite') && !getDb().prepare(SUIVIE).get(d.id, user.id)
    && !valideurDe(user, d)) {
    throw new AppError(403, 'FORBIDDEN');
  }
  return d;
}

/** Personnes qui suivent la demande, avec leur remarque : pour le gestionnaire et le responsable seulement. */
function suiveurs(demandeId) {
  return getDb().prepare(`SELECT s.user_id, u.first_name AS prenom, u.last_name AS nom, s.remarque, s.source, s.created_at
    FROM demande_suiveurs s JOIN users u ON u.id = s.user_id WHERE s.demande_id = ? ORDER BY s.created_at, s.id`).all(demandeId);
}

function get(user, id) {
  const d = load(user, id);
  const f = fiche(d, undefined, user);
  f.reponses = questions.deDemande(d.id);
  if (peut(user, 'demandes:entite')) {
    // 0.22.0 (étape 18, point 2 ; DV-210) : téléphone facultatif du demandeur, pour le service technique seulement.
    f.demandeur_telephone = d.demandeur_id ? (getDb().prepare('SELECT telephone FROM users WHERE id = ?').get(d.demandeur_id) || {}).telephone || null : null;
    f.suiveurs = suiveurs(d.id);
    f.photo_lieu = photoDuLieu(f.lieu_chemin);
    // 0.26.0 (étape 21 B, point 1 ; PRI-05) : matrice impact et urgence de l'entité, pour proposer la priorité à l'écran.
    f.matrice = qualification.matrice(d.entite_id);
    // Passages que la personne peut faire depuis l'état courant (0.14.0, CYC-01).
    f.transitions = require('./cycle').permises(user, d);
    // 0.16.0 (GES-06) : demandes regroupées dans celle-ci (fusion).
    f.regroupees = getDb().prepare(`SELECT r.id, r.numero, r.created_at, u.first_name AS demandeur_prenom, u.last_name AS demandeur_nom
      FROM demandes r JOIN users u ON u.id = r.demandeur_id WHERE r.fusionnee_dans = ? ORDER BY r.id`).all(d.id);
    // 0.20.0 (point 1 ; CYC-03, DV-160) : tâches de la fiche, jamais rendues au demandeur ; taches_modifiables : la
    // personne peut en ajouter ou en changer dans l'état actuel de la demande.
    const taches = require('./taches');
    f.taches = taches.list(user, d.id);
    f.taches_modifiables = peut(user, 'demandes:traiter') && taches.DEMANDE_MODIFIABLE.includes(d.etat) ? 1 : 0;
    // 0.23.0 (OUV-08) : demande signalée sur place pendant une tâche d'une autre demande (service seulement).
    f.origine = taches.origineDe(d.id);
    // Règle 6 des tâches : « Travaux terminés » n'est pas proposé tant qu'une tâche est ouverte (le serveur le refuse).
    if (f.taches.some((t) => taches.OUVERTS.includes(t.etat))) f.transitions = f.transitions.filter((t) => t.vers !== 'terminee');
  }
  // 0.16.0 (règle 4) : le valideur du service lit la demande et ses pièces ; passages qu'il peut faire.
  const valideur = valideurDe(user, d);
  f.valideur = valideur ? 1 : 0;
  f.transitions_valideur = valideur ? require('./cycle').permises(user, d, 'valideur') : [];
  // Pièces jointes (0.8.0) : demandeur, bénéficiaire, valideur et service technique ; null pour qui suit seulement.
  const litPieces = d.demandeur_id === user.id || d.beneficiaire_id === user.id || peut(user, 'demandes:entite') || valideur;
  f.pieces = litPieces ? require('./pieces').deDemande(d.id, user, d) : null;
  // Cycle de vie (0.14.0, point 5 ; SUI-05) : compléments datés, lus par qui lit la demande ; pour le demandeur et le
  // bénéficiaire, ce qu'ils peuvent encore faire (compléter tant que la demande est ouverte, annuler tant que les
  // travaux n'ont pas commencé).
  f.complements = complements(d.id);
  // 0.20.0 (point 2, PLA-01, DV-161) : première date prévue des tâches ouvertes, lue par qui lit la demande (« Prévue le »),
  // sans le nom des ouvriers.
  f.intervention_prevue_le = require('./taches').interventionPrevue(d.id);
  // 0.23.0 (point 4, SUI-07) : qui intervient, selon le réglage de l'entité (nom de l'équipe ou prénom ; jamais le nom).
  f.intervenants = require('./taches').intervenantsMontres(d.id);
  // 0.21.0 (point 5, SUI-03) : mention d'un changement de la date annoncée (date d'avant et moment du changement).
  const dp = getDb().prepare('SELECT date_prevue_avant, date_prevue_modifiee_le FROM demandes WHERE id = ?').get(d.id);
  // Une date retirée efface la mention en base (taches.js, règle 14) : rien à filtrer ici.
  f.intervention_prevue_avant = dp ? dp.date_prevue_avant : null;
  f.intervention_modifiee_le = dp ? dp.date_prevue_modifiee_le : null;
  const concerne = d.demandeur_id === user.id || (!!d.beneficiaire_id && d.beneficiaire_id === user.id);
  f.completable = concerne && !ETATS_FERMES.includes(d.etat) ? 1 : 0;
  const cycle = require('./cycle');
  const passages = concerne ? cycle.permises(user, d, 'demandeur') : [];
  f.annulable = passages.some((t) => t.vers === 'annulee') ? 1 : 0;
  // Point 6 (SUI-06) : avis à la clôture et réouverture dans le délai de l'entité ; le service lit les avis.
  f.reouvrable = passages.some((t) => t.vers === 'rouverte') ? 1 : 0;
  const limite = f.reouvrable ? cycle.limiteReouverture(d) : null;
  f.reouvrable_jusqu_au = limite ? limite.toISOString().replace('T', ' ').slice(0, 19) : null;
  f.avis_possible = cycle.avisPossible(user, d) ? 1 : 0;
  f.avis = concerne || peut(user, 'demandes:entite') ? cycle.avisDe(d.id) : [];
  // Abonnement (0.15.0, point 5 ; SUI-09) : « Suivre cette demande » proposé à qui la voit sans la suivre ni en être
  // le demandeur ou le bénéficiaire, tant qu'elle est ouverte ; la source du suivi de la personne.
  const monSuivi = getDb().prepare('SELECT source FROM demande_suiveurs WHERE demande_id = ? AND user_id = ?').get(d.id, user.id);
  f.suivie = monSuivi ? 1 : 0;
  f.suivi_source = monSuivi ? monSuivi.source : null;
  f.suivable = !monSuivi && !concerne && !ETATS_FERMES.includes(d.etat) && peut(user, 'demandes:creer') ? 1 : 0;
  // 0.16.0 (GES-06) : demandes issues de celle-ci par découpage, lues par qui lit la demande ; découpage possible.
  f.issues = getDb().prepare('SELECT id, numero, etat FROM demandes WHERE issue_de = ? ORDER BY id').all(d.id);
  // 0.26.0 (étape 21 B, point 1 ; GES-10) : fiches filles, lues par qui lit la demande ; création possible (règle 17).
  f.filles = getDb().prepare('SELECT id, numero, etat FROM demandes WHERE mere_id = ? ORDER BY id').all(d.id);
  f.fille_possible = peut(user, 'demandes:traiter') && !SANS_FILLE.includes(d.etat) ? 1 : 0;
  f.decoupable = peut(user, 'demandes:traiter') && require('./decoupage').ETATS_DECOUPABLES.includes(d.etat) ? 1 : 0;
  // Fil de messages (0.15.0, point 2) : droits de la personne et messages non lus ; le fil se lit par sa propre route.
  const messages = require('./messages');
  f.fil = messages.droits(user, d);
  f.messages_non_lus = f.fil.lecture ? messages.nonLus(user, [d.id]).get(d.id) || 0 : 0;
  return f;
}

/** Compléments d'une demande, du plus ancien au plus récent ; l'auteur est « demandeur » ou « bénéficiaire ». */
function complements(demandeId) {
  return getDb().prepare(`SELECT c.id, c.texte, c.langue, c.created_at,
      CASE WHEN c.user_id = d.demandeur_id THEN 'demandeur' ELSE 'beneficiaire' END AS auteur
    FROM demande_complements c JOIN demandes d ON d.id = c.demande_id WHERE c.demande_id = ? ORDER BY c.created_at, c.id`).all(demandeId);
}

/**
 * Complément d'une demande par son demandeur ou son bénéficiaire (0.14.0, point 5 ; SUI-05, E-21) : un texte daté,
 * ajouté sans changer la description d'origine, tant que la demande n'est pas fermée. Le journal garde le numéro et la
 * longueur, jamais le texte (DV-116).
 */
function completer(user, id, { complement, langue }, channel = 'api') {
  const entiteId = entiteActive(user);
  const d = getDb().prepare('SELECT id, entite_id, numero, etat, demandeur_id, beneficiaire_id FROM demandes WHERE id = ?').get(id);
  if (!d) throw new AppError(404, 'NOT_FOUND');
  if (d.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  if (d.demandeur_id !== user.id && d.beneficiaire_id !== user.id) throw new AppError(403, 'FORBIDDEN');
  assertActif('demandes');
  if (ETATS_FERMES.includes(d.etat)) throw new AppError(409, 'DEMANDE_FERMEE');
  const db = getDb();
  db.transaction(() => {
    const r = db.prepare('INSERT INTO demande_complements (demande_id, entite_id, user_id, texte, langue, canal) VALUES (?, ?, ?, ?, ?, ?)')
      .run(d.id, d.entite_id, user.id, complement, langue || user.lang || 'fr', CANAUX[channel] || 'api');
    db.prepare("UPDATE demandes SET updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(user.id, d.id);
    logAudit(user.id, 'demande.complement', 'demande', d.id, { numero: d.numero, complement_id: r.lastInsertRowid, longueur: complement.length }, channel, entiteId);
  })();
  return get(user, d.id);
}

/** Tris de la liste (GES-02, 0.9.0) : colonne SQL de chaque tri. Ouvertes en tête dans tous les cas. */
const TRIS = {
  depot: 'd.created_at',
  numero: 'd.annee, d.sequence',
  echeance: `(${qualification.ECHEANCE}) IS NULL, ${qualification.ECHEANCE}`,
  priorite: "d.priorite IS NULL, d.priorite",
};
const FERMEE_SQL = "CASE WHEN d.etat IN ('cloturee', 'refusee', 'refusee_validation', 'fusionnee', 'annulee') THEN 1 ELSE 0 END";

/**
 * Requêtes de la liste. La clause n'est faite que de fragments constants du module, de noms de la table TRIS et de
 * « ? » ; toute valeur reçue passe en paramètre.
 */
const compter = (clause, params) => getDb().prepare(`SELECT COUNT(*) AS n ${FROM} ${clause}`).get(...params).n;
const lire = (clause, params) => getDb().prepare(`SELECT ${COLUMNS} ${FROM} ${clause}`).all(...params);

/** Liste de valeurs séparées par des virgules, chacune admise ; sinon 400. */
function valeurs(texte, admises, champ) {
  if (!texte) return [];
  const v = [...new Set(String(texte).split(',').map((x) => x.trim()).filter(Boolean))];
  const hors = v.filter((x) => !admises.includes(x));
  if (hors.length) throw new AppError(400, 'VALIDATION', [`${champ}: ${hors.join(', ')}`]);
  return v;
}

/**
 * Liste de l'entité active. perimetre « miennes » (défaut) : les demandes de la personne ; « entite » : toutes celles
 * de l'entité, pour le gestionnaire et le responsable. Ouvertes en tête, puis les plus récentes (ou le tri demandé).
 * Filtres du service technique (0.9.0, GES-02) : etats et priorites (listes séparées par des virgules), categorie_id
 * (un domaine compte ses natures), batiment_id (un lieu compte tout ce qu'il contient), echeance (retard, proche,
 * sans), canal, danger. La recherche q porte aussi sur le nom du demandeur dans le périmètre de l'entité.
 * 0.20.0 (point 4, DV-163) : equipe_id (tâches non annulées confiées à l'équipe ou à l'un de ses membres) et ouvrier_id
 * (tâches non annulées confiées à l'ouvrier ou à une de ses équipes) ; mêmes filtres pour l'export et les vues enregistrées.
 * 0.14.0 : attente=longue, demandes « En attente » depuis plus de N jours ouvrés (compteur du tableau de bord).
 */
/** 0.21.5 (E-56) : instant de la dernière activité visible du demandeur, par demande (UTC, format de la base). */
function derniereActivite(ids) {
  const out = new Map();
  if (!ids.length) return out;
  const inQ = ids.map(() => '?').join(', ');
  // Seuls des « ? » entrent dans la requête : les identifiants passent en paramètres.
  const rows = getDb().prepare(`SELECT demande_id, MAX(t) AS t FROM (
      SELECT demande_id, created_at AS t FROM demande_historique WHERE demande_id IN (${inQ})
      UNION ALL SELECT demande_id, created_at FROM demande_messages WHERE interne = 0 AND demande_id IN (${inQ})
      UNION ALL SELECT demande_id, created_at FROM demande_complements WHERE demande_id IN (${inQ})
    ) GROUP BY demande_id`).all(...ids, ...ids, ...ids);
  for (const r of rows) out.set(r.demande_id, r.t);
  return out;
}

function list(user, { limit = 50, offset = 0, q, etat, etats, priorites, categorie_id: categorieId, batiment_id: batimentId,
  echeance, attente, messages, mentions, canal, danger, ouvertes, tri, ordre, perimetre = 'miennes', equipe_id: equipeId, ouvrier_id: ouvrierId } = {}) {
  const entiteId = entiteActive(user);
  const where = ['d.entite_id = ?'];
  const params = [entiteId];
  const db = getDb();
  if (perimetre === 'entite') {
    if (!peut(user, 'demandes:entite')) throw new AppError(403, 'FORBIDDEN');
  } else {
    // Ses demandes, celles faites pour elle (DEM-07) et celles qu'elle suit (« Moi aussi », DEM-04).
    where.push('(d.demandeur_id = ? OR d.beneficiaire_id = ? OR d.id IN (SELECT demande_id FROM demande_suiveurs WHERE user_id = ?))');
    params.push(user.id, user.id, user.id);
  }
  if (etat) { where.push('d.etat = ?'); params.push(etat); }
  const listeEtats = valeurs(etats, ETATS, 'etats');
  if (listeEtats.length) { where.push(`d.etat IN (${listeEtats.map(() => '?').join(', ')})`); params.push(...listeEtats); }
  const listePrio = valeurs(priorites, ['P1', 'P2', 'P3', 'P4'], 'priorites');
  if (listePrio.length) { where.push(`d.priorite IN (${listePrio.map(() => '?').join(', ')})`); params.push(...listePrio); }
  if (categorieId) {
    const c = db.prepare('SELECT id, entite_id FROM categories WHERE id = ?').get(categorieId);
    if (!c) throw new AppError(404, 'NOT_FOUND');
    if (c.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
    where.push('(d.categorie_id = ? OR c.parent_id = ?)'); params.push(categorieId, categorieId);
  }
  if (batimentId) {
    const l = db.prepare(LIEU).get(batimentId);
    if (!l) throw new AppError(404, 'NOT_FOUND');
    if (l.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
    const ids = descendants(entiteId, batimentId);
    where.push(`d.lieu_id IN (${ids.map(() => '?').join(', ')})`); params.push(...ids);
  }
  if (echeance) {
    const f = qualification.filtreEcheance(entiteId, echeance);
    where.push(f.sql); params.push(...f.params);
  }
  if (attente === 'longue') {
    const f = qualification.filtreAttente(entiteId);
    where.push(f.sql); params.push(...f.params);
  }
  // 0.15.0 (point 2) : demandes dont le fil a un message que la personne n'a pas lu.
  if (messages === 'non_lus') {
    const f = require('./messages').filtreNonLus(user);
    where.push(f.sql); params.push(...f.params);
  }
  // 0.15.0 (point 3) : demandes où la personne est mentionnée dans une note qu'elle n'a pas lue.
  if (mentions === 'a_voir') {
    const f = require('./messages').filtreMentions(user);
    where.push(f.sql); params.push(...f.params);
  }
  if (canal) { where.push('d.canal = ?'); params.push(canal); }
  // 0.20.0 (point 4 ; GES-02, E-35, DV-163) : travail d'une équipe (tâches confiées à l'équipe ou à l'un de ses membres) ou
  // d'un ouvrier (tâches confiées à lui ou à une de ses équipes) ; tâches annulées exclues. Les tâches sont de l'entité.
  if (equipeId) {
    where.push(`d.id IN (SELECT t.demande_id FROM demande_taches t WHERE t.entite_id = ? AND t.etat <> 'annulee' AND (t.equipe_id = ?
      OR EXISTS (SELECT 1 FROM tache_ouvriers o JOIN equipe_membres m ON m.user_id = o.user_id WHERE o.tache_id = t.id AND m.equipe_id = ?)))`);
    params.push(entiteId, equipeId, equipeId);
  }
  if (ouvrierId) {
    where.push(`d.id IN (SELECT t.demande_id FROM demande_taches t WHERE t.entite_id = ? AND t.etat <> 'annulee' AND (
      EXISTS (SELECT 1 FROM tache_ouvriers o WHERE o.tache_id = t.id AND o.user_id = ?) OR t.equipe_id IN (SELECT m.equipe_id FROM equipe_membres m WHERE m.user_id = ?)))`);
    params.push(entiteId, ouvrierId, ouvrierId);
  }
  if (danger === 1) where.push('d.danger = 1');
  if (danger === 0) where.push('d.danger = 0');
  if (ouvertes === 1) where.push(OUVERTE);
  if (ouvertes === 0) where.push(`NOT (${OUVERTE})`);
  if (q) {
    const champs = ['d.numero', 'd.description', 'l.nom_fr', 'l.nom_nl', 'l.code'];
    if (perimetre === 'entite') champs.push("(u.first_name || ' ' || u.last_name)", "(u.last_name || ' ' || u.first_name)");
    where.push(`(${champs.map((c) => `${c} LIKE ?`).join(' OR ')})`);
    params.push(...champs.map(() => `%${q}%`));
  }
  const total = compter(`WHERE ${where.join(' AND ')}`, params);
  const cache = new Map();
  // Ordre : seuls des noms de la table TRIS et ASC ou DESC entrent dans la clause, jamais une valeur reçue telle quelle.
  const sens = ordre === 'asc' ? 'ASC' : ordre === 'desc' ? 'DESC' : null;
  const cle = Object.prototype.hasOwnProperty.call(TRIS, tri) ? tri : null;
  let order = `${FERMEE_SQL}, d.created_at DESC, d.id DESC`;
  if (cle) {
    const s = sens || (cle === 'depot' || cle === 'numero' ? 'DESC' : 'ASC');
    const cols = TRIS[cle].split(', ').map((c) => (c.endsWith('IS NULL') ? c : `${c} ${s}`)).join(', ');
    order = `${FERMEE_SQL}, ${cols}, d.id ${s}`;
  }
  const rows = lire(`WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ? OFFSET ?`, [...params, limit, offset]).map((d) => fiche(d, cache, user));
  // 0.15.0 (point 2) : nombre de messages non lus par la personne, sur chaque demande de la page.
  const nonLus = require('./messages').nonLus(user, rows.map((d) => d.id));
  for (const d of rows) d.messages_non_lus = nonLus.get(d.id) || 0;
  // 0.21.5 (E-56, SUI-01, DV-186) : dernière activité que le demandeur voit (dépôt, changement d'état, message hors
  // note interne, complément), calculée à la lecture, sans migration ; même valeur pour tous les lecteurs.
  const derniere = derniereActivite(rows.map((d) => d.id));
  for (const d of rows) d.derniere_activite = [d.created_at, derniere.get(d.id)].filter(Boolean).sort().pop();
  return { rows, pagination: { total, limit, offset } };
}

/**
 * Demandes « En validation » de l'entité active que la personne valide aujourd'hui (règle 4 ; titulaire ou suppléant
 * en période), les plus anciennes en tête. Personne qui ne valide rien : liste vide (jamais 403, l'écran d'accueil
 * demande le compteur à tout le monde). q : numéro, description, lieu ou nom du demandeur.
 */
function aValider(user, { limit = 50, offset = 0, q } = {}) {
  const entiteId = entiteActive(user);
  const ids = peut(user, 'demandes:valider') ? require('./services').validesPar(user.id, entiteId) : [];
  if (!ids.length) return { rows: [], pagination: { total: 0, limit, offset } };
  const where = ['d.entite_id = ?', "d.etat = 'en_validation'", `d.service_id IN (${ids.map(() => '?').join(', ')})`];
  const params = [entiteId, ...ids];
  if (q) {
    const champs = ['d.numero', 'd.description', 'l.nom_fr', 'l.nom_nl', 'l.code', "(u.first_name || ' ' || u.last_name)", "(u.last_name || ' ' || u.first_name)"];
    where.push(`(${champs.map((c) => `${c} LIKE ?`).join(' OR ')})`);
    params.push(...champs.map(() => `%${q}%`));
  }
  const total = compter(`WHERE ${where.join(' AND ')}`, params);
  const cache = new Map();
  const rows = lire(`WHERE ${where.join(' AND ')} ORDER BY d.created_at, d.id LIMIT ? OFFSET ?`, [...params, limit, offset]).map((d) => fiche(d, cache, user));
  return { rows, pagination: { total, limit, offset } };
}

/** Lieu admis pour une demande : existe, de l'entité, actif. */
function lieuDeDemande(entiteId, lieuId) {
  const l = getDb().prepare(LIEU).get(lieuId);
  if (!l) throw new AppError(404, 'NOT_FOUND');
  if (l.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  if (!l.is_active) throw new AppError(409, 'DEMANDE_LIEU_INACTIF');
  return l;
}

/**
 * 0.35.0 (étape 27, point 2 ; DEM-04, GES-04, M-14) : équipement admis pour une demande : de l'entité, actif (celui déjà
 * noté reste admis désactivé), dans le même bâtiment que le lieu de la demande (même périmètre que « Moi aussi ») ;
 * sinon 409 EQUIPEMENT_HORS_BATIMENT. null ou absent : aucun équipement.
 */
function equipementDeDemande(entiteId, equipementId, lieuId, actuel = null) {
  if (!equipementId) return null;
  const e = getDb().prepare('SELECT id, entite_id, lieu_id, is_active FROM equipements WHERE id = ?').get(equipementId);
  if (!e || e.entite_id !== entiteId) throw new AppError(409, 'EQUIPEMENT_INVALIDE');
  if (!e.is_active && equipementId !== actuel) throw new AppError(409, 'EQUIPEMENT_INVALIDE');
  if (perimetreBatiment(e.lieu_id).id !== perimetreBatiment(lieuId).id) throw new AppError(409, 'EQUIPEMENT_HORS_BATIMENT');
  return e.id;
}

/** Catégorie admise : de l'entité, active (domaine compris), nature ou domaine sans nature active. */
function categorieDeDemande(entiteId, categorieId) {
  const db = getDb();
  const c = db.prepare(`SELECT c.id, c.entite_id, c.parent_id, c.code, c.is_active, p.is_active AS parent_actif,
    COALESCE(c.priorite_defaut, p.priorite_defaut) AS priorite_effective, COALESCE(c.validation, p.validation) AS validation_effective,
    COALESCE(c.corps_metier_id, p.corps_metier_id) AS corps_metier_effectif_id
    FROM categories c LEFT JOIN categories p ON p.id = c.parent_id WHERE c.id = ?`).get(categorieId);
  if (!c) throw new AppError(404, 'NOT_FOUND');
  if (c.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  if (!c.is_active || c.parent_actif === 0) throw new AppError(409, 'DEMANDE_CATEGORIE_INACTIVE');
  if (!c.parent_id && db.prepare('SELECT 1 FROM categories WHERE parent_id = ? AND is_active = 1').get(c.id)) {
    throw new AppError(409, 'DEMANDE_CATEGORIE_A_PRECISER');
  }
  return c;
}

const CANAUX = { api: 'ecran', mcp: 'mcp' };

/** Jour à Bruxelles, AAAA-MM-JJ, d'une date JavaScript. */
const jourBruxelles = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(date);

/** Bénéficiaire admis (DEM-07) : compte actif, avec un rôle actif dans l'entité, autre que le demandeur. */
function controlerBeneficiaire(user, entiteId, beneficiaireId) {
  const u = getDb().prepare('SELECT id, is_active FROM users WHERE id = ?').get(beneficiaireId);
  if (!u || !u.is_active || u.id === user.id || !rolesIn(u.id, entiteId).length) throw new AppError(409, 'BENEFICIAIRE_INVALIDE');
}

/** Date souhaitée (DEM-08) : d'aujourd'hui à un an, jours de Bruxelles. */
function controlerDateSouhaitee(jour, maintenant) {
  const aujourdhui = jourBruxelles(maintenant);
  const dansUnAn = jourBruxelles(new Date(maintenant.getTime() + 366 * 24 * 3600 * 1000));
  if (jour < aujourdhui || jour > dansUnAn) throw new AppError(409, 'DATE_SOUHAITEE_INVALIDE');
}

// 0.29.0 (étape 24, point 1 ; SAL-07, services/logistique-salles.js) : reservation = { id, entiteId, demandeurId } :
// demande de logistique d'une réservation, créée par le système au nom du demandeur de la réservation, « À qualifier »
// sans passer par le chef de service (la réservation est déjà décidée) ; rend son identifiant.
// 0.31.0 (étape 26, point 1 ; MAT-04, services/logistique-prets.js) : pret = { id, entiteId, demandeurId, apres } : même
// chemin pour la demande de logistique d'un prêt de matériel accordé (demandes.pret_id).
// reparation = { entiteId, demandeurId } : demande de réparation du matériel abîmé au retour d'un prêt (services/prets.js,
// règle 11), au nom de qui enregistre le retour, par le même chemin (sans brouillon ni pièces ni chef de service).
function create(user, data, channel = 'api', { origineTacheId = null, mere = null, reservation: resa = null, pret = null, reparation = null, preventif = null } = {}) {
  // Une demande du système (logistique d'une réservation ou d'un prêt, réparation au retour) suit le même chemin ; son lien est noté à part.
  // 0.36.0 (étapes 28 et 29, point 2 ; PRE-02) : fiche préventive générée, canal « preventif » (services/preventif.js).
  const reservation = resa || pret || reparation || preventif;
  const entiteId = reservation ? reservation.entiteId : entiteActive(user);
  if (!reservation && !peut(user, 'demandes:creer')) throw new AppError(403, 'FORBIDDEN');
  assertActif('demandes');
  lieuDeDemande(entiteId, data.lieu_id);
  const cat = categorieDeDemande(entiteId, data.categorie_id);
  const equipementId = equipementDeDemande(entiteId, data.equipement_id, data.lieu_id);
  const danger = data.danger === 1 ? 1 : 0;
  const priorite = danger ? 'P1' : cat.priorite_effective || null;
  // Règle 15 (0.16.0) : encodage pour un agent, par le service technique.
  // 0.26.0 (règle 17) : une fiche fille passe par ici, au nom du demandeur de sa mère, sans encodage ni brouillon.
  const encodage = !mere && !reservation && (data.demandeur_id !== undefined || data.canal !== undefined);
  const pourAutrui = encodage || !!mere || !!reservation;
  let demandeurId = user.id;
  let langueDemandeur = user.lang;
  if (pourAutrui) {
    if (!reservation && !peut(user, 'demandes:traiter')) throw new AppError(403, 'FORBIDDEN');
    if (encodage && (!data.demandeur_id || !data.canal)) throw new AppError(409, 'ENCODAGE_INCOMPLET');
    const agent = getDb().prepare('SELECT id, is_active, preferred_lang FROM users WHERE id = ?').get(mere ? mere.demandeur_id : reservation ? reservation.demandeurId : data.demandeur_id);
    if (!agent || !agent.is_active || !rolesIn(agent.id, entiteId).length) throw new AppError(409, 'DEMANDEUR_HORS_ENTITE');
    demandeurId = agent.id;
    langueDemandeur = agent.preferred_lang;
  }
  let beneficiaireId = data.beneficiaire_id || null;
  let beneficiaireTexte = data.beneficiaire_texte || null;
  if (mere) {
    // Règle 17 : le bénéficiaire de la mère suit, s'il a encore un rôle dans l'entité ; sinon la fille n'en a pas.
    beneficiaireTexte = mere.beneficiaire_texte || null;
    beneficiaireId = null;
    if (mere.beneficiaire_id) {
      try { controlerBeneficiaire({ id: demandeurId }, entiteId, mere.beneficiaire_id); beneficiaireId = mere.beneficiaire_id; } catch (e) { if (!(e instanceof AppError)) throw e; }
    }
  }
  if (beneficiaireId && beneficiaireTexte) throw new AppError(409, 'BENEFICIAIRE_DOUBLE');
  if (beneficiaireId && !mere) controlerBeneficiaire({ id: demandeurId }, entiteId, beneficiaireId);
  const dateSouhaitee = data.date_souhaitee || null;
  const langue = data.langue || langueDemandeur || 'fr';
  const maintenant = new Date();
  if (dateSouhaitee) controlerDateSouhaitee(dateSouhaitee, maintenant);
  const reponses = questions.controler(cat, data.reponses || []);
  const db = getDb();
  // Règle 4 (0.16.0) : circuit de la catégorie, service et valideur du demandeur.
  const svc = require('./services');
  const serviceId = svc.serviceDe(demandeurId, entiteId);
  let etat = 'a_qualifier';
  let validation = null;
  if (reservation) validation = null;
  else if (cat.validation_effective === 1 && danger) validation = 'danger';
  else if (cat.validation_effective === 1) {
    const vs = svc.valideurs(serviceId, maintenant);
    if (!vs.length) validation = 'sans_valideur';
    else if (vs.includes(demandeurId)) validation = 'auteur_valideur';
    else { etat = 'en_validation'; validation = 'demandee'; }
  }
  // Échéances enregistrées au dépôt (0.9.0, DV-88), depuis l'instant de réception ; recalculées à la validation.
  const ech = qualification.calculer(db, { entiteId, recuSql: versSql(maintenant), priorite, categorieId: data.categorie_id });
  const id = db.transaction(() => {
    const n = numerotation.attribuer(entiteId, 'demande', maintenant);
    const r = db.prepare(`INSERT INTO demandes (entite_id, numero, annee, sequence, lieu_id, categorie_id, description, langue, etat,
      priorite, danger, canal, demandeur_id, beneficiaire_id, beneficiaire_texte, date_souhaitee, creneau,
      priorite_proposee, prise_en_charge_le, echeance_le, created_by, updated_by, created_at, updated_at, etat_depuis, service_id, origine_tache_id, mere_id, reservation_id, pret_id, equipement_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(entiteId, n.numero, n.annee, n.sequence, data.lieu_id, data.categorie_id, data.description, langue, etat,
        priorite, danger, preventif ? 'preventif' : encodage ? data.canal : CANAUX[channel] || 'api', demandeurId, beneficiaireId, beneficiaireTexte, dateSouhaitee, data.creneau || null,
        priorite, ech.prise_en_charge_le, ech.echeance_le, user.id, user.id, versSql(maintenant), versSql(maintenant), versSql(maintenant), serviceId, origineTacheId,
        mere ? mere.id : null, resa ? resa.id : null, pret ? pret.id : null, equipementId);
    questions.enregistrer(r.lastInsertRowid, reponses);
    // Historique de la fiche (0.14.0, CYC-02) : la réception est sa première étape.
    require('./cycle').ecrire(db, { demandeId: r.lastInsertRowid, entiteId, de: null, vers: etat, userId: user.id, channel, quand: versSql(maintenant) });
    // Avis du dépôt (0.17.0, étape 13 ; DEM-12, DEM-07, DEM-15, DV-135 ; services/avis.js) : accusé de réception au
    // demandeur et au bénéficiaire, demande à valider ou danger au chef de service ; cloche et courriel. Celui de la
    // personne qui vient d'envoyer sa demande naît lu, sans courriel ; l'agent dont la demande est encodée le reçoit.
    require('./avis').depot(db, { demandeId: r.lastInsertRowid, validation, auteurId: user.id });
    // Les pièces jointes du brouillon passent à la demande (DV-85, 0.8.0), avant l'effacement du brouillon.
    // Règle 15 : le brouillon et ses pièces restent à qui encode une demande pour un agent.
    // 0.23.0 (OUV-08) : une demande signalée sur place ne touche pas le brouillon du formulaire de son auteur.
    const terrain = !!origineTacheId;
    const nbPieces = pourAutrui || terrain ? 0 : require('./pieces').rattacher(user.id, entiteId, r.lastInsertRowid);
    // Le brouillon du formulaire n'a plus lieu d'être (DEM-11, 0.7.0).
    if (!pourAutrui && !terrain) require('./brouillons').effacerApresEnvoi(user.id, entiteId);
    // Le journal garde le numéro, le lieu et la catégorie ; la description reste sur la fiche.
    logAudit(user.id, 'demande.create', 'demande', r.lastInsertRowid,
      // Ni le texte du bénéficiaire ni le créneau : textes libres, ils restent sur la fiche.
      { numero: n.numero, lieu_id: data.lieu_id, categorie_id: data.categorie_id, ...(equipementId ? { equipement_id: equipementId } : {}), priorite, danger,
        beneficiaire_id: beneficiaireId, beneficiaire_texte: beneficiaireTexte ? 1 : 0, date_souhaitee: dateSouhaitee,
        reponses: reponses.length, pieces: nbPieces, ...(encodage ? { demandeur_id: demandeurId, canal: data.canal } : {}), ...(validation ? { validation, service_id: serviceId } : {}),
        ...(terrain ? { origine_tache_id: origineTacheId } : {}), ...(mere ? { mere_id: mere.id } : {}), ...(resa ? { reservation_id: resa.id } : {}), ...(pret ? { pret_id: pret.id } : {}), ...(preventif ? { plan_preventif_id: preventif.id } : {}) }, channel, entiteId);
    // 0.29.0 : les tâches de la demande de logistique naissent dans la même transaction (tout ou rien).
    if (reservation && reservation.apres) reservation.apres(db, r.lastInsertRowid);
    return r.lastInsertRowid;
  })();
  return reservation ? id : get(user, id);
}

/**
 * Règle 16 (0.26.0, étape 21 B, point 1 ; DEM-14) : raccourcis de « Nouvelle demande » pour l'agent de l'entité active :
 * modèles de demandes fréquentes du responsable (services/modeles-demande.js) et ses demandes habituelles : couples
 * catégorie et lieu qu'il a déposés au moins deux fois en douze mois (ni annulées ni regroupées), trois au plus, les plus
 * fréquents d'abord, catégorie et lieu encore admis. Le formulaire reprend la catégorie (et le début de description d'un
 * modèle) ; un lieu repris reste à confirmer d'un clic (DV-201). Aucune donnée d'un autre agent.
 */
function raccourcis(user) {
  const entiteId = entiteActive(user);
  if (!peut(user, 'demandes:creer')) throw new AppError(403, 'FORBIDDEN');
  const admis = (f) => { try { f(); return true; } catch (e) { if (e instanceof AppError) return false; throw e; } };
  const db = getDb();
  const cache = new Map();
  const habituelles = db.prepare(`SELECT d.categorie_id, d.lieu_id, COUNT(*) AS nombre, MAX(d.created_at) AS derniere,
    c.libelle_fr AS categorie_libelle_fr, c.libelle_nl AS categorie_libelle_nl, c.icone AS categorie_icone
    FROM demandes d JOIN categories c ON c.id = d.categorie_id
    WHERE d.entite_id = ? AND d.demandeur_id = ? AND d.created_at >= datetime('now', '-365 days') AND d.etat NOT IN ('annulee', 'fusionnee')
    GROUP BY d.categorie_id, d.lieu_id HAVING COUNT(*) >= 2 ORDER BY nombre DESC, derniere DESC LIMIT 20`).all(entiteId, user.id)
    .filter((h) => admis(() => categorieDeDemande(entiteId, h.categorie_id)) && admis(() => lieuDeDemande(entiteId, h.lieu_id)))
    .slice(0, 3)
    .map((h) => ({ categorie_id: h.categorie_id, categorie_libelle_fr: h.categorie_libelle_fr, categorie_libelle_nl: h.categorie_libelle_nl,
      categorie_icone: h.categorie_icone, lieu_id: h.lieu_id, lieu_chemin: chemin(h.lieu_id, cache), nombre: h.nombre }));
  return { modeles: require('./modeles-demande').proposes(entiteId), habituelles };
}

/** Règle 17 : états d'une mère qui ne reçoit pas de fille (pas encore au service, ou écartée). */
const SANS_FILLE = ['brouillon', 'en_validation', 'refusee_validation', 'refusee', 'annulee', 'fusionnee'];

/**
 * Règle 17 (0.26.0, étape 21 B, point 1 ; GES-10) : fiche fille. Le service technique (« demandes:traiter ») crée, depuis
 * une demande de l'entité active, une demande nouvelle pour un travail complémentaire découvert sur place : au nom du
 * demandeur de la mère (et de son bénéficiaire s'il est toujours de l'entité), lieu et catégorie de la mère sauf choix
 * contraire, description écrite par le service, numéro propre ; elle suit le circuit de toute demande (règle 4 :
 * validation selon la catégorie), sans brouillon ni pièce. La mère n'est pas changée ; chacune renvoie à l'autre. Le
 * demandeur reçoit l'accusé de réception de la fille. Mère « Brouillon », « En validation », refusée, annulée ou
 * regroupée : 409 FILLE_IMPOSSIBLE.
 */
function creerFille(user, mereId, data, channel = 'api') {
  entiteActive(user);
  if (!peut(user, 'demandes:traiter')) throw new AppError(403, 'FORBIDDEN');
  const m = load(user, mereId);
  if (SANS_FILLE.includes(m.etat)) throw new AppError(409, 'FILLE_IMPOSSIBLE', { etat: m.etat });
  return create(user, { lieu_id: data.lieu_id ?? m.lieu_id, categorie_id: data.categorie_id ?? m.categorie_id, description: data.description,
    ...(data.langue ? { langue: data.langue } : { langue: user.lang === 'nl' ? 'nl' : 'fr' }) }, channel, { mere: m });
}

/** Début d'une description pour la liste des demandes voisines : 60 caractères au plus. */
const EXTRAIT = 60;
const extrait = (s) => (s.length > EXTRAIT ? `${s.slice(0, EXTRAIT - 1).trimEnd()}…` : s);

/**
 * Lieu qui délimite le « même bâtiment » : le bâtiment le plus proche dans le chemin du lieu (lui-même compris) ;
 * à défaut, la racine du chemin (le site). Un site choisi vaut donc pour tous ses bâtiments.
 */
function perimetreBatiment(lieuId) {
  const c = chemin(lieuId);
  const bat = [...c].reverse().find((e) => e.nature === 'batiment');
  return bat || c[0];
}

/** Identifiants du lieu et de tous les lieux qu'il contient, dans l'entité. */
function descendants(entiteId, racineId) {
  const enfants = new Map();
  for (const l of getDb().prepare('SELECT id, parent_id FROM lieux WHERE entite_id = ?').all(entiteId)) {
    if (!enfants.has(l.parent_id)) enfants.set(l.parent_id, []);
    enfants.get(l.parent_id).push(l.id);
  }
  const out = [racineId];
  for (let i = 0; i < out.length; i += 1) out.push(...(enfants.get(out[i]) || []));
  return out;
}

/**
 * Demandes ouvertes de l'entité active dans le même bâtiment que le lieu choisi (DEM-04, 0.7.0), avant l'envoi.
 * Sans le nom des demandeurs. Ordre : même local, puis même catégorie, puis les plus récentes ; « limit » au plus,
 * avec le total pour « Voir les autres ».
 * 0.21.5 (R6 du test orienté utilisateur du 26/11/2026, DV-202) : « 20 demandes déjà ouvertes dans ce bâtiment » ne se
 * lisait pas. Une demande « proche » est au même local ou de la même catégorie (si elle est choisie) ; les proches
 * passent en tête (même local et même catégorie d'abord), leur nombre est rendu à part (proches), chaque demande dit
 * meme_categorie et proche ; l'écran montre d'abord les proches et replie le reste du bâtiment.
 */
function voisines(user, { lieu_id: lieuId, categorie_id: categorieId, equipement_id: equipementId, limit = 5 }) {
  const entiteId = entiteActive(user);
  if (!peut(user, 'demandes:creer')) throw new AppError(403, 'FORBIDDEN');
  const l = getDb().prepare(LIEU).get(lieuId);
  if (!l) throw new AppError(404, 'NOT_FOUND');
  if (l.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  const racine = perimetreBatiment(lieuId);
  const ids = descendants(entiteId, racine.id);
  const db = getDb();
  // Seuls des « ? » sont ajoutés à la clause : les valeurs passent en paramètres.
  const clause = `WHERE d.entite_id = ? AND ${OUVERTE} AND d.lieu_id IN (${ids.map(() => '?').join(', ')})`;
  const rows = db.prepare(`SELECT d.id, d.numero, d.etat, d.danger, d.created_at, d.description, d.demandeur_id, d.beneficiaire_id, d.lieu_id, d.categorie_id,
      d.equipement_id, l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl,
      c.libelle_fr AS categorie_libelle_fr, c.libelle_nl AS categorie_libelle_nl, c.icone AS categorie_icone
    FROM demandes d JOIN lieux l ON l.id = d.lieu_id JOIN categories c ON c.id = d.categorie_id ${clause}`).all(entiteId, ...ids);
  const memeLieu = (d) => d.lieu_id === lieuId;
  const memeCat = (d) => !!categorieId && d.categorie_id === categorieId;
  // 0.35.0 (point 2 ; DEM-04, M-14) : même équipement, en tête de tout.
  const memeEq = (d) => !!equipementId && d.equipement_id === equipementId;
  const proche = (d) => memeEq(d) || memeLieu(d) || memeCat(d);
  const rang = (d) => [memeEq(d) ? 0 : 1, proche(d) ? 0 : 1, memeLieu(d) ? 0 : 1, memeCat(d) ? 0 : 1];
  rows.sort((a, b) => {
    const [ra, rb] = [rang(a), rang(b)];
    return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2] || ra[3] - rb[3] || b.created_at.localeCompare(a.created_at) || b.id - a.id;
  });
  return {
    batiment: { id: racine.id, nature: racine.nature, code: racine.code, nom_fr: racine.nom_fr, nom_nl: racine.nom_nl },
    total: rows.length,
    proches: rows.filter(proche).length,
    meme_equipement: rows.filter(memeEq).length,
    demandes: rows.slice(0, limit).map((d) => ({
      id: d.id, numero: d.numero, etat: d.etat, danger: d.danger, created_at: d.created_at,
      lieu_id: d.lieu_id, lieu_code: d.lieu_code, lieu_nom_fr: d.lieu_nom_fr, lieu_nom_nl: d.lieu_nom_nl,
      categorie_id: d.categorie_id, categorie_libelle_fr: d.categorie_libelle_fr, categorie_libelle_nl: d.categorie_libelle_nl,
      categorie_icone: d.categorie_icone, extrait: extrait(d.description),
      meme_lieu: memeLieu(d) ? 1 : 0,
      meme_categorie: memeCat(d) ? 1 : 0,
      meme_equipement: memeEq(d) ? 1 : 0,
      proche: proche(d) ? 1 : 0,
      propre: d.demandeur_id === user.id || d.beneficiaire_id === user.id ? 1 : 0,
      suivie: d.demandeur_id !== user.id && d.beneficiaire_id !== user.id && db.prepare(SUIVIE).get(d.id, user.id) ? 1 : 0,
    })),
  };
}

/**
 * « Moi aussi » (DEM-04) : la personne suit une demande ouverte de l'entité active au lieu d'en créer une nouvelle.
 * Refus : demande d'une autre entité (403), fermée (409), la sienne (409). Un second appel ne change rien (double clic).
 * La remarque reste sur la fiche, pour le service technique ; le journal ne la garde pas.
 * 0.15.0 (point 5, SUI-09) : source « abonnement » : suivre une demande que la personne voit (le service technique depuis
 * sa liste, un agent depuis les demandes du même bâtiment), sans remarque (409 REMARQUE_ABONNEMENT). Même effet : la
 * demande apparaît dans « Mes demandes » ; les notifications aux personnes qui suivent viendront avec les notifications.
 */
function suivre(user, id, { remarque, source = 'moi_aussi' } = {}, channel = 'api') {
  if (source === 'abonnement' && remarque) throw new AppError(409, 'REMARQUE_ABONNEMENT');
  const entiteId = entiteActive(user);
  if (!peut(user, 'demandes:creer')) throw new AppError(403, 'FORBIDDEN');
  assertActif('demandes');
  const d = row(id);
  if (!d) throw new AppError(404, 'NOT_FOUND');
  if (d.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  if (ETATS_FERMES.includes(d.etat)) throw new AppError(409, 'DEMANDE_FERMEE');
  if (d.demandeur_id === user.id || d.beneficiaire_id === user.id) throw new AppError(409, 'DEMANDE_PROPRE');
  const db = getDb();
  if (!db.prepare(SUIVIE).get(d.id, user.id)) {
    db.transaction(() => {
      db.prepare('INSERT INTO demande_suiveurs (demande_id, user_id, remarque, canal, source) VALUES (?, ?, ?, ?, ?)')
        .run(d.id, user.id, remarque ? remarque : null, CANAUX[channel] || 'api', source);
      logAudit(user.id, 'demande.suivre', 'demande', d.id, { numero: d.numero, remarque: remarque ? 1 : 0, source }, channel, entiteId);
    })();
  }
  return get(user, d.id);
}

/**
 * Ne plus suivre (0.15.0, point 5 ; SUI-09) : la personne retire son suivi, « Moi aussi » ou abonnement, à tout moment,
 * même sur une demande fermée. Suppression réelle (préférence personnelle) : la remarque d'un « Moi aussi » part avec
 * lui. Sans suivi, rien ne change. La personne qui ne suit plus une demande d'un autre ne la lit plus (SEC-02), sauf le
 * service technique : la fiche lui est rendue, sinon { suivie: 0 }. Journal : numéro et source, sans la remarque.
 */
function nePlusSuivre(user, id, channel = 'api') {
  const entiteId = entiteActive(user);
  const d = row(id);
  if (!d) throw new AppError(404, 'NOT_FOUND');
  if (d.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  const db = getDb();
  const s = db.prepare('SELECT id, source, remarque FROM demande_suiveurs WHERE demande_id = ? AND user_id = ?').get(d.id, user.id);
  if (!s) {
    if (d.demandeur_id !== user.id && d.beneficiaire_id !== user.id && !peut(user, 'demandes:entite')) throw new AppError(403, 'FORBIDDEN');
  } else {
    db.transaction(() => {
      db.prepare('DELETE FROM demande_suiveurs WHERE id = ?').run(s.id);
      logAudit(user.id, 'demande.ne_plus_suivre', 'demande', d.id, { numero: d.numero, source: s.source, remarque: s.remarque ? 1 : 0 }, channel, entiteId);
    })();
  }
  if (d.demandeur_id === user.id || d.beneficiaire_id === user.id || peut(user, 'demandes:entite')) return get(user, d.id);
  return { id: d.id, numero: d.numero, suivie: 0 };
}

/** Effet de « Ne plus suivre », sans l'écrire : première étape par le MCP (la remarque d'un « Moi aussi » serait perdue). */
function decrireNePlusSuivre(user, id) {
  const entiteId = entiteActive(user);
  const d = row(id);
  if (!d) throw new AppError(404, 'NOT_FOUND');
  if (d.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  const s = getDb().prepare('SELECT source, remarque FROM demande_suiveurs WHERE demande_id = ? AND user_id = ?').get(d.id, user.id);
  if (!s) throw new AppError(409, 'PAS_SUIVIE');
  return { action: 'ne_plus_suivre_demande', demande: { id: d.id, numero: d.numero }, source: s.source, remarque_effacee: s.remarque ? 1 : 0 };
}

/**
 * Collègues de l'entité active pour le champ « Pour » (DEM-07) : comptes actifs qui ont un rôle actif dans l'entité,
 * autres que la personne, dont le prénom ou le nom contient q (sans accents) ; prénom et nom seulement, 10 au plus.
 */
function beneficiaires(user, { q }) {
  const entiteId = entiteActive(user);
  if (!peut(user, 'demandes:creer')) throw new AppError(403, 'FORBIDDEN');
  const sansAccent = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const mots = sansAccent(q).split(/\s+/).filter(Boolean);
  const rows = getDb().prepare(`SELECT DISTINCT u.id, u.first_name AS prenom, u.last_name AS nom FROM users u
    JOIN user_roles ur ON ur.user_id = u.id AND ur.is_active = 1 AND ur.entite_id = ?
    WHERE u.is_active = 1 AND u.id <> ? ORDER BY u.last_name, u.first_name`).all(entiteId, user.id);
  return rows.filter((r) => { const t = sansAccent(`${r.prenom} ${r.nom}`); return mots.every((m) => t.includes(m)); }).slice(0, 10);
}

/** Lieu proposé d'office dans le formulaire (REF-04, DV-42) ; null s'il n'y en a pas. */
function lieuPropose(user) {
  if (!user.entiteId) return null;
  const db = getDb();
  const u = db.prepare('SELECT lieu_habituel_id FROM users WHERE id = ?').get(user.id);
  const actif = (id) => { const l = id && db.prepare(LIEU).get(id); return l && l.is_active && l.entite_id === user.entiteId ? l : null; };
  let source = 'habituel';
  let l = actif(u && u.lieu_habituel_id);
  if (!l) {
    source = 'derniere_demande';
    const d = db.prepare('SELECT lieu_id FROM demandes WHERE demandeur_id = ? AND entite_id = ? ORDER BY created_at DESC, id DESC LIMIT 1').get(user.id, user.entiteId);
    l = actif(d && d.lieu_id);
  }
  return l ? { id: l.id, code: l.code, nom_fr: l.nom_fr, nom_nl: l.nom_nl, nature: l.nature, chemin: chemin(l.id), source } : null;
}

/**
 * Lieux récents (0.7.5, DV-74) : les derniers lieux distincts des demandes déposées par la personne dans l'entité
 * active, du plus récent au plus ancien, lieux actifs seulement, cinq au plus. Tirés des demandes déjà en base : aucune
 * donnée nouvelle. Le lieu proposé d'office est rendu à part (lieu_propose) et retiré de la liste.
 */
function lieuxRecents(user, limit = 5) {
  if (!user.entiteId) return [];
  const propose = lieuPropose(user);
  const rows = getDb().prepare(`SELECT l.id, l.code, l.nom_fr, l.nom_nl, l.nature FROM demandes d JOIN lieux l ON l.id = d.lieu_id
    WHERE d.demandeur_id = ? AND d.entite_id = ? AND l.is_active = 1 AND l.entite_id = d.entite_id
    GROUP BY l.id ORDER BY MAX(d.id) DESC LIMIT ?`).all(user.id, user.entiteId, limit + 1);
  const cache = new Map();
  return rows.filter((l) => !propose || l.id !== propose.id).slice(0, limit).map((l) => ({ ...l, chemin: chemin(l.id, cache) }));
}

/** Contrôle d'un lieu de travail habituel pour un compte : actif, dans une entité où le compte a un rôle actif. */
function controlerLieuHabituel(userId, lieuId) {
  if (lieuId === null) return;
  const l = getDb().prepare(LIEU).get(lieuId);
  if (!l || !l.is_active || !rolesIn(userId, l.entite_id).length) throw new AppError(409, 'LIEU_HABITUEL_INVALIDE');
}

/** La personne choisit son lieu de travail habituel (« Mon profil ») ; null l'efface. */
function choisirLieuHabituel(user, lieuId, channel = 'api') {
  controlerLieuHabituel(user.id, lieuId);
  const db = getDb();
  const avant = db.prepare('SELECT lieu_habituel_id FROM users WHERE id = ?').get(user.id).lieu_habituel_id;
  if (avant === lieuId) return;
  db.prepare("UPDATE users SET lieu_habituel_id = ?, updated_at = datetime('now') WHERE id = ?").run(lieuId, user.id);
  const entite = lieuId ? db.prepare('SELECT entite_id FROM lieux WHERE id = ?').get(lieuId).entite_id : null;
  logAudit(user.id, 'user.lieu_habituel', 'user', user.id, { avant: avant ?? null, apres: lieuId }, channel, entite);
}

module.exports = { raccourcis, creerFille, SANS_FILLE, photoDuLieu, list, aValider, get, load, create, completer, voisines, suivre, nePlusSuivre, decrireNePlusSuivre, beneficiaires, lieuPropose, lieuxRecents, controlerLieuHabituel, choisirLieuHabituel, chemin, lieuDeDemande, categorieDeDemande, descendants, equipementDeDemande, perimetreBatiment };
