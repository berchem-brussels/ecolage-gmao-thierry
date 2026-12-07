/**
 * Gardes de l'entité (version 0.25.0, étape 21 A, point 2 ; cahier des charges PLA-09 ; DV-166), sous le planning.
 * Liste des gardes qui touchent la période affichée (personne, téléphone, début, fin, « de garde maintenant ») ; le
 * gestionnaire et le responsable (gere) en ajoutent, en modifient et en suppriment (confirmé). Une demande en priorité
 * absolue qui arrive hors des heures de service avertit les personnes de garde à cet instant (serveur, avis verrouillé).
 * Début et fin en heure de Bruxelles ; les champs suivent la règle commune des dates et heures tapées (ChampDate).
 */
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Form, List, Modal, Popconfirm, Select, Space, Tag, Typography, message } from 'antd';
import { PhoneOutlined, PlusOutlined, SafetyOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError, qs } from '../api';
import { useI18n } from '../contexts/I18nContext';
import { ChampDate, useSaisieRetenue } from './ChampDate';

export interface Garde { id: number; user_id: number; prenom: string; nom: string; telephone: string | null; debut: string; fin: string; en_cours: 0 | 1 }
interface Personne { id: number; prenom: string; nom: string }
interface Saisie { user_id?: number; debut?: Dayjs | null; fin?: Dayjs | null }
const FORMAT = 'DD/MM/YYYY HH:mm';
const affiche = (local: string) => dayjs(local.replace(' ', 'T')).format('DD/MM/YYYY HH:mm');

export default function GardesPanel({ du, au, gere }: { du: string; au: string; gere: boolean }) {
  const { t, hint } = useI18n();
  const verifierSaisie = useSaisieRetenue();
  const [gardes, setGardes] = useState<Garde[]>([]);
  const [personnes, setPersonnes] = useState<Personne[]>([]);
  const [edition, setEdition] = useState<Garde | 'nouvelle' | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [form] = Form.useForm<Saisie>();

  const charger = () => api.page<Garde>(`/gardes${qs({ du, au, limit: 200 })}`).then((r) => setGardes(Array.isArray(r.data) ? r.data : [])).catch(() => setGardes([]));
  useEffect(() => { void charger(); }, [du, au]);

  const ouvrir = (g: Garde | 'nouvelle') => {
    setErreur(null);
    setEdition(g);
    if (gere && !personnes.length) api.page<Personne>(`/ouvriers${qs({ limit: 200 })}`).then((r) => setPersonnes(r.data)).catch(() => setPersonnes([]));
    form.setFieldsValue(g === 'nouvelle' ? { user_id: undefined, debut: dayjs(`${du}T16:00`), fin: dayjs(`${du}T08:00`).add(1, 'day') }
      : { user_id: g.user_id, debut: dayjs(g.debut.replace(' ', 'T')), fin: dayjs(g.fin.replace(' ', 'T')) });
  };
  const enregistrer = async (v: Saisie) => {
    if (await verifierSaisie()) return;
    if (!v.debut || !v.fin || !v.user_id) return;
    setEnvoi(true);
    setErreur(null);
    const corps = { user_id: v.user_id, debut: v.debut.format('YYYY-MM-DD HH:mm'), fin: v.fin.format('YYYY-MM-DD HH:mm') };
    try {
      if (edition === 'nouvelle') await api.post('/gardes', corps); else if (edition) await api.put(`/gardes/${edition.id}`, corps);
      message.success(t('common.saved'));
      setEdition(null);
      await charger();
    } catch (e) { setErreur(e instanceof ApiError ? e.message : t('common.error')); } finally { setEnvoi(false); }
  };
  const supprimer = async (g: Garde) => {
    try { await api.del(`/gardes/${g.id}`); await charger(); } catch (e) { message.error(e instanceof ApiError ? e.message : t('common.error')); }
  };
  // Personnes proposées : ouvriers et chefs de l'entité ; la personne déjà sur la garde reste choisie (gestionnaire, par exemple).
  const options = [...personnes.map((o) => ({ value: o.id, label: `${o.prenom} ${o.nom}` })),
    ...(edition && edition !== 'nouvelle' && !personnes.some((o) => o.id === edition.user_id) ? [{ value: edition.user_id, label: `${edition.prenom} ${edition.nom}` }] : [])];

  return (
    <Card size="small" className="gardes-panel" style={{ marginTop: 16 }}
      title={<span><SafetyOutlined aria-hidden /> {t('garde.titre')}</span>}
      extra={gere ? <Button size="small" icon={<PlusOutlined aria-hidden />} onClick={() => ouvrir('nouvelle')}>{t('garde.ajouter')}</Button> : null}>
      <Typography.Paragraph type="secondary" style={{ fontSize: 13 }}>{t('garde.aide')}</Typography.Paragraph>
      <List<Garde> size="small" dataSource={gardes} locale={{ emptyText: t('garde.aucune') }}
        renderItem={(g) => (
          <List.Item style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <Space direction="vertical" size={0} style={{ flex: 1, minWidth: 200 }}>
              <Typography.Text strong>{`${g.prenom} ${g.nom}`} {g.en_cours === 1 && <Tag color="red">{t('garde.en_cours')}</Tag>}</Typography.Text>
              <Typography.Text type="secondary" style={{ fontSize: 13 }}>{`${t('garde.du')} ${affiche(g.debut)} ${t('garde.au')} ${affiche(g.fin)}`}</Typography.Text>
              {g.telephone && <a href={`tel:${g.telephone.replace(/[^0-9+]/g, '')}`} style={{ fontSize: 13 }}><PhoneOutlined aria-hidden /> {g.telephone}</a>}
            </Space>
            {gere && (
              <Space wrap size={8}>
                <Button size="small" onClick={() => ouvrir(g)}>{t('common.edit')}</Button>
                <Popconfirm title={t('garde.supprimer.confirmer')} okText={t('garde.supprimer')} cancelText={t('common.cancel')} onConfirm={() => supprimer(g)}>
                  <Button size="small" danger>{t('garde.supprimer')}</Button>
                </Popconfirm>
              </Space>
            )}
          </List.Item>
        )} />
      <Modal open={!!edition} title={t(edition === 'nouvelle' ? 'garde.ajouter' : 'garde.modifier')} onCancel={() => setEdition(null)} destroyOnHidden
        okText={t('common.save')} cancelText={t('common.cancel')} okButtonProps={{ htmlType: 'submit', form: 'garde-form', loading: envoi }}>
        {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
        <Form<Saisie> id="garde-form" form={form} layout="vertical" onFinish={enregistrer} requiredMark="optional">
          <Form.Item name="user_id" label={t('garde.personne')} tooltip={hint('garde.personne')} rules={[{ required: true, message: t('garde.personne.requise') }]}>
            <Select<number> showSearch optionFilterProp="label" aria-label={t('garde.personne')} options={options} />
          </Form.Item>
          <Form.Item name="debut" label={t('garde.debut')} tooltip={hint('garde.debut')} rules={[{ required: true, message: t('garde.debut.requis') }]}>
            <ChampDate showTime={{ format: 'HH:mm', minuteStep: 15 }} format={FORMAT} needConfirm={false} style={{ width: '100%' }} />
          </Form.Item>
          <Form.Item name="fin" label={t('garde.fin')} tooltip={hint('garde.fin')} rules={[{ required: true, message: t('garde.fin.requise') }]}>
            <ChampDate showTime={{ format: 'HH:mm', minuteStep: 15 }} format={FORMAT} needConfirm={false} style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
