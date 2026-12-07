/**
 * Actions groupées du service technique sur une sélection de demandes (cahier des charges GES-07 ; version 0.26.0,
 * étape 21 B, point 0).
 *   1. Quatre actions, chacune par la fonction de l'action seule, demande par demande, avec tous ses contrôles :
 *      - affecter : toutes les tâches « à faire » de chaque demande (ni en cours, ni confiées à un prestataire) reçoivent
 *        la même équipe ou les mêmes ouvriers (un à dix), et la même date (et heure) si elle est donnée, sinon chacune
 *        garde la sienne (services/taches.js, affecter ; la durée de chaque tâche reste) ; une demande sans tâche à faire est refusée
 *        (AUCUNE_TACHE_A_AFFECTER) ;
 *      - priorite : nouvelle priorité avec un motif, sur une demande déjà qualifiée qui se requalifie (« Qualifiée »,
 *        « Planifiée » : services/qualification.js) ; catégorie, lieu et le reste de la qualification ne changent pas ;
 *        une demande pas encore qualifiée est refusée (PAS_QUALIFIEE) : la qualification reste un geste sur la fiche ;
 *      - attente : passage « En attente » avec un motif de la liste « motif_attente » et un commentaire facultatif lu par
 *        le demandeur (services/cycle.js, table des passages) ;
 *      - cloturer : passage « Clôturée » avec une cause de la liste « cause_panne » et un commentaire facultatif.
 *   2. Une à cinquante demandes. Chaque demande passe dans sa propre transaction : une demande refusée (passage interdit,
 *      autre entité, tâches figées…) n'empêche pas les autres ; le résultat dit lesquelles sont faites et pourquoi les
 *      autres ne le sont pas. Une demande d'une autre entité ou inconnue est refusée sans son numéro (cloison).
 *   3. Permission « demandes:traiter » (gestionnaire, responsable) ; sinon 403 avant tout.
 *   4. Journal : chaque action seule s'inscrit comme d'habitude ; une ligne « demande.actions_groupees » de plus dit
 *      l'action et les nombres (demandes, faites, refusées), jamais de texte libre.
 *   5. MCP : actions_groupees_demandes en deux appels (prepare_ décrit la sélection, confirm_ exécute).
 */
const { getDb } = require('../database');
const { AppError, messageOf } = require('../envelope');
const { logAudit } = require('../audit');
const { assertActif } = require('../modules');
const { rolesWith } = require('../roles');

const ACTIONS = ['affecter', 'priorite', 'attente', 'cloturer'];
const MAX = 50;
const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));

/** Règles 1 et 3 : droits et paramètres de l'action, sans rien écrire. */
function controler(user, data) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!peut(user, 'demandes:traiter')) throw new AppError(403, 'FORBIDDEN');
  assertActif('demandes');
  const ids = [...new Set(data.ids || [])];
  if (!ids.length || ids.length > MAX) throw new AppError(400, 'VALIDATION', [`ids: 1 à ${MAX} demandes`]);
  if (!ACTIONS.includes(data.action)) throw new AppError(400, 'VALIDATION', ['action']);
  const manque = (champ) => { throw new AppError(400, 'VALIDATION', [`${champ}: requis pour ${data.action}`]); };
  if (data.action === 'affecter') {
    const ouvriers = data.ouvriers || [];
    if (!ouvriers.length && !data.equipe_id) throw new AppError(409, 'AFFECTATION_REQUISE');
    if (ouvriers.length && data.equipe_id) throw new AppError(409, 'AFFECTATION_DOUBLE');
  }
  if (data.action === 'priorite') {
    if (!data.priorite) manque('priorite');
    if (!data.motif_priorite) manque('motif_priorite');
  }
  if ((data.action === 'attente' || data.action === 'cloturer') && !data.motif_id) manque('motif_id');
  return ids;
}

/** Une demande de la sélection : celle de l'entité active, ou null (inconnue ou d'une autre entité). */
const charger = (user, id) => {
  const d = getDb().prepare('SELECT id, entite_id, numero, etat, categorie_id, lieu_id, qualifiee_le FROM demandes WHERE id = ?').get(id);
  return d && d.entite_id === user.entiteId ? d : null;
};

/** Règle 1 : l'action sur une demande, par la fonction de l'action seule. */
function agir(user, d, data, channel) {
  if (data.action === 'affecter') {
    const taches = require('./taches');
    const aFaire = getDb().prepare("SELECT id, date_prevue, heure_debut FROM demande_taches WHERE demande_id = ? AND etat = 'a_faire' AND prestataire_id IS NULL ORDER BY rang").all(d.id);
    if (!aFaire.length) throw new AppError(409, 'AUCUNE_TACHE_A_AFFECTER');
    const affectation = data.equipe_id ? { equipe_id: data.equipe_id, ouvriers: [] } : { ouvriers: data.ouvriers, equipe_id: null };
    for (const t of aFaire) {
      // Sans date donnée, chaque tâche garde la sienne (et son heure) ; avec une date, l'heure donnée ou aucune.
      const quand = data.date_prevue ? { date_prevue: data.date_prevue, heure_debut: data.heure_debut ?? null } : { date_prevue: t.date_prevue, heure_debut: t.heure_debut };
      taches.affecter(user, t.id, { ...affectation, prestataire_id: null, ...quand }, channel);
    }
    return;
  }
  if (data.action === 'priorite') {
    if (!d.qualifiee_le || !['qualifiee', 'planifiee'].includes(d.etat)) throw new AppError(409, 'PAS_QUALIFIEE', { etat: d.etat });
    require('./qualification').qualifier(user, d.id, { categorie_id: d.categorie_id, lieu_id: d.lieu_id, priorite: data.priorite, motif_priorite: data.motif_priorite }, channel);
    return;
  }
  const etat = data.action === 'attente' ? 'en_attente' : 'cloturee';
  require('./cycle').appliquer(user, d.id, { etat, motif_id: data.motif_id, ...(data.commentaire ? { commentaire: data.commentaire } : {}) }, channel);
}

/** Règles 1 à 4 : exécute l'action sur chaque demande ; rend { action, total, faites, refusees }. */
function executer(user, data, channel = 'api') {
  const ids = controler(user, data);
  const faites = [];
  const refusees = [];
  for (const id of ids) {
    const d = charger(user, id);
    if (!d) { refusees.push({ id, numero: null, code: 'NOT_FOUND', message: messageOf(user.lang, new AppError(404, 'NOT_FOUND')) }); continue; }
    try {
      agir(user, d, data, channel);
      faites.push({ id: d.id, numero: d.numero });
    } catch (e) {
      if (!(e instanceof AppError)) throw e;
      refusees.push({ id: d.id, numero: d.numero, code: e.code, message: messageOf(user.lang, e), ...(e.details && !Array.isArray(e.details) ? { details: e.details } : {}) });
    }
  }
  logAudit(user.id, 'demande.actions_groupees', 'entite', user.entiteId, { action: data.action, demandes: ids.length, faites: faites.length, refusees: refusees.length },
    channel, user.entiteId);
  return { action: data.action, total: ids.length, faites, refusees };
}

/** Règle 5 : description avant confirmation (MCP prepare_actions_groupees_demandes) ; rien n'est écrit. */
function decrire(user, data) {
  const ids = controler(user, data);
  const demandes = ids.map((id) => charger(user, id)).filter(Boolean).map((d) => ({ id: d.id, numero: d.numero, etat: d.etat }));
  const { ids: _i, ...parametres } = data;
  return { action: 'actions_groupees_demandes', type: data.action, parametres: { ...parametres, motif_priorite: parametres.motif_priorite ? 1 : undefined, commentaire: parametres.commentaire ? 1 : undefined },
    demandes, inconnues: ids.length - demandes.length };
}

module.exports = { executer, decrire, ACTIONS, MAX };
