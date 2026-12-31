/**
 * 0.38.0 (étape 32, point 1 ; IMP-01, IMP-02) : écran « Importer ».
 *   - Menu, aide, assistant ; colonnes reconnues ; trois étapes ; la simulation précède l'import et les deux envoient les mêmes
 *     lignes ; champ obligatoire sans colonne bloqué ; valeur « si vide » ; refus lisibles ; changement d'entité ; NL ; axe-core.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';

let entiteActive = 1;
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 3, email: 'g@exemple.test', first_name: 'Gil', last_name: 'Gestion', entites: [], entite_active_id: entiteActive, preferred_lang: 'fr', ui_mode: 'complet' },
    loading: false, isAdmin: false, entite: { id: entiteActive, code: 'AA', nom_fr: 'A', nom_nl: 'A' }, roles: ['gestionnaire'] }),
  AuthProvider: ({ children }: { children: unknown }) => children,
}));
import ImportsPage from '../pages/ImportsPage';
import { ECRANS, JOURNEY, SCREEN_WORDS } from '../kit/kit-config';
import { topicForPath } from '../help';
import { translations } from '../i18n';
import { accesEcran } from '../components/Chatbot';
import { csvRapport, proposer, ranger, rangTitres, typeFichier, type ChampImport } from '../imports';

const C = (cle: string, titre_fr: string, titre_nl: string, o: Partial<ChampImport> = {}): ChampImport => ({ cle, type: 'texte', requis: 0, titre_fr, titre_nl, mots: [], aide_fr: null, aide_nl: null, valeurs: null, ...o });
const CHAMPS = [
  C('nature', 'Nature', 'Aard', { type: 'choix', requis: 1, valeurs: [{ code: 'site', fr: 'Site', nl: 'Site' }, { code: 'local', fr: 'Local', nl: 'Lokaal' }] }),
  C('code', 'Code', 'Code'), C('nom_fr', 'Nom en français', 'Naam in het Frans', { requis: 1, mots: ['nom', 'libelle'] }),
  C('nom_nl', 'Nom en néerlandais', 'Naam in het Nederlands', { mots: ['naam', 'nom nl'] }), C('dans', 'Dans (code ou nom du lieu parent)', 'In', { mots: ['batiment'], aide_fr: 'Vide pour un site.' }),
];
const TYPES = [
  { code: 'lieux', titre_fr: 'Lieux', titre_nl: 'Plaatsen', ecran: '/patrimoine', lignes_max: 2000, champs: CHAMPS },
  { code: 'equipements', titre_fr: 'Équipements', titre_nl: 'Uitrustingen', ecran: '/equipements', lignes_max: 2000, champs: [C('code', 'Code', 'Code', { requis: 1 })] },
];
const LU = { feuilles: ['Liste', 'Autre'], feuille: 0, lignes: [
  { n: 1, c: ['Liste des lieux', '', '', ''] }, { n: 3, c: ['Libellé', 'Naam', 'Bâtiment', 'Remarque'] },
  { n: 4, c: ['Bureau 1', 'Kantoor 1', 'B1', ''] }, { n: 5, c: ['', '', '', 'rien d’utile'] }, { n: 6, c: ['Bureau 2', '', 'B9', ''] }] };
const RAPPORT = (simulation: 0 | 1) => ({ type: 'lieux', simulation, total: 2, crees: 1, presents: 0, refuses: 1, lignes: [
  { ligne: 4, etat: 'cree', id: simulation ? null : 7, code: 'B1-L01', nom: 'Bureau 1', messages: ['Code donné : B1-L01.'] },
  { ligne: 6, etat: 'refuse', id: null, code: null, nom: 'Bureau 2', messages: ['Le lieu « B9 » n’existe pas.'] }] });

let appels: { methode: string; url: string; corps: unknown }[] = [];
let lecture: () => [number, unknown];
beforeEach(() => {
  appels = []; entiteActive = 1; lecture = () => [200, { data: LU }];
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, o: RequestInit = {}) => {
    const methode = o.method || 'GET';
    appels.push({ methode, url, corps: typeof o.body === 'string' ? JSON.parse(o.body) : o.body });
    const rep = (json: Record<string, unknown>, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => ({ meta: { envelope: 1 }, ...json }) });
    if (url === '/api/imports') return rep({ data: TYPES });
    if (url.includes('/fichier')) { const [s, j] = lecture(); return rep(j as Record<string, unknown>, s); }
    if (url.endsWith('/simuler')) return rep({ data: RAPPORT(1) });
    if (methode === 'POST') return rep({ data: RAPPORT(0) }, 201);
    return rep({ data: [] });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const Adresse = () => { const l = useLocation(); return <output data-testid="adresse">{l.pathname + l.search}</output>; };
const arbre = (lang: 'fr' | 'nl', url: string) => <I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[url]}><ImportsPage /><Adresse /></MemoryRouter></I18nProvider>;
const monter = (lang: 'fr' | 'nl' = 'fr', url = '/imports') => { window.localStorage.setItem('lang', lang); return render(arbre(lang, url)); };
const deposer = async () => fireEvent.change(await screen.findByTestId('import-fichier'), { target: { files: [new File(['x'], 'lieux.csv', { type: '' })] } });
const choisir = async (nom: string, option: string) => {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: nom }));
  fireEvent.click(await waitFor(() => { const e = [...document.querySelectorAll('.ant-select-item-option')].reverse().find((x) => x.textContent === option); if (!e) throw new Error(option); return e; }));
};
const bouton = (nom: RegExp | string) => screen.getByRole('button', { name: nom });

describe('colonnes et lignes', () => {
  it('reconnaît titres exacts puis mots voisins, sans accents, une colonne une seule fois', () => {
    expect(proposer(CHAMPS, ['LIBELLÉ', 'naam', 'Bâtiment', 'code *', 'Nom'])).toEqual({ code: 3, nom_fr: 4, nom_nl: 1, dans: 2 });
    expect(proposer(CHAMPS, ['Nom', 'Nom'])).toEqual({ nom_fr: 0 });
    expect(proposer(CHAMPS, ['', 'Nature'])).toEqual({ nature: 1 });
  });
  it('trouve la ligne des titres sous un titre de document ; garde les numéros du fichier ; passe les lignes sans donnée utile', () => {
    expect(rangTitres(LU.lignes)).toBe(1);
    expect(rangTitres([{ n: 1, c: ['Nom'] }, { n: 2, c: ['A'] }])).toBe(0);
    expect(ranger(LU.lignes, 1, { nom_fr: 0, dans: 2 })).toEqual([{ ligne: 4, valeurs: { nom_fr: 'Bureau 1', dans: 'B1' } }, { ligne: 6, valeurs: { nom_fr: 'Bureau 2', dans: 'B9' } }]);
  });
  it('annonce un type selon le nom ; protège le rapport des formules', async () => {
    expect([typeFichier('a.CSV'), typeFichier('a.xls')]).toEqual(['text/csv', 'application/octet-stream']);
    const lu = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsText(csvRapport(['A'], [['=1+1'], ['x;"y"']])); });
    expect(lu).toContain("'=1+1\r\n\"x;\"\"y\"\"\"");
  });
});

describe('écran « Importer »', () => {
  it('menu, parcours, mots, aide et assistant sous la même permission', () => {
    expect(ECRANS.find((x) => x.key === '/imports')?.acces).toEqual({ ou: [{ admin: true }, { permission: 'imports:utiliser' }] });
    expect(JOURNEY.find((j) => j.paths.includes('/patrimoine'))?.paths).toContain('/imports');
    expect(SCREEN_WORDS['/imports']).toMatch(/excel/);
    expect(topicForPath('/imports')?.id).toBe('imports');
    expect(accesEcran('/imports')).toEqual({ ou: [{ admin: true }, { permission: 'imports:utiliser' }] });
  });

  it('agents : rattachés et non créés ; seconde colonne à plusieurs valeurs au choix', async () => {
    const types = TYPES.slice();
    TYPES.push({ code: 'agents', titre_fr: 'Rattachement', titre_nl: 'Koppeling', ecran: '/users', lignes_max: 2000, rattache: 1, champs: [C('nom_fr', 'Libellé', 'x', { requis: 1 }), C('metiers', 'Métiers', 'Vakken', { type: 'listes', valeurs: [{ code: 'gaz', fr: 'Gaz', nl: 'Gas' }] })] } as never);
    try {
      monter('fr', '/imports?liste=agents');
      await deposer();
      await screen.findByText('lieux.csv');
      await choisir('Si la case est vide : Métiers', 'Gaz');
      fireEvent.click(bouton('Simuler'));
      expect(await screen.findByText('À rattacher : 1 · Rien à changer : 0 · Refusées : 1')).toBeInTheDocument();
      fireEvent.click(bouton('Importer (1)'));
      expect(await screen.findByText('Rattachés : 1 · Rien à changer : 0 · Refusées : 1')).toBeInTheDocument();
      expect(screen.queryByText(/Créée/)).not.toBeInTheDocument();
      expect((appels.find((a) => a.url.endsWith('/simuler'))!.corps as { si_vide: unknown }).si_vide).toEqual({ metiers: 'gaz' });
    } finally { TYPES.length = types.length; }
  });

  it('trois étapes : champ obligatoire bloqué, valeur si vide, simulation, puis import des mêmes lignes', async () => {
    const { container } = monter();
    await deposer();
    expect(await screen.findByText('lieux.csv')).toBeInTheDocument();
    const depot = appels.find((a) => a.url.includes('/fichier'))!;
    expect(depot.url).toBe('/api/imports/lieux/fichier');
    expect(((depot.corps as FormData).get('fichier') as File).type).toBe('text/csv');
    expect(screen.getByText(/Choisissez une colonne.*Nature/)).toBeInTheDocument();
    expect(bouton('Simuler')).toBeDisabled();
    expect(screen.getByText('Colonnes du fichier qui ne seront pas reprises : Remarque')).toBeInTheDocument();
    await choisir('Si la case est vide : Nature', 'Local');
    await waitFor(() => expect(bouton('Simuler')).toBeEnabled());
    fireEvent.click(screen.getByRole('checkbox', { name: /reprendre le nom français/ }));
    fireEvent.click(bouton('Simuler'));
    expect(await screen.findByText('Simulation : rien n’est encore enregistré.')).toBeInTheDocument();
    expect(appels.some((a) => a.methode === 'POST' && a.url === '/api/imports/lieux')).toBe(false);
    // Les refus d'abord : c'est ce qui demande une décision.
    expect(screen.getByText('Le lieu « B9 » n’existe pas.')).toBeInTheDocument();
    expect(screen.queryByText('Bureau 1')).not.toBeInTheDocument();
    expect((await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })).violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(bouton('Importer (1)'));
    expect(await screen.findByText('Import terminé.')).toBeInTheDocument();
    const simule = appels.find((a) => a.url.endsWith('/simuler'))!.corps;
    expect(appels.find((a) => a.methode === 'POST' && a.url === '/api/imports/lieux')!.corps).toEqual(simule);
    expect(simule).toEqual({ lignes: [{ ligne: 4, valeurs: { nom_fr: 'Bureau 1', nom_nl: 'Kantoor 1', dans: 'B1' } }, { ligne: 6, valeurs: { nom_fr: 'Bureau 2', dans: 'B9' } }], si_vide: { nature: 'local' }, nl_depuis_fr: 1 });
    expect(screen.queryByRole('button', { name: /^Importer/ })).not.toBeInTheDocument();
    fireEvent.click(bouton('Voir la liste'));
    expect(screen.getByTestId('adresse')).toHaveTextContent('/patrimoine');
  });

  it('étape « Colonnes » : accessible ; autre feuille relue ; colonne retirée', async () => {
    const { container } = monter();
    await deposer();
    await screen.findByText('lieux.csv');
    expect((await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })).violations.map((v) => `${v.id} ${v.nodes[0].html}`)).toEqual([]);
    const ligne = screen.getByRole('combobox', { name: 'Colonne du fichier : Nom en français' }).closest('tr')!;
    expect(within(ligne).getByText('Bureau 1')).toBeInTheDocument();
    await choisir('Feuille', 'Autre');
    await waitFor(() => expect(appels.some((a) => a.url === '/api/imports/lieux/fichier?feuille=1')).toBe(true));
  });

  it('0.38.1 (D2) : liste non chargée : une erreur et « Réessayer », jamais « aucune liste »', async () => {
    const vrai = globalThis.fetch; let panne = true;
    vi.stubGlobal('fetch', vi.fn(async (u: string, o?: RequestInit) => { if (panne && u === '/api/imports') throw new TypeError('Failed to fetch'); return vrai(u, o); }));
    render(<I18nProvider><MemoryRouter initialEntries={['/imports']}><ImportsPage /></MemoryRouter></I18nProvider>);
    expect(await screen.findByText('La liste des imports n’a pas pu être chargée.')).toBeTruthy();
    expect(screen.queryByText(/Aucune liste/)).toBeNull();
    panne = false;
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(await screen.findByText('Que voulez-vous importer ?')).toBeTruthy();
  });

  it('fichier refusé : message du serveur, on reste à la première étape', async () => {
    lecture = () => [400, { error: true, code: 'IMPORT_XLS', message: 'Fichier Excel ancien (.xls)' }];
    monter();
    await deposer();
    expect(await screen.findByText('Fichier Excel ancien (.xls)')).toBeInTheDocument();
    expect(bouton(/Choisir le fichier/)).toBeEnabled();
  });

  it('changer d’entité active jette le fichier lu', async () => {
    const r = monter();
    await deposer();
    await screen.findByText('lieux.csv');
    entiteActive = 2;
    r.rerender(arbre('fr', '/imports'));
    await waitFor(() => expect(screen.queryByText('lieux.csv')).not.toBeInTheDocument());
    expect(bouton(/Choisir le fichier/)).toBeInTheDocument();
  });

  it('liste dans l’adresse ; néerlandais', async () => {
    monter('nl', '/imports?liste=equipements');
    expect(await screen.findByRole('radio', { name: 'Uitrustingen' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Plaatsen' }));
    await waitFor(() => expect(screen.getByTestId('adresse')).toHaveTextContent('?liste=lieux'));
    expect(bouton(/Het bestand kiezen/)).toBeInTheDocument();
  });
});

it('0.38.1 (D5) : l’aide du lieu habituel nomme l’écran comme il s’appelle vraiment, dans les deux langues', () => {
  for (const lang of ['fr', 'nl'] as const) {
    const titre = translations['profil.lieu.title'][lang];
    expect(translations['users.lieu.aide'][lang]).toContain(`« ${titre} »`);
    expect(JSON.stringify(topicForPath('/users'))).toContain(`« ${titre} »`);
  }
});
