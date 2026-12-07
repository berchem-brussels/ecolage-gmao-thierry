/**
 * Bouton « Bon de travail (PDF) » (version 0.25.0, étape 21 A, point 1 ; cahier des charges PLA-07). Le PDF est produit
 * par le serveur (services/bon-travail.js : droits, cloison, langue de l'ouvrier ou du prestataire) et téléchargé sous le
 * nom qu'il donne ; une erreur (droits, réseau) s'affiche en message. Sur téléphone, le fichier s'ouvre ou s'enregistre
 * selon le navigateur.
 */
import { useState } from 'react';
import { Button, message } from 'antd';
import { FilePdfOutlined } from '@ant-design/icons';
import api, { ApiError } from '../api';
import { useI18n } from '../contexts/I18nContext';
import { remettre } from './BoutonExport';

export default function BoutonBon({ chemin, libelle, size, className }: { chemin: string; libelle: string; size?: 'small' | 'middle' | 'large'; className?: string }) {
  const { t } = useI18n();
  const [enCours, setEnCours] = useState(false);
  const telecharger = async () => {
    setEnCours(true);
    try {
      const { blob, fichier } = await api.telecharger(chemin);
      remettre(blob, fichier);
      message.success(t('bon.telecharge'));
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : t('common.error'));
    } finally {
      setEnCours(false);
    }
  };
  return (
    <Button size={size} icon={<FilePdfOutlined aria-hidden />} loading={enCours} onClick={telecharger} className={className || 'bouton-bon'}
      style={{ whiteSpace: 'normal', height: 'auto', minHeight: size === 'small' ? 28 : undefined }}>{libelle}</Button>
  );
}
