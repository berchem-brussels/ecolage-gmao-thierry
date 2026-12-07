/**
 * Tournée par bâtiment (version 0.26.0, étape 21 B, point 2 ; cahier des charges PLA-08, M-09), depuis les tâches non
 * planifiées du planning, regroupées par bâtiment (règle 9 de services/planning.js).
 * - « Proposer une tournée » ouvre cette fenêtre : un ouvrier, un jour (pas dans le passé), une heure de début
 *   facultative, les tâches du bâtiment cochées (toutes au départ, décochables) ; l'aperçu montre l'ordre et, avec une
 *   heure, l'heure de chaque tâche, enchaînée par la durée estimée (une tâche sans durée ne décale pas la suivante).
 * - « Planifier la tournée » envoie la proposition au serveur (POST /api/planning/tournee, règle 11) : chaque tâche passe
 *   par l'affectation ordinaire ; la fenêtre montre ensuite le nombre de tâches planifiées, chaque refus avec sa raison et
 *   les conflits de l'ouvrier ce jour-là, jamais bloquants. Le planning se recharge.
 * Tout passe à la ligne à 320 px.
 */
import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Checkbox, Form, List, Modal, Select, Space, Typography } from 'antd';
import { CheckCircleOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError } from '../api';
import { useI18n } from '../contexts/I18nContext';
import { obligatoire } from '../validation';
import { type ConflitAffectation, texteConflits } from '../planning';
import { duree } from '../demandes';
import { ChampDate, ChampHeure, useSaisieRetenue } from './ChampDate';

export interface Batiment { id: number; code: string; nom_fr: string; nom_nl: string }
export interface TacheTournee { id: number; numero: string; rang: number; titre: string; duree_estimee_min: number | null }
interface OuvrierTournee { id: number; prenom: string; nom: string }
interface Saisie { ouvrier_id?: number; date?: Dayjs | null; heure?: Dayjs | null; taches?: number[] }
interface Resultat {
  reussies: number; conflits: ConflitAffectation[];
  resultats: { tache_id: number; numero: string; rang: number; titre: string; ok: 0 | 1; heure_debut?: string | null; message?: string }[];
}

/** Heures enchaînées par la durée estimée, comme le serveur ; null sans heure de début ou au-delà de 23:59. */
export function heuresTournee(taches: TacheTournee[], debut: string | null): (string | null)[] {
  if (!debut) return taches.map(() => null);
  let m = Number(debut.slice(0, 2)) * 60 + Number(debut.slice(3, 5));
  return taches.map((x) => {
    const h = m < 24 * 60 ? `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` : null;
    m += x.duree_estimee_min || 0;
    return h;
  });
}

export default function TourneeBatiment({ batiment, taches, ouvriers, jour, onClose, onFait }: {
  batiment: Batiment | null; taches: TacheTournee[]; ouvriers: OuvrierTournee[]; jour: Dayjs; onClose: () => void; onFait: () => void;
}) {
  const { t, lang, hint } = useI18n();
  const verifierSaisie = useSaisieRetenue();
  const [form] = Form.useForm<Saisie>();
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const choisies: number[] = Form.useWatch('taches', form) || [];
  const heure: Dayjs | null = Form.useWatch('heure', form) || null;
  const date: Dayjs | null = Form.useWatch('date', form) || null;
  const ordre = useMemo(() => taches.filter((x) => choisies.includes(x.id)), [taches, choisies]);
  const heures = heuresTournee(ordre, heure ? heure.format('HH:mm') : null);
  // Nouvelle fenêtre (autre bâtiment) : ni bilan ni erreur de la précédente ; le formulaire repart de ses valeurs initiales.
  useEffect(() => { setResultat(null); setErreur(null); }, [batiment?.id]);
  const nom = batiment ? `${batiment.code} · ${lang === 'nl' ? batiment.nom_nl : batiment.nom_fr}` : '';

  const envoyer = async (v: Saisie) => {
    if (!batiment || !v.ouvrier_id || !v.date) return;
    if (await verifierSaisie()) return;
    if (!ordre.length) { setErreur(t('tournee.aucune')); return; }
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await api.post<Resultat>('/planning/tournee', {
        batiment_id: batiment.id, ouvrier_id: v.ouvrier_id, date_prevue: v.date.format('YYYY-MM-DD'),
        heure_debut: v.heure ? v.heure.format('HH:mm') : null, tache_ids: ordre.map((x) => x.id),
      });
      setResultat(r);
      onFait();
    } catch (e) { setErreur(e instanceof ApiError ? e.message : t('common.error')); } finally { setEnvoi(false); }
  };

  const refus = resultat?.resultats.filter((x) => !x.ok) || [];
  return (
    <Modal open={!!batiment} onCancel={onClose} destroyOnHidden width={560} className="tournee-batiment"
      title={t('tournee.titre').replace('{batiment}', nom)}
      footer={resultat ? <Button type="primary" onClick={onClose}>{t('common.close')}</Button> : [
        <Button key="annuler" onClick={onClose}>{t('common.cancel')}</Button>,
        <Button key="ok" type="primary" htmlType="submit" form="tournee-form" loading={envoi} disabled={!ordre.length}>{t('tournee.confirmer')}</Button>,
      ]}>
      {resultat ? (
        <div aria-live="polite">
          <Alert type={refus.length ? 'warning' : 'success'} showIcon icon={<CheckCircleOutlined aria-hidden />} style={{ marginBottom: 12 }}
            message={t('tournee.faite').replace('{n}', String(resultat.reussies))} />
          {refus.length > 0 && (
            <List size="small" bordered dataSource={refus} style={{ marginBottom: 12 }}
              renderItem={(x) => <List.Item><Typography.Text style={{ overflowWrap: 'anywhere' }}>{`${x.numero} · ${x.rang} · ${x.titre} — ${t('tournee.refusee').replace('{message}', x.message || '')}`}</Typography.Text></List.Item>} />
          )}
          {resultat.conflits.length > 0 && <Alert type="warning" showIcon message={texteConflits(resultat.conflits, t, lang)} />}
        </div>
      ) : (
        <Form<Saisie> id="tournee-form" form={form} layout="vertical" onFinish={envoyer} requiredMark="optional"
          initialValues={{ date: jour.isBefore(dayjs(), 'day') ? dayjs() : jour, taches: taches.map((x) => x.id) }}>
          <Typography.Paragraph type="secondary">{t('tournee.intro')}</Typography.Paragraph>
          {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
          <Form.Item name="ouvrier_id" label={t('tournee.ouvrier')} tooltip={hint('tournee.ouvrier')} rules={[obligatoire(t)]}>
            <Select<number> showSearch optionFilterProp="label" aria-label={t('tournee.ouvrier')}
              options={ouvriers.map((o) => ({ value: o.id, label: `${o.prenom} ${o.nom}` }))} />
          </Form.Item>
          <Space wrap size={[16, 0]} align="start">
            <Form.Item name="date" label={t('tournee.date')} tooltip={hint('tournee.date')} rules={[obligatoire(t)]}>
              <ChampDate format="DD/MM/YYYY" allowClear={false} disabledDate={(j) => j.isAfter(dayjs().add(2, 'year')) || j.isBefore(dayjs(), 'day')} />
            </Form.Item>
            <Form.Item name="heure" label={t('tournee.heure')} tooltip={hint('tournee.heure')}>
              <ChampHeure format="HH:mm" minuteStep={15} needConfirm={false} disabled={!date} />
            </Form.Item>
          </Space>
          <Form.Item name="taches" label={t('tournee.taches')} tooltip={hint('tournee.taches')}>
            <Checkbox.Group style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
              options={taches.map((x) => ({ value: x.id, label: `${x.numero} · ${x.rang} · ${x.titre}${x.duree_estimee_min ? ` (${duree(x.duree_estimee_min)})` : ''}` }))} />
          </Form.Item>
          {ordre.length > 0 && (
            <div className="tournee-apercu">
              <Typography.Text strong>{t('tournee.apercu')}</Typography.Text>
              <ol style={{ margin: '4px 0 0', paddingInlineStart: 20 }}>
                {ordre.map((x, i) => <li key={x.id} style={{ overflowWrap: 'anywhere' }}>{`${heures[i] || t('tournee.sans_heure')} — ${x.numero} · ${x.titre}`}</li>)}
              </ol>
            </div>
          )}
        </Form>
      )}
    </Modal>
  );
}
