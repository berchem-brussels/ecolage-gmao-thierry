/**
 * 0.28.0 (kit de Renaud, E-62) : « Où le trouver » d'une fiche, tiré du catalogue des écrans du menu (kit/kit-config.tsx)
 * pour les deux vues, « Par thèmes » et « Par parcours » ; jamais écrit à la main, il suit tout changement du menu.
 * Une fiche sans entrée du menu (encodage, connexion) porte son propre texte (where) ; l'Accueil est en tête des deux vues.
 * Groupe d'une fiche dans le centre d'aide : celui de son écran dans la vue « Par thèmes » (aide pour les autres).
 */
import { ECRANS, HELP_GROUP_KEY, JOURNEY, MINE_GROUP_KEY, THEMES } from '../kit/kit-config';
import type { HelpTopic } from './types';

type T = (k: string) => string;

export const ecranDeFiche = (topic: HelpTopic) => ECRANS.find((e) => e.key === topic.path);

/** Groupe de la vue « Par thèmes » qui range la fiche. */
export function groupeDeFiche(topic: HelpTopic): string {
  const e = ecranDeFiche(topic);
  if (e) return e.theme;
  // Fiche sans entrée du menu : le groupe de l'écran d'où on l'ouvre (encodage : depuis « Demandes de l'entité »).
  if (topic.path.startsWith('/demandes')) return 'g-demandes';
  return HELP_GROUP_KEY;
}

/** Texte « Où le trouver », dans la langue de t ; null si la fiche n'a ni entrée du menu ni texte propre. */
export function ouTrouver(topic: HelpTopic, t: T, lang: 'fr' | 'nl'): string | null {
  if (topic.where) return topic.where[lang];
  const e = ecranDeFiche(topic);
  if (!e) return null;
  if (e.theme === MINE_GROUP_KEY) return t('help.ou.tete');
  const theme = THEMES.find((g) => g.key === e.theme);
  const parcours = e.theme === HELP_GROUP_KEY ? theme : JOURNEY.find((j) => j.paths.includes(e.key));
  const nom = t(e.labelKey);
  return t('help.ou.vues')
    .replace('{themes}', `${t(theme!.labelKey)} › ${nom}`)
    .replace('{parcours}', `${t((parcours || JOURNEY[JOURNEY.length - 1]).labelKey)} › ${nom}`);
}
