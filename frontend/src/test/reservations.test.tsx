/**
 * Réservations (0.27.0, étape 23, point 2 ; SAL-03, SAL-05, SAL-12, SAL-13) : assistant en trois étapes (créneau repris,
 * champs exigés, bénéficiaire tiers, services, récapitulatif, corps envoyé, numéro rendu, refus du serveur affiché) ;
 * écran « Réservations » (les siennes, annulation ; « À valider » et confirmation pour qui gère) ; NL ; axe-core.
 * Séries (point 3 ; SAL-04) : dates en conflit affichées avant confirmation, envoi de la série, dates écartées ; confirmer la série.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';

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
import AssistantReservation from '../components/salles/AssistantReservation';
import ReservationsPage from '../pages/ReservationsPage';

const ROLES = [
  { code: 'agent', portee: 'entite', defaut: true, label_fr: 'Demandeur', label_nl: 'Aanvrager', description_fr: 'd', description_nl: 'd', permissions: [] },
  { code: 'gestionnaire_reservations', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['salles:gerer'] },
];
const SALLE = {
  id: 5, entite_id: 1, lieu_id: 12, mode_confirmation: 'validation', pmr: 0, regles_fr: null, regles_nl: null, tampon_avant_min: 0, tampon_apres_min: 0,
  duree_min_min: 30, duree_max_min: 480, prevenance_min_h: 24, prevenance_max_j: 180, annulation_delai_h: 24, is_active: 1, motif_desactivation: null, is_demo: 0,
  lieu: { id: 12, code: 'MC-101', nom_fr: 'Salle du conseil', nom_nl: 'Raadzaal' }, chemin: [], photo: null,
  capacites: [{ configuration_id: 31, capacite: 20, code: 'reunion', libelle_fr: 'Réunion', libelle_nl: 'Vergadering', is_active: 1 }], capacite_max: 20, equipements: [], horaires: [],
} as never;
const SERVICES = [{ id: 51, code: 'installation', libelle_fr: 'Installation de la salle', libelle_nl: 'Inrichting van de zaal', is_active: 1 }, { id: 52, code: 'cles', libelle_fr: 'Clés ou badge', libelle_nl: 'Sleutels of badge', is_active: 1 }];
const resa = (id: number, extra: Record<string, unknown> = {}) => ({
  id, entite_id: 1, numero: `AA-RS-2026-0000${id}`, salle_id: 5, demandeur_id: 7, date: '2026-12-16', heure_debut: '10:00', heure_fin: '12:00', objet: 'Réunion de service', nombre: 8,
  configuration_id: 31, configuration_libelle_fr: 'Réunion', configuration_libelle_nl: 'Vergadering', beneficiaire: 'interne', beneficiaire_nom: null, beneficiaire_contact: null,
  services_remarque: null, etat: 'confirmee', motif: null, decide_le: null, annule_le: null, created_at: '2026-12-08 10:00:00', lieu_id: 12, lieu_code: 'MC-101',
  lieu_nom_fr: 'Salle du conseil', lieu_nom_nl: 'Raadzaal', mode_confirmation: 'validation', demandeur: { id: 7, prenom: 'Ada', nom: 'Agent' }, services: [], passee: 0,
  annulation_jusqu_au: '2026-12-15 10:00', peut_annuler: 1, peut_decider: 0, ...extra,
});

let appels: { url: string; method: string; body?: Record<string, unknown> }[] = [];
let refusCreation: { code: string; message: string } | null = null;
beforeEach(() => {
  appels = [];
  refusCreation = null;
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    appels.push({ url, method, body });
    const page = (data: unknown[]) => ({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    const ok = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    if (url.startsWith('/api/roles')) return ok({ data: ROLES, meta: { envelope: 1 } });
    if (url.startsWith('/api/listes-valeurs')) return ok(page(SERVICES));
    if (method === 'POST' && url === '/api/reservations/serie/apercu') {
      return ok({ data: { salle_id: 5, frequence: 'hebdomadaire', jusqu_au: '2027-01-06', dates: [{ date: '2026-12-16', motifs: [] }, { date: '2026-12-23', motifs: ['occupee'] },
        { date: '2026-12-30', motifs: [] }, { date: '2027-01-06', motifs: [] }] }, meta: { envelope: 1 } });
    }
    if (method === 'POST' && url === '/api/reservations/serie') {
      const s = { serie_id: 4, serie_frequence: 'hebdomadaire', serie_jusqu_au: '2027-01-06', etat: 'en_attente' };
      return ok({ data: { serie: { id: 4 }, creees: [resa(11, s), resa(12, { ...s, date: '2026-12-30' }), resa(13, { ...s, date: '2027-01-06' })], ecartees: [{ date: '2026-12-23', motifs: ['occupee'] }] },
        meta: { envelope: 1 } }, 201);
    }
    if (method === 'POST' && url === '/api/reservations') {
      if (refusCreation) return ok({ error: true, ...refusCreation }, 409);
      return ok({ data: resa(9, { etat: 'en_attente', numero: 'AA-RS-2026-00009' }), meta: { envelope: 1 } }, 201);
    }
    if (method === 'POST' && /\/api\/reservations\/\d+\/(confirmer|annuler|refuser)$/.test(url)) {
      const etat = url.endsWith('confirmer') ? 'confirmee' : url.endsWith('annuler') ? 'annulee' : 'refusee';
      return ok({ data: resa(Number(url.split('/')[3]), { etat, peut_annuler: 0, peut_decider: 0, ...(body?.serie ? { traitees: 3 } : {}) }), meta: { envelope: 1 } });
    }
    if (url.startsWith('/api/reservations?')) {
      const u = new URL(url, 'http://x');
      if (u.searchParams.get('perimetre') === 'a_valider') return ok(page([resa(3, { etat: 'en_attente', peut_decider: 1, demandeur_id: 8, demandeur: { id: 8, prenom: 'Bob', nom: 'B' },
        serie_id: 4, serie_frequence: 'hebdomadaire', serie_jusqu_au: '2027-01-06' })]));
      return ok(page([resa(1), resa(2, { etat: 'annulee', peut_annuler: 0, motif: 'Plus besoin' })]));
    }
    return ok({ data: [], meta: { envelope: 1 } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); mesRoles = ['agent']; });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode) => render(<I18nProvider defaultLang={lang}><MemoryRouter>{el}</MemoryRouter></I18nProvider>);

describe('assistant de réservation (SAL-03, SAL-13)', () => {
  it('trois étapes : créneau repris, objet exigé, tiers, services, récapitulatif, envoi, numéro rendu ; sans violation axe-core', async () => {
    const onDone = vi.fn();
    enveloppe('fr', <AssistantReservation salle={SALLE} ouvert creneau={{ date: '2026-12-16', debut: '10:00', fin: '12:00' }} onClose={() => {}} onDone={onDone} />);
    const volet = await screen.findByRole('dialog');
    expect(within(volet).getByText(/de 30 min à 8 h, au moins 24 h et au plus 180 jours/)).toBeInTheDocument();
    expect((within(volet).getByLabelText('Date') as HTMLInputElement).value).toBe('16/12/2026');
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    await within(volet).findByLabelText('Objet');
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    expect((await within(volet).findAllByText('Ce champ est obligatoire')).length).toBeGreaterThan(0);
    fireEvent.change(within(volet).getByLabelText('Objet'), { target: { value: 'Assemblée du club' } });
    fireEvent.change(within(volet).getByLabelText('Personnes'), { target: { value: '15' } });
    fireEvent.click(within(volet).getByLabelText('Une association ou un autre organisme'));
    fireEvent.change(await within(volet).findByLabelText('Nom de l’association ou de l’organisme'), { target: { value: 'Club de photo' } });
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    fireEvent.click(await within(volet).findByLabelText('Clés ou badge'));
    expect(await within(volet).findByText('Récapitulatif')).toBeInTheDocument();
    expect(within(volet).getByText('À valider par le gestionnaire des réservations')).toBeInTheDocument();
    const r = await axe.run(volet, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(within(volet).getByRole('button', { name: 'Confirmer la réservation' }));
    expect(await within(volet).findByText('Réservation AA-RS-2026-00009 enregistrée, à valider')).toBeInTheDocument();
    const post = appels.find((a) => a.method === 'POST' && a.url === '/api/reservations')!;
    expect(post.body).toMatchObject({ salle_id: 5, date: '2026-12-16', heure_debut: '10:00', heure_fin: '12:00', objet: 'Assemblée du club', nombre: 15, configuration_id: 31,
      beneficiaire: 'tiers', beneficiaire_nom: 'Club de photo', services: [52] });
    expect(onDone).toHaveBeenCalled();
  });

  it('refus du serveur (conflit) : message en tête, retour à l’étape du créneau, saisie gardée ; NL', async () => {
    refusCreation = { code: 'RESERVATION_CONFLIT', message: 'De zaal is al gereserveerd voor dit tijdslot.' };
    enveloppe('nl', <AssistantReservation salle={SALLE} ouvert creneau={{ date: '2026-12-16', debut: '10:00', fin: '12:00' }} onClose={() => {}} onDone={() => {}} />);
    const volet = await screen.findByRole('dialog');
    fireEvent.click(within(volet).getByRole('button', { name: 'Volgende' }));
    fireEvent.change(await within(volet).findByLabelText('Onderwerp'), { target: { value: 'Vergadering' } });
    fireEvent.change(within(volet).getByLabelText('Personen'), { target: { value: '5' } });
    fireEvent.click(within(volet).getByRole('button', { name: 'Volgende' }));
    fireEvent.click(await within(volet).findByRole('button', { name: 'De reservatie bevestigen' }));
    expect(await within(volet).findByRole('alert')).toHaveTextContent('De zaal is al gereserveerd voor dit tijdslot.');
    // L'icône de chargement de l'envoi s'efface par une animation (jsdom ne la termine pas) : nom cherché par son texte.
    expect(within(volet).getByRole('button', { name: /Volgende/ })).toBeInTheDocument();
    expect((within(volet).getByLabelText('Onderwerp') as HTMLInputElement).value).toBe('Vergadering');
  });
});

describe('0.29.0 : remarques de la recette de la 0.28.0 (DV-226)', () => {
  const grandEcran = () => {
    const avant = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: /min-width/.test(q), media: q, onchange: null, addListener: () => {}, removeListener: () => {},
      addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false })) as unknown as typeof window.matchMedia;
    return () => { window.matchMedia = avant; };
  };

  it('R2 : nombre de personnes et configuration de la recherche repris dans l’assistant', async () => {
    enveloppe('fr', <AssistantReservation salle={SALLE} ouvert creneau={{ date: '2026-12-16', debut: '10:00', fin: '12:00', personnes: 12, configuration_id: 31 }} onClose={() => {}} onDone={() => {}} />);
    const volet = await screen.findByRole('dialog');
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    expect(((await within(volet).findByLabelText('Personnes')) as HTMLInputElement).value).toBe('12');
    expect(within(volet).getByText('Réunion (20 places)')).toBeInTheDocument();
  });

  it('R3 : qui gère lit « Annulable par le demandeur » sur la réservation d’un autre ; R4 : « Annuler ces dates » pour la suite d’une série', async () => {
    mesRoles = ['gestionnaire_reservations'];
    enveloppe('fr', <ReservationsPage />);
    fireEvent.click(await screen.findByText('À valider (1)'));
    fireEvent.click(await screen.findByRole('button', { name: '16/12/2026 · 10:00–12:00' }));
    const fiche = await screen.findByRole('dialog');
    expect(within(fiche).getByText('Annulable par le demandeur jusqu’au')).toBeInTheDocument();
    expect(within(fiche).queryByText('Annulable par vous jusqu’au')).toBeNull();
    fireEvent.click(within(fiche).getByRole('button', { name: 'Annuler la suite de la série' }));
    const modale = await screen.findByRole('dialog', { name: 'Annuler la suite de la série' });
    expect(within(modale).getByRole('button', { name: 'Annuler ces dates' })).toBeInTheDocument();
    expect(within(modale).queryByRole('button', { name: 'Annuler la réservation' })).toBeNull();
  });

  it('R1 : sur grand écran, la colonne « Actions » reste fixée à droite du tableau', async () => {
    const remettre = grandEcran();
    try {
      mesRoles = ['gestionnaire_reservations'];
      enveloppe('fr', <ReservationsPage />);
      const entete = await screen.findByRole('columnheader', { name: 'Actions' });
      expect(entete.className).toMatch(/ant-table-cell-fix-right/);
    } finally { remettre(); }
  });
});

describe('séries (SAL-04)', () => {
  // 0.33.0 : jour figé au 15/12/2026 (les dates des maquettes sont fixes ; simulé au 12/01/2027, le test échouait). Seule la
  // date est simulée, les minuteries restent réelles.
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-12-15T08:00:00+01:00')); });
  afterEach(() => { vi.useRealTimers(); });
  it('chaque semaine jusqu’au : dates en conflit montrées avant confirmation, 3 dates réservées, date écartée annoncée ; sans violation axe-core', async () => {
    enveloppe('fr', <AssistantReservation salle={SALLE} ouvert creneau={{ date: '2026-12-16', debut: '10:00', fin: '12:00' }} onClose={() => {}} onDone={() => {}} />);
    const volet = await screen.findByRole('dialog');
    fireEvent.click(within(volet).getByLabelText('Chaque semaine'));
    const champ = (await within(volet).findByLabelText('Jusqu’au')) as HTMLInputElement;
    await act(async () => { fireEvent.mouseDown(champ); fireEvent.click(champ); champ.focus(); fireEvent.change(champ, { target: { value: '06/01/2027' } }); });
    await act(async () => { fireEvent.keyDown(champ, { key: 'Enter' }); champ.blur(); fireEvent.blur(champ); });
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    fireEvent.change(await within(volet).findByLabelText('Objet'), { target: { value: 'Cours de néerlandais' } });
    fireEvent.change(within(volet).getByLabelText('Personnes'), { target: { value: '10' } });
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    expect(await within(volet).findByText('3 dates sur 4 seront réservées :')).toBeInTheDocument();
    expect(within(volet).getByText('Déjà réservée')).toBeInTheDocument();
    expect(within(volet).getByText('Chaque semaine, jusqu’au 06/01/2027')).toBeInTheDocument();
    const apercu = appels.find((a) => a.url === '/api/reservations/serie/apercu')!;
    expect(apercu.body).toMatchObject({ date: '2026-12-16', repetition: { frequence: 'hebdomadaire', jusqu_au: '2027-01-06' } });
    const r = await axe.run(volet, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(within(volet).getByRole('button', { name: 'Réserver ces 3 dates' }));
    expect(await within(volet).findByText('3 réservations enregistrées, à valider')).toBeInTheDocument();
    expect(within(volet).getByText(/Dates écartées : 23\/12\/2026\./)).toBeInTheDocument();
    expect(appels.some((a) => a.method === 'POST' && a.url === '/api/reservations')).toBe(false);
  });

  it('qui gère : la fiche dit la série ; « Confirmer la série » envoie serie=1 ; NL', async () => {
    mesRoles = ['gestionnaire_reservations'];
    enveloppe('nl', <ReservationsPage />);
    fireEvent.click(await screen.findByText('Goed te keuren (1)'));
    expect(await screen.findByText('Reeks')).toBeInTheDocument();
    fireEvent.click(await screen.findByRole('button', { name: '16/12/2026 · 10:00–12:00' }));
    const fiche = await screen.findByRole('dialog');
    expect(within(fiche).getByText(/^Elke week, tot /)).toBeInTheDocument();
    fireEvent.click(within(fiche).getByRole('button', { name: 'De reeks bevestigen' }));
    await waitFor(() => expect(appels.find((a) => a.url === '/api/reservations/3/confirmer')?.body).toEqual({ serie: 1 }));
    expect(await screen.findByText('3 reservaties verwerkt.')).toBeInTheDocument();
  });
});

describe('écran Réservations (SAL-05, SAL-12)', () => {
  it('le demandeur voit les siennes, sans « À valider » ; la fiche annule avec un motif facultatif', async () => {
    // 0.33.0 : l'heure est figée avant la limite d'annulation (15/12/2026 à 10:00) ; le test échouait le 15/12/2026 après
    // 10:00, motif devenu obligatoire. Seule la date est simulée, les minuteries restent réelles.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-14T08:00:00+01:00'));
    try {
      enveloppe('fr', <ReservationsPage />);
      await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/reservations?') && a.url.includes('perimetre=miennes') && a.url.includes('a_venir=1'))).toBe(true));
      expect(screen.queryByText('À valider')).toBeNull();
      const lignes = await screen.findAllByRole('button', { name: '16/12/2026 · 10:00–12:00' });
      expect(screen.getByText('Annulée')).toBeInTheDocument();
      fireEvent.click(lignes[0]);
      const fiche = await screen.findByRole('dialog');
      expect(within(fiche).getByText('Annulable par vous jusqu’au')).toBeInTheDocument();
      expect(within(fiche).getByText('15/12/2026 à 10:00')).toBeInTheDocument();
      fireEvent.click(within(fiche).getByRole('button', { name: 'Annuler la réservation' }));
      const modale = await screen.findByRole('dialog', { name: 'Annuler la réservation' });
      expect(within(modale).getByText(/Un motif est facultatif/)).toBeInTheDocument();
      const boutons = within(modale).getAllByRole('button', { name: 'Annuler la réservation' });
      fireEvent.click(boutons[boutons.length - 1]);
      await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/reservations/1/annuler')).toBe(true));
    } finally { vi.useRealTimers(); }
  });

  it('qui gère les salles : « À valider (1) », confirmer depuis la fiche', async () => {
    mesRoles = ['gestionnaire_reservations'];
    enveloppe('fr', <ReservationsPage />);
    const vue = await screen.findByText('À valider (1)');
    fireEvent.click(vue);
    const ligne = await screen.findByRole('button', { name: '16/12/2026 · 10:00–12:00' });
    fireEvent.click(ligne);
    const fiche = await screen.findByRole('dialog');
    expect(within(fiche).getByText('Bob B')).toBeInTheDocument();
    fireEvent.click(within(fiche).getByRole('button', { name: 'Confirmer' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/reservations/3/confirmer')).toBe(true));
  });
});
