/**
 * Heure du geste (0.24.0, étape 20, point 2 ; cahier des charges OUV-07).
 *
 * Une action faite sans réseau sur le téléphone de l'ouvrier part plus tard, au retour du réseau. Son heure est celle du
 * geste (bouton touché), pas celle de l'arrivée au serveur : routes/actions-appareil.js la lit dans l'en-tête X-Fait-Le
 * et la pose ici pour la durée de la requête. Les services des tâches qui notent une heure (démarrer, terminer, pause,
 * reprise, mise en attente, reprise après attente, compte rendu) la prennent par maintenant().
 *
 * Contexte de la requête par AsyncLocalStorage (module de Node, aucune dépendance) : rien ne fuit d'une requête à une
 * autre ; hors de ce contexte, maintenant() rend l'heure du serveur.
 */
const { AsyncLocalStorage } = require('async_hooks');

const contexte = new AsyncLocalStorage();

/** Heure du geste si la requête en porte une, sinon l'heure du serveur. */
function maintenant() {
  const c = contexte.getStore();
  return c && c.faitLe ? new Date(c.faitLe.getTime()) : new Date();
}

/** Vrai si la requête en cours porte une heure de geste (action faite sans réseau). */
const geste = () => !!(contexte.getStore() && contexte.getStore().faitLe);

/** Lance fn avec l'heure du geste donnée (Date) ; null : l'heure du serveur. */
function avec(faitLe, fn) {
  return contexte.run({ faitLe }, fn);
}

module.exports = { maintenant, geste, avec };
