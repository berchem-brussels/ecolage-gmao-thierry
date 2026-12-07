/**
 * Modèles de demandes fréquentes (cahier des charges DEM-14, manque M-07 de l'audit ; version 0.26.0, étape 21 B,
 * point 1).
 *   1. Par entité, en FR et en NL : un titre (2 à 80 caractères, « Ampoule à remplacer »), une catégorie de demande
 *      admise (de l'entité, active, une nature ou un domaine sans nature active : règle de services/demandes.js) et un
 *      début de description facultatif (1 000 caractères), repris dans le formulaire et que l'agent complète.
 *   2. Lecture de la gestion : le service technique (« demandes:traiter ») et le responsable (« parametres:gerer »).
 *      Écriture : le responsable (« parametres:gerer »). Cloison : l'entité active seule (SEC-01).
 *   3. Aucune suppression : DELETE désactive avec un motif ; PUT is_active = 1 réactive (la catégorie doit être encore
 *      admise). Journal : création, champs changés (changements()), désactivation avec son motif ; jamais les textes de
 *      description (« 1 » s'il y en a). Trace « Modifié le … par … ».
 *   4. Proposés à tout agent de l'entité dans « Nouvelle demande » (services/demandes.js, raccourcis) : modèles actifs
 *      dont la catégorie est encore admise, dans l'ordre ; aucun modèle livré (l'atelier les écrit, D-11).
 */
const { getDb, safeBuildUpdate } = require('../database');
const { AppError } = require('../envelope');
const { logAudit, changements } = require('../audit');
const { assertActif } = require('../modules');
const { rolesWith } = require('../roles');
const { avecTrace } = require('./trace');

const COLUMNS = `m.id, m.entite_id, m.titre_fr, m.titre_nl, m.categorie_id, c.libelle_fr AS categorie_libelle_fr, c.libelle_nl AS categorie_libelle_nl,
  c.icone AS categorie_icone, m.description_fr, m.description_nl, m.ordre, m.is_active, m.motif_desactivation,
  m.created_by, m.updated_by, m.created_at, m.updated_at`;
const FROM = 'FROM modeles_demande m JOIN categories c ON c.id = m.categorie_id';
const LIBRES = ['description_fr', 'description_nl'];

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));

function entiteActive(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  return user.entiteId;
}
function lecteur(user) {
  entiteActive(user);
  if (!peut(user, 'demandes:traiter') && !peut(user, 'parametres:gerer')) throw new AppError(403, 'FORBIDDEN');
}
function gestion(user) {
  entiteActive(user);
  if (!peut(user, 'parametres:gerer')) throw new AppError(403, 'FORBIDDEN');
  assertActif('demandes');
}

/** Charge un modèle de l'entité active : 404 inconnu, 403 autre entité. */
function load(user, id) {
  const m = getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE m.id = ?`).get(id);
  if (!m) throw new AppError(404, 'NOT_FOUND');
  if (m.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  return m;
}
const fiche = (user, m) => avecTrace(user, m);

/** Règle 1 : catégorie admise pour une demande de l'entité (mêmes refus qu'au dépôt). */
const categorieAdmise = (entiteId, categorieId) => require('./demandes').categorieDeDemande(entiteId, categorieId);

function list(user, { limit = 50, offset = 0, q, is_active: actif } = {}) {
  lecteur(user);
  const where = ['m.entite_id = ?'];
  const params = [user.entiteId];
  if (actif !== undefined) { where.push('m.is_active = ?'); params.push(actif); }
  if (q) { where.push('(m.titre_fr LIKE ? OR m.titre_nl LIKE ? OR m.description_fr LIKE ? OR m.description_nl LIKE ?)'); params.push(...Array(4).fill(`%${q}%`)); }
  const clause = `WHERE ${where.join(' AND ')}`;
  const db = getDb();
  const total = db.prepare(`SELECT COUNT(*) AS n FROM modeles_demande m ${clause}`).get(...params).n;
  const rows = db.prepare(`SELECT ${COLUMNS} ${FROM} ${clause} ORDER BY m.is_active DESC, m.ordre, m.titre_fr LIMIT ? OFFSET ?`).all(...params, limit, offset);
  return { rows: rows.map((m) => fiche(user, m)), pagination: { total, limit, offset } };
}

function get(user, id) {
  lecteur(user);
  return fiche(user, load(user, id));
}

/** Journal : les descriptions, textes libres, deviennent « 1 » ou « 0 ». */
const sansTexte = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, LIBRES.includes(k) ? (v ? 1 : 0) : v]));

function create(user, data, channel = 'api') {
  gestion(user);
  const entiteId = user.entiteId;
  categorieAdmise(entiteId, data.categorie_id);
  const db = getDb();
  const ordre = data.ordre ?? db.prepare('SELECT COALESCE(MAX(ordre), 0) + 10 AS o FROM modeles_demande WHERE entite_id = ?').get(entiteId).o;
  const r = db.prepare(`INSERT INTO modeles_demande (entite_id, titre_fr, titre_nl, categorie_id, description_fr, description_nl, ordre, created_by, updated_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(entiteId, data.titre_fr, data.titre_nl, data.categorie_id, data.description_fr || null, data.description_nl || null,
    ordre, user.id, user.id);
  logAudit(user.id, 'modele_demande.create', 'modele_demande', r.lastInsertRowid,
    { titre_fr: data.titre_fr, categorie_id: data.categorie_id, description_fr: data.description_fr ? 1 : 0, description_nl: data.description_nl ? 1 : 0 }, channel, entiteId);
  return fiche(user, load(user, r.lastInsertRowid));
}

function update(user, id, data, channel = 'api') {
  gestion(user);
  const m = load(user, id);
  const v = { ...data };
  for (const k of LIBRES) if (v[k] === '') v[k] = null;
  // Une catégorie changée, ou un modèle réactivé, doit être admis aujourd'hui.
  if (v.categorie_id !== undefined || (v.is_active === 1 && !m.is_active)) categorieAdmise(user.entiteId, v.categorie_id ?? m.categorie_id);
  const diff = changements('modeles_demande', id, v);
  if (diff) {
    const { sets, params } = safeBuildUpdate(diff.apres, ['id']);
    if (diff.apres.is_active === 1) sets.push('motif_desactivation = NULL');
    getDb().prepare(`UPDATE modeles_demande SET ${sets.join(', ')}, updated_by = ?, updated_at = datetime('now') WHERE id = ?`).run(...params, user.id, id);
    logAudit(user.id, 'modele_demande.update', 'modele_demande', id, { avant: sansTexte(diff.avant), apres: sansTexte(diff.apres) }, channel, user.entiteId);
  }
  return fiche(user, load(user, id));
}

/** DELETE = désactivation avec motif : le modèle n'est plus proposé ; les demandes déjà faites ne changent pas. */
function deactivate(user, id, motif, channel = 'api') {
  gestion(user);
  const m = load(user, id);
  if (!m.is_active) throw new AppError(409, 'CANCELLED');
  getDb().prepare("UPDATE modeles_demande SET is_active = 0, motif_desactivation = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?")
    .run(motif, user.id, id);
  logAudit(user.id, 'modele_demande.deactivate', 'modele_demande', id, { motif }, channel, user.entiteId);
  return fiche(user, load(user, id));
}

/** Résumé avant la désactivation par le MCP (deux appels). */
function resumeDesactivation(user, id, motif) {
  gestion(user);
  const m = load(user, id);
  if (!m.is_active) throw new AppError(409, 'CANCELLED');
  return { action: 'deactivate_modele_demande', modele: { id: m.id, titre_fr: m.titre_fr, titre_nl: m.titre_nl }, motif };
}

/** Règle 4 : modèles proposés aux agents de l'entité (actifs, catégorie encore admise), dans l'ordre. */
function proposes(entiteId) {
  return getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE m.entite_id = ? AND m.is_active = 1 ORDER BY m.ordre, m.titre_fr`).all(entiteId)
    .filter((m) => { try { categorieAdmise(entiteId, m.categorie_id); return true; } catch (e) { if (e instanceof AppError) return false; throw e; } })
    .map((m) => ({ id: m.id, titre_fr: m.titre_fr, titre_nl: m.titre_nl, categorie_id: m.categorie_id, categorie_libelle_fr: m.categorie_libelle_fr,
      categorie_libelle_nl: m.categorie_libelle_nl, categorie_icone: m.categorie_icone, description_fr: m.description_fr, description_nl: m.description_nl }));
}

module.exports = { list, get, create, update, deactivate, resumeDesactivation, proposes };
