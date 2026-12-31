/**
 * Écran « Salles » (0.27.0, étape 22, point 1 ; SAL-01, SAL-02 ; module « salles »). Toute personne qui a un rôle dans
 * l'entité active :
 *   - cherche une salle pour un créneau (date, heures, nombre de personnes, configuration, équipements, accès PMR) :
 *     seules les salles ouvertes, assez grandes et libres répondent ; sans date, le catalogue se filtre ;
 *   - ouvre la fiche d'une salle (volet) : photo du lieu, où elle se trouve, capacités, équipements, horaires, règles,
 *     et la grille de la semaine (celle du créneau cherché, sinon la semaine en cours).
 * « Réserver » (0.27.0, point 2 ; SAL-03) : sur chaque salle trouvée pour un créneau et dans la fiche ; assistant en trois
 * étapes, créneau proposé depuis la recherche ; la liste et la semaine se rafraîchissent après la réservation.
 * Qui gère les salles (« salles:gerer ») ajoute un local, modifie, désactive avec un motif et réactive.
 * ?salle=<id> ouvre la fiche (recherche globale).
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Checkbox, Descriptions, Drawer, Empty, Form, Grid, Image, Input, InputNumber, List, Modal, Select, Space, Table, Tag, Typography, message } from 'antd';
import { CheckCircleOutlined, PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import { ChampDate, ChampHeure, useSaisieRetenue } from '../components/ChampDate';
import SemaineSalle from '../components/salles/SemaineSalle';
import SalleForm from '../components/salles/SalleForm';
import AssistantReservation from '../components/salles/AssistantReservation';
import FermeturesSalles from '../components/salles/FermeturesSalles';
import JetonsSalle from '../components/salles/JetonsSalle';
import { GestionPlans } from '../components/salles/MiseEnPlace';
import { jourFr, type Reservation } from '../reservations';
import { JOURS, duree, nomSalle, ouSalle, type Salle, type ValeurSalle } from '../salles';
import BoutonImport from '../components/BoutonImport';

interface Criteres { date?: Dayjs | null; debut?: Dayjs | null; fin?: Dayjs | null; personnes?: number | null; configuration_id?: number; equipements?: number[]; pmr?: boolean; q?: string }

export default function SallesPage() {
  const { t, lang, tField, hint } = useI18n();
  const { roles } = useAuth();
  const catalogue = useRoles();
  const gerer = hasPermission(catalogue, roles, 'salles:gerer');
  const mobile = Grid.useBreakpoint().md === false;
  const [params, setParams] = useSearchParams();
  const [form] = Form.useForm<Criteres>();
  const [rows, setRows] = useState<Salle[]>([]);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [creneau, setCreneau] = useState<{ date: string; debut: string; fin: string; personnes?: number; configuration_id?: number } | null>(null);
  const [configurations, setConfigurations] = useState<ValeurSalle[]>([]);
  const [equipements, setEquipements] = useState<ValeurSalle[]>([]);
  const [fiche, setFiche] = useState<Salle | null>(null);
  const [edition, setEdition] = useState<Salle | 'nouvelle' | null>(null);
  const [desactiver, setDesactiver] = useState(false);
  const [motif, setMotif] = useState('');
  const [aReserver, setAReserver] = useState<Salle | null>(null);
  const [semaineAJour, setSemaineAJour] = useState(0);
  // 0.29.0 (point 1 ; SAL-11) : fermetures ; réservations à venir annoncées avant la désactivation d'une salle.
  const [fermetures, setFermetures] = useState(false);
  const [aAnnuler, setAAnnuler] = useState<Reservation[]>([]);
  const libelle = (v: { libelle_fr: string; libelle_nl: string }) => tField(v as unknown as Record<string, unknown>, 'libelle');
  const fail = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));
  const verifierSaisie = useSaisieRetenue();

  useEffect(() => {
    api.page<ValeurSalle>(`/listes-valeurs${qs({ liste: 'configuration_salle', is_active: 1, limit: 200 })}`).then((r) => setConfigurations(r.data)).catch(() => setConfigurations([]));
    api.page<ValeurSalle>(`/listes-valeurs${qs({ liste: 'equipement_salle', is_active: 1, limit: 200 })}`).then((r) => setEquipements(r.data)).catch(() => setEquipements([]));
  }, []);

  /** Sans créneau complet : le catalogue filtré ; avec date, début et fin : la recherche d'un créneau (SAL-02). */
  const chercher = useCallback(async (c: Criteres = form.getFieldsValue()) => {
    setLoading(true);
    setErreur(null);
    const filtres = { q: c.q?.trim() || undefined, configuration_id: c.configuration_id, equipements: c.equipements?.length ? c.equipements.join(',') : undefined, pmr: c.pmr ? 1 : undefined };
    try {
      if (c.date && c.debut && c.fin) {
        const cr = { date: c.date.format('YYYY-MM-DD'), debut: c.debut.format('HH:mm'), fin: c.fin.format('HH:mm') };
        const r = await api.page<Salle>(`/salles/recherche${qs({ ...cr, personnes: c.personnes ?? undefined, ...filtres, limit: 200 })}`);
        setRows(r.data);
        // 0.29.0 (R2 de la recette de la 0.28.0) : le nombre de personnes et la configuration cherchés suivent le créneau
        // jusqu'à l'assistant de réservation.
        setCreneau({ ...cr, personnes: c.personnes ?? undefined, configuration_id: c.configuration_id });
      } else {
        const r = await api.page<Salle>(`/salles${qs({ ...filtres, capacite_min: c.personnes ?? undefined, limit: 200 })}`);
        setRows(r.data);
        setCreneau(null);
      }
    } catch (e) {
      setRows([]);
      setErreur(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setLoading(false); }
  }, [form, t]);
  useEffect(() => { chercher({}); }, [chercher]);

  // ?salle=<id> : fiche ouverte (recherche globale, lien partagé).
  useEffect(() => {
    const id = Number(params.get('salle'));
    if (!id || (fiche && fiche.id === id)) return;
    api.get<Salle>(`/salles/${id}`).then(setFiche).catch(fail);
  }, [params]);
  const ouvrir = (s: Salle) => { setFiche(s); const p = new URLSearchParams(params); p.set('salle', String(s.id)); setParams(p, { replace: true }); };
  const fermer = () => { setFiche(null); const p = new URLSearchParams(params); p.delete('salle'); setParams(p, { replace: true }); };

  const apresEnregistrement = (s: Salle) => { setEdition(null); setFiche(s); chercher(); };
  const confirmerDesactivation = async () => {
    if (!fiche || !motif.trim()) return;
    try { const s = await api.del<Salle>(`/salles/${fiche.id}`, { motif: motif.trim() }); setDesactiver(false); setMotif(''); setFiche(s); chercher(); } catch (e) { fail(e); }
  };
  const ouvrirDesactivation = async () => {
    setDesactiver(true);
    if (!fiche) return;
    try {
      const r = await api.page<Reservation>(`/reservations${qs({ perimetre: 'entite', salle_id: fiche.id, a_venir: 1, limit: 200 })}`);
      setAAnnuler(r.data.filter((x) => x.etat === 'en_attente' || x.etat === 'confirmee'));
    } catch { setAAnnuler([]); }
  };
  const reactiver = async () => {
    if (!fiche) return;
    try { const s = await api.put<Salle>(`/salles/${fiche.id}`, { is_active: 1 }); setFiche(s); chercher(); } catch (e) { fail(e); }
  };

  const capacites = (s: Salle) => s.capacites.map((c) => `${libelle(c)} ${c.capacite}`).join(' · ');
  const etiquettes = (s: Salle) => (
    <Space size={[4, 4]} wrap>
      {s.pmr ? <Tag color="blue">{t('salles.pmr.court')}</Tag> : null}
      {s.mode_confirmation === 'immediate' ? <Tag color="green">{t('salles.mode.immediate.court')}</Tag> : <Tag>{t('salles.mode.validation.court')}</Tag>}
      {!s.is_active && <Tag color="red">{t('salles.inactive')}</Tag>}
    </Space>
  );

  const colonnes = [
    { title: t('salles.col.salle'), key: 'salle', render: (_: unknown, s: Salle) => (
      <div>
        <Button type="link" style={{ padding: 0, height: 'auto', whiteSpace: 'normal', textAlign: 'left' }} onClick={() => ouvrir(s)}>{nomSalle(s, lang)}</Button>
        <div style={{ fontSize: 12, color: 'var(--app-text-secondary)' }}>{ouSalle(s, lang)}</div>
      </div>
    ) },
    { title: t('salles.col.capacite'), key: 'capacite', render: (_: unknown, s: Salle) => (
      <div>
        {creneau && s.capacite_retenue !== undefined ? <strong>{t('salles.places').replace('{n}', String(s.capacite_retenue))}</strong> : null}
        <div style={{ fontSize: 12 }}>{capacites(s)}</div>
      </div>
    ) },
    { title: t('salles.col.equipements'), key: 'equipements', render: (_: unknown, s: Salle) => s.equipements.map((e) => libelle(e)).join(', ') || '—' },
    { title: t('salles.col.conditions'), key: 'conditions', render: (_: unknown, s: Salle) => etiquettes(s) },
    // 0.29.0 (R1) : colonne des actions tenue à droite, jamais coupée par le défilement du tableau.
    ...(creneau ? [{ title: t('resa.col.actions'), key: 'reserver', fixed: 'right' as const, onHeaderCell: () => ({ style: { whiteSpace: 'nowrap' as const } }), render: (_: unknown, s: Salle) => (
      <Button type="primary" size="small" className="salle-reserver" onClick={() => setAReserver(s)}>{t('resa.reserver')}</Button>
    ) }] : []),
  ];

  const nom = fiche ? nomSalle(fiche, lang) : '';
  const horaireTexte = (s: Salle) => JOURS.map((j) => {
    const h = s.horaires.find((x) => x.jour === j);
    return `${t(`ref.jour.${j}`)}${lang === 'nl' ? ':' : ' :'} ${h ? `${h.debut}–${h.fin}` : t('salles.semaine.fermee')}`;
  });

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
        <Typography.Title level={1} style={{ fontSize: 22, margin: 0 }}>{t('salles.titre')}</Typography.Title>
        {gerer && (
          <Space wrap>
            <Button onClick={() => setFermetures(true)} className="salles-fermetures">{t('salles.fermetures')}</Button>
            <BoutonImport liste="salles" />
            <Button type="primary" icon={<PlusOutlined aria-hidden />} onClick={() => setEdition('nouvelle')} className="salle-ajouter">{t('salles.ajouter')}</Button>
          </Space>
        )}
      </div>
      <Typography.Paragraph type="secondary">{t('salles.intro')}</Typography.Paragraph>

      <Card size="small" className="salles-recherche no-print" style={{ marginBottom: 12 }}>
        <Form form={form} layout={mobile ? 'vertical' : 'inline'} onFinish={async (v) => { if (!(await verifierSaisie())) chercher(v); }} style={{ rowGap: 8 }}>
          <Form.Item name="date" label={t('salles.champ.date')} tooltip={hint('salles.date')}>
            <ChampDate format="DD/MM/YYYY" disabledDate={(d) => d.isBefore(dayjs(), 'day')} style={{ width: 150 }} />
          </Form.Item>
          <Form.Item name="debut" label={t('salles.champ.debut')} tooltip={hint('salles.debut')}>
            <ChampHeure format="HH:mm" minuteStep={15} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item name="fin" label={t('salles.champ.fin')} tooltip={hint('salles.fin')}>
            <ChampHeure format="HH:mm" minuteStep={15} style={{ width: 110 }} />
          </Form.Item>
          <Form.Item name="personnes" label={t('salles.champ.personnes')} tooltip={hint('salles.personnes')}>
            <InputNumber min={1} max={5000} precision={0} style={{ width: 100 }} />
          </Form.Item>
          <Form.Item name="configuration_id" label={t('salles.champ.configuration')} tooltip={hint('salles.configuration')}>
            <Select allowClear options={configurations.map((v) => ({ value: v.id, label: libelle(v) }))} style={{ width: 170 }} />
          </Form.Item>
          <Form.Item name="equipements" label={t('salles.champ.equipements')} tooltip={hint('salles.equipements.recherche')}>
            <Select mode="multiple" allowClear optionFilterProp="label" options={equipements.map((v) => ({ value: v.id, label: libelle(v) }))} style={{ minWidth: 200 }} />
          </Form.Item>
          <Form.Item name="pmr" valuePropName="checked" label={t('salles.champ.pmr.recherche')} tooltip={hint('salles.pmr.recherche')}>
            <Checkbox />
          </Form.Item>
          <Form.Item name="q" label={t('salles.champ.q')} tooltip={hint('salles.q')}>
            <Input allowClear maxLength={100} style={{ width: 180 }} />
          </Form.Item>
          <Form.Item>
            <Space>
              <Button type="primary" htmlType="submit" icon={<SearchOutlined aria-hidden />}>{t('salles.chercher')}</Button>
              <Button onClick={() => { form.resetFields(); chercher({}); }}>{t('salles.effacer')}</Button>
            </Space>
          </Form.Item>
        </Form>
      </Card>

      {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
      <Typography.Paragraph type="secondary" aria-live="polite" style={{ marginBottom: 8 }}>
        {creneau
          ? t(rows.length === 1 ? 'salles.resultat.creneau.un' : 'salles.resultat.creneau').replace('{n}', String(rows.length))
            .replace('{date}', dayjs(creneau.date).format('DD/MM/YYYY')).replace('{debut}', creneau.debut).replace('{fin}', creneau.fin)
          : t(rows.length === 1 ? 'salles.resultat.un' : 'salles.resultat').replace('{n}', String(rows.length))}
      </Typography.Paragraph>
      {mobile ? (
        <List<Salle> loading={loading} dataSource={rows} locale={{ emptyText: <Empty description={t(creneau ? 'salles.vide.creneau' : 'salles.vide')} /> }}
          renderItem={(s) => (
            <List.Item key={s.id}>
              <Card size="small" style={{ width: '100%' }}>
                <Button type="link" style={{ padding: 0, height: 'auto', fontWeight: 600, whiteSpace: 'normal', textAlign: 'left' }} onClick={() => ouvrir(s)}>{nomSalle(s, lang)}</Button>
                <div style={{ fontSize: 13, color: 'var(--app-text-secondary)' }}>{ouSalle(s, lang)}</div>
                <div style={{ fontSize: 13, marginTop: 4 }}>{capacites(s)}</div>
                <div style={{ marginTop: 4 }}>{etiquettes(s)}</div>
                {creneau && <Button type="primary" size="small" style={{ marginTop: 8 }} onClick={() => setAReserver(s)}>{t('resa.reserver')}</Button>}
              </Card>
            </List.Item>
          )} />
      ) : (
        <Table<Salle> rowKey="id" size="middle" loading={loading} dataSource={rows} columns={colonnes} scroll={{ x: 'max-content' }} pagination={{ pageSize: 25, hideOnSinglePage: true }}
          locale={{ emptyText: <Empty description={t(creneau ? 'salles.vide.creneau' : 'salles.vide')} /> }} />
      )}

      <Drawer open={!!fiche} onClose={fermer} width={mobile ? '100%' : 760} title={nom} className="salle-fiche" destroyOnHidden>
        {fiche && (
          <>
            {/* Actions sous le titre (0.27.0, mobile:check) : dans l'en-tête, « Désactiver la salle » sortait de l'écran à 320 px. */}
            <Space wrap className="salle-actions" style={{ display: 'flex', marginBottom: 12 }}>
              {fiche.is_active ? <Button type="primary" onClick={() => setAReserver(fiche)}>{t('resa.reserver')}</Button> : null}
              {gerer && (<>
                <Button onClick={() => setEdition(fiche)}>{t('common.edit')}</Button>
                <Button onClick={() => setFermetures(true)}>{t('salles.fermetures')}</Button>
                {fiche.is_active ? <Button danger onClick={ouvrirDesactivation}>{t('salles.desactiver')}</Button> : <Button onClick={reactiver}>{t('salles.reactiver')}</Button>}
              </>)}
            </Space>
            {!fiche.is_active && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message={`${t('salles.inactive')} : ${fiche.motif_desactivation || ''}`} />}
            {creneau && fiche.is_active && rows.some((r) => r.id === fiche.id) ? (
              <Alert type="success" showIcon icon={<CheckCircleOutlined aria-hidden />} style={{ marginBottom: 12 }}
                message={t('salles.fiche.libre').replace('{date}', dayjs(creneau.date).format('DD/MM/YYYY')).replace('{debut}', creneau.debut).replace('{fin}', creneau.fin)} />
            ) : null}
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 12 }}>
              {fiche.photo && (
                <Image width={mobile ? '100%' : 220} alt={t('salles.photo').replace('{nom}', nom)} style={{ borderRadius: 8 }}
                  src={`/api/lieux/${fiche.photo.lieu_id}/photo?v=${encodeURIComponent(fiche.photo.photo_at || '')}`} />
              )}
              <Descriptions size="small" column={1} style={{ flex: 1, minWidth: 260 }} items={[
                { key: 'ou', label: t('salles.fiche.ou'), children: fiche.chemin.map((l) => `${l.code} · ${lang === 'nl' ? l.nom_nl : l.nom_fr}`).join(' › ') },
                { key: 'cap', label: t('salles.champ.capacites'), children: capacites(fiche) },
                { key: 'eq', label: t('salles.champ.equipements'), children: fiche.equipements.map((e) => libelle(e)).join(', ') || '—' },
                { key: 'pmr', label: t('salles.champ.pmr'), children: fiche.pmr ? t('salles.oui') : t('salles.non') },
                { key: 'mode', label: t('salles.champ.mode'), children: t(`salles.mode.${fiche.mode_confirmation}`) },
              ]} />
            </div>
            <Descriptions size="small" column={mobile ? 1 : 2} bordered style={{ marginBottom: 12 }} items={[
              { key: 'duree', label: t('salles.fiche.duree'), children: t('salles.fiche.duree.texte').replace('{min}', duree(fiche.duree_min_min, lang)).replace('{max}', duree(fiche.duree_max_min, lang)) },
              { key: 'prev', label: t('salles.fiche.prevenance'), children: t('salles.fiche.prevenance.texte').replace('{h}', String(fiche.prevenance_min_h)).replace('{j}', String(fiche.prevenance_max_j)) },
              { key: 'annul', label: t('salles.champ.annulation'), children: t('salles.fiche.annulation.texte').replace('{h}', String(fiche.annulation_delai_h)) },
              { key: 'tampons', label: t('salles.fiche.tampons'), children: t('salles.fiche.tampons.texte').replace('{avant}', String(fiche.tampon_avant_min)).replace('{apres}', String(fiche.tampon_apres_min)) },
              { key: 'horaires', label: t('salles.champ.horaires'), span: mobile ? 1 : 2, children: <span>{horaireTexte(fiche).map((x) => <div key={x}>{x}</div>)}</span> },
              ...(fiche.regles_fr ? [{ key: 'regles', label: t('salles.fiche.regles'), span: mobile ? 1 : 2, children: <span style={{ whiteSpace: 'pre-wrap' }}>{lang === 'nl' ? fiche.regles_nl : fiche.regles_fr}</span> }] : []),
            ]} />
            {/* 0.32.0 (étape 26 bis) : mise en place par configuration (consigne, plan) et éléments que la salle fait installer. */}
            <div className="salle-mep" style={{ marginBottom: 12 }}>
              <Typography.Title level={2} style={{ fontSize: 16 }}>{t('mep.titre')}</Typography.Title>
              <Typography.Paragraph style={{ marginBottom: 4 }}>
                {t('mep.installations.proposes').replace('{liste}', (fiche.installations || []).map((e) => libelle(e)).join(', ') || t('mep.installations.aucun'))}
              </Typography.Paragraph>
              <GestionPlans salle={fiche} gerer={gerer} onChange={setFiche} />
            </div>
            <Typography.Title level={2} style={{ fontSize: 16 }}>{t('salles.semaine.titre')}</Typography.Title>
            <SemaineSalle key={semaineAJour} salleId={fiche.id} depart={creneau?.date} creneau={creneau && rows.some((r) => r.id === fiche.id) ? creneau : null} />
            {/* 0.29.0 (point 2 ; SAL-08, SAL-10) : adresses d'agenda et d'écran, pour qui gère les salles. */}
            {gerer && <JetonsSalle salleId={fiche.id} active={!!fiche.is_active} />}
          </>
        )}
      </Drawer>

      <AssistantReservation salle={aReserver} ouvert={!!aReserver} onClose={() => setAReserver(null)}
        creneau={creneau && aReserver && rows.some((r) => r.id === aReserver.id) ? creneau : null}
        onDone={() => { setSemaineAJour((n) => n + 1); chercher(); }} />

      <FermeturesSalles ouvert={fermetures} onClose={() => setFermetures(false)} salleDepart={fiche}
        onChange={() => { setSemaineAJour((n) => n + 1); chercher(); }} />

      <SalleForm salle={edition && edition !== 'nouvelle' ? edition : null} ouvert={!!edition} onClose={() => setEdition(null)} onSaved={apresEnregistrement} />

      <Modal open={desactiver} title={t('salles.desactiver')} onCancel={() => { setDesactiver(false); setMotif(''); }}
        okText={t('salles.desactiver')} okButtonProps={{ danger: true, disabled: !motif.trim() }} onOk={confirmerDesactivation}>
        <Typography.Paragraph>{t('salles.desactiver.aide')}</Typography.Paragraph>
        {aAnnuler.length > 0 && (
          <Alert type="warning" showIcon style={{ marginBottom: 12 }} message={t('salles.desactiver.touchees')}
            description={<ul style={{ margin: 0, paddingInlineStart: 18 }}>{aAnnuler.map((r) => <li key={r.id}>{`${r.numero} · ${jourFr(r.date)} ${r.heure_debut}–${r.heure_fin}`}</li>)}</ul>} />
        )}
        <Input.TextArea value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={500} rows={3} aria-label={t('salles.motif')} placeholder={t('salles.motif')} />
      </Modal>
    </div>
  );
}
