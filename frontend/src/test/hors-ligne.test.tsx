/**
 * Données de l'ouvrier gardées sur l'appareil (0.24.0, étape 20, point 1 ; SEC-06, OUV-07) : ce qui est gardé et pour
 * qui, session réduite, effacement (déconnexion, autre personne, autre jour, droit perdu), session rouverte sans réseau,
 * « Ma journée » et fiche relues depuis l'appareil, retour du réseau, paramètres publics gardés.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { MemoryRouter } from 'react-router-dom';
import * as H from '../horsLigne';
import { ApiError } from '../api';
import { AuthProvider, useAuth, type User } from '../contexts/AuthContext';
import { I18nProvider } from '../contexts/I18nContext';
import { FALLBACK_SETTINGS, SettingsProvider } from '../contexts/SettingsContext';
import { resetRolesCache, useRoles, type Role } from '../useRoles';
import { redirection } from '../connexion';
import { loadSettings } from '../settings';
import MaJourneePage from '../pages/MaJourneePage';
import type { Intervention, TacheJournee } from '../demandes';

const CATALOGUE: Role[] = [
  { code: 'ouvrier', portee: 'entite', defaut: false, label_fr: 'Ouvrier', label_nl: 'Arbeider', description_fr: 'd', description_nl: 'd', permissions: ['interventions:realiser'] },
  { code: 'agent', portee: 'entite', defaut: true, label_fr: 'Agent', label_nl: 'Agent', description_fr: 'd', description_nl: 'd', permissions: ['demandes:creer'] },
];
const personne = (id: number, roles = ['ouvrier'], extra: Record<string, unknown> = {}) => ({
  id, email: `p${id}@exemple.test`, first_name: `Prénom${id}`, last_name: 'Nom', user_role: 'agent', entite_id: 1, entite_active_id: 1,
  entites: [{ id: 1, code: 'AA', nom_fr: 'Entité A', nom_nl: 'Entiteit A', roles }], preferred_lang: 'fr', ui_mode: 'simple', theme: 'clair',
  must_change_password: 0, csrf_token: 'jeton-secret', nouveautes: [{ version: '0.24.0', date: '2026-12-03', lignes: [] }],
  protection_donnees: { mention_courte_fr: 'm', mention_courte_nl: 'm', mention_fr: 'M', mention_nl: 'M', dpo_contact: 'dpo@exemple.test' },
  lieux_recents: [{ id: 3 }], telephone: '0470 00 00 00', ...extra,
}) as unknown as User;

const lieuJ = [{ id: 1, code: 'HV', nom_fr: 'Hôtel de ville fictif', nom_nl: 'Fictief gemeentehuis' }, { id: 3, code: 'HV-101', nom_fr: 'Bureau 101', nom_nl: 'Bureel 101' }];
const tache = (o: Record<string, unknown>) => ({
  id: 5, demande_id: 7, demande_numero: 'AA-DI-2026-00007', demande_etat: 'en_cours', rang: 1, titre: 'Remplacer le néon', etat: 'a_faire',
  date_prevue: '2026-12-03', heure_debut: '08:30', duree_estimee_min: 60, debut_reel: null, fin_reelle: null, priorite: 'P2', danger: 0,
  categorie_libelle_fr: 'Électricité', categorie_libelle_nl: 'Elektriciteit', lieu_chemin: lieuJ, equipe_id: null, equipe_nom_fr: null, equipe_nom_nl: null,
  ouvriers: [{ id: 1, prenom: 'Prénom1', nom: 'Nom' }], a_moi: 1, actions: ['en_cours', 'terminee'], en_pause: 0, duree_travail_min: 0, ...o,
}) as unknown as TacheJournee;
const intervention = (t: TacheJournee) => ({
  tache: { ...t, consignes: 'Couper le disjoncteur 3' },
  demande: { id: t.demande_id, numero: t.demande_numero, etat: 'en_cours', priorite: 'P2', danger: 0, categorie_libelle_fr: 'Électricité', categorie_libelle_nl: 'Elektriciteit',
    description: 'Le néon clignote', consignes: null, date_souhaitee: null, creneau: null, lieu_chemin: lieuJ, photo_lieu: null,
    acces: { lieu_id: 1, code: 'HV', nom_fr: 'Hôtel de ville fictif', nom_nl: 'Fictief gemeentehuis', texte: 'Clé à l’accueil', du_lieu: 0 }, pieces: [],
    demandeur: { id: 30, prenom: 'Denise', nom: 'Demandeuse', email: 'd@exemple.test', telephone: '02 000 00 00' }, beneficiaire: null },
}) as unknown as Intervention;

beforeEach(() => { H.utiliserMagasin(); resetRolesCache(); });
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); Object.defineProperty(navigator, 'onLine', { configurable: true, value: true }); });

describe('règles de ce qui est gardé (SEC-06)', () => {
  it('seulement pour qui réalise des interventions dans l’entité active', () => {
    expect(H.peutGarder(personne(1), CATALOGUE)).toBe(true);
    expect(H.peutGarder(personne(2, ['agent']), CATALOGUE)).toBe(false);
    expect(H.peutGarder(personne(3, ['ouvrier'], { entite_active_id: 2 }), CATALOGUE)).toBe(false);
    expect(H.peutGarder(null, CATALOGUE)).toBe(false);
  });

  it('session réduite : jamais le jeton anti-CSRF, les mentions, les lieux récents, le téléphone ni les nouveautés', async () => {
    expect(await H.garderSession(personne(1), CATALOGUE)).toBe(true);
    const s = await H.sessionGardee();
    expect(s!.user_id).toBe(1);
    expect(s!.jour).toBe(H.aujourdhui());
    expect(Object.keys(s!.user).sort()).toEqual(['email', 'entite_active_id', 'entite_id', 'entites', 'first_name', 'id', 'last_name', 'must_change_password',
      'nouveautes', 'preferred_lang', 'theme', 'ui_mode', 'user_role']);
    expect(JSON.stringify(s)).not.toMatch(/jeton-secret|dpo@|0470|lieux_recents/);
    expect(s!.user.nouveautes).toEqual([]);
    expect(s!.catalogue).toEqual(CATALOGUE);
  });

  it('personne sans interventions : rien n’est gardé, ce qui l’était est effacé ; les paramètres publics restent', async () => {
    await H.garderParametres(FALLBACK_SETTINGS);
    await H.garderSession(personne(1), CATALOGUE);
    await H.garderJournee(1, 'jour', 'equipe', { rows: [tache({})], total: 1, jour: '2026-12-03' });
    expect(await H.garderSession(personne(1, ['agent']), CATALOGUE)).toBe(false);
    expect(await H.clesGardees()).toEqual(['parametres']);
  });

  it('une autre personne efface ce qui était gardé pour la première', async () => {
    await H.garderSession(personne(1), CATALOGUE);
    await H.garderJournee(1, 'jour', 'equipe', { rows: [tache({})], total: 1, jour: null });
    await H.garderFiche(1, intervention(tache({})));
    await H.garderSession(personne(2), CATALOGUE);
    expect((await H.clesGardees()).sort()).toEqual(['session']);
    expect((await H.sessionGardee())!.user_id).toBe(2);
    // À la connexion d'une troisième personne (avant toute lecture de « Ma journée »).
    await H.verifierProprietaire(3);
    expect(await H.clesGardees()).toEqual([]);
  });

  it('un autre jour : tout est effacé au premier lancement', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T07:00:00'));
    await H.garderSession(personne(1), CATALOGUE);
    await H.garderJournee(1, 'jour', 'equipe', { rows: [tache({})], total: 1, jour: null });
    expect(await H.journeeGardee('jour', 'equipe')).not.toBeNull();
    vi.setSystemTime(new Date('2026-12-04T06:30:00'));
    expect(await H.sessionGardee()).toBeNull();
    expect(await H.clesGardees()).toEqual([]);
  });

  it('« À venir » n’est jamais gardé ; rien n’est gardé sans session de la même personne', async () => {
    await H.garderJournee(1, 'jour', 'equipe', { rows: [tache({})], total: 1, jour: null });
    expect(await H.clesGardees()).toEqual([]);
    await H.garderSession(personne(1), CATALOGUE);
    await H.garderJournee(1, 'a_venir', 'equipe', { rows: [tache({})], total: 1, jour: null });
    await H.garderJournee(2, 'jour', 'equipe', { rows: [tache({})], total: 1, jour: null });
    await H.garderFiche(2, intervention(tache({})));
    expect(await H.clesGardees()).toEqual(['session']);
  });

  it('fiches : tâches ouvertes seulement, 30 au plus, anciennes fiches effacées, une fiche refusée n’arrête pas les autres', async () => {
    await H.garderSession(personne(1), CATALOGUE);
    await H.garderFiche(1, intervention(tache({ id: 99 })));
    const rows = [tache({ id: 1 }), tache({ id: 2, etat: 'terminee' }), tache({ id: 3, etat: 'annulee' }), tache({ id: 4, etat: 'en_cours' }),
      ...Array.from({ length: 40 }, (_, i) => tache({ id: 100 + i }))];
    const lire = vi.fn(async (id: number) => { if (id === 4) throw new ApiError(403, 'FORBIDDEN', 'non'); return intervention(tache({ id })); });
    expect(await H.preparerFiches(1, rows, lire)).toBe(29);
    expect(lire).toHaveBeenCalledTimes(30);
    expect(lire.mock.calls.map((c) => c[0])).not.toContain(2);
    expect(lire.mock.calls.map((c) => c[0])).not.toContain(3);
    const cles = await H.clesGardees();
    expect(cles).not.toContain('fiche:99');
    expect(cles).not.toContain('fiche:4');
    expect(cles.filter((c) => c.startsWith('fiche:'))).toHaveLength(29);
  });

  it('effacerTout : tout sauf les paramètres publics', async () => {
    await H.garderParametres(FALLBACK_SETTINGS);
    await H.garderSession(personne(1), CATALOGUE);
    await H.garderFiche(1, intervention(tache({})));
    await H.effacerTout();
    expect(await H.clesGardees()).toEqual(['parametres']);
  });

  it('absence de réseau reconnue ; un refus du serveur n’en est pas une', () => {
    expect(H.estHorsReseau(new TypeError('Failed to fetch'))).toBe(true);
    expect(H.estHorsReseau(new ApiError(500, 'INTERNAL', 'x'))).toBe(false);
    expect(H.estHorsReseau(new ApiError(401, 'UNAUTHORIZED', 'x'))).toBe(false);
  });
});

/** Réseau simulé : `hors` coupe tout ; sinon le serveur répond selon l'adresse. */
let hors = false;
let moi: User | null = personne(1);
const appels: string[] = [];
const rep = (data: unknown, { meta = {}, ...extra }: Record<string, unknown> = {}) => ({ ok: true, status: 200, statusText: 'OK', json: async () => ({ data, meta: { envelope: 1, ...(meta as object) }, ...extra }) });
function reseau(journee: Record<string, TacheJournee[]>) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    appels.push(`${init?.method || 'GET'} ${url}`);
    if (hors) throw new TypeError('Failed to fetch');
    if (url === '/api/auth/me') return moi ? rep(moi) : { ok: false, status: 401, statusText: 'Unauthorized', json: async () => ({ error: true, code: 'UNAUTHORIZED', message: 'Session expirée' }) };
    if (url === '/api/auth/logout') return rep({ ok: true });
    if (url === '/api/roles') return rep(CATALOGUE);
    const m = /^\/api\/taches\?vue=(\w+)/.exec(url);
    if (m) {
      const rows = journee[m[1]] || [];
      return rep(rows, { pagination: { total: rows.length, limit: 50, offset: 0 }, meta: { jour: '2026-12-03' } });
    }
    const f = /^\/api\/taches\/(\d+)\/intervention$/.exec(url);
    if (f) return rep(intervention((Object.values(journee).flat().find((x) => x.id === Number(f[1])) || tache({ id: Number(f[1]) }))));
    return rep([], { pagination: { total: 0, limit: 50, offset: 0 } });
  }));
}
beforeEach(() => { hors = false; moi = personne(1); appels.length = 0; });

function Qui() {
  const { user, horsLigne, logout } = useAuth();
  return <div><p>{user ? `Connecté : ${user.first_name}${horsLigne ? ' (hors connexion)' : ''}` : 'Déconnecté'}</p><button type="button" onClick={() => logout()}>Sortir</button></div>;
}

describe('session rouverte sans réseau (AuthContext)', () => {
  // L'écoute du retour du réseau se pose juste après l'affichage : sur une machine chargée, un seul événement pouvait partir
  // avant elle et le test échouait au hasard. On le répète jusqu'à l'écran attendu.
  const retourReseau = (texte: string) => waitFor(() => {
    window.dispatchEvent(new Event('online'));
    expect(screen.getByText(texte)).toBeInTheDocument();
  });

  it('session gardée : l’application s’ouvre hors connexion ; au retour du réseau, la session se relit au serveur', async () => {
    reseau({});
    await H.garderSession(personne(1), CATALOGUE);
    hors = true;
    render(<AuthProvider><Qui /></AuthProvider>);
    expect(await screen.findByText('Connecté : Prénom1 (hors connexion)')).toBeInTheDocument();
    hors = false;
    await retourReseau('Connecté : Prénom1');
  });

  it('rien de gardé : écran de connexion ; session expirée au retour du réseau : écran de connexion, données gardées', async () => {
    reseau({});
    hors = true;
    render(<AuthProvider><Qui /></AuthProvider>);
    expect(await screen.findByText('Déconnecté')).toBeInTheDocument();
    cleanup();
    await H.garderSession(personne(1), CATALOGUE);
    render(<AuthProvider><Qui /></AuthProvider>);
    expect(await screen.findByText('Connecté : Prénom1 (hors connexion)')).toBeInTheDocument();
    hors = false;
    moi = null;
    await retourReseau('Déconnecté');
    expect(await H.clesGardees()).toContain('session');
  });

  it('un refus du serveur (pas l’absence de réseau) n’ouvre jamais la session gardée', async () => {
    reseau({});
    moi = null;
    await H.garderSession(personne(1), CATALOGUE);
    render(<AuthProvider><Qui /></AuthProvider>);
    expect(await screen.findByText('Déconnecté')).toBeInTheDocument();
  });

  it('déconnexion : tout est effacé, même sans réseau', async () => {
    const vers = vi.spyOn(redirection, 'vers').mockImplementation(() => {});
    reseau({});
    await H.garderParametres(FALLBACK_SETTINGS);
    await H.garderSession(personne(1), CATALOGUE);
    await H.garderFiche(1, intervention(tache({})));
    hors = true;
    render(<AuthProvider><Qui /></AuthProvider>);
    await screen.findByText('Connecté : Prénom1 (hors connexion)');
    fireEvent.click(screen.getByText('Sortir'));
    await waitFor(() => expect(vers).toHaveBeenCalledWith('/login?deconnecte=1'));
    expect(await H.clesGardees()).toEqual(['parametres']);
    expect(await screen.findByText('Déconnecté')).toBeInTheDocument();
  });

  it('connexion d’une autre personne sur l’appareil : les données de la première sont effacées', async () => {
    reseau({});
    await H.garderSession(personne(1), CATALOGUE);
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === '/api/auth/login'
      ? rep({ user: personne(2) })
      : { ok: false, status: 401, statusText: 'x', json: async () => ({ error: true, code: 'UNAUTHORIZED', message: 'x' }) })));
    function Connexion() {
      const { login, user } = useAuth();
      return <div><p>{user ? user.first_name : 'personne'}</p><button type="button" onClick={() => login('p2@exemple.test', 'x')}>Entrer</button></div>;
    }
    render(<AuthProvider><Connexion /></AuthProvider>);
    await screen.findByText('personne');
    fireEvent.click(screen.getByText('Entrer'));
    expect(await screen.findByText('Prénom2')).toBeInTheDocument();
    expect(await H.clesGardees()).toEqual([]);
  });
});

describe('« Ma journée » sans réseau', () => {
  const JOURNEE = { jour: [tache({}), tache({ id: 6, demande_id: 8, demande_numero: 'AA-DI-2026-00008', titre: 'Déboucher l’évier', heure_debut: '10:00' })],
    en_retard: [tache({ id: 10, titre: 'Fixer la poignée', date_prevue: '2026-12-01' })], a_venir: [tache({ id: 12, titre: 'Peindre le couloir', date_prevue: '2026-12-05' })] };
  const rendre = (entree = '/ma-journee', lang: 'fr' | 'nl' = 'fr') => render(
    <SettingsProvider value={{ settings: FALLBACK_SETTINGS, reload: async () => {} }}>
      <I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[entree]}><AuthProvider><MaJourneePage /></AuthProvider></MemoryRouter></I18nProvider>
    </SettingsProvider>,
  );

  it('avec du réseau : « Aujourd’hui », « En retard » et les fiches de leurs tâches ouvertes sont gardés ; « À venir » jamais', async () => {
    reseau(JOURNEE);
    rendre();
    expect(await screen.findByText('Remplacer le néon')).toBeInTheDocument();
    await waitFor(async () => expect((await H.clesGardees()).sort()).toEqual(['fiche:10', 'fiche:5', 'fiche:6', 'journee:en_retard:equipe', 'journee:jour:equipe', 'session']));
    expect(screen.queryByTestId('journee-gardee')).toBeNull();
  });

  it('sans réseau : la journée gardée s’affiche avec son heure, la fiche aussi ; « À venir » dit qu’il n’est pas gardé (FR, NL, axe-core)', async () => {
    reseau(JOURNEE);
    const premier = rendre();
    await waitFor(async () => expect(await H.clesGardees()).toContain('fiche:6'));
    premier.unmount();
    resetRolesCache();
    hors = true;
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    const { container } = rendre();
    expect(await screen.findByText('Déboucher l’évier')).toBeInTheDocument();
    expect(screen.getByTestId('journee-gardee').textContent).toMatch(/^Pas de réseau : voici la journée gardée sur cet appareil à \d\d:\d\d\./);
    expect(await screen.findByLabelText('1 tâche en retard')).toBeInTheDocument();
    const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(screen.getAllByRole('button', { name: /Ouvrir l'intervention/ })[1]);
    expect(await screen.findByTestId('fiche-gardee')).toBeInTheDocument();
    expect(await screen.findByText('Couper le disjoncteur 3')).toBeInTheDocument();
    fireEvent.click(screen.getByText('À venir'));
    expect(await screen.findByTestId('journee-absente')).toHaveTextContent('l’onglet « À venir » n’est pas gardé'.replace(/’/g, "'"));
    cleanup();
    rendre('/ma-journee?tache=99', 'nl');
    expect(await screen.findByText('Geen netwerk, en deze fiche is niet bewaard op dit toestel.')).toBeInTheDocument();
  });

  it('au retour du réseau, la journée se relit au serveur et le bandeau de la copie disparaît', async () => {
    reseau(JOURNEE);
    const premier = rendre();
    await waitFor(async () => expect(await H.clesGardees()).toContain('fiche:6'));
    premier.unmount();
    resetRolesCache();
    hors = true;
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    rendre();
    await screen.findByTestId('journee-gardee');
    hors = false;
    await act(async () => { Object.defineProperty(navigator, 'onLine', { configurable: true, value: true }); window.dispatchEvent(new Event('online')); });
    await waitFor(() => expect(screen.queryByTestId('journee-gardee')).toBeNull());
    expect(screen.getByText('Remplacer le néon')).toBeInTheDocument();
  });

  it('réseau perdu écran ouvert : la copie s’affiche au changement d’onglet ; au retour du réseau, l’écran se relit seul', async () => {
    reseau(JOURNEE);
    rendre();
    await screen.findByText('Remplacer le néon');
    await waitFor(async () => expect(await H.clesGardees()).toContain('journee:en_retard:equipe'));
    hors = true;
    await act(async () => { Object.defineProperty(navigator, 'onLine', { configurable: true, value: false }); window.dispatchEvent(new Event('offline')); });
    fireEvent.click(screen.getByText('En retard', { selector: 'span' }));
    expect(await screen.findByTestId('journee-gardee')).toBeInTheDocument();
    expect(screen.getByText('Fixer la poignée')).toBeInTheDocument();
    const avant = appels.length;
    hors = false;
    await act(async () => { Object.defineProperty(navigator, 'onLine', { configurable: true, value: true }); window.dispatchEvent(new Event('online')); });
    await waitFor(() => expect(screen.queryByTestId('journee-gardee')).toBeNull());
    expect(appels.slice(avant)).toContain('GET /api/taches?vue=en_retard&limit=50');
  });

  it('agent sans interventions : rien n’est gardé', async () => {
    reseau(JOURNEE);
    moi = personne(4, ['agent']);
    rendre();
    expect(await screen.findByText('Remplacer le néon')).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 50));
    expect(await H.clesGardees()).toEqual([]);
  });
});

describe('catalogue des rôles sans réseau', () => {
  function Codes() { return <p>{useRoles().map((r) => r.code).join(',') || 'aucun'}</p>; }
  it('le catalogue gardé avec la session sert les droits d’affichage ; rien de gardé : aucun', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    render(<Codes />);
    expect(await screen.findByText('aucun')).toBeInTheDocument();
    cleanup();
    resetRolesCache();
    await H.garderSession(personne(1), CATALOGUE);
    render(<Codes />);
    expect(await screen.findByText('ouvrier,agent')).toBeInTheDocument();
  });
});

describe('paramètres publics sans réseau', () => {
  it('reçus avec du réseau, ils sont gardés ; sans réseau, l’écran les reprend', async () => {
    const reglages = { ...FALLBACK_SETTINGS, app: { ...FALLBACK_SETTINGS.app, name_fr: 'GMAO de la commune' }, theme: { ...FALLBACK_SETTINGS.theme, primary: '#006265' } };
    vi.stubGlobal('fetch', vi.fn(async () => ({ json: async () => ({ data: reglages, meta: { envelope: 1 } }) })));
    expect((await loadSettings()).app.name_fr).toBe('GMAO de la commune');
    await waitFor(async () => expect(await H.parametresGardes()).not.toBeNull());
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    const s = await loadSettings();
    expect(s.app.name_fr).toBe('GMAO de la commune');
    expect(s.theme.primary).toBe('#006265');
  });
});
