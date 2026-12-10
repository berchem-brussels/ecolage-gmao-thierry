/**
 * Kit de Renaud (SAGA 0.172.0, Stega 7.2.57), 0.28.0 (E-62) : écrans visibles, vue « Par thèmes » et « Par parcours »,
 * recherche d'un écran, groupe de l'écran affiché. Repris du kit ; adapté à la GMAO sur trois points :
 *   - les groupes se construisent depuis le catalogue (kit-config.tsx) et les conditions d'accès de la personne ;
 *   - « Mon espace » (l'Accueil seul) s'affiche sans titre de groupe, en tête des deux vues ;
 *   - le groupe « Aide » garde ses trois écrans (mode d'emploi, tickets, accessibilité).
 */
import React from 'react';
import type { Acces } from '../help/types';
import { ECRANS, HELP_GROUP_KEY, JOURNEY, MINE_GROUP_KEY, SCREEN_WORDS, THEMES, type Ecran } from './kit-config';

export type MenuView = 'themes' | 'journey';
export type NavItem = { key: string; icon?: React.ReactNode; label: React.ReactNode };
export type NavGroup = { key: string; icon?: React.ReactNode; label: string; children: NavItem[] };
type T = (k: string) => string;

/** Écrans que la personne voit (même règle que le mode d'emploi, help/index.ts : useHelpAccess). */
export const ecransVisibles = (voit: (a?: Acces) => boolean): Ecran[] => ECRANS.filter((e) => voit(e.acces));

/** Vue « Par thèmes » : groupes du catalogue, vides retirés. */
export function themeGroups(ecrans: Ecran[], t: T): NavGroup[] {
  return THEMES.map((g) => ({
    key: g.key, icon: g.icon, label: t(g.labelKey),
    children: ecrans.filter((e) => e.theme === g.key).map((e) => ({ key: e.key, icon: e.icon, label: t(e.labelKey) })),
  })).filter((g) => g.children.length);
}

/** Vue « Par parcours » tirée de la vue par thèmes : « Mon espace » en tête, étapes du parcours, Aide en bas ; aucun écran perdu. */
export function journeyGroups(themes: NavGroup[], t: T): NavGroup[] {
  const mine = themes.find((g) => g.key === MINE_GROUP_KEY);
  const help = themes.find((g) => g.key === HELP_GROUP_KEY);
  const used = new Set((mine?.children || []).map((i) => i.key));
  const pool = new Map<string, NavItem>();
  for (const g of themes) if (g !== mine && g !== help) for (const i of g.children) if (!used.has(i.key) && !pool.has(i.key)) pool.set(i.key, i);
  const out: NavGroup[] = mine ? [mine] : [];
  JOURNEY.forEach((j, n) => {
    const children = j.paths.map((p) => pool.get(p)).filter(Boolean) as NavItem[];
    children.forEach((c) => pool.delete(c.key));
    if (n === JOURNEY.length - 1) children.push(...pool.values());
    if (children.length) out.push({ key: j.key, icon: j.icon, label: t(j.labelKey), children });
  });
  if (help) out.push(help);
  return out;
}

export const groupesDeLaVue = (vue: MenuView, ecrans: Ecran[], t: T): NavGroup[] => {
  const themes = themeGroups(ecrans, t);
  return vue === 'journey' ? journeyGroups(themes, t) : themes;
};

const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const text = (n: React.ReactNode): string => (typeof n === 'string' ? n
  : Array.isArray(n) ? n.map(text).join(' ')
    : n && typeof n === 'object' && 'props' in n ? text((n as { props: { children?: React.ReactNode } }).props.children) : '');

/** Tous les mots doivent figurer dans le nom, le groupe ou les mots voisins ; un nom qui commence par le premier mot passe devant. */
export function findScreens(groups: NavGroup[], q: string): { key: string; label: string; group: string }[] {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const seen = new Set<string>();
  const all: { key: string; label: string; group: string; score: number }[] = [];
  for (const g of groups) for (const i of g.children) {
    if (seen.has(i.key)) continue; seen.add(i.key);
    const label = text(i.label); const nl = norm(label);
    const hay = `${nl} ${norm(g.label)} ${SCREEN_WORDS[i.key] || ''}`;
    if (!words.every((w) => hay.includes(w))) continue;
    all.push({ key: i.key, label, group: g.label, score: nl.startsWith(words[0]) ? 0 : words.every((w) => nl.includes(w)) ? 1 : 2 });
  }
  return all.sort((a, b) => a.score - b.score || a.label.localeCompare(b.label)).map(({ key, label, group }) => ({ key, label, group }));
}

export const groupOf = (groups: NavGroup[], key: string) => groups.find((g) => g.children.some((i) => i.key === key))?.key;

/** Entrée du menu de l'écran affiché : la clé la plus longue qui préfixe l'adresse (« /demandes/encoder » → « /demandes »). */
export function selectedKeyFor(pathname: string, keys: string[]): string {
  return keys.filter((k) => k === pathname || (k !== '/' && pathname.startsWith(`${k}/`))).sort((a, b) => b.length - a.length)[0] || pathname;
}
