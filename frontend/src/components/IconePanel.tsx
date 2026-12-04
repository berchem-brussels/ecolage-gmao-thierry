/**
 * Icône de l'application installable (0.24.0, étape 20, point 0 ; ERG-10 ; standard v3.3, section 12.7), dans
 * Paramètres, onglet Général (administrateur). L'image choisie est recadrée au centre, réduite en 180, 192 et 512 pixels
 * et réencodée en PNG dans le navigateur (photo.ts), puis chaque taille est déposée ; le serveur la contrôle à nouveau.
 * « Revenir à l'icône livrée » efface les fichiers déposés, après confirmation. L'aperçu porte la version de l'icône dans
 * son adresse pour montrer l'image nouvelle sans attendre.
 */
import { useRef, useState } from 'react';
import { Button, Card, Popconfirm, Space, Tag, Typography, message } from 'antd';
import { PictureOutlined, UndoOutlined } from '@ant-design/icons';
import api, { ApiError } from '../api';
import { iconePng } from '../photo';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';

export const TAILLES_ICONE = [180, 192, 512] as const;

export default function IconePanel() {
  const { t } = useI18n();
  const { settings, reload } = useSettings();
  const etat = settings.icone;
  const [busy, setBusy] = useState<'depot' | 'retrait' | null>(null);
  const entree = useRef<HTMLInputElement>(null);

  const deposer = async (fichier: File) => {
    setBusy('depot');
    try {
      let images: Blob[];
      try {
        images = await Promise.all(TAILLES_ICONE.map((n) => iconePng(fichier, n)));
      } catch {
        message.error(t('parametres.icone.illisible'));
        return;
      }
      for (const [i, n] of TAILLES_ICONE.entries()) await api.upload(`/parametres/icone/${n}`, images[i], `icone-${n}.png`);
      await reload();
      message.success(t('parametres.icone.fait'));
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : t('common.error'));
    } finally {
      setBusy(null);
      if (entree.current) entree.current.value = '';
    }
  };

  const retirer = async () => {
    setBusy('retrait');
    try {
      await api.del('/parametres/icone');
      await reload();
      message.success(t('parametres.icone.retiree'));
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setBusy(null); }
  };

  return (
    <Card title={<h2 style={{ fontSize: 16, margin: 0 }}>{t('parametres.icone.titre')}</h2>} style={{ marginTop: 16 }} data-testid="icone-panel">
      <Typography.Paragraph type="secondary">{t('parametres.icone.intro')}</Typography.Paragraph>
      <Space size={16} wrap align="center">
        <img src={`/api/icone/192?v=${etat?.version ?? 'livree'}`} alt={t('parametres.icone.apercu')} width={72} height={72}
          style={{ borderRadius: 16, border: '1px solid var(--app-border)' }} />
        <Tag>{etat?.personnalisee ? t('parametres.icone.personnalisee') : t('parametres.icone.livree')}</Tag>
      </Space>
      <Space size={8} wrap style={{ display: 'flex', marginTop: 16 }}>
        <input ref={entree} type="file" accept="image/png,image/jpeg" hidden aria-hidden="true" tabIndex={-1} data-testid="icone-fichier"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void deposer(f); }} />
        <Button type="primary" icon={<PictureOutlined />} loading={busy === 'depot'} disabled={busy !== null}
          onClick={() => entree.current?.click()} style={{ whiteSpace: 'normal', height: 'auto', minHeight: 40 }}>
          {t('parametres.icone.choisir')}
        </Button>
        {etat?.personnalisee && (
          <Popconfirm title={t('parametres.icone.retirer.confirm')} okText={t('parametres.icone.retirer')} cancelText={t('common.cancel')} onConfirm={retirer}>
            <Button icon={<UndoOutlined />} loading={busy === 'retrait'} disabled={busy !== null} style={{ whiteSpace: 'normal', height: 'auto', minHeight: 40 }}>
              {t('parametres.icone.retirer')}
            </Button>
          </Popconfirm>
        )}
      </Space>
    </Card>
  );
}
