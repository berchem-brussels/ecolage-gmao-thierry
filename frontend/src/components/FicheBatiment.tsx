/**
 * Fiche d'un bâtiment sur l'écran Patrimoine (cahier des charges PAT-01 ; 0.35.0, étape 27, point 3 ; DV-241) : usages,
 * année de construction, données techniques (chauffage, toiture, éclairage, ascenseurs, alarme), conciergerie et
 * responsables du bâtiment. Le serveur ne rend les contacts qu'à qui gère les lieux ou lit les demandes de l'entité ;
 * l'écran montre ce qu'il reçoit. « Compléter la fiche » (qui gère les lieux, bâtiment actif) ouvre un volet : chaque
 * champ est envoyé, un texte vide efface la valeur, les usages et les responsables remplacent la liste.
 * Les documents (plans, attestations, dossier d'intervention ultérieure) suivent la fiche : composant DocumentsPatrimoine (point 4).
 */
import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Descriptions, Drawer, Form, Input, InputNumber, Select, Space, Spin, Tag, Typography, message } from 'antd';
import { EditOutlined } from '@ant-design/icons';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { lienTel } from '../demandes';

interface Usage { id: number; code: string; libelle_fr: string; libelle_nl: string; is_active?: number }
interface Personne { id: number; first_name: string; last_name: string }
export interface Fiche {
  lieu_id: number; code: string; nom_fr: string; nom_nl: string; usages: Usage[]; annee_construction: number | null;
  chauffage: string | null; toiture: string | null; eclairage: string | null; ascenseurs: string | null; alarme: string | null;
  conciergerie_libelle?: string | null; conciergerie_telephone?: string | null; responsables?: Personne[];
}
export interface ValeursFiche {
  usages?: number[]; annee_construction?: number | null; chauffage?: string | null; toiture?: string | null; eclairage?: string | null;
  ascenseurs?: string | null; alarme?: string | null; conciergerie_libelle?: string | null; conciergerie_telephone?: string | null; responsables?: number[];
}

export const TECHNIQUES = ['chauffage', 'toiture', 'eclairage', 'ascenseurs', 'alarme'] as const;
const texte = (v: string | null | undefined) => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Corps envoyé au serveur : tous les champs, textes vides et année vide à null, listes telles quelles. */
export function corpsFiche(v: ValeursFiche): Required<ValeursFiche> {
  return {
    usages: v.usages || [],
    annee_construction: typeof v.annee_construction === 'number' ? v.annee_construction : null,
    chauffage: texte(v.chauffage), toiture: texte(v.toiture), eclairage: texte(v.eclairage), ascenseurs: texte(v.ascenseurs), alarme: texte(v.alarme),
    conciergerie_libelle: texte(v.conciergerie_libelle), conciergerie_telephone: texte(v.conciergerie_telephone),
    responsables: v.responsables || [],
  };
}

const nom = (p: Personne) => `${p.first_name} ${p.last_name}`;
/** Réponse inattendue (serveur d'une autre version, erreur de réseau) : pas de fiche plutôt qu'une page qui tombe. */
const valide = (f: unknown): Fiche | null => (f && typeof f === 'object' && Array.isArray((f as Fiche).usages) ? f as Fiche : null);

export default function FicheBatiment({ lieuId, actif, canEdit }: { lieuId: number; actif: boolean; canEdit: boolean }) {
  const { t, tField, hint } = useI18n();
  const { user } = useAuth();
  const [fiche, setFiche] = useState<Fiche | null>(null);
  const [chargement, setChargement] = useState(false);
  const [edition, setEdition] = useState(false);
  const [usages, setUsages] = useState<Usage[]>([]);
  const [membres, setMembres] = useState<Personne[]>([]);
  const [form] = Form.useForm<ValeursFiche>();
  const fail = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));

  const charger = useCallback(async () => {
    setChargement(true);
    try { setFiche(valide(await api.get<Fiche>(`/lieux/${lieuId}/fiche-batiment`))); } catch (e) { setFiche(null); fail(e); } finally { setChargement(false); }
  }, [lieuId]);
  useEffect(() => { charger(); }, [charger]);

  useEffect(() => {
    if (!edition) return;
    api.page<Usage>(`/listes-valeurs${qs({ liste: 'usage_batiment', limit: 200 })}`).then((r) => setUsages(r.data)).catch(() => setUsages([]));
    if (user?.entite_active_id) api.get<Personne[]>(`/entites/${user.entite_active_id}/membres`).then(setMembres).catch(() => setMembres([]));
  }, [edition, user?.entite_active_id]);

  const enregistrer = async (v: ValeursFiche) => {
    try {
      const f = valide(await api.put<Fiche>(`/lieux/${lieuId}/fiche-batiment`, corpsFiche(v)));
      if (f) setFiche(f); else await charger();
      message.success(t('common.saved'));
      setEdition(false);
    } catch (e) { fail(e); }
  };

  if (!fiche) return chargement ? <Spin /> : null;
  const contacts = fiche.responsables !== undefined;
  const techniques = TECHNIQUES.filter((k) => fiche[k]);
  const vide = !fiche.usages.length && !fiche.annee_construction && !techniques.length && !fiche.conciergerie_libelle && !fiche.conciergerie_telephone && !(fiche.responsables || []).length;
  const initiales: ValeursFiche = {
    usages: fiche.usages.map((u) => u.id), annee_construction: fiche.annee_construction,
    ...Object.fromEntries(TECHNIQUES.map((k) => [k, fiche[k]])),
    conciergerie_libelle: fiche.conciergerie_libelle ?? null, conciergerie_telephone: fiche.conciergerie_telephone ?? null,
    responsables: (fiche.responsables || []).map((p) => p.id),
  };
  // Options : valeurs actives, plus celles déjà portées (une valeur désactivée reste affichée) ; responsables actuels gardés.
  const optionsUsages = [...usages.filter((u) => u.is_active !== 0), ...fiche.usages.filter((u) => !usages.some((x) => x.id === u.id && x.is_active !== 0))]
    .map((u) => ({ value: u.id, label: tField(u as unknown as Record<string, unknown>, 'libelle') }));
  const optionsMembres = [...membres, ...(fiche.responsables || []).filter((p) => !membres.some((m) => m.id === p.id))]
    .map((p) => ({ value: p.id, label: nom(p) }));

  return (
    <Card size="small" style={{ marginBottom: 16 }} title={t('batiment.fiche')}
      extra={canEdit && actif ? <Button size="small" icon={<EditOutlined />} onClick={() => setEdition(true)}>{t('batiment.completer')}</Button> : null}>
      {vide && <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>{t('batiment.vide')}</Typography.Paragraph>}
      {!vide && (
        <Descriptions column={1} size="small">
          {fiche.usages.length > 0 && (
            <Descriptions.Item label={t('batiment.usages')}>
              <Space wrap size={4}>{fiche.usages.map((u) => <Tag key={u.id}>{tField(u as unknown as Record<string, unknown>, 'libelle')}</Tag>)}</Space>
            </Descriptions.Item>
          )}
          {fiche.annee_construction !== null && <Descriptions.Item label={t('batiment.annee')}>{fiche.annee_construction}</Descriptions.Item>}
          {techniques.map((k) => (
            <Descriptions.Item key={k} label={t(`batiment.${k}`)}><span style={{ whiteSpace: 'pre-wrap' }}>{fiche[k]}</span></Descriptions.Item>
          ))}
          {contacts && (fiche.conciergerie_libelle || fiche.conciergerie_telephone) && (
            <Descriptions.Item label={t('batiment.conciergerie')}>
              <Space direction="vertical" size={0}>
                {fiche.conciergerie_libelle && <span>{fiche.conciergerie_libelle}</span>}
                {fiche.conciergerie_telephone && <Typography.Link href={lienTel(fiche.conciergerie_telephone)}>{fiche.conciergerie_telephone}</Typography.Link>}
              </Space>
            </Descriptions.Item>
          )}
          {contacts && (fiche.responsables || []).length > 0 && (
            <Descriptions.Item label={t('batiment.responsables')}>
              <Space direction="vertical" size={0}>{(fiche.responsables || []).map((p) => <span key={p.id}>{nom(p)}</span>)}</Space>
            </Descriptions.Item>
          )}
        </Descriptions>
      )}

      <Drawer open={edition} width={520} title={`${t('batiment.fiche')} · ${fiche.code}`} onClose={() => setEdition(false)} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={enregistrer} preserve={false} initialValues={initiales}>
          <Form.Item name="usages" label={t('batiment.usages')} tooltip={hint('batiment.usages')}>
            <Select mode="multiple" allowClear optionFilterProp="label" options={optionsUsages} />
          </Form.Item>
          <Form.Item name="annee_construction" label={t('batiment.annee')} tooltip={hint('batiment.annee')}>
            <InputNumber min={1000} max={new Date().getFullYear()} precision={0} style={{ width: 160 }} />
          </Form.Item>
          <Typography.Title level={2} style={{ fontSize: 15, marginTop: 8 }}>{t('batiment.technique')}</Typography.Title>
          {TECHNIQUES.map((k) => (
            <Form.Item key={k} name={k} label={t(`batiment.${k}`)} tooltip={hint('batiment.technique')} rules={[{ max: 1000 }]}>
              <Input.TextArea rows={2} maxLength={1000} autoComplete="off" />
            </Form.Item>
          ))}
          <Typography.Title level={2} style={{ fontSize: 15, marginTop: 8 }}>{t('batiment.contacts')}</Typography.Title>
          <Form.Item name="conciergerie_libelle" label={t('batiment.conciergerie_libelle')} tooltip={hint('batiment.conciergerie')} rules={[{ max: 150 }]}>
            <Input maxLength={150} autoComplete="off" />
          </Form.Item>
          <Form.Item name="conciergerie_telephone" label={t('batiment.conciergerie_telephone')} tooltip={hint('batiment.conciergerie')}
            rules={[{ max: 30 }, { pattern: /^[0-9+ ./()-]*$/, message: t('batiment.telephone.format') }]}>
            <Input maxLength={30} inputMode="tel" autoComplete="off" />
          </Form.Item>
          <Form.Item name="responsables" label={t('batiment.responsables')} tooltip={hint('batiment.responsables')} extra={t('batiment.responsables.aide')}>
            <Select mode="multiple" allowClear optionFilterProp="label" options={optionsMembres} />
          </Form.Item>
          <Button type="primary" htmlType="submit">{t('common.save')}</Button>
        </Form>
      </Drawer>
    </Card>
  );
}
