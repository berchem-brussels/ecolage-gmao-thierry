/**
 * Coquille : thème Ant Design par jetons, clair et sombre, langue d'Ant Design et de dayjs, routes.
 * Patron SAGA App.tsx ; les couleurs viennent des paramètres de l'instance, jamais d'une constante.
 */
import React, { useCallback, useMemo, useState } from 'react';
import BandeauConnexion from './components/BandeauConnexion';
import SynchroFile from './components/SynchroFile';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { ConfigProvider, Spin, theme as antTheme } from 'antd';
import frFR from 'antd/locale/fr_FR';
import nlNL from 'antd/locale/nl_NL';
import dayjs from 'dayjs';
import localizedFormat from 'dayjs/plugin/localizedFormat';
import 'dayjs/locale/fr';
import 'dayjs/locale/nl';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { I18nProvider, useI18n } from './contexts/I18nContext';
import { SettingsProvider, type InstanceSettings } from './contexts/SettingsContext';
import { ROUGE_ERREUR, TEXTE_BOUTON_DANGER, TEXTE_DISCRET, teintes } from './couleurs';
import AppLayout from './components/AppLayout';
import LoginPage from './pages/LoginPage';
import { safeNext } from './connexion';
import { loadSettings, applyThemeVariables } from './settings';
import { hasPermission, useRoles } from './useRoles';
import { moduleActif, useModules } from './moduleMap';

const HomePage = React.lazy(() => import('./pages/HomePage'));
const EntitesPage = React.lazy(() => import('./pages/EntitesPage'));
const UsersPage = React.lazy(() => import('./pages/UsersPage'));
const PatrimoinePage = React.lazy(() => import('./pages/PatrimoinePage'));
// 0.35.0 (étape 27, point 1 ; REF-05) : équipements en arbre.
const EquipementsPage = React.lazy(() => import('./pages/EquipementsPage'));
const SallesPage = React.lazy(() => import('./pages/SallesPage'));
const ReservationsPage = React.lazy(() => import('./pages/ReservationsPage'));
const ListesValeursPage = React.lazy(() => import('./pages/ListesValeursPage'));
const EquipesPage = React.lazy(() => import('./pages/EquipesPage'));
const PlanningPage = React.lazy(() => import('./pages/PlanningPage'));
const ParametresPage = React.lazy(() => import('./pages/ParametresPage'));
const ReglagesEntitePage = React.lazy(() => import('./pages/ReglagesEntitePage'));
const ReferentielPage = React.lazy(() => import('./pages/ReferentielPage'));
const JournalPage = React.lazy(() => import('./pages/JournalPage'));
const TicketsPage = React.lazy(() => import('./pages/TicketsPage'));
const HelpPage = React.lazy(() => import('./pages/HelpPage'));
const NouvelleDemandePage = React.lazy(() => import('./pages/NouvelleDemandePage'));
const DemandesPage = React.lazy(() => import('./pages/DemandesPage'));
const AccessibilityPage = React.lazy(() => import('./pages/AccessibilityPage'));
const AValiderPage = React.lazy(() => import('./pages/AValiderPage'));
const MaJourneePage = React.lazy(() => import('./pages/MaJourneePage'));
const MonBatimentPage = React.lazy(() => import('./pages/MonBatimentPage'));
const PlanPluriannuelPage = React.lazy(() => import('./pages/PlanPluriannuelPage'));
const PreventifPage = React.lazy(() => import('./pages/PreventifPage'));
const CompteursPage = React.lazy(() => import('./pages/CompteursPage'));
const ControlesPage = React.lazy(() => import('./pages/ControlesPage'));
const QrPage = React.lazy(() => import('./pages/QrPage'));
const EtiquettesPage = React.lazy(() => import('./pages/EtiquettesPage'));
const ImportsPage = React.lazy(() => import('./pages/ImportsPage'));
const TypesControlePage = React.lazy(() => import('./pages/TypesControlePage'));
const CalendrierPreventifPage = React.lazy(() => import('./pages/CalendrierPreventifPage'));
const ServicesPage = React.lazy(() => import('./pages/ServicesPage'));
const AffichageSallePage = React.lazy(() => import('./pages/AffichageSallePage'));
const ClesPage = React.lazy(() => import('./pages/ClesPage'));
const MaterielPage = React.lazy(() => import('./pages/MaterielPage'));
const PretsPage = React.lazy(() => import('./pages/PretsPage'));

dayjs.extend(localizedFormat);

const FONT = "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

export function buildTheme(s: InstanceSettings, dark: boolean) {
  const base = {
    token: { colorPrimary: s.theme.primary, borderRadius: 6, fontFamily: FONT },
    components: {
      // 0.28.0 (kit de Renaud, E-62) : menus clairs, élément choisi sur la teinte de la couleur de l'institution ; styles/kit.css
      // remplace la teinte par la variable de chaque thème (le jeton s'applique aussi en sombre).
      Menu: { groupTitleColor: '#595959', itemBg: 'transparent', itemSelectedBg: teintes(s.theme.primary).clair, itemSelectedColor: s.theme.primary, itemBorderRadius: 0 },
      Card: { headerFontSize: 14 },
    },
  };
  if (dark) {
    return {
      algorithm: antTheme.darkAlgorithm,
      // Rouge d'erreur lisible sur fond sombre (E-26, 0.7.0) ; texte foncé sur les boutons de danger pleins.
      token: { ...base.token, colorLink: s.theme.primary_text_dark, colorBgLayout: '#141414', colorBgContainer: '#1f1f1f',
        colorError: ROUGE_ERREUR.sombre, colorErrorText: ROUGE_ERREUR.sombre, colorTextDescription: TEXTE_DISCRET.sombre },
      components: { ...base.components, Menu: { ...base.components.Menu, groupTitleColor: TEXTE_DISCRET.sombre, itemSelectedBg: teintes(s.theme.primary).sombre, itemSelectedColor: s.theme.primary_text_dark }, Button: { dangerColor: TEXTE_BOUTON_DANGER.sombre }, Table: { headerBg: '#262626', rowHoverBg: 'rgba(95,184,173,0.12)', rowSelectedBg: 'rgba(95,184,173,0.20)', rowSelectedHoverBg: 'rgba(95,184,173,0.28)' }, Tree: { nodeSelectedBg: s.theme.selection_dark }, Tabs: { itemSelectedColor: s.theme.primary_text_dark, inkBarColor: s.theme.primary_text_dark } },
    };
  }
  return {
    // Liens à la couleur principale : le bleu par défaut d'Ant Design (#1677ff) n'atteint pas 4,5:1 sur fond blanc.
    // Rouge d'erreur à 4,5:1 au moins sur les fonds clairs (E-26, 0.7.0) : le rouge par défaut d'Ant Design n'atteint que 3,3:1.
    // 0.26.0 (point 3) : ligne cochée d'un tableau (actions groupées) en vert clair ; la couleur tirée de la couleur principale
    // était un gris foncé (rgb(149, 166, 164)), vu sur la capture « Actions groupées ».
    // Texte discret (Typography « secondary », « (valeur par défaut) ») à 4,5:1 au moins (0.13.0, D10) : le gris d'Ant Design
    // (45 % de noir) n'atteint que 3,4:1.
    token: { ...base.token, colorLink: s.theme.primary, colorText: '#444', colorTextSecondary: '#666', colorBgLayout: '#f6f6f6', colorBgContainer: '#ffffff',
      colorError: ROUGE_ERREUR.clair, colorErrorText: ROUGE_ERREUR.clair, colorTextDescription: TEXTE_DISCRET.clair },
    components: { ...base.components, Button: { dangerColor: TEXTE_BOUTON_DANGER.clair }, Table: { headerBg: '#fafafa', rowHoverBg: 'rgba(173,212,204,0.25)', rowSelectedBg: 'rgba(173,212,204,0.40)', rowSelectedHoverBg: 'rgba(173,212,204,0.55)' }, Tree: { nodeSelectedBg: s.theme.selection } },
  };
}

function Loading() {
  return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}><Spin size="large" /></div>;
}

function AdminOnly({ children }: { children: React.ReactElement }) {
  const { isAdmin } = useAuth();
  return isAdmin ? children : <Navigate to="/" replace />;
}

/** Écran réservé aux rôles de l'entité active qui portent la permission (confort ; le serveur contrôle). */
/** `admin` : l'administrateur y entre aussi, sans rôle dans l'entité (écran « Importer » : services et agents). */
function PermissionOnly({ permission, admin = false, children }: { permission: string; admin?: boolean; children: React.ReactElement }) {
  const { roles, isAdmin } = useAuth();
  const catalogue = useRoles();
  if (!catalogue.length) return <Loading />;
  return (admin && isAdmin) || hasPermission(catalogue, roles, permission) ? children : <Navigate to="/" replace />;
}

/** Écran d'un module : renvoie à l'accueil quand le module est éteint (confort ; le serveur refuse ses opérations). */
function ModuleGate({ module, children }: { module: string; children: React.ReactElement }) {
  const { modules, loaded } = useModules();
  if (!loaded) return <Loading />;
  return moduleActif(modules, module) ? children : <Navigate to="/" replace />;
}

/** Sans session : renvoi vers la connexion avec l'écran demandé (gabarit 1.3.0, section 8.6). */
export function ToLogin() {
  const location = useLocation();
  const cible = location.pathname + location.search;
  return <Navigate to={cible === '/' ? '/login' : `/login?next=${encodeURIComponent(cible)}`} replace />;
}

/** Après une connexion par mot de passe, retour à l'écran demandé s'il est sûr, sinon à l'accueil. */
export function AfterLogin() {
  const [params] = useSearchParams();
  return <Navigate to={safeNext(params.get('next'))} replace />;
}

function AppRoutes() {
  const { user, loading, horsLigne } = useAuth();
  if (loading) return <Loading />;
  // 0.24.0 (étape 20, point 1 ; SEC-06) : session rouverte sans réseau depuis l'appareil : seul « Ma journée » s'ouvre ;
  // tout autre écran y ramène (ses données ne sont pas gardées). Au retour du réseau, la session se relit au serveur.
  if (user && horsLigne) {
    return (
      <React.Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<Navigate to="/ma-journee" replace />} />
            <Route path="ma-journee" element={<MaJourneePage />} />
            <Route path="*" element={<Navigate to="/ma-journee" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/ma-journee" replace />} />
        </Routes>
      </React.Suspense>
    );
  }
  return (
    <React.Suspense fallback={<Loading />}>
      <Routes>
        {/* 0.29.0 (étape 24, point 2 ; SAL-10, SEC-04) : écran devant une salle, public, par une adresse à jeton. */}
        <Route path="/affichage/:jeton" element={<AffichageSallePage />} />
        <Route path="/login" element={user ? <AfterLogin /> : <LoginPage />} />
        <Route path="/" element={user ? <AppLayout /> : <ToLogin />}>
          <Route index element={<HomePage />} />
          <Route path="demandes/nouvelle" element={<ModuleGate module="demandes"><NouvelleDemandePage /></ModuleGate>} />
          <Route path="demandes/encoder" element={<ModuleGate module="demandes"><PermissionOnly permission="demandes:traiter"><NouvelleDemandePage encoder /></PermissionOnly></ModuleGate>} />
          <Route path="demandes" element={<ModuleGate module="demandes"><DemandesPage perimetre="miennes" /></ModuleGate>} />
          {/* 0.35.0 (étape 27, point 3 ; SUI-10) : « Mon bâtiment », pour le responsable d'un bâtiment ; le serveur ne rend que ses bâtiments. */}
          <Route path="mon-batiment" element={<ModuleGate module="patrimoine"><MonBatimentPage /></ModuleGate>} />
          <Route path="demandes-entite" element={<ModuleGate module="demandes"><PermissionOnly permission="demandes:entite"><DemandesPage perimetre="entite" /></PermissionOnly></ModuleGate>} />
          {/* 0.22.0 (étape 18, point 4 ; OUV-01) : les tâches de l'ouvrier et de ses équipes. */}
          <Route path="ma-journee" element={<ModuleGate module="demandes"><PermissionOnly permission="interventions:realiser"><MaJourneePage /></PermissionOnly></ModuleGate>} />
          <Route path="a-valider" element={<ModuleGate module="demandes"><PermissionOnly permission="demandes:valider"><AValiderPage /></PermissionOnly></ModuleGate>} />
          {/* 0.27.0 (étape 22, point 1 ; SAL-01, SAL-02) : salles réservables, toute personne de l'entité ; module « salles ». */}
          <Route path="salles" element={<ModuleGate module="salles"><SallesPage /></ModuleGate>} />
          {/* 0.27.0 (étape 23, point 2 ; SAL-05, SAL-12) : réservations, les siennes ; à valider et toutes pour qui gère les salles. */}
          <Route path="reservations" element={<ModuleGate module="salles"><ReservationsPage /></ModuleGate>} />
          {/* 0.29.0 (étape 24, point 3 ; SAL-09) : clés et badges, qui gère les salles ; module « salles ». */}
          <Route path="cles" element={<ModuleGate module="salles"><PermissionOnly permission="salles:gerer"><ClesPage /></PermissionOnly></ModuleGate>} />
          {/* 0.30.0 (étape 25 ; MAT-01 à 03, 08) : matériel prêtable et prêts, toute personne de l'entité ; module « materiel ». */}
          <Route path="materiel" element={<ModuleGate module="materiel"><MaterielPage /></ModuleGate>} />
          <Route path="prets" element={<ModuleGate module="materiel"><PretsPage /></ModuleGate>} />
          <Route path="patrimoine" element={<ModuleGate module="patrimoine"><PermissionOnly permission="lieux:lire"><PatrimoinePage /></PermissionOnly></ModuleGate>} />
          {/* 0.35.0 (étape 27, point 1 ; REF-05) : équipements en arbre, module « patrimoine ». */}
          <Route path="equipements" element={<ModuleGate module="patrimoine"><PermissionOnly permission="lieux:lire"><EquipementsPage /></PermissionOnly></ModuleGate>} />
          {/* 0.35.0 (étape 27, point 6 ; PAT-07) : plan pluriannuel d'entretien, pour qui gère les lieux ; module « patrimoine ». */}
          <Route path="plan-pluriannuel" element={<ModuleGate module="patrimoine"><PermissionOnly permission="lieux:gerer"><PlanPluriannuelPage /></PermissionOnly></ModuleGate>} />
          <Route path="preventif" element={<ModuleGate module="preventif"><PermissionOnly permission="demandes:traiter"><PreventifPage /></PermissionOnly></ModuleGate>} />
          <Route path="compteurs" element={<ModuleGate module="compteurs"><PermissionOnly permission="compteurs:relever"><CompteursPage /></PermissionOnly></ModuleGate>} />
          <Route path="controles" element={<ModuleGate module="controles"><PermissionOnly permission="demandes:traiter"><ControlesPage /></PermissionOnly></ModuleGate>} />
          <Route path="types-controle" element={<ModuleGate module="controles"><PermissionOnly permission="demandes:traiter"><TypesControlePage /></PermissionOnly></ModuleGate>} />
          <Route path="calendrier-preventif" element={<ModuleGate module="preventif"><PermissionOnly permission="demandes:traiter"><CalendrierPreventifPage /></PermissionOnly></ModuleGate>} />
          {/* 0.38.0 (étape 32 ; IMP-01) : importer une liste depuis un fichier Excel ou CSV. */}
          {/* 0.38.0 (étape 32, point 3 ; DEM-13, OUV-11) : arrivée d’un code QR, ouverte à toute personne connectée ; étiquettes à imprimer. */}
          <Route path="qr/:lettre/:id" element={<QrPage />} />
          <Route path="etiquettes" element={<ModuleGate module="patrimoine"><PermissionOnly permission="lieux:gerer"><EtiquettesPage /></PermissionOnly></ModuleGate>} />
          <Route path="imports" element={<PermissionOnly permission="imports:utiliser" admin><ImportsPage /></PermissionOnly>} />
          <Route path="listes" element={<PermissionOnly permission="listes:gerer"><ListesValeursPage /></PermissionOnly>} />
          <Route path="equipes" element={<PermissionOnly permission="equipes:lire"><EquipesPage /></PermissionOnly>} />
          {/* 0.21.0 (étape 17, point 3 ; PLA-03) : planning ; lecture equipes:lire, déplacements demandes:traiter. */}
          <Route path="planning" element={<PermissionOnly permission="equipes:lire"><PlanningPage /></PermissionOnly>} />
          <Route path="referentiel" element={<PermissionOnly permission="categories:gerer"><ReferentielPage /></PermissionOnly>} />
          <Route path="reglages-entite" element={<PermissionOnly permission="parametres:gerer"><ReglagesEntitePage /></PermissionOnly>} />
          <Route path="entites" element={<AdminOnly><EntitesPage /></AdminOnly>} />
          <Route path="users" element={<AdminOnly><UsersPage /></AdminOnly>} />
          <Route path="services" element={<AdminOnly><ServicesPage /></AdminOnly>} />
          <Route path="parametres" element={<AdminOnly><ParametresPage /></AdminOnly>} />
          <Route path="journal" element={<AdminOnly><JournalPage /></AdminOnly>} />
          <Route path="tickets" element={<TicketsPage />} />
          <Route path="help" element={<HelpPage />} />
          <Route path="accessibility" element={<AccessibilityPage />} />
        </Route>
        <Route path="*" element={user ? <Navigate to="/" replace /> : <ToLogin />} />
      </Routes>
    </React.Suspense>
  );
}

/** Applique thème et langue de la personne connectée (préférences en base). */
function Themed({ settings, children }: { settings: InstanceSettings; children: React.ReactNode }) {
  const { user } = useAuth();
  const { lang, setLang } = useI18n();
  const dark = user?.theme === 'sombre';
  // La langue de la personne prime sur la langue par défaut de l'instance, même quand l'administrateur change celle-ci.
  React.useEffect(() => { if (user?.preferred_lang) setLang(user.preferred_lang); }, [user?.preferred_lang, settings.app.default_lang, setLang]);
  React.useEffect(() => { document.body.classList.toggle('app-dark', dark); }, [dark]);
  React.useEffect(() => { dayjs.locale(lang); }, [lang]);
  React.useEffect(() => { document.title = lang === 'nl' ? settings.app.name_nl : settings.app.name_fr; }, [lang, settings]);
  const theme = useMemo(() => buildTheme(settings, dark), [settings, dark]);
  return <ConfigProvider theme={theme} locale={lang === 'nl' ? nlNL : frFR}>{children}</ConfigProvider>;
}

export default function App({ initialSettings }: { initialSettings: InstanceSettings }) {
  const [settings, setSettings] = useState(initialSettings);
  const reload = useCallback(async () => {
    const s = await loadSettings();
    applyThemeVariables(s);
    setSettings(s);
  }, []);
  return (
    <SettingsProvider value={{ settings, reload }}>
      <BrowserRouter>
        <I18nProvider defaultLang={settings.app.default_lang}>
          <AuthProvider>
            <Themed settings={settings}>
              <AppRoutes />
              {/* 0.24.0 (étape 20, point 0) : bandeau « Pas de réseau » sur chaque écran, connexion comprise. */}
              <BandeauConnexion />
              {/* 0.24.0 (étape 20, point 2) : envoi des actions faites sans réseau, dès qu'il y a du réseau et une session. */}
              <SynchroFile />
            </Themed>
          </AuthProvider>
        </I18nProvider>
      </BrowserRouter>
    </SettingsProvider>
  );
}
