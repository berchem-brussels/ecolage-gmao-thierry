/**
 * 0.38.0 (étape 32, point 2 ; IMP-01, REF-04, E-25) : bouton « Importer » selon le droit ; lieu de travail habituel réglé par
 * l'administrateur dans « Utilisateurs et rôles » (lu, cherché, enregistré seulement s'il change, effacé).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';

let roles: string[] = []; let isAdmin = true;
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, email: 'a@exemple.test', first_name: 'A', last_name: 'B', entites: [], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'complet' }, loading: false, isAdmin, roles, refresh: async () => {} }),
  AuthProvider: ({ children }: { children: unknown }) => children,
}));
import BoutonImport from '../components/BoutonImport';
import UsersPage from '../pages/UsersPage';

const LIEUX = [{ id: 5, code: 'B1', nom_fr: 'Maison', nom_nl: 'Huis', chemin: [{ nom_fr: 'Centre', nom_nl: 'Centrum' }, { nom_fr: 'Maison', nom_nl: 'Huis' }] }, { id: 6, code: 'B2', nom_fr: 'Annexe', nom_nl: 'Bijgebouw', chemin: [{ nom_fr: 'Centre', nom_nl: 'Centrum' }, { nom_fr: 'Annexe', nom_nl: 'Bijgebouw' }] }];
let appels: { m: string; url: string; corps: unknown }[] = [];
let habituel: unknown = null;
beforeEach(() => {
  appels = []; roles = []; isAdmin = true; habituel = null; resetRolesCache(); window.localStorage.setItem('lang', 'fr');
  vi.stubGlobal('fetch', vi.fn(async (url: string, o: RequestInit = {}) => {
    const m = o.method || 'GET';
    appels.push({ m, url, corps: typeof o.body === 'string' ? JSON.parse(o.body) : null });
    const U = { id: 9, email: 'z@exemple.test', first_name: 'Zoé', last_name: 'Zed', user_role: 'agent', entite_id: 1, preferred_lang: 'fr', is_active: 1, is_demo: 0, roles: [], is_admin_local: 0, microsoft: 0, service_id: null };
    const data = url === '/api/roles' ? [{ code: 'gestionnaire', portee: 'entite', permissions: ['imports:utiliser'], label_fr: 'Gestionnaire', label_nl: 'x' }]
      : url.startsWith('/api/users/9/lieux') ? (url.includes('q=annexe') ? [LIEUX[1]] : LIEUX) : url === '/api/users/9' ? { ...U, lieu_habituel: habituel }
        : url.startsWith('/api/users') ? [U] : url.startsWith('/api/entites') ? [{ id: 1, code: 'AA', nom_fr: 'A', nom_nl: 'A', is_active: 1 }] : [];
    return { ok: true, status: 200, statusText: 'x', headers: new Headers(), json: async () => ({ meta: { envelope: 1 }, data, pagination: { total: 1, limit: 50, offset: 0 } }) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const Adresse = () => { const l = useLocation(); return <output data-testid="adresse">{l.pathname + l.search}</output>; };
const monter = (x: React.ReactNode) => render(<I18nProvider defaultLang="fr"><MemoryRouter>{x}<Adresse /></MemoryRouter></I18nProvider>);

describe('bouton « Importer »', () => {
  it('ouvre la liste voulue ; caché sans le droit, avec le bon droit pour les listes de l’administrateur', async () => {
    isAdmin = false; roles = ['gestionnaire'];
    monter(<><BoutonImport liste="salles" /><BoutonImport liste="services" admin /></>);
    const b = await screen.findAllByRole('button', { name: 'Importer' });
    expect(b).toHaveLength(1);
    fireEvent.click(b[0]);
    expect(screen.getByTestId('adresse')).toHaveTextContent('/imports?liste=salles');
    cleanup(); isAdmin = true; roles = [];
    monter(<><BoutonImport liste="salles" /><BoutonImport liste="services" admin /></>);
    fireEvent.click(await screen.findByRole('button', { name: 'Importer' }));
    expect(screen.getByTestId('adresse')).toHaveTextContent('/imports?liste=services');
  });
});

describe('lieu de travail habituel', () => {
  const ouvrir = async () => {
    monter(<UsersPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Rôles/ }));
    const champ = await screen.findByRole('combobox', { name: 'Lieu de travail habituel' });
    await waitFor(() => expect(champ).toBeEnabled());
    return champ;
  };
  const enregistrer = async () => { fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' })); await waitFor(() => expect(appels.filter((a) => a.url.startsWith('/api/users?')).length).toBeGreaterThan(1)); };
  const envoye = () => appels.find((a) => a.m === 'PUT' && a.url === '/api/users/9')?.corps;

  it('cherche dans l’entité de la personne et enregistre le lieu choisi', async () => {
    const champ = await ouvrir();
    fireEvent.mouseDown(champ);
    fireEvent.change(champ, { target: { value: 'annexe' } });
    await waitFor(() => expect(appels.some((a) => a.url.includes('/users/9/lieux?q=annexe'))).toBe(true));
    await waitFor(() => expect(document.querySelectorAll('.ant-select-item-option')).toHaveLength(1));
    fireEvent.click(document.querySelector('.ant-select-item-option')!);
    expect(await screen.findByText('Annexe (B2) · Centre', { selector: '.ant-select-selection-item' })).toBeInTheDocument();
    expect((await axe.run(document.querySelector('.ant-drawer')!, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false }, 'aria-hidden-focus': { enabled: false } } })).violations.map((v) => v.id)).toEqual([]);
    await enregistrer();
    expect(envoye()).toEqual({ lieu_habituel_id: 6 });
  });
  it('un lieu déjà réglé se montre, ne se renvoie pas sans changement, et s’efface', async () => {
    habituel = { id: 77, code: 'L9', nom_fr: 'Bureau 9', nom_nl: 'Kantoor 9' };
    await ouvrir();
    expect(screen.getByText('Bureau 9 (L9)')).toBeInTheDocument();
    await enregistrer();
    expect(envoye()).toBeUndefined();
    cleanup(); appels = [];
    const champ = await ouvrir();
    fireEvent.mouseDown(champ.closest('.ant-select')!.querySelector('.ant-select-clear')!);
    await enregistrer();
    expect(envoye()).toEqual({ lieu_habituel_id: null });
  });
});
