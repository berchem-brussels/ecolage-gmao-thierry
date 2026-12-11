/**
 * Agenda et affichage d'une salle (0.29.0, étape 24, point 2 ; SAL-08, SAL-10, SEC-04), dans la fiche d'une salle, pour
 * qui gère les salles : adresses secrètes (jetons) d'abonnement d'agenda et d'écran devant la salle. Une adresse
 * nouvelle se montre une seule fois, à copier ; la liste n'en garde que les 4 premiers caractères ; « Révoquer » la
 * coupe tout de suite, après confirmation.
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Input, List, Modal, Space, Tag, Typography, message } from 'antd';
import { CopyOutlined } from '@ant-design/icons';
import api, { ApiError } from '../../api';
import { useI18n } from '../../contexts/I18nContext';

interface Jeton { id: number; salle_id: number; type: 'flux' | 'ecran'; debut: string; created_at: string; dernier_usage_le: string | null; revoque_le: string | null; actif: number;
  jeton?: string; adresse?: string }

const jour = (s?: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');

export default function JetonsSalle({ salleId, active }: { salleId: number; active: boolean }) {
  const { t, hint } = useI18n();
  const [rows, setRows] = useState<Jeton[]>([]);
  const [nouveau, setNouveau] = useState<Jeton | null>(null);
  const [revoquer, setRevoquer] = useState<Jeton | null>(null);
  const fail = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));

  const charger = useCallback(async () => {
    try { const r = await api.get<Jeton[]>(`/salles/${salleId}/jetons`); setRows(Array.isArray(r) ? r : []); } catch (e) { fail(e); }
  }, [salleId]);
  useEffect(() => { charger(); }, [charger]);

  const creer = async (type: 'flux' | 'ecran') => {
    try { setNouveau(await api.post<Jeton>(`/salles/${salleId}/jetons`, { type })); charger(); } catch (e) { fail(e); }
  };
  const confirmerRevocation = async () => {
    if (!revoquer) return;
    try { await api.del<Jeton>(`/salles/jetons/${revoquer.id}`); setRevoquer(null); charger(); } catch (e) { fail(e); }
  };
  const complete = (j: Jeton) => `${window.location.origin}${j.adresse}`;
  const copier = async (texte: string) => {
    try { await navigator.clipboard.writeText(texte); message.success(t('salles.jeton.copie')); } catch { /* la personne copie elle-même */ }
  };

  return (
    <section className="salle-jetons" aria-label={t('salles.jetons')}>
      <Typography.Title level={2} style={{ fontSize: 16 }}>{t('salles.jetons')}</Typography.Title>
      <Typography.Paragraph type="secondary" style={{ fontSize: 13 }}>{t('salles.jetons.intro')}</Typography.Paragraph>
      {active && (
        <Space wrap style={{ marginBottom: 8 }}>
          <Button onClick={() => creer('flux')} className="jeton-flux">{t('salles.jeton.creer.flux')}</Button>
          <Button onClick={() => creer('ecran')} className="jeton-ecran">{t('salles.jeton.creer.ecran')}</Button>
        </Space>
      )}
      <List size="small" dataSource={rows} locale={{ emptyText: t('salles.jeton.aucun') }}
        renderItem={(j) => (
          <List.Item key={j.id} actions={j.actif ? [<Button key="r" size="small" danger onClick={() => setRevoquer(j)}>{t('salles.jeton.revoquer')}</Button>] : []}>
            <span style={{ whiteSpace: 'normal' }}>
              <Tag>{t(`salles.jeton.${j.type}`)}</Tag>
              {t('salles.jeton.ligne').replace('{debut}', j.debut).replace('{cree}', jour(j.created_at))
                .replace('{usage}', j.dernier_usage_le ? t('salles.jeton.usage').replace('{date}', jour(j.dernier_usage_le)) : '')}
              {!j.actif && <Tag style={{ marginInlineStart: 6 }}>{t('salles.jeton.revoque')}</Tag>}
            </span>
          </List.Item>
        )} />

      <Modal open={!!nouveau} title={nouveau ? t(`salles.jeton.${nouveau.type}`) : ''} onCancel={() => setNouveau(null)} footer={<Button type="primary" onClick={() => setNouveau(null)}>{t('common.close')}</Button>}>
        {nouveau && (
          <>
            <Alert type="warning" showIcon style={{ marginBottom: 12 }} message={t('salles.jeton.cree')} />
            <Space.Compact style={{ width: '100%' }}>
              <Input readOnly value={complete(nouveau)} aria-label={t(`salles.jeton.${nouveau.type}`)} className="jeton-adresse" onFocus={(e) => e.target.select()} />
              <Button icon={<CopyOutlined aria-hidden />} onClick={() => copier(complete(nouveau))}>{t('salles.jeton.copier')}</Button>
            </Space.Compact>
            <Typography.Paragraph type="secondary" style={{ marginTop: 8, fontSize: 13 }}>{hint('salle.jeton')}</Typography.Paragraph>
          </>
        )}
      </Modal>

      <Modal open={!!revoquer} title={t('salles.jeton.revoquer')} onCancel={() => setRevoquer(null)} okText={t('salles.jeton.revoquer')} okButtonProps={{ danger: true }} onOk={confirmerRevocation}>
        <Typography.Paragraph>{t('salles.jeton.revoquer.confirmer')}</Typography.Paragraph>
      </Modal>
    </section>
  );
}
