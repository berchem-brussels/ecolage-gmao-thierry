/**
 * « Voir comme… » (0.34.0, point 2 ; DV-236) : un rôle voit l'écran d'une personne du rôle juste en dessous, en lecture
 * seule (Responsable → Gestionnaire technique → Chef d'équipe → Ouvrier ; le chef, un ouvrier de ses équipes).
 *   - VoirCommeModal : choix de la personne, depuis le menu du compte ; la liste vient du serveur, qui seul décide.
 *   - BandeauVue : sous l'en-tête de chaque écran pendant la vue, « Vous voyez l'écran de … — Revenir ».
 * Pendant la vue, le serveur refuse toute écriture (403 VUE_LECTURE_SEULE) ; l'en-tête cache ce qui écrirait (nouvelle
 * demande, signalement, notifications, réglages du compte), la visite guidée et les nouveautés.
 */
import { useEffect, useState } from 'react';
import { Alert, Button, Form, Modal, Select, Typography, message } from 'antd';
import { EyeOutlined, RollbackOutlined } from '@ant-design/icons';
import api, { ApiError } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';

export interface PersonneVue { user_id: number; prenom: string; nom: string; role: string; label_fr: string; label_nl: string }

export const cleOption = (p: Pick<PersonneVue, 'user_id' | 'role'>) => `${p.user_id}:${p.role}`;

export function VoirCommeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, hint, tField } = useI18n();
  const { voirComme } = useAuth();
  const [personnes, setPersonnes] = useState<PersonneVue[] | null>(null);
  const [choix, setChoix] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setChoix(undefined);
    setErreur(null);
    setPersonnes(null);
    api.get<PersonneVue[]>('/auth/vue/personnes')
      .then((r) => setPersonnes(Array.isArray(r) ? r : []))
      .catch((e) => { setPersonnes([]); setErreur(e instanceof ApiError ? e.message : t('common.error')); });
  }, [open]);

  const commencer = async () => {
    const p = (personnes || []).find((x) => cleOption(x) === choix);
    if (!p) { setErreur(t('vue.choisir')); return; }
    setBusy(true);
    try {
      await voirComme(p.user_id, p.role);
    } catch (e) {
      message.error(e instanceof ApiError ? e.message : t('common.error'));
      setBusy(false);
    }
  };

  const liste = personnes || [];
  return (
    <Modal open={open} title={t('vue.titre')} onCancel={onClose} destroyOnClose width={480}
      footer={[
        <Button key="annuler" size="large" onClick={onClose}>{t('common.cancel')}</Button>,
        <Button key="ok" size="large" type="primary" icon={<EyeOutlined aria-hidden />} loading={busy} disabled={!liste.length} onClick={commencer} data-testid="vue-commencer">
          {t('vue.commencer')}
        </Button>,
      ]}>
      <Typography.Paragraph type="secondary">{t('vue.aide')}</Typography.Paragraph>
      {personnes !== null && !liste.length && !erreur && <Alert type="info" showIcon message={t('vue.aucune')} />}
      {erreur && <Alert type="error" showIcon message={erreur} style={{ marginBottom: 12 }} />}
      {liste.length > 0 && (
        <Form layout="vertical" onFinish={commencer}>
          <Form.Item name="personne" label={t('vue.personne')} tooltip={hint('vue.personne')}>
            <Select<string> size="large" showSearch optionFilterProp="label" value={choix} onChange={(v) => { setChoix(v); setErreur(null); }}
              placeholder={t('vue.personne.placeholder')} aria-label={t('vue.personne')} data-testid="vue-personne"
              options={liste.map((p) => ({ value: cleOption(p), label: `${p.prenom} ${p.nom} — ${tField(p as unknown as Record<string, unknown>, 'label')}` }))} />
          </Form.Item>
        </Form>
      )}
    </Modal>
  );
}

export function BandeauVue() {
  const { user, revenir } = useAuth();
  const { t, tField } = useI18n();
  const [busy, setBusy] = useState(false);
  const vue = user?.vue;
  if (!vue) return null;
  const nom = `${vue.personne.prenom} ${vue.personne.nom}`.trim();
  const role = tField(vue as unknown as Record<string, unknown>, 'label');
  return (
    <div role="status" aria-live="polite" data-testid="bandeau-vue" className="bandeau-vue">
      <Alert type="warning" banner showIcon icon={<EyeOutlined aria-hidden />}
        message={<span>{t('vue.bandeau').replace('{nom}', nom).replace('{role}', role)}</span>}
        action={(
          <Button size="small" type="primary" icon={<RollbackOutlined aria-hidden />} loading={busy}
            onClick={() => { setBusy(true); void revenir(); }} data-testid="vue-revenir">
            {t('vue.revenir')}
          </Button>
        )} />
    </div>
  );
}
