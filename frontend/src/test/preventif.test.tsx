/**
 * 0.36.0 (étapes 28 et 29, point 1 ; PRE-01, PRE-03) : écran « Préventif ».
 *   - Menu (service technique, module Préventif), aide, assistant, mots de « Trouver un écran ».
 *   - Liste par échéance : date de la fiche, référence, titre et catégorie, lieu ou équipement, fréquence lisible, qui,
 *     priorité, état ; filtres bâtiment et état envoyés au serveur ; export et impression.
 *   - Fiche d'un plan : quoi, où, quand, qui, liste de contrôle ; suspension, reprise, annulation motivée, remise en
 *     route pour qui gère le préventif ; lecture seule pour qui traite les demandes sans gérer le préventif.
 *   - Rien pour un demandeur ; téléphone : le titre en premier ; FR et NL ; sans violation axe-core ; réponse inattendue.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';

let rolesCourants = ['gestionnaire'];
vi.mock('../contexts/AuthContext', () => {
  const entite = { id: 1, code: 'AA', nom_fr: 'Administration fictive', nom_nl: 'Fictief bestuur' };
  return {
    useAuth: () => ({
      user: { id: 3, email: 'g@exemple.test', first_name: 'Gil', last_name: 'Gestion', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'complet' },
      loading: false, isAdmin: false, login: async () => {}, logout: async () => {}, refresh: async () => {}, savePreferences: async () => {},
      setEntite: async () => {}, nouveautesLues: async () => {}, entite, roles: rolesCourants,
    }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});
import PreventifPage from '../pages/PreventifPage';
import { libelleFrequence, type PlanPreventif } from '../preventif';
import { ECRANS, JOURNEY, SCREEN_WORDS } from '../kit/kit-config';
import { ROUTE_MODULE } from '../moduleMap';
import { topicForPath } from '../help';
import { accesEcran } from '../components/Chatbot';
import { translations } from '../i18n';

const ROLES = [
  { code: 'gestionnaire', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['demandes:traiter', 'preventif:gerer', 'demandes:creer'] },
  { code: 'chef', portee: 'entite', defaut: false, label_fr: 'C', label_nl: 'C', description_fr: 'd', description_nl: 'd', permissions: ['demandes:traiter', 'demandes:creer'] },
  { code: 'agent', portee: 'entite', defaut: true, label_fr: 'A', label_nl: 'A', description_fr: 'd', description_nl: 'd', permissions: ['demandes:creer'] },
];
const commun = {
  entite_id: 1, consignes: null, duree_estimee_min: null, declencheur: 'calendrier', base_calcul: 'prevue', motif_annulation: null, lieu_nature: 'local',
  created_at: '2026-12-18 09:00:00', updated_at: '2026-12-18 09:00:00', corps_metier_id: null, corps_metier_code: null, corps_metier_libelle_fr: null,
  corps_metier_libelle_nl: null, prestataire_id: null, prestataire_nom: null, equipement_id: null, equipement_code: null, equipement_nom_fr: null, equipement_nom_nl: null,
} as const;
const PLANS: PlanPreventif[] = [
  { ...commun, id: 7, reference: 'PP-0002', lieu_id: 12, batiment_id: 5, titre: 'Contrôle des extincteurs', categorie_id: 31, categorie_code: 'extincteur',
    categorie_libelle_fr: 'Extincteur', categorie_libelle_nl: 'Brandblusser', priorite: 'P2', corps_metier_id: 4, corps_metier_code: 'securite',
    corps_metier_libelle_fr: 'Sécurité', corps_metier_libelle_nl: 'Veiligheid', frequence_nombre: 6, frequence_unite: 'mois', prochaine_echeance: '2027-01-15',
    delai_generation_jours: 14, generation_le: '2027-01-01', etat: 'actif', lieu_code: 'PV-B', lieu_nom_fr: 'Bibliothèque', lieu_nom_nl: 'Bibliotheek', lieu_nature: 'batiment' },
  { ...commun, id: 6, reference: 'PP-0001', lieu_id: 4, batiment_id: 2, equipement_id: 9, equipement_code: 'CH-PV', equipement_nom_fr: 'Chaudière', equipement_nom_nl: 'Ketel',
    titre: 'Entretien annuel de la chaudière', categorie_id: 30, categorie_code: 'ventilation', categorie_libelle_fr: 'Ventilation', categorie_libelle_nl: 'Ventilatie',
    priorite: 'P3', prestataire_id: 3, prestataire_nom: 'Chauffage Dupont', frequence_nombre: 1, frequence_unite: 'annee', prochaine_echeance: '2027-03-01',
    delai_generation_jours: 14, generation_le: '2027-02-15', etat: 'suspendu', lieu_code: 'PV-A-0-01', lieu_nom_fr: 'Chaufferie', lieu_nom_nl: 'Stookplaats' },
];
const FICHE = { ...PLANS[1], consignes: 'Prévenir la conciergerie la veille.', duree_estimee_min: 120,
  derniere_fiche: { id: 41, numero: 'AA-DI-2026-00041', etat: 'qualifiee', echeance: '2026-03-01', realisee_le: null }, points: [
  { id: 1, ordre: 1, libelle: 'Brûleur nettoyé', type: 'case', unite: null, valeur_min: null, valeur_max: null },
  { id: 2, ordre: 2, libelle: 'Pression du circuit', type: 'mesure', unite: 'bar', valeur_min: 1, valeur_max: 2.5 },
  { id: 3, ordre: 3, libelle: 'Évacuation des fumées', type: 'conformite', unite: null, valeur_min: null, valeur_max: null },
] };
const BATIMENTS = [{ id: 2, code: 'PV-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', is_active: 1 }, { id: 5, code: 'PV-B', nom_fr: 'Bibliothèque', nom_nl: 'Bibliotheek', is_active: 1 }];

let appels: { url: string; method: string; body?: Record<string, unknown> }[] = [];
let listeRendue: unknown = PLANS;
beforeEach(() => {
  appels = [];
  rolesCourants = ['gestionnaire'];
  listeRendue = PLANS;
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    const body = init?.body && typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    appels.push({ url, method, body });
    const page = (data: unknown) => ({ data, meta: { envelope: 1 }, pagination: { total: Array.isArray(data) ? data.length : 0, limit: 200, offset: 0 } });
    const ok = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    const un = (data: unknown, status = 200) => ok({ data, meta: { envelope: 1 } }, status);
    if (url.startsWith('/api/roles')) return un(ROLES);
    if (url.startsWith('/api/modules')) return ok(page([{ code: 'preventif', actif: true }]));
    if (method === 'POST' && url === '/api/plans-preventifs/generation') return un({ creees: 2, numeros: ['AA-DI-2026-00050', 'AA-DI-2026-00051'] });
    if (method === 'POST' && url === '/api/plans-preventifs/7/generer') return un({ id: 52, numero: 'AA-DI-2026-00052', echeance: '2027-01-15' }, 201);
    if (method === 'POST' && url === '/api/plans-preventifs/6/generer') return ok({ error: 'PREVENTIF_SUSPENDU', code: 'PREVENTIF_SUSPENDU', message: 'Ce plan est suspendu : reprenez-le avant de créer sa fiche.' }, 409);
    if (url === '/api/plans-preventifs/7') return un({ ...PLANS[0], points: [], derniere_fiche: null });
    if (method === 'PUT' && url === '/api/plans-preventifs/6') return un({ ...FICHE, ...body });
    if (method === 'DELETE' && url === '/api/plans-preventifs/6') return un({ ...FICHE, etat: 'annule', motif_annulation: body?.motif });
    if (url === '/api/plans-preventifs/6') return un(FICHE);
    if (url.startsWith('/api/plans-preventifs')) return ok(page(listeRendue));
    if (url.startsWith('/api/lieux?')) return ok(page(BATIMENTS));
    return un([]);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/preventif') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);
const ecran = (mobile = false) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: mobile ? /max-width/.test(q) : /min-width/.test(q), media: q, onchange: null,
  addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };
const violations = async (el: Element) => (await axe.run(el, AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);
const t = (lang: 'fr' | 'nl') => (k: string) => (translations as Record<string, Record<string, string>>)[k]?.[lang] ?? k;

describe('règles de l’interface', () => {
  it('menu, module, aide, assistant, mots : « Préventif » pour le service technique, module Préventif', () => {
    const e = ECRANS.find((x) => x.key === '/preventif');
    expect(e?.acces).toEqual({ permission: 'demandes:traiter', module: 'preventif' });
    expect(e?.theme).toBe('g-service-technique');
    expect(JOURNEY.find((j) => j.paths.includes('/planning'))?.paths).toContain('/preventif');
    expect(ROUTE_MODULE['/preventif']).toBe('preventif');
    expect(topicForPath('/preventif')?.id).toBe('preventif');
    expect(accesEcran('/preventif')).toEqual({ permission: 'demandes:traiter', module: 'preventif' });
    expect(SCREEN_WORDS['/preventif']).toMatch(/preventif/);
  });

  it('fréquence lisible en FR et NL', () => {
    expect(libelleFrequence(t('fr'), 1, 'annee')).toBe('Tous les ans');
    expect(libelleFrequence(t('fr'), 6, 'mois')).toBe('Tous les 6 mois');
    expect(libelleFrequence(t('fr'), 2, 'semaine')).toBe('Toutes les 2 semaines');
    expect(libelleFrequence(t('fr'), 1, 'jour')).toBe('Tous les jours');
    expect(libelleFrequence(t('nl'), 6, 'mois')).toBe('Om de 6 maanden');
    expect(libelleFrequence(t('nl'), 1, 'annee')).toBe('Elk jaar');
  });
});

describe('écran « Préventif »', () => {
  it('liste par échéance avec la date de la fiche, la fréquence et qui ; filtres envoyés ; sans violation axe-core', async () => {
    ecran();
    const { container } = enveloppe('fr', <PreventifPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Préventif' })).toBeInTheDocument();
    expect(await screen.findByText('Contrôle des extincteurs')).toBeInTheDocument();
    expect(screen.getByText('15/01/2027')).toBeInTheDocument();
    expect(screen.getByText('Fiche le 01/01/2027')).toBeInTheDocument();
    expect(screen.getByText('Tous les 6 mois')).toBeInTheDocument();
    expect(screen.getByText('Sécurité')).toBeInTheDocument();
    expect(screen.getByText('CH-PV · Chaudière (PV-A-0-01 · Chaufferie)')).toBeInTheDocument();
    expect(screen.getByText('Chauffage Dupont')).toBeInTheDocument();
    expect(screen.getByText('Suspendu')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Exporter/ })).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'État' }));
    fireEvent.click(await screen.findByTitle('Suspendu'));
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/plans-preventifs?') && a.url.includes('etat=suspendu'))).toBe(true));
    expect(await violations(container)).toEqual([]);
  });

  it('fiche : quoi, où, quand, qui, liste de contrôle ; reprise ; annulation avec motif', async () => {
    ecran();
    enveloppe('fr', <PreventifPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Voir le plan · PP-0001' }));
    const fiche = await screen.findByRole('dialog');
    expect(await within(fiche).findByText('Prévenir la conciergerie la veille.')).toBeInTheDocument();
    expect(within(fiche).getByText('Tous les ans')).toBeInTheDocument();
    expect(within(fiche).getByText('Prochaine échéance : 01/03/2027')).toBeInTheDocument();
    expect(within(fiche).getByText('Liste de contrôle (3)')).toBeInTheDocument();
    expect(within(fiche).getByText('2. Pression du circuit')).toBeInTheDocument();
    expect(within(fiche).getByText(/Mesure · bar · min 1 · max 2.5/)).toBeInTheDocument();
    fireEvent.click(within(fiche).getByRole('button', { name: /Reprendre/ }));
    await waitFor(() => expect(appels.some((a) => a.method === 'PUT' && a.body?.etat === 'actif')).toBe(true));
    fireEvent.click(within(fiche).getByRole('button', { name: /Annuler le plan/ }));
    const modale = (await screen.findAllByRole('dialog')).find((d) => d.textContent?.includes('Motif'))!;
    fireEvent.change(within(modale).getByLabelText(/Motif/), { target: { value: 'Chaudière remplacée' } });
    fireEvent.click(within(modale).getByRole('button', { name: 'Annuler le plan' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'DELETE' && a.body?.motif === 'Chaudière remplacée')).toBe(true));
  });

  it('génération (point 2) : « Lancer la génération » ; « Créer la fiche maintenant » ; dernière fiche liée', async () => {
    ecran();
    enveloppe('fr', <PreventifPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Lancer la génération/ }));
    expect(await screen.findByText('2 fiches créées : AA-DI-2026-00050, AA-DI-2026-00051.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Voir le plan · PP-0001' }));
    let fiche = await screen.findByRole('dialog');
    const lien = await within(fiche).findByRole('link', { name: 'AA-DI-2026-00041' });
    expect(lien).toHaveAttribute('href', '/demandes-entite?demande=41');
    expect(within(fiche).getByText(/Dernière fiche/)).toBeInTheDocument();
    // D3 de la recette de la 0.36.0 : l'état se dit avec le mot du service, pas celui du demandeur (« Prise en charge »).
    expect(within(fiche).getByText('Qualifiée')).toBeInTheDocument();
    expect(within(fiche).queryByRole('button', { name: /Créer la fiche maintenant/ })).toBeNull();
    cleanup();
    enveloppe('fr', <PreventifPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Voir le plan · PP-0002' }));
    fiche = await screen.findByRole('dialog');
    expect(await within(fiche).findByText('Aucune fiche créée pour l’instant.')).toBeInTheDocument();
    fireEvent.click(within(fiche).getByRole('button', { name: /Créer la fiche maintenant/ }));
    expect(await screen.findByText('Fiche AA-DI-2026-00052 créée pour l’échéance du 15/01/2027.')).toBeInTheDocument();
    expect(appels.some((a) => a.method === 'POST' && a.url === '/api/plans-preventifs/7/generer')).toBe(true);
  });

  it('lecture seule pour qui traite les demandes sans gérer le préventif ; rien pour un demandeur', async () => {
    rolesCourants = ['chef'];
    ecran();
    const { unmount } = enveloppe('fr', <PreventifPage />);
    await screen.findByText('Contrôle des extincteurs');
    expect(screen.queryByRole('button', { name: /Lancer la génération/ })).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Voir le plan · PP-0001' }));
    const fiche = await screen.findByRole('dialog');
    await within(fiche).findByText('Liste de contrôle (3)');
    expect(within(fiche).queryByRole('button', { name: /Reprendre|Suspendre|Annuler le plan|Créer la fiche maintenant/ })).toBeNull();
    unmount();
    rolesCourants = ['agent'];
    resetRolesCache();
    appels = [];
    const { container } = enveloppe('fr', <PreventifPage />);
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/roles'))).toBe(true));
    expect(container.textContent).toBe('');
    expect(appels.some((a) => a.url.startsWith('/api/plans-preventifs'))).toBe(false);
  });

  it('téléphone : le titre en premier ; NL', async () => {
    ecran(true);
    enveloppe('nl', <PreventifPage />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Preventief' })).toBeInTheDocument();
    await screen.findByText('Contrôle des extincteurs');
    const entetes = Array.from(screen.getByRole('table').querySelectorAll('thead th')).map((c) => c.textContent?.trim()).filter(Boolean);
    expect(entetes[0]).toBe('Titel');
    expect(screen.getByText('Om de 6 maanden')).toBeInTheDocument();
  });

  it('réponse inattendue du serveur : l’écran ne tombe pas', async () => {
    listeRendue = { pas: 'une liste' };
    ecran();
    enveloppe('fr', <PreventifPage />);
    expect(await screen.findByText('Aucun plan préventif pour ces filtres.')).toBeInTheDocument();
  });
});
