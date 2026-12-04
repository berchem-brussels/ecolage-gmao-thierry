/*
 * Service worker de la GMAO, écrit à la main sans dépendance (0.24.0, étape 20, point 0 ; cahier des charges ERG-10,
 * OUV-07 ; standard v3.3, section 12.7).
 *
 * Rôle au point 0 : garder l'application elle-même sur l'appareil pour qu'elle s'ouvre sans réseau.
 * - À l'installation, il met en cache la page d'entrée, la page « Hors connexion », l'icône et tous les fichiers de la
 *   construction (scripts, styles, polices latines) : la liste FICHIERS est écrite par vite.config.ts au moment de la
 *   construction (les écrans sont découpés en morceaux qu'index.html ne cite pas). Un fichier absent fait échouer
 *   l'installation : l'ancien service worker reste en place, rien n'est à moitié gardé.
 * - Navigation : réseau d'abord (une version installée sur le serveur se voit tout de suite) ; sans réseau, la page
 *   d'entrée gardée ; à défaut, la page « Hors connexion ».
 * - Fichiers de la construction (/assets/) : cache d'abord ; leurs noms changent à chaque construction.
 * - Appels à l'API (/api/) : jamais touchés ni gardés par le service worker. Les données de l'ouvrier gardées hors
 *   connexion (SEC-06) sont tenues par l'application elle-même, et effacées à la déconnexion (point 1).
 * - Seules les requêtes GET de la même origine sont traitées ; tout le reste passe tel quel.
 * À l'activation, les caches des versions précédentes sont effacés.
 */
const VERSION = 'dev'; // remplacé à la construction : version de l'application et empreinte de la liste des fichiers
const FICHIERS = []; // remplacé à la construction
const CACHE = `gmao-${VERSION}`;
const ENTREE = '/index.html';
const HORS_CONNEXION = '/hors-connexion.html';
const FIXES = [ENTREE, HORS_CONNEXION, '/icone.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Requêtes sans cache HTTP : on garde ce que le serveur sert maintenant, pas une copie du navigateur.
    await cache.addAll([...FIXES, ...FICHIERS].map((url) => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const nom of await caches.keys()) {
      if (nom.startsWith('gmao-') && nom !== CACHE) await caches.delete(nom);
    }
    await self.clients.claim();
  })());
});

async function navigation(request) {
  try {
    return await fetch(request);
  } catch (e) {
    const cache = await caches.open(CACHE);
    return (await cache.match(ENTREE)) || (await cache.match(HORS_CONNEXION)) || Response.error();
  }
}

async function fichier(request) {
  const cache = await caches.open(CACHE);
  const garde = await cache.match(request);
  if (garde) return garde;
  const reponse = await fetch(request);
  if (reponse.ok) await cache.put(request, reponse.clone());
  return reponse;
}

async function autre(request) {
  try {
    return await fetch(request);
  } catch (e) {
    const garde = await (await caches.open(CACHE)).match(request);
    if (garde) return garde;
    throw e;
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (request.mode === 'navigate') event.respondWith(navigation(request));
  else if (url.pathname.startsWith('/assets/')) event.respondWith(fichier(request));
  else event.respondWith(autre(request));
});
