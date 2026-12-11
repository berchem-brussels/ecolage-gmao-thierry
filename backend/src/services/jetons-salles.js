/**
 * Jetons des flux iCalendar et des écrans d'affichage des salles (cahier des charges SAL-08, SAL-10, SEC-04 ; version
 * 0.29.0, étape 24, point 2).
 *   1. Qui gère les salles crée un jeton pour une salle de l'entité active : « flux » (abonnement d'agenda en lecture)
 *      ou « ecran » (tablette devant la salle). Le jeton (32 caractères aléatoires, 192 bits) n'est montré qu'une fois,
 *      dans l'adresse rendue ; la base n'en garde que l'empreinte SHA-256 et les 4 premiers caractères (pour le
 *      reconnaître). Dix jetons actifs au plus par salle et par type.
 *   2. Révoquer : le jeton ne sert plus, tout de suite (qui et quand) ; rien n'est supprimé.
 *   3. Lecture publique, sans session (routes/public.js) : un jeton inconnu, révoqué, d'un autre type, d'une salle
 *      désactivée ou du module « salles » éteint rend 404, sans dire pourquoi. Le jeton ne donne accès qu'à sa salle et
 *      qu'en lecture. Ce qui est rendu : heures occupées (« Réservé »), fermetures, ouverture du jour ; jamais l'objet,
 *      le demandeur, le bénéficiaire, les participants ni le numéro d'une réservation.
 *   4. Le dernier usage est noté (au plus une fois par heure). Journal : création (salle, type, début du jeton),
 *      révocation ; jamais le jeton.
 */
const crypto = require('crypto');
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { assertActif, estActif } = require('../modules');

const TYPES = ['flux', 'ecran'];
const MAX_ACTIFS = 10;
const JETON = /^[A-Za-z0-9_-]{32}$/;
const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const empreinte = (jeton) => crypto.createHash('sha256').update(jeton).digest('hex');
const local = (d) => require('./gardes').maintenantLocal(d);

function gestion(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!peut(user, 'salles:gerer')) throw new AppError(403, 'FORBIDDEN');
  assertActif('salles');
}
function salleDeLEntite(user, salleId) {
  const s = getDb().prepare('SELECT id, entite_id, is_active FROM salles WHERE id = ?').get(salleId);
  if (!s) throw new AppError(404, 'NOT_FOUND');
  if (s.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  return s;
}

const COLUMNS = 'id, entite_id, salle_id, type, debut, created_at, dernier_usage_le, revoque_le';
const sortie = (j) => ({ ...j, actif: j.revoque_le ? 0 : 1 });

/** Règle 1 : jetons d'une salle (sans le jeton). */
function list(user, salleId) {
  gestion(user);
  salleDeLEntite(user, salleId);
  return getDb().prepare(`SELECT ${COLUMNS} FROM salle_jetons WHERE salle_id = ? ORDER BY revoque_le IS NOT NULL, created_at DESC, id DESC`).all(salleId).map(sortie);
}

/** Adresse publique d'un jeton, relative à l'application. */
const adresse = (type, jeton) => (type === 'flux' ? `/api/affichage/${jeton}/salle.ics` : `/affichage/${jeton}`);

/** Règle 1 : crée un jeton ; rend la fiche, le jeton et son adresse (une seule fois). */
function create(user, salleId, type, channel = 'api') {
  gestion(user);
  const s = salleDeLEntite(user, salleId);
  if (!s.is_active) throw new AppError(409, 'SALLE_INACTIVE');
  if (!TYPES.includes(type)) throw new AppError(400, 'VALIDATION');
  const actifs = getDb().prepare('SELECT COUNT(*) AS n FROM salle_jetons WHERE salle_id = ? AND type = ? AND revoque_le IS NULL').get(salleId, type).n;
  if (actifs >= MAX_ACTIFS) throw new AppError(409, 'JETONS_TROP', { max: MAX_ACTIFS });
  const jeton = crypto.randomBytes(24).toString('base64url');
  const r = getDb().prepare('INSERT INTO salle_jetons (entite_id, salle_id, type, empreinte, debut, created_by) VALUES (?, ?, ?, ?, ?, ?)')
    .run(user.entiteId, salleId, type, empreinte(jeton), jeton.slice(0, 4), user.id);
  logAudit(user.id, 'salle.jeton', 'salle_jeton', r.lastInsertRowid, { salle_id: salleId, type, debut: jeton.slice(0, 4) }, channel, user.entiteId);
  const j = getDb().prepare(`SELECT ${COLUMNS} FROM salle_jetons WHERE id = ?`).get(r.lastInsertRowid);
  return { ...sortie(j), jeton, adresse: adresse(type, jeton) };
}

function charger(user, id) {
  const j = getDb().prepare(`SELECT ${COLUMNS} FROM salle_jetons WHERE id = ?`).get(id);
  if (!j) throw new AppError(404, 'NOT_FOUND');
  if (j.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  return j;
}

/** Règle 2 : révoquer. */
function revoquer(user, id, channel = 'api') {
  gestion(user);
  const j = charger(user, id);
  if (j.revoque_le) throw new AppError(409, 'JETON_REVOQUE');
  getDb().prepare("UPDATE salle_jetons SET revoque_le = datetime('now'), revoque_par = ? WHERE id = ?").run(user.id, id);
  logAudit(user.id, 'salle.jeton_revoque', 'salle_jeton', id, { salle_id: j.salle_id, type: j.type, debut: j.debut }, channel, user.entiteId);
  return sortie(charger(user, id));
}

function resumeRevocation(user, id) {
  gestion(user);
  const j = charger(user, id);
  if (j.revoque_le) throw new AppError(409, 'JETON_REVOQUE');
  return { action: 'revoquer_jeton_salle', jeton: { id: j.id, salle_id: j.salle_id, type: j.type, debut: `${j.debut}…` } };
}

/** Règle 3 : salle d'un jeton valable de ce type, ou null. */
function resoudre(jeton, type) {
  if (typeof jeton !== 'string' || !JETON.test(jeton) || !estActif('salles')) return null;
  const db = getDb();
  const j = db.prepare(`SELECT j.id, j.salle_id, j.dernier_usage_le, s.is_active, s.entite_id, s.lieu_id FROM salle_jetons j JOIN salles s ON s.id = j.salle_id
    WHERE j.empreinte = ? AND j.type = ? AND j.revoque_le IS NULL`).get(empreinte(jeton), type);
  if (!j || !j.is_active) return null;
  // Règle 4 : dernier usage, au plus une fois par heure.
  if (!j.dernier_usage_le || j.dernier_usage_le < new Date(Date.now() - 3600000).toISOString().replace('T', ' ').slice(0, 19)) {
    db.prepare("UPDATE salle_jetons SET dernier_usage_le = datetime('now') WHERE id = ?").run(j.id);
  }
  return j;
}

const plusJours = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
function nomSalle(lieuId) {
  return getDb().prepare('SELECT code, nom_fr, nom_nl FROM lieux WHERE id = ?').get(lieuId);
}

/** Règle 3 : flux iCalendar d'une salle : 30 jours en arrière, 365 en avant ; heures occupées et fermetures. */
function flux(jeton, lang = 'fr') {
  const j = resoudre(jeton, 'flux');
  if (!j) return null;
  const l = lang === 'nl' ? 'nl' : 'fr';
  const aujourdhui = local(new Date()).slice(0, 10);
  const du = plusJours(aujourdhui, -30);
  const au = plusJours(aujourdhui, 365);
  const lieu = nomSalle(j.lieu_id);
  const nom = `${l === 'nl' ? lieu.nom_nl : lieu.nom_fr} (${lieu.code})`;
  const resas = getDb().prepare(`SELECT id, numero, date, heure_debut, heure_fin, etat FROM reservations WHERE salle_id = ? AND etat IN ('en_attente', 'confirmee')
    AND date BETWEEN ? AND ? ORDER BY date, heure_debut`).all(j.salle_id, du, au);
  const fermetures = require('./fermetures-salles').deLaSalle(j.salle_id, du, au);
  const evenements = resas.map((r) => ({ uid: `${crypto.createHash('sha256').update(`${r.numero}`).digest('hex').slice(0, 24)}@gmao`, date: r.date,
    debut: r.heure_debut, fin: r.heure_fin, resume: l === 'nl' ? 'Gereserveerd' : 'Réservé', lieu: nom, statut: r.etat === 'en_attente' ? 'TENTATIVE' : 'CONFIRMED' }));
  for (const f of fermetures) {
    for (let d = f.du < du ? du : f.du; d <= f.au && d <= au; d = plusJours(d, 1)) {
      evenements.push({ uid: `fermeture-${f.id}-${d}@gmao`, date: d, debut: f.heure_debut || '00:00', fin: f.heure_fin || '24:00',
        resume: `${l === 'nl' ? 'Gesloten' : 'Fermée'} (${l === 'nl' ? f.motif_libelle_nl : f.motif_libelle_fr})`, lieu: nom });
    }
  }
  return { nom: `${lieu.code}.ics`, texte: require('./icalendar').calendrier(evenements, { nom }) };
}

/** Règle 3 : occupation du jour pour l'écran d'affichage (FR et NL ensemble : l'écran est lu par tous). */
function ecran(jeton) {
  const j = resoudre(jeton, 'ecran');
  if (!j) return null;
  const maintenant = local(new Date());
  const date = maintenant.slice(0, 10);
  const heure = maintenant.slice(11, 16);
  const lieu = nomSalle(j.lieu_id);
  const salles = require('./salles');
  const h = getDb().prepare('SELECT debut, fin FROM salle_horaires WHERE salle_id = ? AND jour = ?').get(j.salle_id, salles.jourIso(date));
  const occupations = getDb().prepare(`SELECT heure_debut AS debut, heure_fin AS fin, etat FROM reservations WHERE salle_id = ? AND date = ? AND etat IN ('en_attente', 'confirmee')
    ORDER BY heure_debut`).all(j.salle_id, date);
  const fermetures = require('./fermetures-salles').deLaSalle(j.salle_id, date, date)
    .map((f) => ({ debut: f.heure_debut, fin: f.heure_fin, motif_fr: f.motif_libelle_fr, motif_nl: f.motif_libelle_nl }));
  const en = (x) => (x.debut ? x.debut <= heure && heure < x.fin : true);
  const courante = occupations.find(en) || null;
  const fermee = fermetures.find(en) || null;
  return { salle: { code: lieu.code, nom_fr: lieu.nom_fr, nom_nl: lieu.nom_nl }, date, heure, ouverture: h || null,
    occupee: courante || fermee ? 1 : 0, jusqua: courante ? courante.fin : fermee ? fermee.fin : null, fermee: fermee ? 1 : 0,
    occupations, fermetures, prochaine: occupations.find((o) => o.debut > heure) || null };
}

module.exports = { list, create, revoquer, resumeRevocation, resoudre, flux, ecran, adresse, empreinte, TYPES };
