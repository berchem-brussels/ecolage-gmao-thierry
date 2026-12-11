/**
 * Écran « Clés et badges » (0.29.0, étape 24, point 3 ; SAL-09 ; module « salles »), pour qui gère les salles.
 *   - « Remises en cours », « En retard », « Rendues » : clé, salle, réservation, personne, remise, retour prévu, état
 *     écrit (couleur jamais seule) ; « Rendue » note le retour, après confirmation ; export et impression (IMP-03).
 *   - « Clés et badges » : l'inventaire par salle (type et numéro, rien d'autre) ; ajouter, corriger le numéro,
 *     désactiver avec un motif (jamais pendant une remise).
 * La remise se fait depuis la fiche d'une réservation (RemiseCle.tsx). ?remise=<id> ouvre la remise (lien de l'avis de
 * retard).
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Descriptions, Empty, Form, Grid, Input, List, Modal, Radio, Segmented, Select, Space, Table, Tag, Typography, message } from 'antd';
import { Link, useSearchParams } from 'react-router-dom';
import api, { ApiError, qs } from '../api';
import { useI18n } from '../contexts/I18nContext';
import OutilsListe, { EnteteImpression, useImpression } from '../components/OutilsListe';
import { COULEUR_REMISE, heureLisible, personneDe, type Cle, type Remise } from '../cles';
import { jourFr } from '../reservations';
import { nomSalle, type Salle } from '../salles';

/** Rôle du groupe pour les lecteurs d'écran (comme FermeturesSalles.tsx : Ant Design ne le pose pas). */
const GROUPE_RADIO = { role: 'radiogroup' } as Record<string, string>;
type Vue = 'en_cours' | 'en_retard' | 'rendues' | 'cles';

export default function ClesPage() {
  const { t, lang, hint } = useI18n();
  const mobile = Grid.useBreakpoint().md === false;
  const [params, setParams] = useSearchParams();
  const [vue, setVue] = useState<Vue>('en_cours');
  const [remises, setRemises] = useState<Remise[]>([]);
  const [cles, setCles] = useState<Cle[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [rendre, setRendre] = useState<Remise | null>(null);
  const [fiche, setFiche] = useState<Remise | null>(null);
  const [edition, setEdition] = useState<Cle | 'nouvelle' | null>(null);
  const [desactiver, setDesactiver] = useState<Cle | null>(null);
  const [motif, setMotif] = useState('');
  const [salles, setSalles] = useState<Salle[]>([]);
  const [form] = Form.useForm<{ salle_id?: number; type: 'cle' | 'badge'; numero: string }>();
  const { enImpression, imprimer } = useImpression();
  const fail = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));
  const salleDe = (x: { lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string }) => `${lang === 'nl' ? x.lieu_nom_nl : x.lieu_nom_fr} (${x.lieu_code})`;
  const cle = (x: { type: string; numero: string }) => `${t(`cles.type.${x.type}`)} ${x.numero}`;

  const charger = useCallback(async () => {
    setLoading(true);
    setErreur(null);
    try {
      if (vue === 'cles') {
        const r = await api.page<Cle>(`/salles/cles${qs({ limit: 200 })}`);
        setCles(r.data); setTotal(r.pagination.total);
      } else {
        const r = await api.page<Remise>(`/salles/remises${qs({ etat: vue, limit: 200 })}`);
        setRemises(r.data); setTotal(r.pagination.total);
      }
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setLoading(false); }
  }, [vue, t]);
  useEffect(() => { charger(); }, [charger]);

  // Lien de l'avis de retard : la remise s'ouvre.
  useEffect(() => {
    const id = Number(params.get('remise'));
    if (!id || (fiche && fiche.id === id)) return;
    api.get<Remise>(`/salles/remises/${id}`).then(setFiche).catch(fail);
  }, [params]);
  const fermerFiche = () => { setFiche(null); const p = new URLSearchParams(params); p.delete('remise'); setParams(p, { replace: true }); };

  useEffect(() => {
    if (!edition) return;
    if (!salles.length) api.get<Salle[]>(`/salles${qs({ limit: 200 })}`).then((r) => setSalles(r.filter((s) => s.is_active))).catch(() => setSalles([]));
    form.resetFields();
    if (edition === 'nouvelle') form.setFieldsValue({ type: 'cle' });
    else form.setFieldsValue({ type: edition.type, numero: edition.numero, salle_id: edition.salle_id });
  }, [edition]);

  const confirmerRetour = async () => {
    if (!rendre) return;
    try {
      await api.post<Remise>(`/salles/remises/${rendre.id}/retour`, {});
      message.success(t('cles.rendue.ok').replace('{numero}', rendre.numero));
      setRendre(null); if (fiche && fiche.id === rendre.id) fermerFiche(); charger();
    } catch (e) { fail(e); }
  };
  const enregistrer = async () => {
    const v = await form.validateFields();
    try {
      if (edition === 'nouvelle') await api.post<Cle>('/salles/cles', { salle_id: v.salle_id, type: v.type, numero: v.numero.trim() });
      else if (edition) await api.put<Cle>(`/salles/cles/${edition.id}`, { numero: v.numero.trim() });
      message.success(t('cles.enregistree'));
      setEdition(null); charger();
    } catch (e) { fail(e); }
  };
  const confirmerDesactivation = async () => {
    if (!desactiver) return;
    try {
      await api.del<Cle>(`/salles/cles/${desactiver.id}`, { motif: motif.trim() });
      setDesactiver(null); setMotif(''); charger();
    } catch (e) { fail(e); }
  };
  const obligatoire = (v: unknown) => (v ? Promise.resolve() : Promise.reject(new Error(t('form.obligatoire'))));

  const etatRemise = (m: Remise) => <Tag color={COULEUR_REMISE[m.etat]}>{t(`cles.etat.${m.etat}`)}</Tag>;
  // Numéro, puis le jour et les heures en dessous : la colonne reste étroite et l'état reste visible sans défiler.
  const lienResa = (m: Remise) => (
    <Link to={`/reservations?reservation=${m.reservation_id}`}>
      <span style={{ whiteSpace: 'nowrap' }}>{m.reservation_numero}</span><br />
      <span style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{`${jourFr(m.reservation_date)} ${m.reservation_debut}–${m.reservation_fin}`}</span>
    </Link>
  );
  const colonnesRemises = [
    { title: t('cles.champ.cle'), key: 'cle', render: (_: unknown, m: Remise) => <Button type="link" style={{ padding: 0 }} onClick={() => setFiche(m)}>{cle(m)}</Button> },
    { title: t('salles.col.salle'), key: 'salle', render: (_: unknown, m: Remise) => salleDe(m) },
    { title: t('cles.col.reservation'), key: 'resa', render: (_: unknown, m: Remise) => lienResa(m) },
    { title: t('cles.champ.personne'), key: 'personne', render: (_: unknown, m: Remise) => personneDe({ prenom: m.personne_prenom, nom: m.personne_nom }) },
    // « Remis le » reste dans la fiche et l'export : sans lui, l'état se lit sans faire défiler le tableau.
    { title: t('cles.col.retour_prevu'), key: 'prevu', render: (_: unknown, m: Remise) => heureLisible(m.retour_prevu_le) },
    ...(vue === 'rendues' ? [{ title: t('cles.col.retour_le'), key: 'retour', render: (_: unknown, m: Remise) => heureLisible(m.retour_le) }] : []),
    { title: t('resa.col.etat'), key: 'etat', render: (_: unknown, m: Remise) => etatRemise(m) },
    ...(enImpression || vue === 'rendues' ? [] : [{ title: t('resa.col.actions'), key: 'actions', fixed: 'right' as const, render: (_: unknown, m: Remise) => (
      <Button size="small" className="no-print" onClick={() => setRendre(m)}>{t('cles.rendue')}</Button>
    ) }]),
  ];
  const etatCle = (k: Cle) => (!k.is_active ? <Tag>{t('cles.etat.inactive')}</Tag>
    : k.remise ? <Tag color={COULEUR_REMISE[k.remise.etat]}>{`${t(`cles.etat.${k.remise.etat}`)} · ${personneDe({ prenom: k.remise.personne_prenom, nom: k.remise.personne_nom })}`}</Tag>
      : <Tag color="green">{t('cles.etat.disponible')}</Tag>);
  const colonnesCles = [
    { title: t('cles.champ.type'), key: 'type', render: (_: unknown, k: Cle) => t(`cles.type.${k.type}`) },
    { title: t('cles.champ.numero'), key: 'numero', render: (_: unknown, k: Cle) => k.numero },
    { title: t('salles.col.salle'), key: 'salle', render: (_: unknown, k: Cle) => salleDe(k) },
    { title: t('resa.col.etat'), key: 'etat', render: (_: unknown, k: Cle) => etatCle(k) },
    { title: t('resa.col.actions'), key: 'actions', fixed: 'right' as const, render: (_: unknown, k: Cle) => (k.is_active ? (
      <Space wrap size={4}>
        <Button size="small" onClick={() => setEdition(k)}>{t('cles.corriger')}</Button>
        {!k.remise && <Button size="small" danger onClick={() => setDesactiver(k)}>{t('cles.desactiver')}</Button>}
      </Space>
    ) : null) },
  ];

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
        <Typography.Title level={1} style={{ fontSize: 22, margin: 0 }}>{t('nav.cles')}</Typography.Title>
        <Space wrap className="no-print">
          {vue === 'cles'
            ? <Button type="primary" onClick={() => setEdition('nouvelle')} className="cles-ajouter">{t('cles.ajouter')}</Button>
            : <OutilsListe chemin="/salles/remises/export" filtres={{ etat: vue }} onImprimer={imprimer} />}
        </Space>
      </div>
      <Typography.Paragraph type="secondary" className="no-print">{t('cles.intro')}</Typography.Paragraph>
      <Segmented<Vue> value={vue} onChange={setVue} vertical={mobile} block={mobile} style={{ marginBottom: 12 }} className="no-print" options={[
        { value: 'en_cours', label: t('cles.vue.en_cours') }, { value: 'en_retard', label: t('cles.vue.en_retard') },
        { value: 'rendues', label: t('cles.vue.rendues') }, { value: 'cles', label: t('cles.vue.cles') },
      ]} />
      {enImpression && <EnteteImpression titre={t(`cles.vue.${vue}`)} affichees={vue === 'cles' ? cles.length : remises.length} total={total} />}
      {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
      {vue === 'cles' ? (
        mobile ? (
          <List<Cle> loading={loading} dataSource={cles} locale={{ emptyText: <Empty description={t('cles.vide.cles')} /> }} renderItem={(k) => (
            <List.Item key={k.id} actions={k.is_active ? [<Button key="c" size="small" onClick={() => setEdition(k)}>{t('cles.corriger')}</Button>] : []}>
              <div><div style={{ fontWeight: 600 }}>{cle(k)}</div><div>{salleDe(k)}</div>{etatCle(k)}</div>
            </List.Item>
          )} />
        ) : <Table<Cle> rowKey="id" size="middle" loading={loading} dataSource={cles} columns={colonnesCles} scroll={{ x: 'max-content' }}
          pagination={enImpression ? false : { pageSize: 25, hideOnSinglePage: true }} locale={{ emptyText: <Empty description={t('cles.vide.cles')} /> }} />
      ) : mobile && !enImpression ? (
        <List<Remise> loading={loading} dataSource={remises} locale={{ emptyText: <Empty description={t(`cles.vide.${vue}`)} /> }} renderItem={(m) => (
          <List.Item key={m.id} actions={vue !== 'rendues' ? [<Button key="r" size="small" onClick={() => setRendre(m)}>{t('cles.rendue')}</Button>] : []}>
            <div>
              <Space wrap><Button type="link" style={{ padding: 0, fontWeight: 600 }} onClick={() => setFiche(m)}>{cle(m)}</Button>{etatRemise(m)}</Space>
              <div>{salleDe(m)}</div>
              <div style={{ color: 'var(--app-text-secondary)', fontSize: 13 }}>{`${personneDe({ prenom: m.personne_prenom, nom: m.personne_nom })} · ${t('cles.col.retour_prevu')} ${heureLisible(m.retour_prevu_le)}`}</div>
            </div>
          </List.Item>
        )} />
      ) : (
        <Table<Remise> rowKey="id" size="middle" loading={loading} dataSource={remises} columns={colonnesRemises} scroll={{ x: 'max-content' }}
          pagination={enImpression ? false : { pageSize: 25, hideOnSinglePage: true }} locale={{ emptyText: <Empty description={t(`cles.vide.${vue}`)} /> }} />
      )}

      <Modal open={!!fiche && !rendre} title={fiche ? cle(fiche) : ''} onCancel={fermerFiche} className="remise-fiche"
        footer={fiche && !fiche.retour_le ? [<Button key="f" onClick={fermerFiche}>{t('common.close')}</Button>, <Button key="r" type="primary" onClick={() => setRendre(fiche)}>{t('cles.rendue')}</Button>]
          : [<Button key="f" onClick={fermerFiche}>{t('common.close')}</Button>]}>
        {fiche && (
          <Descriptions size="small" column={1} bordered items={[
            { key: 'etat', label: t('resa.col.etat'), children: etatRemise(fiche) },
            { key: 'salle', label: t('salles.col.salle'), children: salleDe(fiche) },
            { key: 'resa', label: t('cles.col.reservation'), children: lienResa(fiche) },
            { key: 'personne', label: t('cles.champ.personne'), children: personneDe({ prenom: fiche.personne_prenom, nom: fiche.personne_nom }) },
            { key: 'remise', label: t('cles.col.remise_le'), children: heureLisible(fiche.remise_le) },
            { key: 'prevu', label: t('cles.col.retour_prevu'), children: heureLisible(fiche.retour_prevu_le) },
            ...(fiche.retour_le ? [{ key: 'retour', label: t('cles.col.retour_le'), children: heureLisible(fiche.retour_le) }] : []),
          ]} />
        )}
      </Modal>

      <Modal open={!!rendre} title={t('cles.rendue')} onCancel={() => setRendre(null)} okText={t('cles.rendue')} onOk={confirmerRetour}>
        {rendre && <Typography.Paragraph>{t('cles.rendue.confirmer').replace('{cle}', cle(rendre)).replace('{personne}', personneDe({ prenom: rendre.personne_prenom, nom: rendre.personne_nom }))}</Typography.Paragraph>}
      </Modal>

      <Modal open={!!edition} title={t(edition === 'nouvelle' ? 'cles.ajouter' : 'cles.corriger')} onCancel={() => setEdition(null)} onOk={enregistrer} okText={t('common.save')} destroyOnHidden>
        <Alert type="info" showIcon style={{ marginBottom: 12 }} message={t('cles.numero.seul')} />
        <Form form={form} layout="vertical" requiredMark={false}>
          {edition === 'nouvelle' && (
            <>
              <Form.Item name="salle_id" label={t('salles.col.salle')} tooltip={hint('cles.salle')} rules={[{ validator: (_, v) => obligatoire(v) }]}>
                <Select showSearch optionFilterProp="label" className="cle-salle" options={salles.map((s) => ({ value: s.id, label: `${nomSalle(s, lang)} (${s.lieu?.code})` }))} />
              </Form.Item>
              <Form.Item name="type" label={t('cles.champ.type')} tooltip={hint('cles.type')}>
                <Radio.Group {...GROUPE_RADIO} aria-label={t('cles.champ.type')} options={[{ value: 'cle', label: t('cles.type.cle') }, { value: 'badge', label: t('cles.type.badge') }]} />
              </Form.Item>
            </>
          )}
          <Form.Item name="numero" label={t('cles.champ.numero')} tooltip={hint('cles.numero')} rules={[{ required: true, whitespace: true, message: t('form.obligatoire') }, { max: 30 }]}>
            <Input maxLength={30} className="cle-numero" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal open={!!desactiver} title={t('cles.desactiver')} onCancel={() => { setDesactiver(null); setMotif(''); }} okText={t('cles.desactiver')}
        okButtonProps={{ danger: true, disabled: !motif.trim() }} onOk={confirmerDesactivation}>
        {desactiver && <Typography.Paragraph>{t('cles.desactiver.confirmer').replace('{cle}', cle(desactiver))}</Typography.Paragraph>}
        <Input.TextArea value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={500} rows={2} aria-label={t('salles.motif')} placeholder={t('cles.desactiver.motif')} />
      </Modal>
    </div>
  );
}
