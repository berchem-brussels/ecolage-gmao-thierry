/**
 * Plan pluriannuel d'entretien par bâtiment (cahier des charges PAT-07, exigence PEUT ; manque M-11 de l'audit ; version
 * 0.35.0, étape 27, point 6 ; DV-244).
 *   1. Une action vise un bâtiment actif de l'entité active (un site, un niveau ou un local : 409 PLAN_PAS_BATIMENT) et,
 *      au besoin, un équipement actif de ce bâtiment (409 EQUIPEMENT_HORS_BATIMENT ; inactif : 409 EQUIPEMENT_INVALIDE).
 *      Le bâtiment ne change pas ; l'équipement se change ou se retire. Référence propre à l'entité (PPE-0001…).
 *   2. Année : de l'année en cours (Bruxelles) à neuf ans plus tard, à la création et à chaque changement d'année
 *      (409 ANNEE_PLAN) ; une action d'une année passée reste lisible. L'année initiale est gardée telle quelle.
 *   3. Champs : titre ; description (2000) ; nature, valeur de la liste « nature_action_pluriannuelle » ; coût estimé en
 *      euros entiers TVAC (0 à 99 999 999), facultatif (« à chiffrer ») ; priorité obligatoire, nécessaire (défaut) ou
 *      souhaitable ; état prévue (à la création), budgétée, en cours, réalisée ou reportée.
 *   4. Reporter : donner une année plus tardive à une action prévue ou budgétée la fait passer « reportée », sauf si un
 *      état est donné dans la même modification. Avancer une action ne change pas son état.
 *   5. Abandon (DELETE) avec un motif : état « abandonnee » ; rien ne s'efface. Une action abandonnée ne se modifie plus
 *      (409 CANCELLED) ; donner un autre état la remet en route et efface le motif.
 *   6. Lecture : service technique (« lieux:gerer » ou « demandes:traiter ») ; les ouvriers, chefs d'équipe, demandeurs,
 *      valideurs et lecteurs n'y ont pas accès (montants budgétaires). Écriture : « lieux:gerer » et module Patrimoine
 *      actif (rôle d'abord, module ensuite) ; la lecture reste quand le module est éteint. Cloison : 403 d'une autre entité.
 *   7. Liste : sans les abandonnées, sauf filtre « etat=abandonnee » ; ordre année, priorité (obligatoire d'abord),
 *      code du bâtiment, référence.
 *   8. Synthèse : montants par bâtiment et par année, de l'année en cours à neuf ans plus tard, sans les abandonnées ;
 *      totaux par année, total général, nombre d'actions « à chiffrer » ; mêmes filtres que la liste.
 *   9. Journal : création (référence, bâtiment, équipement, année, titre, nature, coût, priorité), champs changés (avant,
 *      après), abandon (état quitté, motif), remise en route (référence, état).
 * Le MCP lit, résume, crée, modifie et abandonne (en deux temps) ; l'export est un fichier (écart E-17).
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { assertActif } = require('../modules');
const { maintenant } = require('../horloge');
const listes = require('./listes-valeurs');

const LISTE = 'nature_action_pluriannuelle';
const HORIZON = 10;
const PRIORITES = ['obligatoire', 'necessaire', 'souhaitable'];
const ETATS = ['prevue', 'budgetee', 'en_cours', 'realisee', 'reportee', 'abandonnee'];
const COLUMNS = `a.id, a.entite_id, a.reference, a.lieu_id, a.equipement_id, a.annee, a.annee_initiale, a.titre, a.description,
  a.nature_id, a.cout_estime, a.priorite, a.etat, a.motif_abandon, a.created_at, a.updated_at,
  l.code AS batiment_code, l.nom_fr AS batiment_nom_fr, l.nom_nl AS batiment_nom_nl,
  e.code AS equipement_code, e.nom_fr AS equipement_nom_fr, e.nom_nl AS equipement_nom_nl,
  v.code AS nature_code, v.libelle_fr AS nature_libelle_fr, v.libelle_nl AS nature_libelle_nl`;
const FROM = `FROM plan_pluriannuel_actions a JOIN lieux l ON l.id = a.lieu_id
  LEFT JOIN equipements e ON e.id = a.equipement_id LEFT JOIN listes_valeurs v ON v.id = a.nature_id`;

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));

function entiteActive(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  return user.entiteId;
}

/** Règle 6 : service technique. */
function lecteur(user) {
  entiteActive(user);
  if (!['lieux:gerer', 'demandes:traiter'].some((p) => peut(user, p))) throw new AppError(403, 'FORBIDDEN');
}

/** Règle 6 : rôle d'abord, module ensuite. */
function gestion(user) {
  entiteActive(user);
  if (!peut(user, 'lieux:gerer')) throw new AppError(403, 'FORBIDDEN');
  assertActif('patrimoine');
}

/** Année en cours à Bruxelles. */
const anneeCourante = (instant = maintenant()) => Number(instant.toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' }).slice(0, 4));

/** Règle 2. */
function controlerAnnee(annee) {
  const a = anneeCourante();
  if (!Number.isInteger(annee) || annee < a || annee > a + HORIZON - 1) throw new AppError(409, 'ANNEE_PLAN');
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

/** Règle 1 : bâtiment de l'entité ; 404 inconnu, 403 d'une autre entité, 409 si ce n'est pas un bâtiment. */
function batiment(entiteId, lieuId) {
  const l = getDb().prepare('SELECT id, entite_id, nature, is_active FROM lieux WHERE id = ?').get(lieuId);
  if (!l) throw new AppError(404, 'NOT_FOUND');
  if (l.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  if (l.nature !== 'batiment') throw new AppError(409, 'PLAN_PAS_BATIMENT');
  return l;
}

/** Règle 1 : équipement actif de l'entité, dans le bâtiment de l'action. */
function controlerEquipement(entiteId, equipementId, lieuId) {
  const e = getDb().prepare('SELECT id, entite_id, lieu_id, is_active FROM equipements WHERE id = ?').get(equipementId);
  if (!e) throw new AppError(404, 'NOT_FOUND');
  if (e.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  if (!e.is_active) throw new AppError(409, 'EQUIPEMENT_INVALIDE');
  if (batimentDe(e.lieu_id) !== lieuId) throw new AppError(409, 'EQUIPEMENT_HORS_BATIMENT');
}

function texte(t, champ) {
  const v = typeof t === 'string' ? t.trim() : '';
  if (!v) throw new AppError(400, 'VALIDATION', [`${champ}: texte attendu`]);
  return v;
}
const description = (t) => (typeof t === 'string' && t.trim() ? t.trim() : null);

const row = (id) => getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE a.id = ?`).get(id);

/** Action de l'entité active : 404 si elle n'existe pas, 403 d'une autre entité. */
function load(user, id) {
  const a = row(id);
  if (!a) throw new AppError(404, 'NOT_FOUND');
  if (a.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  return a;
}

/** Filtres communs à la liste, à la synthèse et à l'export (règle 7). */
function filtres(user, { lieu_id: lieuId, equipement_id: equipementId, annee, priorite, etat, nature_id: natureId } = {}) {
  const entiteId = user.entiteId;
  const where = ['a.entite_id = ?'];
  const params = [entiteId];
  if (lieuId) {
    const l = getDb().prepare('SELECT entite_id FROM lieux WHERE id = ?').get(lieuId);
    if (!l) throw new AppError(404, 'NOT_FOUND');
    if (l.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
    where.push('a.lieu_id = ?'); params.push(lieuId);
  }
  if (equipementId) {
    const e = getDb().prepare('SELECT entite_id FROM equipements WHERE id = ?').get(equipementId);
    if (!e) throw new AppError(404, 'NOT_FOUND');
    if (e.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
    where.push('a.equipement_id = ?'); params.push(equipementId);
  }
  if (annee) { where.push('a.annee = ?'); params.push(annee); }
  if (priorite) { where.push('a.priorite = ?'); params.push(priorite); }
  if (natureId) { where.push('a.nature_id = ?'); params.push(natureId); }
  if (etat) { where.push('a.etat = ?'); params.push(etat); } else where.push("a.etat <> 'abandonnee'");
  return { clause: `WHERE ${where.join(' AND ')}`, params };
}

function list(user, query = {}) {
  lecteur(user);
  const { limit = 50, offset = 0 } = query;
  const { clause, params } = filtres(user, query);
  const db = getDb();
  const total = db.prepare(`SELECT COUNT(*) AS n ${FROM} ${clause}`).get(...params).n;
  // Règle 7 : année, priorité (obligatoire d'abord), code du bâtiment, référence.
  const rows = db.prepare(`SELECT ${COLUMNS} ${FROM} ${clause}
    ORDER BY a.annee, CASE a.priorite WHEN 'obligatoire' THEN 1 WHEN 'necessaire' THEN 2 ELSE 3 END, l.code, a.reference, a.id LIMIT ? OFFSET ?`).all(...params, limit, offset);
  return { rows, pagination: { total, limit, offset } };
}

function get(user, id) {
  lecteur(user);
  return load(user, id);
}

/** Règle 8 : montants par bâtiment et par année. */
function synthese(user, query = {}) {
  lecteur(user);
  const debut = anneeCourante();
  const annees = Array.from({ length: HORIZON }, (_, k) => debut + k);
  const { clause, params } = filtres(user, { ...query, annee: undefined, etat: query.etat === 'abandonnee' ? undefined : query.etat });
  const rows = getDb().prepare(`SELECT a.lieu_id, a.annee, a.cout_estime, l.code, l.nom_fr, l.nom_nl ${FROM} ${clause}
    AND a.annee BETWEEN ? AND ? ORDER BY l.code, a.lieu_id`).all(...params, debut, debut + HORIZON - 1);
  const vide = () => Object.fromEntries(annees.map((a) => [a, 0]));
  const parBatiment = new Map();
  const totaux = vide();
  let total = 0;
  let aChiffrer = 0;
  for (const r of rows) {
    if (!parBatiment.has(r.lieu_id)) {
      parBatiment.set(r.lieu_id, { lieu_id: r.lieu_id, code: r.code, nom_fr: r.nom_fr, nom_nl: r.nom_nl, montants: vide(), total: 0, a_chiffrer: 0, nombre: 0 });
    }
    const b = parBatiment.get(r.lieu_id);
    b.nombre += 1;
    if (r.cout_estime === null) { b.a_chiffrer += 1; aChiffrer += 1; continue; }
    b.montants[r.annee] += r.cout_estime;
    b.total += r.cout_estime;
    totaux[r.annee] += r.cout_estime;
    total += r.cout_estime;
  }
  return { annees, batiments: [...parBatiment.values()], totaux, total, a_chiffrer: aChiffrer, nombre: rows.length };
}

function prochaineReference(entiteId) {
  const r = getDb().prepare('SELECT MAX(CAST(substr(reference, 5) AS INTEGER)) AS n FROM plan_pluriannuel_actions WHERE entite_id = ?').get(entiteId);
  return `PPE-${String((r.n || 0) + 1).padStart(4, '0')}`;
}

function create(user, data, channel = 'api') {
  gestion(user);
  const entiteId = user.entiteId;
  const titre = texte(data.titre, 'titre');
  const l = batiment(entiteId, data.lieu_id);
  if (!l.is_active) throw new AppError(409, 'CANCELLED');
  controlerAnnee(data.annee);
  const equipementId = data.equipement_id || null;
  if (equipementId) controlerEquipement(entiteId, equipementId, l.id);
  const natureId = data.nature_id ?? null;
  if (natureId !== null) listes.assertUsable(entiteId, LISTE, natureId);
  const cout = data.cout_estime ?? null;
  const priorite = data.priorite || 'necessaire';
  const db = getDb();
  const id = db.transaction(() => {
    const reference = prochaineReference(entiteId);
    const r = db.prepare(`INSERT INTO plan_pluriannuel_actions (entite_id, reference, lieu_id, equipement_id, annee, annee_initiale, titre, description,
      nature_id, cout_estime, priorite, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(entiteId, reference, l.id, equipementId, data.annee, data.annee, titre, description(data.description), natureId, cout, priorite, user.id, user.id);
    logAudit(user.id, 'action_pluriannuelle.create', 'action_pluriannuelle', r.lastInsertRowid, { reference, lieu_id: l.id, equipement_id: equipementId,
      annee: data.annee, titre, nature_valeur_id: natureId, cout_estime: cout, priorite }, channel, entiteId);
    return r.lastInsertRowid;
  })();
  return get(user, id);
}

function update(user, id, data, channel = 'api') {
  gestion(user);
  const a = load(user, id);
  if (a.etat === 'abandonnee' && data.etat === undefined) throw new AppError(409, 'CANCELLED');
  const avant = {};
  const apres = {};
  const change = (k, ancien, nouveau) => { if (ancien !== nouveau) { avant[k] = ancien; apres[k] = nouveau; } };
  if (data.titre !== undefined) change('titre', a.titre, texte(data.titre, 'titre'));
  if (data.description !== undefined) change('description', a.description, description(data.description));
  if (data.nature_id !== undefined) {
    if (data.nature_id !== null) listes.assertUsable(a.entite_id, LISTE, data.nature_id, a.nature_id);
    change('nature_id', a.nature_id, data.nature_id);
  }
  if (data.cout_estime !== undefined) change('cout_estime', a.cout_estime, data.cout_estime);
  if (data.priorite !== undefined) change('priorite', a.priorite, data.priorite);
  if (data.equipement_id !== undefined) {
    if (data.equipement_id !== null && data.equipement_id !== a.equipement_id) controlerEquipement(a.entite_id, data.equipement_id, a.lieu_id);
    change('equipement_id', a.equipement_id, data.equipement_id);
  }
  if (data.annee !== undefined && data.annee !== a.annee) {
    controlerAnnee(data.annee);
    change('annee', a.annee, data.annee);
  }
  // Règle 4 : un report fait passer « reportée » une action prévue ou budgétée, sauf état donné.
  let etat = data.etat;
  if (etat === undefined && 'annee' in apres && apres.annee > a.annee && ['prevue', 'budgetee'].includes(a.etat)) etat = 'reportee';
  if (etat !== undefined) change('etat', a.etat, etat);
  const remise = a.etat === 'abandonnee' && 'etat' in apres;
  if (!Object.keys(apres).length) return get(user, id);
  const db = getDb();
  db.transaction(() => {
    const sets = [];
    const params = [];
    for (const k of ['titre', 'description', 'nature_id', 'cout_estime', 'priorite', 'equipement_id', 'annee', 'etat']) if (k in apres) { sets.push(`${k} = ?`); params.push(apres[k]); }
    if (remise) sets.push('motif_abandon = NULL');
    sets.push('updated_by = ?', "updated_at = datetime('now')");
    db.prepare(`UPDATE plan_pluriannuel_actions SET ${sets.join(', ')} WHERE id = ?`).run(...params, user.id, id);
    const lisible = (o) => {
      const x = { ...o };
      if ('nature_id' in x) { x.nature_valeur_id = x.nature_id; delete x.nature_id; }
      return x;
    };
    if (remise) {
      logAudit(user.id, 'action_pluriannuelle.reactivate', 'action_pluriannuelle', id, { reference: a.reference, etat: apres.etat }, channel, a.entite_id);
      delete avant.etat; delete apres.etat;
    }
    if (Object.keys(apres).length) logAudit(user.id, 'action_pluriannuelle.update', 'action_pluriannuelle', id, { avant: lisible(avant), apres: lisible(apres) }, channel, a.entite_id);
  })();
  return get(user, id);
}

/** Règle 5 : résumé de l'abandon pour le MCP (deux appels). */
function resumeAbandon(user, id, motif) {
  gestion(user);
  const a = load(user, id);
  if (a.etat === 'abandonnee') throw new AppError(409, 'CANCELLED');
  return { action: 'deactivate_action_pluriannuelle', action_pluriannuelle: { id: a.id, reference: a.reference, titre: a.titre, batiment: a.batiment_code, annee: a.annee },
    motif, effet: 'abandonnée : sortie des totaux et de l’export, gardée et lisible avec le filtre « abandonnée », remise en route possible' };
}

function deactivate(user, id, motif, channel = 'api') {
  resumeAbandon(user, id, motif);
  const m = typeof motif === 'string' ? motif.trim() : '';
  if (!m) throw new AppError(400, 'VALIDATION');
  const a = row(id);
  getDb().prepare("UPDATE plan_pluriannuel_actions SET etat = 'abandonnee', motif_abandon = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(m, user.id, id);
  logAudit(user.id, 'action_pluriannuelle.deactivate', 'action_pluriannuelle', id, { etat: a.etat, motif_abandon: m }, channel, a.entite_id);
  return get(user, id);
}

module.exports = { LISTE, HORIZON, PRIORITES, ETATS, anneeCourante, list, get, synthese, create, update, resumeAbandon, deactivate };
