/**
 * Démarrage : police Inter embarquée (patron STEGA), paramètres publics de l'instance chargés avant le rendu,
 * couleurs de l'institution posées en variables CSS (standard v3.2, section 12).
 * 0.21.1 : règle des champs de date et d'heure posée pour toute l'application (installerSaisieDate).
 * 0.24.0 (ERG-10) : service worker enregistré dans la version construite (installation.ts).
 */
import '@fontsource/inter/300.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './index.css';
// 0.28.0 (E-62) : kit « menu, style et mode d'emploi » de Renaud, après la feuille de la GMAO.
import './styles/kit.css';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { loadSettings, applyThemeVariables } from './settings';
import { installerSaisieDate } from './saisieDate';
import { enregistrerServiceWorker } from './installation';

// 0.21.1 (DV-173) : un champ de date ou d'heure retient le texte tapé avant tout clic ou envoi (saisieDate.ts).
installerSaisieDate();
// 0.24.0 (étape 20, ERG-10) : l'application se garde sur l'appareil pour s'ouvrir sans réseau.
enregistrerServiceWorker();

(async () => {
  const settings = await loadSettings();
  applyThemeVariables(settings);
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App initialSettings={settings} />
    </React.StrictMode>,
  );
})();
