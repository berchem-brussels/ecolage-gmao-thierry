/**
 * Formulaires des types de contrôle réglementaire (0.37.0, étape 30, point 1 ; CTL-01, CTL-05).
 *   - Création : code, famille, libellés et première version (texte, article, fréquence, agrément, date d'effet, source).
 *   - Nouvelle version : mêmes champs légaux, repris de la dernière ; date d'effet obligatoire. L'ancienne version reste.
 *   - Libellés et famille ; relecture (source, conseiller en prévention) d'une version ; désactivation motivée.
 *   - Une date tapée et non retenue bloque l'envoi (useSaisieRetenue). Le serveur contrôle tout.
 */
import { useState } from 'react';
import { Checkbox, Form, Input, InputNumber, Modal, Select, Space, Typography, message } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { ChampDate, useSaisieRetenue } from '../ChampDate';
import { FAMILLES_CONTROLE, type TypeControle, type VersionControle } from '../../controles';
import { UNITES } from '../../preventif';

export type ActionControle = 'creer' | 'modifier' | 'version' | 'relecture' | 'desactiver';
interface Props { action: ActionControle; type?: TypeControle; version?: VersionControle; onClose: () => void; onDone: (x: TypeControle) => void }
type Valeurs = Record<string, unknown>;

const FORMAT = 'DD/MM/YYYY';
const DATES = ['date_effet', 'verifiee_le', 'validee_le'];
const LEGAUX = ['texte_fr', 'texte_nl', 'article', 'source_url', 'frequence_nombre', 'frequence_unite', 'precision_fr', 'precision_nl'] as const;
const versJour = (iso: string | null | undefined) => (iso ? dayjs(iso) : undefined);

/** Valeurs du formulaire vers le corps de l'appel : dates en AAAA-MM-JJ, texte vide et champ effacé à null. */
export function corpsControle(v: Valeurs): Valeurs {
  const r: Valeurs = {};
  for (const [k, x] of Object.entries(v)) {
    if (DATES.includes(k)) r[k] = x ? (x as Dayjs).format('YYYY-MM-DD') : null;
    else if (k === 'organisme_agree') r[k] = x ? 1 : 0;
    else r[k] = typeof x === 'string' ? x.trim() || null : x ?? null;
  }
  return r;
}

export default function FormulaireControle({ action, type, version, onClose, onDone }: Props) {
  const { t, hint } = useI18n();
  const [form] = Form.useForm<Valeurs>();
  const [envoi, setEnvoi] = useState(false);
  const verifierSaisie = useSaisieRetenue();
  const requis = { required: true, message: t('prev.requis') };
  const requisTexte = { ...requis, whitespace: true };
  const derniere = type?.versions?.[0];

  const depart: Valeurs = action === 'modifier' ? { famille: type?.famille, libelle_fr: type?.libelle_fr, libelle_nl: type?.libelle_nl }
    : action === 'version' ? { ...Object.fromEntries(LEGAUX.map((k) => [k, derniere?.[k] ?? undefined])), organisme_agree: derniere?.organisme_agree === 1 }
      : action === 'relecture' ? { verifiee_le: versJour(version?.verifiee_le), validee_le: versJour(version?.validee_le) } : { organisme_agree: false };

  const envoyer = async () => {
    if (await verifierSaisie()) return;
    let v: Valeurs;
    try { v = await form.validateFields(); } catch { return; }
    setEnvoi(true);
    try {
      const corps = corpsControle(v);
      const base = `/types-controle/${type?.id}`;
      const r = action === 'creer' ? await api.post<TypeControle>('/types-controle', corps)
        : action === 'modifier' ? await api.put<TypeControle>(base, corps)
          : action === 'version' ? await api.post<TypeControle>(`${base}/versions`, corps)
            : action === 'relecture' ? await api.post<TypeControle>(`${base}/relecture`, { numero: version?.numero, ...corps })
              : await api.del<TypeControle>(base, corps);
      message.success(t(`tcr.${action}.ok`));
      onDone(r);
      onClose();
    } catch (e) { message.error(e instanceof ApiError ? e.message : t('common.error')); } finally { setEnvoi(false); }
  };

  /** Fréquence : un nombre et une unité ensemble, ou rien ; textes facultatifs : dans les deux langues ou dans aucune. */
  const ensemble = (autre: string, cle: string) => ({ validator: async (_: unknown, x: unknown) => {
    const y = form.getFieldValue(autre);
    const plein = (z: unknown) => (typeof z === 'string' ? !!z.trim() : z !== undefined && z !== null);
    if (!plein(x) && plein(y)) throw new Error(t(cle));
  } });
  const passe = (d: Dayjs) => d.isAfter(dayjs(), 'day');

  const identite = (
    <>
      {/* Règle sans « required » : l'aria-required posé par antd sur le cadre du Select est refusé par axe-core (aria-allowed-attr). */}
      <Form.Item name="famille" label={t('tcr.famille')} tooltip={hint('tcr.famille')} rules={[{ validator: async (_, x) => { if (!x) throw new Error(t('prev.requis')); } }]}>
        <Select options={FAMILLES_CONTROLE.map((f) => ({ value: f, label: t(`tcr.famille.${f}`) }))} />
      </Form.Item>
      <Form.Item name="libelle_fr" label={t('tcr.libelle_fr')} tooltip={hint('tcr.libelle')} rules={[requisTexte]}><Input maxLength={200} /></Form.Item>
      <Form.Item name="libelle_nl" label={t('tcr.libelle_nl')} tooltip={hint('tcr.libelle')} rules={[requisTexte]}><Input maxLength={200} /></Form.Item>
    </>
  );
  const legal = (
    <>
      <Form.Item name="texte_fr" label={t('tcr.texte_fr')} tooltip={hint('tcr.texte')} rules={[requisTexte]}><Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} maxLength={500} /></Form.Item>
      <Form.Item name="texte_nl" label={t('tcr.texte_nl')} tooltip={hint('tcr.texte')} rules={[requisTexte]}><Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} maxLength={500} /></Form.Item>
      <Form.Item name="article" label={t('tcr.champ.article')} tooltip={hint('tcr.article')}><Input maxLength={100} /></Form.Item>
      <Space wrap align="start" size={16}>
        <Form.Item name="frequence_nombre" label={t('tcr.frequence_nombre')} tooltip={hint('tcr.frequence')} dependencies={['frequence_unite']}
          rules={[ensemble('frequence_unite', 'tcr.frequence.deux')]}>
          <InputNumber min={1} max={999} precision={0} style={{ width: 160 }} />
        </Form.Item>
        <Form.Item name="frequence_unite" label={t('prev.champ.unite')} tooltip={hint('tcr.frequence')} dependencies={['frequence_nombre']}
          rules={[ensemble('frequence_nombre', 'tcr.frequence.deux')]}>
          <Select allowClear options={UNITES.map((u) => ({ value: u, label: t(`prev.unite.${u}`) }))} style={{ width: 200 }} />
        </Form.Item>
      </Space>
      <Form.Item name="organisme_agree" label={t('tcr.organisme')} tooltip={hint('tcr.organisme')} valuePropName="checked"><Checkbox>{t('tcr.organisme.case')}</Checkbox></Form.Item>
      <Form.Item name="date_effet" label={t('tcr.date_effet')} tooltip={hint('tcr.date_effet')} rules={action === 'version' ? [requis] : []}>
        <ChampDate format={FORMAT} style={{ width: 180 }} disabledDate={(d: Dayjs) => !!(action === 'version' && derniere?.date_effet && d.isBefore(dayjs(derniere.date_effet), 'day'))} />
      </Form.Item>
      <Form.Item name="source_url" label={t('tcr.source')} tooltip={hint('tcr.source')} rules={[{ pattern: /^\s*https:\/\/[^\s"<>]+\s*$/, message: t('tcr.source.https') }]}>
        <Input type="url" maxLength={500} />
      </Form.Item>
      <Form.Item name="precision_fr" label={t('tcr.precision_fr')} tooltip={hint('tcr.precision')} dependencies={['precision_nl']} rules={[ensemble('precision_nl', 'tcr.precision.deux')]}>
        <Input.TextArea rows={2} maxLength={1000} />
      </Form.Item>
      <Form.Item name="precision_nl" label={t('tcr.precision_nl')} tooltip={hint('tcr.precision')} dependencies={['precision_fr']} rules={[ensemble('precision_fr', 'tcr.precision.deux')]}>
        <Input.TextArea rows={2} maxLength={1000} />
      </Form.Item>
    </>
  );
  const verifiee = (
    <Form.Item name="verifiee_le" label={t('tcr.verifiee_le')} tooltip={hint('tcr.verifiee_le')}><ChampDate format={FORMAT} style={{ width: 180 }} disabledDate={passe} /></Form.Item>
  );

  return (
    <Modal open onCancel={onClose} destroyOnHidden width={620} okText={t(`tcr.${action}.bouton`)} cancelText={t('common.cancel')} onOk={envoyer} confirmLoading={envoi}
      okButtonProps={{ danger: action === 'desactiver' }} title={type ? `${t(`tcr.${action}.titre`)} · ${type.code}` : t(`tcr.${action}.titre`)}>
      <Typography.Paragraph type="secondary">{t(`tcr.${action}.aide`).replace('{n}', String(version?.numero ?? ''))}</Typography.Paragraph>
      <Form form={form} layout="vertical" initialValues={depart} preserve={false} scrollToFirstError>
        {action === 'creer' && (
          <Form.Item name="code" label={t('tcr.code')} tooltip={hint('tcr.code')} normalize={(x?: string) => (x || '').toUpperCase()}
            rules={[requis, { pattern: /^[A-Z0-9][A-Z0-9-]{1,19}$/, message: t('tcr.code.forme') }]}><Input maxLength={20} style={{ width: 220 }} /></Form.Item>
        )}
        {(action === 'creer' || action === 'modifier') && identite}
        {(action === 'creer' || action === 'version') && legal}
        {action !== 'modifier' && action !== 'desactiver' && verifiee}
        {action === 'relecture' && (
          <Form.Item name="validee_le" label={t('tcr.validee_le')} tooltip={hint('tcr.validee_le')}><ChampDate format={FORMAT} style={{ width: 180 }} disabledDate={passe} /></Form.Item>
        )}
        {action === 'desactiver' && (
          <Form.Item name="motif" label={t('prev.motif')} tooltip={hint('tcr.motif')} rules={[requisTexte]}><Input.TextArea rows={2} maxLength={500} /></Form.Item>
        )}
      </Form>
    </Modal>
  );
}
