/**
 * Données gardées sur l'appareil pour le travail hors connexion (0.24.0, étape 20, point 1 ; cahier des charges SEC-06,
 * OUV-07 ; standard v3.3, section 12.7).
 *
 * Ce qui est gardé, et seulement pour une personne qui réalise des interventions (permission interventions:realiser,
 * ouvrier ou chef d'équipe) dans l'entité active :
 * - la session réduite : identifiant, prénom et nom, adresse, entités et rôles, langue, mode et thème ; jamais le jeton
 *   anti-CSRF, les mentions, les lieux récents ni les nouveautés. Elle sert à rouvrir « Ma journée » sans réseau ;
 * - le catalogue des rôles (libellés et permissions, sans donnée personnelle), pour les mêmes droits d'affichage ;
 * - les onglets « Aujourd'hui » et « En retard » de « Ma journée » (jamais « À venir ») ;
 * - les fiches d'intervention des tâches ouvertes de ces onglets, et celles que la personne ouvre.
 * Les paramètres publics de l'instance (nom, couleurs) sont gardés à part : ils ne disent rien d'une personne et
 * servent l'écran de connexion sans réseau.
 *
 * Effacement (SEC-06) : à la déconnexion, quand une autre personne se connecte sur l'appareil, quand la personne perd le
 * droit de réaliser des interventions, et au premier lancement d'un autre jour (une journée d'hier ne sert plus).
 * 0.24.0 (point 2) : les actions faites sans réseau et pas encore parties (clés « envoi: », fileEnvoi.ts) survivent au
 * changement de jour (le travail du samedi part le lundi) ; elles s'effacent à la déconnexion (après avertissement) et
 * quand une autre personne se connecte.
 * Le serveur reste la référence : avec du réseau, tout se relit et remplace la copie.
 *
 * Stockage : IndexedDB du navigateur (base « gmao-hors-ligne », un magasin clé-valeur) ; sans IndexedDB (tests, très
 * vieux navigateur), une mémoire de l'onglet qui ne survit pas à la fermeture. Aucune bibliothèque.
 */
import { ApiError } from './api';
import type { Role } from './useRoles';
import type { User } from './contexts/AuthContext';
import type { InstanceSettings } from './contexts/SettingsContext';
import type { Intervention, TacheJournee } from './demandes';

const BASE = 'gmao-hors-ligne';
const MAGASIN = 'donnees';
const CLE_PARAMETRES = 'parametres';

// ---------------------------------------------------------------------------------------------------------------------
// Magasin clé-valeur

interface Magasin {
  lire<T>(cle: string): Promise<T | undefined>;
  ecrire(cle: string, valeur: unknown): Promise<void>;
  effacer(cle: string): Promise<void>;
  cles(): Promise<string[]>;
}

/** Copie profonde comme celle d'IndexedDB ; un fichier (Blob, photo à envoyer) est gardé tel quel. */
function copie<T>(v: T): T {
  if (typeof Blob !== 'undefined' && v instanceof Blob) return v;
  if (Array.isArray(v)) return v.map(copie) as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copie(x)])) as T;
  return v;
}

function memoire(): Magasin {
  const m = new Map<string, unknown>();
  return {
    lire: async <T>(cle: string) => (m.has(cle) ? copie(m.get(cle)) as T : undefined),
    ecrire: async (cle, valeur) => { m.set(cle, copie(valeur)); },
    effacer: async (cle) => { m.delete(cle); },
    cles: async () => [...m.keys()],
  };
}

function indexedDb(idb: IDBFactory): Magasin {
  let ouverture: Promise<IDBDatabase> | null = null;
  const base = () => {
    if (!ouverture) {
      ouverture = new Promise((resolve, reject) => {
        const r = idb.open(BASE, 1);
        r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(MAGASIN)) r.result.createObjectStore(MAGASIN); };
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => { ouverture = null; reject(r.error); };
      });
    }
    return ouverture;
  };
  const faire = async <T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> => {
    const db = await base();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(MAGASIN, mode);
      const req = f(tx.objectStore(MAGASIN));
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  };
  return {
    lire: <T>(cle: string) => faire<T | undefined>('readonly', (s) => s.get(cle)),
    ecrire: async (cle, valeur) => { await faire('readwrite', (s) => s.put(valeur, cle)); },
    effacer: async (cle) => { await faire('readwrite', (s) => s.delete(cle)); },
    cles: async () => (await faire<IDBValidKey[]>('readonly', (s) => s.getAllKeys())).map(String),
  };
}

let magasin: Magasin = typeof indexedDB !== 'undefined' ? indexedDb(indexedDB) : memoire();
/** Tests : magasin neuf (mémoire, ou IndexedDB donné). */
export function utiliserMagasin(idb?: IDBFactory) { magasin = idb ? indexedDb(idb) : memoire(); }

/** Une lecture ou une écriture qui échoue (stockage plein, navigation privée) ne casse jamais l'écran. */
const sur = async <T>(p: Promise<T>, defaut: T): Promise<T> => { try { return await p; } catch { return defaut; } };

// ---------------------------------------------------------------------------------------------------------------------
// Règles

/** Jour local de l'appareil, AAAA-MM-JJ. */
export const aujourdhui = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Vrai si l'erreur vient de l'absence de réseau (aucune réponse du serveur), pas d'un refus du serveur. */
export function estHorsReseau(e: unknown): boolean {
  if (e instanceof ApiError) return false;
  return e instanceof TypeError || (typeof navigator !== 'undefined' && navigator.onLine === false);
}

/** La personne réalise des interventions dans l'entité active : seule condition pour garder quoi que ce soit. */
export function peutGarder(user: User | null, catalogue: Role[]): boolean {
  if (!user) return false;
  const roles = user.entites?.find((e) => e.id === user.entite_active_id)?.roles || [];
  return catalogue.some((r) => r.portee === 'entite' && roles.includes(r.code) && r.permissions.includes('interventions:realiser'));
}

export interface SessionGardee {
  user_id: number;
  jour: string;
  garde_le: string;
  user: User;
  catalogue: Role[];
}

export interface JourneeGardee { rows: TacheJournee[]; total: number; jour: string | null; garde_le: string }
export interface FicheGardee { fiche: Intervention; garde_le: string }

/** Ce qui est gardé du profil : de quoi afficher « Ma journée » et ses droits, rien de plus. */
export function sessionReduite(u: User): User {
  return {
    id: u.id, email: u.email, first_name: u.first_name, last_name: u.last_name, user_role: u.user_role, entite_id: u.entite_id,
    entites: u.entites, entite_active_id: u.entite_active_id, preferred_lang: u.preferred_lang, ui_mode: u.ui_mode, theme: u.theme,
    must_change_password: 0, nouveautes: [],
  };
}

const VUES_GARDEES = ['jour', 'en_retard'] as const;
const cleJournee = (vue: string, qui: 'equipe' | 'moi') => `journee:${vue}:${qui}`;
const cleFiche = (id: number | string) => `fiche:${id}`;

// ---------------------------------------------------------------------------------------------------------------------
// Session

/** Efface toutes les données de la personne (SEC-06), actions à envoyer comprises ; les paramètres publics restent. */
export async function effacerTout(): Promise<void> {
  const cles = await sur(magasin.cles(), [] as string[]);
  await sur(Promise.all(cles.filter((c) => c !== CLE_PARAMETRES).map((c) => magasin.effacer(c))), []);
}

/** Changement de jour : session, journée et fiches s'effacent ; les actions à envoyer restent. */
async function effacerJournee(): Promise<void> {
  const cles = await sur(magasin.cles(), [] as string[]);
  await sur(Promise.all(cles.filter((c) => c !== CLE_PARAMETRES && !c.startsWith(PREFIXE_ENVOI)).map((c) => magasin.effacer(c))), []);
}

/** Préfixe des actions à envoyer (fileEnvoi.ts). */
export const PREFIXE_ENVOI = 'envoi:';

/** Accès au magasin pour la file d'envoi (fileEnvoi.ts) ; aucune autre utilisation. */
export const magasinBrut = {
  lire: <T>(cle: string) => sur(magasin.lire<T>(cle), undefined),
  ecrire: (cle: string, valeur: unknown) => sur(magasin.ecrire(cle, valeur), undefined),
  effacer: (cle: string) => sur(magasin.effacer(cle), undefined),
  cles: () => sur(magasin.cles(), [] as string[]),
};

/**
 * Avec du réseau, à chaque lecture de « Ma journée » : garde la session si la personne réalise des interventions ;
 * sinon efface tout. Une autre personne que celle déjà gardée efface d'abord ce qui l'était.
 */
export async function garderSession(user: User, catalogue: Role[]): Promise<boolean> {
  const avant = await sur(magasin.lire<SessionGardee>('session'), undefined);
  if (avant && avant.user_id !== user.id) await effacerTout();
  if (!peutGarder(user, catalogue)) { await effacerTout(); return false; }
  const s: SessionGardee = { user_id: user.id, jour: aujourdhui(), garde_le: new Date().toISOString(), user: sessionReduite(user), catalogue };
  await sur(magasin.ecrire('session', s), undefined);
  return true;
}

/**
 * Session gardée, pour rouvrir l'application sans réseau ; null si rien n'est gardé ou si c'était un autre jour (alors
 * tout est effacé).
 */
export async function sessionGardee(): Promise<SessionGardee | null> {
  const s = await sur(magasin.lire<SessionGardee>('session'), undefined);
  if (!s) return null;
  if (s.jour !== aujourdhui()) { await effacerJournee(); return null; }
  return s;
}

/**
 * Avec du réseau, au chargement de la session ou à la connexion : une autre personne que celle gardée efface tout, y
 * compris les actions à envoyer d'une autre personne (gardées même sans session, après un changement de jour).
 */
export async function verifierProprietaire(userId: number | null): Promise<void> {
  const s = await sur(magasin.lire<SessionGardee>('session'), undefined);
  if (s && s.user_id !== userId) { await effacerTout(); return; }
  for (const c of await sur(magasin.cles(), [] as string[])) {
    if (!c.startsWith(PREFIXE_ENVOI)) continue;
    const a = await sur(magasin.lire<{ user_id: number }>(c), undefined);
    if (a && a.user_id !== userId) { await effacerTout(); return; }
  }
}

/** Catalogue des rôles gardé, pour les droits d'affichage sans réseau ; vide si rien n'est gardé. */
export async function catalogueGarde(): Promise<Role[]> {
  return (await sessionGardee())?.catalogue || [];
}

// ---------------------------------------------------------------------------------------------------------------------
// Journée et fiches

/**
 * Garde un onglet de « Ma journée » (Aujourd'hui ou En retard seulement) si une session est gardée pour cette personne.
 */
export async function garderJournee(userId: number, vue: string, qui: 'equipe' | 'moi', j: Omit<JourneeGardee, 'garde_le'>): Promise<void> {
  if (!(VUES_GARDEES as readonly string[]).includes(vue)) return;
  const s = await sessionGardee();
  if (!s || s.user_id !== userId) return;
  await sur(magasin.ecrire(cleJournee(vue, qui), { ...j, garde_le: new Date().toISOString() }), undefined);
}

export async function journeeGardee(vue: string, qui: 'equipe' | 'moi'): Promise<JourneeGardee | null> {
  if (!(await sessionGardee())) return null;
  return (await sur(magasin.lire<JourneeGardee>(cleJournee(vue, qui)), undefined)) || null;
}

/** Garde une fiche d'intervention ouverte par la personne dont la session est gardée. */
export async function garderFiche(userId: number, fiche: Intervention): Promise<void> {
  const s = await sessionGardee();
  if (!s || s.user_id !== userId) return;
  await sur(magasin.ecrire(cleFiche(fiche.tache.id), { fiche, garde_le: new Date().toISOString() }), undefined);
}

export async function ficheGardee(id: number | string): Promise<FicheGardee | null> {
  if (!(await sessionGardee())) return null;
  return (await sur(magasin.lire<FicheGardee>(cleFiche(id)), undefined)) || null;
}

/** Tâches ouvertes dont la fiche doit être gardée : pas terminées ni annulées. */
export const tachesOuvertes = (rows: TacheJournee[]) => rows.filter((x) => x.etat !== 'terminee' && x.etat !== 'annulee');

/**
 * Après une lecture de « Aujourd'hui » et « En retard » avec du réseau : garde la fiche de chaque tâche ouverte
 * (30 au plus) et efface les fiches gardées qui ne sont plus dans ces listes. `lire` va chercher une fiche au serveur.
 */
export async function preparerFiches(userId: number, rows: TacheJournee[], lire: (id: number) => Promise<Intervention>): Promise<number> {
  const s = await sessionGardee();
  if (!s || s.user_id !== userId) return 0;
  const ids = tachesOuvertes(rows).slice(0, 30).map((x) => x.id);
  const garder = new Set(ids.map(cleFiche));
  for (const c of await sur(magasin.cles(), [] as string[])) if (c.startsWith('fiche:') && !garder.has(c)) await sur(magasin.effacer(c), undefined);
  let n = 0;
  for (const id of ids) {
    try { await garderFiche(userId, await lire(id)); n += 1; } catch { /* fiche refusée ou réseau perdu : la suivante */ }
  }
  return n;
}

// ---------------------------------------------------------------------------------------------------------------------
// Paramètres publics de l'instance

export async function garderParametres(s: InstanceSettings): Promise<void> {
  await sur(magasin.ecrire(CLE_PARAMETRES, s), undefined);
}

export async function parametresGardes(): Promise<InstanceSettings | null> {
  return (await sur(magasin.lire<InstanceSettings>(CLE_PARAMETRES), undefined)) || null;
}

/** Tests et contrôles : clés présentes dans le magasin. */
export const clesGardees = () => sur(magasin.cles(), [] as string[]);
