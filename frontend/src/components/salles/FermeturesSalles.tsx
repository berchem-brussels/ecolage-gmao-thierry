/**
 * Fermetures des salles (0.29.0, étape 24, point 1 ; SAL-11), pour qui gère les salles (« salles:gerer ») : liste des
 * fermetures à venir (ou toutes), ajout d'une fermeture (une salle ou toutes, du jour au jour, toute la journée ou
 * d'une heure à une heure, motif de la liste « motif_fermeture_salle »), aperçu des réservations qui seront annulées
 * avant de confirmer (le bouton dit leur nombre), levée d'une fermeture avec confirmation. Le serveur contrôle tout.
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Drawer, Empty, Form, Grid, List, Modal, Radio, Select, Space, Switch, Tag, Typography, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError, qs } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { ChampDate, ChampHeure, useSaisieRetenue } from '../ChampDate';
import { nomSalle, type Fermeture, type ReservationTouchee, type Salle, type ValeurSalle } from '../../salles';
import { jourFr } from '../../reservations';

const GROUPE_RADIO = { role: 'radiogroup' } as Record<string, string>;
interface Saisie { portee: 'une' | 'toutes'; salle_id?: number; du?: Dayjs | null; au?: Dayjs | null; heures: 'journee' | 'plage'; debut?: Dayjs | null; fin?: Dayjs | null; motif_id?: number }

export default function FermeturesSalles({ ouvert, onClose, salleDepart, onChange }: {
  ouvert: boolean; onClose: () => void; salleDepart?: Salle | null; onChange: () => void;
}) {
  const { t, lang, tField, hint } = useI18n();
  const mobile = Grid.useBreakpoint().md === false;
  const [form] = Form.useForm<Saisie>();
  const [rows, setRows] = useState<Fermeture[]>([]);
  const [aVenir, setAVenir] = useState(true);
  const [loading, setLoading] = useState(false);
  const [ajout, setAjout] = useState(false);
  const [apercu, setApercu] = useState<ReservationTouchee[] | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [motifs, setMotifs] = useState<ValeurSalle[]>([]);
  const [lever, setLever] = useState<Fermeture | null>(null);
  const [salles, setSalles] = useState<Salle[]>([]);
  const verifierSaisie = useSaisieRetenue();
  const portee = Form.useWatch('portee', form);
  const heures = Form.useWatch('heures', form);
  const libelle = (v: { libelle_fr: string; libelle_nl: string }) => tField(v as unknown as Record<string, unknown>, 'libelle');
  const fail = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));

  const charger = useCallback(async () => {
    setLoading(true);
    try { setRows((await api.page<Fermeture>(`/salles/fermetures${qs({ a_venir: aVenir ? 1 : undefined, is_active: aVenir ? 1 : undefined, limit: 200 })}`)).data); }
    catch (e) { fail(e); setRows([]); } finally { setLoading(false); }
  }, [aVenir]);
  useEffect(() => { if (ouvert) charger(); }, [ouvert, charger]);
  useEffect(() => {
    if (!ouvert) return;
    api.page<ValeurSalle>(`/listes-valeurs${qs({ liste: 'motif_fermeture_salle', is_active: 1, limit: 200 })}`).then((r) => setMotifs(r.data)).catch(() => setMotifs([]));
    api.page<Salle>(`/salles${qs({ is_active: 1, limit: 200 })}`).then((r) => setSalles(r.data)).catch(() => setSalles([]));
  }, [ouvert]);

  const ouvrirAjout = () => {
    form.resetFields();
    // 0.30.0 (point 0, R3 de la recette de la 0.29.0) : « Une salle » par défaut, même ouvert depuis la liste des salles ;
    // fermer toutes les salles reste un choix explicite.
    form.setFieldsValue({ portee: 'une', salle_id: salleDepart?.id, heures: 'journee' });
    setApercu(null);
    setErreur(null);
    setAjout(true);
  };
  const corps = () => {
    const v = form.getFieldsValue(true) as Saisie;
    return { salle_id: v.portee === 'une' ? v.salle_id : null, du: v.du!.format('YYYY-MM-DD'), au: v.au!.format('YYYY-MM-DD'),
      heure_debut: v.heures === 'plage' ? v.debut!.format('HH:mm') : null, heure_fin: v.heures === 'plage' ? v.fin!.format('HH:mm') : null, motif_id: v.motif_id };
  };
  /** Étape 1 : contrôles, puis aperçu des réservations touchées ; étape 2 : enregistrement. */
  const valider = async () => {
    if (await verifierSaisie()) return;
    try { await form.validateFields(); } catch { return; }
    setErreur(null);
    try {
      if (!apercu) { setApercu((await api.post<{ reservations: ReservationTouchee[] }>('/salles/fermetures/apercu', corps())).reservations); return; }
      await api.post<Fermeture>('/salles/fermetures', corps());
      message.success(t('fermeture.ok').replace('{n}', String(apercu.length)));
      setAjout(false); setApercu(null); charger(); onChange();
    } catch (e) { setErreur(e instanceof ApiError ? e.message : t('common.error')); }
  };
  const confirmerLevee = async () => {
    if (!lever) return;
    try { await api.del<Fermeture>(`/salles/fermetures/${lever.id}`); message.success(t('fermeture.levee.ok')); setLever(null); charger(); onChange(); } catch (e) { fail(e); }
  };

  const salleDe = (f: Fermeture) => (f.salle_id ? `${lang === 'nl' ? f.lieu_nom_nl : f.lieu_nom_fr} (${f.lieu_code})` : t('fermeture.toutes'));
  const quand = (f: Fermeture) => `${f.du === f.au ? jourFr(f.du) : `${jourFr(f.du)} → ${jourFr(f.au)}`} · ${f.heure_debut ? `${f.heure_debut}–${f.heure_fin}` : t('fermeture.journee')}`;

  return (
    <Drawer open={ouvert} onClose={onClose} width={mobile ? '100%' : 640} title={t('fermeture.titre')} className="fermetures-salles" destroyOnHidden>
      <Typography.Paragraph type="secondary">{t('fermeture.intro')}</Typography.Paragraph>
      <Space wrap style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
        <Button type="primary" icon={<PlusOutlined aria-hidden />} onClick={ouvrirAjout} className="fermeture-ajouter">{t('fermeture.ajouter')}</Button>
        <Space size={6}><Switch checked={aVenir} onChange={setAVenir} aria-label={t('fermeture.a_venir')} /><span>{t('fermeture.a_venir')}</span></Space>
      </Space>
      <List<Fermeture> loading={loading} dataSource={rows} locale={{ emptyText: <Empty description={t('fermeture.vide')} /> }}
        renderItem={(f) => (
          <List.Item key={f.id} actions={f.is_active ? [<Button key="l" size="small" onClick={() => setLever(f)}>{t('fermeture.lever')}</Button>] : []}>
            <List.Item.Meta title={<span style={{ whiteSpace: 'normal' }}>{salleDe(f)}</span>}
              description={<span>{quand(f)} · {libelle({ libelle_fr: f.motif_libelle_fr, libelle_nl: f.motif_libelle_nl })}{!f.is_active ? <Tag style={{ marginInlineStart: 6 }}>{t('fermeture.levee')}</Tag> : null}</span>} />
          </List.Item>
        )} />

      <Modal open={ajout} title={t('fermeture.ajouter')} onCancel={() => { setAjout(false); setApercu(null); }} destroyOnHidden width={mobile ? '100%' : 560}
        okText={apercu ? t(apercu.length ? 'fermeture.confirmer.n' : 'fermeture.confirmer').replace('{n}', String(apercu.length)) : t('fermeture.voir')}
        okButtonProps={{ danger: !!apercu && apercu.length > 0 }} onOk={valider}>
        {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
        <Form form={form} layout="vertical" requiredMark={false} onValuesChange={() => setApercu(null)}>
          <Form.Item name="portee" label={t('fermeture.champ.portee')} tooltip={hint('fermeture.portee')}>
            <Radio.Group options={[{ value: 'une', label: t('fermeture.une') }, { value: 'toutes', label: t('fermeture.toutes') }]} />
          </Form.Item>
          {portee === 'une' && (
            // Règle par un contrôle plutôt que « required » : Ant Design poserait aria-required sur le cadre de la liste (refusé par axe-core).
            <Form.Item name="salle_id" label={t('salles.col.salle')} tooltip={hint('fermeture.salle')}
              rules={[{ validator: (_, v) => (v ? Promise.resolve() : Promise.reject(new Error(t('form.obligatoire')))) }]}>
              <Select showSearch optionFilterProp="label" options={salles.map((s) => ({ value: s.id, label: `${nomSalle(s, lang)} (${s.lieu?.code || ''})` }))} />
            </Form.Item>
          )}
          <Space wrap size={16}>
            <Form.Item name="du" label={t('fermeture.champ.du')} tooltip={hint('fermeture.du')} rules={[{ required: true, message: t('form.obligatoire') }]}>
              <ChampDate format="DD/MM/YYYY" disabledDate={(d) => d.isBefore(dayjs(), 'day')} style={{ width: 150 }} />
            </Form.Item>
            <Form.Item name="au" label={t('fermeture.champ.au')} tooltip={hint('fermeture.au')} rules={[{ required: true, message: t('form.obligatoire') }]}>
              <ChampDate format="DD/MM/YYYY" disabledDate={(d) => d.isBefore(dayjs(), 'day')} style={{ width: 150 }} />
            </Form.Item>
          </Space>
          <Form.Item name="heures" label={t('fermeture.champ.heures')} tooltip={hint('fermeture.heures')}>
            <Radio.Group options={[{ value: 'journee', label: t('fermeture.journee') }, { value: 'plage', label: t('fermeture.plage') }]} />
          </Form.Item>
          {heures === 'plage' && (
            <Space wrap size={16}>
              <Form.Item name="debut" label={t('salles.champ.debut')} tooltip={hint('fermeture.debut')} rules={[{ required: true, message: t('form.obligatoire') }]}>
                <ChampHeure format="HH:mm" minuteStep={15} style={{ width: 110 }} />
              </Form.Item>
              <Form.Item name="fin" label={t('salles.champ.fin')} tooltip={hint('fermeture.fin')} rules={[{ required: true, message: t('form.obligatoire') }]}>
                <ChampHeure format="HH:mm" minuteStep={15} style={{ width: 110 }} />
              </Form.Item>
            </Space>
          )}
          <Form.Item name="motif_id" label={t('fermeture.champ.motif')} tooltip={hint('fermeture.motif')} rules={[{ required: true, message: t('form.obligatoire') }]}>
            {/* Boutons plutôt qu'une liste (cinq motifs) : un groupe nommé, pour l'accessibilité (aria-required admis). */}
            <Radio.Group {...GROUPE_RADIO} aria-label={t('fermeture.champ.motif')} options={motifs.map((m) => ({ value: m.id, label: libelle(m) }))}
              style={{ display: 'flex', flexDirection: 'column', gap: 6 }} />
          </Form.Item>
        </Form>
        {apercu && (
          <div className="fermeture-apercu" aria-live="polite">
            <Alert type={apercu.length ? 'warning' : 'info'} showIcon style={{ marginBottom: 8 }}
              message={apercu.length ? t('fermeture.apercu.n').replace('{n}', String(apercu.length)) : t('fermeture.apercu.aucune')} />
            {apercu.length > 0 && (
              <List size="small" bordered dataSource={apercu} renderItem={(r) => (
                <List.Item key={r.id} style={{ display: 'block' }}>
                  <strong>{r.numero}</strong> · {jourFr(r.date)} {r.heure_debut}–{r.heure_fin} · {lang === 'nl' ? r.lieu_nom_nl : r.lieu_nom_fr}
                  <div style={{ fontSize: 13, color: 'var(--app-text-secondary)' }}>{[r.demandeur.prenom, r.demandeur.nom].filter(Boolean).join(' ')}</div>
                </List.Item>
              )} />
            )}
          </div>
        )}
      </Modal>

      <Modal open={!!lever} title={t('fermeture.lever')} onCancel={() => setLever(null)} okText={t('fermeture.lever')} onOk={confirmerLevee}>
        {lever && <Typography.Paragraph>{`${salleDe(lever)} · ${quand(lever)}`}</Typography.Paragraph>}
        <Typography.Paragraph type="secondary">{t('fermeture.lever.aide')}</Typography.Paragraph>
      </Modal>
    </Drawer>
  );
}
