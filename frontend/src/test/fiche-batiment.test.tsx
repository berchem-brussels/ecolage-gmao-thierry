/**
 * 0.35.0 (étape 27, point 3 ; PAT-01, SUI-10 ; DV-241) : fiche de bâtiment sur le Patrimoine (usages, année, données
 * techniques, conciergerie, responsables ; complétée par qui gère les lieux) et écran « Mon bâtiment » (demandes
 * ouvertes et interventions planifiées des bâtiments dont la personne est responsable ; aucun nom). Menu, module, aide,
 * assistant ; sans violation axe-core ; FR et NL.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';

let rolesCourants = ['gestionnaire'];
let nbBatiments = 1;
vi.mock('../contexts/AuthContext', () => {
  const entite = { id: 1, code: 'AA', nom_fr: 'Administration fictive', nom_nl: 'Fictief bestuur' };
  return {
    useAuth: () => ({
      user: { id: 3, email: 'g@exemple.test', first_name: 'Gil', last_name: 'Gestion', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'complet', batiments_responsable: nbBatiments },
      loading: false, isAdmin: false, login: async () => {}, logout: async () => {}, refresh: async () => {}, savePreferences: async () => {},
      setEntite: async () => {}, nouveautesLues: async () => {}, entite, roles: rolesCourants,
    }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});
import FicheBatiment, { corpsFiche } from '../components/FicheBatiment';
import MonBatimentPage from '../pages/MonBatimentPage';
import PatrimoinePage from '../pages/PatrimoinePage';
import { ECRANS, JOURNEY } from '../kit/kit-config';
import { ROUTE_MODULE } from '../moduleMap';
import { topicForPath, batimentPermis } from '../help';
import { accesEcran } from '../components/Chatbot';

const ROLES = [
  { code: 'gestionnaire', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'lieux:gerer', 'demandes:creer', 'demandes:entite', 'entites:membres'] },
  { code: 'agent', portee: 'entite', defaut: true, label_fr: 'A', label_nl: 'A', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'demandes:creer'] },
];
const USAGES = [
  { id: 61, liste: 'usage_batiment', code: 'administration', libelle_fr: 'Administration, bureaux', libelle_nl: 'Bestuur, kantoren', is_active: 1, ordre: 10 },
  { id: 62, liste: 'usage_batiment', code: 'salles', libelle_fr: 'Salles de réunion et des fêtes', libelle_nl: 'Vergader- en feestzalen', is_active: 1, ordre: 20 },
];
const FICHE = {
  lieu_id: 2, code: 'FB-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', usages: [USAGES[0]], annee_construction: 1909,
  chauffage: 'Chaudière gaz à condensation (2015)', toiture: 'Ardoises', eclairage: null, ascenseurs: 'Un ascenseur 8 personnes', alarme: null,
  conciergerie_libelle: 'Loge du concierge', conciergerie_telephone: '02 464 04 00', responsables: [{ id: 9, first_name: 'Rita', last_name: 'Respons' }],
};
const FICHE_AGENT = (() => { const { conciergerie_libelle: _a, conciergerie_telephone: _b, responsables: _c, ...r } = FICHE; return r; })();
const MEMBRES = [{ id: 9, first_name: 'Rita', last_name: 'Respons', email: 'r@x', roles: ['agent'] }, { id: 10, first_name: 'Sam', last_name: 'Second', email: 's@x', roles: ['agent'] }];
const MON = {
  batiments: [{
    id: 2, code: 'FB-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', adresse: 'Avenue fictive 1', code_postal: '1082', commune: 'Berchem-Sainte-Agathe',
    demandes: [{ id: 40, numero: 'AA-DI-2026-00040', etat: 'planifiee', priorite: 'P2', danger: 0, created_at: '2026-12-01 08:00:00', lieu_id: 4, lieu_code: 'FB-A-0-01',
      lieu_nom_fr: 'Accueil', lieu_nom_nl: 'Onthaal', categorie_libelle_fr: 'Serrurerie', categorie_libelle_nl: 'Slotenmakerij', categorie_icone: null,
      extrait: 'La porte de l’accueil ne ferme plus.', date_prevue: '2099-03-02' }],
    interventions: [{ id: 70, demande_id: 40, numero: 'AA-DI-2026-00040', titre: 'Régler la gâche électrique', etat: 'a_faire', date_prevue: '2099-03-02', heure_debut: '08:00',
      lieu_id: 4, lieu_code: 'FB-A-0-01', lieu_nom_fr: 'Accueil', lieu_nom_nl: 'Onthaal' }],
  }, {
    id: 5, code: 'FB-B', nom_fr: 'Bibliothèque', nom_nl: 'Bibliotheek', adresse: null, code_postal: null, commune: null, demandes: [], interventions: [],
  }],
  total_demandes: 1, total_interventions: 1,
};
const ARBRE = { racines: [{ id: 1, parent_id: null, nature: 'site', code: 'FB', nom_fr: 'Site', nom_nl: 'Site', is_active: 1, has_photo: 0, statut: 'en_service', surface_m2: null, enfants: [
  { id: 2, parent_id: 1, nature: 'batiment', code: 'FB-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', is_active: 1, has_photo: 0, statut: 'en_service', surface_m2: null, updated_at: 'x', enfants: [] }] }] };

let appels: { url: string; method: string; body?: Record<string, unknown> }[] = [];
let monBatiment: unknown = MON;
beforeEach(() => {
  appels = [];
  rolesCourants = ['gestionnaire'];
  nbBatiments = 1;
  monBatiment = MON;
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
    if (url.startsWith('/api/lieux/mon-batiment')) return un(monBatiment);
    if (method === 'PUT' && url === '/api/lieux/2/fiche-batiment') return un({ ...FICHE, ...body, usages: USAGES.filter((u) => (body?.usages as number[] || []).includes(u.id)) });
    if (url === '/api/lieux/2/fiche-batiment') return un(rolesCourants.includes('agent') ? FICHE_AGENT : FICHE);
    if (url.startsWith('/api/lieux/arbre')) return un(ARBRE);
    if (url.startsWith('/api/listes-valeurs') && url.includes('usage_batiment')) return ok(page(USAGES));
    if (url.startsWith('/api/listes-valeurs')) return ok(page([]));
    if (url.startsWith('/api/entites/1/membres')) return un(MEMBRES);
    if (url.startsWith('/api/equipements')) return ok(page([]));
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

describe('règles de l’interface', () => {
  it('menu, module, aide, assistant : « Mon bâtiment » pour un responsable de bâtiment, module Patrimoine', () => {
    const e = ECRANS.find((x) => x.key === '/mon-batiment');
    expect(e?.acces).toEqual({ batiment: true, module: 'patrimoine' });
    expect(JOURNEY.find((j) => j.paths.includes('/demandes'))?.paths).toContain('/mon-batiment');
    expect(ROUTE_MODULE['/mon-batiment']).toBe('patrimoine');
    expect(topicForPath('/mon-batiment')?.id).toBe('mon-batiment');
    expect(accesEcran('/mon-batiment')).toEqual({ batiment: true, module: 'patrimoine' });
    // La condition « batiment » suit le nombre de bâtiments dont la personne est responsable dans l'entité active.
    expect(batimentPermis({ batiments_responsable: 2 })).toBe(true);
    expect(batimentPermis({ batiments_responsable: 0 })).toBe(false);
    expect(batimentPermis({})).toBe(false);
    expect(batimentPermis(null)).toBe(false);
  });

  it('corps envoyé : textes vides à null, année vide à null, listes gardées', () => {
    expect(corpsFiche({ usages: [61], annee_construction: undefined, chauffage: '  ', toiture: 'Ardoises', eclairage: undefined, ascenseurs: '', alarme: null,
      conciergerie_libelle: ' Loge ', conciergerie_telephone: '', responsables: [9] })).toEqual({
      usages: [61], annee_construction: null, chauffage: null, toiture: 'Ardoises', eclairage: null, ascenseurs: null, alarme: null,
      conciergerie_libelle: 'Loge', conciergerie_telephone: null, responsables: [9],
    });
  });
});

describe('fiche de bâtiment (PAT-01)', () => {
  it('lecture : usages, année, données techniques, conciergerie, responsables ; sans violation axe-core', async () => {
    grandEcran();
    const { container } = enveloppe('fr', <FicheBatiment lieuId={2} actif canEdit />);
    expect(await screen.findByText('Administration, bureaux')).toBeInTheDocument();
    expect(screen.getByText('1909')).toBeInTheDocument();
    expect(screen.getByText('Chaudière gaz à condensation (2015)')).toBeInTheDocument();
    expect(screen.getByText('Un ascenseur 8 personnes')).toBeInTheDocument();
    expect(screen.queryByText('Éclairage')).toBeNull();
    expect(screen.getByText('Loge du concierge')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '02 464 04 00' }).getAttribute('href')).toBe('tel:024640400');
    expect(screen.getByText('Rita Respons')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Compléter la fiche/ })).toBeInTheDocument();
    expect(await violations(container)).toEqual([]);
  });

  it('modification : formulaire prérempli, responsables de l’entité proposés, corps complet envoyé', async () => {
    grandEcran();
    enveloppe('fr', <FicheBatiment lieuId={2} actif canEdit />);
    fireEvent.click(await screen.findByRole('button', { name: /Compléter la fiche/ }));
    const volet = await screen.findByRole('dialog');
    const annee = within(volet).getByLabelText('Année de construction') as HTMLInputElement;
    expect(annee.value).toBe('1909');
    fireEvent.change(annee, { target: { value: '1910' } });
    fireEvent.change(within(volet).getByLabelText('Éclairage'), { target: { value: 'LED' } });
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/entites/1/membres'))).toBe(true));
    expect(await violations(volet)).toEqual([]);
    await act(async () => { fireEvent.click(within(volet).getByRole('button', { name: 'Enregistrer' })); });
    await waitFor(() => expect(appels.find((a) => a.method === 'PUT')).toBeTruthy());
    const p = appels.find((a) => a.method === 'PUT')!;
    expect(p.url).toBe('/api/lieux/2/fiche-batiment');
    expect(p.body).toEqual({ usages: [61], annee_construction: 1910, chauffage: 'Chaudière gaz à condensation (2015)', toiture: 'Ardoises', eclairage: 'LED',
      ascenseurs: 'Un ascenseur 8 personnes', alarme: null, conciergerie_libelle: 'Loge du concierge', conciergerie_telephone: '02 464 04 00', responsables: [9] });
  });

  it('agent : lecture sans contacts ni bouton ; NL', async () => {
    rolesCourants = ['agent'];
    grandEcran();
    enveloppe('nl', <FicheBatiment lieuId={2} actif canEdit={false} />);
    expect(await screen.findByText('Bestuur, kantoren')).toBeInTheDocument();
    expect(screen.getByText('Bouwjaar')).toBeInTheDocument();
    expect(screen.queryByText('Loge du concierge')).toBeNull();
    expect(screen.queryByRole('button', { name: /fiche aanvullen/i })).toBeNull();
  });

  it('réponse inattendue du serveur : pas de fiche, la page ne tombe pas', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, statusText: 'x', headers: new Headers(), json: async () => ({ data: [], meta: { envelope: 1 } }) })));
    grandEcran();
    const { container } = enveloppe('fr', <div><span>avant</span><FicheBatiment lieuId={2} actif canEdit /></div>);
    await waitFor(() => expect(container.textContent).toBe('avant'));
    expect(screen.queryByText('Fiche du bâtiment')).toBeNull();
  });

  it('Patrimoine : la fiche de bâtiment s’affiche sous un bâtiment choisi', async () => {
    grandEcran();
    enveloppe('fr', <PatrimoinePage />, '/patrimoine?lieu=2');
    expect(await screen.findByText('Fiche du bâtiment')).toBeInTheDocument();
    expect(await screen.findByText('Loge du concierge')).toBeInTheDocument();
  });
});

describe('« Mon bâtiment » (SUI-10)', () => {
  it('bâtiments, demandes ouvertes avec date prévue, interventions planifiées ; bâtiment sans rien ; sans violation axe-core', async () => {
    grandEcran();
    const { container } = enveloppe('fr', <MonBatimentPage />, '/mon-batiment');
    expect(await screen.findByText('FB-A · Maison communale')).toBeInTheDocument();
    expect(screen.getByText('Avenue fictive 1, 1082 Berchem-Sainte-Agathe')).toBeInTheDocument();
    expect(screen.getAllByText('AA-DI-2026-00040').length).toBe(2);
    expect(screen.getByText('La porte de l’accueil ne ferme plus.')).toBeInTheDocument();
    expect(screen.getByText('Intervention prévue')).toBeInTheDocument();
    expect(screen.getByText(/Prévue le 02\/03\/2099/)).toBeInTheDocument();
    expect(screen.getByText('Régler la gâche électrique')).toBeInTheDocument();
    expect(screen.getByText('02/03/2099 · 08:00')).toBeInTheDocument();
    expect(screen.getByText('FB-B · Bibliothèque')).toBeInTheDocument();
    expect(screen.getByText('Aucune demande ouverte dans ce bâtiment.')).toBeInTheDocument();
    expect(await violations(container)).toEqual([]);
  });

  it('R1 (recette de la 0.35.0) : interventions en retard à part ; état « en attente de l’accord » sans « votre » ; NL', async () => {
    const b = MON.batiments[0];
    monBatiment = {
      ...MON,
      batiments: [{
        ...b,
        demandes: [{ ...b.demandes[0], etat: 'en_validation', date_prevue: '2020-01-06', en_retard: true }],
        interventions: [
          { ...b.interventions[0], id: 71, titre: 'Remplacer le ferme-porte', date_prevue: '2020-01-06', heure_debut: null, en_retard: true },
          { ...b.interventions[0], en_retard: false },
        ],
      }],
      total_interventions: 1, total_en_retard: 1,
    };
    grandEcran();
    const { container, unmount } = enveloppe('fr', <MonBatimentPage />, '/mon-batiment');
    expect(await screen.findByText('Interventions prévues (1)')).toBeInTheDocument();
    expect(screen.getByText('En retard (1)')).toBeInTheDocument();
    expect(screen.getByText('Remplacer le ferme-porte')).toBeInTheDocument();
    expect(screen.getByText(/Prévue le 06\/01\/2020 · en retard/)).toBeInTheDocument();
    expect(screen.getByText('En attente de l’accord du chef de service')).toBeInTheDocument();
    expect(screen.queryByText(/votre chef de service/)).toBeNull();
    expect(await violations(container)).toEqual([]);
    unmount();
    enveloppe('nl', <MonBatimentPage />, '/mon-batiment');
    expect(await screen.findByText('Achterstallig (1)')).toBeInTheDocument();
    expect(screen.getByText('Wacht op akkoord van het diensthoofd')).toBeInTheDocument();
  });

  it('aucun bâtiment désigné : message clair ; NL', async () => {
    monBatiment = { batiments: [], total_demandes: 0, total_interventions: 0 };
    grandEcran();
    enveloppe('nl', <MonBatimentPage />, '/mon-batiment');
    expect(await screen.findByText(/U bent voor geen enkel gebouw verantwoordelijk/)).toBeInTheDocument();
  });
});
