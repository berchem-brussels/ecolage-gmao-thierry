/**
 * Garde et astreinte (cahier des charges PLA-09 ; version 0.25.0, étape 21 A, point 2 ; reportée de l'étape 17, DV-166).
 *   1. Une garde est une période (début et fin en heure de Bruxelles, « AAAA-MM-JJ HH:MM », 31 jours au plus) pendant
 *      laquelle une personne de l'entité est de garde. Plusieurs personnes peuvent l'être en même temps (un électricien et
 *      un plombier) ; deux gardes de la même personne ne se chevauchent pas (409 GARDE_CHEVAUCHEMENT).
 *   2. La personne est un compte actif qui a, dans l'entité active, un rôle portant « interventions:realiser » (ouvrier,
 *      chef d'équipe) ou « demandes:traiter » (gestionnaire, responsable) ; sinon 409 GARDE_PERSONNE_INVALIDE.
 *   3. Droits : saisie, modification et suppression par « indisponibilites:gerer » (gestionnaire, responsable : même
 *      rôle que les absences, qui organisent le planning) ; lecture de toutes les gardes de l'entité par ce droit,
 *      « demandes:entite » ou « equipes:lire » ; toute autre personne de l'entité ne lit que les siennes (« Ma journée »).
 *      Cloison : l'entité active (404 inconnue, 403 autre entité).
 *   4. Une garde se supprime vraiment (organisation, pas une donnée métier) ; journal de la création, des champs changés
 *      et de la suppression : personne, début et fin. Aucun texte libre.
 *   5. Alerte (services/avis.js, garde) : une demande en priorité absolue (danger signalé, ou qualifiée P1) qui arrive hors
 *      des heures de service de l'entité (horaire, jours fériés, fermetures : services/echeances.js) avertit les personnes
 *      de garde à cet instant, une seule fois par demande ; cet avis ne se désactive pas (NOT-03).
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { avecTrace } = require('./trace');
const { porteurs } = require('./equipes');

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const DUREE_MAX_JOURS = 31;

function entiteActive(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  return user.entiteId;
}
const gere = (user) => peut(user, 'indisponibilites:gerer');
const litTout = (user) => gere(user) || peut(user, 'demandes:entite') || peut(user, 'equipes:lire');
function gestion(user) {
  entiteActive(user);
  if (!gere(user)) throw new AppError(403, 'FORBIDDEN');
}

const COLUMNS = `g.id, g.entite_id, g.user_id, g.debut, g.fin, g.created_by, g.updated_by, g.created_at, g.updated_at,
  u.first_name AS prenom, u.last_name AS nom, u.telephone`;
const FROM = 'FROM gardes g JOIN users u ON u.id = g.user_id';

/** Heure de Bruxelles « AAAA-MM-JJ HH:MM » d'un instant. */
function maintenantLocal(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

function load(user, id) {
  const g = getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE g.id = ?`).get(id);
  if (!g) throw new AppError(404, 'NOT_FOUND');
  if (g.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  if (!litTout(user) && g.user_id !== user.id) throw new AppError(404, 'NOT_FOUND');
  return g;
}

const fiche = (user, g) => ({ ...avecTrace(user, g), en_cours: g.debut <= maintenantLocal() && g.fin > maintenantLocal() ? 1 : 0 });

/** Règle 2 : personnes qui peuvent être de garde dans l'entité. */
const eligibles = (entiteId) => new Set([...porteurs(entiteId, 'interventions:realiser'), ...porteurs(entiteId, 'demandes:traiter')]);

const minutes = (local) => Date.parse(`${local.replace(' ', 'T')}:00Z`) / 60000;

/** Règles 1 et 2 : contrôles d'une période, sans rien écrire. */
function controler(entiteId, { user_id: uid, debut, fin }, saufId = 0) {
  if (!eligibles(entiteId).has(uid)) throw new AppError(409, 'GARDE_PERSONNE_INVALIDE', { user_id: uid });
  if (fin <= debut) throw new AppError(409, 'GARDE_DATES', { debut, fin });
  if (minutes(fin) - minutes(debut) > DUREE_MAX_JOURS * 1440) throw new AppError(409, 'GARDE_TROP_LONGUE', { max_jours: DUREE_MAX_JOURS });
  const conflit = getDb().prepare('SELECT id, debut, fin FROM gardes WHERE entite_id = ? AND user_id = ? AND id <> ? AND debut < ? AND fin > ?')
    .get(entiteId, uid, saufId, fin, debut);
  if (conflit) throw new AppError(409, 'GARDE_CHEVAUCHEMENT', { id: conflit.id, debut: conflit.debut, fin: conflit.fin });
}

/** Liste : période (du, au en AAAA-MM-JJ, gardes qui la touchent), personne ; « miennes » pour les autres lecteurs. */
function list(user, { du, au, user_id: uid, limit = 200, offset = 0 } = {}) {
  entiteActive(user);
  const where = ['g.entite_id = ?'];
  const params = [user.entiteId];
  if (!litTout(user)) { where.push('g.user_id = ?'); params.push(user.id); } else if (uid) { where.push('g.user_id = ?'); params.push(uid); }
  if (du) { where.push('g.fin > ?'); params.push(`${du} 00:00`); }
  if (au) { where.push('g.debut < ?'); params.push(`${au} 24:00`); }
  const clause = `WHERE ${where.join(' AND ')}`;
  const db = getDb();
  const total = db.prepare(`SELECT COUNT(*) AS n FROM gardes g ${clause}`).get(...params).n;
  const rows = db.prepare(`SELECT ${COLUMNS} ${FROM} ${clause} ORDER BY g.debut, u.last_name, u.first_name LIMIT ? OFFSET ?`).all(...params, limit, offset);
  return { rows: rows.map((g) => fiche(user, g)), pagination: { total, limit, offset }, maintenant: maintenantLocal() };
}

const get = (user, id) => fiche(user, load(user, id));

function create(user, data, channel = 'api') {
  gestion(user);
  const v = { user_id: data.user_id, debut: data.debut, fin: data.fin };
  controler(user.entiteId, v);
  const id = getDb().prepare('INSERT INTO gardes (entite_id, user_id, debut, fin, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?)')
    .run(user.entiteId, v.user_id, v.debut, v.fin, user.id, user.id).lastInsertRowid;
  logAudit(user.id, 'garde.create', 'garde', id, v, channel, user.entiteId);
  return get(user, id);
}

function update(user, id, data, channel = 'api') {
  gestion(user);
  const g = load(user, id);
  const apres = { user_id: data.user_id ?? g.user_id, debut: data.debut ?? g.debut, fin: data.fin ?? g.fin };
  controler(user.entiteId, apres, g.id);
  const changes = Object.keys(apres).filter((k) => apres[k] !== g[k]);
  if (changes.length) {
    getDb().prepare("UPDATE gardes SET user_id = ?, debut = ?, fin = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?")
      .run(apres.user_id, apres.debut, apres.fin, user.id, g.id);
    logAudit(user.id, 'garde.update', 'garde', g.id, { avant: Object.fromEntries(changes.map((k) => [k, g[k]])), apres: Object.fromEntries(changes.map((k) => [k, apres[k]])) },
      channel, user.entiteId);
  }
  return get(user, g.id);
}

function decrireSuppression(user, id) {
  gestion(user);
  const g = load(user, id);
  return { action: 'delete_garde', garde: { id: g.id, user_id: g.user_id, prenom: g.prenom, nom: g.nom, debut: g.debut, fin: g.fin }, definitif: true };
}

function remove(user, id, channel = 'api') {
  gestion(user);
  const g = load(user, id);
  getDb().prepare('DELETE FROM gardes WHERE id = ?').run(g.id);
  logAudit(user.id, 'garde.delete', 'garde', g.id, { user_id: g.user_id, debut: g.debut, fin: g.fin }, channel, user.entiteId);
  return { id: g.id, supprime: 1 };
}

/** Règle 5 : personnes de garde de l'entité à cet instant (comptes actifs, encore éligibles). */
function deGarde(entiteId, maintenant = new Date()) {
  const ici = maintenantLocal(maintenant);
  const ok = eligibles(entiteId);
  return [...new Set(getDb().prepare('SELECT user_id FROM gardes WHERE entite_id = ? AND debut <= ? AND fin > ?').all(entiteId, ici, ici).map((r) => r.user_id))]
    .filter((u) => ok.has(u));
}

/** Règle 5 : instant hors des heures de service de l'entité (aucune minute ouvrable dans la minute qui suit). */
function horsHeures(entiteId, maintenant = new Date()) {
  return require('./echeances').minutesOuvrables(entiteId, maintenant, new Date(maintenant.getTime() + 60000)) === 0;
}

module.exports = { list, get, create, update, decrireSuppression, remove, deGarde, horsHeures, maintenantLocal, DUREE_MAX_JOURS };
