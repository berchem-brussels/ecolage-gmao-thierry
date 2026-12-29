/**
 * Compteurs et relevés (cahier des charges CPT-01 à CPT-04 ; 0.37.0, étape 31, point 4).
 *   1. Compteur : électricité (kWh, MWh), gaz (m³, kWh), mazout (L), eau (m³, L) ou heures de fonctionnement (h) ; sur un lieu
 *      (site, bâtiment, niveau, local) ou un équipement, dont il suit le lieu ; référence propre à l'entité (CP-0001) ; code
 *      EAN de 18 chiffres pour l'électricité et le gaz, clé de contrôle vérifiée (409 COMPTEUR_EAN), unique parmi les
 *      compteurs actifs de l'entité (409 COMPTEUR_DUPLICATE). Type et unité ne changent plus dès le premier relevé
 *      (409 COMPTEUR_RELEVES).
 *   2. « Principal » : compté dans les consommations du bâtiment et de l'entité ; non pour un sous-compteur, que le compteur
 *      général compte déjà. Oui d'office pour un lieu, non pour un équipement.
 *   3. Relevé : index lu un jour donné, pas à venir (409 RELEVE_JOUR_FUTUR), un seul par jour (409 RELEVE_DEJA) ; un relevé
 *      oublié s'ajoute entre deux autres. Refusé s'il est sous le précédent (409 RELEVE_INFERIEUR) ou au-dessus du suivant
 *      (409 RELEVE_SUPERIEUR), ou s'il compte plus de 24 heures par jour (409 RELEVE_HEURES).
 *   4. Saut anormal : consommation par jour au-dessus de N fois la moyenne des 365 jours d'avant (compteurs.saut_facteur, 3 ;
 *      0 : pas de contrôle), dès deux intervalles et 30 jours de recul : 409 RELEVE_A_CONFIRMER, accepté avec « confirme ».
 *   5. Compteur remplacé ou remis à zéro (remplacer) : dernier index de l'ancien, premier du nouveau, même jour ; pas avant le
 *      dernier relevé (409 RELEVE_REMPLACEMENT). La consommation continue sans trou et les seuils des plans suivent.
 *   6. Un relevé ne se modifie pas : il s'annule avec un motif et se refait. Un remplacement ne s'annule que s'il est le dernier
 *      (409 RELEVE_DERNIER). Les seuils des plans que ce relevé avait fait avancer reviennent (preventif.apresAnnulation).
 *   7. Consommation (consommation) : par mois d'une année et de la précédente, répartie au prorata des jours entre deux
 *      relevés. Un mois est « complet » quand tous ses jours sont entre deux relevés de tous les compteurs du groupe. L'écart
 *      avec l'année précédente ne porte que sur les mois complets des deux années. Par groupe type et unité (MWh en kWh, L d'eau en
 *      m³ ; le gaz en m³ et en kWh ne s'additionnent pas).
 *   8. Un compteur d'heures déclenche un plan préventif (CPT-04) : après chaque relevé, preventif.genererSeuil.
 *   9. Droits : « compteurs:relever » (ouvrier, chef d'équipe, gestionnaire, responsable) lit les compteurs et saisit un
 *      relevé ; « compteurs:gerer » (gestionnaire, responsable) fait le reste et lit les consommations. Rôle d'abord, module
 *      ensuite pour toute écriture. Cloison : 403 d'une autre entité.
 *  10. Désactivation avec un motif, refusée tant qu'un plan actif ou suspendu s'en sert (409 COMPTEUR_PLANS).
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit, changements } = require('../audit');
const { rolesWith } = require('../roles');
const { assertActif } = require('../modules');
const { maintenant } = require('../horloge');

const UNITES = { electricite: ['kWh', 'MWh'], gaz: ['m³', 'kWh'], mazout: ['L'], eau: ['m³', 'L'], heures: ['h'] };
const TYPES = Object.keys(UNITES);
/** Unité de groupe (règle 7) : [unité, multiplicateur]. */
const GROUPE = { 'electricite MWh': ['kWh', 1000], 'eau L': ['m³', 0.001] };
const JOUR_MS = 86400000;
const COLUMNS = `c.id, c.entite_id, c.reference, c.type, c.unite, c.nom_fr, c.nom_nl, c.lieu_id, c.equipement_id, c.ean, c.numero_serie, c.principal, c.emplacement,
  c.is_active, c.motif_desactivation, c.created_at, c.updated_at, l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl,
  e.code AS equipement_code, e.nom_fr AS equipement_nom_fr, e.nom_nl AS equipement_nom_nl`;
const FROM = 'FROM compteurs c JOIN lieux l ON l.id = c.lieu_id LEFT JOIN equipements e ON e.id = c.equipement_id';

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const jourBruxelles = (instant = maintenant()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(instant);
const nJour = (iso) => Math.round(Date.parse(`${iso}T00:00:00Z`) / JOUR_MS);
const arrondi = (x) => Math.round((x + Number.EPSILON) * 1000) / 1000;
const texte = (t) => (typeof t === 'string' && t.trim() ? t.trim() : null);
const net = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** Règle 9. */
function lecteur(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!['compteurs:relever', 'compteurs:gerer'].some((p) => peut(user, p))) throw new AppError(403, 'FORBIDDEN');
}
function ecriture(user, permission) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!peut(user, permission)) throw new AppError(403, 'FORBIDDEN');
  assertActif('compteurs');
}

const ENTITE_DE = {
  lieux: 'SELECT id, entite_id, is_active FROM lieux WHERE id = ?',
  equipements: 'SELECT id, entite_id, is_active, lieu_id FROM equipements WHERE id = ?',
};
function deLEntite(table, id, entiteId) {
  const x = getDb().prepare(ENTITE_DE[table]).get(id);
  if (!x) throw new AppError(404, 'NOT_FOUND');
  if (x.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  return x;
}

/** Clé GS1 d'un code EAN de 18 chiffres. */
function eanValide(ean) {
  if (!/^[0-9]{18}$/.test(ean)) return false;
  const somme = [...ean.slice(0, 17)].reduce((n, c, i) => n + Number(c) * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (somme % 10)) % 10 === Number(ean[17]);
}

const RELEVES = `SELECT id, compteur_id, date_releve, valeur, valeur_fin, remplacement, numero_serie_avant, confirme, commentaire, created_by, created_at
  FROM compteur_releves WHERE compteur_id = ? AND annule = 0 ORDER BY date_releve, id`;
const relevesDe = (id) => getDb().prepare(RELEVES).all(id);
const dernierDe = (id) => getDb().prepare(`SELECT id, date_releve, valeur, remplacement FROM compteur_releves WHERE compteur_id = ? AND annule = 0
  ORDER BY date_releve DESC, id DESC LIMIT 1`).get(id) || null;
/** Consommation entre deux relevés qui se suivent (règle 5). */
const entre = (a, b) => (b.valeur_fin ?? b.valeur) - a.valeur;

function batimentDe(lieuId) {
  const db = getDb();
  for (let id = lieuId, i = 0; id && i < 10; i += 1) {
    const l = db.prepare('SELECT id, parent_id, nature, code, nom_fr, nom_nl FROM lieux WHERE id = ?').get(id);
    if (!l) return null;
    if (l.nature === 'batiment') return l;
    id = l.parent_id;
  }
  return null;
}
function enrichir(c) {
  const b = batimentDe(c.lieu_id);
  const d = dernierDe(c.id);
  return { ...c, batiment_id: b ? b.id : null, batiment_code: b ? b.code : null, batiment_nom_fr: b ? b.nom_fr : null, batiment_nom_nl: b ? b.nom_nl : null,
    dernier_releve: d ? { id: d.id, date_releve: d.date_releve, valeur: d.valeur } : null };
}

function load(user, id) {
  const c = getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE c.id = ?`).get(id);
  if (!c) throw new AppError(404, 'NOT_FOUND');
  if (c.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  return c;
}

const sousLieux = (lieuId) => new Set(getDb().prepare(`SELECT id FROM (WITH RECURSIVE sous(id) AS (SELECT ? UNION ALL SELECT x.id FROM lieux x JOIN sous s ON x.parent_id = s.id)
  SELECT id FROM sous)`).all(lieuId).map((x) => x.id));

function choisir(user, { q, lieu_id: lieuId, equipement_id: equipementId, type, is_active: actif } = {}) {
  const lieux = lieuId ? (deLEntite('lieux', lieuId, user.entiteId), sousLieux(lieuId)) : null;
  if (equipementId) deLEntite('equipements', equipementId, user.entiteId);
  const cherche = net(q).trim();
  return getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE c.entite_id = ? AND (? IS NULL OR c.is_active = ?) ORDER BY l.code, c.reference`).all(user.entiteId, actif ?? null, actif ?? null)
    .filter((c) => (!lieux || lieux.has(c.lieu_id)) && (!equipementId || c.equipement_id === equipementId) && (!type || c.type === type)
      && (!cherche || [c.reference, c.nom_fr, c.nom_nl, c.ean, c.numero_serie, c.emplacement, c.lieu_code, c.lieu_nom_fr, c.lieu_nom_nl, c.equipement_code, c.equipement_nom_fr, c.equipement_nom_nl]
        .some((s) => net(s).includes(cherche))));
}

function list(user, { limit = 50, offset = 0, ...filtres } = {}) {
  lecteur(user);
  const l = choisir(user, { ...filtres, is_active: filtres.is_active ?? 1 });
  return { rows: l.slice(offset, offset + limit).map(enrichir), pagination: { total: l.length, limit, offset } };
}

function get(user, id) {
  lecteur(user);
  const c = load(user, id);
  const plans = getDb().prepare("SELECT id, reference, titre, etat, seuil_pas, prochain_seuil, prochaine_echeance FROM plans_preventifs WHERE compteur_id = ? AND etat <> 'annule' ORDER BY prochain_seuil").all(id);
  return { ...enrichir(c), plans };
}

function listReleves(user, id, { limit = 50, offset = 0, annules = 0 } = {}) {
  lecteur(user);
  load(user, id);
  const lignes = getDb().prepare(`SELECT r.id, r.date_releve, r.valeur, r.valeur_fin, r.remplacement, r.numero_serie_avant, r.confirme, r.commentaire, r.annule, r.motif_annulation, r.created_at,
    CASE WHEN u.id IS NULL THEN NULL ELSE u.first_name || ' ' || u.last_name END AS releve_par FROM compteur_releves r LEFT JOIN users u ON u.id = r.created_by
    WHERE r.compteur_id = ? AND (? = 1 OR r.annule = 0) ORDER BY r.date_releve, r.id`).all(id, annules);
  let avant = null;
  for (const r of lignes) {
    if (r.annule) { r.consommation = null; r.jours = null; continue; }
    r.consommation = avant ? arrondi(entre(avant, r)) : null;
    r.jours = avant ? nJour(r.date_releve) - nJour(avant.date_releve) : null;
    avant = r;
  }
  lignes.reverse();
  return { rows: lignes.slice(offset, offset + limit), pagination: { total: lignes.length, limit, offset } };
}

/** Règles 1 et 2 : champs contrôlés. */
function controler(entiteId, x, saufId = 0) {
  if (!(UNITES[x.type] || []).includes(x.unite)) throw new AppError(409, 'COMPTEUR_UNITE');
  if (x.ean) {
    if (!['electricite', 'gaz'].includes(x.type) || !eanValide(x.ean)) throw new AppError(409, 'COMPTEUR_EAN');
    const autre = getDb().prepare('SELECT reference FROM compteurs WHERE entite_id = ? AND ean = ? AND is_active = 1 AND id <> ?').get(entiteId, x.ean, saufId);
    if (autre) throw new AppError(409, 'COMPTEUR_DUPLICATE', { reference: autre.reference });
  }
}
const CHAMPS = ['type', 'unite', 'nom_fr', 'nom_nl', 'ean', 'numero_serie', 'principal', 'emplacement'];
const TEXTES = ['nom_fr', 'nom_nl', 'numero_serie', 'emplacement'];
function nettoyer(data) {
  const r = {};
  for (const k of CHAMPS) if (data[k] !== undefined) r[k] = TEXTES.includes(k) ? texte(data[k]) : k === 'ean' ? texte(data[k])?.replace(/[\s.]/g, '') || null : data[k];
  for (const k of ['nom_fr', 'nom_nl']) if (k in r && !r[k]) throw new AppError(400, 'VALIDATION', [k]);
  return r;
}

function create(user, data, channel = 'api') {
  ecriture(user, 'compteurs:gerer');
  const entiteId = user.entiteId;
  if (!data.lieu_id === !data.equipement_id) throw new AppError(409, 'CTL_CIBLE');
  const x = data.equipement_id ? deLEntite('equipements', data.equipement_id, entiteId) : deLEntite('lieux', data.lieu_id, entiteId);
  if (!x.is_active) throw new AppError(409, 'CANCELLED');
  const c = { ean: null, numero_serie: null, emplacement: null, principal: data.equipement_id ? 0 : 1, ...nettoyer(data) };
  controler(entiteId, c);
  const db = getDb();
  const id = db.transaction(() => {
    const n = db.prepare('SELECT MAX(CAST(substr(reference, 4) AS INTEGER)) AS n FROM compteurs WHERE entite_id = ?').get(entiteId).n || 0;
    const reference = `CP-${String(n + 1).padStart(4, '0')}`;
    const lieuId = data.equipement_id ? x.lieu_id : x.id;
    const r = db.prepare(`INSERT INTO compteurs (entite_id, reference, type, unite, nom_fr, nom_nl, lieu_id, equipement_id, ean, numero_serie, principal, emplacement, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(entiteId, reference, c.type, c.unite, c.nom_fr, c.nom_nl, lieuId, data.equipement_id || null, c.ean, c.numero_serie, c.principal, c.emplacement, user.id, user.id);
    logAudit(user.id, 'compteur.create', 'compteur', r.lastInsertRowid, { reference, type: c.type, unite: c.unite, lieu_id: lieuId, equipement_id: data.equipement_id || null, principal: c.principal }, channel, entiteId);
    return r.lastInsertRowid;
  })();
  return get(user, id);
}

function update(user, id, data, channel = 'api') {
  ecriture(user, 'compteurs:gerer');
  const c = load(user, id);
  const reactive = data.is_active === 1 && !c.is_active;
  if (!c.is_active && !reactive) throw new AppError(409, 'CANCELLED');
  const x = nettoyer(data);
  const d = changements('compteurs', id, x);
  if (!d && !reactive) return get(user, id);
  if (d && ('type' in d.apres || 'unite' in d.apres) && dernierDe(id)) throw new AppError(409, 'COMPTEUR_RELEVES');
  if (reactive && c.equipement_id && !deLEntite('equipements', c.equipement_id, c.entite_id).is_active) throw new AppError(409, 'CANCELLED');
  const s = { ...c, ...x };
  controler(c.entite_id, s, id);
  const db = getDb();
  db.transaction(() => {
    db.prepare(`UPDATE compteurs SET type = ?, unite = ?, nom_fr = ?, nom_nl = ?, ean = ?, numero_serie = ?, principal = ?, emplacement = ?, is_active = 1, motif_desactivation = NULL,
      updated_by = ?, updated_at = datetime('now') WHERE id = ?`).run(s.type, s.unite, s.nom_fr, s.nom_nl, s.ean, s.numero_serie, s.principal, s.emplacement, user.id, id);
    if (reactive) logAudit(user.id, 'compteur.reactivate', 'compteur', id, { reference: c.reference }, channel, c.entite_id);
    if (d) logAudit(user.id, 'compteur.update', 'compteur', id, { reference: c.reference, ...d }, channel, c.entite_id);
  })();
  return get(user, id);
}

/** Règle 10. */
function resumeDesactivation(user, id, motif) {
  ecriture(user, 'compteurs:gerer');
  const c = load(user, id);
  if (!c.is_active) throw new AppError(409, 'CANCELLED');
  const plans = getDb().prepare("SELECT reference FROM plans_preventifs WHERE compteur_id = ? AND etat <> 'annule' ORDER BY reference").all(id).map((p) => p.reference);
  if (plans.length) throw new AppError(409, 'COMPTEUR_PLANS', { plans });
  return { action: 'deactivate_compteur', compteur: { id: c.id, reference: c.reference, nom_fr: c.nom_fr, lieu: c.lieu_code }, motif, effet: 'plus de relevé ; relevés et consommations gardés ; remise en route possible' };
}
function deactivate(user, id, motif, channel = 'api') {
  resumeDesactivation(user, id, motif);
  const m = texte(motif);
  if (!m) throw new AppError(400, 'VALIDATION');
  const c = load(user, id);
  getDb().prepare("UPDATE compteurs SET is_active = 0, motif_desactivation = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(m, user.id, id);
  logAudit(user.id, 'compteur.deactivate', 'compteur', id, { reference: c.reference, motif: m }, channel, c.entite_id);
  return get(user, id);
}

/* ---------- Relevés (règles 3 à 6) ---------- */

const facteur = (entiteId) => Number(require('./parametres-entite').valeur(entiteId, 'compteurs.saut_facteur'));

/** Règle 4 : détail d'un saut anormal, ou null. */
function saut(entiteId, avant, date, valeur) {
  const f = facteur(entiteId);
  const p = avant[avant.length - 1];
  if (!f || !p) return null;
  const debut = nJour(p.date_releve) - 365;
  const recents = avant.filter((r) => nJour(r.date_releve) >= debut);
  const recul = nJour(p.date_releve) - nJour(recents[0].date_releve);
  if (recents.length < 3 || recul < 30) return null;
  const moyenne = recents.slice(1).reduce((n, r, i) => n + entre(recents[i], r), 0) / recul;
  const jours = nJour(date) - nJour(p.date_releve);
  const parJour = (valeur - p.valeur) / jours;
  return moyenne > 0 && parJour > moyenne * f ? { moyenne_jour: arrondi(moyenne), releve_jour: arrondi(parJour), precedent: p.valeur, precedent_le: p.date_releve } : null;
}

/** Règle 3 : place d'un relevé parmi les autres. */
function relever(user, id, data, channel = 'api') {
  ecriture(user, 'compteurs:relever');
  const c = load(user, id);
  if (!c.is_active) throw new AppError(409, 'CANCELLED');
  const date = data.date_releve || jourBruxelles();
  if (date > jourBruxelles()) throw new AppError(409, 'RELEVE_JOUR_FUTUR');
  const valeur = arrondi(data.valeur);
  const tous = relevesDe(id);
  if (tous.some((r) => r.date_releve === date)) throw new AppError(409, 'RELEVE_DEJA');
  const avant = tous.filter((r) => r.date_releve < date);
  const p = avant[avant.length - 1];
  const s = tous.find((r) => r.date_releve > date);
  if (p && valeur < p.valeur) throw new AppError(409, 'RELEVE_INFERIEUR', { precedent: p.valeur, precedent_le: p.date_releve });
  if (s && valeur > (s.valeur_fin ?? s.valeur)) throw new AppError(409, 'RELEVE_SUPERIEUR', { suivant: s.valeur_fin ?? s.valeur, suivant_le: s.date_releve });
  if (p && c.type === 'heures' && valeur - p.valeur > 24 * (nJour(date) - nJour(p.date_releve) + 1)) throw new AppError(409, 'RELEVE_HEURES', { precedent: p.valeur, precedent_le: p.date_releve });
  const anormal = saut(c.entite_id, avant, date, valeur);
  if (anormal && data.confirme !== 1) throw new AppError(409, 'RELEVE_A_CONFIRMER', anormal);
  const db = getDb();
  const releveId = db.transaction(() => {
    const r = db.prepare('INSERT INTO compteur_releves (compteur_id, entite_id, date_releve, valeur, confirme, commentaire, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, c.entite_id, date, valeur, anormal ? 1 : 0, texte(data.commentaire), user.id);
    logAudit(user.id, 'compteur.releve', 'compteur', id, { reference: c.reference, date_releve: date, valeur, unite: c.unite, ...(anormal && { confirme: 1 }) }, channel, c.entite_id);
    return r.lastInsertRowid;
  })();
  return { ...get(user, id), releve_id: releveId, fiches: require('./preventif').genererSeuil(id) };
}

/** Règle 5 : seuils des plans, et ceux des fiches déjà nées d'un seuil, comptés sur le nouvel index. */
function decalerSeuils(db, ecart, compteurId) {
  db.prepare('UPDATE plans_preventifs SET prochain_seuil = ROUND(prochain_seuil + ?, 3) WHERE compteur_id = ?').run(ecart, compteurId);
  db.prepare('UPDATE preventif_occurrences SET seuil = ROUND(seuil + ?, 3) WHERE seuil IS NOT NULL AND plan_id IN (SELECT id FROM plans_preventifs WHERE compteur_id = ?)').run(ecart, compteurId);
}

/** Règle 5. */
function remplacer(user, id, data, channel = 'api') {
  ecriture(user, 'compteurs:gerer');
  const c = load(user, id);
  if (!c.is_active) throw new AppError(409, 'CANCELLED');
  const date = data.date_releve || jourBruxelles();
  if (date > jourBruxelles()) throw new AppError(409, 'RELEVE_JOUR_FUTUR');
  const d = dernierDe(id);
  if (!d || date < d.date_releve || (date === d.date_releve && d.remplacement)) throw new AppError(409, 'RELEVE_REMPLACEMENT', d ? { dernier_le: d.date_releve } : undefined);
  const fin = arrondi(data.valeur_fin);
  const debut = arrondi(data.valeur_debut ?? 0);
  if (fin < d.valeur) throw new AppError(409, 'RELEVE_INFERIEUR', { precedent: d.valeur, precedent_le: d.date_releve });
  if (c.type === 'heures' && fin - d.valeur > 24 * (nJour(date) - nJour(d.date_releve) + 1)) throw new AppError(409, 'RELEVE_HEURES', { precedent: d.valeur, precedent_le: d.date_releve });
  const serie = data.numero_serie !== undefined ? texte(data.numero_serie) : c.numero_serie;
  const db = getDb();
  const releveId = db.transaction(() => {
    const r = db.prepare(`INSERT INTO compteur_releves (compteur_id, entite_id, date_releve, valeur, valeur_fin, remplacement, numero_serie_avant, commentaire, created_by)
      VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)`).run(id, c.entite_id, date, debut, fin, c.numero_serie, texte(data.commentaire), user.id);
    db.prepare("UPDATE compteurs SET numero_serie = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(serie, user.id, id);
    decalerSeuils(db, debut - fin, id);
    logAudit(user.id, 'compteur.remplacement', 'compteur', id, { reference: c.reference, date_releve: date, valeur_fin: fin, valeur: debut, unite: c.unite }, channel, c.entite_id);
    return r.lastInsertRowid;
  })();
  return { ...get(user, id), releve_id: releveId, fiches: require('./preventif').genererSeuil(id) };
}

/** Règle 6. */
function loadReleve(user, releveId) {
  ecriture(user, 'compteurs:gerer');
  const r = getDb().prepare('SELECT id, compteur_id, entite_id, date_releve, valeur, valeur_fin, remplacement, numero_serie_avant, annule FROM compteur_releves WHERE id = ?').get(releveId);
  if (!r) throw new AppError(404, 'NOT_FOUND');
  if (r.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  const c = load(user, r.compteur_id);
  if (r.annule || !c.is_active) throw new AppError(409, 'CANCELLED');
  if (r.remplacement && dernierDe(c.id).id !== r.id) throw new AppError(409, 'RELEVE_DERNIER');
  return { r, c };
}
function resumeAnnulation(user, releveId, motif) {
  const { r, c } = loadReleve(user, releveId);
  return { action: 'annuler_releve', releve: { id: r.id, compteur: c.reference, date_releve: r.date_releve, valeur: r.valeur }, motif,
    effet: 'relevé annulé, gardé lisible ; consommations recalculées ; seuils des plans préventifs rendus ; une fiche déjà créée suit son cours' };
}
function annulerReleve(user, releveId, motif, channel = 'api') {
  const { r, c } = loadReleve(user, releveId);
  const m = texte(motif);
  if (!m) throw new AppError(400, 'VALIDATION');
  const db = getDb();
  db.transaction(() => {
    db.prepare("UPDATE compteur_releves SET annule = 1, motif_annulation = ?, annule_par = ?, annule_le = datetime('now') WHERE id = ?").run(m, user.id, r.id);
    require('./preventif').apresAnnulation(db, c.id, r.id);
    if (r.remplacement) {
      db.prepare("UPDATE compteurs SET numero_serie = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(r.numero_serie_avant, user.id, c.id);
      decalerSeuils(db, r.valeur_fin - r.valeur, c.id);
    }
    logAudit(user.id, 'compteur.releve_annule', 'compteur', c.id, { reference: c.reference, date_releve: r.date_releve, valeur: r.valeur, motif: m }, channel, c.entite_id);
  })();
  return get(user, c.id);
}

/* ---------- Consommation (règle 7) ---------- */

const debutMois = (annee, m) => nJour(`${annee + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`);

/** Douze mois d'une année : quantité au prorata des jours, jours couverts, mois complet. */
function parMois(releves, annee, multiplicateur = 1) {
  const mois = Array.from({ length: 12 }, (_, m) => ({ debut: debutMois(annee, m), fin: debutMois(annee, m + 1), quantite: 0, couverts: 0 }));
  for (let i = 1; i < releves.length; i += 1) {
    const a = nJour(releves[i - 1].date_releve);
    const b = nJour(releves[i].date_releve);
    const q = entre(releves[i - 1], releves[i]) * multiplicateur;
    for (const x of mois) {
      if (a === b) { if (a >= x.debut && a < x.fin) x.quantite += q; continue; }
      const jours = Math.min(b, x.fin) - Math.max(a, x.debut);
      if (jours > 0) { x.quantite += (q * jours) / (b - a); x.couverts += jours; }
    }
  }
  return mois.map((x, m) => ({ mois: m + 1, quantite: x.quantite, complet: x.couverts === x.fin - x.debut, couvert: x.couverts > 0 }));
}

function consommation(user, { annee, lieu_id: lieuId, compteur_id: compteurId, type } = {}) {
  lecteurConsommation(user);
  const compteurs = compteurId ? [load(user, compteurId)] : choisir(user, { lieu_id: lieuId, type }).filter((c) => c.principal);
  const groupes = new Map();
  const lignes = [];
  for (const c of compteurs) {
    const releves = relevesDe(c.id);
    const [unite, mult] = GROUPE[`${c.type} ${c.unite}`] || [c.unite, 1];
    const courant = parMois(releves, annee, mult);
    const precedent = parMois(releves, annee - 1, mult);
    if (![...courant, ...precedent].some((m) => m.couvert)) {
      if (c.is_active) lignes.push({ ...enrichir(c), unite, mois: courant.map((m) => ({ ...m, quantite: null })), total: null, total_precedent: null });
      continue;
    }
    const cle = `${c.type} ${unite}`;
    if (!groupes.has(cle)) groupes.set(cle, { type: c.type, unite, compteurs: [] });
    groupes.get(cle).compteurs.push({ courant, precedent });
    const somme = (l) => (l.some((m) => m.couvert) ? arrondi(l.reduce((n, m) => n + m.quantite, 0)) : null);
    lignes.push({ ...enrichir(c), unite, mois: courant.map((m) => ({ ...m, quantite: m.couvert ? arrondi(m.quantite) : null })), total: somme(courant), total_precedent: somme(precedent) });
  }
  const reunir = (g, quand) => Array.from({ length: 12 }, (_, m) => {
    const l = g.compteurs.map((c) => c[quand][m]);
    const couvert = l.some((x) => x.couvert);
    return { mois: m + 1, quantite: couvert ? arrondi(l.reduce((n, x) => n + x.quantite, 0)) : null, complet: l.every((x) => x.complet) };
  });
  const series = [...groupes.values()].sort((a, b) => TYPES.indexOf(a.type) - TYPES.indexOf(b.type)).map((g) => {
    const mois = reunir(g, 'courant');
    const precedente = reunir(g, 'precedent');
    const communs = mois.filter((m, i) => m.complet && precedente[i].complet).map((m) => m.mois);
    const q = arrondi(communs.reduce((n, m) => n + mois[m - 1].quantite, 0));
    const qp = arrondi(communs.reduce((n, m) => n + precedente[m - 1].quantite, 0));
    return { type: g.type, unite: g.unite, compteurs: g.compteurs.length, mois, precedente, total: arrondi(mois.reduce((n, m) => n + (m.quantite || 0), 0)),
      comparaison: { mois: communs, quantite: q, precedente: qp, ecart_pct: communs.length && qp > 0 ? Math.round(((q - qp) / qp) * 1000) / 10 : null } };
  });
  return { annee, series, compteurs: lignes };
}
/** Règle 9 : consommations, au service qui gère les compteurs. */
function lecteurConsommation(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!peut(user, 'compteurs:gerer')) throw new AppError(403, 'FORBIDDEN');
}

module.exports = { TYPES, UNITES, eanValide, parMois, list, get, listReleves, create, update, resumeDesactivation, deactivate, relever, remplacer, resumeAnnulation, annulerReleve,
  consommation, dernierDe };
