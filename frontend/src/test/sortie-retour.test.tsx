/**
 * 0.31.0 (étape 26) : sortie et retour du matériel prêté (MAT-04 à MAT-06). Écran « Prêts » : « Remettre le matériel »
 * (quantités, unités, personne qui reçoit ; corps envoyé ; signature proposée ensuite), « Enregistrer le retour » (manquant,
 * abîmé, état de chaque unité, montant au barème calculé en direct, réparation ; corps envoyé), fiche d'un prêt rendu
 * (retour, montant, signatures, bon, logistique) ; vue « Sortis » et « En retard » ; barème dans le formulaire d'un article ;
 * sans violation axe-core ; FR et NL.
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
import PretsPage from '../pages/PretsPage';
import MaterielPage from '../pages/MaterielPage';
import { euros } from '../materiel';
import { answer } from '../components/Chatbot';

const ROLES = [
  { code: 'gestionnaire_reservations', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['salles:gerer', 'materiel:gerer'] },
  { code: 'agent', portee: 'entite', defaut: true, label_fr: 'A', label_nl: 'A', description_fr: 'd', description_nl: 'd', permissions: ['demandes:creer'] },
];
const LIGNES = [
  { article_id: 11, quantite_demandee: 40, quantite_accordee: 40, quantite_sortie: null, code: 'CH-01', nom_fr: 'Chaise pliante', nom_nl: 'Klapstoel', suivi: 'quantite',
    bareme_manque_cents: 2500, bareme_degat_cents: 800, unites: [] },
  { article_id: 12, quantite_demandee: 2, quantite_accordee: 2, quantite_sortie: null, code: 'SO-01', nom_fr: 'Sono', nom_nl: 'Geluid', suivi: 'unite',
    bareme_manque_cents: null, bareme_degat_cents: 15000, unites: [] },
];
const BASE = { id: 21, entite_id: 1, numero: 'AA-PR-2026-00001', demandeur_id: 7, debut: '2099-01-17 09:00', fin: '2099-01-17 23:00', objet: 'Fête de quartier', mode: 'retrait',
  lieu_id: null, beneficiaire: 'interne', beneficiaire_nom: null, beneficiaire_contact: null, remarque: null, motif: null, decide_le: null, annule_le: null, created_at: 'x',
  reservation_id: null, demandeur: { id: 7, prenom: 'Ada', nom: 'Agent' }, lieu: null, reservation: null, commence: 0, passe: 0, peut_annuler: 0, peut_decider: 0,
  signatures: { remise: null, retour: null }, photos: [], logistique: { id: 50, numero: 'AA-DI-2026-00050', etat: 'a_qualifier' }, en_retard: 0, peut_photo: 0 };
const ACCORDE = { ...BASE, etat: 'confirmee', peut_annuler: 1, peut_remettre: 1, peut_rendre: 0, lignes: LIGNES };
const REMIS = { ...BASE, etat: 'remis', peut_remettre: 0, peut_rendre: 1, peut_photo: 1, remis_le: '2099-01-17 08:30', remis_a: 'Ada Agent', en_retard: 1,
  lignes: [{ ...LIGNES[0], quantite_sortie: 38 }, { ...LIGNES[1], quantite_sortie: 2, unites: [{ unite_id: 1, numero: 'S1', etat_retour: null }, { unite_id: 2, numero: 'S2', etat_retour: null }] }] };
const RENDU = { ...REMIS, etat: 'rendu', peut_rendre: 0, en_retard: 0, rendu_le: '2099-01-18 10:00', montant_cents: 2 * 2500 + 15000, rendu_remarque: null,
  signatures: { remise: { signataire: 'Ada Agent', le: '2099-01-17 07:31:00' }, retour: null },
  lignes: [{ ...REMIS.lignes[0], quantite_manquante: 2, quantite_abimee: 0, montant_cents: 5000 },
    { ...REMIS.lignes[1], quantite_manquante: 0, quantite_abimee: 1, montant_cents: 15000, unites: [{ unite_id: 1, numero: 'S1', etat_retour: 'complet' }, { unite_id: 2, numero: 'S2', etat_retour: 'abime' }] }] };
const SONO = { id: 12, code: 'SO-01', nom_fr: 'Sono', nom_nl: 'Geluid', suivi: 'unite', unites: [{ id: 1, numero: 'S1', is_active: 1, hors_service: 0, sortie: 0 },
  { id: 2, numero: 'S2', is_active: 1, hors_service: 0, sortie: 0 }, { id: 3, numero: 'S3', is_active: 1, hors_service: 1, sortie: 0 }, { id: 4, numero: 'S4', is_active: 1, hors_service: 0, sortie: 1 }] };

const TABLE = { id: 13, entite_id: 1, code: 'TB-01', nom_fr: 'Table', nom_nl: 'Tafel', description_fr: null, description_nl: null, conditions_fr: null, conditions_nl: null,
  suivi: 'quantite', quantite_totale: 10, lieu_stockage_id: null, preparation_h: 0, retour_h: 0, bareme_manque_cents: 6050, bareme_degat_cents: null, has_photo: 0, photo_at: null,
  is_active: 1, motif_desactivation: null, is_demo: 0, stockage: null, quantite: 10, hors_service: 0, en_service: 10, unites: [], hors_service_en_cours: [] };
let liste: Record<string, unknown>[] = [ACCORDE];
let appels: { url: string; method: string; body?: Record<string, unknown> }[] = [];
beforeEach(() => {
  appels = [];
  liste = [ACCORDE];
  rolesCourants = ['gestionnaire_reservations'];
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    const body = init?.body && typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    appels.push({ url, method, body });
    const page = (data: unknown[]) => ({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    const ok = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    const un = (data: unknown, status = 200) => ok({ data, meta: { envelope: 1 } }, status);
    if (url.startsWith('/api/roles')) return un(ROLES);
    if (url.startsWith('/api/modules')) return ok(page([{ code: 'materiel', actif: true }]));
    if (url.startsWith('/api/materiel/12')) return un(SONO);
    if (method === 'POST' && url === '/api/prets/21/remise') return un(REMIS);
    if (method === 'POST' && url === '/api/materiel') return un(TABLE, 201);
    if (url.startsWith('/api/materiel/13/calendrier')) return un({ article_id: 13, du: '2099-01-10', total: 10, hors_service: 0, jours: [] });
    if (url.startsWith('/api/materiel/13')) return un(TABLE);
    if (method === 'POST' && url === '/api/prets/21/retour') return un({ ...RENDU, prets_touches: [{ id: 30, numero: 'AA-PR-2026-00030' }], reparation: { id: 60, numero: 'AA-DI-2026-00060', etat: 'a_qualifier' } });
    if (url.startsWith('/api/prets/21')) return un(liste[0]);
    if (url.startsWith('/api/prets')) return ok(page(liste));
    if (url.startsWith('/api/lieux')) return ok(page([]));
    return un([]);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);
const grandEcran = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: /min-width/.test(q), media: q, onchange: null, addListener: () => {}, removeListener: () => {},
  addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };

describe('remise du matériel (MAT-06)', () => {
  it('quantités, unités disponibles seulement, personne qui reçoit ; corps envoyé ; signature proposée ensuite ; sans violation axe-core', async () => {
    grandEcran();
    enveloppe('fr', <PretsPage />, '/prets');
    fireEvent.click(await screen.findByRole('button', { name: 'Remettre le matériel' }));
    const modale = await screen.findByRole('dialog', { name: 'Remise du matériel' });
    const ok = within(modale).getByRole('button', { name: 'Remettre le matériel' });
    expect(ok).toBeDisabled();
    expect(within(modale).getByText('Choisissez autant d’unités que la quantité sortie.')).toBeInTheDocument();
    expect((within(modale).getByLabelText('Remis à') as HTMLInputElement).value).toBe('Ada Agent');
    fireEvent.change(within(modale).getByLabelText('Quantité sortie : Chaise pliante'), { target: { value: '38' } });
    const choix = within(modale).getByRole('combobox', { name: 'Unités sorties : Sono' });
    await act(async () => { fireEvent.mouseDown(choix); });
    await screen.findAllByRole('option');
    expect([...document.querySelectorAll('.ant-select-item-option-content')].map((o) => o.textContent)).toEqual(['S1', 'S2']);
    await act(async () => { fireEvent.click(screen.getByText('S1', { selector: '.ant-select-item-option-content' })); });
    await act(async () => { fireEvent.click(screen.getByText('S2', { selector: '.ant-select-item-option-content' })); });
    await waitFor(() => expect(ok).not.toBeDisabled());
    const r = await axe.run(modale, AXE);
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)).toEqual([]);
    fireEvent.click(ok);
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/prets/21/remise')).toBe(true));
    expect(appels.find((a) => a.url === '/api/prets/21/remise')!.body).toEqual({ remis_a: 'Ada Agent',
      lignes: [{ article_id: 11, quantite_sortie: 38 }, { article_id: 12, quantite_sortie: 2, unites: [1, 2] }] });
    // La fenêtre de signature s'ouvre pendant que celle de la remise se referme (animation) : lue par son titre.
    expect(await screen.findByText('Signature de la remise', { selector: '.ant-modal-title' })).toBeInTheDocument();
  });
});

describe('retour du matériel (MAT-05)', () => {
  it('manquant, abîmé, état de chaque unité ; montant au barème en direct ; réparation ; corps envoyé ; prêts touchés signalés', async () => {
    liste = [REMIS];
    grandEcran();
    enveloppe('fr', <PretsPage />, '/prets');
    expect(await screen.findByText('En retard', { selector: '.ant-tag' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le retour' }));
    const modale = await screen.findByRole('dialog', { name: 'Retour du matériel' });
    fireEvent.change(within(modale).getByLabelText('Quantité manquante : Chaise pliante'), { target: { value: '2' } });
    const s2 = within(modale).getByRole('radiogroup', { name: 'État au retour de l’unité S2' });
    fireEvent.click(within(s2).getByText('Abîmé'));
    expect(await within(modale).findByText(`Total des manques et dégâts : ${euros(20000)}`)).toBeInTheDocument();
    expect(within(modale).getByText(/36 complet\(s\) · Montant 50,00 €/)).toBeInTheDocument();
    expect(within(modale).getByRole('checkbox', { name: 'Créer une demande de réparation pour le matériel abîmé' })).toBeChecked();
    const r = await axe.run(modale, AXE);
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)).toEqual([]);
    fireEvent.click(within(modale).getByRole('button', { name: 'Enregistrer le retour' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/prets/21/retour')).toBe(true));
    expect(appels.find((a) => a.url === '/api/prets/21/retour')!.body).toEqual({ remarque: null, reparation: 1, lignes: [
      { article_id: 11, quantite_manquante: 2, quantite_abimee: 0 },
      { article_id: 12, unites: [{ unite_id: 1, etat: 'complet' }, { unite_id: 2, etat: 'abime' }] }] });
    expect(await screen.findByText(/AA-PR-2026-00030/)).toBeInTheDocument();
    expect(await screen.findByText('Signature du retour', { selector: '.ant-modal-title' })).toBeInTheDocument();
  });

  it('plus de manquant et d’abîmé que la quantité sortie : envoi bloqué', async () => {
    liste = [REMIS];
    grandEcran();
    enveloppe('fr', <PretsPage />, '/prets');
    fireEvent.click(await screen.findByRole('button', { name: 'Enregistrer le retour' }));
    const modale = await screen.findByRole('dialog', { name: 'Retour du matériel' });
    fireEvent.change(within(modale).getByLabelText('Quantité manquante : Chaise pliante'), { target: { value: '30' } });
    fireEvent.change(within(modale).getByLabelText('Quantité abîmée : Chaise pliante'), { target: { value: '10' } });
    expect(await within(modale).findByText('Le manquant et l’abîmé ensemble ne dépassent pas la quantité sortie.')).toBeInTheDocument();
    expect(within(modale).getByRole('button', { name: 'Enregistrer le retour' })).toBeDisabled();
  });

  it('fiche d’un prêt rendu : retour, montant, signature, bon, logistique ; NL', async () => {
    liste = [RENDU];
    grandEcran();
    enveloppe('nl', <PretsPage />, '/prets?pret=21');
    const volet = await screen.findByRole('dialog');
    expect(await within(volet).findByText('Terugkeer van het materiaal')).toBeInTheDocument();
    expect(within(volet).getByText('S1 : Volledig, S2 : Beschadigd · 150,00 €')).toBeInTheDocument();
    expect(within(volet).getByText(euros(20000))).toBeInTheDocument();
    expect(within(volet).getByText(/Ondertekend door Ada Agent/)).toBeInTheDocument();
    expect(within(volet).getByRole('button', { name: /Uitleen- en terugkeerbon \(PDF\)/ })).toBeInTheDocument();
    expect(within(volet).getByText('Logistiek: AA-DI-2026-00050')).toBeInTheDocument();
    expect(within(volet).getByText(/facturatie/)).toBeInTheDocument();
  });

  it('le demandeur voit sa fiche et la photo du retour, sans les boutons de remise, de retour, d’ajout ni de suppression de photo', async () => {
    rolesCourants = ['agent'];
    liste = [{ ...REMIS, peut_rendre: 0, peut_photo: 0, photos: [{ id: 7, article_id: null, type: 'image/png', octets: 10, created_at: '2099-01-01 10:00:00' }] }];
    grandEcran();
    enveloppe('fr', <PretsPage />, '/prets?pret=21');
    const volet = await screen.findByRole('dialog');
    expect(await within(volet).findByText('Remise du matériel')).toBeInTheDocument();
    expect(within(volet).queryByRole('button', { name: 'Enregistrer le retour' })).toBeNull();
    expect(within(volet).queryByRole('button', { name: 'Ajouter une photo' })).toBeNull();
    expect(within(volet).queryByRole('button', { name: 'Faire signer' })).toBeNull();
    expect(within(volet).getByText('Photos du retour')).toBeInTheDocument();
    expect(within(volet).queryByRole('button', { name: 'Supprimer la photo' })).toBeNull();
  });
});

describe('barème d’un article (MAT-05)', () => {
  it('montants saisis en euros, envoyés en centimes', async () => {
    grandEcran();
    enveloppe('fr', <MaterielPage />, '/materiel');
    fireEvent.click(await screen.findByRole('button', { name: 'Ajouter un article' }));
    const modale = await screen.findByRole('dialog');
    fireEvent.change(within(modale).getByLabelText('Code'), { target: { value: 'TB-01' } });
    fireEvent.change(within(modale).getByLabelText('Nom en français'), { target: { value: 'Table' } });
    fireEvent.change(within(modale).getByLabelText('Nom en néerlandais'), { target: { value: 'Tafel' } });
    fireEvent.change(within(modale).getByLabelText('Quantité totale'), { target: { value: '10' } });
    fireEvent.change(within(modale).getByLabelText(/^Montant d’un manque/), { target: { value: '60,50' } });
    fireEvent.blur(within(modale).getByLabelText(/^Montant d’un manque/));
    fireEvent.click(within(modale).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/materiel')).toBe(true));
    const corps = appels.find((a) => a.method === 'POST' && a.url === '/api/materiel')!.body!;
    expect([corps.bareme_manque_cents, corps.bareme_degat_cents]).toEqual([6050, null]);
    // La fiche de l'article dit son barème.
    expect(await screen.findByText('Manque 60,50 €')).toBeInTheDocument();
  });

  it('assistant : bon, remise et retour en FR et NL ; « abîmé » seul reste aux demandes ; rien si le module est éteint', () => {
    for (const [q, key] of [
      ['où est mon bon de prêt ?', 'chat.intent.bon_pret'],
      ['waar is mijn uitleenbon?', 'chat.intent.bon_pret'],
      ['comment remettre le matériel ?', 'chat.intent.remise_pret'],
      ['materiaal afgeven', 'chat.intent.remise_pret'],
      ['retour du matériel manquant', 'chat.intent.retour_pret'],
      ['ontbrekend materiaal', 'chat.intent.retour_pret'],
    ] as const) {
      const r = answer(q);
      expect(r.key, q).toBe(key);
      expect(r.route, q).toBe('/prets');
    }
    expect(answer('chaise abîmée au local 12').key).not.toMatch(/pret/);
    expect(answer('bon de prêt', (m) => m !== 'materiel').key).not.toMatch(/pret/);
  });
});
