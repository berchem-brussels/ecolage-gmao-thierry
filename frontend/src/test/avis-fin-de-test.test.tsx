/**
 * 0.35.0 (reprise après le point 6) : un message ou une notification antd se ferme sur une minuterie (3 s par défaut,
 * 8 s pour les conflits de planning). Ouvert à la fin d'un fichier de test, il se fermait après le démontage de jsdom :
 * « window is not defined » (prestation.test.tsx au point 5, equipements.test.tsx à la reprise), suite en code 1 alors
 * que tous les tests passent. rc-notification n'annule cette minuterie au démontage que si pauseOnHover est posé :
 * fermer les messages après chaque test ne suffit pas. Règle (setup.ts) : en test, aucun message ni notification
 * ne lance de minuterie de fermeture (durée 0), même avec une durée explicite.
 */
import { message, notification } from 'antd';
import { act } from '@testing-library/react';

const ouverts = () => document.querySelectorAll(
  '.ant-message-notice-wrapper:not([class*="-leave"]), .ant-notification-notice-wrapper:not([class*="-leave"])',
).length;

describe('messages antd sans minuterie de fermeture en test', () => {
  it('message, message à durée explicite et notification restent ouverts après 10 s', async () => {
    vi.useFakeTimers();
    try {
      await act(async () => {
        message.success('Enregistré.');
        message.warning({ content: 'Conflit de planning', duration: 8 });
        message.info('Information', 2, () => {});
        notification.info({ message: 'Avis' });
        await vi.advanceTimersByTimeAsync(100);
      });
      expect(ouverts()).toBe(4);
      await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
      expect(ouverts()).toBe(4);
    } finally {
      vi.useRealTimers();
    }
  });
});
