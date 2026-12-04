/**
 * Bandeau « Pas de réseau » (0.24.0, étape 20, point 0 ; OUV-07, ERG-09) : posé en bas de chaque écran, page de
 * connexion comprise, tant que l'appareil n'a pas de réseau ; il disparaît au retour du réseau. Une zone vide de même
 * hauteur est réservée en bas de la page (classe `app-hors-ligne` du corps) pour que rien ne passe dessous.
 * Couleurs du thème (theme.useToken), claires et sombres. Le message dit quoi faire (ERG-09).
 */
import { useEffect, useState } from 'react';
import { theme } from 'antd';
import { DisconnectOutlined } from '@ant-design/icons';
import { useI18n } from '../contexts/I18nContext';

/** Vrai tant que le navigateur dit avoir du réseau ; suit les événements online et offline. */
export function useEnLigne(): boolean {
  const [enLigne, setEnLigne] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  useEffect(() => {
    const on = () => setEnLigne(true);
    const off = () => setEnLigne(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return enLigne;
}

export default function BandeauConnexion() {
  const enLigne = useEnLigne();
  const { t } = useI18n();
  const { token } = theme.useToken();
  useEffect(() => {
    document.body.classList.toggle('app-hors-ligne', !enLigne);
    return () => document.body.classList.remove('app-hors-ligne');
  }, [enLigne]);
  return (
    <div role="status" aria-live="polite" data-testid="bandeau-connexion">
      {!enLigne && (
        <div className="bandeau-hors-ligne" style={{ background: token.colorWarningBg, borderTop: `1px solid ${token.colorWarningBorder}`, color: token.colorText }}>
          <DisconnectOutlined aria-hidden style={{ marginRight: 8 }} />
          {t('reseau.hors_ligne')}
        </div>
      )}
    </div>
  );
}
