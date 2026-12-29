/**
 * Équipements en arbre (cahier des charges REF-05 ; version 0.35.0, étape 27, point 1 ; DV-239).
 *   1. Un équipement appartient à une entité et se range sur un bâtiment, un niveau ou un local actif de cette entité
 *      (jamais sur un site) : une chaudière dans la chaufferie, un ascenseur sur le bâtiment.
 *   2. Un sous-équipement (le brûleur d'une chaudière) a un parent actif de la même entité et prend son lieu ; déplacer
 *      un équipement déplace ses sous-équipements. Trois niveaux au plus (équipement, sous-équipement, pièce) ; un
 *      équipement ne se range jamais sous lui-même ni sous un de ses sous-équipements (409 EQUIPEMENT_BOUCLE).
 *   3. Code court unique dans l'entité (409 EQUIPEMENT_EXISTE) ; le même code peut exister dans l'autre entité (REF-02).
 *   4. Catégorie : valeur active de la liste « categorie_equipement » de l'entité (une valeur déjà portée reste admise
 *      désactivée). Fournisseur : un prestataire de l'entité (fournisseur_id) ou un nom libre (fournisseur_texte), jamais
 *      les deux : le prestataire choisi efface le nom libre. Criticité : basse, moyenne, haute. Statut : en service, hors
 *      service, réformé. La fin de garantie ne précède pas la mise en service (409 EQUIPEMENT_DATES).
 *   5. Lecture : toute personne qui a un rôle dans l'entité active (« lieux:lire » ; les demandeurs choisiront un
 *      équipement au point 2) ; les équipements désactivés, seulement pour qui gère. Écriture : « lieux:gerer » et le
 *      module Patrimoine allumé (ordre API-04 : rôle d'abord, module ensuite). Cloison (SEC-01) : un équipement d'une
 *      autre entité répond 403, par l'API comme par le MCP.
 *   6. Aucune suppression : DELETE désactive avec un motif, refusé tant qu'un sous-équipement actif en dépend
 *      (409 EQUIPEMENT_ENFANTS) ; la réactivation exige un parent et un lieu actifs. Un lieu qui porte encore un
 *      équipement actif ne se désactive pas (services/lieux.js, 409 LIEU_EQUIPEMENTS).
 *   7. Une photo par équipement, comme pour les lieux : contrôlée, renommée par le serveur, l'ancienne effacée réellement.
 *   8. Journal : création (code, lieu, parent, catégorie), champs changés (avant, après), sous-équipements déplacés avec
 *      leur parent (nombre), désactivation avec son motif, réactivation, photo (type et taille, jamais le contenu).
 *   9. Recherche (ERG-04, M-15) : chaque mot cherché doit se trouver dans le code, les noms, la marque, le modèle, le
 *      numéro de série, la catégorie ou le chemin du lieu, sans tenir compte des accents ni des majuscules.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getDb, safeBuildUpdate } = require('../database');
const { AppError } = require('../envelope');
const { logAudit, changements } = require('../audit');
const { assertActif } = require('../modules');
const { rolesWith } = require('../roles');
const { maintenant } = require('../horloge');
const { PHOTOS_DIR } = require('../config');
const { controler, IMAGES } = require('../fichiers');
const listes = require('./listes-valeurs');
const { normaliser } = require('./lieux');

const NATURES_LIEU = ['batiment', 'niveau', 'local'];
const PROFONDEUR_MAX = 3;
const ENTITE_MAX = 5000;
const PHOTO_NAME = /^[a-f0-9]{32}\.(jpg|png)$/;
const CRITICITES = ['basse', 'moyenne', 'haute'];
const STATUTS = ['en_service', 'hors_service', 'reforme'];

const COLUMNS = `e.id, e.entite_id, e.lieu_id, e.parent_id, e.code, e.nom_fr, e.nom_nl, e.categorie_id,
  c.code AS categorie_code, c.libelle_fr AS categorie_libelle_fr, c.libelle_nl AS categorie_libelle_nl,
  e.marque, e.modele, e.numero_serie, e.mise_en_service, e.garantie_fin, e.fournisseur_id, f.nom AS fournisseur_nom, e.fournisseur_texte,
  e.criticite, e.statut, CASE WHEN e.photo_fichier IS NULL THEN 0 ELSE 1 END AS has_photo, e.photo_at,
  l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl, l.nature AS lieu_nature,
  p.code AS parent_code, p.nom_fr AS parent_nom_fr, p.nom_nl AS parent_nom_nl,
  (SELECT COUNT(*) FROM equipements s WHERE s.parent_id = e.id AND s.is_active = 1) AS nb_sous_equipements,
  e.is_active, e.motif_desactivation, e.is_demo, e.created_at, e.updated_at`;
const FROM = `FROM equipements e JOIN lieux l ON l.id = e.lieu_id LEFT JOIN equipements p ON p.id = e.parent_id
  LEFT JOIN listes_valeurs c ON c.id = e.categorie_id LEFT JOIN prestataires f ON f.id = e.fournisseur_id`;

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));

function entiteActive(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  return user.entiteId;
}
function lecteur(user) {
  entiteActive(user);
  if (!peut(user, 'lieux:lire') && !peut(user, 'lieux:gerer')) throw new AppError(403, 'FORBIDDEN');
}
/** Règle 5 : rôle d'abord, module ensuite. */
function gestion(user) {
  entiteActive(user);
  if (!peut(user, 'lieux:gerer')) throw new AppError(403, 'FORBIDDEN');
  assertActif('patrimoine');
}

const row = (id) => getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE e.id = ?`).get(id);

/** Équipement de l'entité active : 404 s'il n'existe pas (ou désactivé pour qui ne gère pas), 403 d'une autre entité. */
function load(user, id) {
  const e = row(id);
  if (!e) throw new AppError(404, 'NOT_FOUND');
  if (e.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  if (!e.is_active && !peut(user, 'lieux:gerer')) throw new AppError(404, 'NOT_FOUND');
  return e;
}

/** Date du jour à Bruxelles, « AAAA-MM-JJ ». */
const aujourdhui = () => maintenant().toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' });

/** Chemin d'un lieu, de la racine au lieu : [{ id, code, nom_fr, nom_nl, nature }]. */
function cheminLieu(lieuId) {
  const out = [];
  const st = getDb().prepare('SELECT id, parent_id, code, nom_fr, nom_nl, nature FROM lieux WHERE id = ?');
  for (let l = st.get(lieuId), i = 0; l && i < 6; i += 1, l = l.parent_id ? st.get(l.parent_id) : null) {
    out.unshift({ id: l.id, code: l.code, nom_fr: l.nom_fr, nom_nl: l.nom_nl, nature: l.nature });
  }
  return out;
}

/** Parents d'un équipement, du plus haut au parent direct : [{ id, code, nom_fr, nom_nl }]. */
function parentsDe(parentId) {
  const out = [];
  const st = getDb().prepare('SELECT id, parent_id, code, nom_fr, nom_nl FROM equipements WHERE id = ?');
  for (let p = parentId ? st.get(parentId) : null, i = 0; p && i < PROFONDEUR_MAX + 2; i += 1, p = p.parent_id ? st.get(p.parent_id) : null) {
    out.unshift({ id: p.id, code: p.code, nom_fr: p.nom_fr, nom_nl: p.nom_nl });
  }
  return out;
}

/** Identifiants des sous-équipements d'un équipement, à toute profondeur (sans lui). */
function descendants(id) {
  return getDb().prepare(`WITH RECURSIVE sous(id) AS (SELECT id FROM equipements WHERE parent_id = ?
    UNION ALL SELECT e.id FROM equipements e JOIN sous s ON e.parent_id = s.id) SELECT id FROM sous`).all(id).map((x) => x.id);
}

/** Hauteur du sous-arbre d'un équipement (1 sans sous-équipement). */
function hauteur(id) {
  const enfants = getDb().prepare('SELECT id FROM equipements WHERE parent_id = ?').all(id);
  return 1 + (enfants.length ? Math.max(...enfants.map((x) => hauteur(x.id))) : 0);
}

/** Lieux d'un lieu et de tout ce qu'il contient. */
function lieuxSous(lieuId) {
  return getDb().prepare(`WITH RECURSIVE sous(id) AS (SELECT ? UNION ALL SELECT l.id FROM lieux l JOIN sous s ON l.parent_id = s.id)
    SELECT id FROM sous`).all(lieuId).map((x) => x.id);
}

/** Ligne rendue : avec la garantie en cours et le chemin du lieu. */
function enrichir(e, today = aujourdhui()) {
  return { ...e, sous_garantie: e.garantie_fin ? (e.garantie_fin >= today ? 1 : 0) : null, chemin: cheminLieu(e.lieu_id) };
}

function texteRecherche(e, chemin) {
  return normaliser([e.code, e.nom_fr, e.nom_nl, e.marque, e.modele, e.numero_serie, e.categorie_libelle_fr, e.categorie_libelle_nl,
    e.fournisseur_nom, e.fournisseur_texte, e.parent_code, e.parent_nom_fr, e.parent_nom_nl,
    ...chemin.flatMap((l) => [l.code, l.nom_fr, l.nom_nl])].filter(Boolean).join(' '));
}

/**
 * Liste des équipements de l'entité active. Filtres : q (règle 9), lieu_id (ce lieu et tout ce qu'il contient),
 * parent_id, racines = 1 (sans parent), categorie_id, criticite, statut, is_active (pour qui gère ; les autres ne
 * voient que les actifs), garantie = 1 (encore sous garantie). Tri : chemin du lieu, puis code.
 */
function list(user, { limit = 50, offset = 0, q, lieu_id: lieuId, parent_id: parentId, racines, categorie_id: cat, criticite, statut,
  is_active: actif, garantie } = {}) {
  lecteur(user);
  const where = ['e.entite_id = ?'];
  const params = [user.entiteId];
  if (!peut(user, 'lieux:gerer')) where.push('e.is_active = 1');
  else if (actif !== undefined) { where.push('e.is_active = ?'); params.push(actif); }
  if (lieuId) {
    const ids = lieuxSous(lieuId);
    where.push('e.lieu_id IN (SELECT value FROM json_each(?))');
    params.push(JSON.stringify(ids));
  }
  if (parentId) { where.push('e.parent_id = ?'); params.push(parentId); }
  if (racines === 1) where.push('e.parent_id IS NULL');
  if (cat) { where.push('e.categorie_id = ?'); params.push(cat); }
  if (criticite) { where.push('e.criticite = ?'); params.push(criticite); }
  if (statut) { where.push('e.statut = ?'); params.push(statut); }
  const today = aujourdhui();
  if (garantie === 1) { where.push('e.garantie_fin >= ?'); params.push(today); }
  const clause = `WHERE ${where.join(' AND ')}`;
  let rows = getDb().prepare(`SELECT ${COLUMNS} ${FROM} ${clause} LIMIT ?`).all(...params, ENTITE_MAX)
    .map((e) => enrichir(e, today));
  const mots = normaliser(q).split(' ').filter(Boolean);
  if (mots.length) {
    const cq = normaliser(q);
    rows = rows.filter((e) => mots.every((m) => texteRecherche(e, e.chemin).includes(m)))
      .map((e) => ({ e, note: normaliser(e.code) === cq ? 0 : 1 }))
      .sort((a, b) => a.note - b.note).map((x) => x.e);
  }
  const cle = (e) => `${e.chemin.map((l) => l.code).join('/')} ${e.code}`;
  if (!mots.length) rows.sort((a, b) => cle(a).localeCompare(cle(b), 'fr'));
  return { rows: rows.slice(offset, offset + limit), pagination: { total: rows.length, limit, offset } };
}

/** Fiche : la ligne, ses parents et ses sous-équipements directs (actifs ; tous pour qui gère). */
function get(user, id) {
  lecteur(user);
  const e = load(user, id);
  const gere = peut(user, 'lieux:gerer');
  const enfants = getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE e.parent_id = ? AND (e.is_active = 1 OR ? = 1) ORDER BY e.code`).all(id, gere ? 1 : 0);
  return { ...enrichir(e), parents: parentsDe(e.parent_id), sous_equipements: enfants };
}

const CHAMPS = ['code', 'nom_fr', 'nom_nl', 'categorie_id', 'marque', 'modele', 'numero_serie', 'mise_en_service', 'garantie_fin',
  'fournisseur_id', 'fournisseur_texte', 'criticite', 'statut', 'lieu_id', 'parent_id'];

/** Champs texte : espaces retirés aux bords, vide → null (code et noms obligatoires). */
function nettoyer(data) {
  const out = {};
  for (const k of CHAMPS) {
    if (data[k] === undefined) continue;
    const v = typeof data[k] === 'string' ? data[k].trim() : data[k];
    out[k] = v === '' ? null : v;
  }
  for (const k of ['code', 'nom_fr', 'nom_nl']) if (out[k] === null) throw new AppError(400, 'VALIDATION');
  if (out.fournisseur_id) out.fournisseur_texte = null;
  return out;
}

/** Lieu admis (règle 1) : de l'entité, actif, bâtiment, niveau ou local. */
function controlerLieu(entiteId, lieuId, actuel) {
  const l = getDb().prepare('SELECT entite_id, nature, is_active FROM lieux WHERE id = ?').get(lieuId);
  if (!l || l.entite_id !== entiteId) throw new AppError(409, 'EQUIPEMENT_LIEU_INVALIDE');
  if (!NATURES_LIEU.includes(l.nature)) throw new AppError(409, 'EQUIPEMENT_LIEU_NATURE');
  if (!l.is_active && lieuId !== actuel) throw new AppError(409, 'EQUIPEMENT_LIEU_INACTIF');
}

/** Parent admis (règle 2) : de l'entité, actif, sans boucle, profondeur tenue ; rend le parent. */
function controlerParent(entiteId, parentId, soi = null) {
  const p = getDb().prepare('SELECT id, entite_id, lieu_id, is_active FROM equipements WHERE id = ?').get(parentId);
  if (!p || p.entite_id !== entiteId) throw new AppError(409, 'EQUIPEMENT_PARENT_INVALIDE');
  if (soi && (parentId === soi || descendants(soi).includes(parentId))) throw new AppError(409, 'EQUIPEMENT_BOUCLE');
  if (!p.is_active) throw new AppError(409, 'EQUIPEMENT_PARENT_INACTIF');
  const auDessus = parentsDe(parentId).length;
  if (auDessus + (soi ? hauteur(soi) : 1) > PROFONDEUR_MAX) throw new AppError(409, 'EQUIPEMENT_PROFONDEUR', [String(PROFONDEUR_MAX)]);
  return p;
}

function controlerFournisseur(entiteId, id, actuel) {
  const f = getDb().prepare('SELECT entite_id, is_active FROM prestataires WHERE id = ?').get(id);
  if (!f || f.entite_id !== entiteId) throw new AppError(409, 'FOURNISSEUR_INVALIDE');
  if (!f.is_active && id !== actuel) throw new AppError(409, 'FOURNISSEUR_INVALIDE');
}

function codeLibre(entiteId, code, saufId = 0) {
  if (getDb().prepare('SELECT 1 FROM equipements WHERE entite_id = ? AND code = ? AND id <> ?').get(entiteId, code, saufId)) {
    throw new AppError(409, 'EQUIPEMENT_EXISTE');
  }
}

function controlerDates(debut, fin) {
  if (debut && fin && fin < debut) throw new AppError(409, 'EQUIPEMENT_DATES');
}

function create(user, data, channel = 'api') {
  gestion(user);
  const entiteId = user.entiteId;
  const v = nettoyer(data);
  codeLibre(entiteId, v.code);
  if (v.parent_id) v.lieu_id = controlerParent(entiteId, v.parent_id).lieu_id;
  if (!v.lieu_id) throw new AppError(400, 'VALIDATION');
  controlerLieu(entiteId, v.lieu_id);
  if (v.categorie_id) listes.assertUsable(entiteId, 'categorie_equipement', v.categorie_id);
  if (v.fournisseur_id) controlerFournisseur(entiteId, v.fournisseur_id);
  controlerDates(v.mise_en_service, v.garantie_fin);
  const db = getDb();
  const id = db.transaction(() => {
    const r = db.prepare(`INSERT INTO equipements (entite_id, lieu_id, parent_id, code, nom_fr, nom_nl, categorie_id, marque, modele, numero_serie,
      mise_en_service, garantie_fin, fournisseur_id, fournisseur_texte, criticite, statut, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(entiteId, v.lieu_id, v.parent_id ?? null, v.code, v.nom_fr, v.nom_nl, v.categorie_id ?? null, v.marque ?? null, v.modele ?? null,
        v.numero_serie ?? null, v.mise_en_service ?? null, v.garantie_fin ?? null, v.fournisseur_id ?? null, v.fournisseur_texte ?? null,
        v.criticite || 'moyenne', v.statut || 'en_service', user.id, user.id);
    const nouveau = r.lastInsertRowid;
    logAudit(user.id, 'equipement.create', 'equipement', nouveau,
      { code: v.code, lieu_id: v.lieu_id, parent_id: v.parent_id ?? null, categorie_id: v.categorie_id ?? null }, channel, entiteId);
    return nouveau;
  })();
  return get(user, id);
}

function update(user, id, data, channel = 'api') {
  gestion(user);
  const e = load(user, id);
  const entiteId = e.entite_id;
  const v = nettoyer(data);
  if (data.is_active === 1) v.is_active = 1;
  if (v.code && v.code !== e.code) codeLibre(entiteId, v.code, id);
  // Règle 2 : un parent donné impose son lieu ; parent_id null détache (le lieu reste, ou celui donné).
  if (v.parent_id) v.lieu_id = controlerParent(entiteId, v.parent_id, id).lieu_id;
  else if (e.parent_id && v.parent_id === undefined && v.lieu_id !== undefined && v.lieu_id !== e.lieu_id) throw new AppError(409, 'EQUIPEMENT_LIEU_PARENT');
  if (v.lieu_id !== undefined && v.lieu_id !== e.lieu_id) controlerLieu(entiteId, v.lieu_id, e.lieu_id);
  if (v.categorie_id) listes.assertUsable(entiteId, 'categorie_equipement', v.categorie_id, e.categorie_id);
  if (v.fournisseur_id) controlerFournisseur(entiteId, v.fournisseur_id, e.fournisseur_id);
  controlerDates(v.mise_en_service !== undefined ? v.mise_en_service : e.mise_en_service, v.garantie_fin !== undefined ? v.garantie_fin : e.garantie_fin);
  if (v.is_active === 1 && !e.is_active) {
    const parentId = v.parent_id !== undefined ? v.parent_id : e.parent_id;
    if (parentId && !getDb().prepare('SELECT is_active FROM equipements WHERE id = ?').get(parentId).is_active) throw new AppError(409, 'EQUIPEMENT_PARENT_INACTIF');
    if (!getDb().prepare('SELECT is_active FROM lieux WHERE id = ?').get(v.lieu_id ?? e.lieu_id).is_active) throw new AppError(409, 'EQUIPEMENT_LIEU_INACTIF');
  }
  const db = getDb();
  db.transaction(() => {
    const diff = changements('equipements', id, v);
    if (!diff) return;
    const { sets, params } = safeBuildUpdate(diff.apres, ['id']);
    if (diff.apres.is_active === 1) sets.push('motif_desactivation = NULL');
    db.prepare(`UPDATE equipements SET ${sets.join(', ')}, updated_by = ?, updated_at = datetime('now') WHERE id = ?`).run(...params, user.id, id);
    const details = { code: v.code || e.code, ...diff };
    if (diff.apres.lieu_id !== undefined) {
      const sous = descendants(id);
      if (sous.length) {
        db.prepare(`UPDATE equipements SET lieu_id = ?, updated_by = ?, updated_at = datetime('now') WHERE id IN (SELECT value FROM json_each(?))`)
          .run(diff.apres.lieu_id, user.id, JSON.stringify(sous));
        details.sous_equipements_deplaces = sous.length;
      }
      // 0.37.0 (D7) : les plans préventifs, les compteurs et les contrôles réglementaires de ces équipements les suivent ; sans cela, la
      // fiche d'un plan était refusée (équipement hors du bâtiment) et le contrôle restait compté dans l'ancien bâtiment.
      const deplaces = JSON.stringify([id, ...sous]);
      db.prepare('UPDATE plans_preventifs SET lieu_id = ? WHERE equipement_id IN (SELECT value FROM json_each(?))').run(diff.apres.lieu_id, deplaces);
      db.prepare('UPDATE compteurs SET lieu_id = ? WHERE equipement_id IN (SELECT value FROM json_each(?))').run(diff.apres.lieu_id, deplaces);
      db.prepare('UPDATE controles SET lieu_id = ? WHERE equipement_id IN (SELECT value FROM json_each(?))').run(diff.apres.lieu_id, deplaces);
    }
    logAudit(user.id, diff.apres.is_active === 1 ? 'equipement.reactivate' : 'equipement.update', 'equipement', id, details, channel, entiteId);
  })();
  return get(user, id);
}

function deactivate(user, id, motif, channel = 'api') {
  gestion(user);
  const e = load(user, id);
  if (!e.is_active) throw new AppError(409, 'CANCELLED');
  const sous = getDb().prepare('SELECT COUNT(*) AS n FROM equipements WHERE parent_id = ? AND is_active = 1').get(id).n;
  if (sous) throw new AppError(409, 'EQUIPEMENT_ENFANTS', [String(sous)]);
  getDb().prepare("UPDATE equipements SET is_active = 0, motif_desactivation = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?")
    .run(motif, user.id, id);
  logAudit(user.id, 'equipement.deactivate', 'equipement', id, { code: e.code, motif }, channel, e.entite_id);
  return get(user, id);
}

/** Résumé de la désactivation pour le MCP (deux appels). */
function resumeDesactivation(user, id, motif) {
  gestion(user);
  const e = load(user, id);
  if (!e.is_active) throw new AppError(409, 'CANCELLED');
  return { action: 'deactivate_equipement', equipement: { id: e.id, code: e.code, nom_fr: e.nom_fr, nom_nl: e.nom_nl, lieu: e.lieu_code }, motif };
}

/* ---------- Photo (règle 7) ---------- */

function photoPath(name) {
  if (!PHOTO_NAME.test(name)) throw new AppError(500, 'INTERNAL');
  const p = path.resolve(PHOTOS_DIR, name);
  if (path.dirname(p) !== path.resolve(PHOTOS_DIR)) throw new AppError(500, 'INTERNAL');
  return p;
}
function eraseFile(name) {
  if (!name) return;
  try { fs.unlinkSync(photoPath(name)); } catch (err) { if (err.code !== 'ENOENT') throw err; }
}

/** Contrôle préalable au dépôt, avant la lecture du fichier : droit, module, cloison, équipement actif. */
function peutDeposerPhoto(user, id) {
  gestion(user);
  if (!load(user, id).is_active) throw new AppError(409, 'CANCELLED');
}

function setPhoto(user, id, buf, announced, channel = 'api') {
  peutDeposerPhoto(user, id);
  if (!Buffer.isBuffer(buf) || !buf.length) throw new AppError(400, 'FILE_MISSING');
  const clean = controler(buf, announced, IMAGES);
  if (clean.error) throw new AppError(400, clean.error);
  fs.mkdirSync(PHOTOS_DIR, { recursive: true });
  const name = `${crypto.randomBytes(16).toString('hex')}.${clean.type === 'image/png' ? 'png' : 'jpg'}`;
  const target = photoPath(name);
  fs.writeFileSync(`${target}.tmp`, clean.data);
  fs.renameSync(`${target}.tmp`, target);
  const old = getDb().prepare('SELECT photo_fichier FROM equipements WHERE id = ?').get(id).photo_fichier;
  getDb().prepare(`UPDATE equipements SET photo_fichier = ?, photo_type = ?, photo_octets = ?, photo_at = datetime('now'),
    updated_by = ?, updated_at = datetime('now') WHERE id = ?`).run(name, clean.type, clean.data.length, user.id, id);
  eraseFile(old);
  logAudit(user.id, old ? 'equipement.photo.replace' : 'equipement.photo.set', 'equipement', id,
    { type: clean.type, octets: clean.data.length, largeur: clean.width, hauteur: clean.height }, channel, user.entiteId);
  return get(user, id);
}

function photoFile(user, id) {
  lecteur(user);
  load(user, id);
  const p = getDb().prepare('SELECT photo_fichier, photo_type FROM equipements WHERE id = ?').get(id);
  if (!p.photo_fichier) throw new AppError(404, 'NO_PHOTO');
  const file = photoPath(p.photo_fichier);
  if (!fs.existsSync(file)) throw new AppError(404, 'NO_PHOTO');
  return { file, type: p.photo_type };
}

/** Suppression réelle : fichier effacé du disque, lien vidé, opération au journal. */
function deletePhoto(user, id, channel = 'api') {
  gestion(user);
  load(user, id);
  const p = getDb().prepare('SELECT photo_fichier FROM equipements WHERE id = ?').get(id);
  if (!p.photo_fichier) throw new AppError(404, 'NO_PHOTO');
  getDb().prepare(`UPDATE equipements SET photo_fichier = NULL, photo_type = NULL, photo_octets = NULL, photo_at = NULL,
    updated_by = ?, updated_at = datetime('now') WHERE id = ?`).run(user.id, id);
  eraseFile(p.photo_fichier);
  logAudit(user.id, 'equipement.photo.delete', 'equipement', id, null, channel, user.entiteId);
  return get(user, id);
}

/** Résumé de l'effacement de la photo pour le MCP (deux appels). */
function resumeSuppressionPhoto(user, id) {
  gestion(user);
  const e = load(user, id);
  if (!e.has_photo) throw new AppError(404, 'NO_PHOTO');
  return { action: 'delete_equipement_photo', equipement: { id: e.id, code: e.code, nom_fr: e.nom_fr, nom_nl: e.nom_nl }, definitif: true };
}

/* ---------- Historique (point 2 ; PAT-02) ---------- */

const EXTRAIT = 80;
const extrait = (t) => (t && t.length > EXTRAIT ? `${t.slice(0, EXTRAIT - 1).trimEnd()}…` : t || '');
const TYPES_HISTORIQUE = ['demande', 'tache'];

/**
 * 0.35.0 (étape 27, point 2 ; PAT-02, DV-240) : historique d'un équipement (lui et ses sous-équipements) ou d'un lieu (lui
 * et tout ce qu'il contient), sur une ligne du temps du plus récent au plus ancien. Deux sortes de lignes aujourd'hui :
 * « demande » (date de dépôt ; numéro, état, priorité, catégorie, lieu, équipement, début de la description, clôture et
 * cause de la panne) et « tache » (date de fin réelle, sinon de début réel, sinon prévue ; travail, état, coût réel
 * d'un prestataire). Les contrôles, relevés et coûts complets s'y ajouteront avec leurs étapes. Filtres : du, au
 * (AAAA-MM-JJ, sur la date de la ligne), type. Réservé au service technique (« demandes:entite ») : ni le demandeur ni
 * l'ouvrier ne voient les demandes des autres. Aucun nom de personne.
 */
function historiqueDe(user, demandeIds, { du, au, type, limit = 200, offset = 0 } = {}) {
  const db = getDb();
  const ids = JSON.stringify(demandeIds);
  const lignes = [];
  if (!type || type === 'demande') {
    for (const d of db.prepare(`SELECT d.id, d.numero, d.etat, d.priorite, d.created_at, d.description, d.lieu_id, l.code AS lieu_code, l.nom_fr AS lieu_nom_fr,
        l.nom_nl AS lieu_nom_nl, c.libelle_fr AS categorie_libelle_fr, c.libelle_nl AS categorie_libelle_nl, d.equipement_id, q.code AS equipement_code,
        q.nom_fr AS equipement_nom_fr, q.nom_nl AS equipement_nom_nl, cp.libelle_fr AS cause_libelle_fr, cp.libelle_nl AS cause_libelle_nl,
        (SELECT MAX(h.created_at) FROM demande_historique h WHERE h.demande_id = d.id AND h.vers_etat = 'cloturee') AS cloturee_le
      FROM demandes d JOIN lieux l ON l.id = d.lieu_id JOIN categories c ON c.id = d.categorie_id LEFT JOIN equipements q ON q.id = d.equipement_id
      LEFT JOIN listes_valeurs cp ON cp.id = d.cause_id WHERE d.id IN (SELECT value FROM json_each(?))`).all(ids)) {
      const { description, ...reste } = d;
      lignes.push({ type: 'demande', date: d.created_at, demande_id: d.id, ...reste, extrait: extrait(description) });
    }
  }
  if (!type || type === 'tache') {
    for (const t of db.prepare(`SELECT t.id, t.demande_id, d.numero, t.titre, t.etat, t.date_prevue, t.debut_reel, t.fin_reelle, t.cout_reel_cents,
        d.lieu_id, l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl, d.equipement_id, q.code AS equipement_code,
        q.nom_fr AS equipement_nom_fr, q.nom_nl AS equipement_nom_nl
      FROM demande_taches t JOIN demandes d ON d.id = t.demande_id JOIN lieux l ON l.id = d.lieu_id LEFT JOIN equipements q ON q.id = d.equipement_id
      WHERE t.demande_id IN (SELECT value FROM json_each(?)) AND t.etat <> 'annulee'`).all(ids)) {
      lignes.push({ type: 'tache', date: t.fin_reelle || t.debut_reel || t.date_prevue || null, tache_id: t.id, ...t });
    }
  }
  const jour = (x) => (x ? String(x).slice(0, 10) : '');
  const gardees = lignes.filter((l) => l.date && (!du || jour(l.date) >= du) && (!au || jour(l.date) <= au))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || (a.type === b.type ? 0 : a.type === 'tache' ? -1 : 1));
  return { rows: gardees.slice(offset, offset + limit), pagination: { total: gardees.length, limit, offset } };
}

function lecteurHistorique(user) {
  entiteActive(user);
  if (!peut(user, 'demandes:entite')) throw new AppError(403, 'FORBIDDEN');
}

/** Historique d'un équipement et de ses sous-équipements. */
function historique(user, id, filtres = {}) {
  lecteurHistorique(user);
  const e = load(user, id);
  const eqs = [e.id, ...descendants(e.id)];
  const demandeIds = getDb().prepare('SELECT id FROM demandes WHERE entite_id = ? AND equipement_id IN (SELECT value FROM json_each(?))')
    .all(e.entite_id, JSON.stringify(eqs)).map((x) => x.id);
  return historiqueDe(user, demandeIds, filtres);
}

/** Historique d'un lieu et de tout ce qu'il contient (même cloison que la fiche du lieu). */
function historiqueLieu(user, lieuId, filtres = {}) {
  lecteurHistorique(user);
  const l = getDb().prepare('SELECT id, entite_id FROM lieux WHERE id = ?').get(lieuId);
  if (!l) throw new AppError(404, 'NOT_FOUND');
  if (l.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  const demandeIds = getDb().prepare('SELECT id FROM demandes WHERE entite_id = ? AND lieu_id IN (SELECT value FROM json_each(?))')
    .all(l.entite_id, JSON.stringify(lieuxSous(lieuId))).map((x) => x.id);
  return historiqueDe(user, demandeIds, filtres);
}

module.exports = {
  TYPES_HISTORIQUE, historique, historiqueLieu,
  CRITICITES, STATUTS, NATURES_LIEU, PROFONDEUR_MAX, list, get, create, update, deactivate, resumeDesactivation,
  peutDeposerPhoto, setPhoto, photoFile, deletePhoto, resumeSuppressionPhoto,
};
