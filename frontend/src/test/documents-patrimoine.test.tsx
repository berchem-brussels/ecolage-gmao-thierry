/**
 * 0.35.0 (étape 27, point 4 ; PAT-03, PAT-01, REF-05 ; DV-242) : documents versionnés d'un bâtiment (fiche du bâtiment,
 * écran Patrimoine) et d'un équipement (volet de l'équipement). Validité lisible (valable, à renouveler, échu), version en
 * cours et versions précédentes téléchargeables, ajout avec un premier fichier, nouvelle version avec sa date, retrait
 * avec motif ; lecture seule pour l'ouvrier ; rien pour un agent ; sans violation axe-core ; FR et NL.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
import DocumentsPatrimoine, { cheminVersion, fichierVersion } from '../components/DocumentsPatrimoine';
import PatrimoinePage from '../pages/PatrimoinePage';

const ROLES = [
  { code: 'gestionnaire', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'lieux:gerer', 'demandes:traiter', 'demandes:entite'] },
  { code: 'ouvrier', portee: 'entite', defaut: false, label_fr: 'O', label_nl: 'O', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'interventions:realiser'] },
  { code: 'agent', portee: 'entite', defaut: true, label_fr: 'A', label_nl: 'A', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'demandes:creer'] },
];
const CATS = [
  { id: 81, liste: 'categorie_document_patrimoine', code: 'attestation', libelle_fr: 'Attestation', libelle_nl: 'Attest', is_active: 1, ordre: 20 },
  { id: 82, liste: 'categorie_document_patrimoine', code: 'plan', libelle_fr: 'Plans', libelle_nl: 'Plannen', is_active: 1, ordre: 10 },
];
const V = (id: number, numero: number, valide: string | null, type = 'application/pdf') => ({ id, numero, nom: `fichier-${numero}.pdf`, type, octets: 204800, valide_jusqu_au: valide, created_at: '2026-12-01 09:00:00' });
const DOCS = [
  { id: 5, entite_id: 1, reference: 'DOC-0005', lieu_id: 2, equipement_id: null, titre: 'Attestation d’entretien de la chaudière', categorie_id: 81, categorie_code: 'attestation',
    categorie_libelle_fr: 'Attestation', categorie_libelle_nl: 'Attest', alerte_jours: 30, is_active: 1, motif_desactivation: null, cible: 'batiment', cible_code: 'FB-A',
    cible_nom_fr: 'Maison communale', cible_nom_nl: 'Gemeentehuis', batiment_id: 2, version: V(51, 2, '2027-01-10'), versions: [V(51, 2, '2027-01-10'), V(50, 1, '2026-01-10')],
    valide_jusqu_au: '2027-01-10', validite: 'proche' },
  { id: 6, entite_id: 1, reference: 'DOC-0006', lieu_id: 2, equipement_id: null, titre: 'Certificat électrique', categorie_id: null, categorie_code: null,
    categorie_libelle_fr: null, categorie_libelle_nl: null, alerte_jours: 30, is_active: 1, motif_desactivation: null, cible: 'batiment', cible_code: 'FB-A',
    cible_nom_fr: 'Maison communale', cible_nom_nl: 'Gemeentehuis', batiment_id: 2, version: V(60, 1, '2026-11-30'), versions: [V(60, 1, '2026-11-30')],
    valide_jusqu_au: '2026-11-30', validite: 'echue' },
  { id: 7, entite_id: 1, reference: 'DOC-0007', lieu_id: 2, equipement_id: null, titre: 'Plans du rez-de-chaussée', categorie_id: 82, categorie_code: 'plan',
    categorie_libelle_fr: 'Plans', categorie_libelle_nl: 'Plannen', alerte_jours: 30, is_active: 1, motif_desactivation: null, cible: 'batiment', cible_code: 'FB-A',
    cible_nom_fr: 'Maison communale', cible_nom_nl: 'Gemeentehuis', batiment_id: 2, version: null, versions: [], valide_jusqu_au: null, validite: 'sans' },
];
const ARBRE = { racines: [{ id: 1, parent_id: null, nature: 'site', code: 'FB', nom_fr: 'Site', nom_nl: 'Site', is_active: 1, has_photo: 0, statut: 'en_service', surface_m2: null, enfants: [
  { id: 2, parent_id: 1, nature: 'batiment', code: 'FB-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', is_active: 1, has_photo: 0, statut: 'en_service', surface_m2: null, updated_at: 'x', enfants: [] }] }] };

let appels: { url: string; method: string; body?: Record<string, unknown>; fichier?: boolean }[] = [];
beforeEach(() => {
  appels = [];
  rolesCourants = ['gestionnaire'];
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: unknown }) => {
    const method = init?.method || 'GET';
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
    appels.push({ url, method, body, fichier: init?.body instanceof FormData });
    const page = (data: unknown[]) => ({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    const ok = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    const un = (data: unknown, status = 200) => ok({ data, meta: { envelope: 1 } }, status);
    if (url.startsWith('/api/roles')) return un(ROLES);
    if (url.startsWith('/api/modules')) return ok(page([{ code: 'patrimoine', actif: true }]));
    if (method === 'POST' && url === '/api/documents-patrimoine') return un({ ...DOCS[2], id: 8, reference: 'DOC-0008', titre: body?.titre }, 201);
    if (method === 'POST' && url.startsWith('/api/documents-patrimoine/')) return un({ ...DOCS[0] }, 201);
    if (method === 'DELETE' && url.startsWith('/api/documents-patrimoine/')) return un({ ...DOCS[1], is_active: 0, motif_desactivation: body?.motif });
    if (method === 'PUT' && url.startsWith('/api/documents-patrimoine/')) return un({ ...DOCS[0], ...body });
    if (url.startsWith('/api/documents-patrimoine')) return ok(page(rolesCourants.includes('agent') ? [] : DOCS));
    if (url.startsWith('/api/listes-valeurs') && url.includes('categorie_document_patrimoine')) return ok(page(CATS));
    if (url.startsWith('/api/listes-valeurs')) return ok(page([]));
    if (url === '/api/lieux/2/fiche-batiment') return un({ lieu_id: 2, code: 'FB-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', usages: [], annee_construction: null,
      chauffage: null, toiture: null, eclairage: null, ascenseurs: null, alarme: null });
    if (url.startsWith('/api/lieux/arbre')) return un(ARBRE);
    if (url.startsWith('/api/equipements')) return ok(page([]));
    if (url === '/api/lieux/2') return un({ ...ARBRE.racines[0].enfants[0], acces: null });
    return un([]);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);
const grandEcran = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: /min-width/.test(q), media: q, onchange: null, addListener: () => {}, removeListener: () => {},
  addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };
const violations = async (el: Element) => (await axe.run(el, AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);

describe('règles', () => {
  it('chemins : dépôt d’une version avec ou sans date, fichier d’une version', () => {
    expect(cheminVersion(5, '2027-03-31')).toBe('/documents-patrimoine/5/versions?valide_jusqu_au=2027-03-31');
    expect(cheminVersion(5, null)).toBe('/documents-patrimoine/5/versions');
    expect(fichierVersion(51)).toBe('/api/documents-patrimoine/versions/51/fichier');
  });
});

describe('documents d’un bâtiment (PAT-03)', () => {
  it('liste : référence, titre, catégorie, validité lisible, version en cours et précédentes ; sans violation axe-core', async () => {
    grandEcran();
    const { container } = enveloppe('fr', <DocumentsPatrimoine lieuId={2} actif canEdit />);
    expect(await screen.findByText('DOC-0005 · Attestation d’entretien de la chaudière')).toBeInTheDocument();
    expect(appels.some((a) => a.url === '/api/documents-patrimoine?lieu_id=2&inclure_inactifs=1&limit=200')).toBe(true);
    expect(screen.getByText('Attestation')).toBeInTheDocument();
    expect(screen.getByText('À renouveler : valable jusqu’au 10/01/2027')).toBeInTheDocument();
    expect(screen.getByText('Échu le 30/11/2026')).toBeInTheDocument();
    expect(screen.getByText('Aucun fichier déposé')).toBeInTheDocument();
    const lien = screen.getByRole('link', { name: /Version 2 en cours/ });
    expect(lien.getAttribute('href')).toBe('/api/documents-patrimoine/versions/51/fichier');
    fireEvent.click(screen.getByText('Versions précédentes (1)'));
    const ancienne = await screen.findByRole('link', { name: /^Version 1 \(/ });
    expect(ancienne.getAttribute('href')).toBe('/api/documents-patrimoine/versions/50/fichier');
    expect(screen.getAllByRole('button', { name: /Nouvelle version/ }).length).toBe(3);
    expect(await violations(container)).toEqual([]);
  });

  it('ajout : titre, catégorie, délai, premier fichier ; création puis dépôt de la version', async () => {
    grandEcran();
    enveloppe('fr', <DocumentsPatrimoine lieuId={2} actif canEdit />);
    fireEvent.click(await screen.findByRole('button', { name: /Ajouter un document/ }));
    const volet = await screen.findByRole('dialog');
    fireEvent.change(within(volet).getByLabelText('Titre'), { target: { value: 'Attestation PEB' } });
    const delai = within(volet).getByLabelText('Alerte avant la fin de validité (jours)') as HTMLInputElement;
    expect(delai.value).toBe('30');
    const fichier = new File(['%PDF-1.4'], 'peb.pdf', { type: 'application/pdf' });
    fireEvent.change(within(volet).getByLabelText('Fichier'), { target: { files: [fichier] } });
    expect(await violations(volet)).toEqual([]);
    await act(async () => { fireEvent.click(within(volet).getByRole('button', { name: 'Enregistrer' })); });
    await waitFor(() => expect(appels.some((a) => a.fichier)).toBe(true));
    const creation = appels.find((a) => a.method === 'POST' && a.url === '/api/documents-patrimoine')!;
    expect(creation.body).toEqual({ lieu_id: 2, titre: 'Attestation PEB', categorie_id: null, alerte_jours: 30 });
    expect(appels.find((a) => a.fichier)!.url).toBe('/api/documents-patrimoine/8/versions');
  });

  it('nouvelle version d’un document existant ; retrait avec motif', async () => {
    grandEcran();
    enveloppe('fr', <DocumentsPatrimoine lieuId={2} actif canEdit />);
    await screen.findByText('DOC-0006 · Certificat électrique');
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle version · DOC-0006' }));
    const volet = await screen.findByRole('dialog');
    fireEvent.change(within(volet).getByLabelText('Fichier'), { target: { files: [new File(['%PDF-1.4'], 'certificat.pdf', { type: 'application/pdf' })] } });
    await act(async () => { fireEvent.click(within(volet).getByRole('button', { name: 'Déposer' })); });
    await waitFor(() => expect(appels.some((a) => a.fichier && a.url === '/api/documents-patrimoine/6/versions')).toBe(true));
    cleanup();
    enveloppe('fr', <DocumentsPatrimoine lieuId={2} actif canEdit />);
    await screen.findByText('DOC-0006 · Certificat électrique');
    fireEvent.click(screen.getByRole('button', { name: 'Retirer · DOC-0006' }));
    const retrait = await screen.findByRole('dialog');
    fireEvent.change(within(retrait).getByLabelText('Motif du retrait'), { target: { value: 'Remplacé par le contrôle 2027' } });
    await act(async () => { fireEvent.click(within(retrait).getByRole('button', { name: 'Retirer' })); });
    await waitFor(() => expect(appels.find((a) => a.method === 'DELETE')).toBeTruthy());
    expect(appels.find((a) => a.method === 'DELETE')!).toMatchObject({ url: '/api/documents-patrimoine/6', body: { motif: 'Remplacé par le contrôle 2027' } });
  });

  it('ouvrier : lecture et téléchargement, aucun bouton de gestion ; NL', async () => {
    rolesCourants = ['ouvrier'];
    grandEcran();
    enveloppe('nl', <DocumentsPatrimoine lieuId={2} actif canEdit={false} />);
    expect(await screen.findByText('DOC-0006 · Certificat électrique')).toBeInTheDocument();
    expect(screen.getByText('Verlopen op 30/11/2026')).toBeInTheDocument();
    expect(appels.some((a) => a.url === '/api/documents-patrimoine?lieu_id=2&limit=200')).toBe(true);
    expect(screen.queryByRole('button', { name: /Document toevoegen/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Nieuwe versie/ })).toBeNull();
    expect(screen.getByRole('link', { name: /Versie 2/ })).toBeInTheDocument();
  });

  it('agent : rien n’est affiché ni demandé', async () => {
    rolesCourants = ['agent'];
    grandEcran();
    const { container } = enveloppe('fr', <div><span>avant</span><DocumentsPatrimoine lieuId={2} actif canEdit={false} /></div>);
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/roles'))).toBe(true));
    await new Promise((r) => setTimeout(r, 20));
    expect(container.textContent).toBe('avant');
    expect(appels.some((a) => a.url.startsWith('/api/documents-patrimoine'))).toBe(false);
  });

  it('réponse inattendue du serveur (lignes d’une autre forme) : aucune ligne, la page ne tombe pas', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const ok = (json: unknown) => ({ ok: true, status: 200, statusText: 'x', headers: new Headers(), json: async () => json });
      if (url.startsWith('/api/roles')) return ok({ data: ROLES, meta: { envelope: 1 } });
      return ok({ data: [{ id: 1, code: 'X' }], meta: { envelope: 1 }, pagination: { total: 1, limit: 200, offset: 0 } });
    }));
    grandEcran();
    enveloppe('fr', <DocumentsPatrimoine lieuId={2} actif canEdit />);
    expect(await screen.findByText(/Aucun document/)).toBeInTheDocument();
  });

  it('équipement : documents de l’équipement demandés', async () => {
    grandEcran();
    enveloppe('fr', <DocumentsPatrimoine equipementId={9} actif canEdit />);
    await screen.findByText('DOC-0005 · Attestation d’entretien de la chaudière');
    expect(appels.some((a) => a.url === '/api/documents-patrimoine?equipement_id=9&inclure_inactifs=1&limit=200')).toBe(true);
  });

  it('Patrimoine : les documents s’affichent sous la fiche d’un bâtiment choisi', async () => {
    grandEcran();
    enveloppe('fr', <PatrimoinePage />, '/patrimoine?lieu=2');
    expect(await screen.findByText('Documents du bâtiment')).toBeInTheDocument();
    expect(await screen.findByText('DOC-0007 · Plans du rez-de-chaussée')).toBeInTheDocument();
  });
});
