/**
 * Kit de Renaud (menu de Stega 7.2.57 repris par SAGA 0.172.0), 0.28.0 (E-62, DV-224) : menu latéral à groupes
 * repliables, un seul ouvert à la fois (celui de l'écran affiché, suivi à chaque changement d'écran), champ « Trouver un
 * écran », vue « Par thèmes » ou « Par parcours » gardée dans le navigateur et sur la fiche de la personne
 * (users.ui_menu_view, PUT /api/auth/preferences, outil MCP set_preferences_affichage).
 * GMAO : « Mon espace » (Accueil) sans titre de groupe ; barre repliée : seules les icônes, groupes en fenêtre au survol
 * (openKeys non imposé) ; les boutons de résultat sont des Button d'Ant Design (pas de <button> brut).
 */
import { useEffect, useMemo, useState } from 'react';
import { Button, Input, Menu, Segmented } from 'antd';
import type { MenuProps } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { MINE_GROUP_KEY } from './kit-config';
import { findScreens, groupOf, groupesDeLaVue, selectedKeyFor, type MenuView } from './menuNav';
import type { Ecran } from './kit-config';

export const STORE = 'gmao.menu_view';

export function vueGardee(): MenuView {
  try { return localStorage.getItem(STORE) === 'journey' ? 'journey' : 'themes'; } catch { return 'themes'; }
}

export default function SideMenu({ ecrans, t, pathname, collapsed, onNavigate, initialView, onViewChange }: {
  ecrans: Ecran[]; t: (k: string) => string; pathname: string; collapsed?: boolean; onNavigate: (path: string) => void;
  initialView?: string | null; onViewChange?: (v: MenuView) => void;
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string[]>([]);
  const [view, setViewState] = useState<MenuView>(vueGardee);
  useEffect(() => {
    if (initialView === 'themes' || initialView === 'journey') {
      setViewState(initialView);
      try { localStorage.setItem(STORE, initialView); } catch { /* navigateur sans stockage */ }
    }
  }, [initialView]);
  const setView = (v: MenuView) => {
    setViewState(v);
    try { localStorage.setItem(STORE, v); } catch { /* navigateur sans stockage */ }
    onViewChange?.(v);
  };

  const nav = useMemo(() => groupesDeLaVue(view, ecrans, t), [view, ecrans, t]);
  const selected = selectedKeyFor(pathname, nav.flatMap((g) => g.children.map((i) => i.key)));
  const found = q.trim() ? findScreens(nav, q) : [];
  const navKey = nav.map((g) => g.key).join('|');
  useEffect(() => { const g = groupOf(nav, selected); if (g && g !== MINE_GROUP_KEY) setOpen([g]); }, [selected, view, navKey]);
  const go = (key: string) => { if (!key.startsWith('/')) return; onNavigate(key); setQ(''); };

  // « Mon espace » : entrées au premier niveau, sans groupe ; les autres groupes sont des sous-menus repliables.
  const items: MenuProps['items'] = nav.flatMap((g) => (g.key === MINE_GROUP_KEY
    ? g.children.map((i) => ({ key: i.key, icon: i.icon, label: i.label }))
    : [{ key: g.key, icon: g.icon, label: g.label, children: g.children.map((i) => ({ key: i.key, icon: i.icon, label: i.label })) }]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {!collapsed && (
        <div className="app-menu-tools" data-visite="menu">
          <Input size="small" allowClear className="app-menu-find" prefix={<SearchOutlined aria-hidden />} placeholder={t('menu.trouver')} aria-label={t('menu.trouver')}
            value={q} onChange={(e) => setQ(e.target.value)} onPressEnter={() => { if (found[0]) go(found[0].key); }}
            onKeyDown={(e) => { if (e.key === 'Escape' && q) { e.stopPropagation(); setQ(''); } }} />
          <Segmented size="small" block className="app-menu-view" value={view} onChange={(v) => setView(v as MenuView)} aria-label={t('menu.organisation')}
            options={[{ value: 'themes', label: t('menu.par_themes') }, { value: 'journey', label: t('menu.par_parcours') }]} />
        </div>
      )}
      {!collapsed && q.trim() ? (
        <div className="app-menu-found" role="listbox" aria-label={t('menu.trouver')}>
          {found.length ? found.slice(0, 14).map((x, i) => (
            <Button type="text" role="option" aria-selected={i === 0} key={x.key} className={`app-menu-found-item${i === 0 ? ' app-menu-found-first' : ''}`} onClick={() => go(x.key)}>
              <span>{x.label}</span><small>{x.group}</small>
            </Button>
          )) : <div className="app-menu-found-none">{t('menu.aucun')}</div>}
        </div>
      ) : null}
      <Menu mode="inline" theme="light" className={`app-nav${q.trim() && !collapsed ? ' app-menu-hidden' : ''}`} selectedKeys={[selected]} items={items}
        onClick={({ key }) => go(String(key))}
        {...(collapsed ? {} : { openKeys: open, onOpenChange: (keys: string[]) => { const k = keys.map(String); setOpen(k.length ? [k[k.length - 1]] : []); } })}
        style={{ background: 'transparent', border: 'none', marginTop: 4, flex: 1, overflow: 'auto' }} inlineCollapsed={collapsed} />
    </div>
  );
}
