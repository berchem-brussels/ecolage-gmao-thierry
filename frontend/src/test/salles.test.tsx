/**
 * Écran « Salles » (0.27.0, étape 22, point 1 ; SAL-01, SAL-02) : catalogue au départ ; recherche d'un créneau par la
 * route de recherche avec ses critères ; fiche en volet avec la semaine (lundi à dimanche, jour fermé, semaine
 * suivante) ; bouton « Ajouter une salle » seulement pour qui gère les salles ; NL ; accessibilité ; plage de la grille.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';
import { bande, duree, plageSemaine, plusJours } from '../salles';

let mesRoles = ['agent'];
vi.mock('../contexts/AuthContext', () => {
  const entite = { id: 1, code: 'AA', nom_fr: 'Administration fictive', nom_nl: 'Fictief bestuur' };
  const user = { id: 7, email: 'a@exemple.test', first_name: 'Ada', last_name: 'Agent', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'simple' };
  return {
    useAuth: () => ({ user, loading: false, isAdmin: false, login: async () => {}, logout: async () => {}, refresh: async () => {}, savePreferences: async () => {},
      setEntite: async () => {}, nouveautesLues: async () => {}, entite, roles: mesRoles }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});
import SallesPage from '../pages/SallesPage';

const ROLES = [
  { code: 'agent', portee: 'entite', defaut: true, label_fr: 'Demandeur', label_nl: 'Aanvrager', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire'] },
  { code: 'gestionnaire_reservations', portee: 'entite', defaut: false, label_fr: 'Gestionnaire des réservations', label_nl: 'Beheerder reservaties', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'salles:gerer'] },
];
const CONF = [{ id: 31, code: 'reunion', libelle_fr: 'Réunion', libelle_nl: 'Vergadering', is_active: 1 }, { id: 32, code: 'theatre', libelle_fr: 'Théâtre', libelle_nl: 'Theater', is_active: 1 }];
const EQUIP = [{ id: 41, code: 'ecran', libelle_fr: 'Écran ou projecteur', libelle_nl: 'Scherm of projector', is_active: 1 }];
const SALLE = {
  id: 5, entite_id: 1, lieu_id: 12, mode_confirmation: 'validation', pmr: 1, regles_fr: 'Clé à l’accueil.', regles_nl: 'Sleutel aan het onthaal.', tampon_avant_min: 0, tampon_apres_min: 30,
  duree_min_min: 30, duree_max_min: 480, prevenance_min_h: 24, prevenance_max_j: 180, annulation_delai_h: 24, is_active: 1, motif_desactivation: null, is_demo: 0,
  lieu: { id: 12, code: 'MC-101', nom_fr: 'Salle du conseil', nom_nl: 'Raadzaal' },
  chemin: [{ id: 1, code: 'MC', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' }, { id: 12, code: 'MC-101', nom_fr: 'Salle du conseil', nom_nl: 'Raadzaal' }],
  photo: null, capacites: [{ configuration_id: 31, capacite: 20, ...CONF[0] }, { configuration_id: 32, capacite: 60, ...CONF[1] }], capacite_max: 60,
  equipements: EQUIP, horaires: [1, 2, 3, 4, 5].map((jour) => ({ jour, debut: '08:00', fin: '18:00' })),
};
const semaine = (du: string) => ({ salle_id: 5, du, au: plusJours(du, 6), aujourd_hui: '2026-12-09',
  jours: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ date: plusJours(du, i), jour: i + 1, ouverture: i < 5 ? { debut: '08:00', fin: '18:00' } : null, occupations: [] })) });

let appels: string[] = [];
beforeEach(() => {
  appels = [];
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    appels.push(url);
    const page = (data: unknown[], meta = {}) => ({ data, meta: { envelope: 1, ...meta }, pagination: { total: data.length, limit: 200, offset: 0 } });
    const u = new URL(url, 'http://x');
    const json = url.startsWith('/api/roles') ? { data: ROLES, meta: { envelope: 1 } }
      : url.startsWith('/api/listes-valeurs') ? page(u.searchParams.get('liste') === 'configuration_salle' ? CONF : EQUIP)
        : url.startsWith('/api/salles/recherche') ? page([{ ...SALLE, capacite_retenue: 20, places_libres: 5 }], { creneau: { date: u.searchParams.get('date'), debut: u.searchParams.get('debut'), fin: u.searchParams.get('fin') } })
          : /\/api\/salles\/5\/semaine/.test(url) ? { data: semaine(u.searchParams.get('du') ? plusJours(u.searchParams.get('du')!, 1 - ((new Date(`${u.searchParams.get('du')}T12:00:00Z`).getUTCDay()) || 7)) : '2026-12-07'), meta: { envelope: 1 } }
            : /\/api\/salles\/5$/.test(u.pathname) ? { data: SALLE, meta: { envelope: 1 } }
              : url.startsWith('/api/salles') ? page([SALLE])
                : { data: [], meta: { envelope: 1 } };
    return { ok: true, status: 200, statusText: 'OK', headers: new Headers(), json: async () => json };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); mesRoles = ['agent']; });

const monter = (lang: 'fr' | 'nl' = 'fr', chemin = '/salles') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}><SallesPage /></MemoryRouter></I18nProvider>);

describe('écran Salles (SAL-01, SAL-02)', () => {
  it('catalogue au départ, sans bouton de gestion pour le demandeur ; fiche et semaine ouvertes au clic', async () => {
    const { container } = monter();
    expect(await screen.findByRole('button', { name: 'Salle du conseil' })).toBeInTheDocument();
    expect(appels.some((a) => a.startsWith('/api/salles?'))).toBe(true);
    expect(screen.getByText('1 salle')).toBeInTheDocument();
    expect(screen.getByText('Réunion 20 · Théâtre 60')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ajouter une salle/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Salle du conseil' }));
    const volet = await screen.findByRole('dialog');
    expect(within(volet).getByText('MC · Maison communale › MC-101 · Salle du conseil')).toBeInTheDocument();
    expect(within(volet).getByText('Clé à l’accueil.')).toBeInTheDocument();
    expect(within(volet).getByText('de 30 min à 8 h')).toBeInTheDocument();
    const grille = await within(volet).findByRole('region', { name: 'Disponibilité de la semaine' });
    // jsdom n'a pas de largeur d'écran : la grille est la liste des jours du téléphone (une ligne par jour, texte complet).
    const jours = within(grille).getAllByRole('listitem');
    expect(jours).toHaveLength(7);
    expect(jours[0].textContent).toMatch(/ouverte 08:00–18:00$/);
    expect(jours[6].textContent).toMatch(/Fermée$/);
    fireEvent.click(within(grille).getByRole('button', { name: 'Semaine suivante' }));
    await waitFor(() => expect(appels.some((a) => a.includes('/api/salles/5/semaine?du=2026-12-14'))).toBe(true));
    expect(within(volet).queryByRole('button', { name: /Modifier/ })).toBeNull();
    const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });

  it('qui gère les salles voit « Ajouter une salle » et « Modifier » ; ?salle= ouvre la fiche ; NL', async () => {
    mesRoles = ['gestionnaire_reservations'];
    monter('nl', '/salles?salle=5');
    expect(await screen.findByRole('button', { name: /Een zaal toevoegen/ })).toBeInTheDocument();
    const volet = await screen.findByRole('dialog');
    expect(within(volet).getByText('Sleutel aan het onthaal.')).toBeInTheDocument();
    expect(within(volet).getByRole('button', { name: 'Wijzigen' })).toBeInTheDocument();
    expect(within(volet).getByRole('button', { name: 'De zaal deactiveren' })).toBeInTheDocument();
  });

  it('sans date complète, la recherche filtre le catalogue (personnes → capacite_min) ; aucune route de recherche', async () => {
    monter();
    await screen.findByRole('button', { name: 'Salle du conseil' });
    fireEvent.change(screen.getByLabelText(/Personnes/), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: /Chercher/ }));
    await waitFor(() => expect(appels.some((a) => a.startsWith('/api/salles?') && a.includes('capacite_min=15'))).toBe(true));
    expect(appels.some((a) => a.startsWith('/api/salles/recherche'))).toBe(false);
  });
});

describe('utilitaires de la grille', () => {
  it('plage de la semaine à l’heure ronde ; bande en pourcentage ; durées lisibles ; jours sans effet du changement d’heure', () => {
    expect(plageSemaine([{ date: 'x', jour: 1, ouverture: { debut: '08:30', fin: '17:15' }, occupations: [] }, { date: 'y', jour: 6, ouverture: { debut: '10:00', fin: '24:00' }, occupations: [] }]))
      .toEqual({ debut: 480, fin: 1440 });
    expect(plageSemaine([])).toEqual({ debut: 480, fin: 1080 });
    expect(bande('10:00', '12:00', { debut: 480, fin: 1080 })).toEqual({ top: '20%', height: '20%' });
    expect(duree(30, 'fr')).toBe('30 min');
    expect(duree(90, 'fr')).toBe('1 h 30');
    expect(duree(480, 'nl')).toBe('8 u');
    expect(plusJours('2026-03-28', 2)).toBe('2026-03-30');
    expect(plusJours('2026-10-24', 7)).toBe('2026-10-31');
  });
});
