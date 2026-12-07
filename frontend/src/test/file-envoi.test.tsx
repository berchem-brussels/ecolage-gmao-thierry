/**
 * File d'envoi des actions faites sans réseau (0.24.0, étape 20, point 2 ; OUV-07) : envoi direct avec identifiant et
 * heure du geste, mise en file sans réseau ou derrière une action plus ancienne, même identifiant au renvoi, ordre des
 * gestes, refus gardé avec sa raison et actions suivantes de la tâche retenues, arrêt sur erreur du serveur ou sans
 * réseau, effet sur la copie de la fiche et de la journée, photo gardée en fichier, file gardée au changement de jour et
 * effacée pour une autre personne ; écran « Ma journée » (bandeau, étiquette, détail, retrait) ; déconnexion avertie.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axe from 'axe-core';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import * as H from '../horsLigne';
import * as F from '../fileEnvoi';
import * as photo from '../photo';
import { ApiError } from '../api';
import { AuthProvider, RELECTURE_HORS_LIGNE_MS, useAuth, type User } from '../contexts/AuthContext';
import { I18nProvider } from '../contexts/I18nContext';
import { FALLBACK_SETTINGS, SettingsProvider } from '../contexts/SettingsContext';
import { resetRolesCache, type Role } from '../useRoles';
import { redirection } from '../connexion';
import MaJourneePage from '../pages/MaJourneePage';
import AppLayout from '../components/AppLayout';
import SynchroFile from '../components/SynchroFile';
import { PhotosTache } from '../components/demandes/PhotosTache';
import type { Intervention, TacheJournee } from '../demandes';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const CATALOGUE: Role[] = [{ code: 'ouvrier', portee: 'entite', defaut: false, label_fr: 'Ouvrier', label_nl: 'Arbeider', description_fr: 'd', description_nl: 'd', permissions: ['interventions:realiser'] }];
const personne = (id: number) => ({
  id, email: `p${id}@exemple.test`, first_name: `Prénom${id}`, last_name: 'Nom', user_role: 'agent', entite_id: 1, entite_active_id: 1,
  entites: [{ id: 1, code: 'AA', nom_fr: 'Entité A', nom_nl: 'Entiteit A', roles: ['ouvrier'] }], preferred_lang: 'fr', ui_mode: 'simple', theme: 'clair',
  must_change_password: 0, csrf_token: 'jeton', nouveautes: [],
}) as unknown as User;
const lieu = [{ id: 1, code: 'HV', nom_fr: 'Hôtel de ville fictif', nom_nl: 'Fictief gemeentehuis' }];
const MOTIF = { id: 41, code: 'acces', libelle_fr: 'Accès impossible', libelle_nl: 'Geen toegang' };
const tache = (o: Record<string, unknown> = {}) => ({
  id: 5, demande_id: 7, demande_numero: 'AA-DI-2026-00007', demande_etat: 'planifiee', rang: 1, titre: 'Remplacer le néon', etat: 'a_faire',
  date_prevue: '2026-12-03', heure_debut: '08:30', duree_estimee_min: 60, debut_reel: null, fin_reelle: null, priorite: 'P2', danger: 0,
  categorie_libelle_fr: 'Électricité', categorie_libelle_nl: 'Elektriciteit', lieu_chemin: lieu, equipe_id: null, equipe_nom_fr: null, equipe_nom_nl: null,
  ouvriers: [{ id: 1, prenom: 'Prénom1', nom: 'Nom' }], a_moi: 1, actions: ['en_cours', 'terminee'], en_pause: 0, duree_travail_min: null, ...o,
}) as unknown as TacheJournee;
const fiche = (o: Record<string, unknown> = {}) => ({
  tache: { ...tache(o), consignes: null, corps_metier_libelle_fr: null, corps_metier_libelle_nl: null, compte_rendu: null, compte_rendu_le: null, compte_rendu_service: 0,
    compte_rendu_modifiable: 1, en_attente: 0, attente_motif: null, attente_depuis: null, attente_commentaire: null, attente_possible: 1, motifs_attente: [MOTIF],
    signature: { exigee: 0, donnee: 0, signataire: null, le: null, possible: 1 }, repartition: null, ...o },
  demande: { id: 7, numero: 'AA-DI-2026-00007', etat: 'planifiee', priorite: 'P2', danger: 0, categorie_libelle_fr: 'Électricité', categorie_libelle_nl: 'Elektriciteit',
    description: 'Le néon clignote', consignes: null, date_souhaitee: null, creneau: null, lieu_chemin: lieu, photo_lieu: null, acces: null, pieces: [], demandeur: null, beneficiaire: null },
}) as unknown as Intervention;

/** Réseau simulé : appels notés avec leurs en-têtes ; réponses réglables par adresse. */
let hors = false;
let refus: Record<string, { status: number; code: string; message: string }> = {};
let panne = false;
const appels: { methode: string; url: string; id?: string; faitLe?: string; fichier?: string; corps?: unknown }[] = [];
const rep = (data: unknown, { meta = {}, ...extra }: Record<string, unknown> = {}) => ({ ok: true, status: 200, statusText: 'OK', json: async () => ({ data, meta: { envelope: 1, ...(meta as object) }, ...extra }) });
function reseau(f: () => Intervention = () => fiche()) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const h = (init?.headers || {}) as Record<string, string>;
    const body = init?.body;
    appels.push({ methode: init?.method || 'GET', url, id: h['X-Action-Id'], faitLe: h['X-Fait-Le'], fichier: body instanceof FormData ? (body.get('fichier') as File).name : undefined,
      corps: typeof body === 'string' ? JSON.parse(body) : undefined });
    if (hors) throw new TypeError('Failed to fetch');
    const r = Object.entries(refus).find(([k]) => url.includes(k));
    if (r && init?.method && init.method !== 'GET') return { ok: false, status: r[1].status, statusText: 'x', json: async () => ({ error: true, ...r[1] }) };
    if (panne && init?.method === 'POST') return { ok: false, status: 500, statusText: 'x', json: async () => ({ error: true, code: 'INTERNAL', message: 'Erreur interne' }) };
    if (url === '/api/auth/me') return rep(personne(1));
    if (url === '/api/auth/logout') return rep({ ok: true });
    if (url === '/api/roles') return rep(CATALOGUE);
    if (/^\/api\/taches\?vue=/.test(url)) {
      const rows = /vue=jour/.test(url) ? [f().tache] : [];
      return rep(rows, { pagination: { total: rows.length, limit: 50, offset: 0 }, meta: { jour: '2026-12-03' } });
    }
    if (/\/intervention$/.test(url)) return rep(f());
    if (/\/photos$/.test(url)) return rep({ photos: [], plafond: 5, octets_max: 1000, peut_ajouter: 1 });
    return rep(init?.method && init.method !== 'GET' ? f().tache : [], { pagination: { total: 0, limit: 50, offset: 0 } });
  }));
}
const ecritures = () => appels.filter((a) => a.methode !== 'GET');
const enLigne = (v: boolean) => Object.defineProperty(navigator, 'onLine', { configurable: true, value: v });

beforeEach(async () => {
  H.utiliserMagasin(); resetRolesCache(); hors = false; refus = {}; panne = false; appels.length = 0; enLigne(true);
  reseau();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); enLigne(true); });

const brouillon = (type: F.TypeAction, chemin: string, corps: Record<string, unknown> = {}, tacheId = 5): F.Brouillon =>
  ({ type, tache_id: tacheId, demande_numero: 'AA-DI-2026-00007', methode: type === 'heures' || type === 'compte_rendu' ? 'PUT' : 'POST', chemin, corps });

describe('envoi et mise en file', () => {
  it('avec du réseau et rien en attente : part tout de suite, avec un identifiant et l’heure du geste ; rien n’est gardé', async () => {
    const r = await F.executer(1, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }));
    expect(r.statut).toBe('envoyee');
    expect(ecritures()).toHaveLength(1);
    expect(ecritures()[0]).toMatchObject({ methode: 'POST', url: '/api/taches/5/etat', corps: { etat: 'en_cours' } });
    expect(ecritures()[0].id).toMatch(UUID);
    expect(Math.abs(Date.parse(ecritures()[0].faitLe!) - Date.now())).toBeLessThan(5000);
    expect(await F.actions(1)).toEqual([]);
  });

  it('refus du serveur à l’envoi direct : remonte à l’écran, rien n’est gardé', async () => {
    refus = { '/etat': { status: 409, code: 'TACHE_FERMEE', message: 'Cette tâche est fermée.' } };
    await expect(F.executer(1, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }))).rejects.toThrow('Cette tâche est fermée.');
    expect(await F.actions(1)).toEqual([]);
  });

  it('sans réseau : gardée sans appel, la copie de la fiche et de la journée suit ; au retour du réseau, envoyée avec son heure', async () => {
    await H.garderSession(personne(1), CATALOGUE);
    await H.garderFiche(1, fiche());
    await H.garderJournee(1, 'jour', 'equipe', { rows: [tache()], total: 1, jour: '2026-12-03' });
    enLigne(false);
    const evenements: unknown[] = [];
    window.addEventListener(F.EVENEMENT, (e) => evenements.push((e as CustomEvent).detail));
    const geste = Date.now();
    expect((await F.executer(1, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }))).statut).toBe('en_file');
    expect(ecritures()).toEqual([]);
    const [a] = await F.actions(1);
    expect(a).toMatchObject({ type: 'demarrer', statut: 'a_envoyer', user_id: 1, tache_id: 5 });
    expect((await H.ficheGardee(5))!.fiche.tache).toMatchObject({ etat: 'en_cours', en_pause: 0, actions: ['terminee'] });
    expect((await H.journeeGardee('jour', 'equipe'))!.rows[0]).toMatchObject({ etat: 'en_cours' });
    expect(evenements.length).toBeGreaterThan(0);
    enLigne(true);
    await new Promise((r) => setTimeout(r, 30));
    expect(await F.envoyerFile(1)).toEqual({ envoyees: 1, refusees: 0, restantes: 0 });
    expect(ecritures()[0].id).toBe(a.id);
    expect(Math.abs(Date.parse(ecritures()[0].faitLe!) - geste)).toBeLessThan(1000);
    expect(ecritures()[0].faitLe).toBe(a.fait_le);
  });

  it('réseau perdu pendant l’envoi direct : gardée avec le même identifiant, renvoyée telle quelle', async () => {
    hors = true;
    expect((await F.executer(1, brouillon('pause', '/taches/5/pause'))).statut).toBe('en_file');
    const premier = appels.find((x) => x.methode === 'POST')!;
    expect(premier.id).toMatch(UUID);
    hors = false;
    await F.envoyerFile(1);
    const posts = appels.filter((x) => x.methode === 'POST');
    expect(posts).toHaveLength(2);
    expect(posts[1].id).toBe(premier.id);
    expect(posts[1].faitLe).toBe(premier.faitLe);
  });

  it('une action plus ancienne attend : la nouvelle passe derrière, même avec du réseau ; ordre des gestes gardé', async () => {
    enLigne(false);
    await F.executer(1, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }));
    await F.executer(1, brouillon('pause', '/taches/5/pause'));
    enLigne(true);
    hors = true;
    expect((await F.executer(1, brouillon('reprise', '/taches/5/reprise'))).statut).toBe('en_file');
    expect((await F.actions(1)).map((x) => x.type)).toEqual(['demarrer', 'pause', 'reprise']);
    // L'envoi lancé derrière la mise en file (sans réseau) se termine d'abord.
    await new Promise((r) => setTimeout(r, 30));
    hors = false;
    appels.length = 0;
    await F.envoyerFile(1);
    expect(ecritures().map((x) => x.url)).toEqual(['/api/taches/5/etat', '/api/taches/5/pause', '/api/taches/5/reprise']);
  });

  it('réseau revenu, actions plus anciennes pas encore parties : la nouvelle ne passe jamais devant', async () => {
    enLigne(false);
    await F.executer(1, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }));
    await F.executer(1, brouillon('pause', '/taches/5/pause'));
    enLigne(true);
    expect((await F.executer(1, brouillon('reprise', '/taches/5/reprise'))).statut).toBe('en_file');
    await waitFor(async () => expect(await F.actions(1)).toEqual([]));
    expect(ecritures().map((x) => x.url)).toEqual(['/api/taches/5/etat', '/api/taches/5/pause', '/api/taches/5/reprise']);
  });

  it('refus gardé avec sa raison ; les suivantes de la même tâche retenues, les autres tâches partent ; retirer libère la suite', async () => {
    enLigne(false);
    await F.executer(1, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }));
    await F.executer(1, brouillon('pause', '/taches/5/pause'));
    await F.executer(1, brouillon('demarrer', '/taches/6/etat', { etat: 'en_cours' }, 6));
    enLigne(true);
    refus = { '/taches/5/etat': { status: 404, code: 'NOT_FOUND', message: 'Cette tâche ne vous est plus confiée.' } };
    expect(await F.envoyerFile(1)).toEqual({ envoyees: 1, refusees: 1, restantes: 2 });
    const reste = await F.actions(1);
    expect(reste.map((x) => [x.type, x.tache_id, x.statut])).toEqual([['demarrer', 5, 'refusee'], ['pause', 5, 'retenue']]);
    expect(reste[0]).toMatchObject({ erreur: 'Cette tâche ne vous est plus confiée.', code: 'NOT_FOUND' });
    expect(ecritures().map((x) => x.url)).toEqual(['/api/taches/5/etat', '/api/taches/6/etat']);
    // Un second envoi ne renvoie ni la refusée ni la retenue.
    appels.length = 0;
    await F.envoyerFile(1);
    expect(ecritures()).toEqual([]);
    refus = {};
    await F.retirer(reste[0].cle);
    expect(await F.envoyerFile(1)).toEqual({ envoyees: 1, refusees: 0, restantes: 0 });
    expect(ecritures().map((x) => x.url)).toEqual(['/api/taches/5/pause']);
  });

  it('erreur du serveur, absence de réseau ou session expirée : l’envoi s’arrête, rien n’est marqué refusé', async () => {
    enLigne(false);
    await F.executer(1, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }));
    await F.executer(1, brouillon('pause', '/taches/5/pause'));
    enLigne(true);
    panne = true;
    expect(await F.envoyerFile(1)).toEqual({ envoyees: 0, refusees: 0, restantes: 2 });
    panne = false;
    hors = true;
    expect(await F.envoyerFile(1)).toEqual({ envoyees: 0, refusees: 0, restantes: 2 });
    hors = false;
    refus = { '/etat': { status: 401, code: 'UNAUTHORIZED', message: 'Session expirée' } };
    expect(await F.envoyerFile(1)).toEqual({ envoyees: 0, refusees: 0, restantes: 2 });
    expect((await F.actions(1)).every((x) => x.statut === 'a_envoyer')).toBe(true);
  });

  it('un seul envoi à la fois : deux appels simultanés n’envoient qu’une fois', async () => {
    enLigne(false);
    await F.executer(1, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }));
    enLigne(true);
    const [a, b] = await Promise.all([F.envoyerFile(1), F.envoyerFile(1)]);
    expect(a).toEqual(b);
    expect(ecritures()).toHaveLength(1);
  });

  it('photo sans réseau : gardée en fichier, envoyée en formulaire au champ « fichier »', async () => {
    enLigne(false);
    const blob = new Blob(['jpeg'], { type: 'image/jpeg' });
    await F.executer(1, { type: 'photo', tache_id: 5, demande_numero: 'X', methode: 'POST', chemin: '/taches/5/photos?moment=avant', fichier: blob, nom_fichier: 'photo.jpg' });
    const [a] = await F.actions(1);
    expect(a.fichier).toBeInstanceOf(Blob);
    expect(a.fichier!.size).toBe(4);
    enLigne(true);
    await F.envoyerFile(1);
    expect(ecritures()[0]).toMatchObject({ url: '/api/taches/5/photos?moment=avant', fichier: 'photo.jpg' });
  });

  it('chaque action est à une seule personne : la file d’une autre n’est jamais lue ni envoyée', async () => {
    enLigne(false);
    await F.executer(2, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }));
    enLigne(true);
    expect(await F.actions(1)).toEqual([]);
    expect(await F.envoyerFile(1)).toEqual({ envoyees: 0, refusees: 0, restantes: 0 });
    expect(ecritures()).toEqual([]);
  });

  it('changement de jour : la file reste (le travail du samedi part le lundi) ; connexion d’une autre personne : elle s’efface', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-05T10:00:00'));
    await H.garderSession(personne(1), CATALOGUE);
    enLigne(false);
    await F.executer(1, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }));
    vi.setSystemTime(new Date('2026-12-07T07:00:00'));
    expect(await H.sessionGardee()).toBeNull();
    expect(await F.actions(1)).toHaveLength(1);
    await H.verifierProprietaire(1);
    expect(await F.actions(1)).toHaveLength(1);
    await H.verifierProprietaire(2);
    expect(await H.clesGardees()).toEqual([]);
  });

  it('identifiant : UUID v4, aussi sans crypto.randomUUID', () => {
    expect(F.nouvelId()).toMatch(UUID);
    const avant = crypto.randomUUID;
    Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: undefined });
    try { expect(F.nouvelId()).toMatch(UUID); } finally { Object.defineProperty(crypto, 'randomUUID', { configurable: true, value: avant }); }
  });
});

describe('effet attendu sur la copie de la fiche', () => {
  const a = (type: F.TypeAction, corps: Record<string, unknown> = {}) => ({ ...brouillon(type, '/x', corps), cle: 'k', id: 'i', user_id: 1, fait_le: '2026-12-03T09:15:00.000Z', statut: 'a_envoyer' as const });
  it('démarrer, pause, reprise, terminer, « Je l’ai déjà faite », heures', () => {
    let f = F.appliquer(fiche(), a('demarrer'));
    expect(f.tache).toMatchObject({ etat: 'en_cours', debut_reel: '2026-12-03 09:15:00', en_pause: 0, actions: ['terminee'] });
    f = F.appliquer(f, a('pause'));
    expect(f.tache.en_pause).toBe(1);
    f = F.appliquer(f, a('reprise'));
    expect(f.tache.en_pause).toBe(0);
    const fin = F.appliquer(f, a('terminer', { etat: 'terminee', compte_rendu: '  Tube changé. ' }));
    expect(fin.tache).toMatchObject({ etat: 'terminee', debut_reel: '2026-12-03 09:15:00', fin_reelle: '2026-12-03 09:15:00', actions: [], attente_possible: 0,
      compte_rendu: 'Tube changé.', compte_rendu_le: '2026-12-03 09:15:00' });
    const deja = F.appliquer(fiche(), a('terminer', { etat: 'terminee', debut: '2026-12-03T07:00:00.000Z', fin: '2026-12-03T08:00:00.000Z' }));
    expect(deja.tache).toMatchObject({ etat: 'terminee', debut_reel: '2026-12-03 07:00:00', fin_reelle: '2026-12-03 08:00:00', compte_rendu: null });
    expect(F.appliquer(f, a('heures', { debut: '2026-12-03T06:30:00.000Z' })).tache.debut_reel).toBe('2026-12-03 06:30:00');
  });
  it('attente avec son motif, reprise après attente, compte rendu, signature montrée depuis l’appareil', () => {
    const enCours = F.appliquer(fiche(), a('demarrer'));
    const att = F.appliquer(enCours, a('attente', { motif_id: 41, commentaire: 'Porte fermée' }));
    expect(att.tache).toMatchObject({ en_attente: 1, attente_motif: MOTIF, attente_depuis: '2026-12-03 09:15:00', attente_commentaire: 'Porte fermée', attente_possible: 0, en_pause: 1 });
    expect(F.appliquer(att, a('fin_attente')).tache).toMatchObject({ en_attente: 0, attente_motif: null, en_pause: 0, attente_possible: 1 });
    expect(F.appliquer(fiche(), a('compte_rendu', { compte_rendu: 'Vu.' })).tache.compte_rendu).toBe('Vu.');
    const sig = F.appliquer(fiche(), a('signature', { signataire: 'Mme Responsable', image: 'data:image/png;base64,AAA' })).tache.signature!;
    expect(sig).toMatchObject({ donnee: 1, signataire: 'Mme Responsable', le: '2026-12-03 09:15:00', apercu: 'data:image/png;base64,AAA' });
    expect(F.appliquer(fiche(), a('signalement', { description: 'x' }))).toEqual(fiche());
  });
});

describe('écran « Ma journée »', () => {
  const rendre = (entree = '/ma-journee?tache=5') => render(
    <SettingsProvider value={{ settings: FALLBACK_SETTINGS, reload: async () => {} }}>
      <I18nProvider defaultLang="fr"><MemoryRouter initialEntries={[entree]}><AuthProvider><MaJourneePage /></AuthProvider></MemoryRouter></I18nProvider>
    </SettingsProvider>,
  );

  it('sans réseau : « Démarrer » est gardé, la fiche passe en cours, la carte dit « À envoyer », le bandeau compte ; au retour du réseau tout part', async () => {
    const premier = rendre();
    await waitFor(async () => expect(await H.clesGardees()).toContain('fiche:5'));
    premier.unmount();
    resetRolesCache();
    hors = true;
    enLigne(false);
    const { container } = rendre();
    const volet = await screen.findByRole('dialog');
    fireEvent.click(await within(volet).findByRole('button', { name: /Démarrer/ }));
    expect(await screen.findByText('Enregistré sur cet appareil : part au retour du réseau.')).toBeInTheDocument();
    expect(await within(volet).findByRole('button', { name: /Pause/ })).toBeInTheDocument();
    const bandeau = await screen.findByTestId('a-envoyer');
    expect(bandeau).toHaveTextContent("1 action faite sans réseau attend d'être envoyée.");
    expect(bandeau).toHaveTextContent('au retour du réseau');
    expect(container.querySelector('.journee-carte')).toHaveTextContent('À envoyer');
    const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    expect(ecritures()).toEqual([]);
    hors = false;
    enLigne(true);
    await act(async () => { await F.envoyerFile(1); });
    await waitFor(() => expect(screen.queryByTestId('a-envoyer')).toBeNull());
    expect(ecritures().map((x) => x.url)).toEqual(['/api/taches/5/etat']);
  });

  it('refus : le détail donne la raison du serveur ; « Retirer » après confirmation (axe-core)', async () => {
    enLigne(false);
    await F.executer(1, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }));
    await F.executer(1, brouillon('pause', '/taches/5/pause'));
    enLigne(true);
    refus = { '/etat': { status: 404, code: 'NOT_FOUND', message: 'Cette tâche ne vous est plus confiée.' } };
    await F.envoyerFile(1);
    rendre('/ma-journee');
    const bandeau = await screen.findByTestId('a-envoyer');
    expect(bandeau).toHaveTextContent("2 actions faites sans réseau attendent d'être envoyées.");
    expect(bandeau).toHaveTextContent('Le serveur a refusé une action');
    fireEvent.click(within(bandeau).getByRole('button', { name: 'Voir le détail' }));
    const detail = await screen.findByRole('dialog', { name: 'Actions à envoyer' });
    expect(detail).toHaveTextContent('Cette tâche ne vous est plus confiée.');
    expect(detail).toHaveTextContent('Refusée par le serveur');
    expect(detail).toHaveTextContent('Retenue');
    expect(detail).toHaveTextContent(/AA-DI-2026-00007 · fait le \d\d\/\d\d \d\d:\d\d/);
    const r = await axe.run(detail, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    fireEvent.click(within(detail).getAllByRole('button', { name: 'Retirer' })[0]);
    await waitFor(() => expect(document.querySelector('.ant-popconfirm-buttons .ant-btn-dangerous')).toBeTruthy());
    fireEvent.click(document.querySelector('.ant-popconfirm-buttons .ant-btn-dangerous')!);
    await waitFor(async () => expect((await F.actions(1)).map((x) => x.type)).toEqual(['pause']));
  });
});

describe('photos sans réseau', () => {
  it('la photo se prend sans réseau : gardée, montrée « À envoyer », sans compteur du serveur', async () => {
    hors = true;
    enLigne(false);
    vi.spyOn(photo, 'reduirePhoto').mockResolvedValue(new Blob(['jpeg'], { type: 'image/jpeg' }));
    const urls = vi.fn(() => 'blob:local-1');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: urls });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
    const { container } = render(
      <SettingsProvider value={{ settings: FALLBACK_SETTINGS, reload: async () => {} }}>
        <I18nProvider defaultLang="fr"><MemoryRouter><AuthProvider><PhotosTache tacheId={5} etatTache="en_cours" numero="AA-DI-2026-00007" /></AuthProvider></MemoryRouter></I18nProvider>
      </SettingsProvider>,
    );
    await H.garderSession(personne(1), CATALOGUE);
    expect(await screen.findByRole('button', { name: /Photo avant le travail/ })).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\d+ \/ \d+/);
    fireEvent.change(container.querySelector('[data-testid="photo-tache-fichier"]')!, { target: { files: [new File(['x'], 'a.jpg', { type: 'image/jpeg' })] } });
    const bloc = await screen.findByTestId('photos-a-envoyer');
    expect(within(bloc).getByAltText('Avant 1 (À envoyer)')).toHaveAttribute('src', 'blob:local-1');
    expect(await F.actions(1)).toHaveLength(1);
  });
});

describe('déconnexion avec des actions pas encore envoyées', () => {
  it('avertit avec le nombre ; « Annuler » garde tout ; « Se déconnecter quand même » efface', async () => {
    const vers = vi.spyOn(redirection, 'vers').mockImplementation(() => {});
    enLigne(false);
    await F.executer(1, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }));
    await F.executer(1, brouillon('pause', '/taches/5/pause'));
    hors = true;
    await H.garderSession(personne(1), CATALOGUE);
    render(
      <SettingsProvider value={{ settings: FALLBACK_SETTINGS, reload: async () => {} }}>
        <I18nProvider defaultLang="fr"><MemoryRouter initialEntries={['/']}><AuthProvider>
          <Routes><Route element={<AppLayout />}><Route path="*" element={<p>écran</p>} /></Route></Routes>
        </AuthProvider></MemoryRouter></I18nProvider>
      </SettingsProvider>,
    );
    await screen.findByText('écran');
    const ouvrirMenu = async () => {
      fireEvent.click(document.querySelector('.ant-avatar')!.closest('button, .ant-dropdown-trigger, [role="button"]') || document.querySelector('.ant-avatar')!);
      fireEvent.click(await screen.findByText('Se déconnecter'));
    };
    await ouvrirMenu();
    expect(await screen.findByTestId('sortie-a-envoyer')).toHaveTextContent('(2)');
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(await F.actions(1)).toHaveLength(2);
    expect(vers).not.toHaveBeenCalled();
    await ouvrirMenu();
    fireEvent.click(await screen.findByRole('button', { name: 'Se déconnecter quand même' }));
    await waitFor(() => expect(vers).toHaveBeenCalledWith('/login?deconnecte=1'));
    expect(await F.actions(1)).toEqual([]);
  });
});

describe('session rouverte sans réseau : relecture quand le premier retour du réseau échoue (D1 de la recette de la 0.24.0)', () => {
  function Etat() { const { user, horsLigne } = useAuth(); return <p>{user ? (horsLigne ? 'hors connexion' : 'en ligne') : 'déconnecté'}</p>; }
  const rendre = () => render(
    <SettingsProvider value={{ settings: FALLBACK_SETTINGS, reload: async () => {} }}>
      <I18nProvider defaultLang="fr"><AuthProvider><SynchroFile /><Etat /></AuthProvider></I18nProvider>
    </SettingsProvider>,
  );
  /** Session gardée, une action faite sans réseau, puis « online » alors que le serveur ne répond pas encore. */
  async function preparer() {
    await H.garderSession(personne(1), CATALOGUE);
    hors = true;
    enLigne(false);
    expect((await F.executer(1, brouillon('demarrer', '/taches/5/etat', { etat: 'en_cours' }))).statut).toBe('en_file');
    const [a] = await F.actions(1);
    rendre();
    expect(await screen.findByText('hors connexion')).toBeInTheDocument();
    enLigne(true);
    await act(async () => { window.dispatchEvent(new Event('online')); await new Promise((r) => setTimeout(r, 30)); });
    expect(screen.getByText('hors connexion')).toBeInTheDocument();
    expect(ecritures()).toEqual([]);
    hors = false;
    return a;
  }

  it('retour sur l’application : la session se relit, l’action part avec son identifiant et l’heure du geste', async () => {
    const a = await preparer();
    await act(async () => { window.dispatchEvent(new Event('focus')); });
    expect(await screen.findByText('en ligne')).toBeInTheDocument();
    await waitFor(() => expect(ecritures().map((x) => x.url)).toEqual(['/api/taches/5/etat']));
    expect(ecritures()[0].id).toBe(a.id);
    expect(ecritures()[0].faitLe).toBe(a.fait_le);
    await waitFor(async () => expect(await F.actions(1)).toEqual([]));
  });

  it('application laissée ouverte : la session se relit toutes les 30 secondes, sans autre événement', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    await preparer();
    expect(RELECTURE_HORS_LIGNE_MS).toBe(30000);
    await act(async () => { vi.advanceTimersByTime(RELECTURE_HORS_LIGNE_MS); });
    expect(await screen.findByText('en ligne')).toBeInTheDocument();
    await waitFor(() => expect(ecritures().map((x) => x.url)).toEqual(['/api/taches/5/etat']));
  });

  it('serveur toujours injoignable : la session reste hors connexion et rien ne part', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    await preparer();
    hors = true;
    await act(async () => { window.dispatchEvent(new Event('focus')); vi.advanceTimersByTime(RELECTURE_HORS_LIGNE_MS); await new Promise((r) => setTimeout(r, 30)); });
    expect(screen.getByText('hors connexion')).toBeInTheDocument();
    expect(ecritures()).toEqual([]);
    expect(await F.actions(1)).toHaveLength(1);
  });
});
