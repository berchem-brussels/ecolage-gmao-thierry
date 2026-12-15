/**
 * Mise en place d'une salle (0.32.0, étape 26 bis ; SAL-01, SAL-03, SAL-07) : consigne de la configuration (dans la
 * langue de l'écran) et plan de la disposition, agrandi d'un clic. Servi dans l'assistant de réservation, la fiche
 * d'une réservation, la fiche de la salle et la fiche d'intervention de l'ouvrier.
 * GestionPlans : pour qui gère les salles, le plan de chaque configuration se dépose, se remplace ou s'efface
 * (image réduite à 1 600 pixels comme une photo ; le serveur contrôle le type et le droit).
 */
import { useState } from 'react';
import { Button, Image, List, Popconfirm, Space, Tag, Typography, message } from 'antd';
import { DeleteOutlined, PictureOutlined } from '@ant-design/icons';
import api, { ApiError } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { reduirePhoto } from '../../photo';
import type { Salle } from '../../salles';

export interface MiseEnPlaceVue { consigne_fr: string | null; consigne_nl: string | null; has_plan: number; plan_at?: string | null }

/** Adresse du plan d'une configuration ; v change quand le plan est remplacé (le navigateur ne garde pas l'ancien). */
export const adressePlan = (salleId: number, configurationId: number, v?: string | null) =>
  `/api/salles/${salleId}/plans/${configurationId}${v ? `?v=${encodeURIComponent(v)}` : ''}`;

/** Consigne et plan d'une configuration ; rien si la configuration n'a ni l'une ni l'autre. */
export default function MiseEnPlace({ salleId, configurationId, mep, configuration, largeur = 240 }: {
  salleId: number; configurationId: number; mep: MiseEnPlaceVue | null | undefined; configuration?: string; largeur?: number;
}) {
  const { t, lang } = useI18n();
  if (!mep) return null;
  const consigne = lang === 'nl' ? mep.consigne_nl : mep.consigne_fr;
  if (!consigne && !mep.has_plan) return null;
  return (
    <div className="mise-en-place" style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, maxWidth: '100%', overflowWrap: 'anywhere' }}>
      {consigne && <Typography.Paragraph style={{ marginBottom: 0, whiteSpace: 'pre-wrap' }}>{consigne}</Typography.Paragraph>}
      {mep.has_plan === 1 && (
        // Largeur fixée par le cadre, au plus « largeur » et jamais plus que la place : sur un téléphone de 320 px, une image
        // de largeur fixe élargissait le volet (mobile:check, 0.32.0).
        <Image src={adressePlan(salleId, configurationId, mep.plan_at)} width="100%" wrapperStyle={{ display: 'block', width: '100%', maxWidth: largeur }}
          style={{ borderRadius: 6, border: '1px solid var(--ant-color-border, #d9d9d9)' }}
          alt={t('mep.plan.alt').replace('{configuration}', configuration || '')} />
      )}
    </div>
  );
}

/** Plans des configurations d'une salle : voir, et pour qui gère, déposer, remplacer, effacer. */
export function GestionPlans({ salle, gerer, onChange }: { salle: Salle; gerer: boolean; onChange: (s: Salle) => void }) {
  const { t, tField } = useI18n();
  const [envoi, setEnvoi] = useState<number | null>(null);
  const libelle = (v: { libelle_fr: string; libelle_nl: string }) => tField(v as unknown as Record<string, unknown>, 'libelle');
  const fail = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));
  const deposer = async (configurationId: number, file: File | undefined) => {
    if (!file) return;
    setEnvoi(configurationId);
    try { onChange(await api.upload<Salle>(`/salles/${salle.id}/plans/${configurationId}`, await reduirePhoto(file))); message.success(t('mep.plan.enregistre')); }
    catch (e) { if (e instanceof ApiError) fail(e); else message.error(t('lieux.photo.unreadable')); } finally { setEnvoi(null); }
  };
  const effacer = async (configurationId: number) => {
    try { onChange(await api.del<Salle>(`/salles/${salle.id}/plans/${configurationId}`)); message.success(t('mep.plan.efface')); } catch (e) { fail(e); }
  };
  return (
    <List size="small" className="mep-plans" dataSource={salle.capacites} renderItem={(c) => (
      <List.Item key={c.configuration_id}>
        <div style={{ width: '100%' }}>
          <Space wrap style={{ marginBottom: 6 }}>
            <Typography.Text strong>{libelle(c)}</Typography.Text>
            <Tag>{t('salles.places').replace('{n}', String(c.capacite))}</Tag>
            {!c.consigne_fr && !c.has_plan && <Typography.Text type="secondary">{t('mep.aucune')}</Typography.Text>}
          </Space>
          <MiseEnPlace salleId={salle.id} configurationId={c.configuration_id} mep={c} configuration={libelle(c)} largeur={200} />
          {gerer && salle.is_active === 1 && (
            <Space wrap style={{ display: 'flex', marginTop: 6 }}>
              <Button size="small" icon={<PictureOutlined aria-hidden />} loading={envoi === c.configuration_id}
                onClick={() => document.getElementById(`mep-plan-${c.configuration_id}`)?.click()}>
                {c.has_plan ? t('mep.plan.remplacer') : t('mep.plan.ajouter')}
              </Button>
              <input id={`mep-plan-${c.configuration_id}`} type="file" accept="image/*" style={{ display: 'none' }}
                aria-label={t('mep.plan.ajouter.pour').replace('{configuration}', libelle(c))}
                onChange={(e) => { deposer(c.configuration_id, e.target.files?.[0]); e.target.value = ''; }} />
              {c.has_plan === 1 && (
                <Popconfirm title={t('mep.plan.effacer.confirm')} okText={t('yes')} cancelText={t('no')} onConfirm={() => effacer(c.configuration_id)}>
                  <Button size="small" danger icon={<DeleteOutlined aria-hidden />}>{t('mep.plan.effacer')}</Button>
                </Popconfirm>
              )}
            </Space>
          )}
        </div>
      </List.Item>
    )} />
  );
}
