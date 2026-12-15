/**
 * Fiche de gestion d'une salle (0.27.0, étape 22, point 1 ; SAL-01, SAL-03, SAL-05, SAL-06, SAL-12) : responsable et
 * gestionnaire des réservations (« salles:gerer »). Local du patrimoine (à la création seulement), capacité par
 * configuration, équipements, accès PMR, horaires d'ouverture par jour (sans choix : ceux de l'entité, proposés),
 * confirmation immédiate ou validation, durées, délais de prévenance et d'annulation, tampons, règles d'accès FR et NL.
 * 0.32.0 (étape 26 bis) : consigne de mise en place FR et NL par configuration (les deux ou aucune ; le plan se dépose
 * sur la fiche de la salle) et éléments que la salle peut faire installer (liste « installation_salle »).
 * Un refus du serveur s'affiche en tête du volet ; la saisie reste (ERG-09).
 */
import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Checkbox, Drawer, Form, Grid, Input, InputNumber, Radio, Select, Space, Switch, Typography, message } from 'antd';
import { MinusCircleOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError, qs } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { ChampHeure, useSaisieRetenue } from '../ChampDate';
import { flatten, ancestors, type Lieu } from '../../lieux';
import { JOURS, type Salle, type ValeurSalle } from '../../salles';

interface Saisie {
  lieu_id?: number; capacites: { configuration_id?: number; capacite?: number; consigne_fr?: string; consigne_nl?: string; duree_installation_min?: number | null; fixe?: boolean }[]; equipements: number[];
  installations: number[]; pmr: boolean;
  mode_confirmation: 'validation' | 'immediate'; duree_min_min: number; duree_max_min: number; prevenance_min_h: number; prevenance_max_j: number;
  annulation_delai_h: number; tampon_avant_min: number; tampon_apres_min: number; regles_fr?: string; regles_nl?: string;
}
type Horaire = { ouvert: boolean; debut: Dayjs | null; fin: Dayjs | null };
const h = (s: string) => dayjs(`2000-01-01T${s === '24:00' ? '23:59' : s}`);
const versTexte = (d: Dayjs | null, fin = false) => (d ? (fin && d.format('HH:mm') === '23:59' ? '24:00' : d.format('HH:mm')) : null);

export default function SalleForm({ salle, ouvert, onClose, onSaved }: { salle: Salle | null; ouvert: boolean; onClose: () => void; onSaved: (s: Salle) => void }) {
  const { t, lang, tField, hint } = useI18n();
  const mobile = Grid.useBreakpoint().md === false;
  const [form] = Form.useForm<Saisie>();
  const [configurations, setConfigurations] = useState<ValeurSalle[]>([]);
  const [equipements, setEquipements] = useState<ValeurSalle[]>([]);
  const [installations, setInstallations] = useState<ValeurSalle[]>([]);
  const [locaux, setLocaux] = useState<{ value: number; label: string }[]>([]);
  const [horaires, setHoraires] = useState<Record<number, Horaire>>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const libelle = (v: ValeurSalle) => tField(v as unknown as Record<string, unknown>, 'libelle');
  const verifierSaisie = useSaisieRetenue();

  useEffect(() => {
    if (!ouvert) return;
    api.page<ValeurSalle>(`/listes-valeurs${qs({ liste: 'configuration_salle', limit: 200 })}`).then((r) => setConfigurations(r.data)).catch(() => setConfigurations([]));
    api.page<ValeurSalle>(`/listes-valeurs${qs({ liste: 'equipement_salle', limit: 200 })}`).then((r) => setEquipements(r.data)).catch(() => setEquipements([]));
    api.page<ValeurSalle>(`/listes-valeurs${qs({ liste: 'installation_salle', limit: 200 })}`).then((r) => setInstallations(r.data)).catch(() => setInstallations([]));
    if (!salle) {
      api.get<{ racines: Lieu[] }>('/lieux/arbre').then((arbre) => {
        const tous = flatten(arbre.racines);
        const parId = new Map(tous.map((l) => [l.id, l]));
        const nom = (l: Lieu) => (lang === 'nl' ? l.nom_nl : l.nom_fr);
        setLocaux(tous.filter((l) => l.nature === 'local' && l.is_active)
          .map((l) => ({ value: l.id, label: [...ancestors(l.id, parId).map((a) => a.code), `${l.code} · ${nom(l)}`].join(' › ') }))
          .sort((a, b) => a.label.localeCompare(b.label)));
      }).catch(() => setLocaux([]));
      api.get<{ jour: number; debut: string | null; fin: string | null }[]>('/horaires').then((hs) => {
        setHoraires(Object.fromEntries(JOURS.map((j) => { const x = hs.find((y) => y.jour === j); return [j, { ouvert: !!x?.debut, debut: x?.debut ? h(x.debut) : null, fin: x?.fin ? h(x.fin) : null }]; })));
      }).catch(() => setHoraires(Object.fromEntries(JOURS.map((j) => [j, { ouvert: j <= 5, debut: h('08:00'), fin: h('17:00') }]))));
    }
    setErreur(null);
    form.resetFields();
    if (salle) {
      form.setFieldsValue({
        capacites: salle.capacites.map((c) => ({ configuration_id: c.configuration_id, capacite: c.capacite, consigne_fr: c.consigne_fr || undefined, consigne_nl: c.consigne_nl || undefined,
          duree_installation_min: c.duree_installation_min ?? null, fixe: !!c.fixe })),
        equipements: salle.equipements.map((e) => e.id), installations: (salle.installations || []).map((e) => e.id),
        pmr: !!salle.pmr, mode_confirmation: salle.mode_confirmation, duree_min_min: salle.duree_min_min, duree_max_min: salle.duree_max_min,
        prevenance_min_h: salle.prevenance_min_h, prevenance_max_j: salle.prevenance_max_j, annulation_delai_h: salle.annulation_delai_h,
        tampon_avant_min: salle.tampon_avant_min, tampon_apres_min: salle.tampon_apres_min, regles_fr: salle.regles_fr || undefined, regles_nl: salle.regles_nl || undefined,
      });
      setHoraires(Object.fromEntries(JOURS.map((j) => { const x = salle.horaires.find((y) => y.jour === j); return [j, { ouvert: !!x, debut: x ? h(x.debut) : h('08:00'), fin: x ? h(x.fin) : h('17:00') }]; })));
    } else {
      form.setFieldsValue({ capacites: [{}], equipements: [], installations: [], pmr: false, mode_confirmation: 'validation', duree_min_min: 30, duree_max_min: 480,
        prevenance_min_h: 24, prevenance_max_j: 180, annulation_delai_h: 24, tampon_avant_min: 0, tampon_apres_min: 0 });
    }
  }, [ouvert, salle]);

  const choix = (l: ValeurSalle[], gardes: number[]) => l.filter((v) => v.is_active || gardes.includes(v.id)).map((v) => ({ value: v.id, label: libelle(v) }));
  const gardesConf = useMemo(() => (salle ? salle.capacites.map((c) => c.configuration_id) : []), [salle]);
  const gardesEquip = useMemo(() => (salle ? salle.equipements.map((e) => e.id) : []), [salle]);
  const gardesInst = useMemo(() => (salle ? (salle.installations || []).map((e) => e.id) : []), [salle]);
  const majJour = (j: number, x: Partial<Horaire>) => setHoraires((hs) => ({ ...hs, [j]: { ...hs[j], ...x } }));

  const enregistrer = async (v: Saisie) => {
    if (await verifierSaisie()) return; // heure tapée non retenue : rien ne part (ERG-09, DV-176).
    setEnvoi(true);
    setErreur(null);
    const corps = {
      capacites: v.capacites.filter((c) => c.configuration_id && c.capacite).map((c) => ({ configuration_id: c.configuration_id, capacite: c.capacite,
        consigne_fr: c.consigne_fr?.trim() || null, consigne_nl: c.consigne_nl?.trim() || null, duree_installation_min: c.duree_installation_min ?? null, fixe: c.fixe ? 1 : 0 })),
      equipements: v.equipements || [], installations: v.installations || [], pmr: v.pmr ? 1 : 0, mode_confirmation: v.mode_confirmation,
      duree_min_min: v.duree_min_min, duree_max_min: v.duree_max_min, prevenance_min_h: v.prevenance_min_h, prevenance_max_j: v.prevenance_max_j,
      annulation_delai_h: v.annulation_delai_h, tampon_avant_min: v.tampon_avant_min, tampon_apres_min: v.tampon_apres_min,
      regles_fr: v.regles_fr?.trim() || null, regles_nl: v.regles_nl?.trim() || null,
      horaires: JOURS.filter((j) => horaires[j]?.ouvert).map((j) => ({ jour: j, debut: versTexte(horaires[j].debut), fin: versTexte(horaires[j].fin, true) })),
    };
    try {
      const s = salle ? await api.put<Salle>(`/salles/${salle.id}`, corps) : await api.post<Salle>('/salles', { ...corps, lieu_id: v.lieu_id });
      message.success(t('common.saved'));
      onSaved(s);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setEnvoi(false); }
  };

  const nombre = (name: keyof Saisie, cle: string, min: number, max: number, unite: string) => (
    <Form.Item name={name} label={t(`salles.champ.${cle}`)} tooltip={hint(`salles.${cle}`)} rules={[{ required: true, message: t('form.obligatoire') }]}>
      <InputNumber min={min} max={max} precision={0} addonAfter={unite} style={{ width: 170 }} />
    </Form.Item>
  );

  return (
    <Drawer open={ouvert} onClose={onClose} width={mobile ? '100%' : 640} destroyOnHidden className="salle-form"
      title={salle ? t('salles.modifier') : t('salles.ajouter')}
      extra={<Button type="primary" htmlType="submit" form="salle-form" loading={envoi}>{t('common.save')}</Button>}>
      {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
      <Form form={form} id="salle-form" layout="vertical" onFinish={enregistrer} requiredMark="optional">
        {!salle && (
          <Form.Item name="lieu_id" label={t('salles.champ.lieu')} tooltip={hint('salles.lieu')} rules={[{ required: true, message: t('form.obligatoire') }]}>
            <Select showSearch optionFilterProp="label" options={locaux} placeholder={t('salles.champ.lieu.choisir')} notFoundContent={t('salles.lieu.aucun')} />
          </Form.Item>
        )}
        <Form.Item label={t('salles.champ.capacites')} tooltip={hint('salles.capacites')} required>
          <Form.List name="capacites">
            {(champs, { add, remove }) => (
              <>
                {champs.map((c) => (
                  <div key={c.key} className="salle-capacite" style={{ marginBottom: 12 }}>
                  <Space align="baseline" wrap style={{ display: 'flex', marginBottom: 4 }}>
                    {/* 0.32.0 : règle sans « required » (aria-required posé sur le cadre du Select, refusé par axe-core : aria-allowed-attr). */}
                    <Form.Item name={[c.name, 'configuration_id']} style={{ marginBottom: 0 }}
                      rules={[{ validator: (_, x) => (x ? Promise.resolve() : Promise.reject(new Error(t('form.obligatoire')))) }]}>
                      <Select options={choix(configurations, gardesConf)} placeholder={t('salles.champ.configuration')} aria-label={t('salles.champ.configuration')} style={{ width: 200 }} />
                    </Form.Item>
                    <Form.Item name={[c.name, 'capacite']} rules={[{ required: true, message: t('form.obligatoire') }]} style={{ marginBottom: 0 }}>
                      <InputNumber min={1} max={5000} precision={0} addonAfter={t('salles.personnes')} aria-label={t('salles.champ.capacite')} style={{ width: 170 }} />
                    </Form.Item>
                    {/* 0.33.0 (« démo », point 3) : durée de l'installation de cette disposition, pour la tâche des ouvriers. */}
                    <Form.Item name={[c.name, 'duree_installation_min']} tooltip={hint('salles.duree_installation')} style={{ marginBottom: 0 }}>
                      <InputNumber min={15} max={1440} step={15} precision={0} addonAfter={t('salles.minutes_installation')} aria-label={t('salles.champ.duree_installation')} style={{ width: 210 }} />
                    </Form.Item>
                    {/* 0.33.0 (point 4) : disposition fixe, que le demandeur n'ajuste pas (mariage). */}
                    <Form.Item name={[c.name, 'fixe']} valuePropName="checked" tooltip={hint('salles.fixe')} style={{ marginBottom: 0 }}>
                      <Checkbox>{t('salles.champ.fixe')}</Checkbox>
                    </Form.Item>
                    {champs.length > 1 && <Button type="text" icon={<MinusCircleOutlined aria-hidden />} aria-label={t('salles.capacite.retirer')} onClick={() => remove(c.name)} />}
                  </Space>
                  <Form.Item name={[c.name, 'consigne_fr']} label={t('mep.champ.consigne_fr')} tooltip={hint('mep.consigne')} style={{ marginBottom: 4 }}
                    dependencies={[['capacites', c.name, 'consigne_nl']]} rules={[({ getFieldValue }) => ({ validator: (_, x) => (!x?.trim() && getFieldValue(['capacites', c.name, 'consigne_nl'])?.trim()
                      ? Promise.reject(new Error(t('mep.consigne.deux'))) : Promise.resolve()) })]}>
                    <Input.TextArea lang="fr" rows={2} maxLength={1000} placeholder={t('mep.consigne.exemple')} />
                  </Form.Item>
                  <Form.Item name={[c.name, 'consigne_nl']} label={t('mep.champ.consigne_nl')} tooltip={hint('mep.consigne')} style={{ marginBottom: 0 }}
                    dependencies={[['capacites', c.name, 'consigne_fr']]} rules={[({ getFieldValue }) => ({ validator: (_, x) => (!x?.trim() && getFieldValue(['capacites', c.name, 'consigne_fr'])?.trim()
                      ? Promise.reject(new Error(t('mep.consigne.deux'))) : Promise.resolve()) })]}>
                    <Input.TextArea lang="nl" rows={2} maxLength={1000} />
                  </Form.Item>
                  </div>
                ))}
                <Button type="dashed" icon={<PlusOutlined aria-hidden />} onClick={() => add({})} disabled={champs.length >= 20}>{t('salles.capacite.ajouter')}</Button>
              </>
            )}
          </Form.List>
        </Form.Item>
        <Form.Item name="equipements" label={t('salles.champ.equipements')} tooltip={hint('salles.equipements')}>
          <Select mode="multiple" options={choix(equipements, gardesEquip)} optionFilterProp="label" placeholder={t('salles.champ.equipements.choisir')} />
        </Form.Item>
        <Form.Item name="installations" label={t('mep.champ.installations')} tooltip={hint('mep.installations')}>
          <Select mode="multiple" options={choix(installations, gardesInst)} optionFilterProp="label" placeholder={t('mep.champ.installations.choisir')} />
        </Form.Item>
        <Form.Item name="pmr" label={t('salles.champ.pmr')} tooltip={hint('salles.pmr')} valuePropName="checked">
          <Switch />
        </Form.Item>
        <Form.Item label={t('salles.champ.horaires')} tooltip={hint('salles.horaires')}>
          <div className="salle-horaires">
            {JOURS.map((j) => {
              const x = horaires[j] || { ouvert: false, debut: null, fin: null };
              return (
                <Space key={j} wrap align="center" style={{ display: 'flex', marginBottom: 4 }}>
                  <Checkbox checked={x.ouvert} onChange={(e) => majJour(j, { ouvert: e.target.checked, debut: x.debut || h('08:00'), fin: x.fin || h('17:00') })} style={{ width: 110 }}>
                    {t(`ref.jour.${j}`)}
                  </Checkbox>
                  {x.ouvert ? (
                    <>
                      <ChampHeure format="HH:mm" minuteStep={15} value={x.debut} onChange={(d) => majJour(j, { debut: d as Dayjs | null })} aria-label={`${t(`ref.jour.${j}`)} : ${t('salles.horaire.debut')}`} style={{ width: 120 }} />
                      <span aria-hidden>–</span>
                      <ChampHeure format="HH:mm" minuteStep={15} value={x.fin} onChange={(d) => majJour(j, { fin: d as Dayjs | null })} aria-label={`${t(`ref.jour.${j}`)} : ${t('salles.horaire.fin')}`} style={{ width: 120 }} />
                    </>
                  ) : <Typography.Text type="secondary">{t('salles.semaine.fermee')}</Typography.Text>}
                </Space>
              );
            })}
          </div>
        </Form.Item>
        <Form.Item name="mode_confirmation" label={t('salles.champ.mode')} tooltip={hint('salles.mode')}>
          <Radio.Group options={[{ value: 'validation', label: t('salles.mode.validation') }, { value: 'immediate', label: t('salles.mode.immediate') }]} />
        </Form.Item>
        <Space wrap size={16}>
          {nombre('duree_min_min', 'duree_min', 15, 1440, 'min')}
          {nombre('duree_max_min', 'duree_max', 15, 1440, 'min')}
        </Space>
        <Space wrap size={16}>
          {nombre('prevenance_min_h', 'prevenance_min', 0, 720, t('salles.unite.heures'))}
          {nombre('prevenance_max_j', 'prevenance_max', 1, 730, t('salles.unite.jours'))}
        </Space>
        <Space wrap size={16}>
          {nombre('annulation_delai_h', 'annulation', 0, 720, t('salles.unite.heures'))}
        </Space>
        <Space wrap size={16}>
          {nombre('tampon_avant_min', 'tampon_avant', 0, 240, 'min')}
          {nombre('tampon_apres_min', 'tampon_apres', 0, 240, 'min')}
        </Space>
        <Form.Item name="regles_fr" label={t('salles.champ.regles_fr')} tooltip={hint('salles.regles')}>
          <Input.TextArea lang="fr" rows={3} maxLength={2000} showCount />
        </Form.Item>
        <Form.Item name="regles_nl" label={t('salles.champ.regles_nl')} tooltip={hint('salles.regles')}>
          <Input.TextArea lang="nl" rows={3} maxLength={2000} showCount />
        </Form.Item>
      </Form>
    </Drawer>
  );
}
