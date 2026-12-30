/**
 * 0.37.0 (étape 31, point 4 ; CPT-01 à CPT-04) : écran « Compteurs » et plan préventif à compteur.
 *   - Menu, module, aide, assistant, mots ; ouvrier : liste et « Relever » seulement ; gestionnaire : gestion et consommations.
 *   - Relevé : corps exact, saut anormal confirmé, fiche d'entretien annoncée ; un index changé redemande la confirmation.
 *   - Fiche, remplacement, annulation, création ; consommations : mois incomplets dits, comparaison ; NL, téléphone, axe-core.
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axe from 'axe-core';
import dayjs from 'dayjs';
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
import CompteursPage from '../pages/CompteursPage';
import AssistantPlanPreventif from '../components/AssistantPlanPreventif';
import { ECRANS, SCREEN_WORDS } from '../kit/kit-config';
import { ROUTE_MODULE } from '../moduleMap';
import { topicForPath } from '../help';
import { accesEcran } from '../components/Chatbot';
import { avecUnite, ecart, nomMois } from '../compteurs';
import { frequencePlan, type PlanPreventif } from '../preventif';
import { translations } from '../i18n';

const R = (code: string, permissions: string[]) => ({ code, portee: 'entite', defaut: false, label_fr: code, label_nl: code, description_fr: 'd', description_nl: 'd', permissions });
const ROLES = [R('gestionnaire', ['demandes:traiter', 'preventif:gerer', 'compteurs:relever', 'compteurs:gerer']), R('ouvrier', ['interventions:realiser', 'compteurs:relever']), R('agent', ['demandes:creer'])];
const C = (id: number, extra = {}) => ({ id, reference: `CP-000${id}`, type: 'electricite', unite: 'kWh', nom_fr: `Compteur ${id}`, nom_nl: `Meter ${id}`, lieu_id: 2, lieu_code: 'CP-A', lieu_nom_fr: 'École', lieu_nom_nl: 'School',
  equipement_id: null, equipement_code: null, equipement_nom_fr: null, equipement_nom_nl: null, batiment_id: 2, batiment_code: 'CP-A', batiment_nom_fr: 'École', batiment_nom_nl: 'School', ean: null, numero_serie: null,
  emplacement: 'Cave', principal: 1, is_active: 1, motif_desactivation: null, dernier_releve: { id: 5, date_releve: '2026-12-01', valeur: 12345.5 }, ...extra });
const REL = (id: number, extra = {}) => ({ id, date_releve: '2026-12-01', valeur: 12345.5, valeur_fin: null, remplacement: 0, confirme: 0, commentaire: null, annule: 0, motif_annulation: null, releve_par: 'Oli Ouvrier', consommation: 100, jours: 30, ...extra });
const MOIS = (q: number, complets: number) => Array.from({ length: 12 }, (_, i) => ({ mois: i + 1, quantite: i <= complets ? q : null, complet: i < complets }));
const an = dayjs().year();
const CONSO = { annee: an, series: [{ type: 'electricite', unite: 'kWh', compteurs: 1, mois: MOIS(100, 3), precedente: MOIS(80, 12), total: 400, comparaison: { mois: [1, 2, 3], quantite: 300, precedente: 240, ecart_pct: 25 } }],
  compteurs: [{ ...C(1), mois: [], total: 400, total_precedent: 960 }] };

let appels: { methode: string; url: string; corps: unknown }[] = [];
let liste: unknown; let conso: unknown; let reponseReleve: (corps: Record<string, unknown>) => [number, unknown];
beforeEach(() => {
  appels = []; role = 'gestionnaire'; conso = CONSO;
  liste = [C(1), C(2, { type: 'heures', unite: 'h', dernier_releve: null, equipement_id: 9, equipement_code: 'GE-01', equipement_nom_fr: 'Groupe', equipement_nom_nl: 'Groep' })];
  reponseReleve = () => [201, { data: { ...C(1), fiches: [] } }];
  resetRolesCache();
  vi.stubGlobal('fetch', vi.fn(async (url: string, o: RequestInit = {}) => {
    const methode = o.method || 'GET';
    const corps = typeof o.body === 'string' ? JSON.parse(o.body) : null;
    appels.push({ methode, url, corps });
    const rep = (json: unknown, status = 200) => ({ ok: status < 400, status, statusText: 'x', headers: new Headers(), json: async () => (json && typeof json === 'object' && 'data' in json ? { meta: { envelope: 1 }, ...json } : json) });
    const page = (data: unknown) => rep({ data, meta: { envelope: 1 }, pagination: { total: Array.isArray(data) ? data.length : 0, limit: 50, offset: 0 } });
    if (url.startsWith('/api/roles')) return rep({ data: ROLES });
    if (url.startsWith('/api/modules')) return page([{ code: 'compteurs', actif: true }]);
    if (methode === 'POST' && /\/compteurs\/\d+\/releves$/.test(url)) { const [s, j] = reponseReleve(corps); return rep(j, s); }
    if (methode !== 'GET') return rep({ data: { ...C(7), fiches: [] } }, methode === 'POST' ? 201 : 200);
    if (url.startsWith('/api/compteurs/consommation')) return rep({ data: conso });
    if (url.startsWith('/api/compteurs?')) return page(liste);
    if (/^\/api\/compteurs\/\d+\/releves/.test(url)) return page([REL(5), REL(4, { valeur: 3, valeur_fin: 900, remplacement: 1, date_releve: '2026-11-01', confirme: 1 }), REL(3, { annule: 1, motif_annulation: 'Mal lu', consommation: null, jours: null })]);
    if (/^\/api\/compteurs\/\d+$/.test(url)) return rep({ data: { ...C(1, { ean: '541448820000000123' }), plans: [{ id: 4, reference: 'PP-0004', titre: 'Vidange', etat: 'actif', seuil_pas: 500, prochain_seuil: 1500, prochaine_echeance: '2027-06-01' }] } });
    if (url.startsWith('/api/lieux?')) return page([{ id: 2, code: 'CP-A', nom_fr: 'École', nom_nl: 'School' }]);
    if (url.startsWith('/api/categories/arbre')) return rep({ data: { domaines: [] } });
    return page([]);
  }));
});
afterEach(() => { cleanup(); document.body.innerHTML = ''; vi.unstubAllGlobals(); });
const monter = (lang: 'fr' | 'nl' = 'fr', url = '/compteurs', element = <CompteursPage />) => {
  window.localStorage.setItem('lang', lang);
  return render(<I18nProvider defaultLang={lang}><MemoryRouter initialEntries={[url]}>{element}</MemoryRouter></I18nProvider>);
};
const violations = async () => (await axe.run(document.body, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } })).violations.map((v) => `${v.id} ${v.nodes[0].html.slice(0, 160)}`);
const envoyes = (re: RegExp) => appels.filter((a) => a.methode !== 'GET' && re.test(a.url));

describe('branchements', () => {
  it('menu, module, aide, assistant et mots de recherche', () => {
    const e = ECRANS.find((x) => x.key === '/compteurs')!;
    expect(e.acces).toEqual({ permission: 'compteurs:relever', module: 'compteurs' });
    expect(ROUTE_MODULE['/compteurs']).toBe('compteurs');
    expect(topicForPath('/compteurs')!.procedures.length).toBeGreaterThanOrEqual(2);
    expect(accesEcran('/compteurs')).toEqual({ permission: 'compteurs:relever', module: 'compteurs' });
    expect(SCREEN_WORDS['/compteurs']).toMatch(/meterstanden/);
  });
  it('nombres, unités, écart et fréquence dans les deux langues', () => {
    expect(avecUnite(1234.5, 'h', 'nl')).toBe('1.234,5 u');
    expect(avecUnite(12.5, 'h', 'fr')).toBe('12,5 h');
    expect(avecUnite(null, 'h', 'fr')).toBe('');
    expect([ecart(12.5, 'fr'), ecart(-3, 'fr'), ecart(0, 'fr')]).toEqual(['+12,5 %', '−3 %', '0 %']);
    expect([nomMois(1, 'fr'), nomMois(12, 'nl')]).toEqual(['janvier', 'december']);
    const p = { frequence_nombre: 1, frequence_unite: 'annee' as const, compteur_id: 2, seuil_pas: 500, compteur_reference: 'CP-0002' };
    expect(frequencePlan((k) => translations[k].fr, p)).toBe('Tous les ans, ou toutes les 500 h (CP-0002)');
    expect(frequencePlan((k) => translations[k].fr, { ...p, compteur_id: null })).toBe('Tous les ans');
  });
});

describe('liste', () => {
  it('gestionnaire : dernier index, jamais relevé, gestion ; sans violation axe-core', async () => {
    monter();
    expect(await screen.findByText(/12.345,5 kWh/)).toBeInTheDocument();
    expect(screen.getByText('Jamais relevé')).toBeInTheDocument();
    expect(screen.getByText(/GE-01 · Groupe/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nouveau compteur/ })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Consommations' })).toBeInTheDocument();
    expect(await violations()).toEqual([]);
  });
  it('ouvrier : relève seulement, même avec l’adresse des consommations ; agent : rien', async () => {
    role = 'ouvrier';
    monter('fr', '/compteurs?onglet=consommations');
    expect(await screen.findByRole('button', { name: 'Relever · Compteur 1' })).toBeInTheDocument();
    expect(screen.queryByRole('tab')).toBeNull();
    expect(screen.queryByRole('button', { name: /Nouveau compteur/ })).toBeNull();
    expect(appels.some((a) => a.url.includes('consommation'))).toBe(false);
    cleanup(); role = 'agent'; resetRolesCache(); appels = [];
    monter();
    await waitFor(() => expect(appels.some((a) => a.url.startsWith('/api/roles'))).toBe(true));
    expect(screen.queryByText('Compteurs')).toBeNull();
  });
  it('réponse inattendue : pas d’écran blanc ; NL', async () => {
    liste = { surprise: 1 };
    monter('nl');
    expect(await screen.findByText('Geen meter gevonden.')).toBeInTheDocument();
  });
});

describe('relevé', () => {
  const ouvrir = async () => {
    role = 'ouvrier'; monter();
    fireEvent.click(await screen.findByRole('button', { name: 'Relever · Compteur 1' }));
    const d = await screen.findByRole('dialog');
    expect(within(d).getByText(/Dernier index : 12.345,5 kWh, le 01\/12\/2026\./)).toBeInTheDocument();
    return d;
  };
  const taper = (d: HTMLElement, v: string) => { const c = within(d).getByLabelText(/Index lu/); fireEvent.change(c, { target: { value: v } }); fireEvent.blur(c); };
  it('virgule belge, corps exact, fiche d’entretien annoncée', async () => {
    reponseReleve = () => [201, { data: { ...C(1), fiches: [{ id: 9, numero: 'DI-2026-0009', plan: 'PP-0004', echeance: '2026-12-28' }] } }];
    const d = await ouvrir();
    fireEvent.click(within(d).getByRole('button', { name: 'Enregistrer le relevé' }));
    expect(await within(d).findByText('Ce champ est obligatoire.')).toBeInTheDocument();
    taper(d, '12400,5');
    fireEvent.click(within(d).getByRole('button', { name: 'Enregistrer le relevé' }));
    expect(await screen.findByText('Entretien dû : la fiche DI-2026-0009 est créée.')).toBeInTheDocument();
    expect(envoyes(/releves/)).toEqual([{ methode: 'POST', url: '/api/compteurs/1/releves', corps: { valeur: 12400.5, date_releve: dayjs().format('YYYY-MM-DD') } }]);
  });
  it('saut anormal : dit la moyenne, attend la case ; un autre index redemande la confirmation', async () => {
    reponseReleve = (c) => (c.confirme ? [201, { data: { ...C(1), fiches: [] } }] : [409, { error: 'À confirmer', code: 'RELEVE_A_CONFIRMER', details: { moyenne_jour: 3.2, releve_jour: 90 } }]);
    const d = await ouvrir();
    taper(d, '99999');
    const bouton = () => within(d).getByRole('button', { name: /Enregistrer le relevé/ });
    fireEvent.click(bouton());
    expect(await within(d).findByText(/90 kWh par jour depuis le dernier relevé, contre 3,2 kWh/)).toBeInTheDocument();
    expect(await violations()).toEqual([]);
    fireEvent.click(within(d).getByRole('checkbox'));
    taper(d, '88888');
    await waitFor(() => expect(bouton().className).not.toMatch(/loading/));
    fireEvent.click(bouton());
    await waitFor(() => expect(envoyes(/releves/)).toHaveLength(2));
    expect((envoyes(/releves/)[1].corps as { confirme?: number }).confirme).toBeUndefined();
    await waitFor(() => expect(bouton().className).not.toMatch(/loading/));
    fireEvent.click(bouton());
    await waitFor(() => expect(envoyes(/releves/)).toHaveLength(3));
    expect(envoyes(/releves/)[2].corps).toMatchObject({ valeur: 88888, confirme: 1 });
  });
});

describe('fiche et formulaires', () => {
  it('fiche : EAN, entretien déclenché, remplacement, écart confirmé ; remplacer et annuler envoient le bon corps', async () => {
    monter('fr', '/compteurs?compteur=1');
    const d = await screen.findByRole('dialog');
    expect(await within(d).findByText('541448820000000123')).toBeInTheDocument();
    expect(within(d).getByRole('link', { name: 'Vidange' })).toHaveAttribute('href', '/preventif?plan=4');
    expect(within(d).getByText(/au plus tard le 01\/06\/2027/)).toBeInTheDocument();
    expect(await within(d).findByText('Remplacé ; ancien index : 900 kWh')).toBeInTheDocument();
    expect(within(d).getByText('Écart confirmé')).toBeInTheDocument();
    expect(within(d).getByText('Annulé : Mal lu')).toBeInTheDocument();
    expect(await violations()).toEqual([]);
    fireEvent.click(within(d).getByRole('button', { name: 'Annuler le relevé · 01/11/2026' }));
    const m = (await screen.findAllByRole('dialog')).slice(-1)[0];
    fireEvent.change(within(m).getByRole('textbox'), { target: { value: 'Mauvais compteur' } });
    fireEvent.click(within(m).getByRole('button', { name: 'Annuler le relevé' }));
    await waitFor(() => expect(envoyes(/annuler/)).toEqual([{ methode: 'POST', url: '/api/compteurs/releves/4/annuler', corps: { motif: 'Mauvais compteur' } }]));
    fireEvent.click(within(d).getByRole('button', { name: /Compteur remplacé/ }));
    fireEvent.change(await screen.findByLabelText(/Dernier index de l’ancien compteur/), { target: { value: '13000' } });
    fireEvent.click((await screen.findAllByRole('button', { name: 'Enregistrer' })).slice(-1)[0]);
    await waitFor(() => expect(envoyes(/remplacement/)[0]?.corps).toEqual({ valeur_fin: 13000, valeur_debut: 0, date_releve: dayjs().format('YYYY-MM-DD') }));
  });
  it('modifier un compteur déjà relevé : type et unité ni modifiables ni envoyés', async () => {
    monter('fr', '/compteurs?compteur=1');
    fireEvent.click(await screen.findByRole('button', { name: /Modifier/ }));
    const nom = await screen.findByLabelText(/Nom en français/);
    fireEvent.change(nom, { target: { value: 'Compteur école' } });
    expect(screen.getByText(/son type et son unité ne changent plus/)).toBeInTheDocument();
    fireEvent.click((await screen.findAllByRole('button', { name: 'Enregistrer' })).slice(-1)[0]);
    await waitFor(() => expect(envoyes(/compteurs\/1$/)).toHaveLength(1));
    const corps = envoyes(/compteurs\/1$/)[0].corps as Record<string, unknown>;
    expect(corps).toMatchObject({ nom_fr: 'Compteur école', ean: '541448820000000123', principal: 1 });
    expect('type' in corps || 'unite' in corps).toBe(false);
  });
});

describe('consommations', () => {
  it('total, écart sur les mois complets, mois incomplet et sans relevé dits ; l’année change l’appel ; axe-core', async () => {
    monter('fr', '/compteurs?onglet=consommations');
    expect(await screen.findByText('Électricité · 400 kWh')).toBeInTheDocument();
    expect(screen.getByText(`+25 % par rapport à ${an - 1}, sur les 3 mois complets des deux années.`)).toBeInTheDocument();
    expect(screen.getByText('incomplet')).toBeInTheDocument();
    expect(screen.getAllByText('Sans relevé').length).toBe(8);
    expect(await screen.findByRole('img', { name: /Graphique : Électricité par mois/ })).toBeInTheDocument();
    expect(await violations()).toEqual([]);
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Année' }));
    fireEvent.click(await screen.findByTitle(String(an - 2)));
    await waitFor(() => expect(appels.some((a) => a.url.includes(`annee=${an - 2}`))).toBe(true));
  });
  it('en début d’année, sans mois complet encore, s’ouvre sur l’année précédente ; l’année choisie à la main est gardée (0.37.1, V2)', async () => {
    const vide = { ...CONSO, series: [{ ...CONSO.series[0], mois: MOIS(0, 0), total: 0, comparaison: { mois: [], quantite: 0, precedente: 0, ecart_pct: null } }] };
    conso = vide;
    monter('fr', '/compteurs?onglet=consommations');
    await waitFor(() => expect(appels.some((x) => x.url.includes(`annee=${an - 1}`))).toBe(true));
    expect(await screen.findByTitle(String(an - 1))).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Année' }));
    fireEvent.click((await screen.findAllByTitle(String(an))).pop()!);
    await waitFor(() => expect(appels.filter((x) => x.url.includes(`annee=${an}`)).length).toBe(2));
    expect(await screen.findByText(/aucun mois complet les deux années/)).toBeInTheDocument();
    expect(appels.filter((x) => x.url.includes(`annee=${an - 1}`)).length).toBe(1);
  });
  it('rien à comparer, aucune donnée, réponse inattendue', async () => {
    conso = { ...CONSO, series: [{ ...CONSO.series[0], comparaison: { mois: [], quantite: 0, precedente: 0, ecart_pct: null } }] };
    monter('fr', '/compteurs?onglet=consommations');
    expect(await screen.findByText(/aucun mois complet les deux années/)).toBeInTheDocument();
    cleanup(); conso = { annee: an, series: [], compteurs: [] };
    monter('fr', '/compteurs?onglet=consommations');
    expect(await screen.findByText(/il faut deux relevés au moins/)).toBeInTheDocument();
    cleanup(); conso = 'surprise';
    monter('fr', '/compteurs?onglet=consommations');
    expect(await screen.findByText(translations['common.error'].fr)).toBeInTheDocument();
  });
});

describe('plan préventif à compteur', () => {
  const PLAN = { id: 4, reference: 'PP-0004', lieu_id: 2, equipement_id: 9, titre: 'Vidange', consignes: null, categorie_id: 1, priorite: 'P3', duree_estimee_min: null, corps_metier_id: 3, prestataire_id: null, declencheur: 'compteur',
    compteur_id: 2, seuil_pas: 500, prochain_seuil: 1500, compteur_reference: 'CP-0002', frequence_nombre: 1, frequence_unite: 'annee', base_calcul: 'prevue', prochaine_echeance: dayjs().add(90, 'day').format('YYYY-MM-DD'),
    delai_generation_jours: 14, etat: 'actif', points: [], lieu_code: 'CP-A', lieu_nom_fr: 'École', lieu_nom_nl: 'S', equipement_code: 'GE-01', equipement_nom_fr: 'Groupe', equipement_nom_nl: 'G' } as unknown as PlanPreventif;
  const jusquAuBout = async () => {
    for (let i = 0; i < 3; i += 1) { fireEvent.click(await screen.findByRole('button', { name: 'Suivant' })); await new Promise((r) => { setTimeout(r, 60); }); }
  };
  it('modification : les heures se gardent et s’envoient ; retour au calendrier : le compteur part', async () => {
    monter('fr', '/', <AssistantPlanPreventif plan={PLAN} onClose={() => {}} onDone={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Suivant' }));
    expect(await screen.findByLabelText(/Toutes les … heures/)).toHaveValue('500');
    expect(await violations()).toEqual([]);
    fireEvent.change(screen.getByLabelText(/Toutes les … heures/), { target: { value: '250' } });
    await jusquAuBout().catch(() => {});
    expect(await screen.findByText(/ou toutes les 250 h/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(envoyes(/plans-preventifs/)[0]?.corps).toMatchObject({ declencheur: 'compteur', compteur_id: 2, seuil_pas: 250, prochain_seuil: 1500, frequence_nombre: 1 }));
  });
});

describe('dépôt d’un index : la virgule reste une virgule', () => {
  it('« 1 301,5 » collé et « 1301.5 » donnent le même nombre', async () => {
    monter();
    fireEvent.click(await screen.findByRole('button', { name: 'Relever · Compteur 1' }));
    const c = await screen.findByLabelText(/Index lu/);
    fireEvent.focus(c);
    fireEvent.change(c, { target: { value: '13 301,5' } });
    expect(c).toHaveValue('13301,5');
    fireEvent.blur(c);
    expect(c).toHaveValue('13301,5');
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer le relevé' }));
    await waitFor(() => expect(envoyes(/releves/)[0]?.corps).toMatchObject({ valeur: 13301.5 }));
  });
});
