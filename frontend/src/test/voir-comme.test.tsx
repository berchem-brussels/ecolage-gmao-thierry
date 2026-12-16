/**
 * « Voir comme » (0.34.0, point 2 ; DV-236) : entrée du menu du compte pour qui peut voir, choix de la personne proposée
 * par le serveur, début puis rechargement à l'accueil ; pendant la vue, bandeau « Vous voyez l'écran de … — Revenir »,
 * ni nouvelle demande, ni signalement, ni cloche, menu réduit à « Revenir » et « Se déconnecter » ; fin de vue ; données
 * de l'acteur gardées sur l'appareil intactes et aucune action envoyée ; préférences d'affichage sans écriture. Le refus
 * d'une écriture par le serveur (403 VUE_LECTURE_SEULE) est dit par l'écran qui écrit, avec le message du serveur.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axe from 'axe-core';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as H from '../horsLigne';
import * as F from '../fileEnvoi';
import { AuthProvider, useAuth, type User } from '../contexts/AuthContext';
import { I18nProvider } from '../contexts/I18nContext';
import { FALLBACK_SETTINGS, SettingsProvider } from '../contexts/SettingsContext';
import { resetRolesCache, type Role } from '../useRoles';
import { redirection } from '../connexion';
import AppLayout from '../components/AppLayout';
import SynchroFile from '../components/SynchroFile';

const CATALOGUE: Role[] = [{ code: 'chef_equipe', portee: 'entite', defaut: false, label_fr: 'Chef d’équipe', label_nl: 'Ploegbaas', description_fr: 'd', description_nl: 'd', permissions: ['interventions:realiser'] }];
const chef = {
  id: 1, email: 'chef@exemple.test', first_name: 'Céline', last_name: 'Chef', user_role: 'agent', entite_id: 1, entite_active_id: 1,
  entites: [{ id: 1, code: 'AA', nom_fr: 'Entité A', nom_nl: 'Entiteit A', roles: ['chef_equipe'] }], preferred_lang: 'fr', ui_mode: 'simple', theme: 'clair',
  must_change_password: 0, csrf_token: 'jeton', nouveautes: [], voir_comme: true, vue: null,
} as unknown as User;
const vue = {
  ...chef, id: 2, email: 'o@exemple.test', first_name: 'Olivier', last_name: 'Ouvrier', voir_comme: false,
  entites: [{ id: 1, code: 'AA', nom_fr: 'Entité A', nom_nl: 'Entiteit A', roles: ['ouvrier'] }],
  vue: { acteur: { id: 1, prenom: 'Céline', nom: 'Chef' }, personne: { id: 2, prenom: 'Olivier', nom: 'Ouvrier' }, role: 'ouvrier', label_fr: 'Ouvrier', label_nl: 'Arbeider', debut: '2026-12-16 08:00:00' },
} as unknown as User;
const PERSONNES = [
  { user_id: 2, prenom: 'Olivier', nom: 'Ouvrier', role: 'ouvrier', label_fr: 'Ouvrier', label_nl: 'Arbeider' },
  { user_id: 3, prenom: 'Odile', nom: 'Martin', role: 'ouvrier', label_fr: 'Ouvrier', label_nl: 'Arbeider' },
];

let profil: User = chef;
let appels: { url: string; method: string; body: unknown }[] = [];
beforeEach(() => {
  H.utiliserMagasin();
  resetRolesCache();
  profil = chef;
  appels = [];
  window.localStorage.setItem('gmao.visite.auto', '0');
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    appels.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    let status = 200;
    let json: unknown = method === 'GET' ? { data: [], meta: { envelope: 1 }, pagination: { total: 0, limit: 20, offset: 0 } } : { data: { ok: true }, meta: { envelope: 1 } };
    if (url === '/api/auth/me') json = { data: profil, meta: { envelope: 1 } };
    else if (url === '/api/auth/vue/personnes') json = { data: PERSONNES, meta: { envelope: 1 } };
    else if (url.startsWith('/api/roles')) json = { data: CATALOGUE, meta: { envelope: 1 } };
    else if (url.startsWith('/api/notifications')) json = { data: { non_lues: 0, rows: [] }, meta: { envelope: 1 }, pagination: { total: 0, limit: 20, offset: 0 } };
    else if (profil.vue && method !== 'GET' && url !== '/api/auth/vue/fin') {
      status = 403;
      json = { error: true, code: 'VUE_LECTURE_SEULE', message: 'Vous voyez l’écran d’une autre personne, en lecture seule : rien ne peut être modifié.' };
    }
    return { ok: status < 400, status, statusText: status < 400 ? 'OK' : 'Forbidden', headers: new Headers(), json: async () => json };
  }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); enLigne(true); window.localStorage.removeItem('gmao.visite.auto'); });

const monter = () => render(
  <SettingsProvider value={{ settings: FALLBACK_SETTINGS, reload: async () => {} }}>
    <I18nProvider defaultLang="fr"><MemoryRouter initialEntries={['/']}><AuthProvider>
      <Routes><Route element={<AppLayout />}><Route path="*" element={<p>écran</p>} /></Route></Routes>
      <SynchroFile />
    </AuthProvider></MemoryRouter></I18nProvider>
  </SettingsProvider>,
);
const ouvrirCompte = () => fireEvent.click(screen.getByRole('button', { name: /^Mon compte/ }));
const enLigne = (v: boolean) => Object.defineProperty(navigator, 'onLine', { configurable: true, value: v });

describe('« Voir comme… » depuis le menu du compte', () => {
  it('liste du serveur, choix d’une personne, début de la vue puis accueil rechargé', async () => {
    const vers = vi.spyOn(redirection, 'vers').mockImplementation(() => {});
    monter();
    await screen.findByText('écran');
    ouvrirCompte();
    fireEvent.click(await screen.findByText('Voir comme…'));
    const fenetre = await screen.findByRole('dialog');
    expect(within(fenetre).getByText(/vous verrez son écran comme elle le voit, en lecture seule/)).toBeInTheDocument();
    await waitFor(() => expect(appels.some((a) => a.url === '/api/auth/vue/personnes')).toBe(true));
    fireEvent.mouseDown(within(fenetre).getByRole('combobox', { name: 'Personne' }));
    fireEvent.click(await screen.findByText('Olivier Ouvrier — Ouvrier'));
    const r = await axe.run(fenetre, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    fireEvent.click(within(fenetre).getByRole('button', { name: /Voir son écran/ }));
    await waitFor(() => expect(vers).toHaveBeenCalledWith('/'));
    expect(appels.find((a) => a.url === '/api/auth/vue')).toMatchObject({ method: 'POST', body: { user_id: 2, role: 'ouvrier' } });
  });

  it('sans le droit de voir : pas d’entrée « Voir comme… »', async () => {
    profil = { ...chef, voir_comme: false } as User;
    monter();
    await screen.findByText('écran');
    ouvrirCompte();
    expect(await screen.findByText('Se déconnecter')).toBeInTheDocument();
    expect(screen.queryByText('Voir comme…')).toBeNull();
  });

  it('personne à voir : message, bouton désactivé', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({
      ok: true, status: 200, statusText: 'OK', headers: new Headers(),
      json: async () => (url === '/api/auth/me' ? { data: chef, meta: { envelope: 1 } } : { data: [], meta: { envelope: 1 }, pagination: { total: 0, limit: 20, offset: 0 } }),
    })));
    monter();
    await screen.findByText('écran');
    ouvrirCompte();
    fireEvent.click(await screen.findByText('Voir comme…'));
    const fenetre = await screen.findByRole('dialog');
    expect(await within(fenetre).findByText(/Personne à voir pour l’instant/)).toBeInTheDocument();
    expect(within(fenetre).getByRole('button', { name: /Voir son écran/ })).toBeDisabled();
  });
});

describe('pendant la vue', () => {
  it('bandeau, rien qui écrive dans l’en-tête, menu réduit ; « Revenir » finit la vue et recharge l’accueil', async () => {
    profil = vue;
    const vers = vi.spyOn(redirection, 'vers').mockImplementation(() => {});
    monter();
    const bandeau = await screen.findByTestId('bandeau-vue');
    expect(bandeau).toHaveTextContent('Vous voyez l’écran de Olivier Ouvrier (Ouvrier), en lecture seule.');
    expect(screen.queryByRole('button', { name: 'Nouvelle demande' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Signaler' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Notifications/ })).toBeNull();
    expect(appels.some((a) => a.url.startsWith('/api/notifications'))).toBe(false);
    const r = await axe.run(bandeau, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    ouvrirCompte();
    expect(await screen.findByText('Revenir à mon écran')).toBeInTheDocument();
    expect(screen.queryByText('Voir comme…')).toBeNull();
    expect(screen.queryByText('Changer mon mot de passe')).toBeNull();
    fireEvent.click(within(bandeau).getByRole('button', { name: /Revenir/ }));
    await waitFor(() => expect(vers).toHaveBeenCalledWith('/'));
    expect(appels.find((a) => a.url === '/api/auth/vue/fin')).toMatchObject({ method: 'POST' });
  });

  it('les données de l’acteur gardées sur l’appareil restent et aucune action gardée ne part', async () => {
    await H.garderSession(chef, CATALOGUE);
    enLigne(false);
    await F.executer(1, { type: 'demarrer', tache_id: 5, demande_numero: 'AA-DI-2026-00007', methode: 'POST', chemin: '/taches/5/etat', corps: { etat: 'en_cours' } });
    enLigne(true);
    expect(await F.actions(1)).toHaveLength(1);
    profil = vue;
    monter();
    await screen.findByTestId('bandeau-vue');
    await act(async () => { window.dispatchEvent(new Event('online')); await new Promise((r) => setTimeout(r, 50)); });
    expect((await H.sessionGardee())?.user_id).toBe(1);
    expect(await F.actions(1)).toHaveLength(1);
    expect(appels.some((a) => a.url === '/api/taches/5/etat')).toBe(false);
  });

  it('préférences d’affichage : à l’écran seulement, aucune écriture', async () => {
    profil = vue;
    let sauver: ((p: Partial<User>) => Promise<void>) | null = null;
    function Prefs() { const { savePreferences, user } = useAuth(); sauver = savePreferences as never; return <p>thème : {user?.theme}</p>; }
    render(<I18nProvider defaultLang="fr"><AuthProvider><Prefs /></AuthProvider></I18nProvider>);
    await waitFor(() => expect(sauver).not.toBeNull());
    await screen.findByText('thème : clair');
    await act(async () => { await sauver!({ theme: 'sombre' }); });
    expect(screen.getByText('thème : sombre')).toBeInTheDocument();
    expect(appels.some((a) => a.url === '/api/auth/preferences')).toBe(false);
  });
});
