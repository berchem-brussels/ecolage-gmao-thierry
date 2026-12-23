/**
 * File d'envoi des actions faites sans réseau (0.24.0, étape 20, point 2 ; cahier des charges OUV-07).
 *
 * Une action de l'intervenant sur sa fiche (démarrer, pause, reprise, terminer, « Je l'ai déjà faite », heures,
 * mise en attente, reprise après attente, compte rendu, photo, signature, autre problème signalé) reçoit à l'instant du
 * geste un identifiant aléatoire et son heure. Avec du réseau, elle part aussitôt ; sans réseau (ou si une action
 * précédente attend encore), elle est gardée sur l'appareil (horsLigne.ts, clés « envoi: ») et la copie de la fiche et
 * de la journée est mise à jour tout de suite (appliquer()), pour que l'écran montre ce qui a été fait.
 *
 * Envoi (envoyerFile) : au retour du réseau, à l'ouverture de l'application et toutes les 30 secondes tant qu'il reste
 * une action, une à la fois dans l'ordre des gestes, avec X-Action-Id et X-Fait-Le : le serveur note l'heure du geste et
 * ne refait jamais une action qui revient. Une action refusée par le serveur reste dans la file, marquée « refusée » avec
 * la raison donnée par le serveur ; les actions suivantes de la même tâche sont retenues (elles dépendaient d'elle)
 * jusqu'à ce que la personne retire l'action refusée. Une erreur du serveur (5xx) ou l'absence de réseau arrête l'envoi,
 * qui reprendra plus tard. Aucune dépendance.
 */
import { recalculer, type ReponseControle } from './preventif';
import api, { ApiError } from './api';
import { PREFIXE_ENVOI, estHorsReseau, ficheGardee, garderFiche, journeeGardee, magasinBrut } from './horsLigne';
import type { Intervention, MotifAttente, TacheJournee } from './demandes';

// 0.36.0 (point 5 ; PRE-04) : « controles » (réponses d'une liste de contrôle) et « corrective » (fiche d'un point non conforme).
export type TypeAction = 'demarrer' | 'pause' | 'reprise' | 'terminer' | 'heures' | 'attente' | 'fin_attente' | 'compte_rendu' | 'photo' | 'signature' | 'signalement'
  | 'controles' | 'corrective';

/** Action telle que l'écran la prépare. */
export interface Brouillon {
  type: TypeAction;
  tache_id: number;
  demande_numero: string;
  methode: 'POST' | 'PUT';
  chemin: string;
  corps?: Record<string, unknown>;
  fichier?: Blob;
  nom_fichier?: string;
}

/** Action gardée sur l'appareil. */
export interface ActionAppareil extends Brouillon {
  cle: string;
  id: string;
  user_id: number;
  fait_le: string;
  statut: 'a_envoyer' | 'refusee' | 'retenue';
  erreur?: string;
  code?: string;
}

export const EVENEMENT = 'gmao-file-envoi';
const signaler = (detail: Record<string, unknown> = {}) => window.dispatchEvent(new CustomEvent(EVENEMENT, { detail }));

/** UUID v4 (crypto.randomUUID quand le navigateur l'a ; sinon tiré de crypto.getRandomValues). */
export function nouvelId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const o = new Uint8Array(16);
  crypto.getRandomValues(o);
  o[6] = (o[6] & 0x0f) | 0x40;
  o[8] = (o[8] & 0x3f) | 0x80;
  const h = [...o].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

let rang = 0;
/** Clé d'ordre : instant de création puis rang dans la milliseconde ; l'ordre des clés est l'ordre des gestes. */
const cleDe = (maintenant: number) => `${PREFIXE_ENVOI}${String(maintenant).padStart(15, '0')}-${String((rang = (rang + 1) % 10000)).padStart(4, '0')}`;

/** Actions gardées pour la personne, dans l'ordre des gestes. */
export async function actions(userId: number): Promise<ActionAppareil[]> {
  const cles = (await magasinBrut.cles()).filter((c) => c.startsWith(PREFIXE_ENVOI)).sort();
  const out: ActionAppareil[] = [];
  for (const c of cles) {
    const a = await magasinBrut.lire<ActionAppareil>(c);
    if (a && a.user_id === userId) out.push(a);
  }
  return out;
}

export async function retirer(cle: string): Promise<void> {
  await magasinBrut.effacer(cle);
  signaler({ retiree: cle });
}

const sql = (iso: string) => iso.slice(0, 19).replace('T', ' ');

/**
 * Effet attendu d'une action sur la fiche, appliqué à la copie de l'appareil en attendant le serveur. Ce que le serveur
 * rendra ensuite remplace cette copie ; les boutons suivent les mêmes règles que celles du serveur pour l'intervenant.
 */
export function appliquer(f: Intervention, a: ActionAppareil): Intervention {
  const t = { ...f.tache };
  const quand = sql(a.fait_le);
  const c = (a.corps || {}) as Record<string, unknown>;
  const cr = () => { if (typeof c.compte_rendu === 'string') { t.compte_rendu = c.compte_rendu.trim() || null; t.compte_rendu_le = quand; t.compte_rendu_service = 0; } };
  switch (a.type) {
    case 'demarrer':
      Object.assign(t, { etat: 'en_cours', debut_reel: quand, fin_reelle: null, en_pause: 0, actions: ['terminee'] });
      break;
    case 'pause':
      t.en_pause = 1;
      break;
    case 'reprise':
      t.en_pause = 0;
      break;
    case 'terminer':
      Object.assign(t, { etat: 'terminee', debut_reel: typeof c.debut === 'string' ? sql(c.debut) : t.debut_reel || quand,
        fin_reelle: typeof c.fin === 'string' ? sql(c.fin) : quand, en_pause: 0, actions: [], attente_possible: 0 });
      cr();
      break;
    case 'heures':
      if (typeof c.debut === 'string') t.debut_reel = sql(c.debut);
      if (typeof c.fin === 'string') t.fin_reelle = sql(c.fin);
      break;
    case 'attente': {
      const motif: MotifAttente | null = (t.motifs_attente || []).find((m) => m.id === c.motif_id) || null;
      Object.assign(t, { en_attente: 1, attente_motif: motif, attente_depuis: quand, attente_commentaire: typeof c.commentaire === 'string' ? c.commentaire : null,
        attente_possible: 0, en_pause: t.etat === 'en_cours' ? 1 : t.en_pause });
      break;
    }
    case 'fin_attente':
      Object.assign(t, { en_attente: 0, attente_motif: null, attente_depuis: null, attente_commentaire: null, en_pause: 0, attente_possible: 1 });
      break;
    case 'compte_rendu':
      cr();
      break;
    case 'signature':
      t.signature = { ...(t.signature || { exigee: 0, possible: 1 }), donnee: 1, signataire: typeof c.signataire === 'string' ? c.signataire : null, le: quand,
        apercu: typeof c.image === 'string' ? c.image : undefined } as typeof t.signature;
      break;
    case 'controles':
      if (t.controles && Array.isArray(c.reponses)) t.controles = recalculer(t.controles, c.reponses as ReponseControle[]);
      break;
    default:
      break;
  }
  return { ...f, tache: t };
}

/** Champs de la ligne de « Ma journée » qui suivent la fiche. */
const LIGNE: (keyof TacheJournee)[] = ['etat', 'debut_reel', 'fin_reelle', 'en_pause', 'en_attente', 'attente_motif', 'actions'];

/** Met à jour la copie de la fiche et des onglets gardés après une action mise en file. */
async function appliquerAuxCopies(userId: number, a: ActionAppareil): Promise<void> {
  const g = await ficheGardee(a.tache_id);
  if (!g) return;
  const f = appliquer(g.fiche, a);
  await garderFiche(userId, f);
  for (const vue of ['jour', 'en_retard']) {
    for (const qui of ['equipe', 'moi'] as const) {
      const j = await journeeGardee(vue, qui);
      if (!j || !j.rows.some((x) => x.id === a.tache_id)) continue;
      const rows = j.rows.map((x) => (x.id === a.tache_id ? { ...x, ...Object.fromEntries(LIGNE.map((k) => [k, f.tache[k]])) } as TacheJournee : x));
      await magasinBrut.ecrire(`journee:${vue}:${qui}`, { ...j, rows });
    }
  }
}

export type Resultat = { statut: 'envoyee'; reponse: unknown } | { statut: 'en_file' };

let enCours: Promise<{ envoyees: number; refusees: number; restantes: number }> | null = null;

/**
 * Envoie les actions gardées de la personne, une à une dans l'ordre. Rend le nombre d'actions parties, refusées et
 * restantes. Un seul envoi à la fois : un appel pendant un envoi attend celui-ci.
 */
export function envoyerFile(userId: number): Promise<{ envoyees: number; refusees: number; restantes: number }> {
  if (enCours) return enCours;
  enCours = (async () => {
    let envoyees = 0;
    let refusees = 0;
    const bloquees = new Set<number>();
    for (const a of await actions(userId)) {
      if (a.statut === 'refusee') { bloquees.add(a.tache_id); continue; }
      if (bloquees.has(a.tache_id)) {
        if (a.statut !== 'retenue') await magasinBrut.ecrire(a.cle, { ...a, statut: 'retenue' });
        continue;
      }
      try {
        await api.action(a);
        await magasinBrut.effacer(a.cle);
        envoyees += 1;
      } catch (e) {
        if (estHorsReseau(e) || !(e instanceof ApiError) || e.status >= 500 || e.status === 401) break;
        await magasinBrut.ecrire(a.cle, { ...a, statut: 'refusee', erreur: e.message, code: e.code });
        bloquees.add(a.tache_id);
        refusees += 1;
      }
    }
    const restantes = (await actions(userId)).length;
    signaler({ envoyees, refusees, restantes });
    return { envoyees, refusees, restantes };
  })().finally(() => { enCours = null; });
  return enCours;
}

/**
 * Action de l'écran : part tout de suite avec du réseau quand rien n'attend avant elle ; sinon (pas de réseau, réseau
 * perdu pendant l'envoi, actions plus anciennes encore gardées) elle est gardée, la copie de la fiche suit, et l'envoi
 * de la file est lancé s'il y a du réseau. Un refus du serveur à l'envoi direct remonte à l'écran (ApiError).
 */
export async function executer(userId: number, b: Brouillon): Promise<Resultat> {
  const a: ActionAppareil = { ...b, cle: cleDe(Date.now()), id: nouvelId(), user_id: userId, fait_le: new Date().toISOString(), statut: 'a_envoyer' };
  const enLigne = typeof navigator === 'undefined' || navigator.onLine !== false;
  if (enLigne && (await actions(userId)).length === 0) {
    try {
      return { statut: 'envoyee', reponse: await api.action(a) };
    } catch (e) {
      if (!estHorsReseau(e)) throw e;
    }
  }
  await magasinBrut.ecrire(a.cle, a);
  await appliquerAuxCopies(userId, a);
  signaler({ ajoutee: a.cle });
  if (enLigne) void envoyerFile(userId);
  return { statut: 'en_file' };
}
