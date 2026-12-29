/**
 * 0.37.0 (étape 30, point 1 ; CTL-01, CTL-05) : écran « Types de contrôle ».
 *   - Menu (service technique, module Contrôles), aide, assistant, mots.
 *   - Liste : texte et article, fréquence ou « Non fixée par le texte », relectures dites en mots, bandeau des références non
 *     validées ; filtres envoyés au serveur ; téléphone, FR et NL, axe-core, réponse inattendue.
 *   - Fiche : versions en vigueur, ancienne et à venir ; source ouverte seulement en https, sans accès à la page d'origine.
 *   - Responsable : création, version, relecture, désactivation, avec le corps exact envoyé ; gestionnaire : lecture seule.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';

let role = 'responsable';
vi.mock('../contexts/AuthContext', () => {
  const entite = { id: 1, code: 'AA', nom_fr: 'Administration fictive', nom_nl: 'Fictief bestuur' };
  return {
    useAuth: () => ({
      user: { id: 3, email: 'r@exemple.test', first_name: 'Rita', last_name: 'Responsable', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'complet' },
      loading: false, isAdmin: false, entite, roles: [role],
    }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});
import TypesControlePage from '../pages/TypesControlePage';
import { ECRANS, SCREEN_WORDS } from '../kit/kit-config';
import { ROUTE_MODULE } from '../moduleMap';
import { topicForPath } from '../help';
import { accesEcran } from '../components/Chatbot';
import { frequenceControle, sourceSure, typesValides } from '../controles';

const R = (code: string, permissions: string[]) => ({ code, portee: 'entite', defaut: false, label_fr: code, label_nl: code, description_fr: 'd', description_nl: 'd', permissions });
const ROLES = [R('responsable', ['demandes:traiter', 'controles:regler']), R('gestionnaire', ['demandes:traiter']), R('agent', ['demandes:creer'])];
const V = (numero: number, extra = {}) => ({ id: numero, numero, date_effet: null, texte_fr: 'Texte fictif', texte_nl: 'Fictieve tekst', article: '6, § 2', source_url: 'https://exemple.test/texte',
  frequence_nombre: 1, frequence_unite: 'annee', organisme_agree: 1, precision_fr: null, precision_nl: null, verifiee_le: null, validee_le: null, ...extra });
const T = (id: number, extra = {}) => ({ id, entite_id: 1, code: `T-${id}`, famille: 'ascenseurs', libelle_fr: `Contrôle ${id}`, libelle_nl: `Keuring ${id}`, is_active: 1, motif_desactivation: null,
  version: V(1), prochaine_version_le: null, ...extra });
const v3 = V(3, { date_effet: '2099-01-01', frequence_nombre: 3, frequence_unite: 'mois', source_url: 'javascript:alert(1)' });
const v2 = V(2, { date_effet: '2024-01-01', frequence_nombre: 6, frequence_unite: 'mois', verifiee_le: '2026-12-01', validee_le: '2026-12-02', precision_fr: 'Précision utile', precision_nl: 'Nuttig' });
const FICHE = { ...T(1), version: v2, prochaine_version_le: '2099-01-01', versions: [v3, v2, V(1)] };

let appels: { methode: string; url: string; corps: Record<string, unknown> | null }[] = [];
let liste: unknown;
let fiche: unknown;
beforeEach(() => {
  appels = []; role = 'responsable'; fiche = FICHE;
  liste = [T(1, { version: v2 }), T(2, { famille: 'aires_jeux', version: V(1, { frequence_nombre: null, frequence_unite: null, article: null, organisme_agree: 0 }) })];
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, o: RequestInit = {}) => {
    const methode = o.method || 'GET';
    appels.push({ methode, url, corps: o.body ? JSON.parse(String(o.body)) : null });
    const ok = (json: unknown) => ({ ok: true, status: 200, statusText: 'x', headers: new Headers(), json: async () => json });
    const page = (data: unknown, total = 2) => ok({ data, meta: { envelope: 1 }, pagination: { total, limit: 200, offset: 0 } });
    if (url.startsWith('/api/roles')) return ok({ data: ROLES, meta: { envelope: 1 } });
    if (url.startsWith('/api/modules')) return page([{ code: 'controles', actif: true }]);
    if (/^\/api\/types-controle\?.*a_valider=1&limit=1$/.test(url)) return page([], 14);
    if (url.startsWith('/api/types-controle?')) return page(liste);
    return ok({ data: fiche, meta: { envelope: 1 } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const ouvrir = (chemin = '/types-controle', lang: 'fr' | 'nl' = 'fr') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}><TypesControlePage /></MemoryRouter></I18nProvider>);
const ecran = (mobile = false) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: mobile ? /max-width/.test(q) : /min-width/.test(q), media: q, onchange: null,
  addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };
const violations = async (el: Element) => (await axe.run(el, AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);
const envoi = (methode: string) => appels.find((a) => a.methode === methode);
const saisir = (nom: string | RegExp, value: string) => fireEvent.change(within(screen.getAllByRole('dialog').slice(-1)[0]).getByLabelText(nom), { target: { value } });
const dater = (nom: string, value: string) => { const c = within(screen.getAllByRole('dialog').slice(-1)[0]).getByLabelText(nom); fireEvent.mouseDown(c); fireEvent.change(c, { target: { value } }); fireEvent.blur(c); };
const valider = (nom: string) => { const b = within(screen.getAllByRole('dialog').slice(-1)[0]).getAllByRole('button', { name: nom }).slice(-1)[0]; fireEvent.click(b); };

describe('règles de l’interface', () => {
  it('menu, module, aide, assistant, mots', () => {
    const acces = { permission: 'demandes:traiter', module: 'controles' };
    expect(ECRANS.find((x) => x.key === '/types-controle')?.acces).toEqual(acces);
    expect(ROUTE_MODULE['/types-controle']).toBe('controles');
    expect(topicForPath('/types-controle')?.id).toBe('types-controle');
    expect(accesEcran('/types-controle')).toEqual(acces);
    expect(SCREEN_WORDS['/types-controle']).toMatch(/reglementaire/);
  });
  it('fréquence, source et lignes : ce qui n’est pas sûr ne passe pas', () => {
    expect(frequenceControle((k) => k, null)).toBe('tcr.frequence.libre');
    expect([sourceSure('javascript:alert(1)'), sourceSure('http://a.test'), sourceSure('https://a.test')]).toEqual([null, null, 'https://a.test']);
    expect(typesValides([null, 'x', {}, T(1)]).length).toBe(1);
    expect(typesValides({})).toEqual([]);
  });
});

describe('liste', () => {
  it('texte, fréquence, relectures en mots, bandeau ; sans violation axe-core', async () => {
    ecran();
    const { container } = ouvrir();
    expect(await screen.findByRole('heading', { level: 1, name: 'Types de contrôle' })).toBeInTheDocument();
    expect(await screen.findByText('Tous les 6 mois')).toBeInTheDocument();
    expect(screen.getByText('Texte fictif, article 6, § 2')).toBeInTheDocument();
    expect(screen.getByText('Non fixée par le texte')).toBeInTheDocument();
    expect(screen.getByText('Validée par le conseiller le 02/12/2026')).toBeInTheDocument();
    expect(screen.getByText('À relire à la source')).toBeInTheDocument();
    expect(await screen.findByText(/^14 références ne sont pas encore validées/)).toBeInTheDocument();
    expect(await violations(container)).toEqual([]);
  });

  it('le nom du contrôle ouvre sa fiche (aucun bouton hors du cadre à 1280 px)', async () => {
    ecran();
    ouvrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Contrôle 1' }));
    expect(await screen.findByRole('region', { name: 'Version 2' })).toBeInTheDocument();
  });

  it('filtres envoyés au serveur', async () => {
    ecran();
    ouvrir();
    await screen.findByText('Contrôle 1');
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Famille' }));
    fireEvent.click(await screen.findByTitle('Levage'));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Relecture' }));
    fireEvent.click(await screen.findByTitle('À relire à la source'));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Voir les désactivés' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Chercher un contrôle' }), { target: { value: 'pont' } });
    await waitFor(() => expect(appels.some((a) => ['q=pont', 'famille=levage', 'a_verifier=1', 'is_active=0'].every((x) => a.url.includes(x)))).toBe(true));
  });

  it('gestionnaire : lecture seule ; agent : rien ; réponse inattendue ; NL sur téléphone', async () => {
    ecran();
    role = 'gestionnaire';
    const a = ouvrir('/types-controle?type=1');
    await screen.findByRole('region', { name: 'Version 2' });
    for (const n of ['Nouveau type de contrôle', 'Nouvelle version', 'Désactiver', 'Modifier les libellés']) expect(screen.queryByRole('button', { name: n })).toBeNull();
    expect(screen.queryByRole('button', { name: /Noter la relecture/ })).toBeNull();
    a.unmount();
    role = 'agent';
    const b = ouvrir();
    await waitFor(() => expect(appels.length).toBeGreaterThan(0));
    expect(b.container.textContent).toBe('');
    b.unmount();
    role = 'responsable'; ecran(true); liste = { inattendu: true }; fiche = null;
    ouvrir('/types-controle?type=1', 'nl');
    expect(await screen.findByRole('heading', { level: 1, name: 'Soorten keuringen' })).toBeInTheDocument();
    expect(await screen.findByText('Geen soort keuring voor deze filters.')).toBeInTheDocument();
  });
});

describe('fiche', () => {
  it('trois versions : à venir, en vigueur, ancienne ; source en https seulement ; sans violation axe-core', async () => {
    ecran();
    ouvrir('/types-controle?type=1');
    const courante = await screen.findByRole('region', { name: 'Version 2' });
    expect(within(courante).getByText('En vigueur')).toBeInTheDocument();
    expect(within(courante).getByText('Précision utile')).toBeInTheDocument();
    const lien = within(courante).getByRole('link');
    expect([lien.getAttribute('href'), lien.getAttribute('rel')]).toEqual(['https://exemple.test/texte', 'noopener noreferrer']);
    const avenir = screen.getByRole('region', { name: 'Version 3' });
    expect(within(avenir).getByText('À venir')).toBeInTheDocument();
    expect(within(avenir).queryByRole('link')).toBeNull();
    expect(within(screen.getByRole('region', { name: 'Version 1' })).getByText('Ancienne')).toBeInTheDocument();
    expect(await violations(screen.getByRole('dialog'))).toEqual([]);
  });

  it('nouvelle version : reprend la dernière, date d’effet obligatoire, fréquence complète ou vide', async () => {
    ecran();
    ouvrir('/types-controle?type=1');
    fireEvent.click(await screen.findByRole('button', { name: /Nouvelle version/ }));
    await screen.findByRole('button', { name: 'Ajouter la version' });
    saisir('Fréquence : tous les', '');
    valider('Ajouter la version');
    expect((await screen.findAllByText('Donnez le nombre et l’unité, ou videz les deux.')).length).toBeGreaterThan(0);
    expect(screen.getByText('Ce champ est obligatoire.')).toBeInTheDocument();
    expect(envoi('POST')).toBeUndefined();
    saisir('Fréquence : tous les', '2');
    saisir('Page officielle', 'https://exemple.test/v4');
    dater('Date d’effet', '01/02/2099');
    valider('Ajouter la version');
    await waitFor(() => expect(envoi('POST')).toBeDefined());
    expect(envoi('POST')).toEqual({ methode: 'POST', url: '/api/types-controle/1/versions', corps: { texte_fr: 'Texte fictif', texte_nl: 'Fictieve tekst', article: '6, § 2',
      frequence_nombre: 2, frequence_unite: 'mois', organisme_agree: 1, date_effet: '2099-02-01', source_url: 'https://exemple.test/v4', precision_fr: null, precision_nl: null, verifiee_le: null } });
  });

  it('relecture de la version choisie ; désactivation motivée', async () => {
    ecran();
    ouvrir('/types-controle?type=1');
    fireEvent.click(await screen.findByRole('button', { name: 'Noter la relecture · Version 1' }));
    await screen.findByText(/^Pour la version 1/);
    dater('Validée par le conseiller en prévention le', '05/01/2026');
    valider('Enregistrer');
    await waitFor(() => expect(envoi('POST')?.corps).toEqual({ numero: 1, verifiee_le: null, validee_le: '2026-01-05' }));
    await waitFor(() => expect(screen.queryByText(/^Pour la version 1/)).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: /Désactiver/ }));
    await screen.findByLabelText('Motif');
    valider('Désactiver');
    expect(await screen.findByText('Ce champ est obligatoire.')).toBeInTheDocument();
    saisir('Motif', ' Sans objet ');
    valider('Désactiver');
    await waitFor(() => expect(envoi('DELETE')?.corps).toEqual({ motif: 'Sans objet' }));
  });

  it('type désactivé : motif lu, remise en route', async () => {
    ecran();
    fiche = { ...FICHE, is_active: 0, motif_desactivation: 'Vendu' };
    ouvrir('/types-controle?type=1');
    expect(await screen.findByText('Désactivé : Vendu')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Nouvelle version/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Remettre en route/ }));
    await waitFor(() => expect(envoi('PUT')?.corps).toEqual({ is_active: 1 }));
  });
});

describe('création', () => {
  it('code en majuscules, champs obligatoires dits, corps exact ; sans violation axe-core', async () => {
    ecran();
    ouvrir();
    fireEvent.click(await screen.findByRole('button', { name: /Nouveau type de contrôle/ }));
    await screen.findByLabelText('Code');
    expect(await violations(screen.getByRole('dialog'))).toEqual([]);
    valider('Créer');
    await waitFor(() => expect(screen.getAllByText('Ce champ est obligatoire.').length).toBe(6));
    saisir('Code', 'porte-1');
    fireEvent.mouseDown(within(screen.getByRole('dialog')).getByLabelText('Famille'));
    fireEvent.click((await screen.findAllByTitle('Autre')).slice(-1)[0]);
    saisir('Libellé en français', 'Porte'); saisir('Libellé en néerlandais', 'Deur');
    saisir('Texte légal en français', 'Texte'); saisir('Texte légal en néerlandais', 'Tekst');
    saisir('Précision en français', 'Seule');
    valider('Créer');
    expect(await screen.findByText('Écrivez la précision dans les deux langues, ou dans aucune.')).toBeInTheDocument();
    saisir('Précision en néerlandais', 'Ook');
    valider('Créer');
    await waitFor(() => expect(envoi('POST')).toBeDefined());
    expect(envoi('POST')?.corps).toEqual({ code: 'PORTE-1', famille: 'autre', libelle_fr: 'Porte', libelle_nl: 'Deur', texte_fr: 'Texte', texte_nl: 'Tekst', article: null, frequence_nombre: null,
      frequence_unite: null, organisme_agree: 0, date_effet: null, source_url: null, precision_fr: 'Seule', precision_nl: 'Ook', verifiee_le: null });
  });
});
