/**
 * 0.34.0 (« Voir comme », point 1 ; DV-236) : contexte « lecture seule » d'une requête faite pendant une vue.
 * Le contrôle d'accès refuse déjà toute écriture HTTP (403 VUE_LECTURE_SEULE) ; ce contexte est la seconde barrière :
 * pendant une requête de vue, la couche d'accès aux données refuse toute écriture en base, sauf le journal d'audit et la
 * ligne de session elle-même (fin de vue, déconnexion). Une lecture qui écrirait en passant (marque de lecture, etc.)
 * est donc refusée au lieu d'écrire au nom de la personne vue.
 */
const { AsyncLocalStorage } = require('async_hooks');

const stockage = new AsyncLocalStorage();

// Seules écritures permises pendant une vue : le journal, la fin de la vue et la fermeture de la session.
const PERMISES = [
  /^\s*INSERT INTO audit_log\b/i,
  /^\s*UPDATE sessions SET vue_user_id = NULL, vue_role = NULL, vue_debut = NULL WHERE id = \?\s*$/i,
  /^\s*DELETE FROM sessions WHERE id = \?\s*$/i,
];

/** Exécute fn dans le contexte d'une vue (identifiant de l'acteur réel). */
const executer = (acteurId, fn) => stockage.run({ acteurId }, fn);

/** Vrai si la requête en cours est faite pendant une vue. */
const active = () => !!stockage.getStore();

/** Lève si l'instruction SQL écrit en base pendant une vue (sauf les écritures permises). */
function controler(sql) {
  if (!stockage.getStore()) return;
  if (PERMISES.some((re) => re.test(sql))) return;
  const { AppError } = require('./envelope');
  throw new AppError(403, 'VUE_LECTURE_SEULE');
}

module.exports = { executer, active, controler };
