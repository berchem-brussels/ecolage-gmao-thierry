/**
 * Documents versionnés d'un bâtiment ou d'un équipement (cahier des charges PAT-03, PAT-01, REF-05 ; version 0.35.0,
 * étape 27, point 4 ; DV-242). Distincts des documents de référence de l'aide (AID-01, services/documents.js).
 *   1. Un document vise un bâtiment, un niveau (plan d'étage, point 5, PAT-04, DV-243) ou un équipement de l'entité
 *      active, jamais deux cibles (409 DOCUMENT_CIBLE) ; un site ou un local est refusé (409 DOCUMENT_LIEU) ; la cible ne
 *      change pas. Il porte une référence propre à son entité (DOC-0001, DOC-0002…), un titre, une catégorie de la liste
 *      « categorie_document_patrimoine » et un délai d'alerte en jours (30 par défaut, 0 à 365 ; 0 : pas d'alerte avant
 *      la date, seulement à l'échéance). Sur un niveau, sans choix explicite : catégorie « plan » (si elle est active)
 *      et délai 0, un plan n'ayant pas d'échéance.
 *   2. Versions : chaque dépôt (PDF, JPEG ou PNG contrôlés par fichiers.js, 10 Mo) crée la version suivante, avec sa date
 *      de validité facultative ; la dernière fait foi ; les précédentes restent consultables par tout lecteur (PAT-03).
 *      La date de la version en cours se corrige (PUT valide_jusqu_au) ; celle d'une ancienne version, jamais.
 *   3. Validité, au jour de Bruxelles : « sans » (aucune date), « echue » (date passée), « proche » (dans le délai
 *      d'alerte, la date comprise ; jamais avec un délai 0), sinon « valide ».
 *   4. Lecture : service technique et ouvriers (« lieux:gerer », « demandes:traiter », « interventions:realiser ») ; un
 *      document retiré, seulement pour qui gère les lieux. Écriture : « lieux:gerer » et module Patrimoine actif (rôle
 *      d'abord, module ensuite) ; cible active pour créer ou déposer. Cloison (SEC-01) : 403 d'une autre entité.
 *   5. Aucune suppression : retrait avec un motif, remise en ligne possible ; les fichiers restent.
 *   6. Journal : création (référence, titre, cible, catégorie, délai), champs changés (avant, après), version (numéro,
 *      type, taille, validité ; jamais le nom du fichier), retrait (motif), remise en ligne.
 *   7. Alertes (verifierValidites, dans le contrôle des 15 minutes d'avis.js) : « validité proche » puis « échue », une
 *      fois par document, type et date (une date corrigée ou une nouvelle version en refait) ; cloche et courriel à qui
 *      gère les lieux de l'entité ; rien pour un document retiré, une cible désactivée ou le module Patrimoine éteint.
 *      Contenu minimal (NOT-06) : référence, bâtiment ou équipement (code et nom), date ; jamais le titre.
 *   8. Plans d'étage (point 5, PAT-04) : pour un local, le niveau qui le contient et ses documents ; pour un niveau, les
 *      siens. Seuls les documents en ligne qui ont une version sont rendus, triés par titre (ordre français) ; un local sans niveau : niveau
 *      null, aucun plan ; un site ou un bâtiment : 409 LIEU_PAS_LOCAL. Mêmes lecteurs et même cloison que les documents.
 * Le MCP lit, crée, modifie et retire ; il ne transporte aucun fichier (écart E-17).
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { rolesIn } = require('../auth');
const { assertActif, estActif } = require('../modules');
const { maintenant } = require('../horloge');
const { PIECES_DIR, PIECE_MAX_OCTETS } = require('../config');
const { controler, IMAGES, PDF } = require('../fichiers');
const listes = require('./listes-valeurs');
const { nomAffiche } = require('./pieces');

const LISTE = 'categorie_document_patrimoine';
const TYPES = [...IMAGES, PDF];
const EXTENSION = { 'image/jpeg': 'jpg', 'image/png': 'png', [PDF]: 'pdf' };
const NOM_FICHIER = /^[a-f0-9]{32}\.(jpg|png|pdf)$/;
const CANAUX = { api: 'ecran', mcp: 'mcp' };
const ALERTE_DEFAUT = 30;
const NATURES_CIBLE = ['batiment', 'niveau'];
const JOUR_MS = 86400000;
const COLUMNS = `d.id, d.entite_id, d.reference, d.lieu_id, d.equipement_id, d.titre, d.categorie_id, d.alerte_jours, d.is_active,
  d.motif_desactivation, d.created_at, d.updated_at,
  v.code AS categorie_code, v.libelle_fr AS categorie_libelle_fr, v.libelle_nl AS categorie_libelle_nl,
  COALESCE(l.code, e.code) AS cible_code, COALESCE(l.nom_fr, e.nom_fr) AS cible_nom_fr, COALESCE(l.nom_nl, e.nom_nl) AS cible_nom_nl,
  COALESCE(l.is_active, e.is_active) AS cible_active, e.lieu_id AS equipement_lieu_id, l.nature AS lieu_nature`;
const FROM = `FROM patrimoine_documents d LEFT JOIN listes_valeurs v ON v.id = d.categorie_id
  LEFT JOIN lieux l ON l.id = d.lieu_id LEFT JOIN equipements e ON e.id = d.equipement_id`;
const VERSIONS = 'SELECT id, numero, nom, type, octets, valide_jusqu_au, created_at FROM patrimoine_document_versions WHERE document_id = ? ORDER BY numero DESC';

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const gere = (user) => peut(user, 'lieux:gerer');

function entiteActive(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  return user.entiteId;
}

/** Règle 4 : service technique et ouvriers. */
function lecteur(user) {
  entiteActive(user);
  if (!['lieux:gerer', 'demandes:traiter', 'interventions:realiser'].some((p) => peut(user, p))) throw new AppError(403, 'FORBIDDEN');
}

/** Règle 4 : rôle d'abord, module ensuite. */
function gestion(user) {
  entiteActive(user);
  if (!gere(user)) throw new AppError(403, 'FORBIDDEN');
  assertActif('patrimoine');
}

/** Jour de Bruxelles « AAAA-MM-JJ » d'un instant. */
const jourDe = (instant) => instant.toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' });
const decaler = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * JOUR_MS).toISOString().slice(0, 10);

/** Règle 3 : état de validité d'une date au jour donné. */
function etatValidite(date, alerteJours, aujourdhui) {
  if (!date) return 'sans';
  if (date < aujourdhui) return 'echue';
  if (alerteJours > 0 && decaler(date, -alerteJours) <= aujourdhui) return 'proche';
  return 'valide';
}

/** Bâtiment d'un lieu : lui-même ou son premier ancêtre de nature « batiment » ; null s'il n'y en a pas. */
function batimentDe(lieuId) {
  const db = getDb();
  for (let id = lieuId, i = 0; id && i < 10; i += 1) {
    const l = db.prepare('SELECT id, parent_id, nature FROM lieux WHERE id = ?').get(id);
    if (!l) return null;
    if (l.nature === 'batiment') return l.id;
    id = l.parent_id;
  }
  return null;
}

const row = (id) => getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE d.id = ?`).get(id);

function sortie(user, d, aujourdhui = jourDe(maintenant())) {
  const versions = getDb().prepare(VERSIONS).all(d.id);
  const courante = versions[0] || null;
  const { cible_active: _c, equipement_lieu_id: lieuEquipement, lieu_nature: nature, ...reste } = d;
  const out = {
    ...reste,
    cible: d.lieu_id ? nature : 'equipement',
    batiment_id: d.lieu_id ? batimentDe(d.lieu_id) : batimentDe(lieuEquipement),
    version: courante,
    versions,
    valide_jusqu_au: courante ? courante.valide_jusqu_au : null,
    validite: etatValidite(courante && courante.valide_jusqu_au, d.alerte_jours, aujourdhui),
  };
  if (!gere(user)) delete out.motif_desactivation;
  return out;
}

/** Document de l'entité active : 404 s'il n'existe pas (ou retiré pour qui ne gère pas), 403 d'une autre entité. */
function load(user, id) {
  const d = row(id);
  if (!d) throw new AppError(404, 'NOT_FOUND');
  if (d.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  if (!d.is_active && !gere(user)) throw new AppError(404, 'NOT_FOUND');
  return d;
}

/** Cible lue pour un filtre ou une création : 404 inconnue, 403 d'une autre entité. */
function cibleLieu(entiteId, lieuId) {
  const l = getDb().prepare('SELECT id, entite_id, nature, is_active FROM lieux WHERE id = ?').get(lieuId);
  if (!l) throw new AppError(404, 'NOT_FOUND');
  if (l.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  return l;
}
function cibleEquipement(entiteId, equipementId) {
  const e = getDb().prepare('SELECT id, entite_id, is_active FROM equipements WHERE id = ?').get(equipementId);
  if (!e) throw new AppError(404, 'NOT_FOUND');
  if (e.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  return e;
}

function list(user, { lieu_id: lieuId, equipement_id: equipementId, categorie_id: categorieId, validite, inclure_inactifs: inactifs,
  limit = 50, offset = 0 } = {}) {
  lecteur(user);
  const entiteId = user.entiteId;
  const where = ['d.entite_id = ?'];
  const params = [entiteId];
  if (lieuId) { cibleLieu(entiteId, lieuId); where.push('d.lieu_id = ?'); params.push(lieuId); }
  if (equipementId) { cibleEquipement(entiteId, equipementId); where.push('d.equipement_id = ?'); params.push(equipementId); }
  if (categorieId) { where.push('d.categorie_id = ?'); params.push(categorieId); }
  if (!(inactifs && gere(user))) where.push('d.is_active = 1');
  const aujourdhui = jourDe(maintenant());
  const clause = `WHERE ${where.join(' AND ')} ORDER BY cible_code, d.titre, d.id`;
  let rows = getDb().prepare(`SELECT ${COLUMNS} ${FROM} ${clause}`).all(...params)
    .map((d) => sortie(user, d, aujourdhui));
  if (validite) rows = rows.filter((d) => d.validite === validite);
  return { rows: rows.slice(offset, offset + limit), pagination: { total: rows.length, limit, offset } };
}

function get(user, id) {
  lecteur(user);
  return sortie(user, load(user, id));
}

function titreNet(t) {
  const v = typeof t === 'string' ? t.trim() : '';
  if (!v) throw new AppError(400, 'VALIDATION', ['titre: texte attendu']);
  return v;
}

function prochaineReference(entiteId) {
  const r = getDb().prepare("SELECT MAX(CAST(substr(reference, 5) AS INTEGER)) AS n FROM patrimoine_documents WHERE entite_id = ?").get(entiteId);
  return `DOC-${String((r.n || 0) + 1).padStart(4, '0')}`;
}

/** Règle 1 : exactement une cible, de l'entité, active ; un lieu doit être un bâtiment ou un niveau. Rend sa nature. */
function controlerCible(entiteId, { lieu_id: lieuId, equipement_id: equipementId }) {
  if (!lieuId === !equipementId) throw new AppError(409, 'DOCUMENT_CIBLE');
  if (lieuId) {
    const l = cibleLieu(entiteId, lieuId);
    if (!NATURES_CIBLE.includes(l.nature)) throw new AppError(409, 'DOCUMENT_LIEU');
    if (!l.is_active) throw new AppError(409, 'CANCELLED');
    return l.nature;
  }
  if (!cibleEquipement(entiteId, equipementId).is_active) throw new AppError(409, 'CANCELLED');
  return 'equipement';
}

/** Règle 1 : catégorie « plan » active de l'entité, proposée d'office sur un niveau ; null si elle n'existe pas. */
function categoriePlan(entiteId) {
  const v = getDb().prepare("SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = ? AND code = 'plan' AND is_active = 1").get(entiteId, LISTE);
  return v ? v.id : null;
}

function create(user, data, channel = 'api') {
  gestion(user);
  const entiteId = user.entiteId;
  const titre = titreNet(data.titre);
  const niveau = controlerCible(entiteId, data) === 'niveau';
  const categorieId = data.categorie_id !== undefined ? data.categorie_id : (niveau ? categoriePlan(entiteId) : null);
  if (categorieId !== null) listes.assertUsable(entiteId, LISTE, categorieId);
  const alerte = data.alerte_jours ?? (niveau ? 0 : ALERTE_DEFAUT);
  const db = getDb();
  const id = db.transaction(() => {
    const reference = prochaineReference(entiteId);
    const r = db.prepare(`INSERT INTO patrimoine_documents (entite_id, reference, lieu_id, equipement_id, titre, categorie_id, alerte_jours, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(entiteId, reference, data.lieu_id || null, data.equipement_id || null, titre, categorieId, alerte, user.id, user.id);
    logAudit(user.id, 'document_patrimoine.create', 'document_patrimoine', r.lastInsertRowid, { reference, titre, lieu_id: data.lieu_id || null,
      equipement_id: data.equipement_id || null, categorie_doc_id: categorieId, alerte_jours: alerte }, channel, entiteId);
    return r.lastInsertRowid;
  })();
  return get(user, id);
}

function update(user, id, data, channel = 'api') {
  gestion(user);
  const d = load(user, id);
  if (!d.is_active && data.is_active !== 1) throw new AppError(409, 'CANCELLED');
  const db = getDb();
  const courante = db.prepare('SELECT id, valide_jusqu_au FROM patrimoine_document_versions WHERE document_id = ? ORDER BY numero DESC LIMIT 1').get(id);
  const avant = {};
  const apres = {};
  const change = (k, ancien, nouveau) => { if (ancien !== nouveau) { avant[k] = ancien; apres[k] = nouveau; } };
  if (data.titre !== undefined) change('titre', d.titre, titreNet(data.titre));
  if (data.categorie_id !== undefined) {
    if (data.categorie_id !== null) listes.assertUsable(d.entite_id, LISTE, data.categorie_id, d.categorie_id);
    change('categorie_id', d.categorie_id, data.categorie_id);
  }
  if (data.alerte_jours !== undefined) change('alerte_jours', d.alerte_jours, data.alerte_jours);
  if (data.valide_jusqu_au !== undefined) {
    if (!courante) throw new AppError(409, 'DOCUMENT_SANS_VERSION');
    change('valide_jusqu_au', courante.valide_jusqu_au, data.valide_jusqu_au);
  }
  const reactive = data.is_active === 1 && !d.is_active;
  if (!Object.keys(apres).length && !reactive) return get(user, id);
  db.transaction(() => {
    const sets = [];
    const params = [];
    for (const k of ['titre', 'categorie_id', 'alerte_jours']) if (k in apres) { sets.push(`${k} = ?`); params.push(apres[k]); }
    if (reactive) sets.push('is_active = 1', 'motif_desactivation = NULL');
    sets.push('updated_by = ?', "updated_at = datetime('now')");
    db.prepare(`UPDATE patrimoine_documents SET ${sets.join(', ')} WHERE id = ?`).run(...params, user.id, id);
    if ('valide_jusqu_au' in apres) db.prepare('UPDATE patrimoine_document_versions SET valide_jusqu_au = ? WHERE id = ?').run(apres.valide_jusqu_au, courante.id);
    const lisible = (o) => {
      const x = { ...o };
      if ('categorie_id' in x) { x.categorie_doc_id = x.categorie_id; delete x.categorie_id; }
      return x;
    };
    if (Object.keys(apres).length) logAudit(user.id, 'document_patrimoine.update', 'document_patrimoine', id, { avant: lisible(avant), apres: lisible(apres) }, channel, d.entite_id);
    if (reactive) logAudit(user.id, 'document_patrimoine.reactivate', 'document_patrimoine', id, { reference: d.reference }, channel, d.entite_id);
  })();
  return get(user, id);
}

/** Règle 5 : résumé du retrait pour le MCP (deux appels). */
function resumeRetrait(user, id, motif) {
  gestion(user);
  const d = load(user, id);
  if (!d.is_active) throw new AppError(409, 'CANCELLED');
  return { action: 'deactivate_document_patrimoine', document: { id: d.id, reference: d.reference, titre: d.titre, cible: d.cible_code },
    motif, effet: 'retiré pour les lecteurs, gardé avec ses versions pour qui gère les lieux' };
}

function deactivate(user, id, motif, channel = 'api') {
  resumeRetrait(user, id, motif);
  const m = typeof motif === 'string' ? motif.trim() : '';
  if (!m) throw new AppError(400, 'VALIDATION');
  const d = row(id);
  getDb().prepare("UPDATE patrimoine_documents SET is_active = 0, motif_desactivation = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(m, user.id, id);
  logAudit(user.id, 'document_patrimoine.deactivate', 'document_patrimoine', id, { motif_desactivation: m }, channel, d.entite_id);
  return get(user, id);
}

function chemin(nom) {
  if (!NOM_FICHIER.test(nom)) throw new AppError(500, 'INTERNAL');
  const p = path.resolve(PIECES_DIR, nom);
  if (path.dirname(p) !== path.resolve(PIECES_DIR)) throw new AppError(500, 'INTERNAL');
  return p;
}

/** Contrôle avant la lecture du fichier (route multipart) : droit, module, document et cible actifs. */
function peutDeposer(user, id) {
  gestion(user);
  const d = load(user, id);
  if (!d.is_active || !d.cible_active) throw new AppError(409, 'CANCELLED');
  return { octets: PIECE_MAX_OCTETS, types: TYPES, document: d };
}

/** Règle 2 : dépôt d'une version ; les précédentes restent. */
function deposer(user, id, valideJusquAu, buf, annonce, origine, channel = 'api') {
  const p = peutDeposer(user, id);
  if (!Buffer.isBuffer(buf) || !buf.length) throw new AppError(400, 'FILE_MISSING');
  if (buf.length > p.octets) throw new AppError(413, 'PAYLOAD_TOO_LARGE');
  const c = controler(buf, annonce, p.types);
  if (c.error) throw new AppError(400, c.error);
  fs.mkdirSync(PIECES_DIR, { recursive: true });
  const fichier = `${crypto.randomBytes(16).toString('hex')}.${EXTENSION[c.type]}`;
  const cible = chemin(fichier);
  fs.writeFileSync(`${cible}.tmp`, c.data);
  fs.renameSync(`${cible}.tmp`, cible);
  const db = getDb();
  const valide = valideJusquAu || null;
  let numero;
  try {
    db.transaction(() => {
      numero = (db.prepare('SELECT MAX(numero) AS n FROM patrimoine_document_versions WHERE document_id = ?').get(id).n || 0) + 1;
      db.prepare(`INSERT INTO patrimoine_document_versions (document_id, entite_id, numero, fichier, nom, type, octets, valide_jusqu_au, canal, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, p.document.entite_id, numero, fichier, nomAffiche(origine, c.type), c.type, c.data.length, valide,
        CANAUX[channel] || 'api', user.id);
      db.prepare("UPDATE patrimoine_documents SET updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(user.id, id);
      logAudit(user.id, 'document_patrimoine.version', 'document_patrimoine', id, { numero, type: c.type, octets: c.data.length, valide_jusqu_au: valide },
        channel, p.document.entite_id);
    })();
  } catch (e) {
    try { fs.unlinkSync(cible); } catch (x) { /* rien */ }
    throw e;
  }
  return get(user, id);
}

/** Règle 2 : fichier d'une version, en cours ou ancienne, pour tout lecteur du document. */
function fichier(user, versionId) {
  lecteur(user);
  const v = getDb().prepare('SELECT id, document_id, entite_id, fichier, nom, type FROM patrimoine_document_versions WHERE id = ?').get(versionId);
  if (!v) throw new AppError(404, 'NOT_FOUND');
  if (v.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  load(user, v.document_id);
  const p = chemin(v.fichier);
  if (!fs.existsSync(p)) throw new AppError(404, 'NOT_FOUND');
  return { file: p, type: v.type, nom: v.nom };
}

/* ---------- Plans d'étage (règle 8) ---------- */

/** Ordre alphabétique français (accents et apostrophes ignorés), pas l'ordre des octets de SQLite. */
const TRI_TITRE = new Intl.Collator('fr', { sensitivity: 'base', ignorePunctuation: true, numeric: true });

/** Niveau qui contient un lieu (lui-même pour un niveau) ; null s'il n'y en a pas. */
function niveauDe(lieu) {
  const db = getDb();
  for (let l = lieu, i = 0; l && i < 10; i += 1) {
    if (l.nature === 'niveau') return l.id;
    if (l.nature !== 'local' || !l.parent_id) return null;
    l = db.prepare('SELECT id, parent_id, nature FROM lieux WHERE id = ?').get(l.parent_id);
  }
  return null;
}

function plansEtage(user, lieuId) {
  lecteur(user);
  const entiteId = user.entiteId;
  const l = cibleLieu(entiteId, lieuId);
  if (l.nature !== 'local' && l.nature !== 'niveau') throw new AppError(409, 'LIEU_PAS_LOCAL');
  const db = getDb();
  const niveauId = niveauDe(db.prepare('SELECT id, parent_id, nature FROM lieux WHERE id = ?').get(l.id));
  if (!niveauId) return { lieu_id: l.id, niveau: null, plans: [] };
  const niveau = db.prepare('SELECT id, code, nom_fr, nom_nl, is_active FROM lieux WHERE id = ?').get(niveauId);
  const aujourdhui = jourDe(maintenant());
  const plans = db.prepare(`SELECT ${COLUMNS} ${FROM} WHERE d.entite_id = ? AND d.lieu_id = ? AND d.is_active = 1
    AND EXISTS (SELECT 1 FROM patrimoine_document_versions x WHERE x.document_id = d.id) ORDER BY d.id`).all(entiteId, niveauId)
    .sort((a, b) => TRI_TITRE.compare(a.titre, b.titre) || a.id - b.id)
    .map((d) => sortie(user, d, aujourdhui));
  return { lieu_id: l.id, niveau, plans };
}

/* ---------- Alertes (règle 7) ---------- */

/** Personnes qui gèrent les lieux de l'entité, comptes actifs. */
function gestionnaires(db, entiteId) {
  const roles = rolesWith('lieux:gerer');
  const inQ = roles.map(() => '?').join(', ') || "''";
  return db.prepare(`SELECT DISTINCT ur.user_id FROM user_roles ur JOIN users u ON u.id = ur.user_id
    WHERE ur.entite_id = ? AND ur.is_active = 1 AND u.is_active = 1 AND ur.role IN (${inQ}) ORDER BY ur.user_id`).all(entiteId, ...roles).map((r) => r.user_id);
}

const dateLisible = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

function avertir(db, d, evenement, date) {
  const notifications = require('./notifications');
  const courriel = require('./courriel');
  const modeles = require('./modeles-courriel');
  const preferences = require('./preferences-notification');
  const lien = d.lieu_id ? `/patrimoine?lieu=${d.lieu_id}` : `/equipements?equipement=${d.equipement_id}`;
  const personnes = gestionnaires(db, d.entite_id);
  notifications.notifier(db, { evenement, entiteId: d.entite_id, objet: 'document_patrimoine', objetId: d.id, numero: d.reference,
    destinataires: personnes.map((userId) => ({ userId, lien })) });
  const smtp = courriel.mode() === 'smtp';
  const entite = db.prepare('SELECT nom_fr, nom_nl FROM entites WHERE id = ?').get(d.entite_id);
  for (const userId of personnes) {
    const u = db.prepare('SELECT id, email, preferred_lang, is_active FROM users WHERE id = ?').get(userId);
    if (!u || !u.is_active || !u.email || (smtp && /\.invalid$/i.test(u.email)) || !rolesIn(u.id, d.entite_id).length) continue;
    const voie = preferences.courriel(db, u.id, evenement, 'defaut');
    if (voie === 'aucun') continue;
    if (voie === 'resume') {
      preferences.ajouterAuResume(db, { userId: u.id, entiteId: d.entite_id, evenement, variante: 'defaut', objet: 'document_patrimoine', objetId: d.id, numero: d.reference, lien });
      continue;
    }
    const lang = u.preferred_lang === 'nl' ? 'nl' : 'fr';
    const c = modeles.composer(evenement, lang, { numero: d.reference, lieu: `${d.cible_code} · ${lang === 'nl' ? d.cible_nom_nl : d.cible_nom_fr}`,
      delai: dateLisible(date), entite: entite ? entite[`nom_${lang}`] : '', lien });
    courriel.mettreEnFile(db, { destinataire: u.email, userId: u.id, entiteId: d.entite_id, langue: lang, evenement, objet: 'document_patrimoine',
      objetId: d.id, numero: d.reference, sujet: c.sujet, corps: c.corps, auteurId: null });
  }
}

/** Règle 7 : alertes dues au moment donné ; rend le nombre d'alertes émises. */
function verifierValidites(instant = maintenant()) {
  if (!estActif('patrimoine')) return 0;
  const db = getDb();
  const aujourdhui = jourDe(instant);
  const docs = db.prepare(`SELECT ${COLUMNS}, (SELECT valide_jusqu_au FROM patrimoine_document_versions x WHERE x.document_id = d.id ORDER BY x.numero DESC LIMIT 1) AS date_validite
    ${FROM} JOIN entites en ON en.id = d.entite_id WHERE d.is_active = 1 AND en.is_active = 1 ORDER BY d.id`).all();
  let n = 0;
  for (const d of docs) {
    if (!d.cible_active || !d.date_validite) continue;
    const etat = etatValidite(d.date_validite, d.alerte_jours, aujourdhui);
    if (etat !== 'proche' && etat !== 'echue') continue;
    db.transaction(() => {
      const r = db.prepare('INSERT OR IGNORE INTO patrimoine_document_alertes (document_id, type, echeance) VALUES (?, ?, ?)').run(d.id, etat, d.date_validite);
      if (!r.changes) return;
      avertir(db, d, etat === 'proche' ? 'document.validite_proche' : 'document.validite_echue', d.date_validite);
      n += 1;
    })();
  }
  return n;
}

module.exports = { LISTE, list, get, create, update, resumeRetrait, deactivate, peutDeposer, deposer, fichier, plansEtage, verifierValidites, etatValidite };
