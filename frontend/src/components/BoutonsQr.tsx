/** Fiche d'un lieu ou d'un équipement (0.38.0, étape 32, point 3) : signaler un problème ici, imprimer son étiquette QR. */
import { Button, Space } from 'antd';
import { QrcodeOutlined, SendOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import { moduleActif, useModules } from '../moduleMap';
import { versDemande, type QuoiQr } from '../qr';

export default function BoutonsQr({ quoi, id }: { quoi: QuoiQr; id: number }) {
  const { t } = useI18n();
  const { roles, enVue } = useAuth();
  const catalogue = useRoles();
  const { modules } = useModules();
  const navigate = useNavigate();
  return (
    <Space wrap className="no-print boutons-qr">
      {!enVue && moduleActif(modules, 'demandes') && hasPermission(catalogue, roles, 'demandes:creer')
        && <Button icon={<SendOutlined aria-hidden />} onClick={() => navigate(versDemande(quoi, id))}>{t('qr.signaler')}</Button>}
      {hasPermission(catalogue, roles, 'lieux:gerer')
        && <Button icon={<QrcodeOutlined aria-hidden />} onClick={() => navigate(`/etiquettes?${quoi}=${id}`)}>{t('qr.etiquette')}</Button>}
    </Space>
  );
}
