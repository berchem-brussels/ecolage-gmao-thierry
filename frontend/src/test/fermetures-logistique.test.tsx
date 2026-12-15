/**
 * 0.29.0 (étape 24, point 1) : fermetures des salles (SAL-11 : aperçu des réservations touchées avant de confirmer, corps
 * envoyé, levée) ; semaine d'une salle avec fermetures et jours non ouvrés écrits en texte ; fiche d'une réservation
 * avec sa demande de logistique (SAL-07) ; NL ; axe-core.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';
import { plusJours } from '../salles';

vi.mock('../contexts/AuthContext', () => {
  const entite = { id: 1, code: 'AA', nom_fr: 'Administration fictive', nom_nl: 'Fictief bestuur' };
  const user = { id: 7, email: 'a@exemple.test', first_name: 'Ada', last_name: 'Agent', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'simple' };
  return {
    useAuth: () => ({ user, loading: false, isAdmin: false, login: async () => {}, logout: async () => {}, refresh: async () => {}, savePreferences: async () => {},
      setEntite: async () => {}, nouveautesLues: async () => {}, entite, roles: ['gestionnaire_reservations'] }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});
import FermeturesSalles from '../components/salles/FermeturesSalles';
import SemaineSalle from '../components/salles/SemaineSalle';
import ReservationsPage from '../pages/ReservationsPage';

const ROLES = [{ code: 'gestionnaire_reservations', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['salles:gerer'] }];
const MOTIFS = [{ id: 61, code: 'travaux', libelle_fr: 'Travaux', libelle_nl: 'Werken', is_active: 1 }];
const SALLE = { id: 5, entite_id: 1, lieu_id: 12, lieu: { id: 12, code: 'MC-101', nom_fr: 'Salle du conseil', nom_nl: 'Raadzaal' }, chemin: [], capacites: [], horaires: [] };
const FERMETURE = { id: 9, entite_id: 1, salle_id: null, du: '2027-01-11', au: '2027-01-12', heure_debut: null, heure_fin: null, motif_id: 61, motif_code: 'travaux',
  motif_libelle_fr: 'Travaux', motif_libelle_nl: 'Werken', is_active: 1, levee_le: null, created_at: 'x', lieu_code: null, lieu_nom_fr: null, lieu_nom_nl: null };
const TOUCHEE = { id: 3, numero: 'AA-RS-2026-00003', salle_id: 5, date: '2027-01-11', heure_debut: '10:00', heure_fin: '12:00', etat: 'confirmee', lieu_code: 'MC-101',
  lieu_nom_fr: 'Salle du conseil', lieu_nom_nl: 'Raadzaal', demandeur: { id: 8, prenom: 'Bob', nom: 'Bel' } };
const du = '2027-01-11';
const SEMAINE = { salle_id: 5, du, au: plusJours(du, 6), aujourd_hui: '2027-01-10', jours: [0, 1, 2, 3, 4, 5, 6].map((i) => ({
  date: plusJours(du, i), jour: i + 1, ouverture: i < 5 ? { debut: '08:00', fin: '18:00' } : null, occupations: [],
  fermetures: i === 0 ? [{ id: 9, debut: null, fin: null, motif_libelle_fr: 'Travaux', motif_libelle_nl: 'Werken', toutes: 1 }] : i === 1 ? [{ id: 10, debut: '13:00', fin: '17:00', motif_libelle_fr: 'Élections', motif_libelle_nl: 'Verkiezingen', toutes: 0 }] : [],
  non_ouvre: i === 2 ? { nature: 'ferie', libelle_fr: 'Jour de test férié', libelle_nl: 'Testfeestdag' } : null })) };
const RESA = { id: 4, entite_id: 1, numero: 'AA-RS-2026-00004', salle_id: 5, demandeur_id: 7, date: '2027-01-13', heure_debut: '10:00', heure_fin: '12:00', objet: 'Réunion', nombre: 8,
  configuration_id: 31, configuration_libelle_fr: 'Réunion', configuration_libelle_nl: 'Vergadering', beneficiaire: 'interne', beneficiaire_nom: null, beneficiaire_contact: null,
  services_remarque: null, etat: 'confirmee', motif: null, decide_le: null, annule_le: null, created_at: 'x', lieu_id: 12, lieu_code: 'MC-101', lieu_nom_fr: 'Salle du conseil',
  lieu_nom_nl: 'Raadzaal', mode_confirmation: 'immediate', demandeur: { id: 7, prenom: 'Ada', nom: 'Agent' }, services: [{ id: 51, code: 'installation', libelle_fr: 'Installation de la salle', libelle_nl: 'Inrichting van de zaal' }],
  passee: 0, annulation_jusqu_au: '2027-01-12 10:00', peut_annuler: 1, peut_decider: 0, serie_id: null, serie_frequence: null, serie_jusqu_au: null,
  logistique: { id: 77, numero: 'AA-DI-2027-00077', etat: 'a_qualifier' } };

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
    if (url.startsWith('/api/listes-valeurs')) return ok(page(MOTIFS));
    if (url === '/api/salles/fermetures/apercu') return ok({ data: { fermeture: body, reservations: [TOUCHEE] }, meta: { envelope: 1 } });
    if (method === 'POST' && url === '/api/salles/fermetures') return ok({ data: { ...FERMETURE, id: 11 }, meta: { envelope: 1 } }, 201);
    if (method === 'DELETE' && url === '/api/salles/fermetures/9') return ok({ data: { ...FERMETURE, is_active: 0 }, meta: { envelope: 1 } });
    if (url.startsWith('/api/salles/fermetures')) return ok(page([FERMETURE]));
    if (url.startsWith('/api/salles/5/semaine')) return ok({ data: SEMAINE, meta: { envelope: 1 } });
    if (url.startsWith('/api/salles')) return ok(page([SALLE]));
    if (url.startsWith('/api/reservations/4')) return ok({ data: RESA, meta: { envelope: 1 } });
    if (url.startsWith('/api/reservations')) return ok(page([RESA]));
    return ok({ data: [], meta: { envelope: 1 } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);

/** Fenêtre ouverte par son titre (Ant Design nomme le volet et la fenêtre par le même identifiant de test). */
async function fenetre(titre: string): Promise<HTMLElement> {
  let el: HTMLElement | undefined;
  await waitFor(() => {
    el = [...document.querySelectorAll<HTMLElement>('.ant-modal')].find((m) => m.querySelector('.ant-modal-title')?.textContent === titre);
    expect(el, titre).toBeTruthy();
  });
  return el!;
}

/** Tape une date dans un champ de date (règle commune des dates : Entrée puis sortie du champ). */
async function taper(champ: HTMLInputElement, valeur: string) {
  await act(async () => { fireEvent.mouseDown(champ); fireEvent.click(champ); champ.focus(); fireEvent.change(champ, { target: { value: valeur } }); });
  await act(async () => { fireEvent.keyDown(champ, { key: 'Enter' }); champ.blur(); fireEvent.blur(champ); });
}

describe('fermetures des salles (SAL-11)', () => {
  // 0.33.0 : jour figé au 15/12/2026 (les dates des maquettes sont fixes ; simulé au 12/01/2027, le test échouait). Seule la
  // date est simulée, les minuteries restent réelles.
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-15T08:00:00+01:00')); });
  afterEach(() => { vi.useRealTimers(); });
  it('liste, ajout : aperçu des réservations touchées avant de confirmer, bouton qui dit leur nombre, corps envoyé ; sans violation axe-core', async () => {
    const onChange = vi.fn();
    enveloppe('fr', <FermeturesSalles ouvert onClose={() => {}} onChange={onChange} />);
    const volet = await screen.findByRole('dialog', { name: 'Fermetures des salles' });
    expect(await within(volet).findByText('Toutes les salles')).toBeInTheDocument();
    expect(within(volet).getByText(/11\/01\/2027 → 12\/01\/2027 · Toute la journée · Travaux/)).toBeInTheDocument();
    fireEvent.click(within(volet).getByRole('button', { name: /Ajouter une fermeture/ }));
    const modale = await fenetre('Ajouter une fermeture');
    // 0.30.0 (point 0, R3) : « Une salle » par défaut, même sans salle de départ ; « Toutes les salles » se choisit.
    expect(within(modale).getByLabelText('Une salle')).toBeChecked();
    expect(within(modale).getByLabelText('Toutes les salles')).not.toBeChecked();
    fireEvent.click(within(modale).getByLabelText('Toutes les salles'));
    const vide = await axe.run(modale, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(vide.violations.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.html.slice(0, 400)} ${n.failureSummary}`).join(' | ')}`)).toEqual([]);
    await taper(within(modale).getByLabelText('Du') as HTMLInputElement, '11/01/2027');
    await taper(within(modale).getByLabelText('Au') as HTMLInputElement, '11/01/2027');
    fireEvent.click(within(modale).getByLabelText('Travaux'));
    fireEvent.click(within(modale).getByRole('button', { name: 'Voir les réservations touchées' }));
    expect(await within(modale).findByText('1 réservation(s) seront annulées et leurs demandeurs prévenus :')).toBeInTheDocument();
    expect(within(modale).getByText('AA-RS-2026-00003')).toBeInTheDocument();
    expect(within(modale).getByText('Bob Bel')).toBeInTheDocument();
    const r = await axe.run(modale, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 160)).join(' | ')}`)).toEqual([]);
    fireEvent.click(within(modale).getByRole('button', { name: 'Fermer et annuler 1 réservation(s)' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/salles/fermetures')).toBe(true));
    expect(appels.find((a) => a.method === 'POST' && a.url === '/api/salles/fermetures')!.body).toEqual({ salle_id: null, du: '2027-01-11', au: '2027-01-11', heure_debut: null, heure_fin: null, motif_id: 61 });
    expect(onChange).toHaveBeenCalled();
  });

  it('lever une fermeture : confirmation, puis DELETE ; NL', async () => {
    enveloppe('nl', <FermeturesSalles ouvert onClose={() => {}} onChange={() => {}} />);
    const volet = await screen.findByRole('dialog', { name: 'Sluitingen van de zalen' });
    fireEvent.click(await within(volet).findByRole('button', { name: 'De sluiting opheffen' }));
    const modale = await fenetre('De sluiting opheffen');
    expect(within(modale).getByText(/blijven geannuleerd/)).toBeInTheDocument();
    const boutons = within(modale).getAllByRole('button', { name: 'De sluiting opheffen' });
    fireEvent.click(boutons[boutons.length - 1]);
    await waitFor(() => expect(appels.some((a) => a.method === 'DELETE' && a.url === '/api/salles/fermetures/9')).toBe(true));
  });
});

describe('semaine d’une salle (SAL-11)', () => {
  it('fermetures du jour et jour férié dits en texte (lecteur d’écran, impression)', async () => {
    enveloppe('fr', <SemaineSalle salleId={5} depart={du} />);
    // jsdom n'a pas de largeur d'écran : la vue est celle du téléphone, une ligne par jour avec son texte.
    await screen.findByText(/Fermeture toute la journée \(Travaux\)/);
    const lignes = [...document.querySelectorAll<HTMLElement>('.salle-semaine-liste li')];
    expect(lignes[0].textContent).toContain('Fermeture toute la journée (Travaux)');
    expect(lignes[0]).toHaveClass('jour-ferme');
    expect(lignes[1].textContent).toContain('Fermeture 13:00–17:00 (Élections)');
    expect(lignes[1]).toHaveClass('jour-ouvert');
    expect(lignes[2].textContent).toContain('Jour férié : Jour de test férié');
  });
});

describe('fiche d’une réservation (SAL-07)', () => {
  it('la demande de logistique est citée et ouvre « Mes demandes » pour le demandeur', async () => {
    enveloppe('fr', <ReservationsPage />, '/reservations?reservation=4');
    const fiche = await screen.findByRole('dialog');
    expect(await within(fiche).findByText('Demande de logistique')).toBeInTheDocument();
    expect(within(fiche).getByRole('link', { name: 'AA-DI-2027-00077' })).toHaveAttribute('href', '/demandes?demande=77');
    expect(within(fiche).getByText(/au plus tôt 14 jours avant la réservation/)).toBeInTheDocument();
  });
});
