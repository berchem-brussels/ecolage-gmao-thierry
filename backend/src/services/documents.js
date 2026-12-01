/**
 * Documents de référence de l'aide (cahier des charges AID-01 ; standard section 13.2 ; version 0.22.0, étape 18,
 * point 7 ; M-06). Une bibliothèque par entité, gérée par le responsable (« documents:gerer ») sans livraison.
 *   1. Un document : titre et description en FR et en NL (titres obligatoires), catégorie de la liste paramétrable
 *      « categorie_document », date facultative, lien https facultatif, rôles qui le voient. Aucun rôle choisi :
 *      personne ne le voit encore, sauf qui gère la bibliothèque.
 *   2. Fichiers : PDF, JPEG ou PNG, contrôlés par fichiers.js, plafond de 10 Mo (PIECE_MAX_OCTETS), un par langue
 *      (« fr », « nl » ou « fr_nl » pour un document bilingue). Déposer un nouveau fichier dans une langue le remplace pour
 *      les lecteurs ; les précédents restent consultables par qui gère la bibliothèque (versions).
 *   3. Lecture : la personne voit les documents actifs de l'entité active dont un de ses rôles fait partie, par
 *      catégorie, dans sa langue (fichier de sa langue, sinon bilingue, sinon l'autre langue, dit comme tel), avec une
 *      recherche sur les titres et les descriptions. Un document qu'elle ne voit pas n'existe pas pour elle (404) ; un
 *      document d'une autre entité : 403. Elle télécharge le fichier en cours seulement.
 *   4. Retrait : le document passe inactif avec un motif (journal « document.deactivate ») ; ses fichiers restent pour
 *      qui gère et il peut être remis en ligne. Aucune suppression physique : un document de référence peut être cité.
 *   5. Journal : création (titres, catégorie, rôles), champs changés (avant, après), dépôt d'un fichier (langue, type,
 *      taille ; jamais le nom du fichier), retrait et remise en ligne. Jamais le contenu.
 *      Les descriptions ne vont jamais au journal (texte libre) ; un lien, seulement le fait qu'il est donné.
 * Le MCP lit, crée, modifie et retire ; il ne transporte aucun fichier (écart E-17).
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { getDb, safeBuildUpdate } = require('../database');
const { AppError } = require('../envelope');
const { logAudit, changements } = require('../audit');
const { rolesWith, ENTITE_ROLES } = require('../roles');
const { PIECES_DIR, PIECE_MAX_OCTETS } = require('../config');
const { controler, IMAGES, PDF } = require('../fichiers');
const listes = require('./listes-valeurs');
const { nomAffiche } = require('./pieces');

const LANGUES = ['fr', 'nl', 'fr_nl'];
const TYPES = [...IMAGES, PDF];
const EXTENSION = { 'image/jpeg': 'jpg', 'image/png': 'png', [PDF]: 'pdf' };
const NOM_FICHIER = /^[a-f0-9]{32}\.(jpg|png|pdf)$/;
const CANAUX = { api: 'ecran', mcp: 'mcp' };
const COLUMNS = `d.id, d.entite_id, d.categorie_id, d.titre_fr, d.titre_nl, d.description_fr, d.description_nl, d.lien, d.roles,
  d.date_document, d.is_active, d.motif_desactivation, d.created_at, d.updated_at,
  v.code AS categorie_code, v.libelle_fr AS categorie_libelle_fr, v.libelle_nl AS categorie_libelle_nl`;
const FROM = 'FROM documents d LEFT JOIN listes_valeurs v ON v.id = d.categorie_id';

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const gere = (user) => peut(user, 'documents:gerer');

function entiteActive(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  return user.entiteId;
}

function chemin(nom) {
  if (!NOM_FICHIER.test(nom)) throw new AppError(500, 'INTERNAL');
  const p = path.resolve(PIECES_DIR, nom);
  if (path.dirname(p) !== path.resolve(PIECES_DIR)) throw new AppError(500, 'INTERNAL');
  return p;
}

const rolesDe = (d) => { try { return JSON.parse(d.roles); } catch (e) { return []; } };
/** Règle 3 : la personne lit-elle ce document (même entité vérifiée avant) ? */
const lisible = (user, d) => gere(user) || (d.is_active === 1 && rolesDe(d).some((r) => user.roles.includes(r)));

/** Fichiers d'un document : en cours par langue (le dernier déposé) et, pour qui gère, toutes les versions. */
function fichiersDe(documentId, avecVersions) {
  const rows = getDb().prepare(`SELECT id, document_id, langue, nom, type, octets, created_at FROM document_fichiers WHERE document_id = ? ORDER BY id DESC`).all(documentId);
  const courants = [];
  for (const l of LANGUES) { const f = rows.find((x) => x.langue === l); if (f) courants.push(f); }
  return { fichiers: courants, ...(avecVersions ? { versions: rows } : {}) };
}

function fiche(user, d) {
  const out = { ...d, roles: rolesDe(d), ...fichiersDe(d.id, gere(user)) };
  if (!gere(user)) { delete out.roles; delete out.motif_desactivation; }
  return out;
}

function load(user, id) {
  const entiteId = entiteActive(user);
  const d = getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE d.id = ?`).get(id);
  if (!d) throw new AppError(404, 'NOT_FOUND');
  if (d.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  if (!lisible(user, d)) throw new AppError(404, 'NOT_FOUND');
  return d;
}

/** Règle 3 : documents lisibles de l'entité active ; recherche sur les titres et descriptions ; filtre par catégorie. */
function list(user, { q, categorie_id: categorieId, inclure_inactifs: inactifs } = {}) {
  const entiteId = entiteActive(user);
  const where = ['d.entite_id = ?'];
  const params = [entiteId];
  if (!(inactifs && gere(user))) where.push('d.is_active = 1');
  if (categorieId) { where.push('d.categorie_id = ?'); params.push(categorieId); }
  if (q && q.trim()) {
    const like = `%${q.trim().replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    where.push("(d.titre_fr LIKE ? ESCAPE '\\' OR d.titre_nl LIKE ? ESCAPE '\\' OR d.description_fr LIKE ? ESCAPE '\\' OR d.description_nl LIKE ? ESCAPE '\\')");
    params.push(like, like, like, like);
  }
  const clause = `WHERE ${where.join(' AND ')} ORDER BY v.ordre IS NULL, v.ordre, d.titre_fr`;
  const rows = getDb().prepare(`SELECT ${COLUMNS} ${FROM} ${clause}`).all(...params).filter((d) => lisible(user, d));
  return { rows: rows.map((d) => fiche(user, d)), gestion: gere(user) ? 1 : 0 };
}

function get(user, id) {
  return fiche(user, load(user, id));
}

function gestion(user) {
  entiteActive(user);
  if (!gere(user)) throw new AppError(403, 'FORBIDDEN');
}

/** Rôles admis : ceux de portée entité du catalogue (config/roles.json), sans doublon. */
function rolesValides(roles) {
  if (!Array.isArray(roles)) throw new AppError(400, 'VALIDATION');
  const inconnus = roles.filter((r) => !ENTITE_ROLES.includes(r));
  if (inconnus.length) throw new AppError(409, 'ROLE_INCONNU', inconnus);
  return JSON.stringify([...new Set(roles)].sort());
}

function normaliser(user, data, actuel) {
  const out = {};
  for (const k of ['titre_fr', 'titre_nl']) if (data[k] !== undefined) out[k] = String(data[k]).trim();
  for (const k of ['description_fr', 'description_nl', 'lien', 'date_document']) {
    if (data[k] !== undefined) out[k] = typeof data[k] === 'string' && data[k].trim() ? data[k].trim() : null;
  }
  if ((out.titre_fr !== undefined && !out.titre_fr) || (out.titre_nl !== undefined && !out.titre_nl)) throw new AppError(400, 'VALIDATION');
  if (out.lien && !/^https:\/\/[^\s]+$/.test(out.lien)) throw new AppError(409, 'LIEN_HTTPS');
  if (data.categorie_id !== undefined) {
    if (data.categorie_id !== null) listes.assertUsable(user.entiteId, 'categorie_document', data.categorie_id, actuel ? actuel.categorie_id : undefined);
    out.categorie_id = data.categorie_id;
  }
  if (data.roles !== undefined) out.roles = rolesValides(data.roles);
  return out;
}

function create(user, data, channel = 'api') {
  gestion(user);
  const v = normaliser(user, data, null);
  if (!v.titre_fr || !v.titre_nl) throw new AppError(400, 'VALIDATION');
  const r = getDb().prepare(`INSERT INTO documents (entite_id, categorie_id, titre_fr, titre_nl, description_fr, description_nl, lien, roles, date_document,
    created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(user.entiteId, v.categorie_id ?? null, v.titre_fr, v.titre_nl, v.description_fr ?? null, v.description_nl ?? null, v.lien ?? null,
      v.roles ?? '[]', v.date_document ?? null, user.id, user.id);
  logAudit(user.id, 'document.create', 'document', r.lastInsertRowid, { titre_fr: v.titre_fr, titre_nl: v.titre_nl, categorie_doc_id: v.categorie_id ?? null,
    roles: JSON.parse(v.roles ?? '[]'), lien_donne: v.lien ? 1 : 0 }, channel, user.entiteId);
  return get(user, r.lastInsertRowid);
}

function update(user, id, data, channel = 'api') {
  gestion(user);
  const d = load(user, id);
  if (!d.is_active && data.is_active !== 1) throw new AppError(409, 'CANCELLED');
  const v = normaliser(user, data, d);
  if (data.is_active === 1) v.is_active = 1;
  const diff = changements('documents', id, v);
  if (diff) {
    const { sets, params } = safeBuildUpdate(diff.apres, ['id']);
    if (diff.apres.is_active === 1) sets.push('motif_desactivation = NULL');
    getDb().prepare(`UPDATE documents SET ${sets.join(', ')}, updated_by = ?, updated_at = datetime('now') WHERE id = ?`).run(...params, user.id, id);
    const lisibles = (x) => {
      const o = { ...x };
      if (o.roles !== undefined) o.roles = JSON.parse(o.roles);
      if (o.lien !== undefined) { o.lien_donne = o.lien ? 1 : 0; delete o.lien; }
      // La catégorie d'un document est une valeur de liste, pas une catégorie de demande (nom distinct au journal).
      if (o.categorie_id !== undefined) { o.categorie_doc_id = o.categorie_id; delete o.categorie_id; }
      for (const k of ['description_fr', 'description_nl']) if (k in o) { delete o[k]; o.description_modifiee = 1; }
      return o;
    };
    logAudit(user.id, diff.apres.is_active === 1 ? 'document.reactivate' : 'document.update', 'document', id,
      { avant: lisibles(diff.avant), apres: lisibles(diff.apres) }, channel, user.entiteId);
  }
  return get(user, id);
}

/** Règle 4 : retrait avec motif ; le document reste en base, ses fichiers aussi. */
function resumeRetrait(user, id) {
  gestion(user);
  const d = load(user, id);
  if (!d.is_active) throw new AppError(409, 'CANCELLED');
  return { action: 'deactivate_document', document: { id: d.id, titre_fr: d.titre_fr, titre_nl: d.titre_nl }, effet: 'retiré de l’aide, gardé pour qui gère la bibliothèque' };
}

function deactivate(user, id, motif, channel = 'api') {
  resumeRetrait(user, id);
  const m = typeof motif === 'string' ? motif.trim() : '';
  if (!m) throw new AppError(400, 'VALIDATION');
  getDb().prepare("UPDATE documents SET is_active = 0, motif_desactivation = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(m, user.id, id);
  logAudit(user.id, 'document.deactivate', 'document', id, { motif_desactivation: m }, channel, user.entiteId);
  return get(user, id);
}

/** Contrôle avant la lecture du fichier (route multipart) : droit, document de l'entité, langue. */
function peutDeposer(user, id, langue) {
  gestion(user);
  if (!LANGUES.includes(langue)) throw new AppError(400, 'VALIDATION');
  const d = load(user, id);
  if (!d.is_active) throw new AppError(409, 'CANCELLED');
  return { octets: PIECE_MAX_OCTETS, types: TYPES, document: d };
}

/** Règle 2 : dépôt d'un fichier dans une langue ; les fichiers précédents restent (versions). */
function deposer(user, id, langue, buf, annonce, origine, channel = 'api') {
  const p = peutDeposer(user, id, langue);
  if (!Buffer.isBuffer(buf) || !buf.length) throw new AppError(400, 'FILE_MISSING');
  if (buf.length > p.octets) throw new AppError(413, 'PAYLOAD_TOO_LARGE');
  const c = controler(buf, annonce, p.types);
  if (c.error) throw new AppError(400, c.error);
  fs.mkdirSync(PIECES_DIR, { recursive: true });
  const fichier = `${crypto.randomBytes(16).toString('hex')}.${EXTENSION[c.type]}`;
  const cible = chemin(fichier);
  fs.writeFileSync(`${cible}.tmp`, c.data);
  fs.renameSync(`${cible}.tmp`, cible);
  try {
    getDb().prepare(`INSERT INTO document_fichiers (document_id, entite_id, langue, fichier, nom, type, octets, canal, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, p.document.entite_id, langue, fichier, nomAffiche(origine, c.type), c.type, c.data.length, CANAUX[channel] || 'api', user.id);
  } catch (e) {
    try { fs.unlinkSync(cible); } catch (x) { /* rien */ }
    throw e;
  }
  logAudit(user.id, 'document.fichier', 'document', id, { langue, type: c.type, octets: c.data.length }, channel, p.document.entite_id);
  return get(user, id);
}

/** Téléchargement : fichier en cours d'un document lisible ; une version remplacée, pour qui gère seulement. */
function fichier(user, fichierId) {
  const entiteId = entiteActive(user);
  const f = getDb().prepare('SELECT id, document_id, entite_id, langue, fichier, nom, type FROM document_fichiers WHERE id = ?').get(fichierId);
  if (!f) throw new AppError(404, 'NOT_FOUND');
  if (f.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  load(user, f.document_id);
  if (!gere(user)) {
    const courant = getDb().prepare('SELECT MAX(id) AS id FROM document_fichiers WHERE document_id = ? AND langue = ?').get(f.document_id, f.langue).id;
    if (courant !== f.id) throw new AppError(404, 'NOT_FOUND');
  }
  const p = chemin(f.fichier);
  if (!fs.existsSync(p)) throw new AppError(404, 'NOT_FOUND');
  return { file: p, type: f.type, nom: f.nom };
}

module.exports = { LANGUES, list, get, create, update, resumeRetrait, deactivate, peutDeposer, deposer, fichier };
