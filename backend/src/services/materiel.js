/**
 * Matériel prêtable (cahier des charges MAT-01, MAT-02, MAT-08 ; version 0.30.0, étape 25, points 1 et 2).
 *   1. Catalogue par entité (MAT-01) : un article a un code (unique dans l'entité), un nom FR et NL, une description et
 *      des conditions de prêt (FR et NL, les deux ou aucune), un lieu de stockage (lieu actif de l'entité, facultatif),
 *      une photo (JPEG ou PNG, comme celle d'un lieu), un temps de préparation et un temps de retour (heures, 0 à 336).
 *      Il est suivi en quantité (chaises : quantité totale) ou à l'unité (sono : chaque unité a son numéro, unique dans
 *      l'article ; la quantité est le nombre d'unités actives). Le mode de suivi ne change plus après la création.
 *   2. Lecture : toute personne qui a un rôle dans l'entité active (elle empruntera) ; un article ou une unité
 *      désactivé n'est lu que par qui gère le matériel. Écriture : « materiel:gerer » (responsable, gestionnaire des
 *      réservations). Cloison : l'entité active seule (SEC-01) ; l'objet d'une autre entité rend 403. Module « materiel »
 *      éteint : 403 MODULE_DISABLED, lecture comprise, après le contrôle du rôle (API-04).
 *   3. Aucune suppression : DELETE désactive avec un motif ; PUT is_active = 1 réactive. Un article ou une unité retenu
 *      par un prêt en attente ou confirmé à venir ne se désactive pas (409 MATERIEL_PRETE). Seule la photo s'efface
 *      réellement (standard v3.2, section 9.1).
 *   4. Disponibilité (MAT-02, point 2) : calculée par le serveur pour une période « AAAA-MM-JJ HH:MM » (heure de
 *      Bruxelles) : quantité de l'article, moins le matériel hors service, moins le plus grand nombre prêté en même
 *      temps sur la période (prêts en attente : quantité demandée ; confirmés : quantité accordée). Chaque prêt occupe
 *      le matériel de son début moins le temps de préparation à sa fin plus le temps de retour ; la période demandée
 *      s'élargit de même. Le calendrier d'un article donne la disponibilité de chaque jour sur 14 jours.
 *   5. Hors service (MAT-08, point 2) : qui gère le matériel met hors service une quantité (ou une unité), avec un
 *      motif et, de préférence, la demande d'intervention de réparation de l'entité (fiche de réparation liée). Le
 *      matériel est exclu de la disponibilité jusqu'à ce que la demande liée passe « Travaux terminés » ou « Clôturée »,
 *      ou qu'il soit remis en service à la main. Une mise hors service qui ferait manquer du matériel à un prêt déjà
 *      accordé est refusée (409 MATERIEL_HS_PRETS, avec les prêts touchés).
 *   6. Journal : article créé, champs changés, désactivé (motif_donne) ; unité ajoutée, corrigée, désactivée ; photo
 *      déposée, remplacée, effacée ; mise hors service et remise en service (quantité, demande liée). Jamais le texte
 *      d'un motif (motif_donne).
 *   7. 0.31.0 (étape 26 ; MAT-05) : barème du manque et du dégât de l'article, en centimes (0 à 1 000 000 €), facultatif ;
 *      le retour d'un prêt chiffre un manque ou un dégât avec lui (services/prets.js). Un prêt « remis » occupe le matériel
 *      sorti (quantité sortie) de sa remise (ou de son début moins la préparation, s'il est plus tôt) jusqu'à sa fin, ou
 *      jusqu'à maintenant s'il est en retard, plus le temps de retour ; un prêt « rendu » ne l'occupe plus (le manquant et
 *      l'abîmé passent hors service au retour). Une unité sortie le dit sur la fiche de l'article (sortie = 1).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getDb, safeBuildUpdate } = require('../database');
const { AppError } = require('../envelope');
const { logAudit, changements } = require('../audit');
const { rolesWith } = require('../roles');
const { assertActif } = require('../modules');
const { PHOTOS_DIR } = require('../config');
const { controler, IMAGES } = require('../fichiers');
const { avecTrace } = require('./trace');

const MODULE = 'materiel';
const COLUMNS = `a.id, a.entite_id, a.code, a.nom_fr, a.nom_nl, a.description_fr, a.description_nl, a.conditions_fr, a.conditions_nl, a.suivi,
  a.quantite_totale, a.lieu_stockage_id, a.preparation_h, a.retour_h, a.bareme_manque_cents, a.bareme_degat_cents, CASE WHEN a.photo_fichier IS NULL THEN 0 ELSE 1 END AS has_photo, a.photo_at,
  a.is_active, a.motif_desactivation, a.is_demo, a.created_by, a.updated_by, a.created_at, a.updated_at,
  l.code AS stockage_code, l.nom_fr AS stockage_nom_fr, l.nom_nl AS stockage_nom_nl`;
const FROM = 'materiel_articles a LEFT JOIN lieux l ON l.id = a.lieu_stockage_id';
const CHAMPS = ['code', 'nom_fr', 'nom_nl', 'description_fr', 'description_nl', 'conditions_fr', 'conditions_nl', 'quantite_totale', 'lieu_stockage_id',
  'preparation_h', 'retour_h', 'bareme_manque_cents', 'bareme_degat_cents'];
const PHOTO_NAME = /^[a-f0-9]{32}\.(jpg|png)$/;
const FIN_REPARATION = ['terminee', 'cloturee'];
const ACTIFS = ['en_attente', 'confirmee', 'remis'];

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const gere = (user) => peut(user, 'materiel:gerer');
const local = (d) => require('./gardes').maintenantLocal(d);

function entiteActive(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  return user.entiteId;
}
/** Règle 2 : lecture, toute personne qui a un rôle dans l'entité active ; puis le module. */
function lecteur(user) {
  entiteActive(user);
  if (!user.roles.length) throw new AppError(403, 'FORBIDDEN');
  assertActif(MODULE);
}
function gestion(user) {
  entiteActive(user);
  if (!gere(user)) throw new AppError(403, 'FORBIDDEN');
  assertActif(MODULE);
}

function charger(user, id) {
  const a = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE a.id = ?`).get(id);
  if (!a) throw new AppError(404, 'NOT_FOUND');
  if (a.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  if (!a.is_active && !gere(user)) throw new AppError(404, 'NOT_FOUND');
  return a;
}

/* ---------- Heures « AAAA-MM-JJ HH:MM » ---------- */

const MOMENT = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01]) ([01]\d|2[0-3]):[0-5]\d$/;
/** Une heure locale reçue : un texte au bon format, jamais un tableau ; sinon 400. */
function momentRecu(v) {
  if (typeof v !== 'string' || !MOMENT.test(v)) throw new AppError(400, 'VALIDATION');
  return v;
}
/**
 * Décale une heure locale de n heures (heure murale). 0.31.0 : type contrôlé ici même, au point où CodeQL signale la
 * confusion de type (deux alertes de la demande de fusion, restées après le contrôle de periodeRecue).
 */
const decalerH = (m, heures) => {
  if (typeof m !== 'string') throw new AppError(400, 'VALIDATION');
  return heures ? require('./reservations').decaler(m.slice(0, 10), m.slice(11, 16), heures * 60) : m;
};

/* ---------- Unités, hors service, quantités ---------- */

const unitesDe = (articleId, toutes = true) => getDb().prepare(`SELECT id, numero, is_active, motif_desactivation, created_at, updated_at FROM materiel_unites
  WHERE article_id = ? AND (is_active = 1 OR ? = 1) ORDER BY is_active DESC, numero`).all(articleId, toutes ? 1 : 0);

/** Règle 5 : mises hors service en cours d'un article (demande liée pas encore « Travaux terminés » ni « Clôturée »). */
function horsServiceEnCours(articleId) {
  return getDb().prepare(`SELECT h.id, h.article_id, h.unite_id, h.quantite, h.demande_id, h.depuis_le, u.numero AS unite_numero, d.numero AS demande_numero, d.etat AS demande_etat,
    h.pret_id, pr.numero AS pret_numero
    FROM materiel_hors_service h LEFT JOIN materiel_unites u ON u.id = h.unite_id LEFT JOIN demandes d ON d.id = h.demande_id LEFT JOIN prets pr ON pr.id = h.pret_id
    WHERE h.article_id = ? AND h.fin_le IS NULL AND (h.demande_id IS NULL OR d.etat NOT IN ('terminee', 'cloturee')) ORDER BY h.depuis_le, h.id`).all(articleId);
}

/** Règle 7 : unités de l'article sorties avec un prêt remis (pas encore rendu). */
const unitesSorties = (articleId) => new Set(getDb().prepare(`SELECT pu.unite_id FROM pret_unites pu JOIN prets p ON p.id = pu.pret_id
  WHERE pu.article_id = ? AND p.etat = 'remis'`).all(articleId).map((x) => x.unite_id));

/** Quantité de l'article : quantité totale, ou nombre d'unités actives. */
function quantiteDe(a) {
  if (a.suivi === 'quantite') return a.quantite_totale;
  return getDb().prepare('SELECT COUNT(*) AS n FROM materiel_unites WHERE article_id = ? AND is_active = 1').get(a.id).n;
}

/** Quantité qu'une ligne de prêt retient : demandée (en attente), accordée (confirmé), sortie (remis). */
function quantiteRetenue(p) {
  if (p.etat === 'remis') return p.quantite_sortie ?? p.quantite_accordee ?? 0;
  if (p.etat === 'confirmee') return p.quantite_accordee ?? p.quantite_demandee;
  return p.quantite_demandee;
}

/** Règles 4 et 7 : lignes des prêts en attente, confirmés ou remis de l'article dont l'occupation chevauche [debut, fin[. */
function occupations(a, debut, fin, sauf = 0, maintenant = new Date()) {
  const rows = getDb().prepare(`SELECT p.id, p.numero, p.etat, p.debut, p.fin, p.remis_le, p.demandeur_id, g.quantite_demandee, g.quantite_accordee, g.quantite_sortie
    FROM pret_lignes g JOIN prets p ON p.id = g.pret_id WHERE g.article_id = ? AND p.etat IN ('en_attente', 'confirmee', 'remis') AND p.id <> ?`).all(a.id, sauf);
  const now = local(maintenant);
  return rows.map((p) => {
    let occDebut = decalerH(p.debut, -a.preparation_h);
    let occFin = decalerH(p.fin, a.retour_h);
    if (p.etat === 'remis') {
      if (p.remis_le && p.remis_le < occDebut) occDebut = p.remis_le;
      if (p.fin < now) occFin = decalerH(now, a.retour_h);
    }
    return { ...p, occ_debut: occDebut, occ_fin: occFin, quantite: quantiteRetenue(p) };
  }).filter((p) => p.quantite > 0 && p.occ_debut < fin && p.occ_fin > debut);
}

/** Plus grand nombre prêté en même temps sur [debut, fin[ (balayage des débuts et des fins). */
function pointe(occ, debut, fin) {
  const evts = [];
  for (const o of occ) {
    evts.push([o.occ_debut < debut ? debut : o.occ_debut, o.quantite]);
    evts.push([o.occ_fin > fin ? fin : o.occ_fin, -o.quantite]);
  }
  evts.sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] - y[1]));
  let n = 0;
  let max = 0;
  for (const [, q] of evts) { n += q; if (n > max) max = n; }
  return max;
}

/**
 * Règle 4 (MAT-02) : disponibilité d'un article sur une période. marges : la période s'élargit du temps de préparation
 * et de retour de l'article (demande de prêt) ; sans marges : la période telle quelle (calendrier).
 */
function calculer(a, debut, fin, { sauf = 0, marges = true } = {}) {
  const d = marges ? decalerH(debut, -a.preparation_h) : debut;
  const f = marges ? decalerH(fin, a.retour_h) : fin;
  const total = quantiteDe(a);
  const hs = horsServiceEnCours(a.id).reduce((n, h) => n + h.quantite, 0);
  const occ = occupations(a, d, f, sauf);
  const prete = pointe(occ, d, f);
  return { total, hors_service: hs, prete, disponible: Math.max(0, total - hs - prete), prets: occ };
}

/* ---------- Fiche ---------- */

function fiche(user, a, { periode = null } = {}) {
  const hs = horsServiceEnCours(a.id);
  const total = quantiteDe(a);
  const horsService = hs.reduce((n, h) => n + h.quantite, 0);
  const out = {
    ...avecTrace(user, a),
    stockage: a.lieu_stockage_id ? { id: a.lieu_stockage_id, code: a.stockage_code, nom_fr: a.stockage_nom_fr, nom_nl: a.stockage_nom_nl } : null,
    quantite: total, hors_service: horsService, en_service: Math.max(0, total - horsService),
    unites: a.suivi === 'unite' ? unitesDe(a.id, gere(user)).map((u) => ({ ...u, hors_service: hs.some((h) => h.unite_id === u.id) ? 1 : 0,
      sortie: unitesSorties(a.id).has(u.id) ? 1 : 0 })) : [],
    hors_service_en_cours: gere(user) ? hs : [],
  };
  if (periode) {
    const c = calculer(a, periode.debut, periode.fin);
    out.disponible = c.disponible;
    out.prete = c.prete;
  }
  return out;
}

function normaliser(s) {
  return require('./lieux').normaliser(s);
}

/** Règle 2 : articles de l'entité ; q (code, noms, sans accents), suivi, is_active (qui gère) ; période : disponibilité. */
function list(user, { q, suivi, is_active: actif, debut, fin, limit = 50, offset = 0 } = {}) {
  lecteur(user);
  const periode = periodeRecue(debut, fin);
  const where = ['a.entite_id = ?'];
  const params = [user.entiteId];
  if (!gere(user)) where.push('a.is_active = 1');
  else if (actif !== undefined) { where.push('a.is_active = ?'); params.push(actif); }
  if (suivi) { where.push('a.suivi = ?'); params.push(suivi); }
  const clause = where.join(' AND ');
  let rows = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE ${clause} ORDER BY a.is_active DESC, a.code`).all(...params);
  if (q) {
    const mots = normaliser(q).split(' ').filter(Boolean);
    rows = rows.filter((a) => { const t = normaliser([a.code, a.nom_fr, a.nom_nl, a.stockage_code, a.stockage_nom_fr, a.stockage_nom_nl].join(' ')); return mots.every((m) => t.includes(m)); });
  }
  const total = rows.length;
  return { rows: rows.slice(offset, offset + limit).map((a) => fiche(user, a, { periode })), pagination: { total, limit, offset }, ...(periode ? { periode } : {}) };
}

function get(user, id) {
  lecteur(user);
  return fiche(user, charger(user, id));
}

/** Période d'une recherche de disponibilité : les deux ou aucune, début avant fin. */
function periodeRecue(debut, fin) {
  if (debut === undefined && fin === undefined) return null;
  // Contrôle de type écrit ici, avant tout usage (alerte CodeQL « type confusion » de la demande de fusion de la 0.31.0 :
  // un paramètre répété dans l'adresse arrive en tableau ; momentRecu le refusait déjà, CodeQL ne le voit pas).
  if (typeof debut !== 'string' || typeof fin !== 'string') throw new AppError(400, 'VALIDATION');
  momentRecu(debut); momentRecu(fin);
  if (fin <= debut) throw new AppError(409, 'PERIODE_INVALIDE');
  return { debut, fin };
}

/* ---------- Écriture du catalogue ---------- */

function nettoyer(data) {
  const out = {};
  for (const k of CHAMPS) {
    if (data[k] === undefined) continue;
    const v = typeof data[k] === 'string' ? data[k].trim() : data[k];
    out[k] = v === '' ? null : v;
  }
  return out;
}

/** Règle 1 : textes dans les deux langues ou dans aucune ; lieu de stockage actif de l'entité ; code libre. */
function controlerFiche(entiteId, f, id = 0) {
  if (!f.description_fr !== !f.description_nl || !f.conditions_fr !== !f.conditions_nl) throw new AppError(409, 'MATERIEL_TEXTES_LANGUES');
  if (f.lieu_stockage_id) {
    const l = getDb().prepare('SELECT entite_id, is_active FROM lieux WHERE id = ?').get(f.lieu_stockage_id);
    if (!l || l.entite_id !== entiteId || !l.is_active) throw new AppError(409, 'MATERIEL_LIEU_INVALIDE');
  }
  if (getDb().prepare('SELECT 1 FROM materiel_articles WHERE entite_id = ? AND code = ? AND id <> ?').get(entiteId, f.code, id)) throw new AppError(409, 'MATERIEL_CODE_PRIS');
}

function create(user, data, channel = 'api') {
  gestion(user);
  const entiteId = user.entiteId;
  const v = nettoyer(data);
  const suivi = data.suivi;
  if (suivi === 'quantite' && !v.quantite_totale) throw new AppError(409, 'MATERIEL_QUANTITE');
  if (suivi === 'unite' && v.quantite_totale) throw new AppError(409, 'MATERIEL_QUANTITE');
  const numeros = suivi === 'unite' ? [...new Set((data.unites || []).map((n) => String(n).trim()).filter(Boolean))] : [];
  if (suivi === 'quantite' && (data.unites || []).length) throw new AppError(409, 'MATERIEL_QUANTITE');
  const f = { description_fr: null, description_nl: null, conditions_fr: null, conditions_nl: null, lieu_stockage_id: null, preparation_h: 0, retour_h: 0, quantite_totale: null,
    bareme_manque_cents: null, bareme_degat_cents: null, ...v };
  controlerFiche(entiteId, f);
  const db = getDb();
  const id = db.transaction(() => {
    const r = db.prepare(`INSERT INTO materiel_articles (entite_id, code, nom_fr, nom_nl, description_fr, description_nl, conditions_fr, conditions_nl, suivi,
      quantite_totale, lieu_stockage_id, preparation_h, retour_h, bareme_manque_cents, bareme_degat_cents, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(entiteId, f.code, f.nom_fr, f.nom_nl, f.description_fr, f.description_nl, f.conditions_fr, f.conditions_nl, suivi,
        suivi === 'quantite' ? f.quantite_totale : null, f.lieu_stockage_id, f.preparation_h, f.retour_h, f.bareme_manque_cents, f.bareme_degat_cents, user.id, user.id);
    const nouveau = r.lastInsertRowid;
    for (const n of numeros) db.prepare('INSERT INTO materiel_unites (entite_id, article_id, numero, created_by, updated_by) VALUES (?, ?, ?, ?, ?)').run(entiteId, nouveau, n, user.id, user.id);
    logAudit(user.id, 'materiel.create', 'materiel_article', nouveau, { code: f.code, suivi, quantite: suivi === 'quantite' ? f.quantite_totale : numeros.length,
      lieu_stockage_id: f.lieu_stockage_id }, channel, entiteId);
    return nouveau;
  })();
  return get(user, id);
}

/** Règle 3 : prêts en attente ou confirmés pas encore finis, et prêts remis (matériel dehors), qui retiennent l'article. */
function pretsAVenir(articleId, maintenant = new Date()) {
  return getDb().prepare(`SELECT p.id, p.numero, p.debut, p.fin, p.etat, g.quantite_demandee, g.quantite_accordee, g.quantite_sortie FROM pret_lignes g
    JOIN prets p ON p.id = g.pret_id WHERE g.article_id = ? AND ((p.etat IN ('en_attente', 'confirmee') AND p.fin > ?) OR p.etat = 'remis') ORDER BY p.debut`)
    .all(articleId, local(maintenant));
}

/**
 * Règle 1 : une quantité totale qui ferait manquer du matériel à un prêt à venir est refusée (MATERIEL_PRETS_DEPASSES).
 * Contrôle simple et prudent : la nouvelle quantité, moins le hors service, couvre la pointe de chaque prêt à venir.
 */
function controlerQuantite(a, nouvelle) {
  const hs = horsServiceEnCours(a.id).reduce((n, h) => n + h.quantite, 0);
  const touches = pretsAVenir(a.id).filter((p) => {
    const occ = occupations(a, decalerH(p.debut, -a.preparation_h), decalerH(p.fin, a.retour_h));
    return pointe(occ, decalerH(p.debut, -a.preparation_h), decalerH(p.fin, a.retour_h)) > nouvelle - hs;
  });
  if (touches.length) throw new AppError(409, 'MATERIEL_PRETS_DEPASSES', { prets: touches.map((p) => p.numero) });
}

function update(user, id, data, channel = 'api') {
  gestion(user);
  const a = charger(user, id);
  if (data.suivi !== undefined && data.suivi !== a.suivi) throw new AppError(409, 'MATERIEL_SUIVI_FIXE');
  const v = nettoyer(data);
  if (a.suivi === 'unite' && v.quantite_totale) throw new AppError(409, 'MATERIEL_QUANTITE');
  if (a.suivi === 'quantite' && 'quantite_totale' in v && !v.quantite_totale) throw new AppError(409, 'MATERIEL_QUANTITE');
  if (data.is_active === 1) v.is_active = 1;
  const brut = getDb().prepare('SELECT * FROM materiel_articles WHERE id = ?').get(id);
  controlerFiche(a.entite_id, { ...brut, ...v }, id);
  if (v.quantite_totale && v.quantite_totale < a.quantite_totale) controlerQuantite(a, v.quantite_totale);
  const db = getDb();
  db.transaction(() => {
    const diff = changements('materiel_articles', id, v);
    if (!diff) return;
    const { sets, params } = safeBuildUpdate(diff.apres, ['id']);
    if (diff.apres.is_active === 1) sets.push('motif_desactivation = NULL');
    db.prepare(`UPDATE materiel_articles SET ${sets.join(', ')}, updated_by = ?, updated_at = datetime('now') WHERE id = ?`).run(...params, user.id, id);
    // Textes libres : seule leur présence va au journal (règle 6).
    const masque = (o) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, /^(description|conditions)_/.test(k) ? (x ? 1 : 0) : x]));
    logAudit(user.id, 'materiel.update', 'materiel_article', id, { avant: masque(diff.avant), apres: masque(diff.apres) }, channel, a.entite_id);
  })();
  return get(user, id);
}

function controlerDesactivation(user, id) {
  const a = charger(user, id);
  if (!a.is_active) throw new AppError(409, 'CANCELLED');
  const prets = pretsAVenir(id);
  if (prets.length) throw new AppError(409, 'MATERIEL_PRETE', { prets: prets.map((p) => p.numero) });
  return a;
}

function deactivate(user, id, motif, channel = 'api') {
  gestion(user);
  const a = controlerDesactivation(user, id);
  getDb().prepare("UPDATE materiel_articles SET is_active = 0, motif_desactivation = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(motif.trim(), user.id, id);
  logAudit(user.id, 'materiel.deactivate', 'materiel_article', id, { code: a.code, motif_donne: 1 }, channel, a.entite_id);
  return get(user, id);
}

function resumeDesactivation(user, id, motif) {
  gestion(user);
  const a = controlerDesactivation(user, id);
  return { action: 'deactivate_materiel', article: { id: a.id, code: a.code, nom: a.nom_fr }, motif };
}

/* ---------- Unités (article suivi à l'unité) ---------- */

function chargerUnite(user, id) {
  const u = getDb().prepare('SELECT id, entite_id, article_id, numero, is_active FROM materiel_unites WHERE id = ?').get(id);
  if (!u) throw new AppError(404, 'NOT_FOUND');
  if (u.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  return u;
}
function numeroUnite(articleId, numero, sauf = 0) {
  const n = String(numero || '').trim();
  if (!n || n.length > 30) throw new AppError(400, 'VALIDATION');
  if (getDb().prepare('SELECT 1 FROM materiel_unites WHERE article_id = ? AND numero = ? AND id <> ?').get(articleId, n, sauf)) throw new AppError(409, 'MATERIEL_UNITE_PRISE');
  return n;
}

function ajouterUnite(user, articleId, numero, channel = 'api') {
  gestion(user);
  const a = charger(user, articleId);
  if (a.suivi !== 'unite') throw new AppError(409, 'MATERIEL_SUIVI_QUANTITE');
  if (!a.is_active) throw new AppError(409, 'MATERIEL_INACTIF');
  const n = numeroUnite(articleId, numero);
  const r = getDb().prepare('INSERT INTO materiel_unites (entite_id, article_id, numero, created_by, updated_by) VALUES (?, ?, ?, ?, ?)').run(a.entite_id, articleId, n, user.id, user.id);
  logAudit(user.id, 'materiel.unite.create', 'materiel_unite', r.lastInsertRowid, { article_id: articleId, numero: n }, channel, a.entite_id);
  return get(user, articleId);
}

function modifierUnite(user, id, { numero, is_active: actif }, channel = 'api') {
  gestion(user);
  const u = chargerUnite(user, id);
  const sets = [];
  const params = [];
  const details = { article_id: u.article_id };
  if (numero !== undefined) {
    const n = numeroUnite(u.article_id, numero, id);
    if (n !== u.numero) { sets.push('numero = ?'); params.push(n); details.avant = u.numero; details.numero = n; }
  }
  if (actif === 1 && !u.is_active) { sets.push('is_active = 1', 'motif_desactivation = NULL'); details.reactivee = 1; }
  if (sets.length) {
    getDb().prepare(`UPDATE materiel_unites SET ${sets.join(', ')}, updated_by = ?, updated_at = datetime('now') WHERE id = ?`).run(...params, user.id, id);
    logAudit(user.id, 'materiel.unite.update', 'materiel_unite', id, details, channel, u.entite_id);
  }
  return get(user, u.article_id);
}

function controlerDesactivationUnite(user, id) {
  const u = chargerUnite(user, id);
  if (!u.is_active) throw new AppError(409, 'CANCELLED');
  const a = charger(user, u.article_id);
  // Une unité de moins : les prêts à venir doivent rester couverts (règle 3).
  controlerQuantite(a, quantiteDe(a) - 1);
  return u;
}

function desactiverUnite(user, id, motif, channel = 'api') {
  gestion(user);
  const u = controlerDesactivationUnite(user, id);
  getDb().prepare("UPDATE materiel_unites SET is_active = 0, motif_desactivation = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(motif.trim(), user.id, id);
  logAudit(user.id, 'materiel.unite.deactivate', 'materiel_unite', id, { article_id: u.article_id, numero: u.numero, motif_donne: 1 }, channel, u.entite_id);
  return get(user, u.article_id);
}

function resumeDesactivationUnite(user, id, motif) {
  gestion(user);
  const u = controlerDesactivationUnite(user, id);
  return { action: 'deactivate_unite_materiel', unite: { id: u.id, numero: u.numero, article_id: u.article_id }, motif };
}

/* ---------- Photo (règle 1, comme celle d'un lieu) ---------- */

function photoPath(name) {
  if (!PHOTO_NAME.test(name)) throw new AppError(500, 'INTERNAL');
  const p = path.resolve(PHOTOS_DIR, name);
  if (path.dirname(p) !== path.resolve(PHOTOS_DIR)) throw new AppError(500, 'INTERNAL');
  return p;
}
function effacerFichier(name) {
  if (!name) return;
  try { fs.unlinkSync(photoPath(name)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
}

/** Contrôle préalable au dépôt, avant la lecture du fichier : droit, module, cloison, article actif. */
function peutDeposerPhoto(user, id) {
  gestion(user);
  const a = charger(user, id);
  if (!a.is_active) throw new AppError(409, 'MATERIEL_INACTIF');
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
  const old = getDb().prepare('SELECT photo_fichier FROM materiel_articles WHERE id = ?').get(id).photo_fichier;
  getDb().prepare(`UPDATE materiel_articles SET photo_fichier = ?, photo_type = ?, photo_octets = ?, photo_at = datetime('now'), updated_by = ?, updated_at = datetime('now')
    WHERE id = ?`).run(name, clean.type, clean.data.length, user.id, id);
  effacerFichier(old);
  logAudit(user.id, old ? 'materiel.photo.replace' : 'materiel.photo.set', 'materiel_article', id, { type: clean.type, octets: clean.data.length }, channel, user.entiteId);
  return get(user, id);
}

function photoFile(user, id) {
  lecteur(user);
  charger(user, id);
  const p = getDb().prepare('SELECT photo_fichier, photo_type FROM materiel_articles WHERE id = ?').get(id);
  if (!p.photo_fichier) throw new AppError(404, 'NO_PHOTO');
  const file = photoPath(p.photo_fichier);
  if (!fs.existsSync(file)) throw new AppError(404, 'NO_PHOTO');
  return { file, type: p.photo_type };
}

function deletePhoto(user, id, channel = 'api') {
  gestion(user);
  charger(user, id);
  const p = getDb().prepare('SELECT photo_fichier FROM materiel_articles WHERE id = ?').get(id);
  if (!p.photo_fichier) throw new AppError(404, 'NO_PHOTO');
  getDb().prepare("UPDATE materiel_articles SET photo_fichier = NULL, photo_type = NULL, photo_octets = NULL, photo_at = NULL, updated_by = ?, updated_at = datetime('now') WHERE id = ?")
    .run(user.id, id);
  effacerFichier(p.photo_fichier);
  logAudit(user.id, 'materiel.photo.delete', 'materiel_article', id, null, channel, user.entiteId);
  return get(user, id);
}

/* ---------- Disponibilité (règle 4, MAT-02) ---------- */

/** Disponibilité d'un article sur une période ; les prêts qui l'occupent ne sont détaillés qu'à qui gère le matériel. */
function disponibilite(user, id, { debut, fin }) {
  lecteur(user);
  const a = charger(user, id);
  const periode = periodeRecue(debut, fin);
  if (!periode) throw new AppError(400, 'VALIDATION');
  const c = calculer(a, debut, fin);
  return { article_id: a.id, debut, fin, preparation_h: a.preparation_h, retour_h: a.retour_h, total: c.total, hors_service: c.hors_service, prete: c.prete,
    disponible: c.disponible, prets: gere(user) ? c.prets.map((p) => ({ id: p.id, numero: p.numero, etat: p.etat, debut: p.debut, fin: p.fin, quantite: p.quantite })) : [] };
}

/** Règle 4 : disponibilité de chaque jour sur 14 jours à partir de du (aujourd'hui sinon). */
function calendrier(user, id, { du } = {}) {
  lecteur(user);
  const a = charger(user, id);
  const salles = require('./salles');
  const depart = du ? salles.dateRecue(du) : local(new Date()).slice(0, 10);
  const jours = Array.from({ length: 14 }, (_, i) => {
    const date = salles.plusJours(depart, i);
    const c = calculer(a, `${date} 00:00`, `${salles.plusJours(date, 1)} 00:00`, { marges: false });
    return { date, disponible: c.disponible, prete: c.prete };
  });
  return { article_id: a.id, du: depart, total: quantiteDe(a), hors_service: horsServiceEnCours(a.id).reduce((n, h) => n + h.quantite, 0), jours };
}

/* ---------- Hors service (règle 5, MAT-08) ---------- */

const HS = {};
// 0.31.1 (R4 de la recette de la 0.31.0) : le prêt d'où vient une mise hors service (retour avec manque ou dégât).
HS.COLUMNS = `h.id, h.entite_id, h.article_id, h.unite_id, h.quantite, h.demande_id, h.depuis_le, h.fin_le, h.created_at,
  a.code AS article_code, a.nom_fr AS article_nom_fr, a.nom_nl AS article_nom_nl, u.numero AS unite_numero, d.numero AS demande_numero, d.etat AS demande_etat,
  h.pret_id, pr.numero AS pret_numero`;
HS.FROM = `materiel_hors_service h JOIN materiel_articles a ON a.id = h.article_id LEFT JOIN materiel_unites u ON u.id = h.unite_id
  LEFT JOIN demandes d ON d.id = h.demande_id LEFT JOIN prets pr ON pr.id = h.pret_id`;

/** État d'une mise hors service : en_cours, reparee (demande liée finie) ou remise (à la main). */
function hsSortie(h) {
  const etat = h.fin_le ? 'remise' : h.demande_id && FIN_REPARATION.includes(h.demande_etat) ? 'reparee' : 'en_cours';
  return { ...h, etat };
}

function chargerHs(user, id) {
  const { COLUMNS, FROM } = HS; // fragments SQL des mises hors service (fixes, sans valeur)
  const h = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE h.id = ?`).get(id);
  if (!h) throw new AppError(404, 'NOT_FOUND');
  if (h.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  return hsSortie(h);
}

function getHorsService(user, id) {
  gestion(user);
  return chargerHs(user, id);
}

/** Mises hors service de l'entité : en cours (défaut) ou toutes ; filtre par article. */
function listHorsService(user, { etat = 'en_cours', article_id: articleId, limit = 50, offset = 0 } = {}) {
  const { COLUMNS, FROM } = HS; // fragments SQL des mises hors service (fixes, sans valeur)
  gestion(user);
  const where = ['h.entite_id = ?'];
  const params = [user.entiteId];
  if (articleId) { where.push('h.article_id = ?'); params.push(articleId); }
  if (etat === 'en_cours') where.push("h.fin_le IS NULL AND (h.demande_id IS NULL OR d.etat NOT IN ('terminee', 'cloturee'))");
  const clause = where.join(' AND ');
  const total = getDb().prepare(`SELECT COUNT(*) AS n FROM ${FROM} WHERE ${clause}`).get(...params).n;
  const rows = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE ${clause} ORDER BY h.fin_le IS NOT NULL, h.depuis_le DESC, h.id DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset).map(hsSortie);
  return { rows, pagination: { total, limit, offset } };
}

/** Prêts confirmés à venir qui manqueraient de matériel si n de plus étaient hors service (règle 5). */
function pretsTouchesParHs(a, n) {
  const total = quantiteDe(a);
  const hs = horsServiceEnCours(a.id).reduce((x, h) => x + h.quantite, 0) + n;
  return pretsAVenir(a.id).filter((p) => p.etat === 'confirmee' || p.etat === 'remis').filter((p) => {
    const d = decalerH(p.debut, -a.preparation_h);
    const f = decalerH(p.fin, a.retour_h);
    const confirmes = occupations(a, d, f).filter((o) => o.etat === 'confirmee' || o.etat === 'remis');
    return pointe(confirmes, d, f) > total - hs;
  });
}

function preparerHs(user, articleId, { quantite, unite_id: uniteId, demande_id: demandeId }) {
  const a = charger(user, articleId);
  if (!a.is_active) throw new AppError(409, 'MATERIEL_INACTIF');
  let n = quantite || 1;
  if (a.suivi === 'unite') {
    if (!uniteId) throw new AppError(409, 'MATERIEL_HS_UNITE');
    const u = chargerUnite(user, uniteId);
    if (u.article_id !== a.id || !u.is_active) throw new AppError(409, 'MATERIEL_HS_UNITE');
    if (horsServiceEnCours(a.id).some((h) => h.unite_id === u.id)) throw new AppError(409, 'MATERIEL_HS_DEJA');
    n = 1;
  } else if (uniteId) throw new AppError(409, 'MATERIEL_HS_UNITE');
  const enService = quantiteDe(a) - horsServiceEnCours(a.id).reduce((x, h) => x + h.quantite, 0);
  if (n > enService) throw new AppError(409, 'MATERIEL_HS_QUANTITE', { en_service: enService });
  if (demandeId) {
    const d = getDb().prepare('SELECT entite_id, etat FROM demandes WHERE id = ?').get(demandeId);
    if (!d || d.entite_id !== a.entite_id) throw new AppError(409, 'MATERIEL_HS_DEMANDE');
  }
  const touches = pretsTouchesParHs(a, n);
  return { a, n, touches };
}

function mettreHorsService(user, articleId, data, channel = 'api', maintenant = new Date()) {
  gestion(user);
  const { a, n, touches } = preparerHs(user, articleId, data);
  if (touches.length) throw new AppError(409, 'MATERIEL_HS_PRETS', { prets: touches.map((p) => p.numero) });
  const r = getDb().prepare(`INSERT INTO materiel_hors_service (entite_id, article_id, unite_id, quantite, demande_id, motif, depuis_le, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(a.entite_id, a.id, a.suivi === 'unite' ? data.unite_id : null, n, data.demande_id || null, String(data.motif).trim(), local(maintenant), user.id);
  logAudit(user.id, 'materiel.hors_service', 'materiel_hors_service', r.lastInsertRowid, { article_id: a.id, quantite: n, unite_id: data.unite_id || null,
    demande_id: data.demande_id || null, motif_donne: 1 }, channel, a.entite_id);
  return chargerHs(user, r.lastInsertRowid);
}

function remettreEnService(user, id, channel = 'api', maintenant = new Date()) {
  gestion(user);
  const h = chargerHs(user, id);
  if (h.etat !== 'en_cours') throw new AppError(409, 'MATERIEL_HS_FINI');
  getDb().prepare('UPDATE materiel_hors_service SET fin_le = ?, fin_par = ? WHERE id = ?').run(local(maintenant), user.id, id);
  logAudit(user.id, 'materiel.remise_en_service', 'materiel_hors_service', id, { article_id: h.article_id, quantite: h.quantite, demande_id: h.demande_id }, channel, h.entite_id);
  return chargerHs(user, id);
}

/** Article prêtable de l'entité active (prêt) : actif, sinon 409. */
function pretable(user, articleId) {
  const a = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE a.id = ?`).get(articleId);
  if (!a) throw new AppError(404, 'NOT_FOUND');
  if (a.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  if (!a.is_active) throw new AppError(409, 'MATERIEL_INACTIF', { article_id: a.id });
  return a;
}

module.exports = { list, get, create, update, deactivate, resumeDesactivation, ajouterUnite, modifierUnite, desactiverUnite, resumeDesactivationUnite,
  peutDeposerPhoto, setPhoto, photoFile, deletePhoto, disponibilite, calendrier, listHorsService, getHorsService, mettreHorsService, remettreEnService,
  calculer, pretable, momentRecu, decalerH, gere, ACTIFS, horsServiceEnCours, quantiteDe, unitesSorties, pretsTouchesParHs, chargerUnite };
