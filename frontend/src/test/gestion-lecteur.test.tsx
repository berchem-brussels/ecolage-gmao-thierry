/**
 * 0.37.1 (V3) : « Demandes de l'entité » vue par le Lecteur : sans droit sur les équipes, ni les filtres « Équipe » et
 * « Ouvrier » (vides jusque-là) ni les deux appels refusés par le serveur ; le gestionnaire les garde.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';

let role = 'lecteur';
vi.mock('../contexts/AuthContext', () => {
  const entite = { id: 1, code: 'AA', nom_fr: 'Administration fictive', nom_nl: 'Fictief bestuur' };
  const user = { id: 3, email: 'g@exemple.test', first_name: 'Gil', last_name: 'Gestion', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'complet' };
  return { useAuth: () => ({ user, loading: false, isAdmin: false, entite, roles: [role] }), AuthProvider: ({ children }: { children: unknown }) => children };
});
import GestionDemandesPage from '../pages/GestionDemandesPage';

const R = (code: string, permissions: string[]) => ({ code, portee: 'entite', defaut: false, label_fr: code, label_nl: code, description_fr: 'd', description_nl: 'd', permissions });
let appels: string[] = [];
beforeEach(() => {
  appels = [];
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    appels.push(url);
    const rep = (json: unknown) => ({ ok: true, status: 200, statusText: 'x', headers: new Headers(), json: async () => json });
    if (url.startsWith('/api/roles')) return rep({ data: [R('lecteur', ['demandes:entite']), R('gestionnaire', ['demandes:entite', 'demandes:traiter', 'equipes:lire'])], meta: { envelope: 1 } });
    if (url.startsWith('/api/categories/arbre')) return rep({ data: { domaines: [] }, meta: { envelope: 1 } });
    if (url.startsWith('/api/lieux/arbre')) return rep({ data: { racines: [] }, meta: { envelope: 1 } });
    return rep({ data: [], meta: { envelope: 1 }, pagination: { total: 0, limit: 50, offset: 0 } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const monter = () => render(<I18nProvider defaultLang="fr"><MemoryRouter initialEntries={['/demandes-entite']}><GestionDemandesPage /></MemoryRouter></I18nProvider>);
const listes = () => appels.filter((u) => /^\/api\/(equipes|ouvriers)\?/.test(u));

describe('filtres « Équipe » et « Ouvrier »', () => {
  it('lecteur : ni filtres ni appels refusés', async () => {
    role = 'lecteur';
    monter();
    await waitFor(() => expect(appels.some((u) => u.startsWith('/api/roles'))).toBe(true));
    fireEvent.click(await screen.findByText('Filtres et vues'));
    expect(await screen.findByRole('combobox', { name: 'Site ou bâtiment' })).toBeInTheDocument();
    await new Promise((r) => { setTimeout(r, 100); });
    expect(screen.queryByRole('combobox', { name: 'Équipe' })).toBeNull();
    expect(screen.queryByRole('combobox', { name: 'Ouvrier' })).toBeNull();
    expect(listes()).toEqual([]);
  });
  it('gestionnaire : les deux filtres et leurs listes', async () => {
    role = 'gestionnaire';
    monter();
    fireEvent.click(await screen.findByText('Filtres et vues'));
    expect(await screen.findByRole('combobox', { name: 'Équipe' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Ouvrier' })).toBeInTheDocument();
    await waitFor(() => expect(listes().length).toBe(2));
  });
});
