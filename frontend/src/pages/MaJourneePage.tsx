/**
 * Ma journée (version 0.22.0, étape 18, point 4 ; cahier des charges OUV-01, OUV-14, DV-209) : les tâches de l'ouvrier,
 * et pour le chef d'équipe celles de ses équipes, en trois onglets « Aujourd'hui », « À venir » et « En retard ».
 * Le serveur dit quelles tâches la personne voit (GET /api/taches?vue=…, règle 15) ; l'écran ne filtre rien lui-même.
 * Une carte par tâche : heure prévue, lieu, priorité, danger et état, avec un bouton large pour ouvrir l'intervention.
 * Lisibilité (OUV-14) : caractères agrandis, contraste du thème, zones à toucher de 48 px.
 * Les avis d'affectation (point 3) mènent ici par /ma-journee?tache=ID, qui ouvre la fiche de la tâche.
 * 0.22.0 (point 5 ; OUV-02, OUV-03) : sur la fiche, les gros boutons « Démarrer », « Pause », « Reprendre » et « Terminer »
 * (confirmé), « Je l'ai déjà faite » (heures de début et de fin), heures réelles et temps travaillé, correction des heures le
 * jour même. Les boutons suivent ce que le serveur permet (actions de la tâche) ; le serveur refuse tout le reste.
 */
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, Badge, Button, Card, Descriptions, Drawer, Empty, Form, Grid, Input, List, Modal, Segmented, Space, Spin, Tag, Typography, message, theme } from 'antd';
import { CheckOutlined, ClockCircleOutlined, EditOutlined, EnvironmentOutlined, GlobalOutlined, PauseCircleOutlined, PhoneOutlined, PlayCircleOutlined, RightOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import api, { ApiError, qs } from '../api';
import { useI18n } from '../contexts/I18nContext';
import { useAuth } from '../contexts/AuthContext';
import { hasPermission, useRoles } from '../useRoles';
import { PhotosTache } from '../components/demandes/PhotosTache';
import PhotoLieu from '../components/demandes/PhotoLieu';
import { COULEUR_TACHE, type Intervention, type TacheJournee, type VueJournee, cheminTexte, duree } from '../demandes';

const VUES: VueJournee[] = ['jour', 'a_venir', 'en_retard'];
const COULEUR_PRIO: Record<string, string> = { P1: 'red', P2: 'volcano', P3: 'blue', P4: 'default' };
const TAILLE = 50;

/** État d'une tâche en mots ; « En pause » prime sur « En cours » (règle 16). */
function EtatTache({ t }: { t: Pick<TacheJournee, 'etat' | 'en_pause'> }) {
  const { t: tr } = useI18n();
  if (t.en_pause) return <Tag color="orange" icon={<PauseCircleOutlined aria-hidden />} style={{ marginInlineEnd: 0 }}>{tr('journee.en_pause')}</Tag>;
  return <Tag color={COULEUR_TACHE[t.etat]} style={{ marginInlineEnd: 0 }}>{tr(`tache.etat.${t.etat}`)}</Tag>;
}

/** Pour qui est la tâche, quand ce n'est pas la personne connectée (chef d'équipe, DV-209). */
function pourQui(x: Pick<TacheJournee, 'ouvriers' | 'equipe_nom_fr' | 'equipe_nom_nl'>, lang: 'fr' | 'nl'): string {
  const noms = x.ouvriers.map((o) => `${o.prenom} ${o.nom}`.trim());
  const equipe = lang === 'nl' ? x.equipe_nom_nl || x.equipe_nom_fr : x.equipe_nom_fr;
  return [...(equipe ? [equipe] : []), ...noms].join(', ');
}

export default function MaJourneePage() {
  // Rouge du danger pris du thème (DV-67), clair et sombre, jamais codé en dur.
  const { token } = theme.useToken();
  const { t, lang, setLang } = useI18n();
  const { user, roles, savePreferences } = useAuth();
  const catalogue = useRoles();
  // 0.22.0 (point 6 ; OUV-15) : langue en un appui, enregistrée sur la fiche de la personne (comme dans « Mon compte »).
  const autreLangue: 'fr' | 'nl' = lang === 'fr' ? 'nl' : 'fr';
  const changerLangue = () => { setLang(autreLangue); savePreferences({ preferred_lang: autreLangue }); };
  const chef = hasPermission(catalogue, roles, 'equipes:diriger');
  const mobile = Grid.useBreakpoint().md === false;
  const [params, setParams] = useSearchParams();
  const vue: VueJournee = VUES.includes(params.get('vue') as VueJournee) ? (params.get('vue') as VueJournee) : 'jour';
  const miennes = params.get('qui') === 'moi';
  const [rows, setRows] = useState<TacheJournee[]>([]);
  const [total, setTotal] = useState(0);
  const [jour, setJour] = useState<string | null>(null);
  const [retard, setRetard] = useState(0);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState(false);
  const [fiche, setFiche] = useState<Intervention | null>(null);
  const [ficheErreur, setFicheErreur] = useState(false);

  const charger = useCallback(async () => {
    setLoading(true);
    setErreur(false);
    const filtre = miennes && user ? { ouvrier_id: user.id } : {};
    try {
      const r = await api.page<TacheJournee>(`/taches${qs({ vue, ...filtre, limit: TAILLE })}`);
      setRows(r.data);
      setTotal(r.pagination.total);
      setJour(typeof r.meta?.jour === 'string' ? r.meta.jour : null);
      // Le nombre de tâches en retard reste visible sur l'onglet, quel que soit l'onglet ouvert.
      if (vue === 'en_retard') setRetard(r.pagination.total);
      else setRetard((await api.page<TacheJournee>(`/taches${qs({ vue: 'en_retard', ...filtre, limit: 1 })}`)).pagination.total);
    } catch { setRows([]); setTotal(0); setErreur(true); } finally { setLoading(false); }
  }, [vue, miennes, user]);
  useEffect(() => { charger(); }, [charger, user?.entite_active_id]);

  const ouverte = params.get('tache');
  const lireFiche = useCallback(() => {
    setFicheErreur(false);
    if (!ouverte) { setFiche(null); return; }
    api.get<Intervention>(`/taches/${ouverte}/intervention`).then(setFiche).catch(() => { setFiche(null); setFicheErreur(true); });
  }, [ouverte]);
  useEffect(() => { lireFiche(); }, [lireFiche]);
  /** Après un passage, une pause ou une correction : la fiche et la liste se relisent (le serveur dit le nouvel état). */
  const apres = () => { lireFiche(); charger(); };

  const changer = (cle: string, valeur: string | null) => {
    const p = new URLSearchParams(params);
    if (valeur) p.set(cle, valeur); else p.delete(cle);
    setParams(p);
  };
  const ouvrir = (x: TacheJournee) => changer('tache', String(x.id));
  const fermer = () => changer('tache', null);

  const quand = (x: TacheJournee) => {
    const heure = x.heure_debut ? x.heure_debut.slice(0, 5) : t('journee.sans_heure');
    if (vue === 'jour' || !x.date_prevue) return heure;
    return `${dayjs(x.date_prevue).locale(lang).format('ddd D MMM')} · ${heure}`;
  };
  const libelleVue = (v: VueJournee) => (v === 'en_retard' && retard > 0
    ? <span>{t(`journee.vue.${v}`)} <Badge count={retard} color="red" aria-label={t('journee.en_retard_n').replace('{n}', String(retard))} /></span>
    : t(`journee.vue.${v}`));
  const cat = (x: { categorie_libelle_fr: string | null; categorie_libelle_nl: string | null }) => (lang === 'nl' ? x.categorie_libelle_nl || x.categorie_libelle_fr : x.categorie_libelle_fr);

  return (
    <div className="journee">
      <div className="page-header" style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div>
          <Typography.Title level={1} style={{ fontSize: 24, margin: 0 }}>{t('nav.journee')}</Typography.Title>
          {jour && <Typography.Text type="secondary" style={{ fontSize: 16 }}>{dayjs(jour).locale(lang).format('dddd D MMMM YYYY')}</Typography.Text>}
        </div>
        {/* Le nom de l'autre langue écrit dans cette langue, pour qui ne lit pas l'écran (0.13.0, D1). */}
        <Button className="journee-langue" icon={<GlobalOutlined aria-hidden />} onClick={changerLangue} lang={autreLangue}>
          {autreLangue === 'nl' ? 'Nederlands' : 'Français'}
        </Button>
      </div>
      <Space direction="vertical" size={8} style={{ width: '100%', marginBottom: 12 }}>
        <Segmented block={mobile} size="large" className="journee-onglets" value={vue} aria-label={t('journee.onglets')}
          options={VUES.map((v) => ({ value: v, label: libelleVue(v) }))} onChange={(v) => changer('vue', v === 'jour' ? null : String(v))} />
        {chef && (
          <Segmented block={mobile} size="large" className="journee-onglets" value={miennes ? 'moi' : 'equipe'} aria-label={t('journee.qui')}
            options={[{ value: 'equipe', label: t('journee.qui.equipe') }, { value: 'moi', label: t('journee.qui.moi') }]}
            onChange={(v) => changer('qui', v === 'moi' ? 'moi' : null)} />
        )}
      </Space>
      {erreur && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={t('journee.erreur')} action={<Button onClick={charger}>{t('journee.reessayer')}</Button>} />}
      <List<TacheJournee> loading={loading} dataSource={rows} grid={mobile ? undefined : { gutter: 12, column: 2 }}
        locale={{ emptyText: <Empty description={t(`journee.vide.${vue}`)} /> }}
        renderItem={(x) => (
          <List.Item style={{ padding: mobile ? '6px 0' : undefined }}>
            <Card size="small" className="journee-carte" style={{ width: '100%', borderInlineStart: x.danger === 1 ? `4px solid ${token.colorError}` : undefined }}>
              <Space direction="vertical" size={6} style={{ width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Typography.Text strong style={{ fontSize: 20 }}><ClockCircleOutlined aria-hidden /> {quand(x)}</Typography.Text>
                  <Space size={4} wrap>
                    {x.danger === 1 && <Tag color="red" style={{ marginInlineEnd: 0 }}>{t('demande.danger.tag')}</Tag>}
                    {x.priorite && <Tag color={COULEUR_PRIO[x.priorite] || 'default'} style={{ marginInlineEnd: 0 }}>{x.priorite}</Tag>}
                    <EtatTache t={x} />
                  </Space>
                </div>
                <Typography.Text strong style={{ fontSize: 18 }}><EnvironmentOutlined aria-hidden /> {cheminTexte(x.lieu_chemin, lang) || t('journee.sans_lieu')}</Typography.Text>
                <Typography.Text style={{ fontSize: 17 }}>{x.titre}</Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 15 }}>{x.demande_numero}{cat(x) ? ` · ${cat(x)}` : ''}</Typography.Text>
                {!x.a_moi && <Typography.Text style={{ fontSize: 15 }}>{t('journee.pour')} {pourQui(x, lang)}</Typography.Text>}
                <Button type="primary" size="large" block className="journee-ouvrir" onClick={() => ouvrir(x)}
                  aria-label={`${t('journee.ouvrir')} ${x.demande_numero}`}>
                  {t('journee.ouvrir')} <RightOutlined aria-hidden />
                </Button>
              </Space>
            </Card>
          </List.Item>
        )} />
      {total > rows.length && <Typography.Paragraph type="secondary">{t('journee.plus').replace('{n}', String(total - rows.length))}</Typography.Paragraph>}
      <Drawer open={!!ouverte} onClose={fermer} width={mobile ? '100%' : 560} closable={{ 'aria-label': t('common.close') }}
        title={fiche ? `${t('journee.fiche')} ${fiche.demande.numero}` : t('journee.fiche')}>
        {ficheErreur && <Alert type="warning" showIcon message={t('journee.fiche_introuvable')} />}
        {!fiche && !ficheErreur && <Spin />}
        {fiche && <FicheIntervention f={fiche} onChange={apres} />}
      </Drawer>
    </div>
  );
}

/** Instant UTC du serveur (« AAAA-MM-JJ HH:MM:SS ») à l'heure du poste. */
const local = (sql: string) => dayjs(`${sql.replace(' ', 'T')}Z`);

type Saisie = { mode: 'deja' | 'corriger'; debut: string; fin?: string };

/** Gros boutons et heures de la tâche (OUV-03) : ce que le serveur permet, rien de plus. */
function ActionsIntervention({ x, service, onChange }: { x: Intervention['tache']; service: boolean; onChange: () => void }) {
  const { t, hint } = useI18n();
  const [envoi, setEnvoi] = useState(false);
  const [saisie, setSaisie] = useState<Saisie | null>(null);
  const [form] = Form.useForm<{ debut: string; fin?: string }>();
  const echec = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));
  const agir = async (appel: () => Promise<unknown>, ok: string) => {
    setEnvoi(true);
    try { await appel(); message.success(t(ok)); onChange(); } catch (e) { echec(e); } finally { setEnvoi(false); }
  };
  const demarrer = () => agir(() => api.post(`/taches/${x.id}/etat`, { etat: 'en_cours' }), 'journee.fait.demarree');
  const pause = () => agir(() => api.post(`/taches/${x.id}/pause`, {}), 'journee.fait.pause');
  const reprendre = () => agir(() => api.post(`/taches/${x.id}/reprise`, {}), 'journee.fait.reprise');
  // Confirmation dans une fenêtre du composant (pas Modal.confirm, qui sort du thème et de la langue de l'application).
  const [confirmer, setConfirmer] = useState(false);
  const terminer = () => setConfirmer(true);
  const confirmerFin = () => { setConfirmer(false); agir(() => api.post(`/taches/${x.id}/etat`, { etat: 'terminee' }), 'journee.fait.terminee'); };

  // Heures : le jour de référence est celui du début (tâche en cours) ou de la fin (tâche terminée), sinon aujourd'hui.
  const reference = x.etat === 'terminee' ? x.fin_reelle : x.debut_reel;
  const jourRef = reference ? local(reference) : dayjs();
  const ouvrirSaisie = (mode: Saisie['mode']) => {
    const hh = (sql: string | null | undefined) => (sql ? local(sql).format('HH:mm') : dayjs().format('HH:mm'));
    const v = mode === 'deja' ? { debut: dayjs().format('HH:mm'), fin: dayjs().format('HH:mm') }
      : { debut: hh(x.debut_reel), ...(x.etat === 'terminee' ? { fin: hh(x.fin_reelle) } : {}) };
    setSaisie({ mode, ...v });
    form.setFieldsValue(v);
  };
  const instantDe = (hhmm: string) => dayjs(`${jourRef.format('YYYY-MM-DD')}T${hhmm}`);
  const enregistrer = (v: { debut: string; fin?: string }) => {
    if (!saisie) return;
    const debut = instantDe(v.debut).toISOString();
    const fin = v.fin ? instantDe(v.fin).toISOString() : undefined;
    setSaisie(null);
    if (saisie.mode === 'deja') agir(() => api.post(`/taches/${x.id}/etat`, { etat: 'terminee', debut, fin }), 'journee.fait.terminee');
    else agir(() => api.put(`/taches/${x.id}/heures`, { debut, ...(fin ? { fin } : {}) }), 'journee.fait.heures');
  };
  const avecFin = saisie?.mode === 'deja' || (saisie?.mode === 'corriger' && x.etat === 'terminee');
  const pasFutur = (_: unknown, v?: string) => (!v || !instantDe(v).isAfter(dayjs().add(1, 'minute')) ? Promise.resolve() : Promise.reject(new Error(t('tache.heures.futur'))));

  const peutDemarrer = x.etat === 'a_faire' && x.actions.includes('en_cours');
  const dejaFaite = x.etat === 'a_faire' && x.actions.includes('terminee');
  const enCours = x.etat === 'en_cours' && x.actions.includes('terminee');
  // L'intervenant corrige le jour même ; le service sans limite (le serveur tranche : HEURES_JOUR_MEME).
  const corrigeable = (x.etat === 'en_cours' || x.etat === 'terminee') && !!reference && (service || jourRef.isSame(dayjs(), 'day'));
  const gros = (cle: string, icone: ReactNode, onClick: () => void, primaire = false) => (
    <Button key={cle} type={primaire ? 'primary' : 'default'} size="large" block className="journee-action" icon={icone} loading={envoi} onClick={onClick}>{t(cle)}</Button>
  );

  const heures: string[] = [];
  if (x.debut_reel) heures.push(`${t('journee.heures.debut')} ${local(x.debut_reel).format('HH:mm')}`);
  if (x.fin_reelle) heures.push(`${t('journee.heures.fin')} ${local(x.fin_reelle).format('HH:mm')}`);
  if (x.duree_travail_min !== null && x.duree_travail_min !== undefined) heures.push(`${t('journee.heures.travaille')} ${duree(x.duree_travail_min)}`);

  return (
    <div className="journee-actions">
      <Space direction="vertical" size={8} style={{ width: '100%' }}>
        {peutDemarrer && gros('journee.demarrer', <PlayCircleOutlined aria-hidden />, demarrer, true)}
        {/* 0.22.0 (point 8) : en_pause vaut 0 ou 1 (serveur) ; « && » sur 0 affichait « 0 » sous « Pause » (vu sur la capture). */}
        {enCours && !x.en_pause && gros('journee.pause', <PauseCircleOutlined aria-hidden />, pause)}
        {enCours && x.en_pause === 1 && gros('journee.reprendre', <PlayCircleOutlined aria-hidden />, reprendre, true)}
        {enCours && gros('tache.action.terminee', <CheckOutlined aria-hidden />, terminer, !x.en_pause)}
        {dejaFaite && <Button type="link" className="journee-lien" onClick={() => ouvrirSaisie('deja')}>{t('journee.deja_faite')}</Button>}
        {heures.length > 0 && <Typography.Text style={{ fontSize: 16 }}><ClockCircleOutlined aria-hidden /> {heures.join(' · ')}</Typography.Text>}
        {corrigeable && <Button type="link" className="journee-lien" icon={<EditOutlined aria-hidden />} onClick={() => ouvrirSaisie('corriger')}>{t('journee.corriger')}</Button>}
      </Space>
      <Modal open={confirmer} onCancel={() => setConfirmer(false)} onOk={confirmerFin} title={t('journee.terminer.titre')} width={380}
        okText={t('tache.action.terminee')} cancelText={t('common.cancel')} okButtonProps={{ size: 'large' }} cancelButtonProps={{ size: 'large' }}>
        <Typography.Paragraph>{t('journee.terminer.texte')}</Typography.Paragraph>
      </Modal>
      <Modal open={!!saisie} onCancel={() => setSaisie(null)} destroyOnHidden width={380}
        title={t(saisie?.mode === 'deja' ? 'journee.deja_faite' : 'journee.corriger')}
        okText={t(saisie?.mode === 'deja' ? 'tache.action.terminee' : 'common.save')} cancelText={t('common.cancel')}
        okButtonProps={{ size: 'large', htmlType: 'submit', form: 'journee-heures' }} cancelButtonProps={{ size: 'large' }}>
        <Typography.Paragraph type="secondary">{t('journee.heures.jour')} {jourRef.format('DD/MM/YYYY')}</Typography.Paragraph>
        <Form id="journee-heures" form={form} layout="vertical" onFinish={enregistrer} requiredMark={false}>
          <Form.Item name="debut" label={t('tache.heures.debut')} tooltip={hint('journee.heures.debut')} rules={[{ required: true, message: t('journee.heures.requise') }, { validator: pasFutur }]}>
            <Input type="time" size="large" />
          </Form.Item>
          {avecFin && (
            <Form.Item name="fin" label={t('tache.heures.fin')} tooltip={hint('journee.heures.fin')} dependencies={['debut']}
              rules={[{ required: true, message: t('journee.heures.requise') }, { validator: pasFutur },
                ({ getFieldValue }) => ({ validator: (_: unknown, v?: string) => (!v || !getFieldValue('debut') || v > getFieldValue('debut') ? Promise.resolve() : Promise.reject(new Error(t('tache.heures.ordre')))) })]}>
              <Input type="time" size="large" />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
}

/** Fiche d'intervention (OUV-02) : les gros boutons en tête, puis ce qu'il faut savoir sur place. */
function FicheIntervention({ f, onChange }: { f: Intervention; onChange: () => void }) {
  const { t, lang } = useI18n();
  const { roles } = useAuth();
  const service = hasPermission(useRoles(), roles, 'demandes:traiter');
  const { tache: x, demande: d } = f;
  const nom = (o: { prenom?: string; nom?: string } | null) => (o ? `${o.prenom || ''} ${o.nom || ''}`.trim() : '');
  const tel = (n: string | null | undefined) => (n ? <a href={`tel:${n.replace(/[^+\d]/g, '')}`} className="journee-tel"><PhoneOutlined aria-hidden /> {n}</a> : null);
  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }} className="journee-fiche">
      <Space size={4} wrap>
        {d.danger === 1 && <Tag color="red">{t('demande.danger.tag')}</Tag>}
        {d.priorite && <Tag color={COULEUR_PRIO[d.priorite] || 'default'}>{d.priorite}</Tag>}
        <EtatTache t={x} />
      </Space>
      <Typography.Title level={2} style={{ fontSize: 20, margin: 0 }}>{x.titre}</Typography.Title>
      <ActionsIntervention x={x} service={service} onChange={onChange} />
      {/* 0.22.0 (point 5 bis ; OUV-04, DV-211) : photos avant et après. */}
      <PhotosTache key={x.id} tacheId={x.id} etatTache={x.etat} />
      <Descriptions column={1} size="small" bordered labelStyle={{ width: 140 }}>
        <Descriptions.Item label={t('demande.champ.ou')}>{cheminTexte(d.lieu_chemin, lang)}</Descriptions.Item>
        {d.acces && <Descriptions.Item label={t('journee.acces')}><span style={{ whiteSpace: 'pre-wrap' }}>{d.acces.texte}</span></Descriptions.Item>}
        <Descriptions.Item label={t('demande.champ.quoi')}>
          {(lang === 'nl' ? d.categorie_libelle_nl || d.categorie_libelle_fr : d.categorie_libelle_fr) || ''}
          <div style={{ whiteSpace: 'pre-wrap' }}>{d.description}</div>
        </Descriptions.Item>
        {/* 0.22.1 (D1) : les consignes écrites à la qualification, rendues par le serveur, n'étaient pas montrées. */}
        {d.consignes && <Descriptions.Item label={t('journee.consignes.demande')}><span style={{ whiteSpace: 'pre-wrap' }}>{d.consignes}</span></Descriptions.Item>}
        {x.consignes && <Descriptions.Item label={t('journee.consignes.tache')}><span style={{ whiteSpace: 'pre-wrap' }}>{x.consignes}</span></Descriptions.Item>}
        {x.date_prevue && <Descriptions.Item label={t('tache.date')}>{dayjs(x.date_prevue).locale(lang).format('dddd D MMMM YYYY')}{x.heure_debut ? ` ${t('tache.a')} ${x.heure_debut.slice(0, 5)}` : ''}</Descriptions.Item>}
        {d.demandeur && <Descriptions.Item label={t('demande.champ.demandeur')}><div>{nom(d.demandeur)}</div>{tel(d.demandeur.telephone)}</Descriptions.Item>}
        {d.beneficiaire && <Descriptions.Item label={t('journee.beneficiaire')}><div>{d.beneficiaire.texte || nom(d.beneficiaire)}</div>{tel(d.beneficiaire.telephone)}</Descriptions.Item>}
      </Descriptions>
      {/* 0.22.0 (DV-101) : photo de l'endroit, pour reconnaître le lieu ; celle du plus proche lieu au-dessus, dite comme telle. */}
      <PhotoLieu photo={d.photo_lieu} />
    </Space>
  );
}
