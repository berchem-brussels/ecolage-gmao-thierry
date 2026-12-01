/**
 * « Mon téléphone » (version 0.22.0, étape 18, point 6 ; DV-210, OUV-02) : numéro professionnel facultatif, saisi une
 * fois par l'agent. L'ouvrier qui vient pour une de ses demandes l'appelle en un appui depuis sa fiche d'intervention ;
 * le service technique le lit sur la demande. Jamais demandé dans le formulaire de demande (R2). Le serveur contrôle le
 * format (chiffres, espaces, + . / ( ) -, 30 caractères) ; le journal note seulement qu'un numéro est donné ou retiré.
 */
import { useEffect, useState } from 'react';
import { Button, Form, Input, Modal, Typography, message } from 'antd';
import api, { ApiError } from '../api';
import { type User, useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';

export const FORMAT_TELEPHONE = /^[0-9+ ./()-]*$/;

export default function TelephoneModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, hint } = useI18n();
  const { user, refresh } = useAuth();
  const [form] = Form.useForm<{ telephone: string }>();
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) form.setFieldsValue({ telephone: user?.telephone || '' }); }, [open]);

  const enregistrer = async (valeur: string | null) => {
    setBusy(true);
    try {
      await api.put<User>('/auth/telephone', { telephone: valeur && valeur.trim() ? valeur.trim() : null });
      message.success(t('common.saved'));
      await refresh();
      onClose();
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setBusy(false); }
  };

  return (
    <Modal open={open} title={t('profil.telephone.title')} onCancel={onClose} destroyOnClose
      footer={[
        ...(user?.telephone ? [<Button key="effacer" onClick={() => enregistrer(null)} disabled={busy}>{t('profil.telephone.effacer')}</Button>] : []),
        <Button key="annuler" onClick={onClose}>{t('common.cancel')}</Button>,
        <Button key="ok" type="primary" loading={busy} htmlType="submit" form="profil-telephone">{t('common.save')}</Button>,
      ]}>
      <Typography.Paragraph type="secondary">{t('profil.telephone.aide')}</Typography.Paragraph>
      <Form id="profil-telephone" form={form} layout="vertical" onFinish={(v) => enregistrer(v.telephone)}>
        <Form.Item name="telephone" label={t('profil.telephone.champ')} tooltip={hint('profil.telephone')}
          rules={[{ max: 30, message: t('profil.telephone.format') }, { pattern: FORMAT_TELEPHONE, message: t('profil.telephone.format') }]}>
          <Input type="tel" inputMode="tel" autoComplete="tel" maxLength={30} size="large" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
