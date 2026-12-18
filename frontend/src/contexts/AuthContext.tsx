/**
 * Session de la personne connectée (patron SAGA AuthContext.tsx, session en cookie côté serveur).
 * 0.24.0 (étape 20, point 1 ; SEC-06, OUV-07) : sans réseau au lancement, la session gardée sur l'appareil d'une personne
 * qui réalise des interventions rouvre « Ma journée » (`horsLigne` vrai) ; au retour du réseau, la session est relue au
 * serveur. Les données gardées s'effacent à la déconnexion et quand une autre personne se connecte (horsLigne.ts).
 * 0.34.0 (« Voir comme », point 2 ; DV-236) : pendant une vue, le profil est celui de la personne vue (`user.vue` dit qui
 * regarde) ; rien n'est gardé ni effacé sur l'appareil, les préférences d'affichage ne changent qu'à l'écran, et le
 * début comme la fin de la vue rechargent l'application à l'accueil (aucun écran de l'une ne reste chez l'autre).
 */
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import api, { ApiError, setCsrfToken } from '../api';
import { redirection } from '../connexion';
import { effacerTout, estHorsReseau, sessionGardee, verifierProprietaire } from '../horsLigne';
import type { LieuChoisi } from '../demandes';

/** Entité où la personne a au moins un rôle actif, avec ses rôles dans cette entité. */
export interface UserEntite { id: number; code: string; nom_fr: string; nom_nl: string; roles: string[] }

/** Note de version : ce qui est nouveau dans une version, une ligne par nouveauté, en FR et en NL. */
export interface NoteVersion { version: string; date: string; lignes: { fr: string; nl: string }[] }

export interface User {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  user_role: 'agent' | 'admin';
  entite_id: number | null;
  entites: UserEntite[];
  entite_active_id: number | null;
  preferred_lang: 'fr' | 'nl';
  ui_mode: 'simple' | 'complet';
  theme: 'clair' | 'sombre';
  /** 0.28.0 (E-62) : vue du menu gardée sur la fiche ; null tant que la personne n'a rien choisi (« Par thèmes »). */
  ui_menu_view?: 'themes' | 'journey' | null;
  must_change_password: number;
  /** Notes non lues depuis la dernière mise à jour (vide pour un compte nouveau). */
  nouveautes?: NoteVersion[];
  /** Lieu de travail habituel choisi (0.5.0, REF-04) et lieu proposé d'office dans l'entité active. */
  lieu_habituel_id?: number | null;
  lieu_propose?: LieuChoisi | null;
  /** Derniers lieux des demandes de la personne dans l'entité active, sans le lieu proposé (0.7.5, DV-74). */
  lieux_recents?: LieuChoisi[];
  /** Numéro à appeler en cas de danger dans l'entité active (0.7.0, DEM-06) : urgence, sinon service ; null sinon. */
  telephone_urgence?: string | null;
  /** Téléphone professionnel facultatif de la personne (0.22.0, DV-210). */
  telephone?: string | null;
  /** Mentions d'information RGPD de l'entité active (0.7.0, RGPD-10), prêtes à afficher, et contact du DPO. */
  protection_donnees?: ProtectionDonnees | null;
  /** Files de tickets que la personne traite dans l'entité active (0.12.0, R6) : 'business', 'it', ou aucune. */
  files_tickets?: string[];
  /** 0.35.0 (étape 27, point 3 ; SUI-10) : bâtiments actifs de l'entité active dont la personne est responsable. */
  batiments_responsable?: number;
  /** 0.34.0 : vrai si un rôle de l'entité active voit l'écran d'un rôle en dessous (« Voir comme… »). */
  voir_comme?: boolean;
  /** 0.34.0 : vue en cours (lecture seule), sinon null. */
  vue?: VueEnCours | null;
}

/** 0.34.0 (« Voir comme ») : vue en cours, en lecture seule, de l'écran d'une personne du rôle juste en dessous. */
export interface VueEnCours {
  acteur: { id: number; prenom: string; nom: string };
  personne: { id: number; prenom: string; nom: string };
  role: string;
  label_fr: string;
  label_nl: string;
  debut: string;
}

export interface ProtectionDonnees {
  mention_courte_fr: string; mention_courte_nl: string; mention_fr: string; mention_nl: string; dpo_contact: string | null;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  savePreferences: (p: Partial<Pick<User, 'preferred_lang' | 'ui_mode' | 'theme' | 'ui_menu_view'>>) => Promise<void>;
  setEntite: (id: number) => Promise<void>;
  /** Marque les nouveautés de la version installée comme lues : la fenêtre ne revient plus. */
  nouveautesLues: () => Promise<void>;
  isAdmin: boolean;
  /** Entité active et rôles de la personne dans celle-ci (cahier des charges ROL-03). */
  entite: UserEntite | null;
  roles: string[];
  /** 0.24.0 (SEC-06) : session rouverte sans réseau depuis l'appareil ; seul « Ma journée » s'ouvre. */
  horsLigne: boolean;
  /** 0.34.0 : vue en cours (lecture seule) ; voirComme la commence, revenir la termine. */
  enVue: boolean;
  voirComme: (userId: number, role: string) => Promise<void>;
  revenir: () => Promise<void>;
}

/** 0.25.0 (D1, DV-219) : intervalle de relecture d'une session ouverte hors connexion. */
export const RELECTURE_HORS_LIGNE_MS = 30_000;

const AuthContext = createContext<AuthContextType>(null!);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [horsLigne, setHorsLigne] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const me = await api.get<User>('/auth/me');
      setUser(me);
      setHorsLigne(false);
      // 0.34.0 : pendant une vue, les données de l'acteur gardées sur l'appareil ne sont pas celles d'une autre personne.
      if (!me.vue) void verifierProprietaire(me.id);
    } catch (e) {
      // Sans réseau : la session gardée sur l'appareil (ouvrier, chef d'équipe), sinon l'écran de connexion.
      const gardee = estHorsReseau(e) ? await sessionGardee() : null;
      setUser(gardee ? gardee.user : null);
      setHorsLigne(!!gardee);
    }
  }, []);

  useEffect(() => { refresh().finally(() => setLoading(false)); }, [refresh]);

  // 0.24.0 : au retour du réseau, une session rouverte depuis l'appareil se relit au serveur (cookie encore valable ou non).
  // 0.25.0 (D1 de la recette de la 0.24.0, DV-219) : l'événement `online` arrive parfois avant que le serveur réponde
  // (Wi-Fi qui accroche, 4G faible) ; la relecture échouait et rien ne la relançait avant la réouverture de
  // l'application, si bien que les actions faites sans réseau attendaient. Tant que la session est « hors ligne »,
  // elle se relit aussi au retour sur l'application (focus, page de nouveau visible) et toutes les 30 secondes.
  useEffect(() => {
    if (!horsLigne) return undefined;
    let enCours = false;
    const relire = async () => {
      if (enCours || document.visibilityState === 'hidden') return;
      enCours = true;
      try { await refresh(); } finally { enCours = false; }
    };
    const h = () => { void relire(); };
    window.addEventListener('online', h);
    window.addEventListener('focus', h);
    document.addEventListener('visibilitychange', h);
    const minuteur = window.setInterval(h, RELECTURE_HORS_LIGNE_MS);
    return () => {
      window.removeEventListener('online', h);
      window.removeEventListener('focus', h);
      document.removeEventListener('visibilitychange', h);
      window.clearInterval(minuteur);
    };
  }, [horsLigne, refresh]);

  // 0.15.0, R1 de la recette de la 0.14.0 : un autre onglet a pu fermer la session et en ouvrir une autre (changement
  // de compte). Le cookie est commun aux onglets : cet onglet parlerait au serveur pour la nouvelle personne en
  // montrant l'écran de l'ancienne (fenêtre « Nouveautés », nom, rôles, fiches ouvertes). Au retour sur l'onglet
  // (focus, ou page de nouveau visible sur téléphone), le profil est relu ; s'il a changé de personne, la page est
  // rechargée à l'accueil, ce qui vide tout l'état de l'écran. Une session fermée renvoie à la connexion.
  const userId = useRef<number | null>(null);
  userId.current = user?.id ?? null;
  useEffect(() => {
    let enCours = false;
    const verifier = async () => {
      if (userId.current === null || enCours || document.visibilityState === 'hidden') return;
      enCours = true;
      try {
        const me = await api.get<User>('/auth/me');
        if (userId.current !== null && me.id !== userId.current) redirection.vers('/');
      } catch (e) {
        // Session fermée ailleurs : retour à la connexion. Autre erreur (réseau coupé) : on garde l'écran.
        if (e instanceof ApiError && e.status === 401) setUser(null);
      } finally { enCours = false; }
    };
    window.addEventListener('focus', verifier);
    document.addEventListener('visibilitychange', verifier);
    return () => { window.removeEventListener('focus', verifier); document.removeEventListener('visibilitychange', verifier); };
  }, []);
  useEffect(() => {
    const h = () => { setUser(null); setHorsLigne(false); };
    window.addEventListener('app-unauthorized', h);
    return () => window.removeEventListener('app-unauthorized', h);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const r = await api.post<{ user: User }>('/auth/login', { email, password });
    // Une autre personne que celle dont les données sont gardées sur l'appareil : elles s'effacent (SEC-06).
    await verifierProprietaire(r.user.id);
    setUser(r.user);
    setHorsLigne(false);
  }, []);

  const logout = useCallback(async () => {
    // Retour vers « Vous êtes déconnecté » sans redirection automatique vers Microsoft (section 8.6) ; ni Portal ni Microsoft ne sont fermés.
    // 0.24.0 (SEC-06) : les données gardées sur l'appareil s'effacent d'abord, même sans réseau.
    await effacerTout();
    try { await api.post('/auth/logout', {}); } catch { /* sans réseau, la session du serveur expire d'elle-même */ } finally { setCsrfToken(null); setUser(null); setHorsLigne(false); redirection.vers('/login?deconnecte=1'); }
  }, []);

  /** Change l'entité active de la session ; le serveur refuse une entité où la personne n'a aucun rôle. */
  const setEntite = useCallback(async (id: number) => {
    setUser(await api.put<User>('/auth/entite', { entite_id: id }));
  }, []);

  const nouveautesLues = useCallback(async () => {
    setUser((u) => (u ? { ...u, nouveautes: [] } : u));
    try { setUser(await api.put<User>('/auth/nouveautes', {})); } catch { /* la fenêtre est fermée ; elle reviendra à la prochaine connexion */ }
  }, []);

  const enVue = !!user?.vue;
  const savePreferences = useCallback(async (p: Partial<Pick<User, 'preferred_lang' | 'ui_mode' | 'theme' | 'ui_menu_view'>>) => {
    setUser((u) => (u ? { ...u, ...p } : u));
    // 0.34.0 : pendant une vue, rien ne s'écrit ; le choix vaut pour l'écran seulement.
    if (enVue) return;
    try { setUser(await api.put<User>('/auth/preferences', p)); } catch { /* le choix reste appliqué à l'écran */ }
  }, [enVue]);

  /** 0.34.0 : début d'une vue ; l'application repart de l'accueil, avec le profil de la personne vue. */
  const voirComme = useCallback(async (userId: number, role: string) => {
    await api.post('/auth/vue', { user_id: userId, role });
    redirection.vers('/');
  }, []);

  /** 0.34.0 : fin de la vue ; retour à l'accueil de l'acteur, même si la vue s'était déjà arrêtée. */
  const revenir = useCallback(async () => {
    try { await api.post('/auth/vue/fin', {}); } catch { /* vue déjà finie, ou session fermée : l'accueil le dira */ } finally { redirection.vers('/'); }
  }, []);

  const entite = user?.entites?.find((e) => e.id === user.entite_active_id) || null;
  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh, savePreferences, setEntite, nouveautesLues, isAdmin: user?.user_role === 'admin', entite, roles: entite?.roles || [], horsLigne, enVue, voirComme, revenir }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() { return useContext(AuthContext); }
