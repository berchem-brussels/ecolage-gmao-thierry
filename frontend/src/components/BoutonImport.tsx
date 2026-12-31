/** Bouton « Importer » d'une liste (0.38.0, étape 32 ; IMP-01) : ouvre l'écran d'import sur cette liste, pour qui peut importer. */
import { Button } from 'antd';
import { ImportOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';

/** `admin` : liste de l'administrateur (services, agents) ; les autres demandent un rôle dans l'entité active. */
export default function BoutonImport({ liste, admin = false }: { liste: string; admin?: boolean }) {
  const { t } = useI18n();
  const { roles, isAdmin } = useAuth();
  const catalogue = useRoles();
  const navigate = useNavigate();
  if (!(admin ? isAdmin : hasPermission(catalogue, roles, 'imports:utiliser'))) return null;
  return <Button icon={<ImportOutlined aria-hidden />} className="bouton-import" onClick={() => navigate(`/imports?liste=${liste}`)}>{t('imp.vers')}</Button>;
}
