/**
 * Salles réservables (cahier des charges SAL-01, SAL-02 ; version 0.27.0, étape 22, point 1).
 *   1. Une salle est un local actif du patrimoine de l'entité (nature « local »), au plus une salle par local : son nom,
 *      son chemin et sa photo restent ceux du lieu (Patrimoine). Elle porte : capacité par configuration (au moins une,
 *      liste « configuration_salle » de l'entité), équipements (liste « equipement_salle »), accès des personnes à
 *      mobilité réduite, règles d'accès FR et NL (les deux ou aucune), horaires d'ouverture (un créneau par jour ; jour
 *      absent : fermée ; à la création sans horaire, celui de l'entité est recopié), confirmation immédiate ou validation
 *      par le gestionnaire des réservations (SAL-05), tampons avant et après (SAL-06), durée minimale et maximale,
 *      délai de prévenance minimal (heures) et maximal (jours) (SAL-03), délai d'annulation (SAL-12).
 *   2. Lecture : toute personne qui a un rôle dans l'entité active (elle réservera) ; une salle désactivée n'est lue que
 *      par qui gère les salles. Écriture : « salles:gerer » (responsable, gestionnaire des réservations). Cloison :
 *      l'entité active seule (SEC-01) ; une salle d'une autre entité rend 403. Module « salles » éteint : 403
 *      MODULE_DISABLED, lecture comprise, après le contrôle du rôle (API-04).
 *   3. Recherche (SAL-02) : date, heure de début et de fin (heure de Bruxelles), nombre de personnes (dans la configuration
 *      choisie, sinon dans la plus grande), équipements (tous exigés), accès PMR. Une salle répond si elle est ouverte sur
 *      tout le créneau, si la durée et le délai de prévenance respectent ses règles et si elle est libre : aucune
 *      réservation en attente ou confirmée ne chevauche le créneau élargi de ses tampons (point 2, services/reservations.js).
 *      Un créneau passé : 409 CRENEAU_PASSE ; fin avant début : 409 CRENEAU_INVALIDE.
 *   4. Semaine d'une salle : du lundi au dimanche de la date donnée (aujourd'hui sinon), ouverture de chaque jour et
 *      occupations (réservations en attente ou confirmées). Numéro, objet et état ne sont donnés qu'au demandeur de la
 *      réservation et à qui gère les salles ; les autres voient les heures occupées.
 *   6. Fermetures (0.29.0, étape 24, point 1 ; SAL-11) : un créneau qui touche une fermeture de la salle (ou de toutes les
 *      salles de l'entité) est refusé (motif « fermeture », services/fermetures-salles.js) ; la semaine montre les
 *      fermetures et, pour information, les jours fériés, congés et fermetures de l'administration (jour non ouvré).
 *      Désactiver une salle annule ses réservations à venir, avec le motif donné ; leurs demandeurs sont avertis.
 *   5. Aucune suppression : DELETE désactive avec un motif ; PUT is_active = 1 réactive. Journal : création (lieu),
 *      champs changés, capacités, équipements et horaires changés, désactivation avec son motif.
 *   7. Mise en place (0.32.0, étape 26 bis ; SAL-01, SAL-03, SAL-07) : chaque configuration d'une salle porte une
 *      consigne de mise en place FR et NL (les deux ou aucune, 1000 caractères ; sinon 409 SALLE_CONSIGNE_LANGUES) et un
 *      plan de la disposition (image JPEG ou PNG, contrôlée comme une photo, un par configuration). La salle dit quels
 *      éléments elle peut faire installer (liste « installation_salle » : écran de présentation, projecteur, micro…) ;
 *      le demandeur les choisit à la réservation (services/reservations.js). Le plan se lit par toute personne qui a un
 *      rôle dans l'entité (le demandeur choisit, l'ouvrier installe) ; il se dépose et s'efface par qui gère les salles.
 *      Une configuration retirée de la salle perd son plan (fichier effacé après l'enregistrement). Une modification
 *      des capacités sans consigne garde la consigne déjà écrite. Journal : plan déposé, remplacé, effacé (type, octets).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { getDb, safeBuildUpdate } = require('../database');
const { AppError } = require('../envelope');
const { logAudit, changements } = require('../audit');
const { rolesWith } = require('../roles');
const { assertActif } = require('../modules');
const { avecTrace } = require('./trace');
const listes = require('./listes-valeurs');
const { normaliser } = require('./lieux');
const { PHOTOS_DIR } = require('../config');
const { controler, IMAGES } = require('../fichiers');

const MODULE = 'salles';
const COLUMNS = `id, entite_id, lieu_id, mode_confirmation, pmr, regles_fr, regles_nl, tampon_avant_min, tampon_apres_min, duree_min_min,
  duree_max_min, prevenance_min_h, prevenance_max_j, annulation_delai_h, is_active, motif_desactivation, is_demo, created_by, updated_by,
  created_at, updated_at`;
const CHAMPS = ['mode_confirmation', 'pmr', 'regles_fr', 'regles_nl', 'tampon_avant_min', 'tampon_apres_min', 'duree_min_min', 'duree_max_min',
  'prevenance_min_h', 'prevenance_max_j', 'annulation_delai_h'];
const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const gere = (user) => peut(user, 'salles:gerer');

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

function load(user, id) {
  const s = getDb().prepare(`SELECT ${COLUMNS} FROM salles WHERE id = ?`).get(id);
  if (!s) throw new AppError(404, 'NOT_FOUND');
  if (s.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  if (!s.is_active && !gere(user)) throw new AppError(404, 'NOT_FOUND');
  return s;
}

// 0.28.0 (alerte CodeQL « Type confusion through parameter tampering ») : une heure ou une date reçue est contrôlée ici
// aussi, en plus du schéma de la route : un texte au bon format, jamais un tableau (`?debut=10:00&debut=11:00`) ; sinon 400.
const HHMM = /^(([01][0-9]|2[0-3]):[0-5][0-9]|24:00)$/;
const JOUR = /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;
function heureRecue(v) {
  if (typeof v !== 'string' || !HHMM.test(v)) throw new AppError(400, 'VALIDATION');
  return v;
}
function dateRecue(v) {
  if (typeof v !== 'string' || !JOUR.test(v)) throw new AppError(400, 'VALIDATION');
  return v;
}
const minutes = (hhmm) => {
  if (typeof hhmm !== 'string' || !HHMM.test(hhmm)) throw new AppError(400, 'VALIDATION');
  return Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
};
/** Jour ISO (1 = lundi … 7 = dimanche) d'une date AAAA-MM-JJ. */
const jourIso = (date) => new Date(`${date}T12:00:00Z`).getUTCDay() || 7;
const plusJours = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const local = (d) => require('./gardes').maintenantLocal(d);

const capacitesDe = (id) => getDb().prepare(`SELECT c.configuration_id, c.capacite, c.consigne_fr, c.consigne_nl, c.duree_installation_min, c.fixe, v.code, v.libelle_fr, v.libelle_nl, v.is_active,
  CASE WHEN p.fichier IS NULL THEN 0 ELSE 1 END AS has_plan, p.created_at AS plan_at FROM salle_capacites c
  JOIN listes_valeurs v ON v.id = c.configuration_id LEFT JOIN salle_plans p ON p.salle_id = c.salle_id AND p.configuration_id = c.configuration_id
  WHERE c.salle_id = ? ORDER BY v.ordre, v.libelle_fr`).all(id);
// 0.32.0 (règle 7) : éléments que la salle peut faire installer.
const installationsDe = (id) => getDb().prepare(`SELECT v.id, v.code, v.libelle_fr, v.libelle_nl, v.is_active FROM salle_installations i
  JOIN listes_valeurs v ON v.id = i.valeur_id WHERE i.salle_id = ? ORDER BY v.ordre, v.libelle_fr`).all(id);
const equipementsDe = (id) => getDb().prepare(`SELECT v.id, v.code, v.libelle_fr, v.libelle_nl, v.is_active FROM salle_equipements e
  JOIN listes_valeurs v ON v.id = e.valeur_id WHERE e.salle_id = ? ORDER BY v.ordre, v.libelle_fr`).all(id);
const horairesDe = (id) => getDb().prepare('SELECT jour, debut, fin FROM salle_horaires WHERE salle_id = ? ORDER BY jour').all(id);

/** Fiche complète : lieu et chemin (Patrimoine), photo du lieu ou du plus proche lieu au-dessus, capacités, équipements, horaires. */
function fiche(user, s) {
  const demandes = require('./demandes');
  const chemin = demandes.chemin(s.lieu_id);
  const lieu = chemin[chemin.length - 1] || null;
  const capacites = capacitesDe(s.id);
  return {
    ...avecTrace(user, s),
    lieu, chemin, photo: demandes.photoDuLieu(chemin),
    capacites, capacite_max: capacites.reduce((m, c) => Math.max(m, c.capacite), 0),
    equipements: equipementsDe(s.id), installations: installationsDe(s.id), horaires: horairesDe(s.id),
  };
}

/** Texte de recherche d'une salle : codes et noms de son chemin, configurations et équipements, FR et NL. */
const texteDe = (f) => normaliser([...f.chemin.flatMap((l) => [l.code, l.nom_fr, l.nom_nl]),
  ...f.capacites.flatMap((c) => [c.libelle_fr, c.libelle_nl]), ...f.equipements.flatMap((e) => [e.libelle_fr, e.libelle_nl])].join(' '));
const correspond = (f, q) => { const t = texteDe(f); return normaliser(q).split(' ').filter(Boolean).every((m) => t.includes(m)); };
const nomTri = (f) => f.chemin.map((l) => l.code).join(' ');

/** Filtres communs à la liste et à la recherche : configuration, personnes, équipements (tous), accès PMR, texte. */
function filtrer(rows, { q, configuration_id: config, capacite_min: min, personnes, equipements, pmr }) {
  const voulus = equipements ? String(equipements).split(',').map(Number) : [];
  const n = personnes || min;
  return rows.filter((f) => {
    if (pmr && !f.pmr) return false;
    if (config && !f.capacites.some((c) => c.configuration_id === config && (!n || c.capacite >= n))) return false;
    if (!config && n && f.capacite_max < n) return false;
    if (voulus.length && !voulus.every((v) => f.equipements.some((e) => e.id === v))) return false;
    return !q || correspond(f, q);
  });
}

function toutes(user, { actives = true } = {}) {
  const rows = getDb().prepare(`SELECT ${COLUMNS} FROM salles WHERE entite_id = ? AND (is_active = 1 OR ? = 0)`).all(user.entiteId, actives ? 1 : 0);
  return rows.map((s) => fiche(user, s)).sort((a, b) => b.is_active - a.is_active || nomTri(a).localeCompare(nomTri(b)));
}

function list(user, { limit = 50, offset = 0, is_active: actif, ...filtres } = {}) {
  lecteur(user);
  let rows = toutes(user, { actives: !gere(user) });
  if (actif !== undefined) rows = rows.filter((f) => f.is_active === actif);
  rows = filtrer(rows, filtres);
  return { rows: rows.slice(offset, offset + limit), pagination: { total: rows.length, limit, offset } };
}

function get(user, id) {
  lecteur(user);
  return fiche(user, load(user, id));
}

/** Occupations d'une salle entre deux jours (AAAA-MM-JJ, bornes comprises), heure de Bruxelles (règle 4). */
function occupations(user, salleId, du, au) {
  const voit = (o) => o.demandeur_id === user.id || gere(user);
  return require('./reservations').occupationsSalle(salleId, du, au).map((o) => ({ date: o.date, debut: o.heure_debut, fin: o.heure_fin,
    ...(voit(o) ? { reservation_id: o.id, numero: o.numero, etat: o.etat, objet: o.objet, mienne: o.demandeur_id === user.id ? 1 : 0 } : {}) }));
}

/** Règle 3 : la salle accepte-t-elle ce créneau (ouverture, durée, prévenance, libre) ? Rend la liste des motifs de refus. */
function motifsRefus(f, { date, debut, fin, maintenant = new Date(), sansOccupation = false }) {
  const motifs = [];
  const h = f.horaires.find((x) => x.jour === jourIso(date));
  if (!h || debut < h.debut || fin > h.fin) motifs.push('fermee');
  const duree = minutes(fin) - minutes(debut);
  if (duree < f.duree_min_min || duree > f.duree_max_min) motifs.push('duree');
  // 0.29.0 (SAL-11) : fermeture de la salle (ou de toutes les salles de l'entité).
  if (f.id && require('./fermetures-salles').fermee(f.id, { date, debut, fin })) motifs.push('fermeture');
  const depart = `${date} ${debut}`;
  if (depart < local(new Date(maintenant.getTime() + f.prevenance_min_h * 3600000))) motifs.push('prevenance_min');
  if (depart > local(new Date(maintenant.getTime() + f.prevenance_max_j * 86400000))) motifs.push('prevenance_max');
  if (!sansOccupation) {
    const r = require('./reservations');
    if (r.conflits(f.id, r.occupation(f, date, debut, fin)).length) motifs.push('occupee');
  }
  return motifs;
}

function controlerCreneau({ date, debut, fin, maintenant = new Date() }) {
  dateRecue(date);
  if (minutes(fin) <= minutes(debut)) throw new AppError(409, 'CRENEAU_INVALIDE');
  if (`${date} ${debut}` < local(maintenant)) throw new AppError(409, 'CRENEAU_PASSE');
}

/** Règle 3 (SAL-02) : salles actives qui acceptent le créneau et répondent aux critères. */
function rechercher(user, { date, debut, fin, limit = 50, offset = 0, maintenant = new Date(), ...filtres }) {
  lecteur(user);
  controlerCreneau({ date, debut, fin, maintenant });
  const rows = filtrer(toutes(user), filtres).filter((f) => !motifsRefus(f, { date, debut, fin, maintenant }).length)
    .map((f) => {
      const n = filtres.personnes;
      const c = filtres.configuration_id ? f.capacites.find((x) => x.configuration_id === filtres.configuration_id) : null;
      return { ...f, capacite_retenue: c ? c.capacite : f.capacite_max, places_libres: n ? (c ? c.capacite : f.capacite_max) - n : null };
    });
  return { rows: rows.slice(offset, offset + limit), pagination: { total: rows.length, limit, offset }, creneau: { date, debut, fin } };
}

/** Règle 4 : semaine (lundi à dimanche) qui contient la date donnée, sinon aujourd'hui. */
function semaine(user, id, { du } = {}) {
  lecteur(user);
  const s = load(user, id);
  const ref = du || local(new Date()).slice(0, 10);
  const lundi = plusJours(ref, 1 - jourIso(ref));
  const dimanche = plusJours(lundi, 6);
  const horaires = horairesDe(s.id);
  const occ = occupations(user, s.id, lundi, dimanche);
  const fermetures = require('./fermetures-salles').deLaSalle(s.id, lundi, dimanche);
  const calendrier = require('./calendrier');
  const jours = Array.from({ length: 7 }, (_, i) => {
    const date = plusJours(lundi, i);
    const h = horaires.find((x) => x.jour === i + 1);
    return { date, jour: i + 1, ouverture: h ? { debut: h.debut, fin: h.fin } : null, occupations: occ.filter((o) => o.date === date),
      // 0.29.0 (SAL-11) : fermetures du jour (motif, heures ou journée entière) et jour non ouvré de l'administration.
      fermetures: fermetures.filter((x) => x.du <= date && date <= x.au).map((x) => ({ id: x.id, debut: x.heure_debut, fin: x.heure_fin,
        motif_libelle_fr: x.motif_libelle_fr, motif_libelle_nl: x.motif_libelle_nl, toutes: x.salle_id ? 0 : 1 })),
      non_ouvre: calendrier.jourNonOuvre(s.entite_id, date) };
  });
  return { salle_id: s.id, du: lundi, au: dimanche, aujourd_hui: local(new Date()).slice(0, 10), jours };
}

/** Champs : espaces retirés aux bords, texte vide → null. */
function nettoyer(data) {
  const out = {};
  for (const k of CHAMPS) {
    if (data[k] === undefined) continue;
    const v = typeof data[k] === 'string' ? data[k].trim() : data[k];
    out[k] = v === '' ? null : v;
  }
  return out;
}

/** Règle 1 : durées cohérentes et règles d'accès dans les deux langues ou dans aucune (fiche fusionnée). */
function controlerFiche(f) {
  if (f.duree_max_min < f.duree_min_min) throw new AppError(409, 'SALLE_DUREES');
  if (!f.regles_fr !== !f.regles_nl) throw new AppError(409, 'SALLE_REGLES_LANGUES');
}

/** 0.32.0 (règle 7) : consigne nettoyée (espaces aux bords, texte vide → null). */
const consigne = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

function controlerCapacites(entiteId, capacites, actuelles = []) {
  const vus = new Set();
  for (const c of capacites) {
    if (vus.has(c.configuration_id)) throw new AppError(409, 'SALLE_CONFIGURATION_DOUBLE');
    vus.add(c.configuration_id);
    if (!consigne(c.consigne_fr) !== !consigne(c.consigne_nl)) throw new AppError(409, 'SALLE_CONSIGNE_LANGUES', { configuration_id: c.configuration_id });
    listes.assertUsable(entiteId, 'configuration_salle', c.configuration_id, actuelles.includes(c.configuration_id) ? c.configuration_id : undefined);
  }
}
function controlerEquipements(entiteId, ids, actuels = []) {
  for (const v of ids) listes.assertUsable(entiteId, 'equipement_salle', v, actuels.includes(v) ? v : undefined);
}
function controlerInstallations(entiteId, ids, actuels = []) {
  for (const v of ids) listes.assertUsable(entiteId, 'installation_salle', v, actuels.includes(v) ? v : undefined);
}
function controlerHoraires(horaires) {
  const jours = new Set();
  for (const h of horaires) {
    if (jours.has(h.jour) || minutes(h.fin) <= minutes(h.debut)) throw new AppError(409, 'SALLE_HORAIRE_INVALIDE', { jour: h.jour });
    jours.add(h.jour);
  }
}

/** Remplace une liste liée ; rend { avant, apres } ou null sans changement. */
function remplacer(id, { lire, effacer, inserer }, nouvelles) {
  const db = getDb();
  const avant = lire(id);
  const cle = (l) => JSON.stringify(l);
  if (cle(avant) === cle(nouvelles)) return null;
  db.prepare(effacer).run(id);
  for (const x of nouvelles) db.prepare(inserer).run(id, ...Object.values(x));
  return { avant, apres: nouvelles };
}
const LIES = {
  // 0.33.0 (point 3) : durée d'installation de la configuration (minutes), pour la tâche « installation » de la logistique.
  capacites: { lire: (id) => getDb().prepare(`SELECT configuration_id, capacite, consigne_fr, consigne_nl, duree_installation_min, fixe FROM salle_capacites WHERE salle_id = ?
    ORDER BY configuration_id`).all(id),
    effacer: 'DELETE FROM salle_capacites WHERE salle_id = ?',
    inserer: 'INSERT INTO salle_capacites (salle_id, configuration_id, capacite, consigne_fr, consigne_nl, duree_installation_min, fixe) VALUES (?, ?, ?, ?, ?, ?, ?)',
    tri: (l) => l.map((c) => ({ configuration_id: c.configuration_id, capacite: c.capacite, consigne_fr: consigne(c.consigne_fr), consigne_nl: consigne(c.consigne_nl),
      duree_installation_min: c.duree_installation_min ?? null, fixe: c.fixe ? 1 : 0 }))
      .sort((a, b) => a.configuration_id - b.configuration_id) },
  equipements: { lire: (id) => getDb().prepare('SELECT valeur_id FROM salle_equipements WHERE salle_id = ? ORDER BY valeur_id').all(id),
    effacer: 'DELETE FROM salle_equipements WHERE salle_id = ?', inserer: 'INSERT INTO salle_equipements (salle_id, valeur_id) VALUES (?, ?)',
    tri: (l) => [...new Set(l)].sort((a, b) => a - b).map((v) => ({ valeur_id: v })) },
  installations: { lire: (id) => getDb().prepare('SELECT valeur_id FROM salle_installations WHERE salle_id = ? ORDER BY valeur_id').all(id),
    effacer: 'DELETE FROM salle_installations WHERE salle_id = ?', inserer: 'INSERT INTO salle_installations (salle_id, valeur_id) VALUES (?, ?)',
    tri: (l) => [...new Set(l)].sort((a, b) => a - b).map((v) => ({ valeur_id: v })) },
  horaires: { lire: (id) => getDb().prepare('SELECT jour, debut, fin FROM salle_horaires WHERE salle_id = ? ORDER BY jour').all(id),
    effacer: 'DELETE FROM salle_horaires WHERE salle_id = ?', inserer: 'INSERT INTO salle_horaires (salle_id, jour, debut, fin) VALUES (?, ?, ?, ?)',
    tri: (l) => l.map((h) => ({ jour: h.jour, debut: h.debut, fin: h.fin })).sort((a, b) => a.jour - b.jour) },
};

/** Horaire de l'entité, recopié à la création d'une salle sans horaire. */
const horaireEntite = (entiteId) => getDb().prepare('SELECT jour, debut, fin FROM horaires WHERE entite_id = ? AND debut IS NOT NULL AND fin IS NOT NULL ORDER BY jour')
  .all(entiteId);

function create(user, data, channel = 'api') {
  gestion(user);
  const entiteId = user.entiteId;
  const db = getDb();
  const l = db.prepare('SELECT id, entite_id, nature, code, is_active FROM lieux WHERE id = ?').get(data.lieu_id);
  if (!l || l.entite_id !== entiteId || l.nature !== 'local' || !l.is_active) throw new AppError(409, 'SALLE_LIEU_INVALIDE');
  const deja = db.prepare('SELECT id, is_active FROM salles WHERE lieu_id = ?').get(l.id);
  if (deja) throw new AppError(409, 'SALLE_EXISTE', { salle_id: deja.id, is_active: deja.is_active });
  const v = nettoyer(data);
  const defauts = { mode_confirmation: 'validation', pmr: 0, regles_fr: null, regles_nl: null, tampon_avant_min: 0, tampon_apres_min: 0, duree_min_min: 30,
    duree_max_min: 480, prevenance_min_h: 24, prevenance_max_j: 180, annulation_delai_h: 24 };
  const f = { ...defauts, ...v };
  controlerFiche(f);
  controlerCapacites(entiteId, data.capacites);
  controlerEquipements(entiteId, data.equipements || []);
  controlerInstallations(entiteId, data.installations || []);
  const horaires = data.horaires ?? horaireEntite(entiteId);
  controlerHoraires(horaires);
  const id = db.transaction(() => {
    const r = db.prepare(`INSERT INTO salles (entite_id, lieu_id, mode_confirmation, pmr, regles_fr, regles_nl, tampon_avant_min, tampon_apres_min,
      duree_min_min, duree_max_min, prevenance_min_h, prevenance_max_j, annulation_delai_h, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(entiteId, l.id, ...CHAMPS.map((k) => f[k]), user.id, user.id);
    const nouveau = r.lastInsertRowid;
    for (const [k, liste] of [['capacites', data.capacites], ['equipements', data.equipements || []], ['installations', data.installations || []], ['horaires', horaires]]) {
      remplacer(nouveau, LIES[k], LIES[k].tri(liste));
    }
    logAudit(user.id, 'salle.create', 'salle', nouveau, { lieu_id: l.id, code: l.code, capacites: LIES.capacites.tri(data.capacites), horaires_entite: data.horaires ? 0 : 1 },
      channel, entiteId);
    return nouveau;
  })();
  return fiche(user, load(user, id));
}

function update(user, id, data, channel = 'api') {
  gestion(user);
  const s = load(user, id);
  const v = nettoyer(data);
  if (data.is_active === 1) v.is_active = 1;
  controlerFiche({ ...s, ...v });
  // 0.32.0 (règle 7) : une capacité reçue sans consigne garde la consigne déjà écrite pour cette configuration.
  const actuelles = LIES.capacites.lire(id);
  const capacites = data.capacites ? data.capacites.map((c) => {
    const a = actuelles.find((x) => x.configuration_id === c.configuration_id);
    return { ...c, consigne_fr: c.consigne_fr === undefined ? a?.consigne_fr ?? null : c.consigne_fr, consigne_nl: c.consigne_nl === undefined ? a?.consigne_nl ?? null : c.consigne_nl,
      // 0.33.0 (point 3) : de même pour la durée d'installation ; point 4 : et pour la disposition fixe.
      duree_installation_min: c.duree_installation_min === undefined ? a?.duree_installation_min ?? null : c.duree_installation_min,
      fixe: c.fixe === undefined ? a?.fixe ?? 0 : c.fixe };
  }) : null;
  if (capacites) controlerCapacites(s.entite_id, capacites, actuelles.map((c) => c.configuration_id));
  if (data.equipements) controlerEquipements(s.entite_id, data.equipements, LIES.equipements.lire(id).map((e) => e.valeur_id));
  if (data.installations) controlerInstallations(s.entite_id, data.installations, LIES.installations.lire(id).map((e) => e.valeur_id));
  const recues = { ...data, ...(capacites ? { capacites } : {}) };
  let plansRetires = [];
  if (data.horaires) controlerHoraires(data.horaires);
  const db = getDb();
  db.transaction(() => {
    const diff = changements('salles', id, v);
    const details = { ...(diff || {}) };
    if (diff) {
      const { sets, params } = safeBuildUpdate(diff.apres, ['id']);
      if (diff.apres.is_active === 1) sets.push('motif_desactivation = NULL');
      db.prepare(`UPDATE salles SET ${sets.join(', ')}, updated_by = ?, updated_at = datetime('now') WHERE id = ?`).run(...params, user.id, id);
    }
    for (const k of ['capacites', 'equipements', 'installations', 'horaires']) {
      if (!recues[k]) continue;
      const c = remplacer(id, LIES[k], LIES[k].tri(recues[k]));
      if (c) details[k] = c;
    }
    // Règle 7 : une configuration retirée perd son plan (ligne effacée ici, fichier après l'enregistrement).
    if (capacites) {
      const gardees = new Set(capacites.map((c) => c.configuration_id));
      plansRetires = db.prepare('SELECT configuration_id, fichier FROM salle_plans WHERE salle_id = ?').all(id).filter((p) => !gardees.has(p.configuration_id));
      for (const p of plansRetires) db.prepare('DELETE FROM salle_plans WHERE salle_id = ? AND configuration_id = ?').run(id, p.configuration_id);
      if (plansRetires.length) details.plans_retires = plansRetires.map((p) => p.configuration_id);
    }
    if (Object.keys(details).length) {
      if (!diff) db.prepare("UPDATE salles SET updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(user.id, id);
      logAudit(user.id, 'salle.update', 'salle', id, details, channel, s.entite_id);
    }
  })();
  for (const p of plansRetires) effacerPlan(p.fichier);
  return fiche(user, load(user, id));
}

/* ---------- Plan d'une disposition (règle 7, comme la photo d'un article) ---------- */

const PLAN_NAME = /^[0-9a-f]{32}\.(jpg|png)$/;
function planPath(name) {
  if (!PLAN_NAME.test(name)) throw new AppError(500, 'INTERNAL');
  const p = path.resolve(PHOTOS_DIR, name);
  if (path.dirname(p) !== path.resolve(PHOTOS_DIR)) throw new AppError(500, 'INTERNAL');
  return p;
}
function effacerPlan(name) {
  if (!name) return;
  try { fs.unlinkSync(planPath(name)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
}
/** Configuration de la salle (sinon 404 : la salle n'a pas cette configuration). */
function configurationDe(salleId, configurationId) {
  if (!Number.isInteger(configurationId) || configurationId < 1) throw new AppError(400, 'VALIDATION');
  const c = getDb().prepare('SELECT configuration_id FROM salle_capacites WHERE salle_id = ? AND configuration_id = ?').get(salleId, configurationId);
  if (!c) throw new AppError(404, 'NOT_FOUND');
  return c;
}

/** Contrôle préalable au dépôt, avant la lecture du fichier : droit, module, cloison, salle active, configuration de la salle. */
function peutDeposerPlan(user, id, configurationId) {
  gestion(user);
  const s = load(user, id);
  if (!s.is_active) throw new AppError(409, 'SALLE_INACTIVE');
  configurationDe(id, configurationId);
}

function setPlan(user, id, configurationId, buf, announced, channel = 'api') {
  peutDeposerPlan(user, id, configurationId);
  if (!Buffer.isBuffer(buf) || !buf.length) throw new AppError(400, 'FILE_MISSING');
  const clean = controler(buf, announced, IMAGES);
  if (clean.error) throw new AppError(400, clean.error);
  fs.mkdirSync(PHOTOS_DIR, { recursive: true });
  const name = `${crypto.randomBytes(16).toString('hex')}.${clean.type === 'image/png' ? 'png' : 'jpg'}`;
  const target = planPath(name);
  fs.writeFileSync(`${target}.tmp`, clean.data);
  fs.renameSync(`${target}.tmp`, target);
  const db = getDb();
  const old = db.prepare('SELECT fichier FROM salle_plans WHERE salle_id = ? AND configuration_id = ?').get(id, configurationId);
  db.transaction(() => {
    db.prepare('DELETE FROM salle_plans WHERE salle_id = ? AND configuration_id = ?').run(id, configurationId);
    db.prepare('INSERT INTO salle_plans (salle_id, configuration_id, fichier, type, octets, auteur_id) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, configurationId, name, clean.type, clean.data.length, user.id);
    logAudit(user.id, old ? 'salle.plan.replace' : 'salle.plan.set', 'salle', id, { configuration_id: configurationId, type: clean.type, octets: clean.data.length },
      channel, user.entiteId);
  })();
  if (old) effacerPlan(old.fichier);
  return get(user, id);
}

/** Lecture du plan : toute personne qui a un rôle dans l'entité (règle 7). */
function planFile(user, id, configurationId) {
  lecteur(user);
  load(user, id);
  configurationDe(id, configurationId);
  const p = getDb().prepare('SELECT fichier, type FROM salle_plans WHERE salle_id = ? AND configuration_id = ?').get(id, configurationId);
  if (!p) throw new AppError(404, 'NO_PHOTO');
  const file = planPath(p.fichier);
  if (!fs.existsSync(file)) throw new AppError(404, 'NO_PHOTO');
  return { file, type: p.type };
}

/** Fichier du plan pour un usage interne du serveur (bon de travail) : sans contrôle de droit, null sans plan. */
function planInterne(salleId, configurationId) {
  const p = getDb().prepare('SELECT fichier, type FROM salle_plans WHERE salle_id = ? AND configuration_id = ?').get(salleId, configurationId);
  if (!p) return null;
  const file = planPath(p.fichier);
  return fs.existsSync(file) ? { file, type: p.type } : null;
}

function deletePlan(user, id, configurationId, channel = 'api') {
  gestion(user);
  load(user, id);
  configurationDe(id, configurationId);
  const db = getDb();
  const p = db.prepare('SELECT fichier FROM salle_plans WHERE salle_id = ? AND configuration_id = ?').get(id, configurationId);
  if (!p) throw new AppError(404, 'NO_PHOTO');
  db.transaction(() => {
    db.prepare('DELETE FROM salle_plans WHERE salle_id = ? AND configuration_id = ?').run(id, configurationId);
    logAudit(user.id, 'salle.plan.delete', 'salle', id, { configuration_id: configurationId }, channel, user.entiteId);
  })();
  effacerPlan(p.fichier);
  return get(user, id);
}

function deactivate(user, id, motif, channel = 'api') {
  gestion(user);
  const s = load(user, id);
  if (!s.is_active) throw new AppError(409, 'CANCELLED');
  const db = getDb();
  const resa = require('./reservations');
  db.transaction(() => {
    db.prepare("UPDATE salles SET is_active = 0, motif_desactivation = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(motif, user.id, id);
    // 0.29.0 (règle 6) : les réservations à venir sont annulées, avec le motif donné ; leurs demandeurs sont avertis.
    const aVenir = resa.aVenirDeLaSalle(id);
    for (const r of aVenir) resa.annulerParLeSysteme(db, user, r.id, { fr: `Salle désactivée : ${motif}`, nl: `Zaal gedeactiveerd: ${motif}` }, 'salle', channel);
    logAudit(user.id, 'salle.deactivate', 'salle', id, { motif, annulees: aVenir.length }, channel, s.entite_id);
  })();
  return fiche(user, load(user, id));
}

function resumeDesactivation(user, id, motif) {
  gestion(user);
  const s = load(user, id);
  if (!s.is_active) throw new AppError(409, 'CANCELLED');
  const f = fiche(user, s);
  return { action: 'deactivate_salle', salle: { id: s.id, lieu: f.lieu }, motif,
    reservations_annulees: require('./reservations').aVenirDeLaSalle(id).map((r) => ({ numero: r.numero, date: r.date, debut: r.heure_debut, fin: r.heure_fin })) };
}

module.exports = { list, get, rechercher, semaine, create, update, deactivate, resumeDesactivation, motifsRefus, controlerCreneau, occupations, jourIso, plusJours, heureRecue, dateRecue,
  peutDeposerPlan, setPlan, planFile, planInterne, deletePlan, gere };
