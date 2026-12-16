/**
 * 0.32.0 (étape 26 bis ; SAL-01, SAL-03, SAL-07) : mise en place des salles côté interface. Assistant : consigne et plan
 * de la configuration choisie, éléments à installer (seulement ceux de la salle encore actifs) qui cochent le service
 * « Installation de la salle », récapitulatif, corps envoyé ; fiche de la réservation (FR et NL) ; fiche de gestion de la
 * salle : consignes dans les deux langues ou aucune, éléments proposés, corps envoyé ; plans sur la fiche de la salle,
 * retrait ; sans violation axe-core.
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
import AssistantReservation from '../components/salles/AssistantReservation';
import SalleForm from '../components/salles/SalleForm';
import ReservationsPage from '../pages/ReservationsPage';
import SallesPage from '../pages/SallesPage';
import { answer } from '../components/Chatbot';

const ROLES = [{ code: 'gestionnaire_reservations', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['salles:gerer'] }];
const REUNION = { configuration_id: 31, capacite: 20, code: 'reunion', libelle_fr: 'Réunion', libelle_nl: 'Vergadering', is_active: 1,
  consigne_fr: 'Tables en U, 20 chaises.', consigne_nl: 'Tafels in U-vorm, 20 stoelen.', has_plan: 1, plan_at: '2099-01-01 10:00:00' };
const THEATRE = { configuration_id: 32, capacite: 40, code: 'theatre', libelle_fr: 'Théâtre', libelle_nl: 'Theater', is_active: 1, consigne_fr: null, consigne_nl: null, has_plan: 0, plan_at: null };
const ECRAN = { id: 71, code: 'ecran', libelle_fr: 'Écran de présentation', libelle_nl: 'Presentatiescherm', is_active: 1 };
const PROJECTEUR = { id: 72, code: 'projecteur', libelle_fr: 'Projecteur', libelle_nl: 'Projector', is_active: 0 };
const SALLE = { id: 5, entite_id: 1, lieu_id: 12, mode_confirmation: 'immediate', pmr: 0, regles_fr: null, regles_nl: null, tampon_avant_min: 0, tampon_apres_min: 0,
  duree_min_min: 30, duree_max_min: 480, prevenance_min_h: 2, prevenance_max_j: 180, annulation_delai_h: 24, is_active: 1, motif_desactivation: null, is_demo: 0,
  lieu: { id: 12, code: 'MC-1', nom_fr: 'Salle du conseil', nom_nl: 'Raadzaal' }, chemin: [{ id: 12, code: 'MC-1', nom_fr: 'Salle du conseil', nom_nl: 'Raadzaal' }], photo: null,
  capacites: [REUNION, THEATRE], capacite_max: 40, equipements: [], installations: [ECRAN, PROJECTEUR], horaires: [{ jour: 1, debut: '08:00', fin: '18:00' }] };
const RESA = { id: 4, entite_id: 1, numero: 'AA-RS-2026-00004', salle_id: 5, demandeur_id: 3, date: '2099-01-17', heure_debut: '14:00', heure_fin: '16:00', objet: 'Commission', nombre: 15,
  configuration_id: 31, configuration_libelle_fr: 'Réunion', configuration_libelle_nl: 'Vergadering', beneficiaire: 'interne', beneficiaire_nom: null, beneficiaire_contact: null,
  services_remarque: null, etat: 'confirmee', motif: null, decide_le: null, annule_le: null, created_at: 'x', lieu_id: 12, lieu_code: 'MC-1', lieu_nom_fr: 'Salle du conseil',
  lieu_nom_nl: 'Raadzaal', mode_confirmation: 'immediate', demandeur: { id: 3, prenom: 'Gil', nom: 'Gestion' },
  services: [{ id: 61, code: 'installation', libelle_fr: 'Installation de la salle', libelle_nl: 'Inrichting van de zaal' }], passee: 0, annulation_jusqu_au: '2099-01-16 14:00',
  peut_annuler: 1, peut_decider: 0, serie_id: null, serie_frequence: null, serie_jusqu_au: null, logistique: null, participants: [], cles: [], pret: null,
  installations: [ECRAN], mise_en_place: { consigne_fr: REUNION.consigne_fr, consigne_nl: REUNION.consigne_nl, has_plan: 1 } };

let appels: { url: string; method: string; body?: Record<string, unknown> }[] = [];
beforeEach(() => {
  appels = [];
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    const body = init?.body && typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    appels.push({ url, method, body });
    const page = (data: unknown[]) => ({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    const ok = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    const un = (data: unknown, status = 200) => ok({ data, meta: { envelope: 1 } }, status);
    if (url.startsWith('/api/roles')) return un(ROLES);
    if (url.startsWith('/api/modules')) return ok(page([{ code: 'salles', actif: true }, { code: 'materiel', actif: false }]));
    if (url.startsWith('/api/listes-valeurs') && url.includes('service_salle')) return ok(page([{ id: 61, liste: 'service_salle', code: 'installation', libelle_fr: 'Installation de la salle', libelle_nl: 'Inrichting van de zaal', is_active: 1, ordre: 1 },
      { id: 62, liste: 'service_salle', code: 'nettoyage', libelle_fr: 'Nettoyage après', libelle_nl: 'Schoonmaak nadien', is_active: 1, ordre: 2 },
      { id: 63, liste: 'service_salle', code: 'informatique', libelle_fr: 'Écran et ordinateur (service informatique)', libelle_nl: 'Scherm en computer (informaticadienst)', is_active: 1, ordre: 3 }]));
    if (url.startsWith('/api/listes-valeurs') && url.includes('installation_salle')) return ok(page([ECRAN, { ...PROJECTEUR, is_active: 1 }, { id: 73, code: 'micro', libelle_fr: 'Micro', libelle_nl: 'Microfoon', is_active: 1 }]));
    if (url.startsWith('/api/listes-valeurs') && url.includes('configuration_salle')) return ok(page([REUNION, THEATRE].map((c) => ({ id: c.configuration_id, code: c.code, libelle_fr: c.libelle_fr, libelle_nl: c.libelle_nl, is_active: 1 }))));
    if (url.startsWith('/api/listes-valeurs')) return ok(page([]));
    if (method === 'POST' && url === '/api/reservations') return un({ ...RESA, id: 9, numero: 'AA-RS-2026-00009' }, 201);
    if (method === 'PUT' && url === '/api/salles/5') return un(SALLE);
    if (method === 'DELETE' && url === '/api/salles/5/plans/31') return un({ ...SALLE, capacites: [{ ...REUNION, has_plan: 0, plan_at: null }, THEATRE] });
    if (url.startsWith('/api/salles/5/semaine')) return un({ salle_id: 5, du: '2099-01-12', au: '2099-01-18', aujourd_hui: '2099-01-12', jours: [] });
    if (url.startsWith('/api/salles/5/jetons')) return un([]);
    if (url.startsWith('/api/salles/5')) return un(SALLE);
    if (url.startsWith('/api/salles')) return ok(page([SALLE]));
    if (url.startsWith('/api/reservations/4')) return un(RESA);
    if (url.startsWith('/api/reservations')) return ok(page([RESA]));
    return un([]);
  }));
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: /min-width/.test(q), media: q, onchange: null, addListener: () => {}, removeListener: () => {},
    addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);
const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };

describe('assistant de réservation : mise en place', () => {
  it('consigne et plan de la configuration ; éléments à installer de la salle ; service coché ; récapitulatif ; corps envoyé', async () => {
    enveloppe('fr', <AssistantReservation salle={SALLE as never} ouvert creneau={{ date: '2099-01-17', debut: '14:00', fin: '16:00', configuration_id: 31 }} onClose={() => {}} onDone={() => {}} />);
    const volet = await screen.findByRole('dialog');
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    expect(await within(volet).findByText('Disposition « Réunion »')).toBeInTheDocument();
    expect(within(volet).getByText('Tables en U, 20 chaises.')).toBeInTheDocument();
    const plan = within(volet).getByAltText('Plan de la disposition Réunion') as HTMLImageElement;
    expect(plan.getAttribute('src')).toBe('/api/salles/5/plans/31?v=2099-01-01%2010%3A00%3A00');
    fireEvent.change(within(volet).getByLabelText('Objet'), { target: { value: 'Commission' } });
    fireEvent.change(within(volet).getByLabelText('Personnes'), { target: { value: '15' } });
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    const ecran = await within(volet).findByRole('checkbox', { name: 'Écran de présentation' });
    expect(within(volet).queryByRole('checkbox', { name: 'Projecteur' })).toBeNull();
    const installation = within(volet).getByRole('checkbox', { name: 'Installation de la salle' }) as HTMLInputElement;
    expect(installation.checked).toBe(false);
    fireEvent.click(ecran);
    await waitFor(() => expect(installation.checked).toBe(true));
    expect(within(volet).getByText('Cocher un élément coche aussi « Installation de la salle ».')).toBeInTheDocument();
    const recap = volet.querySelector('.ant-descriptions') as HTMLElement;
    expect(await within(recap).findByText('À installer')).toBeInTheDocument();
    expect(within(recap).getByText('Écran de présentation')).toBeInTheDocument();
    const r = await axe.run(volet, AXE);
    expect(r.violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(within(volet).getByRole('button', { name: 'Confirmer la réservation' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/reservations')).toBe(true));
    expect(appels.find((a) => a.method === 'POST' && a.url === '/api/reservations')!.body).toMatchObject({ configuration_id: 31, installations: [71], services: [61] });
  });

  it('configuration sans consigne ni plan : rien n’est affiché ; salle sans éléments : pas de cases', async () => {
    const sans = { ...SALLE, installations: [] };
    enveloppe('fr', <AssistantReservation salle={sans as never} ouvert creneau={{ date: '2099-01-17', debut: '14:00', fin: '16:00', configuration_id: 32 }} onClose={() => {}} onDone={() => {}} />);
    const volet = await screen.findByRole('dialog');
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    await within(volet).findByLabelText('Objet');
    expect(within(volet).queryByText(/Disposition/)).toBeNull();
    fireEvent.change(within(volet).getByLabelText('Objet'), { target: { value: 'Point' } });
    fireEvent.change(within(volet).getByLabelText('Personnes'), { target: { value: '5' } });
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    await within(volet).findByRole('checkbox', { name: 'Installation de la salle' });
    expect(within(volet).queryByText('À installer')).toBeNull();
  });
});

// 0.33.0 (« démo », point 4) : ajustement léger de la disposition ; une disposition fixe ne s'ajuste pas.
describe('assistant de réservation : ajuster la disposition', () => {
  it('tables, chaises, public au fond et écran : récapitulatif et corps envoyé ; disposition fixe : rien à ajuster', async () => {
    enveloppe('fr', <AssistantReservation salle={{ ...SALLE, installations: [] } as never} ouvert creneau={{ date: '2099-01-17', debut: '14:00', fin: '16:00', configuration_id: 31 }} onClose={() => {}} onDone={() => {}} />);
    const volet = await screen.findByRole('dialog');
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    const groupe = await within(volet).findByRole('group', { name: 'Ajuster la disposition (facultatif)' });
    fireEvent.change(within(volet).getByLabelText('Objet'), { target: { value: 'Commission' } });
    fireEvent.change(within(volet).getByLabelText('Personnes'), { target: { value: '15' } });
    fireEvent.change(within(groupe).getByRole('spinbutton', { name: /Tables/ }), { target: { value: '8' } });
    fireEvent.change(within(groupe).getByRole('spinbutton', { name: /Chaises/ }), { target: { value: '30' } });
    fireEvent.click(within(groupe).getByRole('radio', { name: 'Oui' }));
    fireEvent.mouseDown(within(groupe).getByRole('combobox', { name: 'Position de l’écran' }));
    fireEvent.click(await screen.findByText('devant', { selector: '.ant-select-item-option-content' }));
    const r = await axe.run(volet, AXE);
    expect(r.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    // 0.33.1 (R1) : la configuration est obligatoire, son étiquette ne dit pas « (optionnel) ».
    const etiquette = volet.querySelector('label[for$="configuration_id"]') as HTMLElement;
    expect(etiquette.textContent).toContain('Configuration');
    expect(etiquette.querySelector('.ant-form-item-optional')).toBeNull();
    expect(etiquette.className).toContain('ant-form-item-required');
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    expect(await within(volet).findByText('8 tables, 30 chaises, public au fond, écran devant')).toBeInTheDocument();
    // 0.33.1 (R2) : l'ajustement a coché « Installation de la salle ».
    expect((within(volet).getByRole('checkbox', { name: 'Installation de la salle' }) as HTMLInputElement).checked).toBe(true);
    expect(within(volet.querySelector('.ant-descriptions') as HTMLElement).getByText('Ajusté')).toBeInTheDocument();
    fireEvent.click(within(volet).getByRole('button', { name: 'Confirmer la réservation' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/reservations')).toBe(true));
    expect(appels.find((a) => a.method === 'POST' && a.url === '/api/reservations')!.body).toMatchObject({ ajustement: { tables: 8, chaises: 30, public_fond: 1, ecran: 'devant' }, services: [61] });
    cleanup();
    const fixe = { ...SALLE, installations: [], capacites: SALLE.capacites.map((c) => (c.configuration_id === 32 ? { ...c, fixe: 1 } : c)) };
    enveloppe('fr', <AssistantReservation salle={fixe as never} ouvert creneau={{ date: '2099-01-17', debut: '14:00', fin: '16:00', configuration_id: 32 }} onClose={() => {}} onDone={() => {}} />);
    const v2 = await screen.findByRole('dialog');
    fireEvent.click(within(v2).getByRole('button', { name: 'Suivant' }));
    expect(await within(v2).findByText('Disposition fixe : elle ne s’ajuste pas.')).toBeInTheDocument();
    expect(within(v2).queryByRole('group', { name: 'Ajuster la disposition (facultatif)' })).toBeNull();
  });
});

// 0.33.0 (« démo », point 2) : écran et ordinateur, par le service informatique ; la GMAO ne fait pas la demande.
describe('assistant de réservation : écran et ordinateur', () => {
  it('cocher « Écran et ordinateur » affiche l’avis du service informatique, repris au récapitulatif ; le service part avec la réservation', async () => {
    enveloppe('fr', <AssistantReservation salle={{ ...SALLE, installations: [] } as never} ouvert creneau={{ date: '2099-01-17', debut: '14:00', fin: '16:00', configuration_id: 32 }} onClose={() => {}} onDone={() => {}} />);
    const volet = await screen.findByRole('dialog');
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    fireEvent.change(await within(volet).findByLabelText('Objet'), { target: { value: 'Présentation' } });
    fireEvent.change(within(volet).getByLabelText('Personnes'), { target: { value: '6' } });
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    const caseInfo = await within(volet).findByRole('checkbox', { name: 'Écran et ordinateur (service informatique)' });
    expect(within(volet).queryByText(/Faites aussi votre demande au service informatique/)).toBeNull();
    fireEvent.click(caseInfo);
    expect(await within(volet).findByText(/Faites aussi votre demande au service informatique/)).toBeInTheDocument();
    const recap = volet.querySelector('.ant-descriptions') as HTMLElement;
    expect(await within(recap).findByText(/À demander aussi au service informatique\./)).toBeInTheDocument();
    const r = await axe.run(volet, AXE);
    expect(r.violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(within(volet).getByRole('button', { name: 'Confirmer la réservation' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/reservations')).toBe(true));
    expect(appels.find((a) => a.method === 'POST' && a.url === '/api/reservations')!.body).toMatchObject({ services: [63] });
  });
});

describe('fiche de la réservation : mise en place', () => {
  it('consigne, plan et éléments à installer, en FR puis en NL', async () => {
    enveloppe('fr', <ReservationsPage />, '/reservations?reservation=4');
    let volet = await screen.findByRole('dialog');
    expect(await within(volet).findByText('Tables en U, 20 chaises.')).toBeInTheDocument();
    expect(within(volet).getByAltText('Plan de la disposition Réunion').getAttribute('src')).toBe('/api/salles/5/plans/31');
    expect(within(volet).getByText('À installer')).toBeInTheDocument();
    expect(within(volet).getByText('Écran de présentation')).toBeInTheDocument();
    cleanup();
    enveloppe('nl', <ReservationsPage />, '/reservations?reservation=4');
    volet = await screen.findByRole('dialog');
    expect(await within(volet).findByText('Tafels in U-vorm, 20 stoelen.')).toBeInTheDocument();
    expect(within(volet).getByText('Te installeren')).toBeInTheDocument();
    expect(within(volet).getByText('Presentatiescherm')).toBeInTheDocument();
  });
});

describe('fiche de gestion de la salle : consignes et éléments proposés', () => {
  it('une consigne dans une seule langue est refusée sur place ; les deux partent avec les éléments choisis', async () => {
    enveloppe('fr', <SalleForm salle={SALLE as never} ouvert onClose={() => {}} onSaved={() => {}} />);
    const volet = await screen.findByRole('dialog');
    await waitFor(() => expect(volet.querySelectorAll('textarea').length).toBeGreaterThan(0), { timeout: 3000 });
    const fr = await within(volet).findAllByLabelText(/Consigne de mise en place \(français\)/);
    expect((fr[0] as HTMLTextAreaElement).value).toBe('Tables en U, 20 chaises.');
    fireEvent.change(fr[1], { target: { value: 'Chaises en rangs.' } });
    fireEvent.click(within(volet).getByRole('button', { name: 'Enregistrer' }));
    expect(await within(volet).findByText('Écrivez la consigne dans les deux langues, ou laissez les deux vides.')).toBeInTheDocument();
    expect(appels.some((a) => a.method === 'PUT')).toBe(false);
    const nl = within(volet).getAllByLabelText(/Consigne de mise en place \(néerlandais\)/);
    fireEvent.change(nl[1], { target: { value: 'Stoelen in rijen.' } });
    // 0.33.0 (« démo », point 3) : durée d'installation de la disposition, en minutes.
    fireEvent.change(within(volet).getAllByRole('spinbutton', { name: 'Durée d’installation' })[0], { target: { value: '75' } });
    const r = await axe.run(volet, AXE);
    expect(r.violations.map((v) => `${v.id} ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
    fireEvent.click(within(volet).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'PUT' && a.url === '/api/salles/5')).toBe(true));
    const corps = appels.find((a) => a.method === 'PUT')!.body!;
    expect(corps.capacites).toEqual([
      { configuration_id: 31, capacite: 20, consigne_fr: 'Tables en U, 20 chaises.', consigne_nl: 'Tafels in U-vorm, 20 stoelen.', duree_installation_min: 75, fixe: 0 },
      { configuration_id: 32, capacite: 40, consigne_fr: 'Chaises en rangs.', consigne_nl: 'Stoelen in rijen.', duree_installation_min: null, fixe: 0 },
    ]);
    expect(corps.installations).toEqual([71, 72]);
  });
});

describe('fiche de la salle : plans', () => {
  it('section « Mise en place » : éléments proposés, plan par configuration ; retrait du plan', async () => {
    enveloppe('fr', <SallesPage />, '/salles?salle=5');
    const volet = await screen.findByRole('dialog');
    const mep = await waitFor(() => { const x = volet.querySelector('.salle-mep') as HTMLElement; expect(x).toBeTruthy(); return x; });
    expect(within(mep).getByText('Éléments à installer proposés : Écran de présentation, Projecteur')).toBeInTheDocument();
    expect(within(mep).getByAltText('Plan de la disposition Réunion')).toBeInTheDocument();
    expect(within(mep).getByText('Ni consigne ni plan')).toBeInTheDocument();
    expect(within(mep).getByRole('button', { name: /Remplacer le plan/ })).toBeInTheDocument();
    expect(within(mep).getByRole('button', { name: /Ajouter un plan/ })).toBeInTheDocument();
    fireEvent.click(within(mep).getByRole('button', { name: /Retirer le plan/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Oui' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'DELETE' && a.url === '/api/salles/5/plans/31')).toBe(true));
    await waitFor(() => expect(within(mep).queryByAltText('Plan de la disposition Réunion')).toBeNull());
  });
});

describe('assistant : mise en place', () => {
  it('questions FR et NL sur la mise en place ; « réserver une salle » et une panne restent ailleurs', () => {
    for (const q of ['mise en place de la salle du conseil', 'tables en U pour la commission', 'zaalplan', 'inrichting van de zaal']) {
      expect(answer(q).key, q).toBe('chat.intent.mise_en_place');
      expect(answer(q).route, q).toBe('/salles');
    }
    expect(answer('réserver une salle').key).toBe('chat.intent.salles');
    expect(answer('le projecteur de la salle est en panne').key).not.toBe('chat.intent.mise_en_place');
    expect(answer('mise en place', (m) => m !== 'salles').key).not.toBe('chat.intent.mise_en_place');
  });
});
