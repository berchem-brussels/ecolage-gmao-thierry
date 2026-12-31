/** 0.38.0 (étape 32, point 3 ; DEM-13, OUV-11, D-03) : adresse du code, arrivée, demande remplie, étiquettes, boutons des fiches. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';
import { safeNext } from '../connexion';
import { adresseQr, quoiDe } from '../qr';

let propose = true; let roles: string[] = []; let active = 1; const setEntite = vi.fn(async (id: number) => { active = id; });
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, email: 'a@exemple.test', first_name: 'A', last_name: 'B', entites: [], entite_active_id: active, preferred_lang: 'fr', ui_mode: 'complet', lieu_propose: propose ? { id: 99, code: 'BUR', nom_fr: 'Mon bureau', nom_nl: 'x', chemin: [] } : null },
    loading: false, isAdmin: false, roles, entite: { id: active, code: 'AA' }, enVue: false, setEntite, refresh: async () => {} }),
  AuthProvider: ({ children }: { children: unknown }) => children,
}));
import QrPage from '../pages/QrPage';
import EtiquettesPage from '../pages/EtiquettesPage';
import NouvelleDemandePage from '../pages/NouvelleDemandePage';
import BoutonsQr from '../components/BoutonsQr';

const CHEMIN = [{ id: 2, nature: 'batiment', code: 'B1', nom_fr: 'Maison', nom_nl: 'Huis' }, { id: 12, nature: 'local', code: 'L1', nom_fr: 'Salle verte', nom_nl: 'Groene zaal' }];
const LIEU = { id: 12, code: 'L1', nom_fr: 'Salle verte', nom_nl: 'Groene zaal', nature: 'local', is_active: 1, chemin: CHEMIN };
const code = (x: object = {}) => ({ quoi: 'equipement', id: 34, code: 'CH1', nom_fr: 'Chaudière', nom_nl: 'Ketel', is_active: 1, demande: 1, ouvre: 'demande', entite: { id: 1, code: 'AA', nom_fr: 'Commune', nom_nl: 'Gemeente' }, lieu: LIEU, ...x });
const N = (id: number, nature: string, c: string, enfants: unknown[] = [], x: object = {}) => ({ id, nature, code: c, nom_fr: `Nom ${c}`, nom_nl: `Naam ${c}`, is_active: 1, parent_id: null, enfants, ...x });
const ARBRE = { racines: [N(1, 'site', 'S', [N(2, 'batiment', 'B1', [N(12, 'local', 'L1', [], { parent_id: 2 }), N(13, 'local', 'L2', [], { parent_id: 2 })], { parent_id: 1 }), N(3, 'batiment', 'B2', [N(14, 'local', 'L3', [], { parent_id: 3 })], { parent_id: 1 })])] };
const EQ = Array.from({ length: 230 }, (_, i) => ({ id: i + 1, code: `E${i + 1}`, nom_fr: `Appareil ${i + 1}`, nom_nl: `Toestel ${i + 1}`, is_active: 1, lieu_id: 12, lieu_nom_fr: 'Salle verte', lieu_nom_nl: 'x' }));
let rendu: () => { status: number; data: unknown }; let appels: string[] = []; let envoye: unknown = null; let brouillon: unknown = null;

beforeEach(() => {
  roles = ['gestionnaire']; active = 1; appels = []; envoye = null; brouillon = null; setEntite.mockClear(); resetRolesCache(); window.localStorage.setItem('lang', 'fr');
  rendu = () => ({ status: 200, data: code() });
  vi.stubGlobal('fetch', vi.fn(async (url: string, o: RequestInit = {}) => {
    appels.push(`${o.method || 'GET'} ${url}`);
    let r: { status: number; data: unknown; total?: number } = { status: 200, data: [] };
    const q = new URL(url, 'http://x').searchParams;
    if (url.startsWith('/api/qr/')) r = rendu();
    else if (url === '/api/roles') r.data = [{ code: 'gestionnaire', portee: 'entite', permissions: ['demandes:creer', 'lieux:gerer'], label_fr: 'G', label_nl: 'G' }, { code: 'agent', portee: 'entite', permissions: ['demandes:creer'], label_fr: 'A', label_nl: 'A' }];
    else if (url === '/api/lieux/arbre') r.data = ARBRE;
    else if (url.startsWith('/api/equipements?')) { const d = Number(q.get('offset') || 0); const n = Number(q.get('limit')); r = { status: 200, data: EQ.slice(d, d + n), total: EQ.length }; }
    else if (url.startsWith('/api/demandes/brouillon/pieces')) r.data = { pieces: [], plafonds: { nombre: 5, octets: 1, types: [] } };
    else if (url === '/api/categories/arbre') r.data = { domaines: [] };
    else if (url === '/api/demandes/brouillon') { if (o.method === 'PUT') envoye = JSON.parse(String(o.body)); r.data = o.method ? null : brouillon; }
    else if (url.startsWith('/api/demandes/raccourcis')) r.data = { modeles: [], habituelles: [] };
    return { ok: r.status < 400, status: r.status, statusText: 'x', headers: new Headers(), json: async () => (r.status < 400 ? { meta: { envelope: 1 }, data: r.data, pagination: { total: r.total ?? 1, limit: 200, offset: 0 } } : { code: 'NOT_FOUND', error: 'x' }) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const Adresse = () => { const l = useLocation(); return <output data-testid="adresse">{l.pathname + l.search}</output>; };
const monter = (a: string) => render(<I18nProvider defaultLang="fr"><MemoryRouter initialEntries={[a]}><Routes>
  <Route path="/qr/:lettre/:id" element={<QrPage />} /><Route path="/etiquettes" element={<EtiquettesPage />} /><Route path="/demandes/nouvelle" element={<NouvelleDemandePage />} />
  <Route path="/fiche" element={<BoutonsQr quoi="equipement" id={34} />} /><Route path="*" element={null} /></Routes><Adresse /></MemoryRouter></I18nProvider>);
const adresse = () => screen.getByTestId('adresse').textContent;

describe('adresse du code', () => {
  it('courte, sans nom, et gardée par la connexion', () => {
    expect(adresseQr('equipement', 34, 'https://gmao.exemple.be')).toBe('https://gmao.exemple.be/qr/e/34');
    expect([quoiDe('l'), quoiDe('e'), quoiDe('x'), quoiDe()]).toEqual(['lieu', 'equipement', undefined, undefined]);
    expect(safeNext('/qr/l/12')).toBe('/qr/l/12');
  });
});

describe('arrivée d’un code', () => {
  it('ouvre la fiche au service technique, la demande aux autres', async () => {
    rendu = () => ({ status: 200, data: code({ ouvre: 'fiche' }) });
    monter('/qr/e/34'); await waitFor(() => expect(adresse()).toBe('/equipements?equipement=34'));
    expect(setEntite).not.toHaveBeenCalled(); cleanup();
    rendu = () => ({ status: 200, data: code() });
    monter('/qr/e/34'); await waitFor(() => expect(adresse()).toBe('/demandes/nouvelle?equipement=34'));
  });
  it('se place dans l’entité de l’étiquette et le dit', async () => {
    rendu = () => ({ status: 200, data: code({ ouvre: 'fiche', entite: { id: 2, code: 'BB', nom_fr: 'Centre social', nom_nl: 'x' } }) });
    monter('/qr/e/34'); await waitFor(() => expect(adresse()).toBe('/equipements?equipement=34'));
    expect(setEntite).toHaveBeenCalledWith(2);
    expect(await screen.findByText('Vous travaillez maintenant dans : Centre social')).toBeInTheDocument();
  });
  it('code inconnu ou mal écrit : le dit, sans appel pour une adresse fausse ; panne : réessayer', async () => {
    monter('/qr/z/34'); expect(await screen.findByText('Ce code ne mène à rien ici')).toBeInTheDocument(); expect(appels.some((a) => a.includes('/qr/'))).toBe(false); cleanup();
    monter('/qr/e/0'); expect(await screen.findByText('Ce code ne mène à rien ici')).toBeInTheDocument(); cleanup();
    rendu = () => ({ status: 404, data: null });
    monter('/qr/e/34'); expect(await screen.findByText('Ce code ne mène à rien ici')).toBeInTheDocument(); cleanup();
    rendu = () => ({ status: 500, data: null });
    monter('/qr/e/34'); expect(await screen.findByText('Le code n’a pas pu être lu')).toBeInTheDocument();
    rendu = () => ({ status: 200, data: code() });
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' })); await waitFor(() => expect(adresse()).toBe('/demandes/nouvelle?equipement=34'));
  });
  it('équipement retiré : le dit et propose une demande pour le lieu', async () => {
    rendu = () => ({ status: 200, data: code({ is_active: 0, ouvre: null }) });
    monter('/qr/e/34'); expect(await screen.findByText(/a été retiré de l’application/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Faire une demande pour Salle verte' })); await waitFor(() => expect(adresse()).toBe('/demandes/nouvelle?lieu=12'));
  });
});

describe('demande remplie', () => {
  it('le lieu et l’équipement du code remplacent le lieu proposé, déjà confirmés, même au-delà de 200 équipements', async () => {
    rendu = () => ({ status: 200, data: code({ id: 220, code: 'E220' }) });
    monter('/demandes/nouvelle?equipement=220');
    expect((await screen.findAllByText(/Salle verte/)).length).toBeGreaterThan(0);
    expect(await screen.findByText('E220 · Appareil 220 · Salle verte')).toBeInTheDocument();
    expect(screen.queryByText('Mon bureau')).not.toBeInTheDocument();
    expect(screen.queryByText('Le problème est-il bien à cet endroit ?')).not.toBeInTheDocument();
    expect(envoye).toBeNull();
  });
  it('sans lieu proposé, la recherche de lieu se referme une fois le lieu rempli', async () => {
    propose = false;
    try {
      monter('/demandes/nouvelle?lieu=12');
      await screen.findAllByText(/Salle verte/);
      expect(screen.queryByPlaceholderText(/Nom du bâtiment/)).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Changer de lieu/ })).toBeInTheDocument();
    } finally { propose = true; }
  });
  it('élément d’une autre entité ou illisible : rien de rempli, la personne est prévenue', async () => {
    rendu = () => ({ status: 200, data: code({ entite: { id: 2, code: 'BB', nom_fr: 'x', nom_nl: 'x' } }) });
    monter('/demandes/nouvelle?lieu=12');
    expect((await screen.findAllByText('Le lieu n’a pas pu être rempli : choisissez-le ci-dessous.')).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Salle verte/)).not.toBeInTheDocument();
  });
});

describe('étiquettes', () => {
  it('locaux d’un bâtiment, format, cases ; bilingues, noir sur blanc ; accessibles', async () => {
    const print = vi.fn(); vi.stubGlobal('print', print);
    monter('/etiquettes');
    expect(await screen.findByRole('button', { name: 'Imprimer (3)' })).toBeEnabled();
    expect(screen.getByText(window.location.origin)).toBeInTheDocument();
    const un = screen.getByRole('img', { name: 'Code QR de L1' });
    expect(un.innerHTML).toMatch(/#000000/); expect(un.innerHTML).toMatch(/#ffffff/);
    const e = un.closest('.etiquette-qr') as HTMLElement;
    for (const x of ['Nom L1', 'Naam L1', 'Un problème ? Scannez.', 'Een probleem? Scan.']) expect(within(e).getByText(x)).toBeInTheDocument();
    expect(e).toHaveClass('etiquette-moyenne');
    fireEvent.click(screen.getByText('Petite')); expect(document.querySelectorAll('.etiquette-petite')).toHaveLength(3);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Imprimer l’étiquette L2' }));
    expect(screen.getByRole('img', { name: 'Code QR de L2' }).closest('.etiquette-case')).toHaveClass('no-print');
    expect((await axe.run(document.querySelector('.etiquettes-page')!, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })).violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Imprimer (2)' })); await waitFor(() => expect(print).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Tout décocher' })); expect(screen.getByRole('button', { name: 'Imprimer (0)' })).toBeDisabled();
    fireEvent.click(screen.getByText('Bâtiments')); expect(await screen.findByRole('button', { name: 'Imprimer (2)' })).toBeEnabled();
  });
  it('tous les équipements, au-delà du premier lot ; une seule étiquette depuis une fiche', async () => {
    monter('/etiquettes'); await screen.findByRole('button', { name: 'Imprimer (3)' });
    fireEvent.click(screen.getByText('Équipements')); expect(await screen.findByRole('button', { name: 'Imprimer (230)' }, { timeout: 8000 })).toBeInTheDocument(); cleanup();
    monter('/etiquettes?lieu=13'); expect(await screen.findByRole('button', { name: 'Imprimer (1)' })).toBeEnabled(); expect(screen.getByRole('img', { name: 'Code QR de L2' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voir toutes les étiquettes' })); expect(await screen.findByRole('button', { name: 'Imprimer (3)' })).toBeInTheDocument();
  });
});

it('boutons d’une fiche : signaler pour tous, étiquette pour qui gère les lieux', async () => {
  monter('/fiche'); expect(await screen.findByRole('button', { name: 'Étiquette QR' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Signaler un problème ici' })); expect(adresse()).toBe('/demandes/nouvelle?equipement=34'); cleanup();
  roles = ['agent']; monter('/fiche'); expect(await screen.findByRole('button', { name: 'Signaler un problème ici' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Étiquette QR' })).not.toBeInTheDocument();
});
