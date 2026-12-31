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
 * 0.23.0 (étape 19, point 1 ; OUV-04, CLO-01) : compte rendu de l'intervenant, écrit ou dicté (micro du clavier), dans un
 * bloc sous les boutons et, facultatif, dans les fenêtres « Terminer » et « Je l'ai déjà faite » ; modifiable tant que le
 * serveur le dit (compte_rendu_modifiable) ; « Corrigé par le service le … » quand le gestionnaire l'a repris.
 * 0.23.0 (étape 19, point 2 ; OUV-05) : « Mettre en attente » (motif en gros boutons, précision facultative) quand le serveur
 * le permet (attente_possible) ; une tâche en attente montre son motif et un seul gros bouton « Reprendre le travail ».
 * 0.23.0 (étape 19, point 3 ; OUV-08, OUV-10) : « Signaler un autre problème » (lieu de l'intervention, catégorie en
 * tuiles, description ; la demande est celle de la personne) ; « Répartir » pour le chef d'équipe (membres de ses
 * équipes ou une équipe entière, date et heure), quand le serveur le permet (repartition).
 * 0.23.0 (étape 19, point 4 ; OUV-09) : signature du responsable du local (SignatureTache.tsx) ; exigée et absente,
 * « Terminer » et « Je l'ai déjà faite » ouvrent d'abord la fenêtre de signature.
 * 0.24.0 (étape 20, point 1 ; SEC-06, OUV-07) : avec du réseau, les onglets « Aujourd'hui » et « En retard » et les fiches
 * des tâches ouvertes sont gardés sur l'appareil (horsLigne.ts) ; sans réseau, l'écran les relit et dit de quand ils
 * datent ; au retour du réseau, tout se relit au serveur.
 * 0.25.0 (étape 21 A, point 1 ; PLA-07) : « Bon du jour (PDF) » sous les onglets, dans l'onglet « Aujourd'hui » et avec du
 * réseau : bon de travail de la journée de la personne, dans sa langue.
 * 0.25.0 (étape 21 A, point 2 ; PLA-09) : bandeau « Vous êtes de garde jusqu'au … » ou « Prochaine garde … » (sept jours).
 */
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Alert, Badge, Button, Card, Checkbox, Descriptions, Drawer, Empty, Form, Grid, Input, List, Modal, Radio, Segmented, Space, Spin, Tag, Typography, message, theme } from 'antd';
import ZoneTexte from '../components/ZoneTexte';
import { CheckOutlined, ClockCircleOutlined, EditOutlined, EnvironmentOutlined, FileTextOutlined, GlobalOutlined, HourglassOutlined, PauseCircleOutlined, PhoneOutlined, PlayCircleOutlined, RightOutlined, SafetyOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import type { Dayjs } from 'dayjs';
import TuilesCategories, { type CategorieChoisie } from '../components/demandes/TuilesCategories';
import { ChampDate, ChampHeure, useSaisieRetenue } from '../components/ChampDate';
import { texteObligatoire } from '../validation';
import dayjs from 'dayjs';
import api, { ApiError, qs } from '../api';
import { useI18n } from '../contexts/I18nContext';
import { useAuth } from '../contexts/AuthContext';
import { hasPermission, useRoles } from '../useRoles';
import { PhotosTache } from '../components/demandes/PhotosTache';
import PhotoLieu from '../components/demandes/PhotoLieu';
import { SignatureIntervention } from '../components/demandes/SignatureTache';
import ListeControle from '../components/demandes/ListeControle';
import { COULEUR_TACHE, type Intervention, type TacheJournee, type VueJournee, cheminTexte, duree } from '../demandes';
import { estHorsReseau, ficheGardee, garderFiche, garderJournee, garderSession, journeeGardee, preparerFiches } from '../horsLigne';
import { type Brouillon, executer } from '../fileEnvoi';
import { AEnvoyer, useFileEnvoi } from '../components/AEnvoyer';
import { EVENEMENT } from '../fileEnvoi';
import { useEnLigne } from '../components/BandeauConnexion';
import BoutonBon from '../components/BoutonBon';
import MiseEnPlace from '../components/salles/MiseEnPlace';
import { texteAjustement } from '../reservations';
import type { Garde } from '../components/GardesPanel';

const VUES: VueJournee[] = ['jour', 'a_venir', 'en_retard'];
const COULEUR_PRIO: Record<string, string> = { P1: 'red', P2: 'volcano', P3: 'blue', P4: 'default' };
const TAILLE = 50;

/** État d'une tâche en mots ; « En attente » (0.23.0) puis « En pause » priment sur « En cours » (règle 16). */
function EtatTache({ t }: { t: Pick<TacheJournee, 'etat' | 'en_pause' | 'en_attente'> }) {
  const { t: tr } = useI18n();
  if (t.en_attente === 1) return <Tag color="orange" icon={<HourglassOutlined aria-hidden />} style={{ marginInlineEnd: 0 }}>{tr('journee.en_attente')}</Tag>;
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
  // 0.24.0 (point 1) : instant de la copie gardée sur l'appareil quand l'écran la montre faute de réseau ; null sinon.
  const [gardeLe, setGardeLe] = useState<string | null>(null);
  // 0.25.0 (étape 21 A, point 2 ; PLA-09) : garde de la personne, en cours ou dans les sept jours (avec réseau).
  const [maGarde, setMaGarde] = useState<Garde | null>(null);
  useEffect(() => {
    if (!jour || gardeLe || !user) { setMaGarde(null); return; }
    api.page<Garde>(`/gardes${qs({ du: jour, au: dayjs(jour).add(7, 'day').format('YYYY-MM-DD'), user_id: user.id, limit: 5 })}`)
      .then((r) => setMaGarde((Array.isArray(r.data) ? r.data : []).find((g) => g.user_id === user.id) || null)).catch(() => setMaGarde(null));
  }, [jour, gardeLe, user?.id]);
  const [ficheGardeeLe, setFicheGardeeLe] = useState<string | null>(null);
  const [absenteHorsLigne, setAbsenteHorsLigne] = useState(false);
  const enLigne = useEnLigne();
  const qui: 'equipe' | 'moi' = miennes ? 'moi' : 'equipe';
  // 0.24.0 (point 2) : tâches dont une action attend encore l'envoi (étiquette « À envoyer » sur la carte).
  const file = useFileEnvoi();
  const enAttente = new Set(file.map((a) => a.tache_id));

  /**
   * 0.24.0 (point 1 ; SEC-06) : avec du réseau, garde la session réduite, les deux onglets « Aujourd'hui » et
   * « En retard » et les fiches de leurs tâches ouvertes ; rien pour une personne qui ne réalise pas d'interventions.
   */
  const garder = useCallback(async (filtre: { ouvrier_id?: number }) => {
    // 0.34.0 (« Voir comme ») : rien de la personne vue n'est gardé sur l'appareil de l'acteur.
    if (!user || user.vue || !catalogue.length || !(await garderSession(user, catalogue))) return;
    const listes: TacheJournee[] = [];
    for (const v of ['jour', 'en_retard'] as const) {
      const r = await api.page<TacheJournee>(`/taches${qs({ vue: v, ...filtre, limit: TAILLE })}`);
      await garderJournee(user.id, v, qui, { rows: r.data, total: r.pagination.total, jour: typeof r.meta?.jour === 'string' ? r.meta.jour : null });
      listes.push(...r.data);
    }
    await preparerFiches(user.id, listes, (id) => api.get<Intervention>(`/taches/${id}/intervention`));
  }, [user, catalogue, qui]);

  const charger = useCallback(async () => {
    setLoading(true);
    setErreur(false);
    setAbsenteHorsLigne(false);
    const filtre = miennes && user ? { ouvrier_id: user.id } : {};
    try {
      const r = await api.page<TacheJournee>(`/taches${qs({ vue, ...filtre, limit: TAILLE })}`);
      setRows(r.data);
      setTotal(r.pagination.total);
      setJour(typeof r.meta?.jour === 'string' ? r.meta.jour : null);
      setGardeLe(null);
      // Le nombre de tâches en retard reste visible sur l'onglet, quel que soit l'onglet ouvert.
      if (vue === 'en_retard') setRetard(r.pagination.total);
      else setRetard((await api.page<TacheJournee>(`/taches${qs({ vue: 'en_retard', ...filtre, limit: 1 })}`)).pagination.total);
      garder(filtre).catch(() => undefined);
    } catch (e) {
      const copie = estHorsReseau(e) ? await journeeGardee(vue, qui) : null;
      if (copie) {
        setRows(copie.rows); setTotal(copie.total); setJour(copie.jour); setGardeLe(copie.garde_le);
        setRetard((await journeeGardee('en_retard', qui))?.total ?? 0);
      } else {
        setRows([]); setTotal(0); setGardeLe(null);
        if (estHorsReseau(e)) setAbsenteHorsLigne(true); else setErreur(true);
      }
    } finally { setLoading(false); }
  }, [vue, miennes, user, qui, garder]);
  useEffect(() => { charger(); }, [charger, user?.entite_active_id]);

  const ouverte = params.get('tache');
  const lireFiche = useCallback(() => {
    setFicheErreur(false);
    setFicheGardeeLe(null);
    if (!ouverte) { setFiche(null); return; }
    api.get<Intervention>(`/taches/${ouverte}/intervention`)
      .then((f) => { setFiche(f); if (user) void garderFiche(user.id, f); })
      .catch(async (e) => {
        const copie = estHorsReseau(e) ? await ficheGardee(ouverte) : null;
        if (copie) { setFiche(copie.fiche); setFicheGardeeLe(copie.garde_le); } else { setFiche(null); setFicheErreur(true); }
      });
  }, [ouverte, user]);
  useEffect(() => { lireFiche(); }, [lireFiche]);
  // 0.24.0 (point 1) : au retour du réseau, la journée et la fiche ouverte se relisent au serveur (seulement quand le
  // réseau revient : la dépendance est voulue réduite à enLigne).
  useEffect(() => { if (enLigne && (gardeLe || absenteHorsLigne || ficheGardeeLe)) { charger(); lireFiche(); } }, [enLigne]);
  // 0.24.0 (point 2) : quand des actions gardées sont parties, la journée et la fiche se relisent au serveur.
  useEffect(() => {
    const h = (e: Event) => { if ((e as CustomEvent).detail?.envoyees > 0) { charger(); lireFiche(); } };
    window.addEventListener(EVENEMENT, h);
    return () => window.removeEventListener(EVENEMENT, h);
  }, [charger, lireFiche]);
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
    ? <span>{t(`journee.vue.${v}`)} <Badge count={retard} color="red" aria-label={retard === 1 ? t('journee.en_retard_un') : t('journee.en_retard_n').replace('{n}', String(retard))} /></span>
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
        {/* 0.25.0 (étape 21 A, point 1 ; PLA-07) : bon de travail de la journée, dans la langue de l'ouvrier ; besoin du réseau. */}
        {vue === 'jour' && jour && !gardeLe && (
          <BoutonBon chemin={`/taches/bon-du-jour?date=${jour}`} libelle={t('bon.jour')} className="journee-bon" />
        )}
      </Space>
      {maGarde && (
        <Alert type={maGarde.en_cours ? 'warning' : 'info'} showIcon icon={<SafetyOutlined aria-hidden />} className="journee-garde" style={{ marginBottom: 12 }}
          message={(maGarde.en_cours ? t('garde.journee.en_cours') : t('garde.journee.prochaine'))
            .replace('{debut}', dayjs(maGarde.debut.replace(' ', 'T')).format('DD/MM HH:mm')).replace('{fin}', dayjs(maGarde.fin.replace(' ', 'T')).format('DD/MM HH:mm'))} />
      )}
      <AEnvoyer />
      {erreur && <Alert type="error" showIcon style={{ marginBottom: 12 }} message={t('journee.erreur')} action={<Button onClick={charger}>{t('journee.reessayer')}</Button>} />}
      {/* 0.24.0 (point 1 ; OUV-07) : copie gardée sur l'appareil, montrée faute de réseau, avec son heure. */}
      {gardeLe && <Alert type="info" showIcon style={{ marginBottom: 12 }} data-testid="journee-gardee"
        message={t('journee.hors_ligne.gardee').replace('{heure}', dayjs(gardeLe).format('HH:mm'))} />}
      {absenteHorsLigne && <Alert type="warning" showIcon style={{ marginBottom: 12 }} data-testid="journee-absente"
        message={t(vue === 'a_venir' ? 'journee.hors_ligne.a_venir' : 'journee.hors_ligne.absente')} />}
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
                    {enAttente.has(x.id) && <Tag color="blue" style={{ marginInlineEnd: 0 }}>{t('envoi.a_envoyer')}</Tag>}
                    {x.priorite && <Tag color={COULEUR_PRIO[x.priorite] || 'default'} style={{ marginInlineEnd: 0 }}>{x.priorite}</Tag>}
                    <EtatTache t={x} />
                  </Space>
                </div>
                <Typography.Text strong style={{ fontSize: 18 }}><EnvironmentOutlined aria-hidden /> {cheminTexte(x.lieu_chemin, lang) || t('journee.sans_lieu')}</Typography.Text>
                <Typography.Text style={{ fontSize: 17 }}>{x.titre}</Typography.Text>
                <Typography.Text type="secondary" style={{ fontSize: 15 }}>{x.demande_numero}{cat(x) ? ` · ${cat(x)}` : ''}</Typography.Text>
                {x.en_attente === 1 && x.attente_motif && <Typography.Text style={{ fontSize: 15 }}><HourglassOutlined aria-hidden /> {lang === 'nl' ? x.attente_motif.libelle_nl : x.attente_motif.libelle_fr}</Typography.Text>}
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
        {ficheErreur && <Alert type="warning" showIcon message={t(enLigne ? 'journee.fiche_introuvable' : 'journee.hors_ligne.fiche_absente')} />}
        {ficheGardeeLe && <Alert type="info" showIcon style={{ marginBottom: 12 }} data-testid="fiche-gardee"
          message={t('journee.hors_ligne.fiche_gardee').replace('{heure}', dayjs(ficheGardeeLe).format('HH:mm'))} />}
        {!fiche && !ficheErreur && <Spin />}
        {fiche && <FicheIntervention f={fiche} onChange={apres} />}
      </Drawer>
    </div>
  );
}

/** Instant UTC du serveur (« AAAA-MM-JJ HH:MM:SS ») à l'heure du poste. */
const local = (sql: string) => dayjs(`${sql.replace(' ', 'T')}Z`);

type Saisie = { mode: 'deja' | 'corriger'; debut: string; fin?: string };

/** 0.23.0 (point 1) : le compte rendu ne part que s'il change (le serveur retire les espaces aux bords). */
const crChange = (saisi: string | undefined, actuel: string | null) => (saisi ?? '').trim() !== (actuel ?? '');
const CR_MAX = 2000;
/** Groupe de boutons nommé (DV-145) : le type d'Ant Design refuse « role » en propriété directe. */
const GROUPE_RADIO = { role: 'radiogroup' } as Record<string, string>;

/**
 * 0.24.0 (étape 20, point 2 ; OUV-07) : passe un geste à la file d'envoi. Parti : message habituel ; gardé sur l'appareil
 * faute de réseau : « Enregistré sur cet appareil, part au retour du réseau » ; refus du serveur : son message.
 */
function useAgir(x: { id: number; demande_numero: string }, onChange: () => void, setEnvoi: (v: boolean) => void, echec: (e: unknown) => void) {
  const { t } = useI18n();
  const { user } = useAuth();
  return async (b: Omit<Brouillon, 'tache_id' | 'demande_numero'>, ok: string): Promise<boolean> => {
    if (!user) return false;
    setEnvoi(true);
    try {
      const r = await executer(user.id, { ...b, tache_id: x.id, demande_numero: x.demande_numero });
      if (r.statut === 'envoyee') message.success(t(ok)); else message.info(t('envoi.garde'));
      onChange();
      return true;
    } catch (e) { echec(e); return false; } finally { setEnvoi(false); }
  };
}

/** Gros boutons et heures de la tâche (OUV-03) : ce que le serveur permet, rien de plus. */
function ActionsIntervention({ x, service, onChange, onSigner }: { x: Intervention['tache']; service: boolean; onChange: () => void; onSigner: () => void }) {
  const { t, hint } = useI18n();
  const [envoi, setEnvoi] = useState(false);
  const [saisie, setSaisie] = useState<Saisie | null>(null);
  const [form] = Form.useForm<{ debut: string; fin?: string; compte_rendu?: string }>();
  const echec = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));
  // 0.24.0 (étape 20, point 2 ; OUV-07) : chaque geste passe par la file d'envoi : il part tout de suite avec du réseau,
  // sinon il est gardé sur l'appareil avec son heure et part au retour du réseau (fileEnvoi.ts).
  const agir = useAgir(x, onChange, setEnvoi, echec);
  const demarrer = () => agir({ type: 'demarrer', methode: 'POST', chemin: `/taches/${x.id}/etat`, corps: { etat: 'en_cours' } }, 'journee.fait.demarree');
  const pause = () => agir({ type: 'pause', methode: 'POST', chemin: `/taches/${x.id}/pause`, corps: {} }, 'journee.fait.pause');
  const reprendre = () => agir({ type: 'reprise', methode: 'POST', chemin: `/taches/${x.id}/reprise`, corps: {} }, 'journee.fait.reprise');
  // Confirmation dans une fenêtre du composant (pas Modal.confirm, qui sort du thème et de la langue de l'application).
  const [confirmer, setConfirmer] = useState(false);
  // 0.23.0 (point 1 ; OUV-04) : compte rendu facultatif avec « Terminer », prérempli avec celui déjà écrit.
  const [crFin, setCrFin] = useState('');
  // 0.23.0 (point 4 ; OUV-09) : signature exigée et absente : la fenêtre de signature s'ouvre d'abord (le serveur refuse sinon).
  const signatureManque = !service && x.signature?.exigee === 1 && x.signature.donnee !== 1;
  // 0.36.0 (point 5 ; PRE-04) : liste de contrôle incomplète : on y renvoie d'abord (le serveur refuse sinon).
  const controlesManquent = !!x.controles && x.controles.total > 0 && !x.controles.complete;
  const avantFin = (suite: () => void) => () => {
    if (controlesManquent) { message.warning(t('ctl.avant')); document.getElementById('liste-controle-titre')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (signatureManque) { message.info(t('signature.avant')); onSigner(); } else suite();
  };
  const terminer = avantFin(() => { setCrFin(x.compte_rendu || ''); setConfirmer(true); });
  const confirmerFin = () => {
    setConfirmer(false);
    const cr = crChange(crFin, x.compte_rendu) ? { compte_rendu: crFin } : {};
    agir({ type: 'terminer', methode: 'POST', chemin: `/taches/${x.id}/etat`, corps: { etat: 'terminee', ...cr } }, 'journee.fait.terminee');
  };

  // Heures : le jour de référence est celui du début (tâche en cours) ou de la fin (tâche terminée), sinon aujourd'hui.
  const reference = x.etat === 'terminee' ? x.fin_reelle : x.debut_reel;
  const jourRef = reference ? local(reference) : dayjs();
  const ouvrirSaisie = (mode: Saisie['mode']) => {
    const hh = (sql: string | null | undefined) => (sql ? local(sql).format('HH:mm') : dayjs().format('HH:mm'));
    const v = mode === 'deja' ? { debut: dayjs().format('HH:mm'), fin: dayjs().format('HH:mm'), compte_rendu: x.compte_rendu || '' }
      : { debut: hh(x.debut_reel), ...(x.etat === 'terminee' ? { fin: hh(x.fin_reelle) } : {}) };
    setSaisie({ mode, ...v });
    form.setFieldsValue(v);
  };
  const instantDe = (hhmm: string) => dayjs(`${jourRef.format('YYYY-MM-DD')}T${hhmm}`);
  const enregistrer = (v: { debut: string; fin?: string; compte_rendu?: string }) => {
    if (!saisie) return;
    const debut = instantDe(v.debut).toISOString();
    const fin = v.fin ? instantDe(v.fin).toISOString() : undefined;
    setSaisie(null);
    const cr = crChange(v.compte_rendu, x.compte_rendu) ? { compte_rendu: v.compte_rendu } : {};
    if (saisie.mode === 'deja') agir({ type: 'terminer', methode: 'POST', chemin: `/taches/${x.id}/etat`, corps: { etat: 'terminee', debut, fin, ...cr } }, 'journee.fait.terminee');
    else agir({ type: 'heures', methode: 'PUT', chemin: `/taches/${x.id}/heures`, corps: { debut, ...(fin ? { fin } : {}) } }, 'journee.fait.heures');
  };
  const avecFin = saisie?.mode === 'deja' || (saisie?.mode === 'corriger' && x.etat === 'terminee');
  const pasFutur = (_: unknown, v?: string) => (!v || !instantDe(v).isAfter(dayjs().add(1, 'minute')) ? Promise.resolve() : Promise.reject(new Error(t('tache.heures.futur'))));

  // 0.23.0 (point 2 ; OUV-05) : mise en attente motivée et reprise.
  const { lang } = useI18n();
  const [attente, setAttente] = useState(false);
  const [motifAttente, setMotifAttente] = useState<number | null>(null);
  const [precision, setPrecision] = useState('');
  const ouvrirAttente = () => { setMotifAttente(null); setPrecision(''); setAttente(true); };
  const confirmerAttente = () => {
    if (!motifAttente) return;
    setAttente(false);
    agir({ type: 'attente', methode: 'POST', chemin: `/taches/${x.id}/attente`, corps: { motif_id: motifAttente, ...(precision.trim() ? { commentaire: precision.trim() } : {}) } }, 'journee.fait.attente');
  };
  const finAttente = () => agir({ type: 'fin_attente', methode: 'POST', chemin: `/taches/${x.id}/fin-attente`, corps: {} }, 'journee.fait.fin_attente');
  const libelleMotif = (m: { libelle_fr: string; libelle_nl: string }) => (lang === 'nl' ? m.libelle_nl || m.libelle_fr : m.libelle_fr);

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
  if (x.duree_travail_min !== null && x.duree_travail_min !== undefined) heures.push(`${t('journee.heures.travaille')} ${x.duree_travail_min ? duree(x.duree_travail_min) : t('journee.heures.moins_minute')}`);

  return (
    <div className="journee-actions">
      <Space direction="vertical" size={8} style={{ width: '100%' }}>
        {x.en_attente === 1 && (
          <Alert type="warning" showIcon icon={<HourglassOutlined aria-hidden />} className="journee-attente"
            message={<span style={{ fontSize: 17 }}>{`${t('journee.en_attente')} : ${x.attente_motif ? libelleMotif(x.attente_motif) : ''}`}{x.attente_depuis ? ` (${t('journee.attente.depuis')} ${local(x.attente_depuis).format('DD/MM HH:mm')})` : ''}</span>}
            description={x.attente_commentaire ? <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{x.attente_commentaire}</span> : undefined} />
        )}
        {x.en_attente === 1 && gros('journee.attente.reprendre', <PlayCircleOutlined aria-hidden />, finAttente, true)}
        {peutDemarrer && gros('journee.demarrer', <PlayCircleOutlined aria-hidden />, demarrer, true)}
        {/* 0.22.0 (point 8) : en_pause vaut 0 ou 1 (serveur) ; « && » sur 0 affichait « 0 » sous « Pause » (vu sur la capture). */}
        {enCours && !x.en_pause && gros('journee.pause', <PauseCircleOutlined aria-hidden />, pause)}
        {enCours && x.en_pause === 1 && gros('journee.reprendre', <PlayCircleOutlined aria-hidden />, reprendre, true)}
        {enCours && gros('tache.action.terminee', <CheckOutlined aria-hidden />, terminer, !x.en_pause)}
        {x.attente_possible === 1 && gros('journee.attente.mettre', <HourglassOutlined aria-hidden />, ouvrirAttente)}
        {dejaFaite && <Button type="link" className="journee-lien" onClick={avantFin(() => ouvrirSaisie('deja'))}>{t('journee.deja_faite')}</Button>}
        {heures.length > 0 && <Typography.Text style={{ fontSize: 16 }}><ClockCircleOutlined aria-hidden /> {heures.join(' · ')}</Typography.Text>}
        {corrigeable && <Button type="link" className="journee-lien" icon={<EditOutlined aria-hidden />} onClick={() => ouvrirSaisie('corriger')}>{t('journee.corriger')}</Button>}
      </Space>
      <Modal open={confirmer} onCancel={() => setConfirmer(false)} onOk={confirmerFin} title={t('journee.terminer.titre')} width={380}
        okText={t('tache.action.terminee')} cancelText={t('common.cancel')} okButtonProps={{ size: 'large' }} cancelButtonProps={{ size: 'large' }}>
        <Typography.Paragraph>{t('journee.terminer.texte')}</Typography.Paragraph>
        <label htmlFor={`journee-cr-fin-${x.id}`} style={{ display: 'block', marginBottom: 4 }}>{t('journee.compte_rendu.facultatif')}</label>
        <ZoneTexte id={`journee-cr-fin-${x.id}`} className="journee-compte-rendu" rows={4} maxLength={CR_MAX} showCount value={crFin}
          onChange={(e) => setCrFin(e.target.value)} aria-describedby={`journee-cr-fin-aide-${x.id}`} />
        <Typography.Text type="secondary" id={`journee-cr-fin-aide-${x.id}`} style={{ display: 'block', marginTop: 22, fontSize: 14 }}>{t('journee.compte_rendu.aide')}</Typography.Text>
      </Modal>
      <Modal open={attente} onCancel={() => setAttente(false)} onOk={confirmerAttente} width={420} title={t('journee.attente.titre')}
        okText={t('journee.attente.mettre')} cancelText={t('common.cancel')} okButtonProps={{ size: 'large', disabled: !motifAttente }} cancelButtonProps={{ size: 'large' }}>
        <Radio.Group className="journee-motifs" value={motifAttente} onChange={(e) => setMotifAttente(e.target.value)} optionType="button" buttonStyle="solid"
          {...GROUPE_RADIO} aria-label={t('journee.attente.motifs')} style={{ display: 'grid', gap: 8, width: '100%' }}>
          {(x.motifs_attente || []).map((m) => (
            <Radio.Button key={m.id} value={m.id} style={{ height: 'auto', minHeight: 48, lineHeight: 1.3, padding: '12px 16px', fontSize: 17, whiteSpace: 'normal', borderRadius: 6 }}>{libelleMotif(m)}</Radio.Button>
          ))}
        </Radio.Group>
        <label htmlFor={`journee-attente-${x.id}`} style={{ display: 'block', margin: '12px 0 4px' }}>{t('journee.attente.commentaire')}</label>
        <ZoneTexte id={`journee-attente-${x.id}`} rows={2} maxLength={500} showCount value={precision} onChange={(e) => setPrecision(e.target.value)}
          aria-describedby={`journee-attente-aide-${x.id}`} />
        <Typography.Text type="secondary" id={`journee-attente-aide-${x.id}`} style={{ display: 'block', marginTop: 22, fontSize: 14 }}>{`${hint('journee.attente.commentaire')} ${t('journee.attente.effet')}`}</Typography.Text>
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
          {saisie?.mode === 'deja' && (
            <Form.Item name="compte_rendu" label={t('journee.compte_rendu.facultatif')} tooltip={hint('journee.compte_rendu')}>
              <ZoneTexte className="journee-compte-rendu" rows={4} maxLength={CR_MAX} showCount />
            </Form.Item>
          )}
        </Form>
      </Modal>
    </div>
  );
}

/** 0.23.0 (point 1 ; OUV-04, CLO-01) : compte rendu de la tâche, lu et écrit par l'intervenant, corrigé par le service. */
function CompteRenduIntervention({ x, onChange }: { x: Intervention['tache']; onChange: () => void }) {
  const { t, hint } = useI18n();
  const [ouvert, setOuvert] = useState(false);
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const agir = useAgir(x, onChange, setEnvoi, (e) => message.error(e instanceof ApiError ? e.message : t('common.error')));
  const ouvrir = () => { setTexte(x.compte_rendu || ''); setOuvert(true); };
  const enregistrer = async () => {
    if (!crChange(texte, x.compte_rendu)) { setOuvert(false); return; }
    if (await agir({ type: 'compte_rendu', methode: 'PUT', chemin: `/taches/${x.id}/compte-rendu`, corps: { compte_rendu: texte } }, 'journee.fait.compte_rendu')) setOuvert(false);
  };
  if (!x.compte_rendu && x.compte_rendu_modifiable !== 1) return null;
  return (
    <section className="journee-compte-rendu-bloc" aria-labelledby={`journee-cr-titre-${x.id}`}>
      <Typography.Title level={3} id={`journee-cr-titre-${x.id}`} style={{ fontSize: 18, margin: '0 0 6px' }}><FileTextOutlined aria-hidden /> {t('journee.compte_rendu')}</Typography.Title>
      {x.compte_rendu && (
        <>
          <Typography.Paragraph style={{ fontSize: 17, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', marginBottom: 4 }}>{x.compte_rendu}</Typography.Paragraph>
          {x.compte_rendu_le && (
            <Typography.Text type="secondary" style={{ fontSize: 14, display: 'block', marginBottom: 8 }}>
              {`${t(x.compte_rendu_service === 1 ? 'journee.compte_rendu.service' : 'journee.compte_rendu.le')} ${local(x.compte_rendu_le).format('DD/MM/YYYY HH:mm')}`}
            </Typography.Text>
          )}
        </>
      )}
      {x.compte_rendu_modifiable === 1 && (
        <Button size="large" block className="journee-action" icon={<EditOutlined aria-hidden />} onClick={ouvrir}>
          {t(x.compte_rendu ? 'journee.compte_rendu.modifier' : 'journee.compte_rendu.ecrire')}
        </Button>
      )}
      <Modal open={ouvert} onCancel={() => setOuvert(false)} onOk={enregistrer} confirmLoading={envoi} width={420} destroyOnHidden
        title={t('journee.compte_rendu')} okText={t('common.save')} cancelText={t('common.cancel')} okButtonProps={{ size: 'large' }} cancelButtonProps={{ size: 'large' }}>
        <label htmlFor={`journee-cr-${x.id}`} className="sr-only">{t('journee.compte_rendu')}</label>
        <ZoneTexte id={`journee-cr-${x.id}`} className="journee-compte-rendu" rows={6} maxLength={CR_MAX} showCount value={texte}
          onChange={(e) => setTexte(e.target.value)} aria-describedby={`journee-cr-aide-${x.id}`} />
        <Typography.Text type="secondary" id={`journee-cr-aide-${x.id}`} style={{ display: 'block', marginTop: 22, fontSize: 14 }}>{hint('journee.compte_rendu')}</Typography.Text>
      </Modal>
    </section>
  );
}

/** 0.36.0 (point 5 ; PRE-04) : liste de contrôle ; chaque réponse et la fiche corrective passent par la file d'envoi. */
function ControlesIntervention({ x, onChange }: { x: Intervention['tache']; onChange: () => void }) {
  const { t } = useI18n();
  const [, setEnvoi] = useState(false);
  const agir = useAgir(x, onChange, setEnvoi, (e) => message.error(e instanceof ApiError ? e.message : t('common.error')));
  if (!x.controles || !x.controles.total) return null;
  return (
    <ListeControle bilan={x.controles} modifiable={x.etat === 'a_faire' || x.etat === 'en_cours'}
      envoyer={(ordre, r) => agir({ type: 'controles', methode: 'PUT', chemin: `/taches/${x.id}/controles`, corps: { reponses: [{ ordre, ...r }] } }, 'ctl.enregistre')}
      creerCorrective={(ordre) => agir({ type: 'corrective', methode: 'POST', chemin: `/taches/${x.id}/controles/${ordre}/corrective`, corps: {} }, 'ctl.corrective.envoyee')} />
  );
}

/** 0.23.0 (point 3 ; OUV-08) : autre problème vu sur place, au lieu de l'intervention ; la demande est celle de la personne. */
function SignalerProbleme({ x, lieu, onChange }: { x: Intervention['tache']; lieu: string; onChange: () => void }) {
  const { t, hint } = useI18n();
  const [ouvert, setOuvert] = useState(false);
  const [categorie, setCategorie] = useState<CategorieChoisie | null>(null);
  const [erreurCat, setErreurCat] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [form] = Form.useForm<{ description: string }>();
  const ouvrir = () => { setCategorie(null); setErreurCat(false); form.resetFields(); setOuvert(true); };
  const { user } = useAuth();
  const envoyer = async (v: { description: string }) => {
    if (!categorie || !user) { setErreurCat(!categorie); return; }
    setEnvoi(true);
    try {
      // 0.24.0 (point 2 ; OUV-07) : sans réseau, la demande est gardée et reçoit son numéro à l'envoi.
      const r = await executer(user.id, { type: 'signalement', tache_id: x.id, demande_numero: x.demande_numero, methode: 'POST', chemin: `/taches/${x.id}/demande`,
        corps: { description: v.description, categorie_id: categorie.id } });
      setOuvert(false);
      if (r.statut === 'envoyee') {
        const d = r.reponse as { numero: string; tache_id: number | null };
        message.success(t(d.tache_id ? 'journee.fait.signalee_planifiee' : 'journee.fait.signalee').replace('{numero}', d.numero));
      } else message.info(t('envoi.garde.signalement'));
      onChange();
    } catch (e) { message.error(e instanceof ApiError ? e.message : t('common.error')); } finally { setEnvoi(false); }
  };
  return (
    <>
      <Button size="large" block className="journee-action journee-signaler" icon={<EnvironmentOutlined aria-hidden />} onClick={ouvrir}>{t('journee.signaler')}</Button>
      <Modal open={ouvert} onCancel={() => setOuvert(false)} title={t('journee.signaler.titre')} width={560} destroyOnHidden
        okText={t('journee.signaler.envoyer')} cancelText={t('common.cancel')} okButtonProps={{ size: 'large', htmlType: 'submit', form: `journee-signaler-${x.id}`, loading: envoi }} cancelButtonProps={{ size: 'large' }}>
        <Typography.Paragraph><strong>{t('journee.signaler.lieu')} :</strong> {lieu}</Typography.Paragraph>
        <Typography.Text strong id={`journee-signaler-quoi-${x.id}`} style={{ display: 'block', marginBottom: 6 }}>{t('journee.signaler.quoi')}</Typography.Text>
        <TuilesCategories value={categorie} onChange={(c) => { setCategorie(c); setErreurCat(false); }} labelledBy={`journee-signaler-quoi-${x.id}`} />
        {erreurCat && <Typography.Text type="danger" role="alert" style={{ display: 'block', marginTop: 4 }}>{t('journee.signaler.categorie.requise')}</Typography.Text>}
        <Form id={`journee-signaler-${x.id}`} form={form} layout="vertical" onFinish={envoyer} onFinishFailed={() => { if (!categorie) setErreurCat(true); }} requiredMark={false} style={{ marginTop: 12 }}>
          <Form.Item name="description" label={t('journee.signaler.description')} tooltip={hint('journee.signaler.description')}
            rules={[texteObligatoire(t), { min: 10, message: t('journee.signaler.description.court') }]}>
            <ZoneTexte rows={3} maxLength={5000} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

type SaisieRepartition = { qui: 'membres' | 'equipe'; membres?: number[]; equipe_id?: number; date?: Dayjs | null; heure?: Dayjs | null };

/** 0.23.0 (point 3 ; OUV-10) : le chef d'équipe confie la tâche à des membres de ses équipes ou à une équipe, et la date. */
function RepartitionTache({ x, onChange }: { x: Intervention['tache']; onChange: () => void }) {
  const { t, lang, hint } = useI18n();
  const verifierSaisie = useSaisieRetenue();
  const [ouvert, setOuvert] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [form] = Form.useForm<SaisieRepartition>();
  const qui = Form.useWatch('qui', form);
  const date = Form.useWatch('date', form);
  const r = x.repartition;
  if (!r) return null;
  const ouvrir = () => {
    form.setFieldsValue({ qui: x.equipe_id ? 'equipe' : 'membres', membres: x.ouvriers.map((o) => o.id), equipe_id: x.equipe_id ?? r.equipes[0]?.id,
      date: x.date_prevue ? dayjs(x.date_prevue) : null, heure: x.heure_debut ? dayjs(`2000-01-01T${x.heure_debut}`) : null });
    setOuvert(true);
  };
  const enregistrer = async (v: SaisieRepartition) => {
    if (await verifierSaisie()) return;
    setEnvoi(true);
    const corps = { ouvriers: v.qui === 'membres' ? v.membres || [] : [], equipe_id: v.qui === 'equipe' ? v.equipe_id ?? null : null,
      date_prevue: v.date ? v.date.format('YYYY-MM-DD') : null, heure_debut: v.date && v.heure ? v.heure.format('HH:mm') : null };
    try {
      await api.put(`/taches/${x.id}/affectation`, corps);
      setOuvert(false);
      message.success(t('journee.fait.repartie'));
      onChange();
    } catch (e) {
      // 0.24.0 (point 2) : la répartition change le planning de plusieurs personnes : elle demande le réseau.
      message.error(estHorsReseau(e) ? t('envoi.reseau_requis') : e instanceof ApiError ? e.message : t('common.error'));
    } finally { setEnvoi(false); }
  };
  return (
    <>
      <Button size="large" block className="journee-action journee-repartir" icon={<EditOutlined aria-hidden />} onClick={ouvrir}>{t('journee.repartir')}</Button>
      <Modal open={ouvert} onCancel={() => setOuvert(false)} title={t('journee.repartir.titre')} width={440} destroyOnHidden
        okText={t('common.save')} cancelText={t('common.cancel')} okButtonProps={{ size: 'large', htmlType: 'submit', form: `journee-repartir-${x.id}`, loading: envoi }} cancelButtonProps={{ size: 'large' }}>
        <Form id={`journee-repartir-${x.id}`} form={form} layout="vertical" onFinish={enregistrer} requiredMark={false}>
          <Form.Item name="qui" label={t('journee.repartir.qui')} tooltip={hint('journee.repartir.qui')}>
            <Radio.Group optionType="button" {...GROUPE_RADIO} aria-label={t('journee.repartir.qui')}
              options={[{ value: 'membres', label: t('journee.repartir.membres') }, ...(r.equipes.length ? [{ value: 'equipe', label: t('journee.repartir.equipe') }] : [])]} />
          </Form.Item>
          {qui === 'membres' && (
            <Form.Item name="membres" tooltip={hint('journee.repartir.qui')} rules={[{ required: true, type: 'array', min: 1, message: t('journee.repartir.requis') }]}>
              <Checkbox.Group style={{ display: 'grid', gap: 10 }} options={r.membres.map((m) => ({ value: m.id, label: <span style={{ fontSize: 17 }}>{`${m.prenom} ${m.nom}`}</span> }))} />
            </Form.Item>
          )}
          {qui === 'equipe' && (
            <Form.Item name="equipe_id" tooltip={hint('journee.repartir.qui')} rules={[{ required: true, message: t('journee.repartir.requis') }]}>
              <Radio.Group {...GROUPE_RADIO} aria-label={t('journee.repartir.equipe')} style={{ display: 'grid', gap: 10 }}
                options={r.equipes.map((q) => ({ value: q.id, label: lang === 'nl' ? q.nom_nl || q.nom_fr : q.nom_fr }))} />
            </Form.Item>
          )}
          <Form.Item name="date" label={t('tache.date')} tooltip={hint('tache.date')}>
            <ChampDate format="DD/MM/YYYY" disabledDate={(j) => j.isAfter(dayjs().add(2, 'year')) || (j.isBefore(dayjs(), 'day') && j.format('YYYY-MM-DD') !== x.date_prevue)} />
          </Form.Item>
          <Form.Item name="heure" label={t('tache.heure')} tooltip={hint('tache.heure')}>
            <ChampHeure format="HH:mm" minuteStep={15} needConfirm={false} disabled={!date} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

/** Fiche d'intervention (OUV-02) : les gros boutons en tête, puis ce qu'il faut savoir sur place. */
function FicheIntervention({ f, onChange }: { f: Intervention; onChange: () => void }) {
  const { t, lang } = useI18n();
  const { roles } = useAuth();
  const service = hasPermission(useRoles(), roles, 'demandes:traiter');
  const { tache: x, demande: d } = f;
  const [signer, setSigner] = useState(false);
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
      <ActionsIntervention x={x} service={service} onChange={onChange} onSigner={() => setSigner(true)} />
      {/* 0.23.0 (point 4 ; OUV-09) : signature du responsable du local, quand la catégorie l'exige ou si elle est donnée. */}
      <SignatureIntervention key={`sig-${x.id}`} tacheId={x.id} numero={x.demande_numero} s={x.signature} ouvrir={signer} onOuvrir={setSigner} onChange={onChange} />
      {/* 0.36.0 (point 5 ; PRE-04) : liste de contrôle d'une intervention préventive. */}
      <ControlesIntervention key={`ctl-${x.id}`} x={x} onChange={onChange} />
      <CompteRenduIntervention key={`cr-${x.id}`} x={x} onChange={onChange} />
      <RepartitionTache key={`rp-${x.id}`} x={x} onChange={onChange} />
      {x.etat !== 'annulee' && <SignalerProbleme key={`sg-${x.id}`} x={x} lieu={cheminTexte(d.lieu_chemin, lang)} onChange={onChange} />}
      {/* 0.22.0 (point 5 bis ; OUV-04, DV-211) : photos avant et après. */}
      <PhotosTache key={x.id} tacheId={x.id} etatTache={x.etat} numero={x.demande_numero} />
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
        {/* 0.33.0 (« démo », point 1) : où prendre le matériel, comme sur le bon de travail. */}
        {x.lieu_enlevement && <Descriptions.Item label={t('tache.enlevement')}><span style={{ overflowWrap: 'anywhere' }}>{x.lieu_enlevement}</span></Descriptions.Item>}
        {/* 0.32.0 (étape 26 bis) : disposition de la salle réservée, sa consigne, son plan et les éléments à installer. */}
        {d.mise_en_place && (
          <Descriptions.Item label={t('mep.titre')}>
            <div className="journee-mep">
              <div>{`${lang === 'nl' ? d.mise_en_place.configuration_libelle_nl : d.mise_en_place.configuration_libelle_fr} · ${t('mep.personnes').replace('{n}', String(d.mise_en_place.nombre))}`}</div>
              {d.mise_en_place.installations.length > 0 && (
                <div>{t('mep.a_installer.liste').replace('{liste}', d.mise_en_place.installations.map((i) => (lang === 'nl' ? i.libelle_nl : i.libelle_fr)).join(', '))}</div>
              )}
              {/* 0.33.0 (« démo », point 2) : écran et ordinateur, par le service informatique, pas par l'ouvrier. */}
              {d.mise_en_place.informatique === 1 && <div className="journee-informatique">{t('mep.informatique')}</div>}
              {/* 0.33.0 (point 4) : ajustement du demandeur. */}
              {texteAjustement(d.mise_en_place.ajustement, t) && <div className="journee-ajustement">{`${t('ajust.libelle')} : ${texteAjustement(d.mise_en_place.ajustement, t)}`}</div>}
              <MiseEnPlace salleId={d.mise_en_place.salle_id} configurationId={d.mise_en_place.configuration_id} mep={d.mise_en_place}
                configuration={lang === 'nl' ? d.mise_en_place.configuration_libelle_nl : d.mise_en_place.configuration_libelle_fr} largeur={260} />
            </div>
          </Descriptions.Item>
        )}
        {x.date_prevue && <Descriptions.Item label={t('tache.date')}>{dayjs(x.date_prevue).locale(lang).format('dddd D MMMM YYYY')}{x.heure_debut ? ` ${t('tache.a')} ${x.heure_debut.slice(0, 5)}` : ''}</Descriptions.Item>}
        {d.demandeur && <Descriptions.Item label={t('demande.champ.demandeur')}><div>{nom(d.demandeur)}</div>{tel(d.demandeur.telephone)}</Descriptions.Item>}
        {d.beneficiaire && <Descriptions.Item label={t('journee.beneficiaire')}><div>{d.beneficiaire.texte || nom(d.beneficiaire)}</div>{tel(d.beneficiaire.telephone)}</Descriptions.Item>}
      </Descriptions>
      {/* 0.22.0 (DV-101) : photo de l'endroit, pour reconnaître le lieu ; celle du plus proche lieu au-dessus, dite comme telle. */}
      <PhotoLieu photo={d.photo_lieu} />
    </Space>
  );
}
