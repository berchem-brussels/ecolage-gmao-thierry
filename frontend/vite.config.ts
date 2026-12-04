import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'url';
import path from 'path';
import { serviceWorker } from './service-worker/construire';

// 0.24.0 (étape 20, ERG-10) : le service worker écrit à la main reçoit à la construction la liste des fichiers à garder.
const ICI = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), serviceWorker(ICI)],
  server: { proxy: { '/api': 'http://localhost:3001' } },
});
