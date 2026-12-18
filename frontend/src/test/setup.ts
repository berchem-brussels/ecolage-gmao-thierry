/** Polyfills nécessaires à Ant Design 5 en jsdom (patron SAGA src/test/setup.ts). */
import '@testing-library/jest-dom/vitest';

window.matchMedia = window.matchMedia || ((query: string) => ({
  matches: false, media: query, onchange: null,
  addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
})) as unknown as typeof window.matchMedia;
class RO { observe() {} unobserve() {} disconnect() {} }
(window as unknown as { ResizeObserver: unknown }).ResizeObserver = (window as unknown as { ResizeObserver?: unknown }).ResizeObserver || RO;
window.scrollTo = window.scrollTo || (() => {});
// 0.18.0 (point 4) : pas de visite guidée automatique pendant les tests (VisiteGuidee.tsx) ; les tests de la visite l'ouvrent eux-mêmes.
window.localStorage.setItem('gmao.visite.auto', '0');
// 0.20.0 (livraison, travail `tests` de GitHub) : la machine de GitHub est plus lente que le bac à sable ; une attente
// `findBy…`/`waitFor` de 1 s (défaut) y échouait (accueil du service, compteur « à qualifier »). Attente portée à 5 s.
import { configure } from '@testing-library/react';
configure({ asyncUtilTimeout: 5000 });
// 0.21.1 (DV-173) : règle des champs de date et d'heure posée comme au démarrage de l'application (main.tsx).
import { installerSaisieDate } from '../saisieDate';
installerSaisieDate();
// 0.35.0 (reprise après le point 6) : un message ou une notification antd se fermait sur sa minuterie (3 s, 8 s) après
// le démontage de jsdom : « window is not defined », suite en code 1 (prestation.test.tsx au point 5, equipements.test.tsx
// à la reprise). rc-notification n'annule pas cette minuterie au démontage (sauf pauseOnHover). En test, aucun message
// ni notification ne lance de minuterie de fermeture : durée 0, même explicite (avis-fin-de-test.test.tsx).
import { message, notification } from 'antd';
message.config({ duration: 0 });
notification.config({ duration: 0 });
type Fn = (...a: unknown[]) => unknown;
const sorteMessages = ['success', 'error', 'info', 'warning', 'loading'] as const;
for (const sorte of sorteMessages) {
  const origine = message[sorte] as unknown as Fn;
  (message as unknown as Record<string, Fn>)[sorte] = (contenu: unknown, duree?: unknown, onClose?: unknown) => {
    if (contenu && typeof contenu === 'object' && 'content' in (contenu as object)) return origine({ ...(contenu as object), duration: 0 });
    return origine(contenu, 0, typeof duree === 'function' ? duree : onClose);
  };
}
const ouvrirMessage = message.open as unknown as Fn;
(message as unknown as Record<string, Fn>).open = (config: unknown) => ouvrirMessage({ ...(config as object), duration: 0 });
for (const sorte of ['open', 'success', 'error', 'info', 'warning'] as const) {
  const origine = notification[sorte] as unknown as Fn;
  (notification as unknown as Record<string, Fn>)[sorte] = (config: unknown) => origine({ ...(config as object), duration: 0 });
}
