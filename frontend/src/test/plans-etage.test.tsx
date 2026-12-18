/**
 * 0.35.0 (étape 27, point 5 ; PAT-04 ; DV-243) : plan d'un niveau, déposé en image ou en PDF sur le niveau (documents
 * du niveau, « Plans de l'étage ») et consultable depuis la fiche du local (« Plan de l'étage » : image affichée et
 * agrandissable, PDF à ouvrir). Un local hors niveau ou un niveau sans plan le dit ; le gestionnaire est conduit au
 * niveau pour ajouter un plan. Rien pour un agent ; réponse inattendue sans chute de la page ; sans violation axe-core ;
 * FR et NL.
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
import PlanEtage from '../components/PlanEtage';
import PatrimoinePage from '../pages/PatrimoinePage';

const ROLES = [
  { code: 'gestionnaire', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'lieux:gerer', 'demandes:traiter', 'demandes:entite'] },
  { code: 'ouvrier', portee: 'entite', defaut: false, label_fr: 'O', label_nl: 'O', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'interventions:realiser'] },
  { code: 'agent', portee: 'entite', defaut: true, label_fr: 'A', label_nl: 'A', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'demandes:creer'] },
];
const CATS = [
  { id: 81, liste: 'categorie_document_patrimoine', code: 'attestation', libelle_fr: 'Attestation', libelle_nl: 'Attest', is_active: 1, ordre: 20 },
  { id: 82, liste: 'categorie_document_patrimoine', code: 'plan', libelle_fr: 'Plans', libelle_nl: 'Plannen', is_active: 1, ordre: 10 },
];
const V = (id: number, type: string, nom: string) => ({ id, numero: 1, nom, type, octets: 204800, valide_jusqu_au: null, created_at: '2026-12-01 09:00:00' });
const PLAN = (id: number, titre: string, v: ReturnType<typeof V>) => ({ id, entite_id: 1, reference: `DOC-000${id}`, lieu_id: 3, equipement_id: null, titre, categorie_id: 82,
  categorie_libelle_fr: 'Plans', categorie_libelle_nl: 'Plannen', alerte_jours: 0, is_active: 1, cible: 'niveau', cible_code: 'FB-A-0', cible_nom_fr: 'Rez-de-chaussée',
  cible_nom_nl: 'Gelijkvloers', batiment_id: 2, version: v, versions: [v], valide_jusqu_au: null, validite: 'sans' });
const NIVEAU = { id: 3, code: 'FB-A-0', nom_fr: 'Rez-de-chaussée', nom_nl: 'Gelijkvloers', is_active: 1 };
const PLANS = { lieu_id: 4, niveau: NIVEAU, plans: [PLAN(7, 'Plan d’évacuation', V(71, 'image/png', 'evacuation.png')), PLAN(8, 'Plan du rez-de-chaussée', V(81, 'application/pdf', 'rez.pdf'))] };
const L = (id: number, parent: number | null, nature: string, code: string, nom: string, enfants: unknown[] = []) => ({ id, parent_id: parent, nature, code, nom_fr: nom, nom_nl: nom,
  is_active: 1, has_photo: 0, statut: 'en_service', surface_m2: null, updated_at: 'x', enfants });
const ARBRE = { racines: [L(1, null, 'site', 'FB', 'Site', [L(2, 1, 'batiment', 'FB-A', 'Maison communale', [L(3, 2, 'niveau', 'FB-A-0', 'Rez-de-chaussée', [L(4, 3, 'local', 'FB-A-0-01', 'Accueil')])])])] };

let reponsePlans: unknown = PLANS;
let appels: { url: string; method: string; body?: Record<string, unknown> }[] = [];
beforeEach(() => {
  appels = [];
  rolesCourants = ['gestionnaire'];
  reponsePlans = PLANS;
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: unknown }) => {
    const method = init?.method || 'GET';
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    appels.push({ url, method, body });
    const page = (data: unknown[]) => ({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    const ok = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    const un = (data: unknown, status = 200) => ok({ data, meta: { envelope: 1 } }, status);
    if (url.startsWith('/api/roles')) return un(ROLES);
    if (url.startsWith('/api/modules')) return ok(page([{ code: 'patrimoine', actif: true }]));
    if (url.match(/^\/api\/lieux\/\d+\/plans-etage$/)) return un(reponsePlans);
    if (method === 'POST' && url === '/api/documents-patrimoine') return un({ ...PLANS.plans[1], id: 9, reference: 'DOC-0009', titre: body?.titre, version: null, versions: [] }, 201);
    if (url.startsWith('/api/documents-patrimoine')) return ok(page(PLANS.plans));
    if (url.startsWith('/api/listes-valeurs') && url.includes('categorie_document_patrimoine')) return ok(page(CATS));
    if (url.startsWith('/api/listes-valeurs')) return ok(page([]));
    if (url.startsWith('/api/lieux/arbre')) return un(ARBRE);
    if (url.startsWith('/api/equipements')) return ok(page([]));
    if (url === '/api/lieux/3') return un({ ...L(3, 2, 'niveau', 'FB-A-0', 'Rez-de-chaussée'), acces: null });
    if (url === '/api/lieux/4') return un({ ...L(4, 3, 'local', 'FB-A-0-01', 'Accueil'), acces: null });
    return un([]);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);
const grandEcran = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: /min-width/.test(q), media: q, onchange: null, addListener: () => {}, removeListener: () => {},
  addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };
const violations = async (el: Element) => (await axe.run(el, AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);

describe('plan de l’étage depuis un local (PAT-04)', () => {
  it('image affichée avec son titre, PDF à ouvrir ; niveau nommé ; sans violation axe-core', async () => {
    grandEcran();
    const { container } = enveloppe('fr', <PlanEtage lieuId={4} />);
    expect(await screen.findByText('Plan de l’étage · FB-A-0 Rez-de-chaussée')).toBeInTheDocument();
    expect(appels.some((a) => a.url === '/api/lieux/4/plans-etage')).toBe(true);
    const image = screen.getByRole('img', { name: 'Plan d’évacuation' });
    expect(image.getAttribute('src')).toBe('/api/documents-patrimoine/versions/71/fichier');
    const pdf = screen.getByRole('link', { name: /Ouvrir le plan \(PDF\) · Plan du rez-de-chaussée/ });
    expect(pdf.getAttribute('href')).toBe('/api/documents-patrimoine/versions/81/fichier');
    expect(pdf.getAttribute('target')).toBe('_blank');
    expect(pdf.getAttribute('rel')).toContain('noopener');
    expect(await violations(container)).toEqual([]);
  });

  it('niveau sans plan : message, et pour le gestionnaire un lien vers le niveau pour en ajouter un', async () => {
    reponsePlans = { lieu_id: 4, niveau: NIVEAU, plans: [] };
    grandEcran();
    const voir = vi.fn();
    enveloppe('fr', <PlanEtage lieuId={4} onVoirNiveau={voir} />);
    expect(await screen.findByText('Aucun plan pour ce niveau.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un plan sur le niveau FB-A-0' }));
    expect(voir).toHaveBeenCalledWith(3);
  });

  it('local hors niveau : dit simplement qu’il n’y a pas de plan d’étage ; ouvrier sans lien de gestion ; NL', async () => {
    reponsePlans = { lieu_id: 4, niveau: null, plans: [] };
    rolesCourants = ['ouvrier'];
    grandEcran();
    enveloppe('nl', <PlanEtage lieuId={4} onVoirNiveau={() => {}} />);
    expect(await screen.findByText('Dit lokaal ligt op geen enkele verdieping: er is geen verdiepingsplan.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /plan/i })).toBeNull();
  });

  it('agent : rien n’est affiché ni demandé', async () => {
    rolesCourants = ['agent'];
    grandEcran();
    const { container } = enveloppe('fr', <div><span>avant</span><PlanEtage lieuId={4} /></div>);
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/roles'))).toBe(true));
    await new Promise((r) => setTimeout(r, 20));
    expect(container.textContent).toBe('avant');
    expect(appels.some((a) => a.url.includes('plans-etage'))).toBe(false);
  });

  it('réponse inattendue du serveur : rien d’affiché, la page ne tombe pas', async () => {
    reponsePlans = [{ id: 1 }];
    grandEcran();
    const { container } = enveloppe('fr', <div><span>avant</span><PlanEtage lieuId={4} /></div>);
    await waitFor(() => expect(appels.some((a) => a.url.includes('plans-etage'))).toBe(true));
    await new Promise((r) => setTimeout(r, 20));
    expect(container.textContent).toBe('avant');
  });
});

describe('Patrimoine (PAT-04)', () => {
  it('un local choisi montre le plan de son étage', async () => {
    grandEcran();
    enveloppe('fr', <PatrimoinePage />, '/patrimoine?lieu=4');
    expect(await screen.findByText('Plan de l’étage · FB-A-0 Rez-de-chaussée')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Plan d’évacuation' })).toBeInTheDocument();
  });

  it('un niveau choisi montre « Plans de l’étage » ; l’ajout propose la catégorie « Plans » et aucune alerte', async () => {
    grandEcran();
    enveloppe('fr', <PatrimoinePage />, '/patrimoine?lieu=3');
    expect(await screen.findByText('Plans de l’étage')).toBeInTheDocument();
    expect(await screen.findByText('DOC-0007 · Plan d’évacuation')).toBeInTheDocument();
    expect(appels.some((a) => a.url === '/api/documents-patrimoine?lieu_id=3&inclure_inactifs=1&limit=200')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /Ajouter un plan/ }));
    const volet = await screen.findByRole('dialog');
    await waitFor(() => expect(within(volet).getByText('Plans')).toBeInTheDocument());
    expect((within(volet).getByLabelText('Alerte avant la fin de validité (jours)') as HTMLInputElement).value).toBe('0');
    fireEvent.change(within(volet).getByLabelText('Titre'), { target: { value: 'Plan du rez' } });
    await act(async () => { fireEvent.click(within(volet).getByRole('button', { name: 'Enregistrer' })); });
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/documents-patrimoine')).toBe(true));
    expect(appels.find((a) => a.method === 'POST')!.body).toEqual({ lieu_id: 3, titre: 'Plan du rez', categorie_id: 82, alerte_jours: 0 });
  });
});
