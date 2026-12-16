/**
 * Envoi des actions faites sans réseau (0.24.0, étape 20, point 2 ; OUV-07), sans rien afficher d'autre qu'un message
 * quand des actions sont parties ou ont été refusées. Tourne quand une personne est connectée au serveur (pas une session
 * rouverte depuis l'appareil : le jeton anti-CSRF vient du serveur) et qu'il y a du réseau : au démarrage, au retour du
 * réseau, au retour sur l'application, et toutes les 30 secondes tant qu'il reste une action.
 */
import { useEffect } from 'react';
import { message } from 'antd';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { actions, envoyerFile } from '../fileEnvoi';

export default function SynchroFile() {
  const { user, horsLigne, enVue } = useAuth();
  const { t } = useI18n();
  const id = user?.id;
  useEffect(() => {
    // 0.34.0 : pendant une vue, aucune action gardée sur l'appareil ne part (elle serait refusée, au nom d'une autre personne).
    if (!id || horsLigne || enVue) return undefined;
    let vivant = true;
    const envoyer = async () => {
      if (navigator.onLine === false || document.visibilityState === 'hidden') return;
      if (!(await actions(id)).length) return;
      const r = await envoyerFile(id);
      if (!vivant) return;
      if (r.envoyees) message.success(t('envoi.envoyees').replace('{n}', String(r.envoyees)));
      if (r.refusees) message.error(t('envoi.refusees').replace('{n}', String(r.refusees)));
    };
    void envoyer();
    const h = () => { void envoyer(); };
    window.addEventListener('online', h);
    document.addEventListener('visibilitychange', h);
    const minuteur = window.setInterval(h, 30000);
    return () => { vivant = false; window.removeEventListener('online', h); document.removeEventListener('visibilitychange', h); window.clearInterval(minuteur); };
  }, [id, horsLigne, enVue, t]);
  return null;
}
