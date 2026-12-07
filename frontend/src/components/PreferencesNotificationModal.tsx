/**
 * « Mes notifications » (version 0.25.0, étape 21 A, point 2 ; cahier des charges NOT-03, NOT-05 ; DV-180), dans le menu
 * de la personne. Par événement : cloche et courriel, en interrupteurs ; un avis verrouillé (danger, garde) est dit « ne
 * se désactive pas » et ses interrupteurs restent allumés ; « Résumé quotidien » regroupe les courriels en un seul par
 * jour, après l'heure donnée par le serveur ; les avis en attente du prochain résumé sont comptés. Seuls les choix
 * changés partent (PUT /api/notifications/preferences) ; le serveur refait tous les contrôles.
 */
import { useEffect, useState } from 'react';
import { Alert, Modal, Space, Switch, Table, Tag, Typography, message } from 'antd';
import { LockOutlined } from '@ant-design/icons';
import api, { ApiError } from '../api';
import { useI18n } from '../contexts/I18nContext';

interface Evenement { code: string; libelle_fr: string; libelle_nl: string; destinataires_fr: string; destinataires_nl: string; cloche: 0 | 1; courriel: 0 | 1; verrouille: 0 | 1; variantes_verrouillees: string[] }
interface Preferences { evenements: Evenement[]; resume_quotidien: 0 | 1; resume_heure: string; resume_dernier: string | null; en_attente: number }

export default function PreferencesNotificationModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, lang } = useI18n();
  const [p, setP] = useState<Preferences | null>(null);
  const [choix, setChoix] = useState<Record<string, { cloche: 0 | 1; courriel: 0 | 1 }>>({});
  const [resume, setResume] = useState<0 | 1>(0);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErreur(null);
    api.get<Preferences>('/notifications/preferences').then((r) => {
      setP(r);
      setChoix(Object.fromEntries(r.evenements.map((e) => [e.code, { cloche: e.cloche, courriel: e.courriel }])));
      setResume(r.resume_quotidien);
    }).catch((e) => setErreur(e instanceof ApiError ? e.message : t('common.error')));
  }, [open]);

  const changer = (code: string, canal: 'cloche' | 'courriel', v: boolean) => setChoix((c) => ({ ...c, [code]: { ...c[code], [canal]: v ? 1 : 0 } }));
  const enregistrer = async () => {
    if (!p) return;
    const preferences = p.evenements.filter((e) => !e.verrouille && (choix[e.code].cloche !== e.cloche || choix[e.code].courriel !== e.courriel))
      .map((e) => ({ evenement: e.code, ...choix[e.code] }));
    setEnvoi(true);
    setErreur(null);
    try {
      await api.put<Preferences>('/notifications/preferences', { preferences, ...(resume !== p.resume_quotidien ? { resume_quotidien: resume } : {}) });
      message.success(t('common.saved'));
      onClose();
    } catch (e) { setErreur(e instanceof ApiError ? e.message : t('common.error')); } finally { setEnvoi(false); }
  };
  const lbl = (e: Evenement) => (lang === 'nl' ? e.libelle_nl : e.libelle_fr);

  return (
    <Modal open={open} onCancel={onClose} onOk={enregistrer} okText={t('common.save')} cancelText={t('common.cancel')} okButtonProps={{ loading: envoi, disabled: !p }}
      title={t('notifpref.titre')} width={720} destroyOnHidden>
      <Typography.Paragraph type="secondary">{t('notifpref.intro')}</Typography.Paragraph>
      {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
      {p && (
        <>
          <Space align="start" style={{ marginBottom: 12 }}>
            <Switch id="notifpref-resume" checked={resume === 1} onChange={(v) => setResume(v ? 1 : 0)} aria-describedby="notifpref-resume-aide" />
            <div>
              <label htmlFor="notifpref-resume" style={{ fontWeight: 600 }}>{t('notifpref.resume')}</label>
              <Typography.Paragraph id="notifpref-resume-aide" type="secondary" style={{ fontSize: 13, marginBottom: 0 }}>
                {t('notifpref.resume.aide').replace('{heure}', p.resume_heure)}{p.en_attente ? ` ${t('notifpref.resume.attente').replace('{n}', String(p.en_attente))}` : ''}
              </Typography.Paragraph>
            </div>
          </Space>
          <Table<Evenement> size="small" rowKey="code" pagination={false} dataSource={p.evenements} className="notifpref-table" scroll={{ x: true }}
            columns={[
              { title: t('notifpref.evenement'), key: 'e', render: (_, e) => (
                <div>
                  <Typography.Text>{lbl(e)}</Typography.Text>
                  {e.verrouille === 1 && <Tag icon={<LockOutlined aria-hidden />} style={{ marginLeft: 6 }}>{t('notifpref.verrouille')}</Tag>}
                  {e.variantes_verrouillees.includes('danger') && <Typography.Text type="secondary" style={{ display: 'block', fontSize: 13 }}>{t('notifpref.danger')}</Typography.Text>}
                </div>
              ) },
              { title: t('notifpref.cloche'), key: 'c', width: 90, render: (_, e) => (
                <Switch size="small" checked={(choix[e.code]?.cloche ?? 1) === 1} disabled={e.verrouille === 1}
                  aria-label={`${t('notifpref.cloche')} : ${lbl(e)}`} onChange={(v) => changer(e.code, 'cloche', v)} />
              ) },
              { title: t('notifpref.courriel'), key: 'm', width: 90, render: (_, e) => (
                <Switch size="small" checked={(choix[e.code]?.courriel ?? 1) === 1} disabled={e.verrouille === 1}
                  aria-label={`${t('notifpref.courriel')} : ${lbl(e)}`} onChange={(v) => changer(e.code, 'courriel', v)} />
              ) },
            ]} />
        </>
      )}
    </Modal>
  );
}
