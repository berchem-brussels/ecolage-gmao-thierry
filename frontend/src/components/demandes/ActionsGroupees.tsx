/**
 * Actions groupées du service technique (version 0.26.0, étape 21 B, point 0 ; cahier des charges GES-07), au-dessus de
 * la liste « Demandes de l'entité » quand des demandes sont cochées.
 * - Barre : « n demande(s) sélectionnée(s) », quatre boutons (Affecter, Changer la priorité, Mettre en attente,
 *   Clôturer) et « Tout décocher ».
 * - Une fenêtre par action : affecter à une équipe ou à des ouvriers (dix au plus), date et heure facultatives (sinon
 *   chaque tâche garde la sienne) ; priorité en boutons avec un motif ; motif d'attente ou cause de la panne en boutons,
 *   commentaire facultatif lu par le demandeur.
 * - Le serveur traite chaque demande avec les contrôles de l'action seule (services/actions-groupees.js) ; la fenêtre
 *   montre ensuite « n faites » et, pour chaque demande refusée, son numéro et la raison. La liste et les compteurs se
 *   rechargent ; les demandes faites sont décochées, les refusées restent cochées.
 * Choix exclusifs en boutons (standard, section 12.4) ; tout passe à la ligne à 320 px.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Button, Form, List, Modal, Radio, Select, Space, Spin, Typography } from 'antd';
import { CheckCircleOutlined, CloseOutlined, FlagOutlined, LockOutlined, PauseCircleOutlined, TeamOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError, qs } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { PRIORITES } from '../../referentiel';
import { obligatoire, texteObligatoire } from '../../validation';
import { ChampDate, ChampHeure, useSaisieRetenue } from '../ChampDate';
import ZoneTexte from '../ZoneTexte';

export type ActionGroupee = 'affecter' | 'priorite' | 'attente' | 'cloturer';
interface Equipe { id: number; code: string; nom_fr: string; nom_nl: string }
interface Ouvrier { id: number; prenom: string; nom: string }
interface Valeur { id: number; libelle_fr: string; libelle_nl: string; is_active: number }
interface Refus { id: number; numero: string | null; code: string; message: string }
export interface ResultatGroupe { action: ActionGroupee; total: number; faites: { id: number; numero: string }[]; refusees: Refus[] }
interface Saisie { qui?: 'equipe' | 'ouvriers'; equipe_id?: number; ouvriers?: number[]; date?: Dayjs | null; heure?: Dayjs | null; priorite?: string; motif_priorite?: string; motif_id?: number; commentaire?: string }

const GROUPE_RADIO = { role: 'radiogroup' } as Record<string, string>;
const LISTE: Partial<Record<ActionGroupee, string>> = { attente: 'motif_attente', cloturer: 'cause_panne' };
const ICONE: Record<ActionGroupee, ReactNode> = { affecter: <TeamOutlined aria-hidden />, priorite: <FlagOutlined aria-hidden />, attente: <PauseCircleOutlined aria-hidden />, cloturer: <LockOutlined aria-hidden /> };

export default function ActionsGroupees({ ids, equipes, ouvriers, onDone, onVider }: {
  ids: number[]; equipes: Equipe[]; ouvriers: Ouvrier[];
  /** Après l'envoi : les identifiants faits (à décocher). */
  onDone: (faites: number[]) => void; onVider: () => void;
}) {
  const { t, lang, hint } = useI18n();
  const verifierSaisie = useSaisieRetenue();
  const [action, setAction] = useState<ActionGroupee | null>(null);
  const [valeurs, setValeurs] = useState<Valeur[] | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [resultat, setResultat] = useState<ResultatGroupe | null>(null);
  /** Nombre de demandes au moment d'ouvrir la fenêtre (la sélection se vide des demandes faites). */
  const [nombre, setNombre] = useState(0);
  const [form] = Form.useForm<Saisie>();
  const qui = Form.useWatch('qui', form);
  const dateChoisie = Form.useWatch('date', form);

  useEffect(() => {
    const liste = action ? LISTE[action] : undefined;
    if (!liste) { setValeurs([]); return; }
    setValeurs(null);
    api.page<Valeur>(`/listes-valeurs${qs({ liste, limit: 200 })}`).then((r) => setValeurs(r.data.filter((v) => v.is_active === 1))).catch(() => setValeurs([]));
  }, [action]);

  const ouvrir = (a: ActionGroupee) => { setErreur(null); setResultat(null); setNombre(ids.length); form.resetFields(); form.setFieldsValue({ qui: 'ouvriers' }); setAction(a); };
  const fermer = () => { setAction(null); setResultat(null); };
  const lbl = (o: { libelle_fr: string; libelle_nl: string }) => (lang === 'nl' ? o.libelle_nl : o.libelle_fr);

  const envoyer = async (v: Saisie) => {
    if (!action) return;
    if (await verifierSaisie()) return;
    const corps: Record<string, unknown> = { action, ids };
    if (action === 'affecter') {
      if (v.qui === 'equipe') corps.equipe_id = v.equipe_id; else corps.ouvriers = v.ouvriers || [];
      if (v.date) { corps.date_prevue = v.date.format('YYYY-MM-DD'); if (v.heure) corps.heure_debut = v.heure.format('HH:mm'); }
    } else if (action === 'priorite') { corps.priorite = v.priorite; corps.motif_priorite = v.motif_priorite?.trim(); } else {
      corps.motif_id = v.motif_id;
      if (v.commentaire?.trim()) corps.commentaire = v.commentaire.trim();
    }
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await api.post<ResultatGroupe>('/demandes/actions-groupees', corps);
      setResultat(r);
      onDone(r.faites.map((x) => x.id));
    } catch (e) { setErreur(e instanceof ApiError ? e.message : t('common.error')); } finally { setEnvoi(false); }
  };

  const formulaire = action && (
    <Form<Saisie> id="actions-groupees-form" form={form} layout="vertical" onFinish={envoyer} requiredMark="optional">
      <Typography.Paragraph type="secondary">{t(`groupe.${action}.aide`).replace('{n}', String(nombre))}</Typography.Paragraph>
      {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
      {action === 'affecter' && (
        <>
          <Form.Item name="qui" label={t('tache.qui')} tooltip={hint('groupe.qui')}>
            <Radio.Group optionType="button" {...GROUPE_RADIO} aria-label={t('tache.qui')}
              options={[{ value: 'ouvriers', label: t('tache.qui.ouvriers') }, { value: 'equipe', label: t('tache.qui.equipe') }]} />
          </Form.Item>
          {qui === 'equipe' ? (
            <Form.Item name="equipe_id" label={t('tache.qui.equipe')} tooltip={hint('tache.equipe')} rules={[{ required: true, message: t('tache.equipe.requise') }]}>
              <Select<number> showSearch optionFilterProp="label" aria-label={t('tache.qui.equipe')}
                options={equipes.map((q) => ({ value: q.id, label: `${lang === 'nl' ? q.nom_nl : q.nom_fr} (${q.code})` }))} />
            </Form.Item>
          ) : (
            <Form.Item name="ouvriers" label={t('tache.ouvriers')} tooltip={hint('tache.ouvriers')}
              rules={[{ required: true, type: 'array', min: 1, max: 10, message: t('groupe.ouvriers.requis') }]}>
              <Select<number[]> mode="multiple" showSearch optionFilterProp="label" aria-label={t('tache.ouvriers')} maxCount={10}
                options={ouvriers.map((o) => ({ value: o.id, label: `${o.prenom} ${o.nom}` }))} />
            </Form.Item>
          )}
          <Space wrap size={[16, 0]} align="start">
            <Form.Item name="date" label={t('tache.date')} tooltip={hint('groupe.date')}>
              <ChampDate format="DD/MM/YYYY" disabledDate={(j) => j.isAfter(dayjs().add(2, 'year')) || j.isBefore(dayjs(), 'day')} />
            </Form.Item>
            <Form.Item name="heure" label={t('tache.heure')} tooltip={hint('tache.heure')}>
              <ChampHeure format="HH:mm" minuteStep={15} needConfirm={false} disabled={!dateChoisie} />
            </Form.Item>
          </Space>
        </>
      )}
      {action === 'priorite' && (
        <>
          <Form.Item name="priorite" label={t('qualif.priorite')} tooltip={hint('qualif.priorite')} rules={[obligatoire(t)]}>
            <Radio.Group optionType="button" {...GROUPE_RADIO} aria-label={t('qualif.priorite')} options={PRIORITES.map((p) => ({ value: p, label: p }))} />
          </Form.Item>
          <Form.Item name="motif_priorite" label={t('qualif.motif')} tooltip={hint('groupe.motif_priorite')} rules={[texteObligatoire(t)]}>
            <ZoneTexte rows={2} maxLength={500} />
          </Form.Item>
        </>
      )}
      {(action === 'attente' || action === 'cloturer') && (
        <>
          <Form.Item name="motif_id" label={t(`cycle.motif.${LISTE[action]}`)} tooltip={hint('cycle.motif')} rules={[obligatoire(t)]}>
            {valeurs === null ? <Spin size="small" />
              : valeurs.length === 0 ? <Alert type="warning" showIcon message={t('cycle.motif.vide')} />
                : <Radio.Group optionType="button" {...GROUPE_RADIO} aria-label={t(`cycle.motif.${LISTE[action]}`)}
                  style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} options={valeurs.map((x) => ({ value: x.id, label: lbl(x) }))} />}
          </Form.Item>
          <Form.Item name="commentaire" label={t('cycle.commentaire')} tooltip={hint('cycle.commentaire')} extra={t('cycle.commentaire.public')}>
            <ZoneTexte rows={2} maxLength={2000} />
          </Form.Item>
        </>
      )}
    </Form>
  );

  const bilan = resultat && (
    <div className="groupe-resultat" aria-live="polite">
      <Alert type={resultat.refusees.length ? 'warning' : 'success'} showIcon icon={<CheckCircleOutlined aria-hidden />} style={{ marginBottom: 12 }}
        message={t('groupe.resultat').replace('{faites}', String(resultat.faites.length)).replace('{total}', String(resultat.total))} />
      {resultat.refusees.length > 0 && (
        <List<Refus> size="small" bordered header={<Typography.Text strong>{t('groupe.refusees')}</Typography.Text>} dataSource={resultat.refusees}
          renderItem={(x) => (
            <List.Item style={{ display: 'block' }}>
              <Typography.Text strong>{x.numero || t('groupe.inconnue')}</Typography.Text>
              <Typography.Text type="secondary" style={{ display: 'block', fontSize: 13 }}>{x.message}</Typography.Text>
            </List.Item>
          )} />
      )}
    </div>
  );

  return (
    <>
      {/* 0.27.0 (point 0, R2 de la recette de la 0.26.0, DV-222) : la barre garde sa place, même sans demande cochée
          (boutons grisés) : cocher une demande ne décale plus les lignes du tableau. */}
      <div className={`actions-groupees${ids.length ? '' : ' actions-groupees-vide'}`} role="region" aria-label={t('groupe.titre')}
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, padding: '8px 12px', marginBottom: 8, borderRadius: 8,
          border: `1px ${ids.length ? 'solid var(--app-primary)' : 'dashed var(--app-border)'}` }}>
        <Typography.Text strong={ids.length > 0} type={ids.length ? undefined : 'secondary'} aria-live="polite">
          {ids.length ? t(ids.length === 1 ? 'groupe.selection.un' : 'groupe.selection').replace('{n}', String(ids.length)) : t('groupe.aucune')}
        </Typography.Text>
        <Space wrap size={8}>
          {(['affecter', 'priorite', 'attente', 'cloturer'] as ActionGroupee[]).map((a) => (
            <Button key={a} icon={ICONE[a]} className={`groupe-${a}`} disabled={!ids.length} onClick={() => ouvrir(a)} style={{ whiteSpace: 'normal', height: 'auto', minHeight: 32 }}>{t(`groupe.${a}`)}</Button>
          ))}
          <Button type="text" icon={<CloseOutlined aria-hidden />} disabled={!ids.length} onClick={onVider}>{t('groupe.vider')}</Button>
        </Space>
      </div>
      <Modal open={!!action} title={action ? `${t(`groupe.${action}`)} (${nombre})` : ''} onCancel={fermer} destroyOnHidden width={520}
        footer={resultat
          ? <Button type="primary" onClick={fermer}>{t('common.close')}</Button>
          : [<Button key="annuler" onClick={fermer} disabled={envoi}>{t('common.cancel')}</Button>,
            <Button key="ok" type="primary" danger={action === 'cloturer'} htmlType="submit" form="actions-groupees-form" loading={envoi}
              disabled={!!action && !!LISTE[action] && (valeurs === null || valeurs.length === 0)}>{t(nombre === 1 ? 'groupe.appliquer.un' : 'groupe.appliquer').replace('{n}', String(nombre))}</Button>]}>
        {resultat ? bilan : formulaire}
      </Modal>
    </>
  );
}
