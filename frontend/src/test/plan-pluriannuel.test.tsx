/**
 * 0.35.0 (étape 27, point 6 ; PAT-07, M-11 ; DV-244) : plan pluriannuel d'entretien.
 *   - Sous un bâtiment (Patrimoine) : actions par année avec le total de l'année, « à chiffrer », priorité, état, report
 *     (année initiale) ; ajout, modification et abandon avec motif pour qui gère les lieux ; rien pour qui ne lit pas.
 *   - Écran « Plan pluriannuel » : synthèse par bâtiment et par année (totaux), liste filtrée (bâtiment, priorité, état,
 *     nature), export Excel ou CSV avec les mêmes filtres, remise en route d'une action abandonnée.
 *   - Menu, module Patrimoine, aide, assistant ; sans violation axe-core ; FR et NL ; réponse inattendue sans chute.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';

let rolesCourants = ['gestionnaire'];
vi.mock('../contexts/AuthContext', () => {
  const entite = { id: 1, code: 'AA', nom_fr: 'Administration fictive', nom_nl: 'Fictief bestuur' };
  return {
    useAuth: () => ({
      user: { id: 3, email: 'g@exemple.test', first_name: 'Gil', last_name: 'Gestion', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'complet' },
      loading: false, isAdmin: false, login: async () => {}, logout: async () => {}, refresh: async () => {}, savePreferences: async () => {},
      setEntite: async () => {}, nouveautesLues: async () => {}, entite, roles: rolesCourants,
    }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});
import PlanPluriannuel, { corpsAction, euros, parAnnee, anneesPlan, type ActionPlan } from '../components/PlanPluriannuel';
import PlanPluriannuelPage from '../pages/PlanPluriannuelPage';
import PatrimoinePage from '../pages/PatrimoinePage';
import { ECRANS, JOURNEY } from '../kit/kit-config';
import { ROUTE_MODULE } from '../moduleMap';
import { topicForPath } from '../help';
import { accesEcran } from '../components/Chatbot';

const A = Number(new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' }).slice(0, 4));
const ROLES = [
  { code: 'gestionnaire', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'lieux:gerer', 'demandes:traiter', 'demandes:creer'] },
  { code: 'agent', portee: 'entite', defaut: true, label_fr: 'A', label_nl: 'A', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'demandes:creer'] },
];
const NATURES = [
  { id: 91, liste: 'nature_action_pluriannuelle', code: 'renovation', libelle_fr: 'Rénovation', libelle_nl: 'Renovatie', is_active: 1, ordre: 10 },
  { id: 92, liste: 'nature_action_pluriannuelle', code: 'remplacement', libelle_fr: 'Remplacement d’un équipement', libelle_nl: 'Vervanging van een uitrusting', is_active: 1, ordre: 20 },
];
const base = { entite_id: 1, lieu_id: 2, batiment_code: 'PP-A', batiment_nom_fr: 'Maison communale', batiment_nom_nl: 'Gemeentehuis', description: null,
  equipement_id: null, equipement_code: null, equipement_nom_fr: null, equipement_nom_nl: null, motif_abandon: null, created_at: '2026-12-17 09:00:00', updated_at: '2026-12-17 09:00:00' };
const ACTIONS: ActionPlan[] = [
  { ...base, id: 11, reference: 'PPE-0002', annee: A, annee_initiale: A, titre: 'Remplacement du brûleur', nature_id: 92, nature_code: 'remplacement',
    nature_libelle_fr: 'Remplacement d’un équipement', nature_libelle_nl: 'Vervanging van een uitrusting', cout_estime: null, priorite: 'necessaire', etat: 'budgetee',
    equipement_id: 9, equipement_code: 'CH-PP', equipement_nom_fr: 'Chaudière', equipement_nom_nl: 'Ketel' },
  { ...base, id: 12, reference: 'PPE-0003', annee: A, annee_initiale: A, titre: 'Peinture du hall', nature_id: null, nature_code: null, nature_libelle_fr: null,
    nature_libelle_nl: null, cout_estime: 8000, priorite: 'souhaitable', etat: 'prevue' },
  { ...base, id: 10, reference: 'PPE-0001', annee: A + 4, annee_initiale: A + 2, titre: 'Réfection de la toiture', nature_id: 91, nature_code: 'renovation',
    nature_libelle_fr: 'Rénovation', nature_libelle_nl: 'Renovatie', cout_estime: 192500, priorite: 'obligatoire', etat: 'reportee' },
];
const ABANDONNEE: ActionPlan = { ...base, id: 13, reference: 'PPE-0004', annee: A + 3, annee_initiale: A + 3, titre: 'Ravalement', nature_id: null, nature_code: null,
  nature_libelle_fr: null, nature_libelle_nl: null, cout_estime: 60000, priorite: 'necessaire', etat: 'abandonnee', motif_abandon: 'Bâtiment vendu' };
const annees = Array.from({ length: 10 }, (_, k) => A + k);
const zero = () => Object.fromEntries(annees.map((a) => [a, 0]));
const SYNTHESE = {
  annees,
  batiments: [
    { lieu_id: 2, code: 'PP-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', montants: { ...zero(), [A]: 8000, [A + 4]: 192500 }, total: 200500, a_chiffrer: 1, nombre: 3 },
    { lieu_id: 5, code: 'PP-B', nom_fr: 'Bibliothèque', nom_nl: 'Bibliotheek', montants: { ...zero(), [A]: 26500 }, total: 26500, a_chiffrer: 0, nombre: 2 },
  ],
  totaux: { ...zero(), [A]: 34500, [A + 4]: 192500 }, total: 227000, a_chiffrer: 1, nombre: 5,
};
const BATIMENTS = [
  { id: 2, parent_id: 1, nature: 'batiment', code: 'PP-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', is_active: 1 },
  { id: 5, parent_id: 1, nature: 'batiment', code: 'PP-B', nom_fr: 'Bibliothèque', nom_nl: 'Bibliotheek', is_active: 1 },
];
const ARBRE = { racines: [{ id: 1, parent_id: null, nature: 'site', code: 'PP', nom_fr: 'Site', nom_nl: 'Site', is_active: 1, has_photo: 0, statut: 'en_service', surface_m2: null, enfants: [
  { id: 2, parent_id: 1, nature: 'batiment', code: 'PP-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', is_active: 1, has_photo: 0, statut: 'en_service', surface_m2: null, updated_at: 'x', enfants: [] }] }] };

let appels: { url: string; method: string; body?: Record<string, unknown> }[] = [];
beforeEach(() => {
  appels = [];
  rolesCourants = ['gestionnaire'];
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    const body = init?.body && typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    appels.push({ url, method, body });
    const page = (data: unknown[]) => ({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    const ok = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    const un = (data: unknown, status = 200) => ok({ data, meta: { envelope: 1 } }, status);
    if (url.startsWith('/api/roles')) return un(ROLES);
    if (url.startsWith('/api/modules')) return ok(page([{ code: 'patrimoine', actif: true }]));
    if (url.startsWith('/api/plan-pluriannuel/synthese')) return un(SYNTHESE);
    if (method === 'POST' && url === '/api/plan-pluriannuel') return un({ ...ACTIONS[1], id: 20, reference: 'PPE-0005', ...body }, 201);
    if (method === 'PUT' && url.startsWith('/api/plan-pluriannuel/')) return un({ ...ACTIONS[0], ...body });
    if (method === 'DELETE' && url.startsWith('/api/plan-pluriannuel/')) return un({ ...ACTIONS[1], etat: 'abandonnee', motif_abandon: body?.motif });
    if (url.startsWith('/api/plan-pluriannuel') && url.includes('etat=abandonnee')) return ok(page([ABANDONNEE]));
    if (url.startsWith('/api/plan-pluriannuel')) return ok(page(ACTIONS));
    if (url.startsWith('/api/listes-valeurs') && url.includes('nature_action_pluriannuelle')) return ok(page(NATURES));
    if (url.startsWith('/api/listes-valeurs')) return ok(page([]));
    if (url.startsWith('/api/lieux/arbre')) return un(ARBRE);
    if (url.startsWith('/api/lieux?')) return ok(page(BATIMENTS));
    if (url.startsWith('/api/equipements')) return ok(page([{ id: 9, code: 'CH-PP', nom_fr: 'Chaudière', nom_nl: 'Ketel', is_active: 1 }]));
    if (url === '/api/lieux/2') return un({ ...ARBRE.racines[0].enfants[0], acces: null });
    return un([]);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);
const grandEcran = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: /min-width/.test(q), media: q, onchange: null, addListener: () => {}, removeListener: () => {},
  addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };
const violations = async (el: Element) => (await axe.run(el, AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);
const sansEspaces = (s: string | null | undefined) => (s || '').replace(/\s/g, ' ');

describe('règles de l’interface', () => {
  it('menu, module, aide, assistant : « Plan pluriannuel » pour qui gère les lieux, module Patrimoine', () => {
    const e = ECRANS.find((x) => x.key === '/plan-pluriannuel');
    expect(e?.acces).toEqual({ permission: 'lieux:gerer', module: 'patrimoine' });
    expect(JOURNEY.find((j) => j.paths.includes('/patrimoine'))?.paths).toContain('/plan-pluriannuel');
    expect(ROUTE_MODULE['/plan-pluriannuel']).toBe('patrimoine');
    expect(topicForPath('/plan-pluriannuel')?.id).toBe('plan-pluriannuel');
    expect(accesEcran('/plan-pluriannuel')).toEqual({ permission: 'lieux:gerer', module: 'patrimoine' });
  });

  it('montants, années proposées, regroupement par année, corps envoyé', () => {
    expect(sansEspaces(euros(192500, 'fr'))).toBe('192 500 €');
    expect(sansEspaces(euros(8000, 'nl'))).toMatch(/^€ 8\.000$|^8\.000 €$/);
    expect(anneesPlan()).toEqual(annees);
    expect(anneesPlan(A - 2)).toEqual([A - 2, ...annees]);
    const g = parAnnee(ACTIONS);
    expect(g.map((x) => [x.annee, x.actions.map((a) => a.id), x.total, x.aChiffrer])).toEqual([[A, [11, 12], 8000, 1], [A + 4, [10], 192500, 0]]);
    expect(corpsAction({ annee: A + 1, titre: '  Toiture ', description: '  ', nature_id: undefined, cout_estime: null, priorite: 'obligatoire', equipement_id: undefined }))
      .toEqual({ annee: A + 1, titre: 'Toiture', description: null, nature_id: null, cout_estime: null, priorite: 'obligatoire', equipement_id: null });
    expect(corpsAction({ annee: A, titre: 'X', description: 'Y', nature_id: 91, cout_estime: 1200, priorite: 'necessaire', equipement_id: 9, etat: 'realisee' }))
      .toEqual({ annee: A, titre: 'X', description: 'Y', nature_id: 91, cout_estime: 1200, priorite: 'necessaire', equipement_id: 9, etat: 'realisee' });
  });
});

describe('sous un bâtiment (Patrimoine)', () => {
  it('actions par année avec leur total, « à chiffrer », report ; sans violation axe-core', async () => {
    grandEcran();
    const { container } = enveloppe('fr', <PlanPluriannuel lieuId={2} actif canEdit />);
    expect(await screen.findByText('PPE-0001 · Réfection de la toiture')).toBeInTheDocument();
    expect(appels.some((a) => a.url === '/api/plan-pluriannuel?lieu_id=2&limit=200')).toBe(true);
    expect(screen.getByText('Plan pluriannuel d’entretien')).toBeInTheDocument();
    const annee = screen.getByRole('heading', { name: new RegExp(`^${A} ·`) });
    expect(sansEspaces(annee.textContent)).toBe(`${A} · 8 000 € · 1 à chiffrer`);
    expect(sansEspaces(screen.getByRole('heading', { name: new RegExp(`^${A + 4} ·`) }).textContent)).toBe(`${A + 4} · 192 500 €`);
    expect(screen.getByText('À chiffrer')).toBeInTheDocument();
    expect(screen.getByText('Obligatoire')).toBeInTheDocument();
    expect(screen.getByText(`Reportée (prévue en ${A + 2})`)).toBeInTheDocument();
    expect(screen.getByText('CH-PP · Chaudière')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Voir tout le plan/ }).getAttribute('href')).toBe('/plan-pluriannuel?lieu=2');
    expect(await violations(container)).toEqual([]);
  });

  it('ajout : formulaire, équipements du bâtiment proposés, corps envoyé avec le bâtiment', async () => {
    grandEcran();
    enveloppe('fr', <PlanPluriannuel lieuId={2} actif canEdit />);
    fireEvent.click(await screen.findByRole('button', { name: /Ajouter une action/ }));
    const volet = await screen.findByRole('dialog');
    fireEvent.change(within(volet).getByLabelText('Titre'), { target: { value: 'Remplacement des châssis' } });
    fireEvent.change(within(volet).getByLabelText('Coût estimé TVAC (€)'), { target: { value: '75000' } });
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/equipements?lieu_id=2'))).toBe(true));
    expect(await violations(volet)).toEqual([]);
    await act(async () => { fireEvent.click(within(volet).getByRole('button', { name: 'Enregistrer' })); });
    await waitFor(() => expect(appels.find((a) => a.method === 'POST')).toBeTruthy());
    const p = appels.find((a) => a.method === 'POST')!;
    expect(p.url).toBe('/api/plan-pluriannuel');
    expect(p.body).toEqual({ lieu_id: 2, annee: A, titre: 'Remplacement des châssis', description: null, nature_id: null, cout_estime: 75000, priorite: 'necessaire', equipement_id: null });
  });

  it('modification et abandon avec motif', async () => {
    grandEcran();
    enveloppe('fr', <PlanPluriannuel lieuId={2} actif canEdit />);
    fireEvent.click(await screen.findByRole('button', { name: 'Modifier · PPE-0001' }));
    const volet = await screen.findByRole('dialog');
    expect((within(volet).getByLabelText('Titre') as HTMLInputElement).value).toBe('Réfection de la toiture');
    expect(within(volet).getByText('Reportée')).toBeInTheDocument();
    await act(async () => { fireEvent.click(within(volet).getByRole('button', { name: 'Enregistrer' })); });
    await waitFor(() => expect(appels.find((a) => a.method === 'PUT')).toBeTruthy());
    const put = appels.find((a) => a.method === 'PUT')!;
    expect(put.url).toBe('/api/plan-pluriannuel/10');
    expect(put.body).toMatchObject({ annee: A + 4, titre: 'Réfection de la toiture', cout_estime: 192500, priorite: 'obligatoire', etat: 'reportee', nature_id: 91 });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Abandonner · PPE-0003' }));
    const abandon = await screen.findByRole('dialog');
    fireEvent.change(within(abandon).getByLabelText('Motif'), { target: { value: 'Fait avec un autre chantier' } });
    await act(async () => { fireEvent.click(within(abandon).getByRole('button', { name: 'Abandonner' })); });
    await waitFor(() => expect(appels.find((a) => a.method === 'DELETE')).toBeTruthy());
    expect(appels.find((a) => a.method === 'DELETE')).toMatchObject({ url: '/api/plan-pluriannuel/12', body: { motif: 'Fait avec un autre chantier' } });
  });

  it('demandeur : rien d’affiché, rien demandé au serveur', async () => {
    rolesCourants = ['agent'];
    grandEcran();
    const { container } = enveloppe('fr', <div><span>avant</span><PlanPluriannuel lieuId={2} actif canEdit={false} /></div>);
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/roles'))).toBe(true));
    await new Promise((r) => { setTimeout(r, 50); });
    expect(container.textContent).toBe('avant');
    expect(appels.some((a) => a.url.startsWith('/api/plan-pluriannuel'))).toBe(false);
  });

  it('réponse inattendue du serveur : la carte ne tombe pas', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, status: 200, statusText: 'x', headers: new Headers(),
      json: async () => (url.startsWith('/api/roles') ? { data: ROLES, meta: { envelope: 1 } } : { data: { inattendu: 1 }, meta: { envelope: 1 } }) })));
    grandEcran();
    enveloppe('fr', <PlanPluriannuel lieuId={2} actif canEdit />);
    expect(await screen.findByText('Aucune action prévue pour ce bâtiment.')).toBeInTheDocument();
  });

  it('Patrimoine : le plan s’affiche sous un bâtiment choisi', async () => {
    grandEcran();
    enveloppe('fr', <PatrimoinePage />, '/patrimoine?lieu=2');
    expect(await screen.findByText('Plan pluriannuel d’entretien')).toBeInTheDocument();
    expect(await screen.findByText('PPE-0001 · Réfection de la toiture')).toBeInTheDocument();
  });
});

describe('écran « Plan pluriannuel »', () => {
  it('synthèse par bâtiment et par année avec les totaux, liste des actions ; sans violation axe-core', async () => {
    grandEcran();
    const { container } = enveloppe('fr', <PlanPluriannuelPage />, '/plan-pluriannuel');
    expect(await screen.findByRole('heading', { level: 1, name: 'Plan pluriannuel' })).toBeInTheDocument();
    const synthese = await screen.findByRole('table', { name: 'Synthèse par bâtiment et par année' });
    // 0.35.0 (livraison, mobile:check) : la synthèse de dix années défile dans son cadre, jamais la page ; le cadre
    // porte la classe que le contrôle des téléphones reconnaît.
    expect(synthese.parentElement!).toHaveClass('tableau-defile');
    const lignes = within(synthese).getAllByRole('row');
    const texte = (r: HTMLElement) => Array.from(r.querySelectorAll('th, td')).map((c) => sansEspaces(c.textContent));
    expect(texte(lignes[0]).slice(0, 3)).toEqual(['Bâtiment', String(A), String(A + 1)]);
    expect(texte(lignes[0]).slice(-1)[0]).toBe('Total');
    const pa = lignes.find((r) => r.textContent?.includes('PP-A'))!;
    expect(texte(pa)[0]).toBe('PP-A · Maison communale (1 à chiffrer)');
    expect(texte(pa)[1]).toBe('8 000 €');
    expect(texte(pa)[5]).toBe('192 500 €');
    expect(texte(pa).slice(-1)[0]).toBe('200 500 €');
    const total = lignes[lignes.length - 1];
    expect(texte(total)[0]).toBe('Total');
    expect(texte(total)[1]).toBe('34 500 €');
    expect(texte(total).slice(-1)[0]).toBe('227 000 €');
    expect(screen.getByText('Réfection de la toiture')).toBeInTheDocument();
    expect(appels.some((a) => a.url === '/api/plan-pluriannuel/synthese')).toBe(true);
    expect(await violations(container)).toEqual([]);
  });

  it('téléphone : la colonne « Titre » vient en premier dans la liste (recette de la 0.35.0)', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: /max-width/.test(q), media: q, onchange: null, addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
    enveloppe('fr', <PlanPluriannuelPage />, '/plan-pluriannuel');
    await screen.findByText('Réfection de la toiture');
    const liste = screen.getAllByRole('table').find((t) => !t.getAttribute('aria-label'))!;
    const entetes = Array.from(liste.querySelectorAll('thead th')).map((c) => sansEspaces(c.textContent)).filter(Boolean);
    expect(entetes[0]).toBe('Titre');
  });

  it('filtres : bâtiment de l’adresse, priorité ; la liste, la synthèse et l’export suivent', async () => {
    grandEcran();
    enveloppe('fr', <PlanPluriannuelPage />, '/plan-pluriannuel?lieu=2');
    await screen.findByRole('table', { name: 'Synthèse par bâtiment et par année' });
    await waitFor(() => expect(appels.some((a) => a.url === '/api/plan-pluriannuel?lieu_id=2&limit=200')).toBe(true));
    expect(appels.some((a) => a.url === '/api/plan-pluriannuel/synthese?lieu_id=2')).toBe(true);
    const priorite = screen.getByRole('combobox', { name: 'Priorité' });
    fireEvent.mouseDown(priorite);
    fireEvent.click(await screen.findByTitle('Obligatoire'));
    await waitFor(() => expect(appels.some((a) => a.url === '/api/plan-pluriannuel?lieu_id=2&priorite=obligatoire&limit=200')).toBe(true));
    expect(appels.some((a) => a.url === '/api/plan-pluriannuel/synthese?lieu_id=2&priorite=obligatoire')).toBe(true);
    expect(screen.getByRole('button', { name: /Exporter/ })).toBeInTheDocument();
  });

  it('abandonnées : motif lu, remise en route', async () => {
    grandEcran();
    enveloppe('fr', <PlanPluriannuelPage />, '/plan-pluriannuel?etat=abandonnee');
    expect(await screen.findByText('Ravalement')).toBeInTheDocument();
    expect(screen.getByText('Bâtiment vendu')).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Remettre en route · PPE-0004' })); });
    await waitFor(() => expect(appels.find((a) => a.method === 'PUT')).toMatchObject({ url: '/api/plan-pluriannuel/13', body: { etat: 'prevue' } }));
  });

  it('NL : titres, colonnes et montants', async () => {
    grandEcran();
    enveloppe('nl', <PlanPluriannuelPage />, '/plan-pluriannuel');
    expect(await screen.findByRole('heading', { level: 1, name: 'Meerjarenplan' })).toBeInTheDocument();
    const synthese = await screen.findByRole('table', { name: 'Samenvatting per gebouw en per jaar' });
    expect(within(synthese).getByText('PP-A · Gemeentehuis (1 te ramen)')).toBeInTheDocument();
    expect(screen.getByText('Verplicht')).toBeInTheDocument();
  });

  it('réponse inattendue du serveur : l’écran ne tombe pas', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => ({ ok: true, status: 200, statusText: 'x', headers: new Headers(),
      json: async () => (url.startsWith('/api/roles') ? { data: ROLES, meta: { envelope: 1 } } : { data: { inattendu: 1 }, meta: { envelope: 1 } }) })));
    grandEcran();
    enveloppe('fr', <PlanPluriannuelPage />, '/plan-pluriannuel');
    expect(await screen.findByRole('heading', { level: 1, name: 'Plan pluriannuel' })).toBeInTheDocument();
    expect(await screen.findByText('Aucune action dans le plan pour ces filtres.')).toBeInTheDocument();
  });
});
