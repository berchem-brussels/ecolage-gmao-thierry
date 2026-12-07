/**
 * Grand champ de texte avec l'indication de dictée (0.25.0, étape 21 A, point 0 ; DV-219).
 *
 * La recette de la 0.24.0 a montré que les ouvriers et les demandeurs ignorent que le clavier du téléphone sait dicter
 * (Android : clavier Google ; iPhone : micro du clavier). Sous un écran tactile (`pointer: coarse`), chaque grand champ
 * du traitement des demandes porte la phrase « Vous pouvez dicter : touchez le micro du clavier. », au-dessus du champ
 * (dessous, le compteur de caractères la recouvrirait) et reliée au champ par `aria-describedby`. Sur un ordinateur,
 * rien ne s'affiche. L'application n'enregistre aucun son : la dictée est celle du clavier du téléphone (RGPD by design,
 * aucune brique ajoutée).
 *
 * Les champs concernés sont inventoriés par le test dictee.test.tsx : un nouveau grand champ du traitement des demandes
 * passe par ce composant, pas par `Input.TextArea`.
 */
import { forwardRef, useEffect, useId, useState } from 'react';
import { Input, Typography } from 'antd';
import { AudioOutlined } from '@ant-design/icons';
import type { TextAreaProps } from 'antd/es/input';
import type { TextAreaRef } from 'antd/es/input/TextArea';
import { useI18n } from '../contexts/I18nContext';
import { ecranTactile } from '../saisieDate';

/** Écran tactile, suivi s'il change (tablette avec clavier détaché, outils de développement). */
export function useEcranTactile(): boolean {
  const [tactile, setTactile] = useState(ecranTactile);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(pointer: coarse)');
    if (!mq || typeof mq.addEventListener !== 'function') return undefined;
    const h = () => setTactile(ecranTactile());
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);
  return tactile;
}

/** La phrase seule, pour un champ qui n'est pas un `TextArea` d'Ant Design. */
export function AideDictee({ id }: { id: string }) {
  const { t } = useI18n();
  return (
    <Typography.Text id={id} type="secondary" className="aide-dictee" data-aide-dictee=""
      style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, marginBottom: 4 }}>
      <AudioOutlined aria-hidden />{t('dictee.aide')}
    </Typography.Text>
  );
}

const ZoneTexte = forwardRef<TextAreaRef, TextAreaProps>(function ZoneTexte(props, ref) {
  const tactile = useEcranTactile();
  const auto = useId();
  const idAide = `${props.id || `zone${auto.replace(/:/g, '')}`}-dictee`;
  const decrit = tactile ? [props['aria-describedby'], idAide].filter(Boolean).join(' ') : props['aria-describedby'];
  return (
    <>
      {tactile && <AideDictee id={idAide} />}
      <Input.TextArea {...props} ref={ref} aria-describedby={decrit || undefined} />
    </>
  );
});

export default ZoneTexte;
