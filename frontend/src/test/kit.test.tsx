/**
 * 0.28.0 : tests du kit « menu, style et mode d'emploi » de Renaud (E-62, DV-224), repris du kit (src/test/kit.test.tsx)
 * et adaptés à la GMAO : catalogue des écrans, vue « Par parcours », recherche d'un écran, menu latéral (un seul groupe
 * ouvert, recherche, vue gardée dans le navigateur et sur la fiche), chaque écran du menu avec sa fiche d'aide.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ECRANS, JOURNEY, THEMES, SCREEN_WORDS, MINE_GROUP_KEY, HELP_GROUP_KEY } from '../kit/kit-config';
import { journeyGroups, themeGroups, findScreens, groupesDeLaVue, selectedKeyFor, ecransVisibles } from '../kit/menuNav';
import type { Acces } from '../help/types';
import SideMenu, { STORE } from '../kit/SideMenu';
import { TOPICS, topicForPath } from '../help';
import { translations } from '../i18n';

const fr = (k: string) => translations[k]?.fr ?? k;
const nl = (k: string) => translations[k]?.nl ?? k;
const cles = (g: { children: { key: string }[] }[]) => g.flatMap((x) => x.children.map((i) => i.key));

describe('catalogue des écrans du menu (kit-config)', () => {
  it('chaque écran une fois, dans un groupe connu, avec son libellé FR et NL', () => {
    const keys = ECRANS.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    const groupes = new Set(THEMES.map((g) => g.key));
    for (const e of ECRANS) {
      expect(groupes.has(e.theme), e.key).toBe(true);
      expect(translations[e.labelKey]?.fr, e.labelKey).toBeTruthy();
      expect(translations[e.labelKey]?.nl, e.labelKey).toBeTruthy();
    }
    for (const g of [...THEMES, ...JOURNEY]) { expect(translations[g.labelKey]?.fr, g.labelKey).toBeTruthy(); expect(translations[g.labelKey]?.nl, g.labelKey).toBeTruthy(); }
  });
  it('chaque écran a des mots voisins, sans accent ni majuscule', () => {
    for (const e of ECRANS) {
      expect(SCREEN_WORDS[e.key], e.key).toBeTruthy();
      expect(SCREEN_WORDS[e.key], e.key).toBe(SCREEN_WORDS[e.key].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase());
    }
  });
  it('rangement « Par parcours » (DV-224) : chaque écran au plus une fois, aucun écran hors des groupes', () => {
    const chemins = JOURNEY.flatMap((j) => j.paths);
    expect(new Set(chemins).size).toBe(chemins.length);
    for (const p of chemins) expect(ECRANS.some((e) => e.key === p), p).toBe(true);
    const horsParcours = ECRANS.filter((e) => e.theme !== MINE_GROUP_KEY && e.theme !== HELP_GROUP_KEY && !chemins.includes(e.key)).map((e) => e.key);
    expect(horsParcours).toEqual([]);
  });
  it('chaque écran du menu a sa fiche du mode d’emploi', () => {
    expect(ECRANS.filter((e) => !topicForPath(e.key)).map((e) => e.key)).toEqual([]);
  });
  it('les fiches sans entrée du menu (encodage, connexion) sont les seules', () => {
    const sansEntree = TOPICS.filter((t) => !ECRANS.some((e) => e.key === t.path)).map((t) => t.id).sort();
    expect(sansEntree).toEqual(['connexion', 'encoder-demande']);
  });
});

describe('vues du menu', () => {
  const tous = ECRANS;
  it('par thèmes : groupes du catalogue, dans l’ordre, Mon espace en tête et Aide en bas', () => {
    const g = themeGroups(tous, fr);
    expect(g[0].key).toBe(MINE_GROUP_KEY);
    expect(g[g.length - 1].key).toBe(HELP_GROUP_KEY);
    expect(cles(g).sort()).toEqual(ECRANS.map((e) => e.key).sort());
  });
  it('par parcours : chaque écran une fois, Mon espace en tête, Aide en bas, rien de perdu ; libellés validés', () => {
    const j = journeyGroups(themeGroups(tous, fr), fr);
    const keys = cles(j);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.sort()).toEqual(ECRANS.map((e) => e.key).sort());
    expect(j[0].key).toBe(MINE_GROUP_KEY);
    expect(j[j.length - 1].key).toBe(HELP_GROUP_KEY);
    expect(j.map((x) => x.label)).toEqual(['Mon espace', 'Demander', 'Réserver', 'Valider et qualifier', 'Planifier et intervenir', 'Référentiel et réglages', 'Administration', 'Aide']);
    expect(journeyGroups(themeGroups(tous, nl), nl).map((x) => x.label)).toEqual(['Mijn ruimte', 'Aanvragen', 'Reserveren', 'Goedkeuren en kwalificeren', 'Plannen en uitvoeren', 'Referentiegegevens en instellingen', 'Beheer', 'Help']);
  });
  it('un écran absent du rangement par parcours tombe dans le dernier groupe, jamais perdu', () => {
    const themes = themeGroups(tous, fr).map((g) => (g.key === 'g-demandes' ? { ...g, children: [...g.children, { key: '/nouveau', label: 'Écran nouveau' }] } : g));
    const j = journeyGroups(themes, fr);
    expect(j.find((g) => g.key === JOURNEY[JOURNEY.length - 1].key)!.children.map((i) => i.key)).toContain('/nouveau');
  });
  it('un agent sans autre rôle ne voit que ses écrans ; un groupe vide disparaît', () => {
    const voit = (a?: Acces): boolean => !a || (a.ou ? a.ou.some(voit) : !a.permission && !a.admin);
    const agent = ecransVisibles(voit);
    const j = groupesDeLaVue('journey', agent, fr);
    expect(j.map((g) => g.label)).toEqual(['Mon espace', 'Demander', 'Réserver', 'Aide']);
  });
  it('écran affiché : la clé la plus longue qui préfixe l’adresse', () => {
    const k = ECRANS.map((e) => e.key);
    expect(selectedKeyFor('/demandes/encoder', k)).toBe('/demandes');
    expect(selectedKeyFor('/demandes/nouvelle', k)).toBe('/demandes/nouvelle');
    expect(selectedKeyFor('/', k)).toBe('/');
  });
  it('recherche d’un écran : sans accents ni casse, mots voisins FR et NL, tous les mots, aucun résultat', () => {
    const g = themeGroups(tous, fr);
    expect(findScreens(g, 'PLANNING')[0].key).toBe('/planning');
    expect(findScreens(g, 'categories delais')[0].key).toBe('/referentiel');
    expect(findScreens(g, 'fuite')[0].key).toBe('/demandes/nouvelle');
    expect(findScreens(g, 'zaal')[0].key).toBe('/salles');
    expect(findScreens(g, 'salle zzz')).toEqual([]);
    expect(findScreens(g, '')).toEqual([]);
  });
});

describe('menu latéral (SideMenu)', () => {
  beforeEach(() => { localStorage.clear(); });
  const rendre = (pathname: string, extra: Partial<Parameters<typeof SideMenu>[0]> = {}) => {
    const go: string[] = [];
    const vues: string[] = [];
    const r = render(<SideMenu ecrans={ECRANS} t={fr} pathname={pathname} onNavigate={(p) => go.push(p)} onViewChange={(v) => vues.push(v)} {...extra} />);
    return { ...r, go, vues };
  };
  it('un seul groupe ouvert, celui de l’écran affiché ; ouvrir un autre groupe ferme le premier', () => {
    rendre('/planning');
    expect(document.querySelectorAll('.app-nav .ant-menu-submenu-open').length).toBe(1);
    expect(screen.getByRole('menuitem', { name: /Planning/ })).toBeInTheDocument();
    fireEvent.click(screen.getByText('Administration'));
    expect(document.querySelectorAll('.app-nav .ant-menu-submenu-open').length).toBe(1);
    expect(screen.getByText('Journal d\'audit')).toBeInTheDocument();
  });
  it('Accueil au premier niveau, sans groupe ; aucun groupe ouvert à l’accueil', () => {
    rendre('/');
    expect(screen.getByRole('menuitem', { name: /Accueil/ })).toBeInTheDocument();
    expect(screen.queryByText('Mon espace')).toBeNull();
    expect(document.querySelectorAll('.app-nav .ant-menu-submenu-open').length).toBe(0);
  });
  it('« Trouver un écran » : liste à la place du menu, Entrée ouvre le premier, Échap vide, un clic ouvre et vide', () => {
    const { go } = rendre('/');
    const champ = screen.getByPlaceholderText('Trouver un écran');
    // 0.35.0 : « equipe » trouve aussi « Équipements » (rangé avant, à score égal, par ordre alphabétique) ; « equipes » vise
    // les équipes seules.
    fireEvent.change(champ, { target: { value: 'equipe' } });
    expect(within(screen.getByRole('listbox', { name: 'Trouver un écran' })).getAllByRole('option').map((o) => o.textContent))
      .toEqual(expect.arrayContaining([expect.stringContaining('Équipements'), expect.stringContaining('Équipes et prestataires')]));
    fireEvent.change(champ, { target: { value: 'equipes' } });
    const liste = screen.getByRole('listbox', { name: 'Trouver un écran' });
    expect(within(liste).getAllByRole('option')[0]).toHaveTextContent('Équipes et prestataires');
    expect(document.querySelector('.app-nav')!.className).toContain('app-menu-hidden');
    fireEvent.keyDown(champ, { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(go).toEqual(['/equipes']);
    fireEvent.change(champ, { target: { value: 'qsdfgh' } });
    expect(screen.getByText('Aucun écran ne correspond.')).toBeInTheDocument();
    fireEvent.keyDown(champ, { key: 'Escape' });
    expect(champ).toHaveValue('');
    fireEvent.change(champ, { target: { value: 'journal' } });
    fireEvent.click(document.querySelector('.app-menu-found-item') as HTMLElement);
    expect(go).toEqual(['/equipes', '/journal']);
    expect(champ).toHaveValue('');
  });
  it('vue « Par parcours » gardée dans le navigateur et envoyée à la fiche ; reprise de la fiche à l’ouverture', () => {
    const { vues, unmount } = rendre('/salles');
    fireEvent.click(screen.getByText('Par parcours'));
    expect(localStorage.getItem(STORE)).toBe('journey');
    expect(vues).toEqual(['journey']);
    expect(screen.getByText('Réserver')).toBeInTheDocument();
    unmount();
    localStorage.clear();
    rendre('/salles', { initialView: 'journey' });
    expect(screen.getByText('Réserver')).toBeInTheDocument();
    expect(localStorage.getItem(STORE)).toBe('journey');
  });
  it('barre repliée : ni recherche ni choix de vue', () => {
    rendre('/', { collapsed: true });
    expect(screen.queryByPlaceholderText('Trouver un écran')).toBeNull();
    expect(screen.queryByText('Par parcours')).toBeNull();
  });
});

describe('mode d’emploi (kit, 0.28.0)', () => {
  // Mêmes motifs que RichText.tsx : {{clé}} en minuscules, [[n]] chiffré.
  const balises = (s: string) => s.replace(/\{\{[a-z0-9_.]+\}\}/g, '').replace(/\[\[\d+\]\]/g, '');
  const cleInconnue = (s: string) => [...s.matchAll(/\{\{([a-z0-9_.]+)\}\}/g)].map((m) => m[1]).filter((k) => !translations[k]);
  const textes = (o: unknown): string[] => (typeof o === 'string' ? [o] : Array.isArray(o) ? o.flatMap(textes) : o && typeof o === 'object' ? Object.values(o).flatMap(textes) : []);

  it('aucune fiche ni aucun parcours ne laisse de {{ ou de [[ brut ; chaque {{clé}} existe', async () => {
    const { JOURNEYS } = await import('../help/journeys');
    for (const s of textes([TOPICS, JOURNEYS])) {
      expect(balises(s), s).not.toMatch(/\{\{|\[\[/);
      expect(cleInconnue(s), s).toEqual([]);
    }
  });
  it('titres de procédure, questions des fiches et titres de parcours sans balise (affichés tels quels)', async () => {
    const { JOURNEYS } = await import('../help/journeys');
    for (const tp of TOPICS) {
      for (const p of tp.procedures) for (const l of ['fr', 'nl'] as const) expect(p.title[l], tp.id).not.toMatch(/\{\{|\[\[|\*\*/);
      for (const f of tp.faq) for (const l of ['fr', 'nl'] as const) expect(f.q[l], tp.id).not.toMatch(/\{\{|\[\[|\*\*/);
    }
    for (const j of JOURNEYS) for (const l of ['fr', 'nl'] as const) expect(j.title[l]).not.toMatch(/\{\{|\[\[|\*\*/);
  });
  it('parcours : identifiants uniques, chaque étape renvoie à une fiche et à une procédure existantes, FR et NL non vides, sans tiret long', async () => {
    const { JOURNEYS } = await import('../help/journeys');
    expect(new Set(JOURNEYS.map((j) => j.id)).size).toBe(JOURNEYS.length);
    for (const j of JOURNEYS) {
      for (const s of j.steps) {
        const tp = TOPICS.find((x) => x.id === s.topic);
        expect(tp, `${j.id} → ${s.topic}`).toBeTruthy();
        if (s.procedure) expect(tp!.procedures.some((p) => p.title.fr === s.procedure), `${j.id} → ${s.topic} : ${s.procedure}`).toBe(true);
      }
      for (const s of textes(j)) expect(s.trim().length, j.id).toBeGreaterThan(0);
      expect(textes(j).filter((s) => /[—–]/.test(s)), j.id).toEqual([]);
    }
  });
  it('chaque fiche dit où la trouver, dans les deux vues du menu (catalogue), ou par son propre texte', async () => {
    const { ouTrouver, groupeDeFiche } = await import('../help/ou');
    for (const tp of TOPICS) {
      const ou = ouTrouver(tp, fr, 'fr');
      expect(ou, tp.id).toBeTruthy();
      expect(ouTrouver(tp, nl, 'nl'), tp.id).toBeTruthy();
      expect(THEMES.some((g) => g.key === groupeDeFiche(tp)), tp.id).toBe(true);
    }
    const planning = TOPICS.find((x) => x.id === 'planning')!;
    expect(ouTrouver(planning, fr, 'fr')).toBe('menu « Par thèmes » : Service technique › Planning ; menu « Par parcours » : Planifier et intervenir › Planning.');
    expect(ouTrouver(TOPICS.find((x) => x.id === 'accueil')!, fr, 'fr')).toBe('en tête du menu, dans les deux vues.');
  });
});
