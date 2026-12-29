/**
 * 0.36.0 (étapes 28 et 29, point 3 ; PRE-05, GES-01) : écran « Calendrier préventif » et compteur du tableau de bord.
 *   - Menu (service technique, module Préventif), aide, assistant, mots.
 *   - Un tableau par bâtiment : une ligne par plan, douze mois ; fiche créée (numéro lié, « réalisée » dit en mots),
 *     échéance prévue (jour), estimée (« ≈ », dite en mots) ; légende ; charge par mois en heures et échéances sans durée.
 *   - Année, bâtiment, corps de métier envoyés au serveur ; impression ; téléphone dans un cadre défilant ; FR et NL ;
 *     axe-core ; réponse inattendue.
 *   - Tableau de bord : « Échéances préventives d'ici 30 jours », lien vers « Préventif » filtré ; absent si module éteint.
 *   - « Préventif » lit le filtre « échéance au plus tard » de l'adresse et l'envoie au serveur.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';

vi.mock('../contexts/AuthContext', () => {
  const entite = { id: 1, code: 'AA', nom_fr: 'Administration fictive', nom_nl: 'Fictief bestuur' };
  return {
    useAuth: () => ({
      user: { id: 3, email: 'g@exemple.test', first_name: 'Gil', last_name: 'Gestion', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'complet' },
      loading: false, isAdmin: false, login: async () => {}, logout: async () => {}, refresh: async () => {}, savePreferences: async () => {},
      setEntite: async () => {}, nouveautesLues: async () => {}, entite, roles: ['gestionnaire'],
    }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});
import CalendrierPreventifPage from '../pages/CalendrierPreventifPage';
import PreventifPage from '../pages/PreventifPage';
import TableauBord from '../components/demandes/TableauBord';
import { ECRANS, SCREEN_WORDS } from '../kit/kit-config';
import { ROUTE_MODULE } from '../moduleMap';
import { topicForPath } from '../help';
import { accesEcran } from '../components/Chatbot';

const ROLES = [{ code: 'gestionnaire', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd',
  permissions: ['demandes:traiter', 'demandes:entite', 'preventif:gerer'] }];
const vide = () => Array.from({ length: 12 }, () => [] as unknown[]);
const ligne = (id: number, extra: Record<string, unknown>, mois: unknown[][]) => ({
  id, entite_id: 1, reference: `PP-000${id}`, lieu_id: 4, batiment_id: 2, equipement_id: null, titre: 'Plan', categorie_id: 1, priorite: 'P3',
  duree_estimee_min: 60, corps_metier_id: 4, prestataire_id: null, frequence_nombre: 1, frequence_unite: 'mois', base_calcul: 'prevue', etat: 'actif',
  prochaine_echeance: '2027-01-15', lieu_code: 'CL-A', lieu_nom_fr: 'Piscine', lieu_nom_nl: 'Zwembad', equipement_code: null, equipement_nom_fr: null, equipement_nom_nl: null,
  corps_metier_libelle_fr: 'Chauffage', corps_metier_libelle_nl: 'Verwarming', prestataire_nom: null, batiment_code: 'CL-A', batiment_nom_fr: 'Piscine',
  batiment_nom_nl: 'Zwembad', mois, ...extra,
});
const moisA = vide();
moisA[0] = [{ jour: '2027-01-15', type: 'fiche', estimee: false, demande_id: 81, numero: 'AA-DI-2027-00081', etat: 'terminee', realisee_le: '2027-01-14' }];
moisA[1] = [{ jour: '2027-02-15', type: 'prevue', estimee: false }];
const moisB = vide();
moisB[2] = [{ jour: '2027-03-10', type: 'prevue', estimee: false }];
moisB[8] = [{ jour: '2027-09-10', type: 'prevue', estimee: true }];
const moisC = vide();
moisC[4] = [{ jour: '2027-05-20', type: 'prevue', estimee: false }];
const CAL = {
  annee: 2027,
  plans: [
    ligne(1, { titre: 'Filtres de la piscine' }, moisA),
    ligne(2, { titre: 'Contrôle semestriel', base_calcul: 'realisation', duree_estimee_min: 120 }, moisB),
    ligne(3, { titre: 'Sans durée', duree_estimee_min: null, batiment_id: 5, batiment_code: 'CL-B', batiment_nom_fr: 'Crèche', batiment_nom_nl: 'Kinderdagverblijf', lieu_code: 'CL-B' }, moisC),
  ],
  charge: Array.from({ length: 12 }, (_, i) => ({ mois: i + 1, minutes: [60, 60, 120, 0, 0, 0, 0, 0, 120, 0, 0, 0][i], sans_duree: i === 4 ? 1 : 0, entrees: [1, 1, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0][i] })),
};
const BORD = { a_qualifier: 4, en_retard: 2, p1_p2: 1, echeance_proche: 3, limite_proche: null, jours_proches: 3, attente_longue: 0, jours_attente: 5, a_cloturer: 1,
  messages_a_lire: 0, mentions: 0, preventif_proche: 3, preventif_jusqu_au: '2027-01-19', jours_preventif: 30 };

let appels: string[] = [];
let calendrier: unknown = CAL;
let bord: Record<string, unknown> = BORD;
beforeEach(() => {
  appels = [];
  calendrier = CAL;
  bord = BORD;
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    appels.push(url);
    const ok = (json: unknown) => ({ ok: true, status: 200, statusText: 'x', headers: new Headers(), json: async () => json });
    const un = (data: unknown) => ok({ data, meta: { envelope: 1 } });
    const page = (data: unknown[]) => ok({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    if (url.startsWith('/api/roles')) return un(ROLES);
    if (url.startsWith('/api/modules')) return page([{ code: 'preventif', actif: true }]);
    if (url.startsWith('/api/plans-preventifs/calendrier')) return un(calendrier);
    if (url.startsWith('/api/plans-preventifs')) return page([]);
    if (url.startsWith('/api/demandes/tableau-bord')) return un(bord);
    if (url.startsWith('/api/lieux?')) return page([{ id: 2, code: 'CL-A', nom_fr: 'Piscine', nom_nl: 'Zwembad' }, { id: 5, code: 'CL-B', nom_fr: 'Crèche', nom_nl: 'Kinderdagverblijf' }]);
    if (url.startsWith('/api/listes-valeurs')) return page([{ id: 4, code: 'chauffage', libelle_fr: 'Chauffage', libelle_nl: 'Verwarming', is_active: 1 }]);
    return un([]);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/calendrier-preventif') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);
const ecran = (mobile = false) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: mobile ? /max-width/.test(q) : /min-width/.test(q), media: q, onchange: null,
  addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };
const violations = async (el: Element) => (await axe.run(el, AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);

describe('règles de l’interface', () => {
  it('menu, module, aide, assistant, mots', () => {
    const e = ECRANS.find((x) => x.key === '/calendrier-preventif');
    expect(e?.acces).toEqual({ permission: 'demandes:traiter', module: 'preventif' });
    expect(e?.theme).toBe('g-service-technique');
    expect(ROUTE_MODULE['/calendrier-preventif']).toBe('preventif');
    expect(topicForPath('/calendrier-preventif')?.id).toBe('calendrier-preventif');
    expect(accesEcran('/calendrier-preventif')).toEqual({ permission: 'demandes:traiter', module: 'preventif' });
    expect(SCREEN_WORDS['/calendrier-preventif']).toMatch(/calendrier/);
  });
});

describe('écran « Calendrier préventif »', () => {
  it('un tableau par bâtiment, fiches et échéances par mois, charge ; sans violation axe-core', async () => {
    ecran();
    const { container } = enveloppe('fr', <CalendrierPreventifPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Calendrier préventif' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { level: 2, name: 'CL-A · Piscine' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'CL-B · Crèche' })).toBeInTheDocument();
    const a = screen.getByRole('table', { name: 'CL-A · Piscine' });
    const lien = within(a).getByRole('link', { name: /AA-DI-2027-00081/ });
    expect(lien).toHaveAttribute('href', '/demandes-entite?demande=81');
    expect(within(a).getByText('réalisée le 14/01')).toBeInTheDocument();
    expect(within(a).getByText('15/02')).toBeInTheDocument();
    expect(within(a).getByText('≈ 10/09')).toBeInTheDocument();
    expect(within(a).getByText('Contrôle semestriel')).toBeInTheDocument();
    expect(screen.getByText(/≈ : date estimée/)).toBeInTheDocument();
    const charge = screen.getByRole('table', { name: 'Charge prévue par mois' });
    expect(within(charge).getAllByText('2 h').length).toBe(2);
    expect(within(charge).getAllByText('1 h').length).toBe(2);
    expect(within(charge).getByText('0 h · 1 sans durée')).toBeInTheDocument();
    expect(appels.some((u) => u.startsWith('/api/plans-preventifs/calendrier?') && /annee=\d{4}/.test(u))).toBe(true);
    expect(await violations(container)).toEqual([]);
  });

  it('D2 et D3 de la recette de la 0.36.0 : état long du service, à la ligne ; mois de même largeur', async () => {
    ecran();
    const mois = vide();
    mois[0] = [{ jour: '2027-01-15', type: 'fiche', estimee: false, demande_id: 82, numero: 'AA-DI-2027-00082', etat: 'externe', realisee_le: null }];
    mois[1] = [{ jour: '2027-02-15', type: 'fiche', estimee: false, demande_id: 83, numero: 'AA-DI-2027-00083', etat: 'qualifiee', realisee_le: null }];
    calendrier = { ...CAL, plans: [ligne(4, {}, mois)] };
    enveloppe('fr', <CalendrierPreventifPage />);
    const a = await screen.findByRole('table', { name: 'CL-A · Piscine' });
    expect(within(a).getByText('Qualifiée')).toBeInTheDocument();
    const etat = within(a).getByText('Confiée à une entreprise extérieure');
    expect(etat.closest('div')).toHaveStyle({ whiteSpace: 'normal' });
    expect(within(a).getByRole('link', { name: 'AA-DI-2027-00082' })).toHaveStyle({ whiteSpace: 'nowrap' });
    const largeurs = within(a).getAllByRole('columnheader').slice(1).map((c) => c.style.minWidth);
    expect(largeurs.length).toBe(12);
    expect(new Set(largeurs).size).toBe(1);
    expect(largeurs[0]).toMatch(/px$/);
  });

  it('filtres année, bâtiment, corps de métier envoyés ; impression', async () => {
    ecran();
    enveloppe('fr', <CalendrierPreventifPage />);
    await screen.findByRole('heading', { level: 2, name: 'CL-A · Piscine' });
    const an = new Date().getFullYear();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Année' }));
    fireEvent.click(await screen.findByTitle(String(an + 1)));
    await waitFor(() => expect(appels.some((u) => u.includes(`annee=${an + 1}`))).toBe(true));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Bâtiment' }));
    fireEvent.click(await screen.findByTitle('CL-B · Crèche'));
    await waitFor(() => expect(appels.some((u) => u.includes('lieu_id=5'))).toBe(true));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Corps de métier' }));
    fireEvent.click(await screen.findByTitle('Chauffage'));
    await waitFor(() => expect(appels.some((u) => u.includes('corps_metier_id=4'))).toBe(true));
    expect(screen.getByRole('button', { name: /Imprimer/ })).toBeInTheDocument();
  });

  it('téléphone : tableaux dans un cadre défilant ; NL ; réponse inattendue', async () => {
    ecran(true);
    const { container, unmount } = enveloppe('nl', <CalendrierPreventifPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Preventieve kalender' })).toBeInTheDocument();
    await screen.findByRole('heading', { level: 2, name: 'CL-A · Zwembad' });
    expect(container.querySelectorAll('.tableau-defile table').length).toBeGreaterThanOrEqual(3);
    unmount();
    calendrier = { annee: 'x', plans: 'pas une liste' };
    enveloppe('fr', <CalendrierPreventifPage />);
    expect(await screen.findByText('Aucun entretien préventif cette année pour ces filtres.')).toBeInTheDocument();
  });
});

describe('tableau de bord et liste filtrée', () => {
  it('compteur « échéances préventives » lié à « Préventif » filtré ; absent si module éteint', async () => {
    enveloppe('fr', <TableauBord />, '/service');
    const lien = await screen.findByRole('link', { name: /Échéances préventives d’ici 30 jours/ });
    expect(lien).toHaveAttribute('href', '/preventif?echeance_avant=2027-01-19&etat=actif');
    expect(within(lien).getByText('3')).toBeInTheDocument();
    cleanup();
    bord = { ...BORD, preventif_proche: null };
    enveloppe('fr', <TableauBord />, '/service');
    await screen.findByRole('link', { name: /À qualifier/ });
    expect(screen.queryByRole('link', { name: /Échéances préventives/ })).toBeNull();
  });

  it('« Préventif » : filtre « échéance au plus tard » de l’adresse, affiché et retirable', async () => {
    ecran();
    enveloppe('fr', <PreventifPage />, '/preventif?echeance_avant=2027-01-19&etat=actif');
    expect(await screen.findByText('Échéance au plus tard le 19/01/2027')).toBeInTheDocument();
    await waitFor(() => expect(appels.some((u) => u.startsWith('/api/plans-preventifs?') && u.includes('echeance_avant=2027-01-19') && u.includes('etat=actif'))).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: /Retirer le filtre/ }));
    await waitFor(() => expect(appels.filter((u) => u.startsWith('/api/plans-preventifs?')).pop()).not.toContain('echeance_avant'));
  });
});
