/**
 * Application installable (0.24.0, étape 20, point 0 ; ERG-10 ; standard v3.3, section 12.7).
 * Enregistre le service worker écrit à la main (`/sw.js`, construit par service-worker/construire.ts) dans la version
 * construite seulement : le serveur de développement de Vite n'en a pas. L'enregistrement attend la fin du chargement
 * de la page pour ne pas la ralentir.
 *
 * Un navigateur refuse le service worker sur un site dont il ne reconnaît pas le certificat (certificat auto-signé
 * accepté à la main, par exemple) : l'application marche alors comme avant, sans s'ouvrir hors connexion. L'état est
 * gardé dans `etatServiceWorker` pour l'aide et les contrôles ; il n'est jamais montré comme une erreur.
 */
export type EtatServiceWorker = 'absent' | 'en_cours' | 'actif' | 'refuse';

let etat: EtatServiceWorker = 'absent';
export const etatServiceWorker = () => etat;

export function enregistrerServiceWorker(prod = import.meta.env.PROD, nav: Navigator = navigator, win: Window = window): void {
  if (!prod || !nav || !('serviceWorker' in nav)) return;
  const lancer = () => {
    etat = 'en_cours';
    nav.serviceWorker.register('/sw.js', { scope: '/' })
      .then(() => { etat = 'actif'; })
      .catch(() => { etat = 'refuse'; });
  };
  if (win.document.readyState === 'complete') lancer();
  else win.addEventListener('load', lancer, { once: true });
}

/** Couleur du thème du navigateur (barre d'état d'Android, fenêtre de l'application installée) : couleur principale. */
export function poserCouleurTheme(couleur: string, doc: Document = document): void {
  let meta = doc.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = doc.createElement('meta');
    meta.name = 'theme-color';
    doc.head.appendChild(meta);
  }
  meta.content = couleur;
}
