/**
 * Clés et badges des salles (cahier des charges SAL-09 ; version 0.29.0, étape 24, point 3).
 *   1. Qui gère les salles (salles:gerer) inscrit une clé ou un badge sur une salle de l'entité active : son type et son
 *      numéro (30 caractères au plus, unique par entité et par type), rien d'autre (SAL-09 : aucune donnée sur le badge
 *      au-delà de son numéro). Le numéro se corrige ; une clé se désactive avec un motif, jamais pendant une remise.
 *   2. Remise : une clé active est remise pour une réservation de sa salle (en attente ou confirmée), à une personne
 *      active de l'entité (par défaut le demandeur), avec la date et l'heure de retour prévues, après la remise. Une clé
 *      n'a qu'une remise ouverte à la fois (contrôlé par la base). Heures à Bruxelles, « AAAA-MM-JJ HH:MM ».
 *   3. Retour : noté à l'heure du retour, par qui le reçoit. Rien n'est supprimé : l'historique de la clé reste.
 *   4. Retard : à chaque passage des alertes (15 minutes), une remise ouverte dont le retour prévu est passé est notée
 *      « retard signalé », une seule fois, et l'avis « cle.retard » part à qui gère les salles de l'entité et à la
 *      personne qui a la clé (cloche et courriel, selon leurs préférences). Rien si le module « salles » est éteint.
 *   5. La fiche d'une réservation montre ses clés remises (au demandeur comme à qui gère) ; la liste des remises
 *      s'exporte en Excel ou CSV (services/exports.js) et s'imprime.
 *   6. Journal : clé inscrite, corrigée, désactivée (salle, type, numéro) ; remise et retour (clé, réservation, retard) ;
 *      jamais le nom de la personne.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { rolesIn } = require('../auth');
const { assertActif, estActif } = require('../modules');

const TYPES = ['cle', 'badge'];
const HEURE = /^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/;
const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const local = (d) => require('./gardes').maintenantLocal(d);

function gestion(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!peut(user, 'salles:gerer')) throw new AppError(403, 'FORBIDDEN');
  assertActif('salles');
}

const FROM = 'salle_cles k JOIN salles s ON s.id = k.salle_id JOIN lieux l ON l.id = s.lieu_id';
const COLUMNS = `k.id, k.entite_id, k.salle_id, k.type, k.numero, k.is_active, k.motif_desactivation, k.created_at, k.updated_at,
  l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl`;
const REMISE = {};
REMISE.FROM = `cle_remises m JOIN salle_cles k ON k.id = m.cle_id JOIN salles s ON s.id = k.salle_id JOIN lieux l ON l.id = s.lieu_id
  JOIN reservations r ON r.id = m.reservation_id JOIN users u ON u.id = m.user_id`;
REMISE.COLUMNS = `m.id, m.entite_id, m.cle_id, m.reservation_id, m.user_id, m.remise_le, m.retour_prevu_le, m.retour_le, m.retard_signale_le,
  k.type, k.numero, k.salle_id, l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl,
  r.numero AS reservation_numero, r.date AS reservation_date, r.heure_debut AS reservation_debut, r.heure_fin AS reservation_fin,
  u.first_name AS personne_prenom, u.last_name AS personne_nom`;

/** Remise en sortie : état « en_cours », « en_retard » ou « rendue », à l'heure donnée. */
function remiseSortie(m, maintenant = local(new Date())) {
  const etat = m.retour_le ? 'rendue' : m.retour_prevu_le < maintenant ? 'en_retard' : 'en_cours';
  return { ...m, etat, en_retard: etat === 'en_retard' ? 1 : 0 };
}

/** Remise ouverte de chaque clé (une au plus). */
function ouvertes(ids) {
  const { COLUMNS, FROM } = REMISE; // fragments SQL des remises (fixes, sans valeur)
  if (!ids.length) return new Map();
  const inQ = ids.map(() => '?').join(', ');
  const rows = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE m.retour_le IS NULL AND m.cle_id IN (${inQ})`).all(...ids);
  const maintenant = local(new Date());
  return new Map(rows.map((m) => [m.cle_id, remiseSortie(m, maintenant)]));
}

/** Règle 1 : clés et badges de l'entité, avec leur remise ouverte. */
function list(user, { salle_id: salleId, type, is_active: actif, q, limit = 50, offset = 0 } = {}) {
  gestion(user);
  const where = ['k.entite_id = ?'];
  const params = [user.entiteId];
  if (salleId) { where.push('k.salle_id = ?'); params.push(salleId); }
  if (type) { where.push('k.type = ?'); params.push(type); }
  if (actif !== undefined) { where.push('k.is_active = ?'); params.push(actif); }
  if (q) { where.push('(k.numero LIKE ? OR l.code LIKE ? OR l.nom_fr LIKE ? OR l.nom_nl LIKE ?)'); const m = `%${q}%`; params.push(m, m, m, m); }
  const clause = where.join(' AND ');
  const total = getDb().prepare(`SELECT COUNT(*) AS n FROM ${FROM} WHERE ${clause}`).get(...params).n;
  const rows = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE ${clause} ORDER BY k.is_active DESC, l.code, k.type, k.numero LIMIT ? OFFSET ?`).all(...params, limit, offset);
  const remises = ouvertes(rows.map((k) => k.id));
  return { rows: rows.map((k) => ({ ...k, remise: remises.get(k.id) || null })), pagination: { total, limit, offset } };
}

function charger(user, id) {
  const k = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE k.id = ?`).get(id);
  if (!k) throw new AppError(404, 'NOT_FOUND');
  if (k.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  return k;
}

/** Règles 1 et 3 : fiche d'une clé, sa remise ouverte et ses vingt dernières remises. */
function get(user, id) {
  const { COLUMNS, FROM } = REMISE; // fragments SQL des remises (fixes, sans valeur)
  gestion(user);
  const k = charger(user, id);
  const maintenant = local(new Date());
  const historique = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE m.cle_id = ? ORDER BY m.remise_le DESC, m.id DESC LIMIT 20`)
    .all(id).map((m) => remiseSortie(m, maintenant));
  return { ...k, remise: historique.find((m) => !m.retour_le) || null, historique };
}

function controlerNumero(user, type, numero, exceptId = null) {
  const n = String(numero || '').trim();
  if (!n || n.length > 30) throw new AppError(400, 'VALIDATION');
  const deja = getDb().prepare('SELECT id FROM salle_cles WHERE entite_id = ? AND type = ? AND numero = ? AND id <> ?').get(user.entiteId, type, n, exceptId || 0);
  if (deja) throw new AppError(409, 'CLE_NUMERO_PRIS');
  return n;
}

/** Règle 1 : inscrire une clé ou un badge. */
function create(user, { salle_id: salleId, type, numero }, channel = 'api') {
  gestion(user);
  if (!TYPES.includes(type)) throw new AppError(400, 'VALIDATION');
  const s = getDb().prepare('SELECT id, entite_id, is_active FROM salles WHERE id = ?').get(salleId);
  if (!s) throw new AppError(404, 'NOT_FOUND');
  if (s.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  if (!s.is_active) throw new AppError(409, 'SALLE_INACTIVE');
  const n = controlerNumero(user, type, numero);
  const r = getDb().prepare('INSERT INTO salle_cles (entite_id, salle_id, type, numero, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?)')
    .run(user.entiteId, salleId, type, n, user.id, user.id);
  logAudit(user.id, 'cle.create', 'salle_cle', r.lastInsertRowid, { salle_id: salleId, type, numero: n }, channel, user.entiteId);
  return get(user, r.lastInsertRowid);
}

/** Règle 1 : corriger le numéro. */
function update(user, id, { numero }, channel = 'api') {
  gestion(user);
  const k = charger(user, id);
  const n = controlerNumero(user, k.type, numero, id);
  if (n !== k.numero) {
    getDb().prepare("UPDATE salle_cles SET numero = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(n, user.id, id);
    logAudit(user.id, 'cle.update', 'salle_cle', id, { salle_id: k.salle_id, type: k.type, avant: k.numero, numero: n }, channel, user.entiteId);
  }
  return get(user, id);
}

function controlerDesactivation(user, id) {
  const k = charger(user, id);
  if (!k.is_active) throw new AppError(409, 'CLE_INACTIVE');
  if (getDb().prepare('SELECT 1 FROM cle_remises WHERE cle_id = ? AND retour_le IS NULL').get(id)) throw new AppError(409, 'CLE_REMISE');
  return k;
}

/** Règle 1 : désactiver avec un motif, jamais pendant une remise. */
function deactivate(user, id, motif, channel = 'api') {
  gestion(user);
  const k = controlerDesactivation(user, id);
  getDb().prepare("UPDATE salle_cles SET is_active = 0, motif_desactivation = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(motif, user.id, id);
  logAudit(user.id, 'cle.deactivate', 'salle_cle', id, { salle_id: k.salle_id, type: k.type, numero: k.numero, motif_donne: 1 }, channel, user.entiteId);
  return get(user, id);
}

function resumeDesactivation(user, id) {
  gestion(user);
  const k = controlerDesactivation(user, id);
  return { action: 'deactivate_cle_salle', cle: { id: k.id, type: k.type, numero: k.numero, salle: `${k.lieu_code} · ${k.lieu_nom_fr}` } };
}

/** Règle 2 : remise d'une clé pour une réservation. */
function remettre(user, { cle_id: cleId, reservation_id: reservationId, user_id: personneId, retour_prevu_le: retourPrevu }, channel = 'api', maintenant = new Date()) {
  gestion(user);
  const db = getDb();
  const k = charger(user, cleId);
  if (!k.is_active) throw new AppError(409, 'CLE_INACTIVE');
  const r = db.prepare('SELECT id, entite_id, salle_id, demandeur_id, etat FROM reservations WHERE id = ?').get(reservationId);
  if (!r) throw new AppError(404, 'NOT_FOUND');
  if (r.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  if (r.salle_id !== k.salle_id) throw new AppError(400, 'CLE_AUTRE_SALLE');
  if (!['en_attente', 'confirmee'].includes(r.etat)) throw new AppError(409, 'RESERVATION_ETAT');
  const qui = personneId || r.demandeur_id;
  const u = db.prepare('SELECT id, is_active FROM users WHERE id = ?').get(qui);
  if (!u || !u.is_active || !rolesIn(qui, user.entiteId).length) throw new AppError(400, 'CLE_PERSONNE');
  const remiseLe = local(maintenant);
  if (!HEURE.test(String(retourPrevu || '')) || retourPrevu <= remiseLe) throw new AppError(400, 'CLE_RETOUR_PREVU');
  if (db.prepare('SELECT 1 FROM cle_remises WHERE cle_id = ? AND retour_le IS NULL').get(cleId)) throw new AppError(409, 'CLE_DEJA_REMISE');
  const ins = db.prepare(`INSERT INTO cle_remises (entite_id, cle_id, reservation_id, user_id, remise_le, retour_prevu_le, remise_par)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(user.entiteId, cleId, reservationId, qui, remiseLe, retourPrevu, user.id);
  logAudit(user.id, 'cle.remise', 'cle_remise', ins.lastInsertRowid, { cle_id: cleId, reservation_id: reservationId, retour_prevu_le: retourPrevu }, channel, user.entiteId);
  return remiseDe(user, ins.lastInsertRowid);
}

function chargerRemise(user, id) {
  const { COLUMNS, FROM } = REMISE; // fragments SQL des remises (fixes, sans valeur)
  const m = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE m.id = ?`).get(id);
  if (!m) throw new AppError(404, 'NOT_FOUND');
  if (m.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  return m;
}
const remiseDe = (user, id) => remiseSortie(chargerRemise(user, id));
/** Règle 5 : une remise. */
function getRemise(user, id) {
  gestion(user);
  return remiseDe(user, id);
}

/** Règle 3 : retour de la clé. */
function rendre(user, id, channel = 'api', maintenant = new Date()) {
  gestion(user);
  const m = chargerRemise(user, id);
  if (m.retour_le) throw new AppError(409, 'CLE_DEJA_RENDUE');
  const retour = local(maintenant);
  getDb().prepare('UPDATE cle_remises SET retour_le = ?, retour_par = ? WHERE id = ?').run(retour < m.remise_le ? m.remise_le : retour, user.id, id);
  logAudit(user.id, 'cle.retour', 'cle_remise', id, { cle_id: m.cle_id, reservation_id: m.reservation_id, en_retard: m.retour_prevu_le < retour ? 1 : 0 }, channel, user.entiteId);
  return remiseDe(user, id);
}

/** Règle 5 : remises de l'entité (en cours, en retard ou toutes), les plus récentes d'abord. */
function remises(user, { etat = 'en_cours', salle_id: salleId, reservation_id: reservationId, limit = 50, offset = 0 } = {}, maintenant = new Date()) {
  const { COLUMNS, FROM } = REMISE; // fragments SQL des remises (fixes, sans valeur)
  gestion(user);
  const now = local(maintenant);
  const where = ['m.entite_id = ?'];
  const params = [user.entiteId];
  if (etat === 'en_cours') where.push('m.retour_le IS NULL');
  if (etat === 'en_retard') { where.push('m.retour_le IS NULL AND m.retour_prevu_le < ?'); params.push(now); }
  if (etat === 'rendues') where.push('m.retour_le IS NOT NULL');
  if (salleId) { where.push('k.salle_id = ?'); params.push(salleId); }
  if (reservationId) { where.push('m.reservation_id = ?'); params.push(reservationId); }
  const clause = where.join(' AND ');
  const total = getDb().prepare(`SELECT COUNT(*) AS n FROM ${FROM} WHERE ${clause}`).get(...params).n;
  const rows = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE ${clause} ORDER BY m.retour_le IS NOT NULL, m.retour_prevu_le, m.id DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset).map((m) => remiseSortie(m, now));
  return { rows, pagination: { total, limit, offset } };
}

/** Règle 5 : clés remises pour une réservation (fiche de la réservation ; lue par qui voit la réservation). */
function deLaReservation(reservationId) {
  const now = local(new Date());
  return getDb().prepare(`SELECT m.id, m.cle_id, k.type, k.numero, m.remise_le, m.retour_prevu_le, m.retour_le, u.first_name AS prenom, u.last_name AS nom
    FROM cle_remises m JOIN salle_cles k ON k.id = m.cle_id JOIN users u ON u.id = m.user_id WHERE m.reservation_id = ? ORDER BY m.remise_le, m.id`)
    .all(reservationId).map((m) => remiseSortie(m, now));
}

/** Règle 4 : retards à signaler ; rend le nombre de remises signalées. */
function verifierRetards(maintenant = new Date()) {
  const { COLUMNS, FROM } = REMISE; // fragments SQL des remises (fixes, sans valeur)
  if (!estActif('salles')) return 0;
  const db = getDb();
  const now = local(maintenant);
  const enRetard = db.prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE m.retour_le IS NULL AND m.retard_signale_le IS NULL AND m.retour_prevu_le < ?`).all(now);
  for (const m of enRetard) {
    db.transaction(() => {
      db.prepare("UPDATE cle_remises SET retard_signale_le = datetime('now') WHERE id = ? AND retard_signale_le IS NULL").run(m.id);
      avertir(db, m);
    })();
  }
  return enRetard.length;
}

/** Avis « cle.retard » : cloche et courriel à qui gère les salles de l'entité et à la personne qui a la clé. */
function avertir(db, m) {
  const notifications = require('./notifications');
  const courriel = require('./courriel');
  const modeles = require('./modeles-courriel');
  const preferences = require('./preferences-notification');
  const gestionnaires = require('./reservations').gestionnaires(db, m.entite_id);
  const liens = new Map(gestionnaires.map((id) => [id, `/cles?remise=${m.id}`]));
  if (!liens.has(m.user_id)) liens.set(m.user_id, `/reservations?reservation=${m.reservation_id}`);
  notifications.notifier(db, { evenement: 'cle.retard', entiteId: m.entite_id, objet: 'reservation', objetId: m.reservation_id, numero: m.reservation_numero,
    destinataires: [...liens].map(([userId, lien]) => ({ userId, lien })) });
  const smtp = courriel.mode() === 'smtp';
  const entite = db.prepare('SELECT nom_fr, nom_nl FROM entites WHERE id = ?').get(m.entite_id);
  for (const [userId, lien] of liens) {
    const u = db.prepare('SELECT id, email, preferred_lang, is_active FROM users WHERE id = ?').get(userId);
    if (!u || !u.is_active || !u.email || (smtp && /\.invalid$/i.test(u.email)) || !rolesIn(u.id, m.entite_id).length) continue;
    const voie = preferences.courriel(db, u.id, 'cle.retard', 'defaut');
    if (voie === 'aucun') continue;
    if (voie === 'resume') {
      preferences.ajouterAuResume(db, { userId: u.id, entiteId: m.entite_id, evenement: 'cle.retard', variante: 'defaut', objet: 'reservation', objetId: m.reservation_id, numero: m.reservation_numero, lien });
      continue;
    }
    const lang = u.preferred_lang === 'nl' ? 'nl' : 'fr';
    const c = modeles.composer('cle.retard', lang, { numero: m.numero, lieu: `${m.lieu_code} · ${lang === 'nl' ? m.lieu_nom_nl : m.lieu_nom_fr}`,
      entite: entite ? entite[`nom_${lang}`] : '', lien });
    courriel.mettreEnFile(db, { destinataire: u.email, userId: u.id, entiteId: m.entite_id, langue: lang, evenement: 'cle.retard', objet: 'reservation',
      objetId: m.reservation_id, numero: m.reservation_numero, sujet: c.sujet, corps: c.corps, auteurId: null });
  }
}

module.exports = { list, get, create, update, deactivate, resumeDesactivation, remettre, rendre, remises, getRemise, deLaReservation, verifierRetards, TYPES };
