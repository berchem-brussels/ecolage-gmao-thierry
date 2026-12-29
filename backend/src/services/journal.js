/**
 * Journal d'audit lisible (standard v3.2, sections 9.1, 15.8 et 17.3 ; écart E-12). Lecture seule, réservée à
 * l'administrateur (décision du 22/10/2026) : le journal contient des données personnelles (qui, quand, connexions).
 * Filtres : action (exacte, ou famille « lieu » pour toutes les actions « lieu.* »), personne, entité, canal, période
 * (bornes en UTC, comme les dates de la base). Plus récent d'abord, pagination bornée. Aucune route n'écrit ni n'efface
 * le journal : seules les fonctions de service y ajoutent une ligne par logAudit().
 * Noms (0.7.4, DV-50) : chaque ligne rend aussi « noms », le code et le nom actuels des lieux et des catégories que le
 * détail désigne par leur identifiant, trouvés à la lecture ; le journal lui-même ne change pas. Un identifiant qui ne
 * correspond plus à aucune fiche est rendu avec introuvable: 1. Le bénéficiaire d'une demande reste un identifiant.
 * 0.13.0 (point 2 ; D3 du contrôle DV-113) : le type d'un lieu modifié est nommé comme valeur de liste ; la clé d'un
 * réglage (« app.organisation_fr », « urgence.telephone ») est nommée par son libellé FR et NL du catalogue de
 * l'instance ou de l'entité, sans requête ; une clé sortie du catalogue est rendue avec introuvable: 1.
 * 0.16.0 (étape 11) : service (au dépôt d'une demande, sur un compte) et personne (valideur et suppléant d'un service).
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { PARAMETRES: REGLAGES_INSTANCE } = require('./parametres');
const { PARAMETRES: REGLAGES_ENTITE } = require('./parametres-entite');

const COLUMNS = `a.id, a.created_at, a.action, a.entity_type, a.entity_id, a.channel, a.details_json, a.entite_id,
  a.user_id, u.email AS user_email, u.first_name AS user_first_name, u.last_name AS user_last_name, e.code AS entite_code`;
const FROM = 'FROM audit_log a LEFT JOIN users u ON u.id = a.user_id LEFT JOIN entites e ON e.id = a.entite_id';

const admin = (user) => { if (!user || user.role !== 'admin') throw new AppError(403, 'FORBIDDEN'); };

/** Date ISO (2026-10-22T08:00:00.000Z) vers le format de la base (2026-10-22 08:00:00, UTC). */
const sqlDate = (iso) => new Date(iso).toISOString().slice(0, 19).replace('T', ' ');

function shape(r) {
  let details = null;
  try { details = r.details_json ? JSON.parse(r.details_json) : null; } catch (e) { details = null; }
  const { details_json: _ignore, ...rest } = r;
  return { ...rest, details };
}

// Clés du détail qui désignent un lieu ou une catégorie (DV-50). Le chemin « avant.parent_id » vise un champ d'une
// modification (changements() de audit.js) ; « avant » seul vise le lieu habituel quitté.
const REFERENCES = [
  { chemin: 'lieu_id', type: 'lieu' },
  { chemin: 'categorie_id', type: 'categorie' },
  { chemin: 'lieu_habituel_id', type: 'lieu', action: 'user.update' },
  { chemin: 'avant', type: 'lieu', action: 'user.lieu_habituel' },
  { chemin: 'apres', type: 'lieu', action: 'user.lieu_habituel' },
  { chemin: 'avant.parent_id', type: 'lieu', entity: 'lieu' },
  { chemin: 'apres.parent_id', type: 'lieu', entity: 'lieu' },
  { chemin: 'avant.parent_id', type: 'categorie', entity: 'categorie' },
  { chemin: 'apres.parent_id', type: 'categorie', entity: 'categorie' },
  // 0.9.0 : lieu précisé et catégorie changée à la qualification d'une demande.
  { chemin: 'avant.lieu_id', type: 'lieu', action: 'demande.qualifier' },
  { chemin: 'apres.lieu_id', type: 'lieu', action: 'demande.qualifier' },
  { chemin: 'avant.categorie_id', type: 'categorie', action: 'demande.qualifier' },
  { chemin: 'apres.categorie_id', type: 'categorie', action: 'demande.qualifier' },
  // 0.22.0 (point 7) : catégorie d'un document de référence (valeur de la liste « categorie_document »).
  { chemin: 'categorie_doc_id', type: 'valeur', action: 'document.create' },
  { chemin: 'avant.categorie_doc_id', type: 'valeur', entity: 'document' },
  { chemin: 'apres.categorie_doc_id', type: 'valeur', entity: 'document' },
  // 0.13.0 : type d'un lieu modifié (valeur de la liste « type_lieu »).
  { chemin: 'avant.type_id', type: 'valeur', entity: 'lieu' },
  { chemin: 'apres.type_id', type: 'valeur', entity: 'lieu' },
  // 0.14.0 : motif d'un changement d'état (motif d'attente, de refus, cause de la panne à la clôture).
  { chemin: 'motif_id', type: 'valeur', action: 'demande.transition' },
  // 0.16.0 (étape 11) : service du demandeur noté au dépôt, service d'un compte ; valideur et suppléant d'un service.
  { chemin: 'service_id', type: 'service', action: 'demande.create' },
  // 0.16.0 (étape 12) : agent pour qui le service technique a encodé une demande reçue.
  { chemin: 'demandeur_id', type: 'personne', action: 'demande.create' },
  // 0.16.0 (GES-06) : demande d'origine d'une demande découpée, demande principale d'une fusion.
  { chemin: 'issue_de', type: 'demande', action: 'demande.create' },
  // 0.26.0 (étape 21 B, point 1 ; GES-10) : mère d'une fiche fille.
  { chemin: 'mere_id', type: 'demande', action: 'demande.create' },
  // 0.26.0 (point 1, DEM-14) : catégorie d'un modèle de demande changée.
  { chemin: 'avant.categorie_id', type: 'categorie', entity: 'modele_demande' },
  { chemin: 'apres.categorie_id', type: 'categorie', entity: 'modele_demande' },
  { chemin: 'principale_id', type: 'demande', action: 'demande.fusion' },
  { chemin: 'service_id', type: 'service', action: 'user.update' },
  { chemin: 'valideur_id', type: 'personne', entity: 'service' },
  { chemin: 'suppleant_id', type: 'personne', entity: 'service' },
  { chemin: 'avant.valideur_id', type: 'personne', entity: 'service' },
  { chemin: 'apres.valideur_id', type: 'personne', entity: 'service' },
  { chemin: 'avant.suppleant_id', type: 'personne', entity: 'service' },
  { chemin: 'apres.suppleant_id', type: 'personne', entity: 'service' },
  // 0.19.0 (étape 15) : chef d'une équipe.
  { chemin: 'chef_id', type: 'personne', entity: 'equipe' },
  { chemin: 'avant.chef_id', type: 'personne', entity: 'equipe' },
  { chemin: 'apres.chef_id', type: 'personne', entity: 'equipe' },
  // 0.19.0 : membres d'une équipe (listes d'identifiants) ; corps de métier et compétences d'un ouvrier.
  { chemin: 'membres', type: 'personne', entity: 'equipe' },
  { chemin: 'membres_ajoutes', type: 'personne', entity: 'equipe' },
  { chemin: 'membres_retires', type: 'personne', entity: 'equipe' },
  // 0.35.0 (étape 27, point 3 ; PAT-01) : usages et responsables d'un bâtiment.
  { chemin: 'usages.avant', type: 'valeur', action: 'lieu.fiche_batiment' },
  { chemin: 'usages.apres', type: 'valeur', action: 'lieu.fiche_batiment' },
  { chemin: 'responsables_ajoutes', type: 'personne', action: 'lieu.fiche_batiment' },
  { chemin: 'responsables_retires', type: 'personne', action: 'lieu.fiche_batiment' },
  { chemin: 'corps_metier.avant', type: 'valeur', entity: 'ouvrier' },
  { chemin: 'corps_metier.apres', type: 'valeur', entity: 'ouvrier' },
  { chemin: 'competences.avant', type: 'valeur', entity: 'ouvrier' },
  { chemin: 'competences.apres', type: 'valeur', entity: 'ouvrier' },
  // Point 3 : corps de métier d'un prestataire (à la création, puis avant et après une modification).
  { chemin: 'corps_metier', type: 'valeur', entity: 'prestataire' },
  { chemin: 'corps_metier.avant', type: 'valeur', entity: 'prestataire' },
  { chemin: 'corps_metier.apres', type: 'valeur', entity: 'prestataire' },
  // 0.20.0 (point 1, CYC-03) : corps de métier d'une tâche à sa création (avant et après : règle générale ci-dessous).
  { chemin: 'corps_metier_id', type: 'valeur', action: 'tache.create' },
  // 0.20.0 (point 2, PLA-01) : ouvriers et équipe d'une tâche, avant et après l'affectation.
  { chemin: 'avant.ouvriers', type: 'personne', action: 'tache.affecter' },
  { chemin: 'apres.ouvriers', type: 'personne', action: 'tache.affecter' },
  { chemin: 'avant.equipe_id', type: 'equipe', action: 'tache.affecter' },
  { chemin: 'apres.equipe_id', type: 'equipe', action: 'tache.affecter' },
  // 0.25.0 (étape 21 A, point 1 ; EXT-01) : prestataire d'une tâche, avant et après l'affectation ; rapport et envoi.
  { chemin: 'avant.prestataire_id', type: 'prestataire', action: 'tache.affecter' },
  { chemin: 'apres.prestataire_id', type: 'prestataire', action: 'tache.affecter' },
  { chemin: 'prestataire_id', type: 'prestataire', action: 'tache.envoi_prestataire' },
  { chemin: 'prestataire_id', type: 'prestataire', action: 'tache.rapport' },
  // 0.25.0 (point 2, PLA-09) : personne d'une garde.
  { chemin: 'user_id', type: 'personne', entity: 'garde' },
  { chemin: 'avant.user_id', type: 'personne', entity: 'garde' },
  { chemin: 'apres.user_id', type: 'personne', entity: 'garde' },
  // 0.22.0 (étape 18, point 1 ; DV-209) : le chef d'équipe qui démarre ou termine une tâche pour ses ouvriers ou son équipe.
  { chemin: 'pour_ouvriers', type: 'personne', action: 'tache.etat' },
  { chemin: 'pour_equipe_id', type: 'equipe', action: 'tache.etat' },
  // 0.21.0 (point 2, PLA-04) : ouvrier d'une indisponibilité (jamais le motif).
  { chemin: 'ouvrier_id', type: 'personne', entity: 'indisponibilite' },
  // Point 4 : corps de métier d'une catégorie et d'une demande qualifiée.
  { chemin: 'avant.corps_metier_id', type: 'valeur' },
  { chemin: 'apres.corps_metier_id', type: 'valeur' },
  // 0.35.0 (R1 de la recette de la 0.34.0, DV-238) : personne dont l'écran est vu (« Voir comme »).
  { chemin: 'personne_vue', type: 'personne', entity: 'user' },
  // 0.35.0 (étape 27 A, point 1 ; REF-05) : lieu (« lieu_id » : règle générale ci-dessus), équipement principal, catégorie
  // (valeur de liste : placée après la règle générale des catégories d'intervention, elle la remplace) et fournisseur.
  { chemin: 'avant.lieu_id', type: 'lieu', entity: 'equipement' },
  { chemin: 'apres.lieu_id', type: 'lieu', entity: 'equipement' },
  { chemin: 'parent_id', type: 'equipement', entity: 'equipement' },
  { chemin: 'avant.parent_id', type: 'equipement', entity: 'equipement' },
  { chemin: 'apres.parent_id', type: 'equipement', entity: 'equipement' },
  { chemin: 'categorie_id', type: 'valeur', entity: 'equipement' },
  { chemin: 'avant.categorie_id', type: 'valeur', entity: 'equipement' },
  { chemin: 'apres.categorie_id', type: 'valeur', entity: 'equipement' },
  { chemin: 'avant.fournisseur_id', type: 'prestataire', entity: 'equipement' },
  { chemin: 'apres.fournisseur_id', type: 'prestataire', entity: 'equipement' },
  // Point 2 (DEM-04, GES-04, M-14) : équipement d'une demande au dépôt et à la qualification.
  { chemin: 'equipement_id', type: 'equipement', action: 'demande.create' },
  { chemin: 'avant.equipement_id', type: 'equipement', action: 'demande.qualifier' },
  { chemin: 'apres.equipement_id', type: 'equipement', action: 'demande.qualifier' },
  // Point 6 (PAT-07, DV-244) : nature (valeur de liste) et équipement d'une action du plan pluriannuel ; bâtiment : « lieu_id ».
  { chemin: 'nature_valeur_id', type: 'valeur', entity: 'action_pluriannuelle' },
  { chemin: 'avant.nature_valeur_id', type: 'valeur', entity: 'action_pluriannuelle' },
  { chemin: 'apres.nature_valeur_id', type: 'valeur', entity: 'action_pluriannuelle' },
  { chemin: 'equipement_id', type: 'equipement', entity: 'action_pluriannuelle' },
  { chemin: 'avant.equipement_id', type: 'equipement', entity: 'action_pluriannuelle' },
  { chemin: 'apres.equipement_id', type: 'equipement', entity: 'action_pluriannuelle' },
  // 0.36.0 (point 1) : plans préventifs ; lieu : « lieu_id ».
  ...['', 'avant.', 'apres.'].flatMap((p) => [
    { chemin: `${p}equipement_id`, type: 'equipement', entity: 'plan_preventif' },
    ...(p ? [{ chemin: `${p}categorie_id`, type: 'categorie', entity: 'plan_preventif' }] : []),
    { chemin: `${p}corps_metier_id`, type: 'valeur', entity: 'plan_preventif' },
    { chemin: `${p}prestataire_id`, type: 'prestataire', entity: 'plan_preventif' },
    // 0.37.0 (étape 30, point 2) : contrôles réglementaires.
    { chemin: `${p}equipement_id`, type: 'equipement', entity: 'controle' },
    { chemin: `${p}prestataire_id`, type: 'prestataire', entity: 'controle' },
    // Point 4 : compteurs, et compteur d'un plan préventif.
    { chemin: `${p}equipement_id`, type: 'equipement', entity: 'compteur' },
    { chemin: `${p}compteur_id`, type: 'compteur', entity: 'plan_preventif' },
  ]),
];
const NOMS = {
  lieu: `SELECT l.id, l.code, l.nom_fr, l.nom_nl, e.code AS entite_code FROM lieux l LEFT JOIN entites e ON e.id = l.entite_id
    WHERE l.id IN (SELECT value FROM json_each(?))`,
  categorie: `SELECT c.id, c.code, c.libelle_fr AS nom_fr, c.libelle_nl AS nom_nl, e.code AS entite_code FROM categories c
    LEFT JOIN entites e ON e.id = c.entite_id WHERE c.id IN (SELECT value FROM json_each(?))`,
  valeur: `SELECT v.id, v.code, v.libelle_fr AS nom_fr, v.libelle_nl AS nom_nl, e.code AS entite_code FROM listes_valeurs v
    LEFT JOIN entites e ON e.id = v.entite_id WHERE v.id IN (SELECT value FROM json_each(?))`,
  service: `SELECT s.id, s.code, s.nom_fr, s.nom_nl, e.code AS entite_code FROM services s
    LEFT JOIN entites e ON e.id = s.entite_id WHERE s.id IN (SELECT value FROM json_each(?))`,
  demande: `SELECT d.id, d.numero AS code, d.numero AS nom_fr, d.numero AS nom_nl, e.code AS entite_code FROM demandes d
    LEFT JOIN entites e ON e.id = d.entite_id WHERE d.id IN (SELECT value FROM json_each(?))`,
  // 0.20.0 (point 2) : équipe d'une tâche affectée.
  equipe: `SELECT q.id, q.code, q.nom_fr, q.nom_nl, e.code AS entite_code FROM equipes q
    LEFT JOIN entites e ON e.id = q.entite_id WHERE q.id IN (SELECT value FROM json_each(?))`,
  // 0.25.0 (point 1) : prestataire d'une tâche.
  prestataire: `SELECT p.id, p.numero_entreprise AS code, p.nom AS nom_fr, p.nom AS nom_nl, e.code AS entite_code FROM prestataires p
    LEFT JOIN entites e ON e.id = p.entite_id WHERE p.id IN (SELECT value FROM json_each(?))`,
  // 0.35.0 (étape 27 A, point 1) : équipement principal d'un équipement.
  equipement: `SELECT q.id, q.code, q.nom_fr, q.nom_nl, e.code AS entite_code FROM equipements q
    LEFT JOIN entites e ON e.id = q.entite_id WHERE q.id IN (SELECT value FROM json_each(?))`,
  // 0.37.0 (étape 31, point 4) : compteur d'un plan préventif.
  compteur: `SELECT k.id, k.reference AS code, k.nom_fr, k.nom_nl, e.code AS entite_code FROM compteurs k
    LEFT JOIN entites e ON e.id = k.entite_id WHERE k.id IN (SELECT value FROM json_each(?))`,
  personne: `SELECT u.id, u.email AS code, (u.first_name || ' ' || u.last_name) AS nom_fr, (u.first_name || ' ' || u.last_name) AS nom_nl,
    NULL AS entite_code FROM users u WHERE u.id IN (SELECT value FROM json_each(?))`,
};

/** Catalogue des réglages qui nomme la clé « cle » d'une ligne (0.13.0, D3), ou null. */
function catalogueReglages(ligne) {
  if (/^parametre\./.test(ligne.action) || (ligne.action === 'systeme.espaces' && ligne.entity_type === 'app_settings')) return REGLAGES_INSTANCE;
  if (/^parametre_entite\./.test(ligne.action)) return REGLAGES_ENTITE;
  return null;
}
function nomReglage(ligne) {
  const cle = ligne.details && ligne.details.cle;
  const cat = typeof cle === 'string' ? catalogueReglages(ligne) : null;
  if (!cat) return null;
  const p = cat.find((x) => x.cle === cle);
  return p ? { type: 'reglage', code: cle, nom_fr: p.libelle_fr, nom_nl: p.libelle_nl } : { type: 'reglage', code: cle, introuvable: 1 };
}

const lire = (details, chemin) => chemin.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), details);

/**
 * Identifiants de lieu et de catégorie désignés par le détail d'une ligne : [{ chemin, type, id }]. 0.19.0 : une liste
 * d'identifiants (membres, compétences) donne un nom par élément, au chemin « liste.0 », « liste.1 »…
 */
function references(ligne) {
  if (!ligne.details || typeof ligne.details !== 'object') return [];
  return REFERENCES
    .filter((r) => (!r.action || r.action === ligne.action) && (!r.entity || r.entity === ligne.entity_type))
    .flatMap((r) => {
      const v = lire(ligne.details, r.chemin);
      return Array.isArray(v) ? v.map((id, i) => ({ chemin: `${r.chemin}.${i}`, type: r.type, id })) : [{ chemin: r.chemin, type: r.type, id: v }];
    })
    .filter((r) => Number.isInteger(r.id) && r.id > 0);
}

/** Ajoute « noms » à chaque ligne, en deux requêtes au plus pour toute la page. */
function avecNoms(lignes) {
  const refs = lignes.map(references);
  const trouves = {};
  for (const type of Object.keys(NOMS)) {
    const ids = [...new Set(refs.flat().filter((r) => r.type === type).map((r) => r.id))];
    trouves[type] = new Map(ids.length ? getDb().prepare(NOMS[type]).all(JSON.stringify(ids)).map((x) => [x.id, x]) : []);
  }
  return lignes.map((l, i) => {
    const noms = {};
    for (const r of refs[i]) {
      const x = trouves[r.type].get(r.id);
      noms[r.chemin] = x ? { type: r.type, ...x } : { type: r.type, id: r.id, introuvable: 1 };
    }
    const reglage = nomReglage(l);
    if (reglage) noms.cle = reglage;
    return { ...l, noms };
  });
}

function list(user, { limit = 50, offset = 0, action, user_id, entite_id, channel, du, au, q } = {}) {
  admin(user);
  const where = [];
  const params = [];
  if (action) { where.push('(a.action = ? OR a.action LIKE ?)'); params.push(action, `${action}.%`); }
  if (user_id) { where.push('a.user_id = ?'); params.push(user_id); }
  if (entite_id) { where.push('a.entite_id = ?'); params.push(entite_id); }
  if (channel) { where.push('a.channel = ?'); params.push(channel); }
  if (du) { where.push('a.created_at >= ?'); params.push(sqlDate(du)); }
  if (au) { where.push('a.created_at <= ?'); params.push(sqlDate(au)); }
  if (q) { where.push('(a.action LIKE ? OR u.email LIKE ? OR a.details_json LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const db = getDb();
  const total = db.prepare(`SELECT COUNT(*) AS n ${FROM} ${clause}`).get(...params).n;
  const rows = db.prepare(`SELECT ${COLUMNS} ${FROM} ${clause} ORDER BY a.id DESC LIMIT ? OFFSET ?`).all(...params, limit, offset).map(shape);
  return { rows: avecNoms(rows), pagination: { total, limit, offset } };
}

/** Actions présentes dans le journal, pour le filtre de l'écran. */
function actions(user) {
  admin(user);
  return getDb().prepare('SELECT DISTINCT action FROM audit_log ORDER BY action').all().map((r) => r.action);
}

function get(user, id) {
  admin(user);
  const r = getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE a.id = ?`).get(id);
  if (!r) throw new AppError(404, 'NOT_FOUND');
  return avecNoms([shape(r)])[0];
}

module.exports = { list, actions, get };
