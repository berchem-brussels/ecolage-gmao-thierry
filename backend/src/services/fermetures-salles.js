/**
 * Fermetures des salles (cahier des charges SAL-11 ; version 0.29.0, étape 24, point 1).
 *   1. Qui gère les salles (« salles:gerer ») ferme une salle de l'entité active, ou toutes ses salles (salle_id vide),
 *      du jour au jour (un an au plus, jamais fini avant aujourd'hui), toute la journée ou d'une heure à une heure chaque
 *      jour, pour un motif de la liste « motif_fermeture_salle » (travaux, élections, congés…). Aucun texte libre.
 *   2. Une fermeture bloque les créneaux : la recherche ne propose plus la salle (motif « fermeture »), une réservation
 *      ou une date de série y est refusée (services/reservations.js), la grille de la semaine la montre.
 *   3. Avant d'enregistrer, l'aperçu donne les réservations touchées (en attente ou confirmées, pas finies) : numéro,
 *      salle, jour, heures, demandeur. À l'enregistrement, elles sont annulées dans la même transaction, motif « Salle
 *      fermée : <motif> » dans la langue du demandeur, qui est averti (reservation.annulee) ; leur demande de logistique
 *      est annulée (services/logistique-salles.js).
 *   4. Lever une fermeture : elle ne bloque plus rien (is_active = 0, qui et quand) ; les réservations annulées le restent.
 *      Aucune suppression.
 *   5. Lecture : toute personne de l'entité lit les fermetures (la grille les montre à qui réserve) ; cloison SEC-01.
 *   6. Journal : création (salle ou toutes, période, heures, motif, réservations annulées), levée.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { assertActif } = require('../modules');
const listes = require('./listes-valeurs');

const MODULE = 'salles';
const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const gere = (user) => peut(user, 'salles:gerer');
const local = (d) => require('./gardes').maintenantLocal(d);
const plusJours = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

function lecteur(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!user.roles.length) throw new AppError(403, 'FORBIDDEN');
  assertActif(MODULE);
}
function gestion(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!gere(user)) throw new AppError(403, 'FORBIDDEN');
  assertActif(MODULE);
}

const COLUMNS = `f.id, f.entite_id, f.salle_id, f.du, f.au, f.heure_debut, f.heure_fin, f.motif_id, f.is_active, f.levee_le, f.created_at,
  v.code AS motif_code, v.libelle_fr AS motif_libelle_fr, v.libelle_nl AS motif_libelle_nl, l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl`;
const FROM = `salle_fermetures f JOIN listes_valeurs v ON v.id = f.motif_id LEFT JOIN salles s ON s.id = f.salle_id LEFT JOIN lieux l ON l.id = s.lieu_id`;

/** Règle 2 : la fermeture touche-t-elle ce créneau (date AAAA-MM-JJ, heures HH:MM) ? */
const touche = (f, { date, debut, fin }) => f.du <= date && date <= f.au && (!f.heure_debut || (debut < f.heure_fin && fin > f.heure_debut));

/** Fermetures actives qui concernent une salle (les siennes et celles de toutes les salles de l'entité) entre deux jours. */
function deLaSalle(salleId, du, au) {
  const s = getDb().prepare('SELECT entite_id FROM salles WHERE id = ?').get(salleId);
  if (!s) return [];
  return getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE f.entite_id = ? AND f.is_active = 1 AND (f.salle_id IS NULL OR f.salle_id = ?)
    AND f.du <= ? AND f.au >= ? ORDER BY f.du, f.heure_debut`).all(s.entite_id, salleId, au, du);
}

/** Règle 2 : le créneau de cette salle est-il fermé ? */
const fermee = (salleId, creneau) => deLaSalle(salleId, creneau.date, creneau.date).some((f) => touche(f, creneau));

function list(user, { salle_id: salleId, a_venir: aVenir, is_active: actif, limit = 50, offset = 0, maintenant = new Date() } = {}) {
  lecteur(user);
  const where = ['f.entite_id = ?'];
  const params = [user.entiteId];
  if (salleId) { where.push('(f.salle_id IS NULL OR f.salle_id = ?)'); params.push(salleId); }
  if (aVenir) { where.push('f.au >= ?'); params.push(local(maintenant).slice(0, 10)); }
  if (actif !== undefined) { where.push('f.is_active = ?'); params.push(actif); }
  const clause = where.join(' AND ');
  const total = getDb().prepare(`SELECT COUNT(*) AS n FROM ${FROM} WHERE ${clause}`).get(...params).n;
  const rows = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE ${clause} ORDER BY f.is_active DESC, f.du, f.id LIMIT ? OFFSET ?`).all(...params, limit, offset);
  return { rows, pagination: { total, limit, offset } };
}

function charger(user, id) {
  const f = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE f.id = ?`).get(id);
  if (!f) throw new AppError(404, 'NOT_FOUND');
  if (f.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  return f;
}

function get(user, id) {
  lecteur(user);
  return charger(user, id);
}

/** Règle 1 : contrôle d'une fermeture demandée ; rend les valeurs nettoyées. */
function controler(user, data, maintenant) {
  const salles = require('./salles');
  if (data.salle_id) {
    const s = getDb().prepare('SELECT id, entite_id FROM salles WHERE id = ?').get(data.salle_id);
    if (!s) throw new AppError(404, 'NOT_FOUND');
    if (s.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  }
  salles.dateRecue(data.du); salles.dateRecue(data.au);
  if (data.au < data.du || plusJours(data.du, 366) < data.au) throw new AppError(409, 'FERMETURE_DATES');
  if (data.au < local(maintenant).slice(0, 10)) throw new AppError(409, 'FERMETURE_PASSEE');
  const avecHeures = data.heure_debut != null || data.heure_fin != null;
  if (avecHeures) {
    if (data.heure_debut == null || data.heure_fin == null) throw new AppError(409, 'FERMETURE_HEURES');
    salles.heureRecue(data.heure_debut); salles.heureRecue(data.heure_fin);
    if (data.heure_fin <= data.heure_debut) throw new AppError(409, 'FERMETURE_HEURES');
  }
  listes.assertUsable(user.entiteId, 'motif_fermeture_salle', data.motif_id);
  return { salle_id: data.salle_id || null, du: data.du, au: data.au, heure_debut: avecHeures ? data.heure_debut : null, heure_fin: avecHeures ? data.heure_fin : null,
    motif_id: data.motif_id };
}

/** Règle 3 : réservations en attente ou confirmées, pas finies, que la fermeture touche. */
function touchees(entiteId, f, maintenant) {
  const now = local(maintenant);
  return getDb().prepare(`SELECT r.id, r.numero, r.salle_id, r.date, r.heure_debut, r.heure_fin, r.etat, r.demandeur_id, r.serie_id,
    l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl, u.first_name AS demandeur_prenom, u.last_name AS demandeur_nom
    FROM reservations r JOIN salles s ON s.id = r.salle_id JOIN lieux l ON l.id = s.lieu_id JOIN users u ON u.id = r.demandeur_id
    WHERE r.entite_id = ? AND r.etat IN ('en_attente', 'confirmee') AND (? IS NULL OR r.salle_id = ?) AND r.date BETWEEN ? AND ?
    ORDER BY r.date, r.heure_debut`).all(entiteId, f.salle_id, f.salle_id, f.du, f.au)
    .filter((r) => touche(f, { date: r.date, debut: r.heure_debut, fin: r.heure_fin }) && `${r.date} ${r.heure_fin}` > now);
}

const sortieTouchee = (r) => ({ id: r.id, numero: r.numero, salle_id: r.salle_id, date: r.date, heure_debut: r.heure_debut, heure_fin: r.heure_fin, etat: r.etat,
  lieu_code: r.lieu_code, lieu_nom_fr: r.lieu_nom_fr, lieu_nom_nl: r.lieu_nom_nl, demandeur: { id: r.demandeur_id, prenom: r.demandeur_prenom, nom: r.demandeur_nom } });

/** Règle 3 : aperçu, sans rien enregistrer. */
function apercu(user, data, maintenant = new Date()) {
  gestion(user);
  const f = controler(user, data, maintenant);
  return { fermeture: f, reservations: touchees(user.entiteId, f, maintenant).map(sortieTouchee) };
}

/** Règles 1 à 3 : enregistre la fermeture et annule les réservations touchées. */
function create(user, data, channel = 'api', maintenant = new Date()) {
  gestion(user);
  const f = controler(user, data, maintenant);
  const motif = getDb().prepare('SELECT libelle_fr, libelle_nl FROM listes_valeurs WHERE id = ?').get(f.motif_id);
  const db = getDb();
  const id = db.transaction(() => {
    const r = db.prepare(`INSERT INTO salle_fermetures (entite_id, salle_id, du, au, heure_debut, heure_fin, motif_id, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(user.entiteId, f.salle_id, f.du, f.au, f.heure_debut, f.heure_fin, f.motif_id, user.id);
    const annulees = touchees(user.entiteId, f, maintenant);
    for (const x of annulees) {
      require('./reservations').annulerParLeSysteme(db, user, x.id, { fr: `Salle fermée : ${motif.libelle_fr}`, nl: `Zaal gesloten: ${motif.libelle_nl}` }, 'fermeture', channel);
    }
    logAudit(user.id, 'salle.fermeture', 'salle_fermeture', r.lastInsertRowid, { salle_id: f.salle_id, du: f.du, au: f.au, heure_debut: f.heure_debut, heure_fin: f.heure_fin,
      motif_id: f.motif_id, annulees: annulees.length }, channel, user.entiteId);
    return r.lastInsertRowid;
  })();
  return charger(user, id);
}

/** Règle 4 : lever une fermeture. */
function lever(user, id, channel = 'api') {
  gestion(user);
  const f = charger(user, id);
  if (!f.is_active) throw new AppError(409, 'FERMETURE_LEVEE');
  getDb().prepare("UPDATE salle_fermetures SET is_active = 0, levee_par = ?, levee_le = datetime('now') WHERE id = ?").run(user.id, id);
  logAudit(user.id, 'salle.fermeture_levee', 'salle_fermeture', id, { salle_id: f.salle_id, du: f.du, au: f.au }, channel, user.entiteId);
  return charger(user, id);
}

function resumeLevee(user, id) {
  gestion(user);
  const f = charger(user, id);
  if (!f.is_active) throw new AppError(409, 'FERMETURE_LEVEE');
  return { action: 'lever_fermeture_salle', fermeture: { id: f.id, salle: f.salle_id ? `${f.lieu_code} · ${f.lieu_nom_fr}` : 'toutes', du: f.du, au: f.au } };
}

module.exports = { list, get, apercu, create, lever, resumeLevee, deLaSalle, fermee, touche, touchees };
