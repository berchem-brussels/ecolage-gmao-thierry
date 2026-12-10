/** Chargement des paramètres publics de l'instance et pose des couleurs en variables CSS. */
import { FALLBACK_SETTINGS, type InstanceSettings } from './contexts/SettingsContext';
import { poserCouleurTheme } from './installation';
import { garderParametres, parametresGardes } from './horsLigne';
import { teintes } from './couleurs';

/**
 * 0.24.0 (étape 20, point 1) : les paramètres publics reçus sont gardés sur l'appareil (nom, couleurs ; aucune donnée
 * personnelle) ; sans réseau, l'écran reprend ceux-là plutôt que les valeurs neutres.
 */
export async function loadSettings(): Promise<InstanceSettings> {
  try {
    const res = await fetch('/api/settings/public', { headers: { Accept: 'application/json' } });
    const json = await res.json();
    void garderParametres(json.data as InstanceSettings);
    return json.data as InstanceSettings;
  } catch {
    return (await parametresGardes()) || FALLBACK_SETTINGS;
  }
}

export function applyThemeVariables(s: InstanceSettings) {
  const r = document.documentElement.style;
  r.setProperty('--app-primary', s.theme.primary);
  r.setProperty('--app-primary-text', s.theme.primary);
  r.setProperty('--app-primary-text-dark', s.theme.primary_text_dark);
  r.setProperty('--app-menu-bg', s.theme.menu_bg);
  r.setProperty('--app-selection', s.theme.selection);
  r.setProperty('--app-selection-dark', s.theme.selection_dark);
  // 0.28.0 (E-62) : teinte de l'élément choisi du menu, tirée de la couleur de l'institution (kit, --app-tint-primary).
  const tt = teintes(s.theme.primary);
  r.setProperty('--app-tint-primary', tt.clair);
  r.setProperty('--app-tint-primary-dark', tt.sombre);
  // 0.24.0 (ERG-10) : couleur de la barre d'état et de la fenêtre de l'application installée.
  poserCouleurTheme(s.theme.primary);
}
