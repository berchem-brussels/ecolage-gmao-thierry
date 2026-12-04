/**
 * Écriture du service worker à la construction (0.24.0, étape 20, point 0 ; ERG-10, standard v3.3 section 12.7).
 * Module de vite.config.ts, sans dépendance : il lit service-worker/sw.js, y inscrit la liste des fichiers à garder sur
 * l'appareil et la version, puis le dépose à la racine de la construction (`dist/sw.js`).
 *
 * Fichiers gardés : tous les scripts et styles de la construction, et les polices Inter des jeux latin et latin étendu
 * en woff2 (français et néerlandais ; les autres jeux, chargés à la demande, retombent sur la police du système sans
 * réseau). Jamais les captures de l'aide, trop lourdes pour la place qu'un téléphone laisse à une application web.
 * La version porte l'empreinte de la liste : une construction nouvelle donne un service worker nouveau, que le
 * navigateur installe à la visite suivante.
 */
import { createHash } from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Plugin } from 'vite';

export const MARQUE_VERSION = "const VERSION = 'dev';";
export const MARQUE_FICHIERS = 'const FICHIERS = [];';

/** Fichiers de la construction à garder sur l'appareil, en chemins absolus du site, triés. */
export function fichiersAGarder(noms: string[]): string[] {
  return noms
    .filter((n) => /\.(js|css)$/.test(n) || /(^|\/)inter-latin(-ext)?-\d{3}-normal-[^/]+\.woff2$/.test(n))
    .map((n) => `/${n.replace(/^\/+/, '')}`)
    .sort();
}

/** Texte du service worker avec la version et la liste ; erreur si une marque manque (modèle modifié sans le dire). */
export function ecrireServiceWorker(modele: string, version: string, fichiers: string[]): string {
  if (!modele.includes(MARQUE_VERSION) || !modele.includes(MARQUE_FICHIERS)) throw new Error('service-worker/sw.js : marque de construction introuvable');
  const empreinte = createHash('sha256').update(fichiers.join('\n')).digest('hex').slice(0, 10);
  return modele
    .replace(MARQUE_VERSION, `const VERSION = ${JSON.stringify(`${version}-${empreinte}`)};`)
    .replace(MARQUE_FICHIERS, `const FICHIERS = ${JSON.stringify(fichiers)};`);
}

/** Module de Vite : après les autres (polices émises par les styles comprises), dépose sw.js dans la construction. */
export function serviceWorker(racine: string): Plugin {
  return {
    name: 'gmao-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const modele = fs.readFileSync(path.join(racine, 'service-worker', 'sw.js'), 'utf8');
      const version = JSON.parse(fs.readFileSync(path.join(racine, 'package.json'), 'utf8')).version as string;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: ecrireServiceWorker(modele, version, fichiersAGarder(Object.keys(bundle))) });
    },
  };
}
