/**
 * Étiquette d'un lieu ou d'un équipement (0.38.0, étape 32, point 3 ; D-03) : code QR dessiné dans le navigateur par Ant Design
 * (déjà dans le stack, aucun service extérieur), code, noms dans les deux langues, invitation à scanner. Toujours noir sur blanc,
 * même en thème sombre, avec la marge blanche que les lecteurs demandent.
 */
import { QRCode } from 'antd';
import { useI18n } from '../contexts/I18nContext';
import { translations } from '../i18n';
import { adresseQr, COTE, type Format, type QuoiQr } from '../qr';

export interface AEtiqueter { id: number; code: string; nom_fr: string; nom_nl: string }

export default function EtiquetteQr({ quoi, element, format }: { quoi: QuoiQr; element: AEtiqueter; format: Format }) {
  const { t } = useI18n();
  const deux = element.nom_fr !== element.nom_nl;
  return (
    <div className={`etiquette-qr etiquette-${format}`}>
      <div className="etiquette-code">
        <QRCode type="svg" aria-label={`${t('qr.image')} ${element.code}`} value={adresseQr(quoi, element.id)} size={COTE[format]} errorLevel="M" color="#000000" bgColor="#ffffff" bordered={false} style={{ padding: 0, borderRadius: 0 }} />
      </div>
      <div className="etiquette-texte">
        <strong>{element.code}</strong>
        <span lang="fr">{element.nom_fr}</span>
        {deux && <span lang="nl">{element.nom_nl}</span>}
        {/* L'étiquette est bilingue, quelle que soit la langue de la personne qui l'imprime. */}
        <small><span lang="fr">{translations['qr.invitation'].fr}</span> <span lang="nl">{translations['qr.invitation'].nl}</span></small>
      </div>
    </div>
  );
}
