/**
 * Signature du responsable du local à la fin d'une intervention (version 0.23.0, étape 19, point 4 ; cahier des charges
 * OUV-09, PEUT).
 *   1. Exigée par la catégorie de la demande (case « Signature exigée » du responsable du service technique dans
 *      Catégories et délais ; une nature reprend celle de son domaine). Exigée, l'intervenant (ouvrier ou chef d'équipe,
 *      règle 15 de services/taches.js) ne termine pas la tâche sans elle (409 SIGNATURE_REQUISE, contrôlé par taches.js) ;
 *      le service technique n'est jamais bloqué. Non exigée, la signature reste possible.
 *   2. Dépôt : l'intervenant ou le service technique (« demandes:traiter »), sur une tâche à faire ou en cours d'une demande
 *      modifiable, hors attente. Le signataire écrit son nom (2 à 120 caractères) et signe au doigt sur un canevas natif ;
 *      l'image PNG arrive en JSON (adresse de données base64, 150 000 octets au plus), contrôlée par fichiers.js (type sur
 *      les premiers octets, réencodée sans métadonnées), écrite sous un nom généré. Une signature par tâche : signer de
 *      nouveau remplace la précédente (ancien fichier effacé). Une tâche terminée garde sa signature, figée.
 *   3. Lecture (nom, date, image) : le service technique de l'entité (« demandes:entite ») et l'intervenant de la tâche.
 *      Jamais le demandeur ni le bénéficiaire (RGPD : nom d'un tiers et image de sa signature). Autre entité : 403.
 *   4. Journal : tache.signature, avec le numéro, le rang, la taille et « remplacee » ; jamais le nom ni l'image ; « pour »
 *      quand le chef agit pour son équipe.
 * Le MCP ne transporte ni ne dépose l'image (écart E-17) : la signature est un geste fait sur l'écran ; la fiche
 * d'intervention (get_intervention) et les tâches de la demande disent si elle est exigée et donnée.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { assertActif } = require('../modules');
const { rolesWith } = require('../roles');
const { PIECES_DIR } = require('../config');
const { controler } = require('../fichiers');
const taches = require('./taches');

const OCTETS_MAX = 150000;
const NOM_FICHIER = /^[a-f0-9]{32}\.png$/;
const DATA_URL = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/;

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));

function chemin(nom) {
  if (!NOM_FICHIER.test(nom)) throw new AppError(500, 'INTERNAL');
  const p = path.resolve(PIECES_DIR, nom);
  if (path.dirname(p) !== path.resolve(PIECES_DIR)) throw new AppError(500, 'INTERNAL');
  return p;
}

function effacerFichier(nom) {
  try { fs.unlinkSync(chemin(nom)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
}

/** Règle 1 : la catégorie de la demande exige-t-elle la signature ? */
function exigee(demandeId) {
  const r = getDb().prepare(`SELECT COALESCE(c.signature, p.signature, 0) AS s FROM demandes d LEFT JOIN categories c ON c.id = d.categorie_id
    LEFT JOIN categories p ON p.id = c.parent_id WHERE d.id = ?`).get(demandeId);
  return !!(r && r.s === 1);
}

const ligneDe = (tacheId) => getDb().prepare(`SELECT s.id, s.tache_id, s.signataire, s.octets, s.largeur, s.hauteur, s.created_at, s.fichier,
  u.first_name AS auteur_prenom, u.last_name AS auteur_nom FROM tache_signatures s LEFT JOIN users u ON u.id = s.auteur_id WHERE s.tache_id = ?`).get(tacheId);

/** Règle 1 : la tâche ne peut pas être terminée par l'intervenant (signature exigée et absente). */
function manque(t) {
  return exigee(t.demande_id) && !getDb().prepare('SELECT 1 FROM tache_signatures WHERE tache_id = ?').get(t.id);
}

/** Règle 2 : la personne peut-elle signer maintenant ? Lève 404/403/409 ; rend le contexte. */
function controlerDepot(user, tacheId) {
  const c = taches.controlerIntervenant(user, tacheId);
  const d = getDb().prepare('SELECT id, entite_id, numero, etat FROM demandes WHERE id = ?').get(c.t.demande_id);
  if (!taches.OUVERTS.includes(c.t.etat)) throw new AppError(409, 'SIGNATURE_FIGEE');
  if (!taches.DEMANDE_MODIFIABLE.includes(d.etat)) throw new AppError(409, 'TACHES_FIGEES', { etat: d.etat });
  if (c.t.attente_motif_id && c.parIntervenant) throw new AppError(409, 'TACHE_EN_ATTENTE');
  return { ...c, d };
}

/** Pour l'écran : { exigee, donnee, signataire, le, par (service), possible } ; null pour qui ne la lit pas (règle 3). */
function deTache(user, t) {
  if (!peut(user, 'demandes:entite') && !taches.intervenant(user, t.id)) return null;
  const s = ligneDe(t.id);
  let possible = 0;
  try { controlerDepot(user, t.id); possible = 1; } catch (e) { possible = 0; }
  const out = { exigee: exigee(t.demande_id) ? 1 : 0, donnee: s ? 1 : 0, signataire: s ? s.signataire : null, le: s ? s.created_at : null, possible };
  if (s && peut(user, 'demandes:entite')) Object.assign(out, { auteur_prenom: s.auteur_prenom, auteur_nom: s.auteur_nom });
  return out;
}

/** Règle 2 : enregistre la signature (remplace la précédente). data : signataire, image (adresse de données PNG). */
function signer(user, tacheId, data, channel = 'api') {
  assertActif('demandes');
  const c = controlerDepot(user, tacheId);
  const nom = String(data.signataire || '').trim();
  if (nom.length < 2 || nom.length > 120) throw new AppError(400, 'VALIDATION');
  const m = DATA_URL.exec(String(data.image || ''));
  if (!m) throw new AppError(400, 'FILE_TYPE');
  const buf = Buffer.from(m[1], 'base64');
  if (!buf.length) throw new AppError(400, 'FILE_MISSING');
  if (buf.length > OCTETS_MAX) throw new AppError(413, 'PAYLOAD_TOO_LARGE');
  const r = controler(buf, 'image/png', ['image/png']);
  if (r.error) throw new AppError(400, r.error);
  fs.mkdirSync(PIECES_DIR, { recursive: true });
  const fichier = `${crypto.randomBytes(16).toString('hex')}.png`;
  const cible = chemin(fichier);
  fs.writeFileSync(`${cible}.tmp`, r.data);
  fs.renameSync(`${cible}.tmp`, cible);
  const avant = ligneDe(c.t.id);
  const db = getDb();
  try {
    db.transaction(() => {
      if (avant) db.prepare('DELETE FROM tache_signatures WHERE id = ?').run(avant.id);
      db.prepare(`INSERT INTO tache_signatures (entite_id, tache_id, demande_id, signataire, auteur_id, fichier, octets, largeur, hauteur)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(c.t.entite_id, c.t.id, c.t.demande_id, nom, user.id, fichier, r.data.length, r.width || null, r.height || null);
    })();
  } catch (e) {
    effacerFichier(fichier);
    throw e;
  }
  if (avant) effacerFichier(avant.fichier);
  logAudit(user.id, 'tache.signature', 'tache', c.t.id, { numero: c.d.numero, rang: c.t.rang, octets: r.data.length, remplacee: avant ? 1 : 0, ...c.pour },
    channel, c.t.entite_id);
  return deTache(user, taches.charger(user, c.t.id));
}

/** Règle 3 : fichier de la signature pour la route authentifiée. */
function fichier(user, tacheId) {
  const t = taches.charger(user, tacheId);
  if (!peut(user, 'demandes:entite') && !taches.intervenant(user, t.id)) {
    if (peut(user, 'interventions:realiser') || peut(user, 'equipes:diriger')) throw new AppError(404, 'NOT_FOUND');
    throw new AppError(403, 'FORBIDDEN');
  }
  const s = ligneDe(t.id);
  if (!s) throw new AppError(404, 'NOT_FOUND');
  const f = chemin(s.fichier);
  if (!fs.existsSync(f)) throw new AppError(404, 'NOT_FOUND');
  return { file: f, type: 'image/png', nom: `signature-${t.id}.png` };
}

module.exports = { OCTETS_MAX, exigee, manque, deTache, signer, fichier };
