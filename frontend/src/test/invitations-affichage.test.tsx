/**
 * 0.29.0 (étape 24, point 2) : participants d'une réservation (SAL-03 : recherche par le nom, envoyés avec la
 * réservation), « Ajouter à mon agenda » (SAL-08), adresses d'agenda et d'écran d'une salle (SEC-04 : montrée une fois,
 * révocation confirmée), écran d'affichage public en FR et NL (SAL-10 : état écrit, heures seulement, adresse révoquée).
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';

vi.mock('../contexts/AuthContext', () => {
  const entite = { id: 1, code: 'AA', nom_fr: 'Administration fictive', nom_nl: 'Fictief bestuur' };
  const user = { id: 7, email: 'a@exemple.test', first_name: 'Ada', last_name: 'Agent', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'simple' };
  return {
    useAuth: () => ({ user, loading: false, isAdmin: false, login: async () => {}, logout: async () => {}, refresh: async () => {}, savePreferences: async () => {},
      setEntite: async () => {}, nouveautesLues: async () => {}, entite, roles: ['gestionnaire_reservations'] }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});
import AssistantReservation from '../components/salles/AssistantReservation';
import JetonsSalle from '../components/salles/JetonsSalle';
import AffichageSallePage from '../pages/AffichageSallePage';
import ReservationsPage from '../pages/ReservationsPage';

const ROLES = [{ code: 'gestionnaire_reservations', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['salles:gerer'] }];
const SALLE = {
  id: 5, entite_id: 1, lieu_id: 12, mode_confirmation: 'immediate', pmr: 0, regles_fr: null, regles_nl: null, tampon_avant_min: 0, tampon_apres_min: 0,
  duree_min_min: 30, duree_max_min: 480, prevenance_min_h: 24, prevenance_max_j: 180, annulation_delai_h: 24, is_active: 1, motif_desactivation: null, is_demo: 0,
  lieu: { id: 12, code: 'MC-101', nom_fr: 'Salle du conseil', nom_nl: 'Raadzaal' }, chemin: [], photo: null,
  capacites: [{ configuration_id: 31, capacite: 20, code: 'reunion', libelle_fr: 'Réunion', libelle_nl: 'Vergadering', is_active: 1 }], capacite_max: 20, equipements: [], horaires: [],
} as never;
const RESA = { id: 4, entite_id: 1, numero: 'AA-RS-2026-00004', salle_id: 5, demandeur_id: 7, date: '2099-01-13', heure_debut: '10:00', heure_fin: '12:00', objet: 'Réunion', nombre: 8,
  configuration_id: 31, configuration_libelle_fr: 'Réunion', configuration_libelle_nl: 'Vergadering', beneficiaire: 'interne', beneficiaire_nom: null, beneficiaire_contact: null,
  services_remarque: null, etat: 'confirmee', motif: null, decide_le: null, annule_le: null, created_at: 'x', lieu_id: 12, lieu_code: 'MC-101', lieu_nom_fr: 'Salle du conseil',
  lieu_nom_nl: 'Raadzaal', mode_confirmation: 'immediate', demandeur: { id: 7, prenom: 'Ada', nom: 'Agent' }, services: [], passee: 0, annulation_jusqu_au: '2099-01-12 10:00',
  peut_annuler: 1, peut_decider: 0, serie_id: null, serie_frequence: null, serie_jusqu_au: null, logistique: null,
  participants: [{ id: 21, prenom: 'Paul', nom: 'Participant' }, { id: 22, prenom: 'Pia', nom: 'Présente' }] };
const JETON = { id: 3, salle_id: 5, type: 'flux', debut: 'AbCd', created_at: '2026-12-10 09:00:00', dernier_usage_le: '2026-12-11 08:00:00', revoque_le: null, actif: 1 };
let ecranStatut = 200;

let appels: { url: string; method: string; body?: Record<string, unknown> }[] = [];
beforeEach(() => {
  appels = [];
  ecranStatut = 200;
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    appels.push({ url, method, body });
    const page = (data: unknown[]) => ({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    const ok = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    if (url.startsWith('/api/roles')) return ok({ data: ROLES, meta: { envelope: 1 } });
    if (url.startsWith('/api/listes-valeurs')) return ok(page([]));
    if (url.startsWith('/api/demandes/beneficiaires')) return ok({ data: [{ id: 21, prenom: 'Paul', nom: 'Participant' }], meta: { envelope: 1 } });
    if (method === 'POST' && url === '/api/reservations') return ok({ data: { ...RESA, id: 9, numero: 'AA-RS-2026-00009' }, meta: { envelope: 1 } }, 201);
    if (url.startsWith('/api/reservations/4')) return ok({ data: RESA, meta: { envelope: 1 } });
    if (url.startsWith('/api/reservations')) return ok(page([RESA]));
    if (method === 'POST' && url === '/api/salles/5/jetons') return ok({ data: { ...JETON, id: 4, type: body!.type, debut: 'XyZw', jeton: 'XyZw'.padEnd(32, 'q'), adresse: `/affichage/${'XyZw'.padEnd(32, 'q')}` }, meta: { envelope: 1 } }, 201);
    if (method === 'DELETE' && url === '/api/salles/jetons/3') return ok({ data: { ...JETON, actif: 0, revoque_le: 'x' }, meta: { envelope: 1 } });
    if (url === '/api/salles/5/jetons') return ok({ data: [JETON], meta: { envelope: 1 } });
    if (url.startsWith('/api/affichage/')) {
      if (ecranStatut === 404) return ok({ error: true, code: 'NOT_FOUND' }, 404);
      return ok({ data: { salle: { code: 'MC-101', nom_fr: 'Salle du conseil', nom_nl: 'Raadzaal' }, date: '2026-12-11', heure: '10:15', ouverture: { debut: '08:00', fin: '18:00' },
        occupee: 1, jusqua: '12:00', fermee: 0, occupations: [{ debut: '10:00', fin: '12:00', etat: 'confirmee' }, { debut: '14:00', fin: '15:00', etat: 'en_attente' }], fermetures: [] }, meta: { envelope: 1 } });
    }
    return ok({ data: [], meta: { envelope: 1 } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);

describe('participants et agenda (SAL-03, SAL-08)', () => {
  it('l’assistant cherche un collègue par son nom et l’envoie avec la réservation ; le récapitulatif le nomme', async () => {
    enveloppe('fr', <AssistantReservation salle={SALLE} ouvert creneau={{ date: '2099-01-13', debut: '10:00', fin: '12:00', personnes: 8 }} onClose={() => {}} onDone={() => {}} />);
    const volet = await screen.findByRole('dialog');
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    fireEvent.change(await within(volet).findByLabelText('Objet'), { target: { value: 'Comité' } });
    const champ = volet.querySelector('.resa-participants input') as HTMLInputElement;
    expect(within(volet).getByText('Participants')).toBeInTheDocument();
    await act(async () => { fireEvent.change(champ, { target: { value: 'Pa' } }); await new Promise((r) => setTimeout(r, 350)); });
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/demandes/beneficiaires?q=Pa'))).toBe(true));
    fireEvent.click(await screen.findByTitle('Paul Participant'));
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    expect(await within(volet).findByText('Paul Participant')).toBeInTheDocument();
    fireEvent.click(within(volet).getByRole('button', { name: 'Confirmer la réservation' }));
    await waitFor(() => expect(appels.find((a) => a.method === 'POST' && a.url === '/api/reservations')?.body).toMatchObject({ participants: [21], nombre: 8 }));
  });

  it('la fiche nomme les participants et propose le fichier d’agenda ; NL', async () => {
    enveloppe('nl', <ReservationsPage />, '/reservations?reservation=4');
    const fiche = await screen.findByRole('dialog');
    expect(await within(fiche).findByText('Paul Participant, Pia Présente')).toBeInTheDocument();
    expect(within(fiche).getByRole('link', { name: 'Aan mijn agenda toevoegen' })).toHaveAttribute('href', '/api/reservations/4/ical');
  });
});

describe('adresses d’agenda et d’écran (SAL-08, SAL-10, SEC-04)', () => {
  it('nouvelle adresse montrée une fois, à copier ; la liste n’en garde que le début ; révocation confirmée ; sans violation axe-core', async () => {
    const { container } = enveloppe('fr', <JetonsSalle salleId={5} active />);
    expect(await screen.findByText(/AbCd… créée le 10\/12\/2026, dernier usage le 11\/12\/2026/)).toBeInTheDocument();
    const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle adresse d’écran' }));
    const adresse = await screen.findByDisplayValue(`${window.location.origin}/affichage/${'XyZw'.padEnd(32, 'q')}`);
    expect(adresse).toHaveAttribute('readonly');
    expect(screen.getByText('Copiez cette adresse maintenant : elle ne sera plus jamais montrée.')).toBeInTheDocument();
    expect(appels.find((a) => a.method === 'POST')!.body).toEqual({ type: 'ecran' });
    fireEvent.click(screen.getAllByRole('button', { name: 'Fermer' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Révoquer' }));
    expect(await screen.findByText('Révoquer cette adresse ? Elle ne servira plus, tout de suite.')).toBeInTheDocument();
    const boutons = screen.getAllByRole('button', { name: 'Révoquer' });
    fireEvent.click(boutons[boutons.length - 1]);
    await waitFor(() => expect(appels.some((a) => a.method === 'DELETE' && a.url === '/api/salles/jetons/3')).toBe(true));
  });
});

describe('écran d’affichage (SAL-10)', () => {
  const monter = () => render(<I18nProvider defaultLang="fr"><MemoryRouter initialEntries={['/affichage/abc']}><Routes><Route path="/affichage/:jeton" element={<AffichageSallePage />} /></Routes></MemoryRouter></I18nProvider>);
  it('état écrit en FR et NL, heures du jour seulement ; sans violation axe-core', async () => {
    const { container } = monter();
    expect(await screen.findByRole('status')).toHaveTextContent('Occupée · Bezet');
    expect(screen.getByRole('status')).toHaveTextContent('jusqu’à 12:00 · tot 12:00');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Salle du conseil · Raadzaal');
    expect(screen.getByText('14:00–15:00 · Occupée · Bezet (à confirmer · te bevestigen)')).toBeInTheDocument();
    expect(appels.some((a) => a.url === '/api/affichage/abc')).toBe(true);
    const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });
  it('adresse révoquée : le dit, en FR et en NL', async () => {
    ecranStatut = 404;
    monter();
    expect(await screen.findByText('Adresse inconnue ou révoquée · Onbekend of ingetrokken adres')).toBeInTheDocument();
  });
});
