/**
 * Types de contrôle réglementaire (cahier des charges CTL-01, CTL-05 ; standard, section 16.3 ; version 0.37.0, étape 30).
 *   1. Un type par entité : code unique, famille (config/types-controle.json), libellés FR et NL. Aucune règle légale dans le
 *      code : texte, article, fréquence, organisme agréé et date d'effet sont des données.
 *   2. Versions : tout changement du texte, de l'article, de la fréquence, de l'organisme, de la précision ou de la source
 *      crée une version numérotée ; une version ne se modifie ni ne s'efface. Sa date d'effet n'est pas avant celle de la
 *      version précédente (409 TYPE_CONTROLE_DATE) ; elle peut être à venir. Date vide : première version, sans date connue.
 *   3. Version applicable un jour donné (versionAu) : la plus récente dont la date d'effet est atteinte ; à une date passée,
 *      celle de l'époque. Rien d'applicable (toutes à venir) : null.
 *   4. Fréquence : nombre et unité ensemble, ou aucun des deux (le texte n'en fixe pas : 409 TYPE_CONTROLE_FREQUENCE sinon).
 *   5. Relecture (noterRelecture) : « lue à la source le » (verifiee_le) et « validée par le conseiller en prévention le »
 *      (validee_le) se notent sur une version, jour passé ou aujourd'hui (409 TYPE_CONTROLE_JOUR_FUTUR), se retirent (null)
 *      et ne passent jamais à la version suivante. Le nom du conseiller n'est pas demandé ; la personne qui note est au journal.
 *   6. Désactivation motivée, remise en route ; rien ne s'efface. Un type inactif ne se modifie pas (409 CANCELLED).
 *   7. Lecture : « controles:regler » ou « demandes:traiter ». Écriture : « controles:regler » (responsable), puis module
 *      Contrôles actif. Cloison : 403 d'une autre entité.
 *   8. Liste livrée (seedEntite) : posée dans chaque entité par la migration et à sa création ; jamais remplacée ensuite.
 * Le MCP passe par les mêmes fonctions.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit, changements } = require('../audit');
const { rolesWith } = require('../roles');
const { assertActif } = require('../modules');
const { maintenant } = require('../horloge');
const CATALOGUE = require('../../config/types-controle.json');

const FAMILLES = CATALOGUE.familles.map((f) => f.code);
const CHAMPS_VERSION = ['date_effet', 'texte_fr', 'texte_nl', 'article', 'source_url', 'frequence_nombre', 'frequence_unite',
  'organisme_agree', 'precision_fr', 'precision_nl', 'verifiee_le'];
const COLUMNS = 'id, entite_id, code, famille, libelle_fr, libelle_nl, is_active, motif_desactivation, created_at, updated_at';

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const jourBruxelles = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(maintenant());
const texte = (t) => (typeof t === 'string' && t.trim() ? t.trim() : null);

function lecteur(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!['controles:regler', 'demandes:traiter'].some((p) => peut(user, p))) throw new AppError(403, 'FORBIDDEN');
}
function gestion(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!peut(user, 'controles:regler')) throw new AppError(403, 'FORBIDDEN');
  assertActif('controles');
}
function load(user, id) {
  const x = getDb().prepare(`SELECT ${COLUMNS} FROM types_controle WHERE id = ?`).get(id);
  if (!x) throw new AppError(404, 'NOT_FOUND');
  if (x.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  return x;
}
const versionsDe = (typeId) => getDb().prepare(`SELECT id, type_id, numero, date_effet, texte_fr, texte_nl, article, source_url, frequence_nombre, frequence_unite,
  organisme_agree, precision_fr, precision_nl, verifiee_le, validee_le, created_at FROM types_controle_versions WHERE type_id = ? ORDER BY numero`).all(typeId);

/** Règle 3 : versions dans l'ordre de leur numéro (les dates d'effet ne reculent jamais, règle 2). */
function versionAu(versions, jour) {
  return versions.filter((v) => !v.date_effet || v.date_effet <= jour).pop() || null;
}

function avecVersion(x, versions, jour) {
  const suivante = versions.find((v) => v.date_effet && v.date_effet > jour);
  return { ...x, version: versionAu(versions, jour), prochaine_version_le: suivante ? suivante.date_effet : null };
}

function list(user, { limit = 50, offset = 0, q, famille, is_active: actif, a_verifier: aVerifier, a_valider: aValider } = {}) {
  lecteur(user);
  const jour = jourBruxelles();
  const net = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const cherche = net(q).trim();
  const lignes = getDb().prepare(`SELECT ${COLUMNS} FROM types_controle WHERE entite_id = ? AND is_active = ?`).all(user.entiteId, actif ?? 1)
    .map((x) => avecVersion(x, versionsDe(x.id), jour))
    .filter((x) => (!famille || x.famille === famille)
      && (aVerifier === undefined || (!(x.version && x.version.verifiee_le)) === (aVerifier === 1))
      && (aValider === undefined || (!(x.version && x.version.validee_le)) === (aValider === 1))
      && (!cherche || [x.code, x.libelle_fr, x.libelle_nl, x.version && x.version.texte_fr, x.version && x.version.texte_nl].some((s) => net(s).includes(cherche))))
    .sort((a, b) => FAMILLES.indexOf(a.famille) - FAMILLES.indexOf(b.famille) || a.code.localeCompare(b.code));
  return { rows: lignes.slice(offset, offset + limit), pagination: { total: lignes.length, limit, offset } };
}

/** Fiche avec toutes ses versions, la plus récente d'abord ; « le » : version applicable ce jour-là (aujourd'hui sinon). */
function get(user, id, { le } = {}) {
  lecteur(user);
  const versions = versionsDe(id);
  return { ...avecVersion(load(user, id), versions, le || jourBruxelles()), versions: [...versions].reverse() };
}

/** Règles 2, 4 et 5 : champs d'une version, contrôlés. */
function versionNette(data) {
  const v = {
    date_effet: data.date_effet || null, texte_fr: texte(data.texte_fr), texte_nl: texte(data.texte_nl), article: texte(data.article),
    source_url: texte(data.source_url), frequence_nombre: data.frequence_nombre ?? null, frequence_unite: data.frequence_unite ?? null,
    organisme_agree: data.organisme_agree ?? 0, precision_fr: texte(data.precision_fr), precision_nl: texte(data.precision_nl), verifiee_le: data.verifiee_le || null,
  };
  if (!v.texte_fr || !v.texte_nl) throw new AppError(400, 'VALIDATION', ['texte_fr, texte_nl']);
  if (!v.precision_fr !== !v.precision_nl) throw new AppError(400, 'VALIDATION', ['precision_fr, precision_nl']);
  if ((v.frequence_nombre === null) !== (v.frequence_unite === null)) throw new AppError(409, 'TYPE_CONTROLE_FREQUENCE');
  if (v.verifiee_le && v.verifiee_le > jourBruxelles()) throw new AppError(409, 'TYPE_CONTROLE_JOUR_FUTUR');
  return v;
}

function ecrireVersion(db, typeId, numero, v, userId) {
  db.prepare(`INSERT INTO types_controle_versions (type_id, numero, date_effet, texte_fr, texte_nl, article, source_url, frequence_nombre,
    frequence_unite, organisme_agree, precision_fr, precision_nl, verifiee_le, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(typeId, numero, ...CHAMPS_VERSION.map((k) => v[k]), userId);
}

function create(user, data, channel = 'api') {
  gestion(user);
  const v = versionNette(data);
  const db = getDb();
  if (db.prepare('SELECT 1 FROM types_controle WHERE entite_id = ? AND code = ?').get(user.entiteId, data.code)) throw new AppError(409, 'TYPE_CONTROLE_DUPLICATE');
  const id = db.transaction(() => {
    const r = db.prepare('INSERT INTO types_controle (entite_id, code, famille, libelle_fr, libelle_nl, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(user.entiteId, data.code, data.famille, data.libelle_fr.trim(), data.libelle_nl.trim(), user.id, user.id);
    ecrireVersion(db, r.lastInsertRowid, 1, v, user.id);
    logAudit(user.id, 'type_controle.create', 'type_controle', r.lastInsertRowid, { code: data.code, famille: data.famille, libelle_fr: data.libelle_fr.trim(),
      article: v.article, frequence_nombre: v.frequence_nombre, frequence_unite: v.frequence_unite, date_effet: v.date_effet }, channel, user.entiteId);
    return r.lastInsertRowid;
  })();
  return get(user, id);
}

/** Règles 1 et 6 : libellés, famille, remise en route ; les données légales passent par une version. */
function update(user, id, data, channel = 'api') {
  gestion(user);
  const x = load(user, id);
  if (!x.is_active && data.is_active !== 1) throw new AppError(409, 'CANCELLED');
  const net = { ...data };
  for (const k of ['libelle_fr', 'libelle_nl']) if (net[k] !== undefined) net[k] = net[k].trim();
  const diff = changements('types_controle', id, net);
  if (!diff) return get(user, id);
  const s = { ...x, ...diff.apres };
  getDb().prepare(`UPDATE types_controle SET famille = ?, libelle_fr = ?, libelle_nl = ?, is_active = ?, motif_desactivation = NULL,
    updated_by = ?, updated_at = datetime('now') WHERE id = ?`).run(s.famille, s.libelle_fr, s.libelle_nl, s.is_active, user.id, id);
  logAudit(user.id, diff.apres.is_active === 1 ? 'type_controle.reactivate' : 'type_controle.update', 'type_controle', id, { code: x.code, ...diff }, channel, x.entite_id);
  return get(user, id);
}

/** Règle 2 : version suivante, avec les champs de la précédente qui ne sont pas donnés ; la lecture à la source se redonne. */
function ajouterVersion(user, id, data, channel = 'api') {
  gestion(user);
  const x = load(user, id);
  if (!x.is_active) throw new AppError(409, 'CANCELLED');
  const derniere = versionsDe(id).pop();
  const v = versionNette({ ...derniere, verifiee_le: null, ...data });
  if (derniere.date_effet && v.date_effet < derniere.date_effet) throw new AppError(409, 'TYPE_CONTROLE_DATE');
  const avant = {};
  const apres = {};
  for (const k of CHAMPS_VERSION) if ((derniere[k] ?? null) !== v[k]) { avant[k] = derniere[k] ?? null; apres[k] = v[k]; }
  if (!Object.keys(apres).some((k) => !['date_effet', 'verifiee_le'].includes(k))) throw new AppError(409, 'TYPE_CONTROLE_IDENTIQUE');
  const db = getDb();
  db.transaction(() => {
    ecrireVersion(db, id, derniere.numero + 1, v, user.id);
    logAudit(user.id, 'type_controle.version', 'type_controle', id, { code: x.code, version: derniere.numero + 1, avant, apres }, channel, x.entite_id);
  })();
  return get(user, id);
}

/** Règle 5 : lecture à la source et validation du conseiller en prévention, notées ou retirées sur une version. */
function noterRelecture(user, id, { numero, ...jours }, channel = 'api') {
  gestion(user);
  const x = load(user, id);
  const v = versionsDe(id).find((y) => y.numero === numero);
  if (!v) throw new AppError(404, 'NOT_FOUND');
  const avant = {};
  const apres = {};
  for (const k of ['verifiee_le', 'validee_le']) {
    if (jours[k] === undefined || jours[k] === v[k]) continue;
    if (jours[k] && jours[k] > jourBruxelles()) throw new AppError(409, 'TYPE_CONTROLE_JOUR_FUTUR');
    avant[k] = v[k];
    apres[k] = jours[k];
  }
  if (Object.keys(apres).length) {
    const f = { ...v, ...apres };
    getDb().prepare('UPDATE types_controle_versions SET verifiee_le = ?, validee_le = ? WHERE id = ?').run(f.verifiee_le, f.validee_le, v.id);
    logAudit(user.id, 'type_controle.relecture', 'type_controle', id, { code: x.code, version: numero, avant, apres }, channel, x.entite_id);
  }
  return get(user, id);
}

function resumeDesactivation(user, id, motif) {
  gestion(user);
  const x = load(user, id);
  if (!x.is_active) throw new AppError(409, 'CANCELLED');
  return { action: 'deactivate_type_controle', type_controle: { id: x.id, code: x.code, libelle_fr: x.libelle_fr, libelle_nl: x.libelle_nl }, motif,
    effet: 'désactivé : plus proposé pour un contrôle nouveau ; versions et contrôles déjà notés gardés ; remise en route possible' };
}

function deactivate(user, id, motif, channel = 'api') {
  resumeDesactivation(user, id, motif);
  const m = texte(motif);
  if (!m) throw new AppError(400, 'VALIDATION');
  const x = load(user, id);
  getDb().prepare("UPDATE types_controle SET is_active = 0, motif_desactivation = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(m, user.id, id);
  logAudit(user.id, 'type_controle.deactivate', 'type_controle', id, { code: x.code, motif: m }, channel, x.entite_id);
  return get(user, id);
}

/** Règle 8 : types livrés qui manquent dans une entité ; rend leur nombre. */
function seedEntite(entiteId, db = getDb()) {
  let n = 0;
  for (const x of CATALOGUE.types) {
    if (db.prepare('SELECT 1 FROM types_controle WHERE entite_id = ? AND code = ?').get(entiteId, x.code)) continue;
    const r = db.prepare('INSERT INTO types_controle (entite_id, code, famille, libelle_fr, libelle_nl) VALUES (?, ?, ?, ?, ?)')
      .run(entiteId, x.code, x.famille, x.libelle_fr, x.libelle_nl);
    ecrireVersion(db, r.lastInsertRowid, 1, x, null);
    n += 1;
  }
  return n;
}

module.exports = { list, get, create, update, ajouterVersion, noterRelecture, resumeDesactivation, deactivate, seedEntite, versionAu, FAMILLES, CATALOGUE };
