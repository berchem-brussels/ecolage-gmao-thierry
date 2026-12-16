/**
 * Mise en page (patron SAGA AppLayout.tsx, standard v3.2 section 12.3) :
 * menu latéral de 230 px replié à 80 px, tiroir de 260 px sous 768 px, en-tête blanc de 56 px collant,
 * bascule Simple ou Complet, langue, thème, menu de l'utilisateur, lien d'évitement, chatbot.
 * Sélecteur de l'entité active en boutons (choix exclusif, standard section 12.4 ; cahier des charges ROL-03).
 * Bouton « Signaler » sur chaque écran (standard, section 13.5 ; gabarit 1.3.0, 0.11.0) : l'écran est nommé par son
 * libellé dans le menu ; sur téléphone, l'icône seule avec son nom accessible.
 * Bouton « Aide » à côté (standard, section 13.1 ; 0.12.0, DV-100) : la fiche d'aide de l'écran ; « Signaler » nomme
 * l'écran par le titre de sa fiche quand elle existe (section 13.5).
 * Téléphone (moins de 768 px ; 0.13.0, défaut D1 du contrôle DV-113) : l'en-tête tient dans 320 px, en FR comme en NL.
 * Le niveau de détail, le thème et la langue passent dans le menu de la personne ; marges et écarts resserrés.
 * Cloche de notifications à côté du menu de la personne (0.17.0, étape 13 ; NotificationsCloche.tsx) ; « Mes
 * notifications » dans ce menu (0.25.0, NOT-03, NOT-05 ; PreferencesNotificationModal.tsx).
 * Loupe de la recherche globale avant la cloche (0.18.0, point 1, ERG-04 ; RechercheGlobale.tsx) ; sous 360 px, elle
 * passe en tête du menu latéral (l'en-tête dépassait 320 px de 29 px).
 * Visite guidée à la première ouverture (0.18.0, point 4, ERG-07 ; VisiteGuidee.tsx) : éléments marqués data-visite.
 * 0.28.0 (kit « menu, style et mode d'emploi » de Renaud, E-62, DV-224) : barre latérale claire, menu à groupes repliables
 * avec « Trouver un écran » et la vue « Par thèmes » ou « Par parcours » (kit/SideMenu.tsx, kit/kit-config.tsx).
 * 0.34.0 (« Voir comme », point 2 ; DV-236) : « Voir comme… » dans le menu du compte (VoirComme.tsx) ; pendant la vue,
 * bandeau « Vous voyez l'écran de … — Revenir » sous l'en-tête, menu du compte réduit à « Revenir » et « Se déconnecter »,
 * ni nouvelle demande, ni signalement, ni cloche, ni nouveautés, ni visite guidée (rien qui écrive).
 */
import { useEffect, useMemo, useState } from 'react';
import { Avatar, Button, Drawer, Dropdown, Grid, Layout, Modal, Segmented, Select, Tag, Tooltip, Typography, message } from 'antd';
import type { MenuProps } from 'antd';
import {
  MenuFoldOutlined, MenuUnfoldOutlined, LogoutOutlined, LockOutlined, SunOutlined, MoonOutlined, ControlOutlined,
  PlusOutlined, SearchOutlined, EnvironmentOutlined, FlagOutlined, GlobalOutlined, PhoneOutlined, BellOutlined,
  EyeOutlined, RollbackOutlined,
} from '@ant-design/icons';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';
import AppMark from './AppMark';
import Chatbot from './Chatbot';
import PasswordModal from './PasswordModal';
import NouveautesModal from './NouveautesModal';
import LieuHabituelModal from './LieuHabituelModal';
import TelephoneModal from './TelephoneModal';
import ReportTicketModal from './ReportTicketModal';
import NotificationsCloche from './NotificationsCloche';
import RechercheGlobale, { ouvrirRecherche } from './RechercheGlobale';
import VisiteGuidee, { EVENEMENT_MENU } from './VisiteGuidee';
import { useAvisSaisieRefusee } from './ChampDate';
import HelpButton from '../help/HelpButton';
import { topicForPath, useHelpAccess } from '../help';
import SideMenu from '../kit/SideMenu';
import { ecransVisibles, selectedKeyFor } from '../kit/menuNav';
import { actions as actionsAEnvoyer } from '../fileEnvoi';
import PreferencesNotificationModal from './PreferencesNotificationModal';
import { BandeauVue, VoirCommeModal } from './VoirComme';

const { Header, Sider, Content } = Layout;

/** Écran de moins de 360 px (0.18.0, point 1) : Ant Design n'a pas de point de rupture à cette largeur. */
const ETROIT = '(max-width: 359px)';
function useEtroit(): boolean {
  const [etroit, setEtroit] = useState(() => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(ETROIT).matches);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const m = window.matchMedia(ETROIT);
    const suivre = () => setEtroit(m.matches);
    m.addEventListener?.('change', suivre);
    return () => m.removeEventListener?.('change', suivre);
  }, []);
  return etroit;
}

export default function AppLayout() {
  useAvisSaisieRefusee(); // 0.21.4 : texte de date ou d'heure refusé à la sortie du champ, dit tout de suite
  const screens = Grid.useBreakpoint();
  // Grid.useBreakpoint() est vide au premier rendu : on attend la vraie valeur (piège SAGA 84)
  const isMobile = screens.md === false;
  // 0.21.5 (D-0.21.5-1, trouvé par mobile:check à 768 et 1280 px, E-57) : de 768 à 1199 px (tablette, portable en
  // 1024 px, fenêtre réduite), l'en-tête complet dépassait l'écran (boutons écrasés, cloche et compte hors de l'écran).
  // En dessous de 1200 px (point « xl » d'Ant Design), l'en-tête est compact : boutons en icônes avec leur nom en
  // infobulle, mode, langue et thème dans le menu de la personne, comme sur téléphone ; menu latéral gardé.
  const compact = !isMobile && screens.xl === false;
  const iconesSeules = isMobile || compact;
  const etroit = useEtroit();
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pwdOpen, setPwdOpen] = useState(false);
  // 0.24.0 (étape 20, point 2 ; OUV-07, SEC-06) : actions faites sans réseau pas encore parties au moment de se déconnecter.
  const [sortie, setSortie] = useState(0);
  const seDeconnecter = async () => {
    const n = user ? (await actionsAEnvoyer(user.id)).length : 0;
    if (n) setSortie(n); else logout();
  };
  const [lieuOpen, setLieuOpen] = useState(false);
  const [telOpen, setTelOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [vueOpen, setVueOpen] = useState(false);
  const { user, logout, savePreferences, setEntite, entite, enVue, revenir } = useAuth();
  const { t, lang, setLang, tField } = useI18n();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const dark = user?.theme === 'sombre';

  // 0.28.0 (kit de Renaud, E-62, DV-224) : écrans du menu tirés du catalogue (kit/kit-config.tsx), filtrés par rôle, module
  // et administrateur avec la même règle que le mode d'emploi (useHelpAccess), avant tout rangement « Par thèmes » ou
  // « Par parcours » (kit/SideMenu.tsx).
  const voit = useHelpAccess();
  const ecrans = useMemo(() => ecransVisibles(voit), [voit]);

  // Nom de l'écran joint au ticket : titre de sa fiche d'aide (0.12.0), sinon libellé du menu de l'adresse la plus proche.
  const fiche = topicForPath(location.pathname);
  const proche = selectedKeyFor(location.pathname, ecrans.map((e) => e.key));
  const ecran = fiche ? t(fiche.titleKey) : (ecrans.find((e) => e.key === proche) ? t(ecrans.find((e) => e.key === proche)!.labelKey) : location.pathname === '/' ? t('nav.home') : location.pathname);

  // 0.20.0 (point 0, DV-159) : le menu prévient la visite guidée, qui se ferme (elle se revoit depuis l'Aide).
  const ouvrirMenu = () => { setDrawerOpen(true); window.dispatchEvent(new Event(EVENEMENT_MENU)); };
  const go = (key: string) => { navigate(key); setDrawerOpen(false); };
  const changeLang = (l: 'fr' | 'nl') => { setLang(l); savePreferences({ preferred_lang: l }); };
  const changeEntite = async (id: number) => {
    try { await setEntite(id); message.success(t('layout.entite.changed')); } catch { message.error(t('common.error')); }
  };
  const entites = user?.entites || [];
  // 0.17.0 (point 1) : avec la cloche, l'en-tête d'une personne de plusieurs entités dépassait 320 px. Sur téléphone, le
  // choix de l'entité (toujours en boutons, standard section 12.4) passe en tête du menu ; l'en-tête garde le code actif.
  const choixEntite = (
    <Segmented size="small" aria-label={t('layout.entite')} value={user?.entite_active_id ?? undefined}
      onChange={(v) => { changeEntite(Number(v)); setDrawerOpen(false); }}
      options={entites.map((e) => ({ value: e.id, label: <Tooltip title={tField(e as unknown as Record<string, unknown>, 'nom')}><span>{e.code}</span></Tooltip> }))} />
  );
  const entiteSelector = entites.length > 1 && !isMobile ? choixEntite : (
    <Tooltip title={entite ? tField(entite as unknown as Record<string, unknown>, 'nom') : t('layout.entite.none')}>
      <Tag color={entite ? 'var(--app-primary)' : 'default'} style={{ marginInlineEnd: 0 }} aria-label={t('layout.entite')}>
        {entite ? entite.code : t('layout.entite.none')}
      </Tag>
    </Tooltip>
  );

  const sidebar = (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: collapsed && !isMobile ? 'center' : 'flex-start', padding: collapsed && !isMobile ? '0 8px' : '0 16px', borderBottom: '1px solid var(--app-border)', flexShrink: 0 }}>
        <AppMark collapsed={collapsed && !isMobile} />
      </div>
      {isMobile && etroit && entite && (
        <div style={{ padding: '12px 16px 4px' }}>
          <Button block icon={<SearchOutlined aria-hidden />} className="recherche-menu" aria-haspopup="dialog"
            onClick={() => { setDrawerOpen(false); ouvrirRecherche(); }}>{t('recherche.bouton')}</Button>
        </div>
      )}
      {isMobile && entites.length > 1 && (
        <div style={{ padding: '12px 16px 4px' }}>
          <div style={{ color: 'var(--app-text-secondary)', fontSize: 12, marginBottom: 6 }}>{t('layout.entite')}</div>
          {choixEntite}
        </div>
      )}
      <nav aria-label={t('layout.menu')} style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'auto' }}>
        <SideMenu ecrans={ecrans} t={t} pathname={location.pathname} collapsed={collapsed && !isMobile} onNavigate={go}
          initialView={user?.ui_menu_view} onViewChange={(v) => savePreferences({ ui_menu_view: v })} />
      </nav>
      {!(collapsed && !isMobile) && (
        <div style={{ padding: '8px 0 12px', textAlign: 'center', fontSize: 11, color: 'var(--app-text-secondary)', letterSpacing: 1, flexShrink: 0 }}>
          v{settings.version}
        </div>
      )}
    </div>
  );

  const userMenu: MenuProps = enVue ? {
    // 0.34.0 : pendant une vue, seulement revenir à son écran ou se déconnecter (le serveur refuse toute autre écriture).
    items: [
      { key: 'revenir', icon: <RollbackOutlined />, label: t('vue.revenir.menu') },
      { key: 'logout', icon: <LogoutOutlined />, label: t('layout.logout') },
    ],
    onClick: ({ key }) => { if (key === 'revenir') void revenir(); else void seDeconnecter(); },
  } : {
    items: [
      // Sur téléphone, la bascule Simple ou Complet passe dans ce menu : elle reste accessible (standard section 12.5).
      ...(iconesSeules ? [{ key: 'mode', icon: <ControlOutlined />, label: `${t('layout.mode')} : ${user?.ui_mode === 'complet' ? t('layout.mode.simple') : t('layout.mode.complet')}` }] : []),
      ...(iconesSeules ? [{ key: 'theme', icon: dark ? <SunOutlined /> : <MoonOutlined />, label: dark ? t('layout.theme.light') : t('layout.theme.dark') }] : []),
      // 0.13.0 (D1) : la langue aussi, sous le nom de l'autre langue écrit dans cette langue, pour qui ne lit pas l'écran.
      ...(iconesSeules ? [{ key: 'lang', icon: <GlobalOutlined />, label: <span lang={lang === 'fr' ? 'nl' : 'fr'}>{lang === 'fr' ? 'Nederlands' : 'Français'}</span> }] : []),
      ...(entite ? [{ key: 'lieu', icon: <EnvironmentOutlined />, label: t('profil.lieu.title') }] : []),
      // 0.22.0 (point 6, DV-210) : téléphone professionnel facultatif.
      { key: 'telephone', icon: <PhoneOutlined />, label: t('profil.telephone.title') },
      // 0.25.0 (étape 21 A, point 2 ; NOT-03, NOT-05) : préférences de notification et résumé quotidien.
      { key: 'notifications', icon: <BellOutlined />, label: t('notifpref.titre') },
      // 0.34.0 (« Voir comme ») : responsable, gestionnaire technique et chef d'équipe.
      ...(user?.voir_comme ? [{ key: 'voir', icon: <EyeOutlined />, label: t('vue.menu') }] : []),
      { key: 'password', icon: <LockOutlined />, label: t('layout.password') },
      { key: 'logout', icon: <LogoutOutlined />, label: t('layout.logout') },
    ],
    onClick: ({ key }) => {
      if (key === 'mode') savePreferences({ ui_mode: user?.ui_mode === 'complet' ? 'simple' : 'complet' });
      else if (key === 'theme') savePreferences({ theme: dark ? 'clair' : 'sombre' });
      else if (key === 'lang') changeLang(lang === 'fr' ? 'nl' : 'fr');
      else if (key === 'lieu') setLieuOpen(true);
      else if (key === 'telephone') setTelOpen(true);
      else if (key === 'notifications') setNotifOpen(true);
      else if (key === 'voir') setVueOpen(true);
      else if (key === 'password') setPwdOpen(true);
      else void seDeconnecter();
    },
  };

  const width = collapsed ? 80 : 230;
  return (
    <Layout style={{ minHeight: '100vh' }}>
      <a className="skip-link" href="#main-content">{t('layout.skip')}</a>
      {!enVue && <NouveautesModal />}
      {/* 0.18.0 (point 4, ERG-07) : visite guidée à la première ouverture, propre aux rôles ; jamais pendant une vue. */}
      {!enVue && <VisiteGuidee />}
      <VoirCommeModal open={vueOpen} onClose={() => setVueOpen(false)} />
      <LieuHabituelModal open={lieuOpen} onClose={() => setLieuOpen(false)} />
      <TelephoneModal open={telOpen} onClose={() => setTelOpen(false)} />
      <PreferencesNotificationModal open={notifOpen} onClose={() => setNotifOpen(false)} />
      <Modal open={sortie > 0} onCancel={() => setSortie(0)} onOk={() => { setSortie(0); logout(); }} title={t('envoi.sortie.titre')} width={420}
        okText={t('envoi.sortie.ok')} cancelText={t('common.cancel')} okButtonProps={{ danger: true, size: 'large' }} cancelButtonProps={{ size: 'large' }}>
        <Typography.Paragraph data-testid="sortie-a-envoyer">{t('envoi.sortie.texte').replace('{n}', String(sortie))}</Typography.Paragraph>
      </Modal>
      <ReportTicketModal open={reportOpen} onClose={() => setReportOpen(false)} screenName={ecran} />
      <PasswordModal open={pwdOpen || user?.must_change_password === 1} forced={user?.must_change_password === 1} onClose={() => setPwdOpen(false)} />
      {!isMobile && (
        <Sider trigger={null} collapsible collapsed={collapsed} width={230}
          style={{ background: 'var(--app-bg-container)', borderRight: '1px solid var(--app-border)', position: 'fixed', left: 0, top: 0, bottom: 0, zIndex: 10, overflow: 'auto' }}>
          {sidebar}
        </Sider>
      )}
      {isMobile && (
        <Drawer placement="left" open={drawerOpen} onClose={() => setDrawerOpen(false)} width={260}
          styles={{ body: { padding: 0, background: 'var(--app-bg-container)' }, header: { display: 'none' } }}>
          {sidebar}
        </Drawer>
      )}
      <Layout className="app-principal" style={{ marginLeft: isMobile ? 0 : width, transition: 'margin-left 0.2s' }}>
        <Header style={{ padding: isMobile ? '0 8px' : '0 16px', gap: 4, background: 'var(--app-bg-container)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--app-border)', position: 'sticky', top: 0, zIndex: 9, boxShadow: '0 1px 4px rgba(0,0,0,0.04)', height: 56 }}>
          <Button type="text" aria-label={t('layout.menu')}
            icon={isMobile || collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => (isMobile ? ouvrirMenu() : setCollapsed(!collapsed))} />
          <div className="entete-actions" style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 4 : 12, minWidth: 0 }}>
            {/* Bouton « Nouvelle demande » sur chaque écran (DEM-01) ; sur téléphone, l'icône seule avec son nom accessible. */}
            {entite && !enVue && location.pathname !== '/demandes/nouvelle' && (
              <Tooltip title={compact ? t('nav.demande.nouvelle') : undefined}>
                <Button type="primary" size={isMobile ? 'middle' : 'small'} icon={<PlusOutlined />} onClick={() => navigate('/demandes/nouvelle')} data-visite="nouvelle"
                  aria-label={iconesSeules ? t('nav.demande.nouvelle') : undefined}>
                  {iconesSeules ? null : t('nav.demande.nouvelle')}
                </Button>
              </Tooltip>
            )}
            {!enVue && (
              <Tooltip title={compact ? t('tickets.report') : undefined}>
                <Button size={isMobile ? 'middle' : 'small'} icon={<FlagOutlined />} onClick={() => setReportOpen(true)} data-visite="signaler"
                  aria-label={iconesSeules ? t('tickets.report') : undefined}>
                  {iconesSeules ? null : t('tickets.report')}
                </Button>
              </Tooltip>
            )}
            <HelpButton iconeSeule={iconesSeules} />
            {entiteSelector}
            {!iconesSeules && <Segmented size="small" aria-label={t('layout.mode')} value={user?.ui_mode || 'simple'}
              onChange={(v) => savePreferences({ ui_mode: v as 'simple' | 'complet' })}
              options={[{ label: t('layout.mode.simple'), value: 'simple' }, { label: t('layout.mode.complet'), value: 'complet' }]} />}
            {/* 0.13.0 (D1) : sur téléphone, la langue passe dans le menu de la personne ; l'en-tête dépassait 320 et 360 px. */}
            {!iconesSeules && <Select size="small" aria-label={t('layout.lang')} value={lang} onChange={changeLang} style={{ width: 64 }}
              options={[{ value: 'fr', label: 'FR' }, { value: 'nl', label: 'NL' }]} />}
            {/* 0.12.0 : avec le bouton « Aide », l'en-tête dépassait 360 px ; sur téléphone, le thème passe dans le menu de la personne. */}
            {!iconesSeules && (
              <Tooltip title={dark ? t('layout.theme.light') : t('layout.theme.dark')}>
                <Button type="text" aria-label={dark ? t('layout.theme.light') : t('layout.theme.dark')}
                  icon={dark ? <SunOutlined /> : <MoonOutlined />} onClick={() => savePreferences({ theme: dark ? 'clair' : 'sombre' })} />
              </Tooltip>
            )}
            {/* 0.18.0 (point 1) : recherche globale (ERG-04). */}
            <RechercheGlobale enTete={!(isMobile && etroit)} />
            {/* 0.17.0 (étape 13) : cloche de notifications (standard, section 12.3). */}
            {!enVue && <NotificationsCloche />}
            <Dropdown menu={userMenu} trigger={['click']}>
              <Button type="text" className="app-compte" aria-label={t('layout.compte')} style={{ display: 'flex', alignItems: 'center', gap: 6, height: 44, paddingInline: isMobile ? 4 : undefined }}>
                <Avatar size={30} style={{ background: 'var(--app-primary)', flexShrink: 0 }}>{user?.first_name?.[0]}{user?.last_name?.[0]}</Avatar>
                {/* 0.24.0 (point 3) : un nom long (compte « Démo Responsable du service technique ») élargissait l'en-tête de
                    17 px à 1280 px (29 px en NL), défaut présent depuis la 0.21.5, vu par mobile:check : coupé à 160 px, nom complet en infobulle. */}
                {screens.lg && <span title={`${user?.first_name ?? ''} ${user?.last_name ?? ''}`.trim()} style={{ fontSize: 12, fontWeight: 500, whiteSpace: 'nowrap', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis' }}>{user?.first_name} {user?.last_name}</span>}
              </Button>
            </Dropdown>
          </div>
        </Header>
        {/* 0.34.0 : bandeau de la vue, collé sous l'en-tête. */}
        <BandeauVue />
        <Content id="main-content" role="main" aria-label={t('layout.main')} style={{ padding: isMobile ? 12 : 24, background: 'var(--app-bg-page)', minHeight: 'calc(100vh - 56px)' }}>
          <Outlet />
          <Chatbot />
        </Content>
      </Layout>
    </Layout>
  );
}
