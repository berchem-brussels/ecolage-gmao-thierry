/**
 * Photos avant et après d'une tâche (cahier des charges OUV-04 ; version 0.22.0, étape 18, point 5 bis ; DV-211).
 *   1. Dépôt : l'ouvrier ou le chef d'équipe à qui la tâche revient (règle 15 de services/taches.js), ou le service
 *      technique (« demandes:traiter »). Tâche non annulée ; demande ouverte ou « Travaux terminés » (la photo « après »
 *      suit souvent la fin de la dernière tâche). L'intervenant dépose sur une tâche à faire ou en cours, ou terminée le
 *      jour même (heure de Bruxelles) ; le service sans limite de jour.
 *   2. Moment obligatoire : « avant » ou « apres ». Photos seulement (JPEG, PNG), contrôlées par fichiers.js (type sur
 *      les premiers octets, métadonnées retirées), taille plafonnée par « pieces.taille_max_mo ». Nombre par tâche :
 *      réglage « pieces.photos_tache_max » (0 à 10, 5 livré ; 0 ferme le dépôt, les photos déjà jointes restent).
 *      Le nombre et le droit sont contrôlés avant la lecture du fichier.
 *   3. Lecture (liste et fichier) : le service technique de l'entité (« demandes:entite »), l'intervenant de la tâche,
 *      et le demandeur ou le bénéficiaire de la demande si la qualification a laissé « photos_visibles » (photos du
 *      service visibles par le demandeur), photos « après » seulement (SUI-08, 0.23.0) ; une photo « avant » lui rend
 *      403. Le demandeur ne voit pas qui a pris la photo. Autre entité : 403.
 *   4. Suppression réelle (RGPD-02) : fichier effacé, ligne supprimée. L'auteur tant qu'il pourrait encore déposer
 *      (règle 1) ; le gestionnaire et le responsable (« pieces:supprimer ») à tout moment.
 *   5. Journal : tache.photo et tache.photo_supprimee, avec le numéro, le rang, le moment et la taille ; jamais le
 *      fichier ni son contenu ; « pour » quand le chef agit pour son équipe (DV-209).
 * Le MCP liste et supprime ; il ne transporte aucun fichier (écart E-17).
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { assertActif } = require('../modules');
const { rolesWith } = require('../roles');
const { PIECES_DIR, PIECE_MAX_OCTETS } = require('../config');
const { controler, IMAGES } = require('../fichiers');
const parametres = require('./parametres-entite');
const taches = require('./taches');

const MOMENTS = ['avant', 'apres'];
const NOM_FICHIER = /^[a-f0-9]{32}\.(jpg|png)$/;
const EXTENSION = { 'image/jpeg': 'jpg', 'image/png': 'png' };
const COLUMNS = 'p.id, p.entite_id, p.tache_id, p.demande_id, p.moment, p.auteur_id, p.type, p.octets, p.largeur, p.hauteur, p.created_at';
const CANAUX = { api: 'ecran', mcp: 'mcp' };
const OUVERTES = [...taches.DEMANDE_MODIFIABLE, 'terminee'];

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const jourBruxelles = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(date);
const instant = (sql) => new Date(`${sql.replace(' ', 'T')}Z`);
/** Intervenant de la tâche (règle 15) ; une personne sans rôle d'intervention ne l'est jamais (portee lève 403). */
function estIntervenant(user, tacheId) {
  try { return taches.intervenant(user, tacheId); } catch (e) { return false; }
}

function chemin(nom) {
  if (!NOM_FICHIER.test(nom)) throw new AppError(500, 'INTERNAL');
  const p = path.resolve(PIECES_DIR, nom);
  if (path.dirname(p) !== path.resolve(PIECES_DIR)) throw new AppError(500, 'INTERNAL');
  return p;
}

function effacerFichier(nom) {
  try { fs.unlinkSync(chemin(nom)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
}

/** Plafonds en vigueur : { nombre, octets, types }. */
function plafonds(entiteId) {
  const nombre = Number(parametres.valeur(entiteId, 'pieces.photos_tache_max'));
  const octets = Math.min(Number(parametres.valeur(entiteId, 'pieces.taille_max_mo')) * 1024 * 1024, PIECE_MAX_OCTETS);
  return { nombre, octets, types: [...IMAGES] };
}

/**
 * Règle 1 : la personne peut-elle déposer sur cette tâche (et donc retirer ses propres photos) ? Lève 404/403/409,
 * comme les autres écritures des intervenants (règle 15) ; rend la tâche, la demande et le « pour » du journal.
 */
function controlerDepot(user, tacheId) {
  const c = taches.controlerIntervenant(user, tacheId);
  const { t, parIntervenant } = c;
  const d = getDb().prepare('SELECT id, entite_id, numero, etat FROM demandes WHERE id = ?').get(t.demande_id);
  if (t.etat === 'annulee') throw new AppError(409, 'TACHE_ANNULEE');
  if (!OUVERTES.includes(d.etat)) throw new AppError(409, 'DEMANDE_FERMEE');
  if (parIntervenant && t.etat === 'terminee' && (!t.fin_reelle || jourBruxelles(instant(t.fin_reelle)) !== jourBruxelles())) {
    throw new AppError(403, 'PHOTOS_JOUR_MEME');
  }
  return { ...c, d };
}

/** Contrôle avant la lecture du fichier (route multipart) : module, droit, moment, plafond. Rend les plafonds. */
function peutAjouter(user, tacheId, moment) {
  if (!MOMENTS.includes(moment)) throw new AppError(400, 'VALIDATION');
  assertActif('demandes');
  const c = controlerDepot(user, tacheId);
  const p = plafonds(c.t.entite_id);
  if (p.nombre === 0) throw new AppError(409, 'PHOTOS_FERMEES');
  const n = getDb().prepare('SELECT COUNT(*) AS n FROM tache_photos WHERE tache_id = ?').get(c.t.id).n;
  if (n >= p.nombre) throw new AppError(409, 'PHOTOS_PLAFOND', [`${p.nombre}`]);
  return { ...p, ...c };
}

/** Ajoute une photo : contenu contrôlé, fichier écrit sous un nom généré, journal sans contenu. */
function ajouter(user, tacheId, moment, buf, annonce, channel = 'api') {
  const c = peutAjouter(user, tacheId, moment);
  if (!Buffer.isBuffer(buf) || !buf.length) throw new AppError(400, 'FILE_MISSING');
  if (buf.length > c.octets) throw new AppError(413, 'PAYLOAD_TOO_LARGE');
  const r = controler(buf, annonce, c.types);
  if (r.error) throw new AppError(400, r.error);
  fs.mkdirSync(PIECES_DIR, { recursive: true });
  const fichier = `${crypto.randomBytes(16).toString('hex')}.${EXTENSION[r.type]}`;
  const cible = chemin(fichier);
  fs.writeFileSync(`${cible}.tmp`, r.data);
  fs.renameSync(`${cible}.tmp`, cible);
  let id;
  try {
    id = getDb().prepare(`INSERT INTO tache_photos (entite_id, tache_id, demande_id, moment, auteur_id, fichier, type, octets, largeur, hauteur, canal)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(c.t.entite_id, c.t.id, c.t.demande_id, moment, user.id, fichier, r.type, r.data.length, r.width || null, r.height || null, CANAUX[channel] || 'api').lastInsertRowid;
  } catch (e) {
    effacerFichier(fichier);
    throw e;
  }
  logAudit(user.id, 'tache.photo', 'tache', c.t.id, { numero: c.d.numero, rang: c.t.rang, moment, octets: r.data.length, ...c.pour },
    channel, c.t.entite_id);
  return deTache(user, c.t.id);
}

/**
 * Règle 3 : la personne lit-elle les photos de cette tâche ? Rend { service, intervenant } ou lève 404/403.
 * Le demandeur et le bénéficiaire passent par deDemande (règle 3, photos_visibles).
 */
function lecteur(user, t) {
  if (peut(user, 'demandes:entite')) return { service: true };
  if (estIntervenant(user, t.id)) return { service: false };
  return null;
}

function demandeLisible(user, demandeId) {
  const d = getDb().prepare('SELECT id, entite_id, numero, etat, demandeur_id, beneficiaire_id, photos_visibles FROM demandes WHERE id = ?').get(demandeId);
  if (!d) throw new AppError(404, 'NOT_FOUND');
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (d.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  return d;
}

function ligne(p, { avecAuteur, peutSupprimer }) {
  const out = { id: p.id, tache_id: p.tache_id, demande_id: p.demande_id, moment: p.moment, type: p.type, octets: p.octets,
    largeur: p.largeur, hauteur: p.hauteur, created_at: p.created_at };
  if (avecAuteur) Object.assign(out, { auteur_id: p.auteur_id, auteur_prenom: p.auteur_prenom, auteur_nom: p.auteur_nom });
  out.peut_supprimer = peutSupprimer(p) ? 1 : 0;
  return out;
}

const FROM = 'FROM tache_photos p LEFT JOIN users u ON u.id = p.auteur_id';

function droitSuppression(user, p) {
  if (peut(user, 'pieces:supprimer')) return true;
  if (p.auteur_id !== user.id) return false;
  try { controlerDepot(user, p.tache_id); return true; } catch (e) { return false; }
}

/** Photos d'une tâche (service ou intervenant), avec le plafond et le droit d'en ajouter. */
function deTache(user, tacheId) {
  const t = getDb().prepare('SELECT id, entite_id, demande_id, rang, etat FROM demande_taches WHERE id = ?').get(tacheId);
  if (!t) throw new AppError(404, 'NOT_FOUND');
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (t.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  if (!lecteur(user, t)) {
    // Comme la fiche d'intervention (règle 15) : une tâche qui n'est pas à l'ouvrier n'existe pas pour lui.
    if (peut(user, 'interventions:realiser') || peut(user, 'equipes:diriger')) throw new AppError(404, 'NOT_FOUND');
    throw new AppError(403, 'FORBIDDEN');
  }
  const rows = getDb().prepare(`SELECT ${COLUMNS}, u.first_name AS auteur_prenom, u.last_name AS auteur_nom ${FROM} WHERE p.tache_id = ? ORDER BY p.moment = 'apres', p.id`).all(t.id);
  const p = plafonds(t.entite_id);
  let peutAjouterPhoto = 0;
  try { if (p.nombre > 0 && rows.length < p.nombre) { controlerDepot(user, t.id); peutAjouterPhoto = 1; } } catch (e) { peutAjouterPhoto = 0; }
  return {
    photos: rows.map((x) => ligne(x, { avecAuteur: true, peutSupprimer: (y) => droitSuppression(user, y) })),
    plafond: p.nombre, octets_max: p.octets, peut_ajouter: peutAjouterPhoto,
  };
}

/**
 * Photos de toutes les tâches d'une demande : le service technique ; l'intervenant (ses tâches seulement) ; le demandeur
 * et le bénéficiaire si photos_visibles, sans l'auteur. Rend { photos, visibles_demandeur }.
 */
function deDemande(user, demandeId) {
  const d = demandeLisible(user, demandeId);
  const rows = getDb().prepare(`SELECT ${COLUMNS}, u.first_name AS auteur_prenom, u.last_name AS auteur_nom ${FROM} JOIN demande_taches t ON t.id = p.tache_id WHERE p.demande_id = ? ORDER BY t.rang, p.moment = 'apres', p.id`).all(d.id);
  if (peut(user, 'demandes:entite')) {
    return { photos: rows.map((x) => ligne(x, { avecAuteur: true, peutSupprimer: (y) => droitSuppression(user, y) })), visibles_demandeur: d.photos_visibles };
  }
  if (taches.intervientSur(user, d.id)) {
    const miennes = rows.filter((x) => estIntervenant(user, x.tache_id));
    return { photos: miennes.map((x) => ligne(x, { avecAuteur: true, peutSupprimer: (y) => droitSuppression(user, y) })), visibles_demandeur: d.photos_visibles };
  }
  if (d.demandeur_id === user.id || d.beneficiaire_id === user.id) {
    // SUI-08 : le demandeur ne voit que les photos « après », jamais les photos « avant ».
    const apres = d.photos_visibles ? rows.filter((x) => x.moment === 'apres') : [];
    return { photos: apres.map((x) => ligne(x, { avecAuteur: false, peutSupprimer: () => false })), visibles_demandeur: d.photos_visibles };
  }
  throw new AppError(403, 'FORBIDDEN');
}

/** Une photo lisible par la personne (règle 3) ; rend la ligne avec son fichier. */
function charger(user, id) {
  const p = getDb().prepare(`SELECT ${COLUMNS}, p.fichier FROM tache_photos p WHERE p.id = ?`).get(id);
  if (!p) throw new AppError(404, 'NOT_FOUND');
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (p.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  if (peut(user, 'demandes:entite') || estIntervenant(user, p.tache_id)) return p;
  const d = getDb().prepare('SELECT demandeur_id, beneficiaire_id, photos_visibles FROM demandes WHERE id = ?').get(p.demande_id);
  if (d.photos_visibles && p.moment === 'apres' && (d.demandeur_id === user.id || d.beneficiaire_id === user.id)) return p;
  throw new AppError(403, 'FORBIDDEN');
}

/** Fichier pour la route de téléchargement authentifiée. */
function fichier(user, id) {
  const p = charger(user, id);
  const f = chemin(p.fichier);
  if (!fs.existsSync(f)) throw new AppError(404, 'NOT_FOUND');
  return { file: f, type: p.type, nom: `${p.moment === 'avant' ? 'avant' : 'apres'}-${p.id}.${EXTENSION[p.type]}` };
}

function controlerSuppression(user, p) {
  if (peut(user, 'pieces:supprimer')) return;
  if (p.auteur_id !== user.id) throw new AppError(403, 'FORBIDDEN');
  controlerDepot(user, p.tache_id);
}

/** Résumé avant confirmation (MCP prepare_delete_photo_tache) : contrôle le droit sans rien effacer. */
function resumeSuppression(user, id) {
  const p = charger(user, id);
  controlerSuppression(user, p);
  const t = getDb().prepare('SELECT rang FROM demande_taches WHERE id = ?').get(p.tache_id);
  const d = getDb().prepare('SELECT numero FROM demandes WHERE id = ?').get(p.demande_id);
  return { action: 'delete_photo_tache', photo: { id: p.id, moment: p.moment, octets: p.octets, demande_numero: d.numero, tache_rang: t.rang }, definitif: true };
}

/** Suppression réelle : ligne supprimée, fichier effacé du disque, journal sans contenu. */
function supprimer(user, id, channel = 'api') {
  const p = charger(user, id);
  controlerSuppression(user, p);
  const t = getDb().prepare('SELECT rang FROM demande_taches WHERE id = ?').get(p.tache_id);
  const d = getDb().prepare('SELECT numero FROM demandes WHERE id = ?').get(p.demande_id);
  getDb().prepare('DELETE FROM tache_photos WHERE id = ?').run(p.id);
  effacerFichier(p.fichier);
  logAudit(user.id, 'tache.photo_supprimee', 'tache', p.tache_id, { numero: d.numero, rang: t.rang, moment: p.moment, octets: p.octets },
    channel, p.entite_id);
  return { id: p.id, supprime: 1 };
}

module.exports = { MOMENTS, plafonds, peutAjouter, ajouter, deTache, deDemande, fichier, resumeSuppression, supprimer };
