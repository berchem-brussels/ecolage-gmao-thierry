/**
 * 0.36.0 (étapes 28 et 29, point 4 ; PRE-06, PRE-01) : création guidée d'un plan préventif.
 *   - « Nouveau plan » (qui gère le préventif) : Quoi (titre, catégorie précise, priorité, durée, consignes, liste de
 *     contrôle : ajouter, monter, retirer ; unité et bornes pour une mesure), Où (équipement ou lieu), Quand (fréquence,
 *     première échéance, base, délai, phrase en clair), Qui (corps de métier ou entreprise), récapitulatif, « Créer ».
 *   - Une étape incomplète ne passe pas (messages sous les champs) ; erreur du serveur montrée.
 *   - « Modifier » : même assistant sans « Où » ; PUT avec les champs et la liste.
 *   - Fiche d'un équipement : « Créer un plan préventif » ouvre l'assistant avec l'équipement choisi.
 *   - FR et NL ; sans violation axe-core ; téléphone : étapes l'une sous l'autre.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
import PreventifPage from '../pages/PreventifPage';
import AssistantPlanPreventif from '../components/AssistantPlanPreventif';
import { BoutonPlanEquipement } from '../components/AssistantPlanPreventif';

const ROLES = [{ code: 'gestionnaire', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd',
  permissions: ['demandes:traiter', 'preventif:gerer', 'lieux:lire'] }];
const ARBRE = { domaines: [{ id: 10, code: 'chauffage', libelle_fr: 'Chauffage', libelle_nl: 'Verwarming', is_active: 1, natures: [
  { id: 11, code: 'radiateur', libelle_fr: 'Radiateur', libelle_nl: 'Radiator', is_active: 1 },
  { id: 12, code: 'ventilation', libelle_fr: 'Ventilation', libelle_nl: 'Ventilatie', is_active: 1 },
] }] };
const EQUIPEMENTS = [{ id: 9, code: 'CH-PV', nom_fr: 'Chaudière', nom_nl: 'Ketel', lieu_id: 4, lieu_code: 'PV-A-0-01', lieu_nom_fr: 'Chaufferie', lieu_nom_nl: 'Stookplaats', is_active: 1 }];
const LIEUX = [{ id: 2, code: 'PV-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', nature: 'batiment', is_active: 1 }, { id: 1, code: 'PV', nom_fr: 'Site', nom_nl: 'Site', nature: 'site', is_active: 1 }];
const CORPS = [{ id: 4, code: 'chauffage', libelle_fr: 'Chauffage', libelle_nl: 'Verwarming', is_active: 1 }];
const PRESTATAIRES = [{ id: 3, nom: 'Chauffage Dupont', is_active: 1 }];
const PLAN = {
  id: 6, entite_id: 1, reference: 'PP-0001', lieu_id: 4, batiment_id: 2, equipement_id: 9, titre: 'Entretien annuel', consignes: 'Prévenir la conciergerie.',
  categorie_id: 12, priorite: 'P3', duree_estimee_min: 120, corps_metier_id: null, prestataire_id: 3, declencheur: 'calendrier', frequence_nombre: 1,
  frequence_unite: 'annee', base_calcul: 'prevue', prochaine_echeance: '2027-03-01', delai_generation_jours: 14, generation_le: '2027-02-15', etat: 'actif',
  motif_annulation: null, lieu_code: 'PV-A-0-01', lieu_nom_fr: 'Chaufferie', lieu_nom_nl: 'Stookplaats', lieu_nature: 'local', equipement_code: 'CH-PV',
  equipement_nom_fr: 'Chaudière', equipement_nom_nl: 'Ketel', categorie_code: 'ventilation', categorie_libelle_fr: 'Ventilation', categorie_libelle_nl: 'Ventilatie',
  corps_metier_code: null, corps_metier_libelle_fr: null, corps_metier_libelle_nl: null, prestataire_nom: 'Chauffage Dupont', created_at: '', updated_at: '',
  points: [{ id: 1, ordre: 1, libelle: 'Brûleur nettoyé', type: 'case', unite: null, valeur_min: null, valeur_max: null }], derniere_fiche: null,
};

let appels: { url: string; method: string; body?: Record<string, unknown> }[] = [];
let refusCreation = false;
beforeEach(() => {
  appels = [];
  refusCreation = false;
  resetRolesCache();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-20T10:00:00+01:00'));
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    const body = init?.body && typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    appels.push({ url, method, body });
    const ok = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    const un = (data: unknown, status = 200) => ok({ data, meta: { envelope: 1 } }, status);
    const page = (data: unknown[]) => ok({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    if (url.startsWith('/api/roles')) return un(ROLES);
    if (url.startsWith('/api/modules')) return page([{ code: 'preventif', actif: true }]);
    if (url.startsWith('/api/categories/arbre')) return un(ARBRE);
    if (url.startsWith('/api/equipements')) return page(EQUIPEMENTS);
    if (url.startsWith('/api/lieux')) return page(LIEUX);
    if (url.startsWith('/api/listes-valeurs')) return page(CORPS);
    if (url.startsWith('/api/prestataires')) return page(PRESTATAIRES);
    if (method === 'POST' && url === '/api/plans-preventifs') {
      if (refusCreation) return ok({ error: 'PREVENTIF_ECHEANCE_PASSEE', code: 'PREVENTIF_ECHEANCE_PASSEE', message: 'La prochaine échéance doit être aujourd’hui ou plus tard.' }, 409);
      return un({ ...PLAN, id: 8, reference: 'PP-0002', ...body }, 201);
    }
    if (method === 'PUT' && url === '/api/plans-preventifs/6') return un({ ...PLAN, ...body });
    if (url === '/api/plans-preventifs/6') return un(PLAN);
    if (url.startsWith('/api/plans-preventifs')) return page([]);
    return un([]);
  }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/preventif') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);
const ecran = (mobile = false) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: mobile ? /max-width/.test(q) : /min-width/.test(q), media: q, onchange: null,
  addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };
const violations = async (el: Element) => (await axe.run(el, AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);
const choisir = async (volet: HTMLElement, nom: string, titre: string, tape?: string) => {
  const champ = within(volet).getByRole('combobox', { name: nom });
  fireEvent.mouseDown(champ);
  if (tape) fireEvent.change(champ, { target: { value: tape } });
  const options = await screen.findAllByTitle(titre);
  fireEvent.click(options[options.length - 1]);
};
const etape = (volet: HTMLElement) => volet.querySelector('.ant-steps-item-process .ant-steps-item-title')?.textContent;
const suivant = async (volet: HTMLElement, attendue: string, bouton = 'Suivant') => {
  fireEvent.click(within(volet).getByRole('button', { name: bouton }));
  await waitFor(() => expect(etape(volet)).toBe(attendue));
};
const date = async (champ: HTMLInputElement, valeur: string) => {
  await act(async () => { fireEvent.mouseDown(champ); fireEvent.click(champ); champ.focus(); fireEvent.change(champ, { target: { value: valeur } }); });
  await act(async () => { fireEvent.keyDown(champ, { key: 'Enter' }); champ.blur(); fireEvent.blur(champ); });
};

describe('création guidée', () => {
  it('quatre étapes, récapitulatif, POST complet ; une étape incomplète ne passe pas ; sans violation axe-core', async () => {
    ecran();
    enveloppe('fr', <PreventifPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Nouveau plan/ }));
    const volet = await screen.findByRole('dialog');
    expect(within(volet).getByText('Quoi')).toBeInTheDocument();
    fireEvent.click(within(volet).getByRole('button', { name: 'Suivant' }));
    expect(await within(volet).findAllByText('Ce champ est obligatoire.')).not.toHaveLength(0);
    fireEvent.change(within(volet).getByLabelText('Titre'), { target: { value: 'Entretien de la chaudière' } });
    await choisir(volet, 'Catégorie', 'Ventilation', 'Ventil');
    fireEvent.change(within(volet).getByLabelText('Durée estimée (minutes)'), { target: { value: '90' } });
    fireEvent.change(within(volet).getByLabelText('Consignes'), { target: { value: 'Couper le gaz.' } });
    fireEvent.click(within(volet).getByRole('button', { name: /Ajouter un point/ }));
    fireEvent.change(within(volet).getByLabelText('Point 1'), { target: { value: 'Brûleur nettoyé' } });
    fireEvent.click(within(volet).getByRole('button', { name: /Ajouter un point/ }));
    fireEvent.change(within(volet).getByLabelText('Point 2'), { target: { value: 'Pression' } });
    await choisir(volet, 'Type du point 2', 'Mesure');
    fireEvent.change(await within(volet).findByLabelText('Unité du point 2'), { target: { value: 'bar' } });
    fireEvent.change(within(volet).getByLabelText('Minimum du point 2'), { target: { value: '1' } });
    fireEvent.change(within(volet).getByLabelText('Maximum du point 2'), { target: { value: '2.5' } });
    fireEvent.click(within(volet).getByRole('button', { name: 'Monter le point 2' }));
    expect((within(volet).getByLabelText('Point 1') as HTMLInputElement).value).toBe('Pression');
    await suivant(volet, 'Où');
    await choisir(volet, 'Équipement', 'CH-PV · Chaudière (PV-A-0-01 · Chaufferie)');
    await suivant(volet, 'Quand');
    fireEvent.change(within(volet).getByLabelText('Tous les'), { target: { value: '6' } });
    await choisir(volet, 'Unité de la fréquence', 'mois');
    await date(within(volet).getByLabelText('Première échéance') as HTMLInputElement, '15/01/2027');
    expect(await within(volet).findByText('Fiche créée le 01/01/2027 pour l’échéance du 15/01/2027.')).toBeInTheDocument();
    await suivant(volet, 'Qui');
    fireEvent.click(within(volet).getByLabelText('Une entreprise extérieure'));
    await choisir(volet, 'Entreprise', 'Chauffage Dupont');
    await suivant(volet, 'Récapitulatif');
    expect(within(volet).getByText(/^Suivante comptée depuis/)).toBeInTheDocument(); // D5 de la recette de la 0.36.0
    const recap = volet.querySelector('.ant-descriptions') as HTMLElement;
    expect(within(recap).getByText('Tous les 6 mois')).toBeInTheDocument();
    expect(within(recap).getByText('CH-PV · Chaudière (PV-A-0-01 · Chaufferie)')).toBeInTheDocument();
    expect(await violations(volet)).toEqual([]);
    fireEvent.click(within(volet).getByRole('button', { name: 'Créer le plan' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST' && a.url === '/api/plans-preventifs')).toBe(true));
    const corps = appels.find((a) => a.method === 'POST' && a.url === '/api/plans-preventifs')!.body!;
    expect(corps).toEqual({
      equipement_id: 9, titre: 'Entretien de la chaudière', categorie_id: 12, priorite: 'P3', duree_estimee_min: 90, consignes: 'Couper le gaz.',
      points: [{ libelle: 'Pression', type: 'mesure', unite: 'bar', valeur_min: 1, valeur_max: 2.5 }, { libelle: 'Brûleur nettoyé', type: 'case', unite: null, valeur_min: null, valeur_max: null }],
      frequence_nombre: 6, frequence_unite: 'mois', prochaine_echeance: '2027-01-15', base_calcul: 'prevue', delai_generation_jours: 14,
      prestataire_id: 3, corps_metier_id: null,
    });
    expect(await screen.findByText('Plan PP-0002 créé.')).toBeInTheDocument();
  });

  it('lieu plutôt qu’équipement (pas de site) ; corps de métier ; erreur du serveur montrée ; NL', async () => {
    ecran();
    refusCreation = true;
    enveloppe('nl', <AssistantPlanPreventif onClose={() => {}} onDone={() => {}} />);
    const volet = await screen.findByRole('dialog');
    fireEvent.change(within(volet).getByLabelText('Titel'), { target: { value: 'Controle' } });
    await choisir(volet, 'Categorie', 'Radiator', 'Radia');
    await suivant(volet, 'Waar', 'Volgende');
    fireEvent.click(within(volet).getByLabelText('Een plaats'));
    fireEvent.mouseDown(within(volet).getByRole('combobox', { name: 'Plaats' }));
    expect(await screen.findByTitle('PV-A · Gemeentehuis')).toBeInTheDocument();
    expect(screen.queryByTitle('PV · Site')).toBeNull();
    fireEvent.click(screen.getByTitle('PV-A · Gemeentehuis'));
    await suivant(volet, 'Wanneer', 'Volgende');
    await date(within(volet).getByLabelText('Eerste vervaldag') as HTMLInputElement, '15/01/2027');
    await suivant(volet, 'Wie', 'Volgende');
    await choisir(volet, 'Vakgebied', 'Verwarming');
    await suivant(volet, 'Overzicht', 'Volgende');
    fireEvent.click(within(volet).getByRole('button', { name: 'Het plan aanmaken' }));
    await waitFor(() => expect(appels.find((a) => a.method === 'POST')?.body).toMatchObject({ lieu_id: 2, corps_metier_id: 4, prestataire_id: null }));
    expect(await screen.findByText('La prochaine échéance doit être aujourd’hui ou plus tard.')).toBeInTheDocument();
  });
});

describe('modification et fiche d’équipement', () => {
  it('« Modifier » : sans « Où », valeurs reprises, PUT', async () => {
    ecran();
    const fait = vi.fn();
    enveloppe('fr', <AssistantPlanPreventif plan={PLAN as never} onClose={() => {}} onDone={fait} />);
    const volet = await screen.findByRole('dialog');
    expect(within(volet).queryByText('Où')).toBeNull();
    expect((within(volet).getByLabelText('Titre') as HTMLInputElement).value).toBe('Entretien annuel');
    fireEvent.change(within(volet).getByLabelText('Titre'), { target: { value: 'Entretien et ramonage' } });
    await suivant(volet, 'Quand');
    await suivant(volet, 'Qui');
    await suivant(volet, 'Récapitulatif');
    fireEvent.click(within(volet).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'PUT')).toBe(true));
    const corps = appels.find((a) => a.method === 'PUT')!.body!;
    expect(corps.titre).toBe('Entretien et ramonage');
    expect(corps).not.toHaveProperty('equipement_id');
    expect(corps).not.toHaveProperty('lieu_id');
    expect(corps.prestataire_id).toBe(3);
    expect(corps.points).toEqual([{ libelle: 'Brûleur nettoyé', type: 'case', unite: null, valeur_min: null, valeur_max: null }]);
    await waitFor(() => expect(fait).toHaveBeenCalled());
  });

  it('fiche d’un équipement : « Créer un plan préventif » ouvre l’assistant avec l’équipement ; téléphone vertical', async () => {
    ecran(true);
    enveloppe('fr', <BoutonPlanEquipement equipementId={9} />, '/equipements');
    fireEvent.click(await screen.findByRole('button', { name: /Créer un plan préventif/ }));
    const volet = await screen.findByRole('dialog');
    expect(volet.querySelector('.ant-steps-vertical')).not.toBeNull();
    fireEvent.change(within(volet).getByLabelText('Titre'), { target: { value: 'Entretien' } });
    await choisir(volet, 'Catégorie', 'Ventilation', 'Ventil');
    await suivant(volet, 'Où');
    expect(await within(volet).findByText('CH-PV · Chaudière (PV-A-0-01 · Chaufferie)')).toBeInTheDocument();
  });
});
