/**
 * Application installable (0.24.0, étape 20, point 0 ; ERG-10, OUV-07 ; standard v3.3, section 12.7) :
 * service worker écrit à la main (liste des fichiers écrite à la construction, installation, activation, réponses
 * selon la requête), enregistrement dans la version construite seulement, couleur du thème, liens du manifeste,
 * page « Hors connexion », règle nginx du service worker, bandeau « Pas de réseau », panneau de l'icône.
 */
import fs from 'fs';
import { fileURLToPath } from 'url';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { MemoryRouter } from 'react-router-dom';
import { ecrireServiceWorker, fichiersAGarder, MARQUE_FICHIERS, MARQUE_VERSION } from '../../service-worker/construire';
import { enregistrerServiceWorker, etatServiceWorker, poserCouleurTheme } from '../installation';
import BandeauConnexion from '../components/BandeauConnexion';
import IconePanel from '../components/IconePanel';
import { I18nProvider } from '../contexts/I18nContext';
import { FALLBACK_SETTINGS, SettingsProvider, type InstanceSettings } from '../contexts/SettingsContext';
import * as photo from '../photo';
import { answer } from '../components/Chatbot';

const lire = (rel: string) => fs.readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const MODELE = lire('../../service-worker/sw.js');
const VERSION = JSON.parse(lire('../../package.json')).version as string;

describe('service worker : liste des fichiers écrite à la construction', () => {
  it('garde scripts, styles et polices latines woff2 ; jamais les autres polices, les cartes ni les captures de l’aide', () => {
    expect(fichiersAGarder([
      'assets/index-A1.js', 'assets/index-B2.css', 'assets/PlanningPage-C3.js', 'assets/inter-latin-400-normal-D4.woff2',
      'assets/inter-latin-ext-700-normal-E5.woff2', 'assets/inter-latin-400-normal-F6.woff', 'assets/inter-cyrillic-400-normal-G7.woff2',
      'assets/index-A1.js.map', 'aide-captures/fr/demandes.jpg', 'index.html', 'sw.js',
    ])).toEqual(['/assets/PlanningPage-C3.js', '/assets/index-A1.js', '/assets/index-B2.css', '/assets/inter-latin-400-normal-D4.woff2',
      '/assets/inter-latin-ext-700-normal-E5.woff2', '/sw.js']);
  });

  it('écrit la version et la liste ; une construction différente donne une version différente', () => {
    expect(MODELE).toContain(MARQUE_VERSION);
    expect(MODELE).toContain(MARQUE_FICHIERS);
    const a = ecrireServiceWorker(MODELE, VERSION, ['/assets/a.js']);
    const b = ecrireServiceWorker(MODELE, VERSION, ['/assets/b.js']);
    // Comparaison de textes, sans expression régulière construite depuis la version (alerte CodeQL de la demande #42).
    const versionEcrite = a.match(/const VERSION = "([^"]+)";/)![1];
    expect(versionEcrite.startsWith(`${VERSION}-`)).toBe(true);
    expect(versionEcrite.slice(VERSION.length + 1)).toMatch(/^[0-9a-f]{10}$/);
    expect(a).toContain('const FICHIERS = ["/assets/a.js"];');
    expect(a).not.toContain(MARQUE_VERSION);
    expect(a.match(/const VERSION = "[^"]+"/)![0]).not.toEqual(b.match(/const VERSION = "[^"]+"/)![0]);
  });

  it('refuse un modèle sans ses marques', () => {
    expect(() => ecrireServiceWorker(MODELE.replace(MARQUE_FICHIERS, 'const FICHIERS = ["/x"];'), VERSION, [])).toThrow(/marque/);
  });

  it('écrit à la main, sans dépendance ni importScripts', () => {
    expect(MODELE).not.toMatch(/importScripts|workbox|require\(|import /);
  });
});

/** Environnement de service worker simulé : caches, réseau et événements. */
function environnement({ reseau = true, cachesPresents = {} as Record<string, string[]> } = {}) {
  const ORIGINE = 'https://app.test';
  const chemin = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, ORIGINE).pathname;
  const caches = new Map<string, Map<string, { de: string; ok: boolean; clone: () => unknown }>>();
  for (const [nom, cles] of Object.entries(cachesPresents)) caches.set(nom, new Map(cles.map((c) => [c, { de: 'ancien', ok: true, clone() { return this; } }])));
  const appels: string[] = [];
  const reponse = (de: string) => ({ de, ok: true, clone() { return this; } });
  const fetch = vi.fn(async (r: string | { url: string; cache?: string }) => {
    appels.push(`${chemin(r)}${typeof r === 'object' && r.cache ? ` (${r.cache})` : ''}`);
    if (!reseau) throw new TypeError('Failed to fetch');
    return reponse(`réseau ${chemin(r)}`);
  });
  const cacheDe = (nom: string) => {
    if (!caches.has(nom)) caches.set(nom, new Map());
    const m = caches.get(nom)!;
    return {
      addAll: async (reqs: { url: string }[]) => { for (const r of reqs) m.set(chemin(r), await fetch(r)); },
      match: async (r: string | { url: string }) => m.get(chemin(r)),
      put: async (r: string | { url: string }, v: { de: string; ok: boolean; clone: () => unknown }) => { m.set(chemin(r), v); },
    };
  };
  const cachesApi = {
    open: async (nom: string) => cacheDe(nom),
    keys: async () => [...caches.keys()],
    delete: async (nom: string) => caches.delete(nom),
  };
  const ecouteurs: Record<string, (e: unknown) => void> = {};
  const self = {
    location: { origin: ORIGINE },
    addEventListener: (type: string, f: (e: unknown) => void) => { ecouteurs[type] = f; },
    skipWaiting: vi.fn(async () => {}),
    clients: { claim: vi.fn(async () => {}) },
  };
  class FakeRequest { url: string; cache?: string; constructor(url: string, init?: { cache?: string }) { this.url = new URL(url, ORIGINE).href; this.cache = init?.cache; } }
  const code = ecrireServiceWorker(MODELE, '9.9.9', ['/assets/index-A.js', '/assets/index-B.css']);
  new Function('self', 'caches', 'fetch', 'Request', 'Response', 'URL', code)(self, cachesApi, fetch, FakeRequest, { error: () => ({ de: 'erreur' }) }, URL);
  const declencher = async (type: string, extra: Record<string, unknown> = {}) => {
    let attente: Promise<unknown> | null = null;
    let repondu: Promise<unknown> | null = null;
    ecouteurs[type]({ ...extra, waitUntil: (p: Promise<unknown>) => { attente = p; }, respondWith: (p: Promise<unknown>) => { repondu = p; } });
    if (attente) await attente;
    return repondu ? await repondu : undefined;
  };
  const requete = (url: string, { method = 'GET', mode = 'cors' } = {}) => ({ request: { url: new URL(url, ORIGINE).href, method, mode } });
  return { caches, appels, self, fetch, declencher, requete, set reseau(v: boolean) { reseau = v; } };
}

describe('service worker : installation et activation', () => {
  it('installation : page d’entrée, page hors connexion, icône et fichiers de la construction, sans cache HTTP ; prise de main aussitôt', async () => {
    const env = environnement();
    await env.declencher('install');
    expect(env.appels).toEqual(['/index.html (reload)', '/hors-connexion.html (reload)', '/icone.svg (reload)', '/assets/index-A.js (reload)', '/assets/index-B.css (reload)']);
    expect([...env.caches.keys()]).toEqual([expect.stringMatching(/^gmao-9\.9\.9-[0-9a-f]{10}$/)]);
    expect(env.self.skipWaiting).toHaveBeenCalled();
  });

  it('installation sans réseau : échec, rien n’est pris en main à moitié', async () => {
    const env = environnement({ reseau: false });
    await expect(env.declencher('install')).rejects.toThrow();
    expect(env.self.skipWaiting).not.toHaveBeenCalled();
  });

  it('activation : caches des versions précédentes effacés, autres caches du site gardés', async () => {
    const env = environnement({ cachesPresents: { 'gmao-0.23.0-aaaaaaaaaa': ['/index.html'], 'autre-cache': ['/x'] } });
    await env.declencher('install');
    await env.declencher('activate');
    const restants = [...env.caches.keys()];
    expect(restants).toHaveLength(2);
    expect(restants).toContain('autre-cache');
    expect(restants.find((n) => n !== 'autre-cache')).toMatch(/^gmao-9\.9\.9-[0-9a-f]{10}$/);
    expect(env.self.clients.claim).toHaveBeenCalled();
  });
});

describe('service worker : réponses', () => {
  it('ne touche ni l’API, ni une écriture, ni une autre origine', async () => {
    const env = environnement();
    expect(await env.declencher('fetch', env.requete('/api/taches'))).toBeUndefined();
    expect(await env.declencher('fetch', env.requete('/api/auth/me', { mode: 'navigate' }))).toBeUndefined();
    expect(await env.declencher('fetch', env.requete('/demandes', { method: 'POST' }))).toBeUndefined();
    expect(await env.declencher('fetch', env.requete('https://ailleurs.test/x.js'))).toBeUndefined();
  });

  it('navigation : réseau d’abord ; sans réseau, page d’entrée gardée ; à défaut, page « Hors connexion »', async () => {
    const env = environnement();
    expect(await env.declencher('fetch', env.requete('/ma-journee', { mode: 'navigate' }))).toMatchObject({ de: 'réseau /ma-journee' });
    await env.declencher('install');
    env.reseau = false;
    expect(await env.declencher('fetch', env.requete('/ma-journee', { mode: 'navigate' }))).toMatchObject({ de: 'réseau /index.html' });
    const nom = [...env.caches.keys()][0];
    env.caches.get(nom)!.delete('/index.html');
    expect(await env.declencher('fetch', env.requete('/demandes', { mode: 'navigate' }))).toMatchObject({ de: 'réseau /hors-connexion.html' });
  });

  it('fichiers de la construction : cache d’abord, gardés au premier chargement', async () => {
    const env = environnement();
    await env.declencher('install');
    env.appels.length = 0;
    expect(await env.declencher('fetch', env.requete('/assets/index-A.js'))).toMatchObject({ de: 'réseau /assets/index-A.js' });
    expect(env.appels).toEqual([]); // servi par le cache
    await env.declencher('fetch', env.requete('/assets/inter-greek-400-normal-Z.woff2'));
    expect(env.appels).toEqual(['/assets/inter-greek-400-normal-Z.woff2']);
    env.reseau = false;
    expect(await env.declencher('fetch', env.requete('/assets/inter-greek-400-normal-Z.woff2'))).toMatchObject({ de: 'réseau /assets/inter-greek-400-normal-Z.woff2' });
  });

  it('autres fichiers : réseau, puis copie gardée sans réseau', async () => {
    const env = environnement();
    await env.declencher('install');
    env.reseau = false;
    expect(await env.declencher('fetch', env.requete('/icone.svg'))).toMatchObject({ de: 'réseau /icone.svg' });
    await expect(env.declencher('fetch', env.requete('/aide-captures/fr/x.jpg'))).rejects.toThrow();
  });
});

// 0.24.0 (point 3, DV-217) : fichier livré pour le retour arrière vers une version sans service worker.
describe('service worker de retrait (retour arrière)', () => {
  const RETRAIT = lire('../../service-worker/sw-retrait.js');
  function monter(bloquee = false) {
    const ecoute: Record<string, (e: { waitUntil?: (p: Promise<unknown>) => void }) => void> = {};
    const journal: string[] = [];
    const caches = ['gmao-0.24.0-abc', 'gmao-0.23.9-def', 'autre-appli'];
    const self = {
      addEventListener: (t: string, f: (e: { waitUntil?: (p: Promise<unknown>) => void }) => void) => { ecoute[t] = f; },
      skipWaiting: () => { journal.push('skipWaiting'); },
      caches: { keys: async () => [...caches], delete: async (n: string) => { journal.push(`cache ${n}`); caches.splice(caches.indexOf(n), 1); return true; } },
      indexedDB: { deleteDatabase: (n: string) => {
        journal.push(`base ${n}`);
        const r: { onsuccess?: () => void; onblocked?: () => void; onerror?: () => void } = {};
        setTimeout(() => (bloquee ? r.onblocked?.() : r.onsuccess?.()), 0);
        return r;
      } },
      registration: { unregister: async () => { journal.push('unregister'); return true; } },
      clients: { matchAll: async () => [{ url: 'https://x/ma-journee', navigate: async (u: string) => { journal.push(`recharge ${u}`); } }] },
    };
    new Function('self', RETRAIT)(self);
    return { ecoute, journal, caches };
  }
  it('installation : prend la place tout de suite', () => {
    const m = monter();
    m.ecoute.install({});
    expect(m.journal).toEqual(['skipWaiting']);
  });
  it('activation : caches de l’application et base de l’appareil effacés, retrait, pages rechargées, dans cet ordre', async () => {
    const m = monter();
    let attente: Promise<unknown> = Promise.resolve();
    m.ecoute.activate({ waitUntil: (p) => { attente = p; } });
    await attente;
    expect(m.journal).toEqual(['cache gmao-0.24.0-abc', 'cache gmao-0.23.9-def', 'base gmao-hors-ligne', 'unregister', 'recharge https://x/ma-journee']);
    expect(m.caches).toEqual(['autre-appli']);
  });
  it('base ouverte ailleurs (effacement bloqué) : le retrait se fait quand même', async () => {
    const m = monter(true);
    let attente: Promise<unknown> = Promise.resolve();
    m.ecoute.activate({ waitUntil: (p) => { attente = p; } });
    await attente;
    expect(m.journal).toContain('unregister');
  });
  it('aucune requête interceptée', () => {
    expect(monter().ecoute.fetch).toBeUndefined();
  });
});

describe('enregistrement et couleur du thème', () => {
  it('pas de service worker hors de la version construite ni sans prise en charge', () => {
    const register = vi.fn(async () => ({}));
    enregistrerServiceWorker(false, { serviceWorker: { register } } as unknown as Navigator, window);
    enregistrerServiceWorker(true, {} as Navigator, window);
    expect(register).not.toHaveBeenCalled();
  });

  it('version construite : /sw.js enregistré à la racine ; un refus (certificat non reconnu) est noté sans erreur', async () => {
    const register = vi.fn(async () => ({}));
    enregistrerServiceWorker(true, { serviceWorker: { register } } as unknown as Navigator, window);
    expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
    await waitFor(() => expect(etatServiceWorker()).toBe('actif'));
    const refus = vi.fn(async () => { throw new Error('SecurityError: An SSL certificate error occurred'); });
    enregistrerServiceWorker(true, { serviceWorker: { register: refus } } as unknown as Navigator, window);
    await waitFor(() => expect(etatServiceWorker()).toBe('refuse'));
  });

  it('couleur du thème posée puis changée dans une seule balise', () => {
    poserCouleurTheme('#123456');
    poserCouleurTheme('#654321');
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    expect(metas).toHaveLength(1);
    expect((metas[0] as HTMLMetaElement).content).toBe('#654321');
  });
});

describe('fichiers servis', () => {
  it('index.html : manifeste et icône de l’écran d’accueil servis par l’API, couleur du thème', () => {
    const html = lire('../../index.html');
    expect(html).toContain('<link rel="manifest" href="/api/manifest.webmanifest" />');
    expect(html).toContain('<link rel="apple-touch-icon" href="/api/icone/180" />');
    expect(html).toContain('<meta name="theme-color"');
    expect(html).not.toMatch(/user-scalable|maximum-scale/);
  });

  it('page « Hors connexion » : sans script, français et néerlandais, retour à l’application', () => {
    const html = lire('../../public/hors-connexion.html');
    expect(html).not.toMatch(/<script/i);
    expect(html).toContain('<html lang="fr">');
    expect(html).toContain('<section lang="nl">');
    expect(html.match(/href="\/"/g)).toHaveLength(2);
    expect(html).not.toMatch(/user-scalable|maximum-scale/);
  });

  it('nginx : service worker et page d’entrée jamais gardés sans revalidation, en-têtes de sécurité gardés', () => {
    const conf = lire('../../nginx.conf');
    for (const lieu of ['location = /sw.js', 'location = /index.html']) {
      const bloc = conf.slice(conf.indexOf(lieu), conf.indexOf('}', conf.indexOf(lieu)));
      expect(bloc, lieu).toContain('expires -1;');
      // Un add_header dans un bloc location efface ceux du serveur (CSP comprise) : interdit ici.
      expect(bloc, lieu).not.toContain('add_header');
    }
  });
});

const wrap = (node: React.ReactNode, settings: InstanceSettings = FALLBACK_SETTINGS, lang: 'fr' | 'nl' = 'fr') => (
  <SettingsProvider value={{ settings, reload: async () => {} }}>
    <I18nProvider defaultLang={lang}><MemoryRouter>{node}</MemoryRouter></I18nProvider>
  </SettingsProvider>
);

describe('bandeau « Pas de réseau »', () => {
  afterEach(() => { Object.defineProperty(navigator, 'onLine', { configurable: true, value: true }); });

  it('apparaît sans réseau, réserve sa place en bas, disparaît au retour du réseau (FR et NL)', async () => {
    const { container, rerender } = render(wrap(<BandeauConnexion />));
    expect(screen.getByTestId('bandeau-connexion').textContent).toBe('');
    await act(async () => { Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }); window.dispatchEvent(new Event('offline')); });
    expect(screen.getByTestId('bandeau-connexion').textContent).toMatch(/Pas de réseau sur cet appareil/);
    expect(document.body.classList.contains('app-hors-ligne')).toBe(true);
    const r = await axe.run(container, { rules: { region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    rerender(wrap(<BandeauConnexion />, FALLBACK_SETTINGS, 'nl'));
    await act(async () => { Object.defineProperty(navigator, 'onLine', { configurable: true, value: true }); window.dispatchEvent(new Event('online')); });
    expect(screen.getByTestId('bandeau-connexion').textContent).toBe('');
    expect(document.body.classList.contains('app-hors-ligne')).toBe(false);
  });
});

describe('icône de l’application (Paramètres)', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('icône livrée : aperçu, pas de retour possible ; une image choisie part en trois tailles PNG, dans l’ordre', async () => {
    const envois: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      envois.push(`${init?.method || 'GET'} ${url} ${init?.body instanceof FormData ? (init.body.get('fichier') as File).name : ''}`.trim());
      return new Response(JSON.stringify({ data: { personnalisee: true, tailles_deposees: [180], version: '1' }, meta: { envelope: 1 } }), { status: 200 });
    }));
    const png = vi.spyOn(photo, 'iconePng').mockImplementation(async (_f, n) => new Blob([`png-${n}`], { type: 'image/png' }));
    const settings = { ...FALLBACK_SETTINGS, icone: { personnalisee: false, tailles_deposees: [], version: 'livree' } };
    const { container } = render(wrap(<IconePanel />, settings));
    expect(screen.getByAltText("Aperçu de l'icône actuelle")).toHaveAttribute('src', '/api/icone/192?v=livree');
    expect(screen.getByText("Icône livrée avec l'application")).toBeInTheDocument();
    expect(screen.queryByText("Revenir à l'icône livrée")).toBeNull();
    const r = await axe.run(container, { rules: { region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    const fichier = new File(['x'], 'logo.jpg', { type: 'image/jpeg' });
    fireEvent.change(screen.getByTestId('icone-fichier'), { target: { files: [fichier] } });
    await waitFor(() => expect(envois).toHaveLength(3));
    expect(png.mock.calls.map((c) => c[1])).toEqual([180, 192, 512]);
    expect(envois).toEqual(['POST /api/parametres/icone/180 icone-180.png', 'POST /api/parametres/icone/192 icone-192.png', 'POST /api/parametres/icone/512 icone-512.png']);
  });

  it('image illisible : message clair, rien n’est envoyé', async () => {
    const f = vi.fn();
    vi.stubGlobal('fetch', f);
    vi.spyOn(photo, 'iconePng').mockRejectedValue(new Error('decode'));
    render(wrap(<IconePanel />));
    fireEvent.change(screen.getByTestId('icone-fichier'), { target: { files: [new File(['x'], 'x.gif')] } });
    expect(await screen.findByText('Cette image ne se lit pas. Choisissez un fichier PNG ou JPEG.')).toBeInTheDocument();
    expect(f).not.toHaveBeenCalled();
  });

  it('icône déposée : aperçu à sa version ; retour à l’icône livrée après confirmation (NL)', async () => {
    const envois: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      envois.push(`${init?.method} ${url}`);
      return new Response(JSON.stringify({ data: { personnalisee: false, tailles_deposees: [], version: 'livree' }, meta: { envelope: 1 } }), { status: 200 });
    }));
    const settings = { ...FALLBACK_SETTINGS, icone: { personnalisee: true, tailles_deposees: [180, 192, 512], version: '1733200000000' } };
    render(wrap(<IconePanel />, settings, 'nl'));
    expect(screen.getByAltText('Voorbeeld van het huidige pictogram')).toHaveAttribute('src', '/api/icone/192?v=1733200000000');
    expect(screen.getByText('Pictogram opgeladen door de beheerder')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Terug naar het geleverde pictogram'));
    await waitFor(() => expect(document.querySelector('.ant-popconfirm-buttons .ant-btn-primary')).toBeTruthy());
    fireEvent.click(document.querySelector('.ant-popconfirm-buttons .ant-btn-primary')!);
    await waitFor(() => expect(envois).toEqual(['DELETE /api/parametres/icone']));
  });
});

describe('assistant (0.24.0, point 3)', () => {
  it('sans réseau, actions à envoyer, installation sur l’écran d’accueil, en FR et en NL ; « Ma journée » et la signature gardent leur réponse', () => {
    for (const [q, key, route] of [
      ['je travaille sans réseau à la cave', 'chat.intent.hors_ligne', '/ma-journee'],
      ['que veut dire à envoyer ?', 'chat.intent.hors_ligne', '/ma-journee'],
      ['ik heb geen netwerk', 'chat.intent.hors_ligne', '/ma-journee'],
      ['comment installer l’application sur mon téléphone', 'chat.intent.installer', undefined],
      ['toepassing op het beginscherm zetten', 'chat.intent.installer', undefined],
      ['ma journée', 'chat.intent.journee', '/ma-journee'],
      ['faire signer le responsable', 'chat.intent.signature', '/ma-journee'],
    ] as const) {
      const r = answer(q);
      expect(r.key, q).toBe(key);
      expect(r.route, q).toBe(route);
    }
  });
});
