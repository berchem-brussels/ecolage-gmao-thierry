/**
 * 0.29.0 (étape 24, point 3) : clés et badges (SAL-09). Écran « Clés et badges » : remises avec l'état écrit, retour
 * confirmé, inventaire avec numéro seul ; ?remise= ouvre la remise ; fiche de la réservation : clés remises et
 * « Remettre une clé » (clé libre, demandeur par défaut, retour prévu envoyé) ; sans violation axe-core ; FR et NL.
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
  const user = { id: 3, email: 'g@exemple.test', first_name: 'Gil', last_name: 'Gestion', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'simple' };
  return {
    useAuth: () => ({ user, loading: false, isAdmin: false, login: async () => {}, logout: async () => {}, refresh: async () => {}, savePreferences: async () => {},
      setEntite: async () => {}, nouveautesLues: async () => {}, entite, roles: ['gestionnaire_reservations'] }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});
import ClesPage from '../pages/ClesPage';
import ReservationsPage from '../pages/ReservationsPage';

const ROLES = [{ code: 'gestionnaire_reservations', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['salles:gerer'] }];
const REMISE = { id: 8, cle_id: 2, reservation_id: 4, user_id: 7, remise_le: '2099-01-13 09:30', retour_prevu_le: '2099-01-14 10:00', retour_le: null, type: 'badge', numero: 'B-7',
  salle_id: 5, lieu_code: 'MC-101', lieu_nom_fr: 'Salle du conseil', lieu_nom_nl: 'Raadzaal', reservation_numero: 'AA-RS-2026-00004', reservation_date: '2099-01-13',
  reservation_debut: '10:00', reservation_fin: '12:00', personne_prenom: 'Ada', personne_nom: 'Agent', etat: 'en_retard', en_retard: 1 };
const CLE = { id: 2, salle_id: 5, type: 'badge', numero: 'B-7', is_active: 1, motif_desactivation: null, lieu_code: 'MC-101', lieu_nom_fr: 'Salle du conseil', lieu_nom_nl: 'Raadzaal', remise: REMISE };
const LIBRE = { ...CLE, id: 9, type: 'cle', numero: 'C-1', remise: null };
const RESA = { id: 4, entite_id: 1, numero: 'AA-RS-2026-00004', salle_id: 5, demandeur_id: 7, date: '2099-01-13', heure_debut: '10:00', heure_fin: '12:00', objet: 'Réunion', nombre: 8,
  configuration_id: 31, configuration_libelle_fr: 'Réunion', configuration_libelle_nl: 'Vergadering', beneficiaire: 'interne', beneficiaire_nom: null, beneficiaire_contact: null,
  services_remarque: null, etat: 'confirmee', motif: null, decide_le: null, annule_le: null, created_at: 'x', lieu_id: 12, lieu_code: 'MC-101', lieu_nom_fr: 'Salle du conseil',
  lieu_nom_nl: 'Raadzaal', mode_confirmation: 'immediate', demandeur: { id: 7, prenom: 'Ada', nom: 'Agent' }, services: [{ id: 1, code: 'cles', libelle_fr: 'Clés ou badge', libelle_nl: 'Sleutels of badge' }],
  passee: 0, annulation_jusqu_au: '2099-01-12 10:00', peut_annuler: 1, peut_decider: 0, serie_id: null, serie_frequence: null, serie_jusqu_au: null, logistique: null, participants: [],
  cles: [{ id: 8, cle_id: 2, type: 'badge', numero: 'B-7', remise_le: '2099-01-13 09:30', retour_prevu_le: '2099-01-14 10:00', retour_le: null, prenom: 'Ada', nom: 'Agent', etat: 'en_retard' }] };

let appels: { url: string; method: string; body?: Record<string, unknown> }[] = [];
beforeEach(() => {
  appels = [];
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    appels.push({ url, method, body });
    const page = (data: unknown[]) => ({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    const ok = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    if (url.startsWith('/api/roles')) return ok({ data: ROLES, meta: { envelope: 1 } });
    if (url.startsWith('/api/salles/remises/8/retour')) return ok({ data: { ...REMISE, retour_le: '2099-01-14 11:00', etat: 'rendue' }, meta: { envelope: 1 } });
    if (url.startsWith('/api/salles/remises/8')) return ok({ data: REMISE, meta: { envelope: 1 } });
    if (method === 'POST' && url === '/api/salles/remises') return ok({ data: { ...REMISE, id: 10, cle_id: 9, numero: 'C-1', etat: 'en_cours' }, meta: { envelope: 1 } }, 201);
    if (url.startsWith('/api/salles/remises')) return ok(page([REMISE]));
    if (url.startsWith('/api/salles/cles')) return ok(page([CLE, LIBRE]));
    if (url.startsWith('/api/reservations/4')) return ok({ data: RESA, meta: { envelope: 1 } });
    if (url.startsWith('/api/reservations')) return ok(page([RESA]));
    return ok({ data: [], meta: { envelope: 1 } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);
const grandEcran = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: /min-width/.test(q), media: q, onchange: null, addListener: () => {}, removeListener: () => {},
  addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));

describe('écran « Clés et badges » (SAL-09)', () => {
  it('remises : état écrit, retour confirmé ; export des remises ; sans violation axe-core', async () => {
    grandEcran();
    const { container } = enveloppe('fr', <ClesPage />, '/cles');
    expect(await screen.findByRole('button', { name: 'Badge B-7' })).toBeInTheDocument();
    expect(screen.getByText('En retard', { selector: '.ant-tag' })).toBeInTheDocument();
    expect(screen.getByText('14/01/2099 10:00')).toBeInTheDocument();
    expect(appels.some((a) => a.url === '/api/salles/remises?etat=en_cours&limit=200')).toBe(true);
    const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Rendu' }));
    expect(await screen.findByText('Noter maintenant le retour de « Badge B-7 » par Ada Agent ?')).toBeInTheDocument();
    const boutons = screen.getAllByRole('button', { name: 'Rendu' });
    fireEvent.click(boutons[boutons.length - 1]);
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/salles/remises/8/retour')).toBe(true));
  });

  it('inventaire : numéro seul, état disponible ou remis à qui ; ajout ; NL', async () => {
    grandEcran();
    enveloppe('nl', <ClesPage />, '/cles');
    fireEvent.click(await screen.findByText('Sleutels en badges', { selector: '.ant-segmented-item-label' }));
    expect(await screen.findByText('Beschikbaar')).toBeInTheDocument();
    expect(screen.getByText('Te laat · Ada Agent')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Een sleutel of badge toevoegen' }));
    expect(await screen.findByText('Alleen het nummer wordt bijgehouden: geen andere gegevens over de sleutel of badge.')).toBeInTheDocument();
  });

  it('?remise= ouvre la remise (lien de l’avis de retard)', async () => {
    enveloppe('fr', <ClesPage />, '/cles?remise=8');
    const fiche = await screen.findByRole('dialog');
    expect(within(fiche).getByText('Ada Agent')).toBeInTheDocument();
    expect(appels.some((a) => a.url === '/api/salles/remises/8')).toBe(true);
  });
});

describe('fiche de la réservation : clés remises et remise (SAL-09)', () => {
  it('montre la clé remise ; « Remettre une clé » propose la clé libre, le demandeur par défaut, et envoie le retour prévu', async () => {
    enveloppe('fr', <ReservationsPage />, '/reservations?reservation=4');
    const fiche = await screen.findByRole('dialog');
    expect(await within(fiche).findByText(/Badge B-7 · Ada Agent · À rendre le 14\/01\/2099 10:00/)).toBeInTheDocument();
    fireEvent.click(within(fiche).getByRole('button', { name: 'Remettre une clé' }));
    const fenetre = await waitFor(() => {
      const m = [...document.querySelectorAll('.ant-modal')].find((x) => x.querySelector('.ant-modal-title')?.textContent === 'Remettre une clé');
      if (!m) throw new Error('fenêtre absente');
      return m as HTMLElement;
    });
    expect(await within(fenetre).findByRole('radio', { name: 'Clé C-1' })).toBeInTheDocument();
    expect(within(fenetre).queryByRole('radio', { name: 'Badge B-7' })).toBeNull();
    expect(within(fenetre).getByRole('radio', { name: 'Le demandeur (Ada Agent)' })).toBeChecked();
    fireEvent.click(within(fenetre).getByRole('radio', { name: 'Clé C-1' }));
    fireEvent.click(within(fenetre).getAllByRole('button', { name: 'Remettre une clé' }).pop()!);
    await waitFor(() => expect(appels.find((a) => a.method === 'POST' && a.url === '/api/salles/remises')?.body).toEqual({ cle_id: 9, reservation_id: 4, retour_prevu_le: '2099-01-14 10:00' }));
  });
});
