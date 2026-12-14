/**
 * 0.30.0 (étape 25) : matériel prêtable et prêts (MAT-01 à 03, 08, 09). Écran « Matériel » : catalogue, disponibilité d'une
 * période demandée au serveur, fiche (calendrier, unités, hors service) ; demande de prêt en trois étapes (corps envoyé) ;
 * écran « Prêts » : arbitrage des quantités (corps envoyé), refus avec motif ; assistant de réservation : matériel joint
 * (corps envoyé) ; fiche de la réservation : le prêt joint ; sans violation axe-core ; FR et NL.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';

let rolesCourants = ['gestionnaire_reservations'];
vi.mock('../contexts/AuthContext', () => {
  const entite = { id: 1, code: 'AA', nom_fr: 'Administration fictive', nom_nl: 'Fictief bestuur' };
  const user = { id: 3, email: 'g@exemple.test', first_name: 'Gil', last_name: 'Gestion', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'simple' };
  return {
    useAuth: () => ({ user, loading: false, isAdmin: false, login: async () => {}, logout: async () => {}, refresh: async () => {}, savePreferences: async () => {},
      setEntite: async () => {}, nouveautesLues: async () => {}, entite, roles: rolesCourants }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});
import MaterielPage from '../pages/MaterielPage';
import PretsPage from '../pages/PretsPage';
import PretForm from '../components/materiel/PretForm';
import ReservationsPage from '../pages/ReservationsPage';
import AssistantReservation from '../components/salles/AssistantReservation';
import { answer, accesEcran } from '../components/Chatbot';
import { ECRANS, JOURNEY } from '../kit/kit-config';
import { ROUTE_MODULE } from '../moduleMap';

const ROLES = [
  { code: 'gestionnaire_reservations', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['salles:gerer', 'materiel:gerer'] },
  { code: 'agent', portee: 'entite', defaut: true, label_fr: 'A', label_nl: 'A', description_fr: 'd', description_nl: 'd', permissions: ['demandes:creer'] },
];
const CHAISES = { id: 11, entite_id: 1, code: 'CH-01', nom_fr: 'Chaise pliante', nom_nl: 'Klapstoel', description_fr: null, description_nl: null, conditions_fr: 'Rendre propre.',
  conditions_nl: 'Proper terugbrengen.', suivi: 'quantite', quantite_totale: 120, lieu_stockage_id: 4, preparation_h: 24, retour_h: 12, has_photo: 0, photo_at: null, is_active: 1,
  motif_desactivation: null, is_demo: 0, stockage: { id: 4, code: 'B2-L01', nom_fr: 'Atelier', nom_nl: 'Werkplaats' }, quantite: 120, hors_service: 3, en_service: 117, unites: [],
  hors_service_en_cours: [{ id: 5, article_id: 11, unite_id: null, quantite: 3, demande_id: 9, depuis_le: '2099-01-02 10:00', unite_numero: null, demande_numero: 'AA-DI-2026-00009', demande_etat: 'qualifiee', pret_id: 21, pret_numero: 'AA-PR-2026-00001' }] };
const SONO = { ...CHAISES, id: 12, code: 'SO-01', nom_fr: 'Sono', nom_nl: 'Geluid', suivi: 'unite', quantite_totale: null, quantite: 2, hors_service: 0, en_service: 2,
  unites: [{ id: 1, numero: 'S1', is_active: 1, motif_desactivation: null, hors_service: 0 }, { id: 2, numero: 'S2', is_active: 1, motif_desactivation: null, hors_service: 0 }], hors_service_en_cours: [] };
const PRET = { id: 21, entite_id: 1, numero: 'AA-PR-2026-00001', demandeur_id: 7, debut: '2099-01-17 09:00', fin: '2099-01-17 23:00', objet: 'Fête de quartier', mode: 'retrait',
  lieu_id: null, beneficiaire: 'interne', beneficiaire_nom: null, beneficiaire_contact: null, remarque: null, etat: 'en_attente', motif: null, decide_le: null, annule_le: null,
  created_at: 'x', reservation_id: null, demandeur: { id: 7, prenom: 'Ada', nom: 'Agent' }, lieu: null, reservation: null, commence: 0, passe: 0, peut_annuler: 1, peut_decider: 1,
  lignes: [{ article_id: 11, quantite_demandee: 60, quantite_accordee: null, code: 'CH-01', nom_fr: 'Chaise pliante', nom_nl: 'Klapstoel', suivi: 'quantite', disponible: 40 },
    { article_id: 12, quantite_demandee: 1, quantite_accordee: null, code: 'SO-01', nom_fr: 'Sono', nom_nl: 'Geluid', suivi: 'unite', disponible: 2 }] };
const CAL = { article_id: 11, du: '2099-01-10', total: 120, hors_service: 3, jours: Array.from({ length: 14 }, (_, i) => ({ date: `2099-01-${String(10 + i).padStart(2, '0')}`, disponible: i === 7 ? 0 : 57, prete: i === 7 ? 117 : 60 })) };

let appels: { url: string; method: string; body?: Record<string, unknown> }[] = [];
beforeEach(() => {
  appels = [];
  rolesCourants = ['gestionnaire_reservations'];
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    appels.push({ url, method, body });
    const page = (data: unknown[]) => ({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    const ok = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    const un = (data: unknown, status = 200) => ok({ data, meta: { envelope: 1 } }, status);
    if (url.startsWith('/api/roles')) return un(ROLES);
    if (url.startsWith('/api/modules')) return ok(page([{ code: 'materiel', actif: true }, { code: 'salles', actif: true }]));
    if (url.startsWith('/api/materiel/11/calendrier')) return un(CAL);
    if (url.startsWith('/api/materiel/11')) return un(CHAISES);
    if (url.startsWith('/api/materiel?')) return ok(page(url.includes('debut=') ? [{ ...CHAISES, disponible: 40, prete: 77 }, { ...SONO, disponible: 2, prete: 0 }] : [CHAISES, SONO]));
    if (method === 'POST' && url === '/api/prets') return un({ ...PRET, id: 22, numero: 'AA-PR-2026-00002' }, 201);
    if (method === 'POST' && url.startsWith('/api/prets/21/confirmer')) return un({ ...PRET, etat: 'confirmee', peut_decider: 0, lignes: PRET.lignes.map((l) => ({ ...l, quantite_accordee: body?.lignes?.find((x: { article_id: number }) => x.article_id === l.article_id)?.quantite_accordee })) });
    if (method === 'POST' && url.startsWith('/api/prets/21/refuser')) return un({ ...PRET, etat: 'refusee', motif: body?.motif, peut_decider: 0 });
    if (url.startsWith('/api/prets/21')) return un(PRET);
    if (url.startsWith('/api/prets')) return ok(page([PRET]));
    if (url.startsWith('/api/lieux')) return ok(page([{ id: 4, code: 'B2-L01', nom_fr: 'Atelier', nom_nl: 'Werkplaats', is_active: 1 }]));
    if (method === 'POST' && url === '/api/reservations') return un({ ...RESA, id: 9, numero: 'AA-RS-2026-00009', pret: null }, 201);
    if (url.startsWith('/api/listes-valeurs') && url.includes('service_salle')) return ok(page([{ id: 61, liste: 'service_salle', code: 'installation', libelle_fr: 'Installation de la salle', libelle_nl: 'Inrichting van de zaal', is_active: 1, ordre: 1 }]));
    if (url.startsWith('/api/listes-valeurs')) return ok(page([]));
    if (url.startsWith('/api/reservations/4')) return un(RESA);
    if (url.startsWith('/api/reservations')) return ok(page([RESA]));
    return un([]);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const RESA = { id: 4, entite_id: 1, numero: 'AA-RS-2026-00004', salle_id: 5, demandeur_id: 3, date: '2099-01-17', heure_debut: '18:00', heure_fin: '23:00', objet: 'Souper', nombre: 80,
  configuration_id: 31, configuration_libelle_fr: 'Banquet', configuration_libelle_nl: 'Banket', beneficiaire: 'interne', beneficiaire_nom: null, beneficiaire_contact: null,
  services_remarque: null, etat: 'confirmee', motif: null, decide_le: null, annule_le: null, created_at: 'x', lieu_id: 12, lieu_code: 'PR-1', lieu_nom_fr: 'Salle des fêtes',
  lieu_nom_nl: 'Feestzaal', mode_confirmation: 'immediate', demandeur: { id: 3, prenom: 'Gil', nom: 'Gestion' }, services: [], passee: 0, annulation_jusqu_au: '2099-01-16 18:00',
  peut_annuler: 1, peut_decider: 0, serie_id: null, serie_frequence: null, serie_jusqu_au: null, logistique: null, participants: [], cles: [],
  pret: { id: 21, numero: 'AA-PR-2026-00001', etat: 'en_attente', lignes: [{ article_id: 11, code: 'CH-01', nom_fr: 'Chaise pliante', nom_nl: 'Klapstoel', quantite_demandee: 30, quantite_accordee: null }] } };

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);
const grandEcran = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: /min-width/.test(q), media: q, onchange: null, addListener: () => {}, removeListener: () => {},
  addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };
async function taper(champ: HTMLInputElement, valeur: string) {
  await act(async () => { fireEvent.mouseDown(champ); fireEvent.click(champ); champ.focus(); fireEvent.change(champ, { target: { value: valeur } }); });
  await act(async () => { fireEvent.keyDown(champ, { key: 'Enter' }); champ.blur(); fireEvent.blur(champ); });
}

describe('écran « Matériel » (MAT-01, MAT-02, MAT-08)', () => {
  it('catalogue : quantité en service sur le total, lieu de stockage ; vue « Hors service » pour qui gère ; sans violation axe-core', async () => {
    grandEcran();
    const { container } = enveloppe('fr', <MaterielPage />, '/materiel');
    expect(await screen.findByRole('button', { name: 'Chaise pliante' })).toBeInTheDocument();
    expect(screen.getByText('117 en service sur 120')).toBeInTheDocument();
    expect(screen.getAllByText('B2-L01 · Atelier').length).toBe(2);
    expect(screen.getByText('Hors service', { selector: '.ant-segmented-item-label' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ajouter un article' })).toBeInTheDocument();
    const r = await axe.run(container, AXE);
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)).toEqual([]);
  });

  it('fiche : 14 jours de disponibilité, conditions, hors service en cours avec sa demande de réparation ; NL', async () => {
    grandEcran();
    enveloppe('nl', <MaterielPage />, '/materiel?article=11');
    const volet = await screen.findByRole('dialog');
    expect(await within(volet).findByText('Beschikbaar de komende 14 dagen')).toBeInTheDocument();
    expect(within(volet).getAllByText('57 vrij').length).toBe(13);
    expect(within(volet).getByText('0 vrij')).toBeInTheDocument();
    expect(within(volet).getByText('Proper terugbrengen.')).toBeInTheDocument();
    // 0.31.1 (R4) : le prêt d'où vient la mise hors service.
    expect(within(volet).getByText(/3 · terugkeer van uitlening AA-PR-2026-00001 · AA-DI-2026-00009 · sinds 02\/01\/2099 10:00/)).toBeInTheDocument();
    expect(within(volet).getByRole('button', { name: 'Weer in dienst stellen' })).toBeInTheDocument();
    expect(appels.some((a) => a.url === '/api/materiel/11/calendrier')).toBe(true);
  });

  it('le demandeur ne voit ni l’ajout ni la vue « Hors service »', async () => {
    rolesCourants = ['agent'];
    grandEcran();
    enveloppe('fr', <MaterielPage />, '/materiel');
    expect(await screen.findByRole('button', { name: 'Chaise pliante' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Ajouter un article' })).toBeNull();
    expect(screen.queryByText('Hors service', { selector: '.ant-segmented-item-label' })).toBeNull();
  });
});

describe('demande de prêt (MAT-02, MAT-03)', () => {
  it('trois étapes : période, quantité au plus disponible, détails ; corps envoyé ; sans violation axe-core', async () => {
    enveloppe('fr', <PretForm ouvert onClose={() => {}} onDone={() => {}} />);
    const volet = await screen.findByRole('dialog', { name: 'Demander un prêt' });
    await taper(within(volet).getByLabelText('Du') as HTMLInputElement, '17/01/2099');
    await taper(within(volet).getByLabelText('Au') as HTMLInputElement, '17/01/2099');
    const r0 = await axe.run(volet, AXE);
    expect(r0.violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    expect(await within(volet).findByText('40 disponible(s)')).toBeInTheDocument();
    expect(appels.some((a) => a.url === '/api/materiel?debut=2099-01-17+09%3A00&fin=2099-01-17+18%3A00&limit=200' || a.url === '/api/materiel?debut=2099-01-17%2009%3A00&fin=2099-01-17%2018%3A00&limit=200')).toBe(true);
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    expect(await within(volet).findByText('Choisissez au moins un article et sa quantité.')).toBeInTheDocument();
    fireEvent.change(within(volet).getByLabelText('Quantité de Chaise pliante'), { target: { value: '30' } });
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    fireEvent.change(await within(volet).findByLabelText('Pour quoi'), { target: { value: 'Fête de quartier' } });
    const r = await axe.run(volet, AXE);
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)).toEqual([]);
    fireEvent.click(within(volet).getByRole('button', { name: 'Envoyer la demande' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/prets')).toBe(true));
    expect(appels.find((a) => a.method === 'POST' && a.url === '/api/prets')!.body).toEqual({ debut: '2099-01-17 09:00', fin: '2099-01-17 18:00', objet: 'Fête de quartier',
      mode: 'retrait', lieu_id: null, beneficiaire: 'interne', beneficiaire_nom: null, beneficiaire_contact: null, remarque: null, lignes: [{ article_id: 11, quantite: 30 }] });
    expect(await within(volet).findByText('Demande de prêt AA-PR-2026-00002 envoyée')).toBeInTheDocument();
  });
});

describe('écran « Prêts » (MAT-03)', () => {
  it('arbitrage : quantités proposées au disponible, corps envoyé ; refus avec motif exigé ; sans violation axe-core', async () => {
    grandEcran();
    const { container } = enveloppe('fr', <PretsPage />, '/prets');
    expect(await screen.findByText('60 × Chaise pliante, 1 × Sono')).toBeInTheDocument();
    expect(screen.getByText('En attente', { selector: '.ant-tag' })).toBeInTheDocument();
    const r0 = await axe.run(container, AXE);
    expect(r0.violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Accorder' }));
    const modale = await screen.findByRole('dialog', { name: 'Accorder le prêt' });
    expect(within(modale).getByText('Demandé : 60 · disponible : 40')).toBeInTheDocument();
    expect((within(modale).getByLabelText('Quantité accordée de Chaise pliante') as HTMLInputElement).value).toBe('40');
    fireEvent.change(within(modale).getByLabelText('Quantité accordée de Sono'), { target: { value: '0' } });
    const r = await axe.run(modale, AXE);
    expect(r.violations.map((v) => v.id)).toEqual([]);
    const boutons = within(modale).getAllByRole('button', { name: 'Accorder' });
    fireEvent.click(boutons[boutons.length - 1]);
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/prets/21/confirmer')).toBe(true));
    expect(appels.find((a) => a.url === '/api/prets/21/confirmer')!.body).toEqual({ lignes: [{ article_id: 11, quantite_accordee: 40 }, { article_id: 12, quantite_accordee: 0 }] });
  });

  it('refus : motif exigé ; NL', async () => {
    grandEcran();
    enveloppe('nl', <PretsPage />, '/prets');
    fireEvent.click(await screen.findByRole('button', { name: 'Weigeren' }));
    const modale = await screen.findByRole('dialog', { name: 'De uitleenaanvraag weigeren' });
    const ok = within(modale).getAllByRole('button', { name: 'Weigeren' }).slice(-1)[0];
    expect(ok).toBeDisabled();
    fireEvent.change(within(modale).getByLabelText('Reden'), { target: { value: 'Matériel réservé' } });
    fireEvent.click(ok);
    await waitFor(() => expect(appels.find((a) => a.url === '/api/prets/21/refuser')?.body).toEqual({ motif: 'Matériel réservé' }));
  });
});

describe('matériel avec une salle (MAT-09) ; menu, assistant', () => {
  it('fiche de la réservation : le prêt joint, son matériel et son état', async () => {
    grandEcran();
    enveloppe('fr', <ReservationsPage />, '/reservations?reservation=4');
    const volet = await screen.findByRole('dialog');
    expect(await within(volet).findByRole('link', { name: 'AA-PR-2026-00001' })).toHaveAttribute('href', '/prets?pret=21');
    expect(within(volet).getByText('30 × Chaise pliante')).toBeInTheDocument();
    // 0.31.1 (R3) : annuler la réservation dit que le prêt joint part avec elle.
    fireEvent.click(within(volet).getByRole('button', { name: 'Annuler la réservation' }));
    expect(await screen.findByText('Le prêt de matériel joint AA-PR-2026-00001 est annulé avec elle.')).toBeInTheDocument();
  });

  it('assistant de réservation : le matériel disponible sur le créneau, à la dernière étape ; quantités envoyées avec la réservation', async () => {
    const SALLE = { id: 5, entite_id: 1, lieu_id: 12, mode_confirmation: 'immediate', pmr: 0, regles_fr: null, regles_nl: null, tampon_avant_min: 0, tampon_apres_min: 0,
      duree_min_min: 30, duree_max_min: 480, prevenance_min_h: 2, prevenance_max_j: 180, annulation_delai_h: 24, is_active: 1, motif_desactivation: null, is_demo: 0,
      lieu: { id: 12, code: 'PR-1', nom_fr: 'Salle des fêtes', nom_nl: 'Feestzaal' }, chemin: [], photo: null,
      capacites: [{ configuration_id: 31, capacite: 120, code: 'banquet', libelle_fr: 'Banquet', libelle_nl: 'Banket', is_active: 1 }], capacite_max: 120, equipements: [], horaires: [] } as never;
    enveloppe('fr', <AssistantReservation salle={SALLE} ouvert creneau={{ date: '2099-01-17', debut: '18:00', fin: '23:00' }} onClose={() => {}} onDone={() => {}} />);
    const volet = await screen.findByRole('dialog');
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    fireEvent.change(await within(volet).findByLabelText('Objet'), { target: { value: 'Souper' } });
    fireEvent.change(within(volet).getByLabelText('Personnes'), { target: { value: '80' } });
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    expect(await within(volet).findByText('40 disponible(s)')).toBeInTheDocument();
    expect(appels.some((a) => a.url.startsWith('/api/materiel?debut=2099-01-17') && a.url.includes('18%3A00') && a.url.includes('23%3A00'))).toBe(true);
    fireEvent.change(within(volet).getByLabelText('Quantité de Chaise pliante'), { target: { value: '30' } });
    expect(await within(volet).findByText('30 × Chaise pliante (à accorder)')).toBeInTheDocument();
    // 0.31.1 (R2) : services cochés et remarque repris dans le récapitulatif.
    fireEvent.click(within(volet).getByRole('checkbox', { name: 'Installation de la salle' }));
    fireEvent.change(within(volet).getByLabelText(/Remarque pour le service/), { target: { value: 'Tables en U' } });
    const recap = volet.querySelector('.ant-descriptions') as HTMLElement;
    expect(await within(recap).findByText('Installation de la salle')).toBeInTheDocument();
    expect(within(recap).getByText('Tables en U')).toBeInTheDocument();
    const r = await axe.run(volet, AXE);
    expect(r.violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(within(volet).getByRole('button', { name: 'Confirmer la réservation' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/reservations')).toBe(true));
    expect(appels.find((a) => a.method === 'POST' && a.url === '/api/reservations')!.body).toMatchObject({ salle_id: 5, date: '2099-01-17', materiel: [{ article_id: 11, quantite: 30 }] });
  });

  it('menu « Réserver » : Matériel et Prêts, module « materiel » ; assistant : questions FR et NL', () => {
    expect(ECRANS.filter((e) => ['/materiel', '/prets'].includes(e.key)).map((e) => e.acces)).toEqual([{ entite: true, module: 'materiel' }, { entite: true, module: 'materiel' }]);
    expect(JOURNEY.find((j) => j.key === 'j-reserver')!.paths).toEqual(['/salles', '/reservations', '/materiel', '/prets', '/cles']);
    expect([ROUTE_MODULE['/materiel'], ROUTE_MODULE['/prets']]).toEqual(['materiel', 'materiel']);
    for (const [q, key, route] of [
      ['emprunter des chaises pour une fête', 'chat.intent.materiel', '/materiel'],
      ['stoelen lenen', 'chat.intent.materiel', '/materiel'],
      ['annuler le prêt', 'chat.intent.prets', '/prets'],
      ['mijn uitlening', 'chat.intent.prets', '/prets'],
    ] as const) {
      const r = answer(q);
      expect(r.key, q).toBe(key);
      expect(r.route, q).toBe(route);
    }
    expect(answer('réserver une salle').key).toBe('chat.intent.salles');
    expect(answer('emprunter des chaises', (m) => m !== 'materiel').key).not.toMatch(/materiel|prets/);
    expect(accesEcran('/prets?pret=3')).toEqual({ entite: true, module: 'materiel' });
  });
});
