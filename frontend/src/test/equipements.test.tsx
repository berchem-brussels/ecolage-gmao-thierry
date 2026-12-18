/**
 * 0.35.0 (étape 27, point 1 ; REF-05, M-15) : écran « Équipements ». Liste en arbre (sous-équipement sous son
 * équipement), fiche en volet (lieu, équipement principal, sous-équipements, garantie), ajout (corps envoyé, lieu ou
 * parent), sous-équipement sans choix de lieu, modification sans lieu pour un sous-équipement ; l'agent ne voit ni
 * l'ajout ni la désactivation ; groupe « Équipements » de la recherche globale ; lien depuis le Patrimoine ; menu,
 * aide et module ; journal lisible ; sans violation axe-core ; FR et NL.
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
  const user = { id: 3, email: 'g@exemple.test', first_name: 'Gil', last_name: 'Gestion', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'complet' };
  return {
    useAuth: () => ({ user, loading: false, isAdmin: false, login: async () => {}, logout: async () => {}, refresh: async () => {}, savePreferences: async () => {},
      setEntite: async () => {}, nouveautesLues: async () => {}, entite, roles: rolesCourants }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});
import EquipementsPage from '../pages/EquipementsPage';
import RechercheGlobale from '../components/RechercheGlobale';
import { ECRANS, JOURNEY } from '../kit/kit-config';
import { ROUTE_MODULE } from '../moduleMap';
import { topicForPath } from '../help';
import { accesEcran } from '../components/Chatbot';
import { enArbre, ouEquipement } from '../equipements';
import EquipementPicker, { perimetre } from '../components/demandes/EquipementPicker';
import HistoriquePatrimoine from '../components/HistoriquePatrimoine';
import DemandesVoisines from '../components/demandes/DemandesVoisines';

const ROLES = [
  { code: 'gestionnaire', portee: 'entite', defaut: false, label_fr: 'G', label_nl: 'G', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'lieux:gerer', 'prestataires:lire', 'demandes:creer', 'demandes:entite'] },
  { code: 'agent', portee: 'entite', defaut: true, label_fr: 'A', label_nl: 'A', description_fr: 'd', description_nl: 'd', permissions: ['lieux:lire', 'demandes:creer'] },
];
const CHEMIN = [
  { id: 1, code: 'EQ', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', nature: 'site' },
  { id: 2, code: 'EQ-A', nom_fr: 'Hôtel communal', nom_nl: 'Gemeentehuis A', nature: 'batiment' },
  { id: 4, code: 'EQ-A-SS-01', nom_fr: 'Chaufferie', nom_nl: 'Stookplaats', nature: 'local' },
];
const base = {
  entite_id: 1, lieu_id: 4, categorie_id: 51, categorie_code: 'chauffage', categorie_libelle_fr: 'Chauffage', categorie_libelle_nl: 'Verwarming',
  marque: null, modele: null, numero_serie: null, mise_en_service: null, garantie_fin: null, fournisseur_id: null, fournisseur_nom: null, fournisseur_texte: null,
  criticite: 'moyenne', statut: 'en_service', has_photo: 0, photo_at: null, lieu_code: 'EQ-A-SS-01', lieu_nom_fr: 'Chaufferie', lieu_nom_nl: 'Stookplaats', lieu_nature: 'local',
  parent_code: null, parent_nom_fr: null, parent_nom_nl: null, nb_sous_equipements: 0, sous_garantie: null, chemin: CHEMIN,
  is_active: 1, motif_desactivation: null, is_demo: 0, created_at: 'x', updated_at: 'x',
};
const CH = { ...base, id: 10, parent_id: null, code: 'CH-01', nom_fr: 'Chaudière principale', nom_nl: 'Hoofdketel', marque: 'Viessmann', modele: 'Vitocrossal 300',
  numero_serie: 'VX-123456', mise_en_service: '2015-10-01', garantie_fin: '2099-12-31', sous_garantie: 1, fournisseur_id: 7, fournisseur_nom: 'Chauffage Dupont', criticite: 'haute', nb_sous_equipements: 1 };
const BR = { ...base, id: 11, parent_id: 10, code: 'CH-01-BR', nom_fr: 'Brûleur', nom_nl: 'Brander', parent_code: 'CH-01', parent_nom_fr: 'Chaudière principale', parent_nom_nl: 'Hoofdketel' };
const ASC = { ...base, id: 12, parent_id: null, code: 'ASC-01', nom_fr: 'Ascenseur', nom_nl: 'Lift', categorie_id: 52, categorie_libelle_fr: 'Ascenseur', categorie_libelle_nl: 'Lift',
  lieu_id: 2, lieu_code: 'EQ-A', lieu_nom_fr: 'Hôtel communal', lieu_nom_nl: 'Gemeentehuis A', lieu_nature: 'batiment', chemin: CHEMIN.slice(0, 2), statut: 'hors_service' };
const FICHE_CH = { ...CH, parents: [], sous_equipements: [BR] };
const FICHE_BR = { ...BR, parents: [{ id: 10, code: 'CH-01', nom_fr: 'Chaudière principale', nom_nl: 'Hoofdketel' }], sous_equipements: [] };
const ARBRE = { racines: [{ id: 1, parent_id: null, nature: 'site', code: 'EQ', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', is_active: 1, enfants: [
  { id: 2, parent_id: 1, nature: 'batiment', code: 'EQ-A', nom_fr: 'Hôtel communal', nom_nl: 'Gemeentehuis A', is_active: 1, enfants: [
    { id: 4, parent_id: 2, nature: 'local', code: 'EQ-A-SS-01', nom_fr: 'Chaufferie', nom_nl: 'Stookplaats', is_active: 1, enfants: [] }] }] }] };

const HIST = [
  { type: 'tache', date: '2099-01-15', tache_id: 70, demande_id: 40, numero: 'AA-DI-2026-00040', etat: 'a_faire', titre: 'Nettoyer le gicleur', lieu_code: 'EQ-A-SS-01',
    lieu_nom_fr: 'Chaufferie', lieu_nom_nl: 'Stookplaats', equipement_code: 'CH-01-BR', equipement_nom_fr: 'Brûleur', equipement_nom_nl: 'Brander', cout_reel_cents: 12500 },
  { type: 'demande', date: '2026-12-01 08:00:00', demande_id: 40, numero: 'AA-DI-2026-00040', etat: 'cloturee', priorite: 'P2', categorie_libelle_fr: 'Chauffage',
    categorie_libelle_nl: 'Verwarming', extrait: 'Le brûleur se met en sécurité.', lieu_code: 'EQ-A-SS-01', lieu_nom_fr: 'Chaufferie', lieu_nom_nl: 'Stookplaats',
    equipement_code: 'CH-01-BR', equipement_nom_fr: 'Brûleur', equipement_nom_nl: 'Brander', cloturee_le: '2026-12-03 15:00:00', cause_libelle_fr: 'Usure', cause_libelle_nl: 'Slijtage' },
];
const VOISINES = { batiment: { id: 2, nature: 'batiment', code: 'EQ-A', nom_fr: 'Hôtel communal', nom_nl: 'Gemeentehuis A' }, total: 2, proches: 1, meme_equipement: 1, demandes: [
  { id: 40, numero: 'AA-DI-2026-00040', etat: 'qualifiee', danger: 0, created_at: '2026-12-01 08:00:00', lieu_id: 4, lieu_code: 'EQ-A-SS-01', lieu_nom_fr: 'Chaufferie',
    lieu_nom_nl: 'Stookplaats', categorie_id: 1, categorie_libelle_fr: 'Chauffage', categorie_libelle_nl: 'Verwarming', categorie_icone: 'chauffage', extrait: 'Bruit',
    meme_lieu: 1, propre: 0, suivie: 0, proche: 1, meme_equipement: 1 }] };

let appels: { url: string; method: string; body?: Record<string, unknown> }[] = [];
beforeEach(() => {
  appels = [];
  rolesCourants = ['gestionnaire'];
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    const body = init?.body && typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
    appels.push({ url, method, body });
    const page = (data: unknown[]) => ({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    const ok = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    const un = (data: unknown, status = 200) => ok({ data, meta: { envelope: 1 } }, status);
    if (url.startsWith('/api/roles')) return un(ROLES);
    if (url.startsWith('/api/modules')) return ok(page([{ code: 'patrimoine', actif: true }]));
    if (url.startsWith('/api/lieux/arbre')) return un(ARBRE);
    if (url.startsWith('/api/listes-valeurs')) return ok(page([{ id: 51, liste: 'categorie_equipement', code: 'chauffage', libelle_fr: 'Chauffage', libelle_nl: 'Verwarming', is_active: 1, ordre: 1 }]));
    if (url.startsWith('/api/prestataires')) return ok(page([{ id: 7, nom: 'Chauffage Dupont', is_active: 1 }]));
    if (url.startsWith('/api/equipements/10/historique')) return ok(page(url.includes('type=demande') ? [HIST[1]] : HIST));
    if (url.startsWith('/api/demandes/voisines')) return un(VOISINES);
    if (method === 'POST' && url === '/api/equipements') return un({ ...base, id: 20, parent_id: body?.parent_id ?? null, code: body?.code, nom_fr: body?.nom_fr, nom_nl: body?.nom_nl, parents: [], sous_equipements: [] }, 201);
    if (method === 'PUT' && url.startsWith('/api/equipements/11')) return un({ ...FICHE_BR, nom_fr: body?.nom_fr });
    if (url.startsWith('/api/equipements/10')) return un(FICHE_CH);
    if (url.startsWith('/api/equipements/11')) return un(FICHE_BR);
    if (url.startsWith('/api/equipements?') && url.includes('q=')) return ok(page([CH]));
    if (url.startsWith('/api/equipements')) return ok(page([CH, BR, ASC]));
    if (url.startsWith('/api/demandes') || url.startsWith('/api/lieux') || url.startsWith('/api/salles') || url.startsWith('/api/materiel')) return ok(page([]));
    return un([]);
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const enveloppe = (lang: 'fr' | 'nl', el: React.ReactNode, chemin = '/') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}>{el}</MemoryRouter></I18nProvider>);
const grandEcran = () => vi.stubGlobal('matchMedia', (q: string) => ({ matches: /min-width/.test(q), media: q, onchange: null, addListener: () => {}, removeListener: () => {},
  addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };

describe('équipements : règles de l’interface', () => {
  it('enArbre : un sous-équipement sous son parent ; orphelin en tête ; lieu sans le site', () => {
    const a = enArbre([CH, BR, ASC] as never);
    expect(a.map((n) => n.code)).toEqual(['CH-01', 'ASC-01']);
    expect(a[0].children?.map((n) => n.code)).toEqual(['CH-01-BR']);
    expect(enArbre([BR] as never).map((n) => n.code)).toEqual(['CH-01-BR']);
    expect(ouEquipement(CH as never, 'fr')).toBe('EQ-A › EQ-A-SS-01 · Chaufferie');
    expect(ouEquipement(CH as never, 'nl')).toBe('EQ-A › EQ-A-SS-01 · Stookplaats');
  });

  it('menu, module, aide, assistant : l’écran est rangé dans « Patrimoine », sous le module Patrimoine', () => {
    const e = ECRANS.find((x) => x.key === '/equipements');
    expect(e?.acces).toEqual({ permission: 'lieux:lire', module: 'patrimoine' });
    expect(JOURNEY.find((j) => j.paths.includes('/patrimoine'))?.paths).toContain('/equipements');
    expect(ROUTE_MODULE['/equipements']).toBe('patrimoine');
    expect(topicForPath('/equipements')?.id).toBe('equipements');
    expect(accesEcran('/equipements')).toEqual({ permission: 'lieux:lire', module: 'patrimoine' });
  });
});

describe('écran « Équipements » (REF-05)', () => {
  it('liste en arbre : brûleur sous sa chaudière, lieu, garantie, statut ; ajout pour qui gère ; sans violation axe-core', async () => {
    grandEcran();
    const { container } = enveloppe('fr', <EquipementsPage />, '/equipements');
    expect(await screen.findByText('CH-01 · Chaudière principale')).toBeInTheDocument();
    const lignes = container.querySelectorAll('tr.ant-table-row');
    expect([...lignes].map((l) => (l.querySelector('a') as HTMLElement).textContent)).toEqual(['CH-01 · Chaudière principale', 'CH-01-BR · Brûleur', 'ASC-01 · Ascenseur']);
    expect(lignes[1].className).toMatch(/ant-table-row-level-1/);
    expect(screen.getAllByText('EQ-A › EQ-A-SS-01 · Chaufferie').length).toBe(2);
    expect(screen.getByText('Sous garantie')).toBeInTheDocument();
    expect(screen.getByText('Hors service')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ajouter un équipement/ })).toBeInTheDocument();
    const r = await axe.run(container, AXE);
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)).toEqual([]);
  });

  it('fiche : lieu, marque, numéro de série, fournisseur, sous-équipement cliquable ; NL ; sans violation axe-core', async () => {
    grandEcran();
    enveloppe('nl', <EquipementsPage />, '/equipements?equipement=10');
    const volet = await screen.findByRole('dialog');
    expect(await within(volet).findByText('EQ-A › EQ-A-SS-01 · Stookplaats')).toBeInTheDocument();
    expect(within(volet).getByText('Viessmann · Vitocrossal 300')).toBeInTheDocument();
    expect(within(volet).getByText('VX-123456')).toBeInTheDocument();
    expect(within(volet).getByText('Chauffage Dupont')).toBeInTheDocument();
    expect(within(volet).getByText('Kriticiteit : Hoog')).toBeInTheDocument();
    expect(within(volet).getByText('Onder waarborg')).toBeInTheDocument();
    expect(within(volet).getByRole('button', { name: /Een onderdeel toevoegen/ })).toBeInTheDocument();
    expect(within(volet).getByRole('button', { name: /De uitrusting deactiveren/ })).toBeInTheDocument();
    const r = await axe.run(volet, AXE);
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)).toEqual([]);
    fireEvent.click(within(volet).getByText('CH-01-BR · Brander'));
    await waitFor(() => expect(appels.some((a) => a.url === '/api/equipements/11')).toBe(true));
  });

  it('ajout : lieu choisi, corps envoyé (code, noms, lieu, criticité, dates vides à null)', async () => {
    grandEcran();
    enveloppe('fr', <EquipementsPage />, '/equipements?lieu=4');
    await screen.findByText('CH-01 · Chaudière principale');
    fireEvent.click(screen.getByRole('button', { name: /Ajouter un équipement/ }));
    const modale = await screen.findByRole('dialog');
    fireEvent.change(within(modale).getByLabelText('Code'), { target: { value: 'VMC-01' } });
    fireEvent.change(within(modale).getByLabelText('Nom en français'), { target: { value: 'Groupe de ventilation' } });
    fireEvent.change(within(modale).getByLabelText('Nom en néerlandais'), { target: { value: 'Ventilatiegroep' } });
    fireEvent.click(within(modale).getByText('Haute'));
    await act(async () => { fireEvent.click(within(modale).getByRole('button', { name: 'Enregistrer' })); });
    await waitFor(() => expect(appels.find((a) => a.method === 'POST' && a.url === '/api/equipements')).toBeTruthy());
    const b = appels.find((a) => a.method === 'POST' && a.url === '/api/equipements')!.body!;
    expect(b).toMatchObject({ code: 'VMC-01', nom_fr: 'Groupe de ventilation', nom_nl: 'Ventilatiegroep', lieu_id: 4, criticite: 'haute', statut: 'en_service',
      mise_en_service: null, garantie_fin: null, fournisseur_id: null, fournisseur_texte: null });
    expect(b.parent_id).toBeUndefined();
  });

  it('sous-équipement : le lieu suit l’équipement principal (aucun choix, parent envoyé) ; modification sans lieu', async () => {
    grandEcran();
    enveloppe('fr', <EquipementsPage />, '/equipements?equipement=10');
    const volet = await screen.findByRole('dialog');
    fireEvent.click(await within(volet).findByRole('button', { name: /Ajouter un sous-équipement/ }));
    const modales = await screen.findAllByRole('dialog');
    const modale = modales[modales.length - 1];
    expect(within(modale).getByText('Le lieu est celui de l’équipement principal CH-01 · Chaudière principale.')).toBeInTheDocument();
    expect(within(modale).queryByLabelText('Lieu')).toBeNull();
    fireEvent.change(within(modale).getByLabelText('Code'), { target: { value: 'CH-01-CI' } });
    fireEvent.change(within(modale).getByLabelText('Nom en français'), { target: { value: 'Circulateur' } });
    fireEvent.change(within(modale).getByLabelText('Nom en néerlandais'), { target: { value: 'Circulatiepomp' } });
    await act(async () => { fireEvent.click(within(modale).getByRole('button', { name: 'Enregistrer' })); });
    await waitFor(() => expect(appels.find((a) => a.method === 'POST' && a.url === '/api/equipements')).toBeTruthy());
    const b = appels.find((a) => a.method === 'POST' && a.url === '/api/equipements')!.body!;
    expect(b.parent_id).toBe(10);
    expect(b.lieu_id).toBeUndefined();
  });

  it('modification d’un sous-équipement : son lieu ne s’envoie pas', async () => {
    grandEcran();
    enveloppe('fr', <EquipementsPage />, '/equipements?equipement=11');
    const volet = await screen.findByRole('dialog');
    fireEvent.click(await within(volet).findByRole('button', { name: /Modifier/ }));
    const modales = await screen.findAllByRole('dialog');
    const modale = modales[modales.length - 1];
    const nom = within(modale).getByLabelText('Nom en français') as HTMLInputElement;
    expect(nom.value).toBe('Brûleur');
    fireEvent.change(nom, { target: { value: 'Brûleur fioul' } });
    await act(async () => { fireEvent.click(within(modale).getByRole('button', { name: 'Enregistrer' })); });
    await waitFor(() => expect(appels.find((a) => a.method === 'PUT')).toBeTruthy());
    const p = appels.find((a) => a.method === 'PUT')!;
    expect(p.url).toBe('/api/equipements/11');
    expect(p.body!.nom_fr).toBe('Brûleur fioul');
    expect('lieu_id' in p.body!).toBe(false);
  });

  it('l’agent lit sans ajouter, modifier ni désactiver', async () => {
    rolesCourants = ['agent'];
    grandEcran();
    enveloppe('fr', <EquipementsPage />, '/equipements?equipement=10');
    const volet = await screen.findByRole('dialog');
    await within(volet).findByText('VX-123456');
    expect(screen.queryByRole('button', { name: /Ajouter un équipement/ })).toBeNull();
    expect(within(volet).queryByRole('button', { name: /Modifier/ })).toBeNull();
    expect(within(volet).queryByRole('button', { name: /Désactiver/ })).toBeNull();
    expect(appels.some((a) => a.url.startsWith('/api/prestataires'))).toBe(false);
  });
});

describe('recherche globale : groupe « Équipements » (M-15)', () => {
  it('un équipement trouvé ouvre sa fiche ; lieu dessous', async () => {
    grandEcran();
    enveloppe('fr', <RechercheGlobale />);
    fireEvent.click(await screen.findByRole('button', { name: 'Rechercher' }));
    const champ = await screen.findByRole('textbox', { name: /Rechercher/ });
    fireEvent.change(champ, { target: { value: 'chaudiere' } });
    const groupe = await screen.findByRole('region', { name: 'Équipements' }, { timeout: 3000 });
    expect(within(groupe).getByText('CH-01 · Chaudière principale')).toBeInTheDocument();
    expect(within(groupe).getByText('EQ-A › EQ-A-SS-01 · Chaufferie')).toBeInTheDocument();
    expect(appels.some((a) => a.url.startsWith('/api/equipements?') && a.url.includes('q=chaudiere'))).toBe(true);
  });
});

describe('point 2 : équipement d’une demande et historique (DEM-04, GES-04, M-14, PAT-02)', () => {
  const LIEU = { id: 4, code: 'EQ-A-SS-01', nom_fr: 'Chaufferie', nom_nl: 'Stookplaats', chemin: CHEMIN };

  it('choix de l’équipement : ceux du bâtiment du lieu, ceux du lieu en tête ; rien si le bâtiment n’en a pas', async () => {
    expect(perimetre(LIEU)).toBe(2);
    expect(perimetre({ ...LIEU, chemin: CHEMIN.slice(0, 1) })).toBe(1);
    grandEcran();
    const choisi: (number | null)[] = [];
    enveloppe('fr', <EquipementPicker lieu={LIEU} value={null} onChange={(v) => choisi.push(v)} />);
    const champ = await screen.findByRole('combobox', { name: /Équipement concerné/ });
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/equipements?') && a.url.includes('lieu_id=2'))).toBe(true));
    fireEvent.mouseDown(champ);
    await screen.findByTitle('CH-01 · Chaudière principale · Chaufferie');
    const titres = [...document.querySelectorAll('.ant-select-item-option')].map((o) => o.getAttribute('title'));
    expect(titres).toEqual(['CH-01 · Chaudière principale · Chaufferie', 'CH-01-BR · Brûleur · Chaufferie', 'ASC-01 · Ascenseur · Hôtel communal']);
    fireEvent.click(screen.getByTitle('CH-01-BR · Brûleur · Chaufferie'));
    expect(choisi).toEqual([11]);
  });

  it('« Moi aussi » : l’équipement choisi part au serveur ; « Même équipement » sur la carte', async () => {
    grandEcran();
    enveloppe('fr', <DemandesVoisines lieuId={4} categorieId={null} equipementId={10} remarque="" onSuivie={() => {}} />);
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/demandes/voisines') && a.url.includes('equipement_id=10'))).toBe(true));
    fireEvent.click(await screen.findByRole('button', { name: /Voir/ }));
    expect(await screen.findByText('Même équipement')).toBeInTheDocument();
  });

  it('historique : lignes de demande et de tâche, coût, clôture et cause ; filtre envoyé ; NL ; sans violation axe-core', async () => {
    grandEcran();
    const { container } = enveloppe('fr', <HistoriquePatrimoine base="/equipements/10" />);
    expect(await screen.findByText('Nettoyer le gicleur')).toBeInTheDocument();
    expect(screen.getByText('15/01/2099')).toBeInTheDocument();
    expect(screen.getAllByText('AA-DI-2026-00040').length).toBe(2);
    expect(screen.getByText(/Le brûleur se met en sécurité\. · clôturée le 03\/12\/2026 · Usure/)).toBeInTheDocument();
    expect(screen.getByText('125.00 €')).toBeInTheDocument();
    const r = await axe.run(container, AXE);
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`)).toEqual([]);
    fireEvent.click(screen.getByText('Demandes', { selector: '.ant-segmented-item-label' }));
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/equipements/10/historique') && a.url.includes('type=demande'))).toBe(true));
    await waitFor(() => expect(screen.queryByText('Nettoyer le gicleur')).toBeNull());
    cleanup();
    enveloppe('nl', <HistoriquePatrimoine base="/equipements/10" />);
    expect(await screen.findByText('Nettoyer le gicleur')).toBeInTheDocument();
    expect(screen.getAllByText('Taken').length).toBeGreaterThan(0);
  });

  it('fiche d’un équipement : « Historique » pour le service technique, absent pour l’agent', async () => {
    grandEcran();
    enveloppe('fr', <EquipementsPage />, '/equipements?equipement=10');
    const volet = await screen.findByRole('dialog');
    fireEvent.click(await within(volet).findByText('Historique'));
    expect(await within(volet).findByText('Nettoyer le gicleur')).toBeInTheDocument();
    cleanup();
    rolesCourants = ['agent'];
    resetRolesCache();
    enveloppe('fr', <EquipementsPage />, '/equipements?equipement=10');
    const v2 = await screen.findByRole('dialog');
    await within(v2).findByText('VX-123456');
    expect(within(v2).queryByText('Historique')).toBeNull();
  });
});
