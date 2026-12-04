/**
 * « À envoyer » (0.24.0, étape 20, point 2 ; cahier des charges OUV-07 : « l'écran dit clairement ce qui reste à
 * envoyer »). Dans « Ma journée », tant qu'il reste des actions faites sans réseau : un bandeau qui dit combien, et
 * l'ouverture du détail (chaque action, sa tâche, l'heure du geste, son état). Une action refusée par le serveur montre
 * la raison donnée par le serveur et se retire après confirmation ; les actions suivantes de la même tâche, retenues,
 * partent ensuite. « Envoyer maintenant » quand il y a du réseau.
 * useFileEnvoi() : actions de la personne, relues à chaque changement de la file (événement de fileEnvoi.ts).
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Drawer, List, Popconfirm, Space, Tag, Typography } from 'antd';
import { CloudUploadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { EVENEMENT, type ActionAppareil, actions, envoyerFile, retirer } from '../fileEnvoi';
import { useEnLigne } from './BandeauConnexion';

export function useFileEnvoi(): ActionAppareil[] {
  const { user } = useAuth();
  const [liste, setListe] = useState<ActionAppareil[]>([]);
  const lire = useCallback(async () => { setListe(user ? await actions(user.id) : []); }, [user]);
  useEffect(() => {
    void lire();
    const h = () => { void lire(); };
    window.addEventListener(EVENEMENT, h);
    return () => window.removeEventListener(EVENEMENT, h);
  }, [lire]);
  return liste;
}

const COULEUR: Record<ActionAppareil['statut'], string> = { a_envoyer: 'blue', refusee: 'red', retenue: 'orange' };

export function AEnvoyer() {
  const { t } = useI18n();
  const { user } = useAuth();
  const liste = useFileEnvoi();
  const enLigne = useEnLigne();
  const [ouvert, setOuvert] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  if (!liste.length) return null;
  const refus = liste.some((a) => a.statut === 'refusee');
  const resume = liste.length === 1 ? t('envoi.resume.un') : t('envoi.resume').replace('{n}', String(liste.length));
  const envoyer = async () => {
    if (!user) return;
    setEnvoi(true);
    try { await envoyerFile(user.id); } finally { setEnvoi(false); }
  };
  return (
    <>
      <Alert type={refus ? 'error' : 'info'} showIcon icon={<CloudUploadOutlined aria-hidden />} style={{ marginBottom: 12 }} data-testid="a-envoyer"
        message={<span style={{ fontSize: 16 }}>{resume}</span>}
        description={refus ? t('envoi.refus.resume') : (enLigne ? t('envoi.en_cours') : t('envoi.attente_reseau'))}
        action={<Button size="large" onClick={() => setOuvert(true)} style={{ whiteSpace: 'normal', height: 'auto', minHeight: 44 }}>{t('envoi.voir')}</Button>} />
      <Drawer open={ouvert} onClose={() => setOuvert(false)} title={t('envoi.titre')} width={480} closable={{ 'aria-label': t('common.close') }}
        extra={enLigne ? <Button type="primary" loading={envoi} onClick={envoyer}>{t('envoi.envoyer')}</Button> : null}>
        <List<ActionAppareil> dataSource={liste} rowKey="cle" locale={{ emptyText: t('envoi.vide') }}
          renderItem={(a) => (
            <List.Item actions={a.statut === 'a_envoyer' ? [] : [
              <Popconfirm key="r" title={t('envoi.retirer.confirm')} okText={t('envoi.retirer')} cancelText={t('common.cancel')} okButtonProps={{ danger: true }}
                onConfirm={() => retirer(a.cle)}>
                <Button danger>{t('envoi.retirer')}</Button>
              </Popconfirm>]}>
              <Space direction="vertical" size={2} style={{ minWidth: 0 }}>
                <Space size={6} wrap>
                  <Typography.Text strong style={{ fontSize: 16 }}>{t(`envoi.type.${a.type}`)}</Typography.Text>
                  <Tag color={COULEUR[a.statut]} style={{ marginInlineEnd: 0 }}>{t(`envoi.statut.${a.statut}`)}</Tag>
                </Space>
                <Typography.Text type="secondary">{`${a.demande_numero} · ${t('envoi.geste').replace('{heure}', dayjs(a.fait_le).format('DD/MM HH:mm'))}`}</Typography.Text>
                {a.statut === 'refusee' && a.erreur && <Typography.Text type="danger" style={{ overflowWrap: 'anywhere' }}>{a.erreur}</Typography.Text>}
                {a.statut === 'retenue' && <Typography.Text type="secondary">{t('envoi.retenue.texte')}</Typography.Text>}
              </Space>
            </List.Item>
          )} />
      </Drawer>
    </>
  );
}
