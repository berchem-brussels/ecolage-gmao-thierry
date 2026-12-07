/**
 * Outils d'une liste (0.26.0, étape 21 B, point 2 ; cahier des charges IMP-03, M-16) : « Exporter » (Excel ou CSV, par le
 * serveur, BoutonExport.tsx) et « Imprimer » (version imprimable du tableau affiché, par le navigateur, sans route).
 *   - useImpression : passe l'écran en mode impression (la page retire sa pagination locale pour imprimer toutes les
 *     lignes filtrées), ouvre la boîte d'impression du navigateur, puis revient à l'écran normal ;
 *   - EnteteImpression : titre, date et heure d'impression, et, pour une liste paginée par le serveur, le nombre de lignes
 *     imprimées sur le total (la liste complète s'obtient par l'export) ; invisible à l'écran ;
 *   - la feuille de style d'impression (index.css) retire le menu, les boutons, la pagination et les cases à cocher.
 */
import { useEffect, useState } from 'react';
import { Button, Space } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import BoutonExport, { type Filtres } from './BoutonExport';
import { useI18n } from '../contexts/I18nContext';

export function useImpression() {
  const [enImpression, setEnImpression] = useState(false);
  useEffect(() => {
    if (!enImpression) return undefined;
    const fin = () => setEnImpression(false);
    window.addEventListener('afterprint', fin);
    // Laisse le tableau se redessiner sans pagination avant d'ouvrir la boîte d'impression.
    const id = window.setTimeout(() => {
      try { window.print(); } finally { window.setTimeout(fin, 0); }
    }, 50);
    return () => { window.clearTimeout(id); window.removeEventListener('afterprint', fin); };
  }, [enImpression]);
  return { enImpression, imprimer: () => setEnImpression(true) };
}

export function BoutonImprimer({ onImprimer, size }: { onImprimer: () => void; size?: 'small' | 'middle' }) {
  const { t } = useI18n();
  return <Button icon={<PrinterOutlined aria-hidden />} size={size} className="bouton-imprimer" onClick={onImprimer}>{t('impression.bouton')}</Button>;
}

export function EnteteImpression({ titre, affichees, total }: { titre: string; affichees?: number; total?: number }) {
  const { t } = useI18n();
  const partiel = affichees !== undefined && total !== undefined && total > affichees;
  return (
    <div className="impression-entete">
      <div className="impression-titre">{titre}</div>
      <div>{t('impression.le').replace('{date}', dayjs().format('DD/MM/YYYY HH:mm'))}</div>
      {partiel && <div>{t('impression.partiel').replace('{n}', String(affichees)).replace('{total}', String(total))}</div>}
    </div>
  );
}

export default function OutilsListe({ chemin, filtres, onImprimer, size }: { chemin?: string; filtres?: Filtres; onImprimer: () => void; size?: 'small' | 'middle' }) {
  return (
    <Space wrap className="outils-liste">
      {chemin && <BoutonExport chemin={chemin} filtres={filtres} size={size} />}
      <BoutonImprimer onImprimer={onImprimer} size={size} />
    </Space>
  );
}
