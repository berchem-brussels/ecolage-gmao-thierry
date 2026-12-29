/**
 * 0.37.0 (étape 30, point 2 ; CTL-02, CTL-03) : écran « Contrôles réglementaires ».
 *   - Menu, module, aide, assistant, mots ; échéancier dit en mots ; remarques à lever par délai ; filtres ; adresse d'une
 *     alerte (?controle=) ; téléphone, NL, réponse inattendue ; axe-core.
 *   - Fiche : passages, rapports, remarques ; gestionnaire agit, lecteur du service lit.
 *   - Formulaires : corps exacts (suivre, enregistrer avec remarques et rapport, corriger, lever, annuler, fiche) ; un rapport
 *     refusé n'efface pas le passage.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import { resetRolesCache } from '../useRoles';

let role = 'gestionnaire';
vi.mock('../contexts/AuthContext', () => {
  const entite = { id: 1, code: 'AA', nom_fr: 'Administration fictive', nom_nl: 'Fictief bestuur' };
  return {
    useAuth: () => ({ user: { id: 3, email: 'g@exemple.test', first_name: 'Gil', last_name: 'Gestion', entites: [entite], entite_active_id: 1, preferred_lang: 'fr', ui_mode: 'complet' },
      loading: false, isAdmin: false, entite, roles: [role] }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});
import ControlesPage from '../pages/ControlesPage';
import { ECRANS, SCREEN_WORDS } from '../kit/kit-config';
import { ROUTE_MODULE } from '../moduleMap';
import { topicForPath } from '../help';
import { accesEcran } from '../components/Chatbot';
import { delaiEnMots } from '../controles';
import { translations } from '../i18n';

const R = (code: string, permissions: string[]) => ({ code, portee: 'entite', defaut: false, label_fr: code, label_nl: code, description_fr: 'd', description_nl: 'd', permissions });
const ROLES = [R('gestionnaire', ['demandes:traiter', 'controles:gerer']), R('service', ['demandes:traiter']), R('agent', ['demandes:creer'])];
const C = (id: number, extra = {}) => ({ id, reference: `CR-000${id}`, type_id: 7, type_code: 'ASC-SEM', type_libelle_fr: 'Ascenseur semestriel', type_libelle_nl: 'Lift halfjaarlijks', famille: 'ascenseurs',
  lieu_id: 5, lieu_code: 'A0', lieu_nom_fr: 'Rez', lieu_nom_nl: 'Gelijkvloers', equipement_id: 9, equipement_code: 'ASC-01', equipement_nom_fr: 'Ascenseur', equipement_nom_nl: 'Lift', batiment_id: 2, batiment_code: 'CL-A',
  batiment_nom_fr: 'Crèche', batiment_nom_nl: 'Kinderdagverblijf', prestataire_id: 4, prestataire_nom: 'Contrôles réunis', prochaine_echeance: '2027-01-15', etat: 'proche', jours_restants: 18, is_active: 1,
  motif_desactivation: null, cible_active: 1, frequence_nombre: 6, frequence_unite: 'mois', organisme_agree: 1, reference_validee: 0, dernier_passage: { id: 31, date_controle: '2026-07-15', resultat: 'remarques' }, remarques_ouvertes: 1, ...extra });
const REM = (id: number, extra = {}) => ({ id, passage_id: 31, ordre: id, texte: `Remarque numéro ${id}`, delai_le: null, etat: 'ouverte', levee_le: null, explication: null, demande_id: null, demande_numero: null, demande_etat: null, ...extra });
const PASS = { id: 31, date_controle: '2026-07-15', prestataire_id: 4, organisme: 'Contrôles réunis', resultat: 'remarques', commentaire: null, prochaine_echeance: '2027-01-15', raison_echeance: null, annule: 0, motif_annulation: null,
  version_numero: 1, remarques: [REM(1, { delai_le: '2026-09-01' }), REM(2, { etat: 'levee', levee_le: '2026-08-01', explication: 'Pièce remplacée' })], rapports: [{ id: 71, numero: 1, nom: 'r.pdf', type: 'application/pdf', octets: 2048, created_at: '2026-07-16 08:00:00' }] };
const ANNULE = { ...PASS, id: 32, date_controle: '2026-07-16', resultat: 'conforme', annule: 1, motif_annulation: 'Mauvais appareil', remarques: [], rapports: [] };

let appels: { methode: string; url: string; corps: unknown }[] = [];
let liste: unknown; let remarques: unknown; let fiche: unknown; let refusRapport = false; let tableau: unknown; let total = 2;
const LC = (id: number | null, code: string | null, extra = {}) => ({ batiment_id: id, batiment_code: code, batiment_nom_fr: code && `Nom ${code}`, batiment_nom_nl: code && `Naam ${code}`, is_active: 1, total: 0, a_jour: 0, proches: 0, echus: 0,
  non_conformes: 0, sans_resultat: 0, remarques_ouvertes: 0, remarques_en_retard: 0, references_a_valider: 0, prochaine_echeance: null, a_traiter: 1, ...extra });
const TAB = { etabli_le: '2026-12-28', lignes: [LC(2, 'CL-A', { total: 5, a_jour: 2, proches: 1, echus: 2, non_conformes: 1, remarques_ouvertes: 3, prochaine_echeance: '2026-12-01' }), LC(6, 'CL-B'), LC(null, null, { total: 1, a_jour: 1 })],
  totaux: { batiments: 2, sans_controle: 1, total: 6, a_jour: 3, proches: 1, echus: 2, non_conformes: 1, sans_resultat: 0, remarques_ouvertes: 3, remarques_en_retard: 1, references_a_valider: 4 } };
beforeEach(() => {
  appels = []; role = 'gestionnaire'; refusRapport = false; tableau = TAB; total = 2;
  liste = [C(1), C(2, { etat: 'echu', jours_restants: -3, frequence_nombre: null, frequence_unite: null, dernier_passage: null, remarques_ouvertes: 0, equipement_id: null, equipement_code: null, lieu_id: 2, lieu_code: 'CL-A', lieu_nom_fr: 'Crèche' })];
  remarques = [{ ...REM(1, { delai_le: '2026-09-01' }), en_retard: 1, controle_id: 1, reference: 'CR-0001', date_controle: '2026-07-15', type_libelle_fr: 'Ascenseur semestriel', type_libelle_nl: 'Lift', lieu_code: 'A0', lieu_nom_fr: 'Rez', lieu_nom_nl: 'G', equipement_code: null }];
  fiche = { ...C(1), passages: [ANNULE, PASS], passage_id: 31 };
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, o: RequestInit = {}) => {
    const methode = o.method || 'GET';
    appels.push({ methode, url, corps: typeof o.body === 'string' ? JSON.parse(o.body) : o.body ?? null });
    const rep = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => json });
    const page = (data: unknown) => rep({ data, meta: { envelope: 1 }, pagination: { total, limit: 200, offset: 0 } });
    if (url.startsWith('/api/roles')) return rep({ data: ROLES, meta: { envelope: 1 } });
    if (url.startsWith('/api/modules')) return page([{ code: 'controles', actif: true }]);
    if (url.startsWith('/api/controles/remarques?') || url === '/api/controles/remarques') return page(remarques);
    if (url.startsWith('/api/controles/conformite')) return rep({ data: tableau, meta: { envelope: 1 } });
    if (url.startsWith('/api/controles?')) return page(liste);
    if (url.startsWith('/api/lieux?')) return page([{ id: 2, code: 'CL-A', nom_fr: 'Crèche', nom_nl: 'K' }]);
    if (url.startsWith('/api/equipements?')) return page([{ id: 9, code: 'ASC-01', nom_fr: 'Ascenseur', nom_nl: 'Lift', lieu_code: 'A0' }]);
    if (url.startsWith('/api/prestataires?')) return page([{ id: 4, nom: 'Contrôles réunis' }]);
    if (url.startsWith('/api/types-controle?')) return page([{ id: 7, code: 'ASC-SEM', libelle_fr: 'Ascenseur semestriel', libelle_nl: 'L', version: { frequence_nombre: 6, frequence_unite: 'mois' } }]);
    if (url.startsWith('/api/categories/arbre')) return rep({ data: { domaines: [{ id: 50, libelle_fr: 'Ascenseurs', libelle_nl: 'Liften', natures: [] }] }, meta: { envelope: 1 } });
    if (url.endsWith('/rapports') && refusRapport) return rep({ error: true, code: 'FILE_TYPE', message: 'Type refusé.' }, 400);
    if (url.endsWith('/fiche')) return rep({ data: { id: 81, numero: 'AA-DI-2026-00081' }, meta: { envelope: 1 } });
    return rep({ data: fiche, meta: { envelope: 1 } });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const ouvrir = (chemin = '/controles', lang: 'fr' | 'nl' = 'fr') => render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[chemin]}><ControlesPage /></MemoryRouter></I18nProvider>);
const ecran = (mobile = false) => vi.stubGlobal('matchMedia', (q: string) => ({ matches: mobile ? /max-width/.test(q) : /min-width/.test(q), media: q, onchange: null,
  addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };
const violations = async (el: Element) => (await axe.run(el, AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);
const envoi = (methode: string, fin = '') => appels.find((a) => a.methode === methode && a.url.endsWith(fin));
const fen = () => screen.getAllByRole('dialog').slice(-1)[0];
const saisir = (nom: string | RegExp, value: string) => fireEvent.change(within(fen()).getByLabelText(nom), { target: { value } });
const dater = (nom: string | RegExp, value: string) => { const c = within(fen()).getByLabelText(nom); fireEvent.mouseDown(c); fireEvent.change(c, { target: { value } }); fireEvent.blur(c); };
const valider = (nom: string) => fireEvent.click(within(fen()).getAllByRole('button', { name: nom }).slice(-1)[0]);
const choisir = async (nom: string, titre: string | RegExp) => { fireEvent.mouseDown(within(fen()).getByLabelText(nom)); fireEvent.click((await screen.findAllByTitle(titre)).slice(-1)[0]); };

describe('règles de l’interface', () => {
  it('menu, module, aide, assistant, mots ; délais en mots', () => {
    const acces = { permission: 'demandes:traiter', module: 'controles' };
    expect(ECRANS.find((x) => x.key === '/controles')?.acces).toEqual(acces);
    expect(ROUTE_MODULE['/controles']).toBe('controles');
    expect(topicForPath('/controles')?.id).toBe('controles');
    expect(accesEcran('/controles')).toEqual(acces);
    expect(SCREEN_WORDS['/controles']).toMatch(/organisme/);
    const t = (k: string) => translations[k].fr;
    expect([0, 1, 12, -1, -3].map((n) => delaiEnMots(t, n))).toEqual(['aujourd’hui', 'demain', 'dans 12 jours', 'depuis hier', 'depuis 3 jours']);
  });
});

describe('échéancier et remarques', () => {
  it('échéances, résultats et remarques en mots ; sans violation axe-core', async () => {
    ecran();
    const { container } = ouvrir();
    expect(await screen.findByRole('heading', { level: 1, name: 'Contrôles réglementaires' })).toBeInTheDocument();
    expect(await screen.findByText('Bientôt échu')).toBeInTheDocument();
    for (const x of ['dans 18 jours', 'Échu', 'depuis 3 jours', 'Conforme avec remarques', 'Aucun enregistré', 'CR-0002 · Non fixée par le texte', 'ASC-01 · Ascenseur (A0 · Rez)']) expect(screen.getByText(x)).toBeInTheDocument();
    expect(await screen.findByRole('tab', { name: 'Remarques à lever (2)' })).toBeInTheDocument();
    expect(await violations(container)).toEqual([]);
  });
  it('filtres envoyés ; onglet des remarques, en retard dit', async () => {
    ecran();
    ouvrir('/controles?etat=echu&lieu=2');
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/controles?') && a.url.includes('etat=echu') && a.url.includes('lieu_id=2'))).toBe(true));
    fireEvent.click(await screen.findByRole('tab', { name: 'Remarques à lever (2)' }));
    expect(await screen.findByText('Remarque numéro 1')).toBeInTheDocument();
    expect(screen.getByText('En retard')).toBeInTheDocument();
    expect(appels.some((a) => a.url.startsWith('/api/controles/remarques?') && a.url.includes('lieu_id=2'))).toBe(true);
  });
  it('sans droit de gérer : lecture seule ; agent : rien ; NL au téléphone, réponse inattendue', async () => {
    ecran();
    role = 'service';
    const a = ouvrir('/controles?controle=1');
    await screen.findByRole('region', { name: 'Contrôle du 15/07/2026' });
    for (const n of [/Suivre un contrôle/, /Enregistrer un contrôle fait/, /Lever la remarque/, /Déposer un rapport/, /Annuler cet/, /Retirer/]) expect(screen.queryByRole('button', { name: n })).toBeNull();
    a.unmount();
    role = 'agent';
    const b = ouvrir();
    await waitFor(() => expect(appels.length).toBeGreaterThan(0));
    expect(b.container.textContent).toBe('');
    b.unmount();
    role = 'gestionnaire'; ecran(true); liste = 'x'; remarques = null; fiche = {};
    ouvrir('/controles?controle=1', 'nl');
    expect(await screen.findByText('Geen keuring voor deze filters.')).toBeInTheDocument();
  });
});

describe('plus de contrôles qu’une page', () => {
  it('total du serveur, page suivante demandée, retour à la première page avec un filtre ; remarques comptées au total', async () => {
    ecran();
    total = 230;
    ouvrir();
    expect(await screen.findByRole('tab', { name: 'Remarques à lever (230)' })).toBeInTheDocument();
    expect(screen.getByText('230 contrôles')).toBeInTheDocument();
    fireEvent.click(await screen.findByTitle('2'));
    await waitFor(() => expect(appels.some((a) => a.url === '/api/controles?limit=50&offset=50')).toBe(true));
    appels = [];
    fireEvent.click(screen.getByRole('checkbox', { name: 'Avec remarques ouvertes' }));
    await waitFor(() => expect(appels.some((a) => a.url === '/api/controles?remarques=1&limit=50&offset=0')).toBe(true));
    expect(appels.some((a) => /remarques=1.*offset=50/.test(a.url))).toBe(false);
  });
});

describe('tableau de conformité (CTL-04)', () => {
  it('bâtiment oublié dit en mots, avertissement daté, totaux ; axe-core', async () => {
    ecran();
    const { container } = ouvrir('/controles?onglet=batiments');
    expect(await screen.findByText('CL-A · Nom CL-A')).toBeInTheDocument();
    expect(screen.getByText('Aucun contrôle suivi')).toBeInTheDocument();
    expect(screen.getByText('Hors bâtiment (sites)')).toBeInTheDocument();
    expect(screen.getByText(/^Situation au 28\/12\/2026.*n’atteste pas la conformité d’un bâtiment\. Référence légale à valider pour 4 contrôle\(s\) sur 6\.$/)).toBeInTheDocument();
    expect(await violations(container)).toEqual([]);
  });
  it('filtres envoyés ; un nombre ouvre l’échéancier avec ses filtres et eux seuls', async () => {
    ecran();
    ouvrir('/controles?onglet=batiments&etat=proche');
    await screen.findByText('CL-A · Nom CL-A');
    fireEvent.click(screen.getByRole('checkbox', { name: 'À traiter seulement' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Famille' }));
    fireEvent.click(await screen.findByTitle('Levage'));
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/controles/conformite?') && a.url.includes('a_traiter=1') && a.url.includes('famille=levage'))).toBe(true));
    appels = [];
    fireEvent.click(await screen.findByRole('button', { name: '1 · Non conformes · CL-A · Nom CL-A' }));
    await waitFor(() => expect(appels.map((a) => a.url)).toContain('/api/controles?lieu_id=2&famille=levage&resultat=non_conforme&limit=50&offset=0'));
    expect(screen.getByRole('tab', { name: 'Échéancier' })).toHaveAttribute('aria-selected', 'true');
  });
  it('réponse inattendue : dite, sans tomber', async () => {
    ecran(true);
    tableau = { lignes: 3 };
    ouvrir('/controles?onglet=batiments');
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/controles/conformite'))).toBe(true));
    expect(screen.queryByText(/Situation au/)).toBeNull();
  });
});

describe('fiche', () => {
  it('passages, rapports, remarques, référence à valider ; annulation du dernier valable seulement ; axe-core', async () => {
    ecran();
    ouvrir('/controles?controle=1');
    const p = await screen.findByRole('region', { name: 'Contrôle du 15/07/2026' });
    expect(within(p).getByRole('link', { name: /Rapport 1/ })).toHaveAttribute('href', '/api/controles/rapports/71/fichier');
    expect(within(p).getByText('Pièce remplacée')).toBeInTheDocument();
    expect(within(p).getByText('En retard')).toBeInTheDocument();
    expect(within(p).getByText('Levée le 01/08/2026')).toBeInTheDocument();
    const x = screen.getByRole('region', { name: 'Contrôle du 16/07/2026' });
    expect(within(x).getByText('Annulé : Mauvais appareil')).toBeInTheDocument();
    expect(within(x).queryByRole('button')).toBeNull();
    expect(screen.getByText(/pas encore validée par le conseiller/)).toBeInTheDocument();
    expect(await violations(fen())).toEqual([]);
    fireEvent.click(within(p).getByRole('button', { name: /Annuler cet enregistrement/ }));
    await screen.findByLabelText('Motif');
    saisir('Motif', 'Erreur'); valider('Annuler l’enregistrement');
    await waitFor(() => expect(envoi('POST')).toEqual({ methode: 'POST', url: '/api/controles/passages/31/annuler', corps: { motif: 'Erreur' } }));
  });
  it('lever une remarque ; créer sa fiche', async () => {
    ecran();
    ouvrir('/controles?controle=1');
    fireEvent.click(await screen.findByRole('button', { name: 'Lever la remarque · Remarque numéro 1' }));
    await screen.findByLabelText('Ce qui a été fait');
    dater('Réglée le', '02/08/2026'); saisir('Ce qui a été fait', 'Tube remplacé'); valider('Lever');
    await waitFor(() => expect(envoi('POST', '/lever')).toEqual({ methode: 'POST', url: '/api/controles/remarques/1/lever', corps: { explication: 'Tube remplacé', levee_le: '2026-08-02' } }));
    await waitFor(() => expect(screen.queryByLabelText('Ce qui a été fait')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Créer une fiche · Remarque numéro 1' }));
    await screen.findByLabelText('Catégorie');
    await choisir('Catégorie', 'Ascenseurs');
    valider('Créer la fiche');
    await waitFor(() => expect(envoi('POST', '/fiche')?.corps).toEqual({ categorie_id: 50 }));
  });
  it('corriger l’échéance demande une raison', async () => {
    ecran();
    ouvrir('/controles?controle=1');
    fireEvent.click(await screen.findByRole('button', { name: /Modifier/ }));
    await screen.findByLabelText('Organisme habituel');
    expect(screen.queryByLabelText('Pourquoi changer l’échéance')).toBeNull();
    dater('Prochaine échéance', '01/02/2027');
    await screen.findByLabelText('Pourquoi changer l’échéance');
    saisir('Pourquoi changer l’échéance', 'Déplacé'); valider('Enregistrer');
    await waitFor(() => expect(envoi('PUT')?.corps).toEqual({ prestataire_id: 4, prochaine_echeance: '2027-02-01', raison: 'Déplacé' }));
  });
});

describe('formulaires', () => {
  it('suivre un contrôle : champs obligatoires dits, corps exact ; axe-core', async () => {
    ecran();
    ouvrir();
    fireEvent.click(await screen.findByRole('button', { name: /Suivre un contrôle/ }));
    await screen.findByLabelText('Type de contrôle');
    expect(await violations(fen())).toEqual([]);
    valider('Suivre');
    await waitFor(() => expect(screen.getAllByText('Ce champ est obligatoire.').length).toBe(3));
    await choisir('Type de contrôle', 'Ascenseur semestriel (Tous les 6 mois)');
    await choisir('Équipement', 'ASC-01 · Ascenseur (A0)');
    dater('Prochaine échéance', '15/01/2027'); valider('Suivre');
    await waitFor(() => expect(envoi('POST')).toEqual({ methode: 'POST', url: '/api/controles', corps: { type_id: 7, equipement_id: 9, prochaine_echeance: '2027-01-15' } }));
  });
  it('enregistrer : remarques seulement si le résultat en a ; rapport après ; un rapport refusé garde le contrôle', async () => {
    ecran();
    refusRapport = true;
    ouvrir('/controles?controle=1');
    fireEvent.click(await screen.findByRole('button', { name: /Enregistrer un contrôle fait/ }));
    await screen.findByLabelText('Date du contrôle');
    expect(screen.queryByLabelText('Remarque 1')).toBeNull();
    dater('Date du contrôle', '10/12/2026');
    fireEvent.click(within(fen()).getByRole('radio', { name: 'Non conforme' }));
    await screen.findByLabelText('Remarque 1');
    expect(await violations(fen())).toEqual([]);
    saisir('Remarque 1', ' Câble usé '); dater('Remarque 1, à régler avant le', '10/01/2027');
    const f = new File(['%PDF'], 'rapport.pdf', { type: 'application/pdf' });
    fireEvent.change(within(fen()).getByLabelText('Rapport de l’organisme'), { target: { files: [f] } });
    valider('Enregistrer');
    expect(await screen.findByText('Ce champ est obligatoire.')).toBeInTheDocument();
    expect(envoi('POST')).toBeUndefined();
    dater('Prochaine échéance', '10/03/2027');
    valider('Enregistrer');
    await waitFor(() => expect(envoi('POST', '/passages')?.corps).toEqual({ date_controle: '2026-12-10', resultat: 'non_conforme', prestataire_id: 4, prochaine_echeance: '2027-03-10', remarques: [{ texte: 'Câble usé', delai_le: '2027-01-10' }] }));
    await waitFor(() => expect(envoi('POST', '/passages/31/rapports')).toBeDefined());
    expect(await screen.findByText(/le rapport n’a pas pu être joint.*Type refusé/)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByLabelText('Date du contrôle')).toBeNull());
  });
  it('sans fréquence légale : la date suivante est obligatoire', async () => {
    ecran();
    fiche = { ...C(1, { frequence_nombre: null, frequence_unite: null }), passages: [] };
    ouvrir('/controles?controle=1');
    fireEvent.click(await screen.findByRole('button', { name: /Enregistrer un contrôle fait/ }));
    await screen.findByLabelText('Date du contrôle');
    dater('Date du contrôle', '10/12/2026');
    fireEvent.click(within(fen()).getByRole('radio', { name: 'Conforme' }));
    valider('Enregistrer');
    expect(await screen.findByText('Ce champ est obligatoire.')).toBeInTheDocument();
    expect(envoi('POST')).toBeUndefined();
  });
});
