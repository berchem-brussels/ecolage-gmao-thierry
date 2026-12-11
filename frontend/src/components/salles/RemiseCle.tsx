/**
 * Remettre une clé ou un badge (0.29.0, étape 24, point 3 ; SAL-09), depuis la fiche d'une réservation, pour qui gère les
 * salles : une clé active et libre de la salle, la personne qui la reçoit (le demandeur, ou un collègue cherché par son
 * nom), le jour et l'heure du retour prévu (par défaut le lendemain de la réservation à 10:00). Le serveur contrôle tout.
 */
import { useEffect, useRef, useState } from 'react';
import { Alert, Form, Modal, Radio, Select, Space, message } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError, qs } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { ChampDate, ChampHeure, useSaisieRetenue } from '../ChampDate';
import { personneDe, type Cle, type Remise } from '../../cles';
import { plusJours } from '../../salles';
import type { Reservation } from '../../reservations';

/** Rôle du groupe pour les lecteurs d'écran (comme FermeturesSalles.tsx : Ant Design ne le pose pas). */
const GROUPE_RADIO = { role: 'radiogroup' } as Record<string, string>;
type Personne = { id: number; prenom: string | null; nom: string | null };
interface Valeurs { cle_id?: number; qui: 'demandeur' | 'autre'; user_id?: number; jour?: Dayjs | null; heure?: Dayjs | null }

export default function RemiseCle({ reservation, ouvert, onClose, onDone }: { reservation: Reservation; ouvert: boolean; onClose: () => void; onDone: (r: Remise) => void }) {
  const { t, hint } = useI18n();
  const [form] = Form.useForm<Valeurs>();
  const [cles, setCles] = useState<Cle[]>([]);
  const [trouves, setTrouves] = useState<Personne[]>([]);
  const [envoi, setEnvoi] = useState(false);
  const minuterie = useRef<ReturnType<typeof setTimeout>>();
  const qui = Form.useWatch('qui', form);
  const verifierSaisie = useSaisieRetenue();

  useEffect(() => {
    if (!ouvert) return;
    form.resetFields();
    form.setFieldsValue({ qui: 'demandeur', jour: dayjs(plusJours(reservation.date, 1)), heure: dayjs(`${plusJours(reservation.date, 1)}T10:00`) });
    api.get<Cle[]>(`/salles/cles${qs({ salle_id: reservation.salle_id, is_active: 1, limit: 200 })}`)
      .then((r) => setCles(r.filter((k) => !k.remise))).catch(() => setCles([]));
  }, [ouvert, reservation.id]);

  const chercher = (texte: string) => {
    clearTimeout(minuterie.current);
    if (texte.trim().length < 2) { setTrouves([]); return; }
    minuterie.current = setTimeout(() => {
      api.get<Personne[]>(`/demandes/beneficiaires${qs({ q: texte.trim() })}`).then(setTrouves).catch(() => setTrouves([]));
    }, 250);
  };

  const envoyer = async () => {
    // Règle R1 (0.21.2) : une date ou une heure tapée mais pas retenue arrête l'envoi.
    if (await verifierSaisie()) return;
    const v = await form.validateFields();
    setEnvoi(true);
    try {
      const r = await api.post<Remise>('/salles/remises', { cle_id: v.cle_id, reservation_id: reservation.id, ...(v.qui === 'autre' ? { user_id: v.user_id } : {}),
        retour_prevu_le: `${v.jour!.format('YYYY-MM-DD')} ${v.heure!.format('HH:mm')}` });
      message.success(t('cles.remise.ok').replace('{numero}', r.numero));
      onDone(r);
    } catch (e) { message.error(e instanceof ApiError ? e.message : t('common.error')); } finally { setEnvoi(false); }
  };
  const obligatoire = (v: unknown) => (v ? Promise.resolve() : Promise.reject(new Error(t('form.obligatoire'))));

  return (
    <Modal open={ouvert} title={t('cles.remettre')} onCancel={onClose} onOk={envoyer} okText={t('cles.remettre')} confirmLoading={envoi}
      okButtonProps={{ disabled: !cles.length }} destroyOnHidden className="remise-cle">
      {!cles.length ? <Alert type="info" showIcon message={t('cles.remise.aucune')} /> : (
        <Form form={form} layout="vertical" requiredMark={false}>
          <Form.Item name="cle_id" label={t('cles.champ.cle')} tooltip={hint('cles.cle')} rules={[{ validator: (_, v) => obligatoire(v) }]}>
            <Radio.Group {...GROUPE_RADIO} aria-label={t('cles.champ.cle')}>
              <Space direction="vertical">
                {cles.map((k) => <Radio key={k.id} value={k.id}>{`${t(`cles.type.${k.type}`)} ${k.numero}`}</Radio>)}
              </Space>
            </Radio.Group>
          </Form.Item>
          <Form.Item name="qui" label={t('cles.champ.personne')} tooltip={hint('cles.personne')}>
            <Radio.Group {...GROUPE_RADIO} aria-label={t('cles.champ.personne')}>
              <Space direction="vertical">
                <Radio value="demandeur">{`${t('cles.personne.demandeur')} (${personneDe(reservation.demandeur)})`}</Radio>
                <Radio value="autre">{t('cles.personne.autre')}</Radio>
              </Space>
            </Radio.Group>
          </Form.Item>
          {qui === 'autre' && (
            <Form.Item name="user_id" label={t('cles.champ.collegue')} tooltip={hint('cles.collegue')} rules={[{ validator: (_, v) => obligatoire(v) }]}>
              <Select showSearch filterOption={false} onSearch={chercher} notFoundContent={null} placeholder={t('resa.participants.chercher')} className="remise-collegue"
                options={trouves.map((p) => ({ value: p.id, label: personneDe(p) }))} />
            </Form.Item>
          )}
          <Space wrap>
            <Form.Item name="jour" label={t('cles.champ.retour_jour')} tooltip={hint('cles.retour')} rules={[{ validator: (_, v) => obligatoire(v) }]}>
              <ChampDate format="DD/MM/YYYY" disabledDate={(d) => d.isBefore(dayjs(), 'day')} style={{ width: 150 }} />
            </Form.Item>
            <Form.Item name="heure" label={t('cles.champ.retour_heure')} tooltip={hint('cles.retour_heure')} rules={[{ validator: (_, v) => obligatoire(v) }]}>
              <ChampHeure format="HH:mm" minuteStep={15} style={{ width: 110 }} />
            </Form.Item>
          </Space>
        </Form>
      )}
    </Modal>
  );
}
