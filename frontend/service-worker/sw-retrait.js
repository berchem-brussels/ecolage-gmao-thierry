/*
 * Retrait du service worker de la GMAO (0.24.0, étape 20, point 3 ; DV-217, retour arrière).
 *
 * À n'utiliser qu'en cas de retour arrière vers une version sans travail hors connexion (0.23.0 ou plus ancienne).
 * Une telle version répond à /sw.js par la page d'accueil : la mise à jour du service worker échoue alors en silence,
 * et un téléphone qui a ouvert la 0.24.0 garde son interface en cache, qui s'ouvre sans réseau et peut garder des
 * actions qu'une version plus ancienne ne sait pas traiter (pas de rejeu unique). Essayé le 03/12/2026 en conteneurs.
 *
 * Mode d'emploi (NOTES_LIVRAISON_v0.24.0.md, retour arrière) : après avoir déposé l'archive de l'ancienne version,
 * copier ce fichier dans frontend/dist/sw.js avant « docker compose build ». Au premier passage d'un appareil sur
 * l'application avec du réseau, le navigateur prend ce fichier comme nouvelle version du service worker, qui :
 *   1. efface les caches de l'application (noms commençant par « gmao- ») ;
 *   2. efface la base de l'appareil « gmao-hors-ligne » : journée, fiches et actions non envoyées (SEC-06 ; les actions
 *      encore en file sont perdues, d'où la consigne de faire reconnecter les ouvriers avant le retour arrière) ;
 *   3. se retire (unregister), puis recharge les pages ouvertes, qui reviennent du serveur.
 * Sans dépendance, comme sw.js.
 */
const PREFIXE_CACHE = 'gmao-';
const BASE_APPAREIL = 'gmao-hors-ligne';

/** Efface la base de l'appareil ; une base ouverte ailleurs (onglet) est effacée à sa fermeture, sans attendre. */
function effacerBase() {
  return new Promise((ok) => {
    try {
      const r = self.indexedDB.deleteDatabase(BASE_APPAREIL);
      r.onsuccess = () => ok(true);
      r.onerror = () => ok(false);
      r.onblocked = () => ok(false);
    } catch {
      ok(false);
    }
  });
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const nom of await self.caches.keys()) {
      if (nom.startsWith(PREFIXE_CACHE)) await self.caches.delete(nom);
    }
    await effacerBase();
    await self.registration.unregister();
    for (const client of await self.clients.matchAll({ type: 'window' })) {
      try { await client.navigate(client.url); } catch { /* page d'une autre origine ou déjà fermée */ }
    }
  })());
});

// Aucune requête n'est interceptée : tout passe par le réseau pendant le retrait.
