/**
 * Réserver une salle en trois étapes (0.27.0, étape 23, point 2 ; SAL-03, SAL-13) :
 *   1. Créneau : date, heures (proposés depuis la recherche ; modifiables) ; règles de la salle rappelées.
 *   2. Détails : objet, nombre de personnes, configuration (celles de la salle, avec leur capacité), bénéficiaire (son
 *      service, ou un tiers : nom exigé, contact facultatif).
 *   3. Services liés (liste « service_salle ») et remarque, puis le récapitulatif et « Confirmer la réservation ».
 * Participants (0.29.0, étape 24, point 2 ; SAL-03, SAL-08) : collègues de l'entité cherchés par leur nom (2 lettres),
 * 50 au plus ; ils recevront l'invitation d'agenda à la confirmation.
 * Répéter (SAL-04, point 3) : une fois, chaque semaine ou chaque mois jusqu'à une date ; à la dernière étape, chaque date
 * s'affiche avec son motif de refus avant toute confirmation ; seules les dates possibles sont réservées.
 * Matériel (0.30.0, étape 25, point 4 ; MAT-09) : pour une réservation d'un seul jour, à la dernière étape, chaque article
 * du catalogue avec sa quantité disponible sur le créneau ; le matériel choisi part en demande de prêt jointe à la
 * réservation, livrée à la salle, que le gestionnaire des réservations accorde à part (module « materiel » allumé).
 * Mise en place (0.32.0, étape 26 bis ; SAL-03, SAL-07) : la configuration choisie montre sa consigne et son plan ; à la
 * dernière étape, les éléments que la salle peut faire installer (écran, projecteur…) se cochent ; en cocher un coche
 * aussi le service « Installation de la salle » (le serveur l'ajoute de même).
 * Le serveur contrôle tout (règles, capacité, doubles réservations) : un refus s'affiche en tête, la saisie reste.
 * Après l'envoi, le numéro et l'état (confirmée, ou en attente de validation) s'affichent.
 */
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Descriptions, Drawer, Form, Grid, Input, InputNumber, List, Radio, Result, Select, Space, Steps, Tag, Typography, type SelectProps } from 'antd';
import { moduleActif, useModules } from '../../moduleMap';
import { nomArticle, type Article } from '../../materiel';
import dayjs, { type Dayjs } from 'dayjs';
import { useNavigate } from 'react-router-dom';
import api, { ApiError, qs } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { ChampDate, ChampHeure, useSaisieRetenue } from '../ChampDate';
import { duree, nomSalle, type Salle, type ValeurSalle } from '../../salles';
import MiseEnPlace from './MiseEnPlace';
import { type Ajustement, POSITIONS_ECRAN, type PositionEcran, jourFr, type Reservation, texteAjustement } from '../../reservations';

interface Saisie {
  date?: Dayjs | null; debut?: Dayjs | null; fin?: Dayjs | null; objet?: string; nombre?: number; configuration_id?: number;
  beneficiaire: 'interne' | 'tiers'; beneficiaire_nom?: string; beneficiaire_contact?: string; services: number[]; services_remarque?: string;
  repetition: 'aucune' | 'hebdomadaire' | 'mensuelle'; jusqu_au?: Dayjs | null; participants?: number[]; installations?: number[];
  /** 0.33.0 (point 4) : ajustement léger de la disposition. */
  ajust_tables?: number | null; ajust_chaises?: number | null; ajust_public?: 0 | 1 | null; ajust_ecran?: PositionEcran | null;
}
type Personne = { id: number; prenom: string | null; nom: string | null };
type DateSerie = { date: string; motifs: string[] };
type SerieFaite = { creees: Reservation[]; ecartees: DateSerie[] };

/** 0.33.1 (R1) : Select d'un champ obligatoire ; l'aria-required qu'antd pose sur son cadre est retiré (axe-core). */
function SelectObligatoire({ 'aria-required': _obligatoire, ...props }: SelectProps<number> & { 'aria-required'?: unknown }) {
  return <Select<number> {...props} />;
}

export default function AssistantReservation({ salle, creneau, ouvert, onClose, onDone }: {
  salle: Salle | null; creneau?: { date: string; debut: string; fin: string; personnes?: number; configuration_id?: number } | null; ouvert: boolean; onClose: () => void; onDone: (r: Reservation) => void;
}) {
  const { t, lang, tField, hint } = useI18n();
  const mobile = Grid.useBreakpoint().md === false;
  const navigate = useNavigate();
  const [form] = Form.useForm<Saisie>();
  const [etape, setEtape] = useState(0);
  const [services, setServices] = useState<ValeurSalle[]>([]);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [faite, setFaite] = useState<Reservation | null>(null);
  const [apercu, setApercu] = useState<DateSerie[] | null>(null);
  const [serieFaite, setSerieFaite] = useState<SerieFaite | null>(null);
  // 0.30.0 (MAT-09) : matériel du catalogue, disponible sur le créneau, et quantités choisies.
  const { modules } = useModules();
  const avecMateriel = moduleActif(modules, 'materiel');
  const [articles, setArticles] = useState<Article[]>([]);
  const [quantites, setQuantites] = useState<Record<number, number | null>>({});
  const verifierSaisie = useSaisieRetenue();
  // 0.29.0 (SAL-03) : collègues trouvés par la recherche, et ceux déjà choisis (leur nom reste affiché).
  const [trouves, setTrouves] = useState<Personne[]>([]);
  const [connus, setConnus] = useState<Record<number, Personne>>({});
  const minuterie = useRef<ReturnType<typeof setTimeout>>();
  const nomDe = (p: Personne) => [p.prenom, p.nom].filter(Boolean).join(' ');
  const chercherCollegues = (texte: string) => {
    clearTimeout(minuterie.current);
    if (texte.trim().length < 2) { setTrouves([]); return; }
    minuterie.current = setTimeout(() => {
      api.get<Personne[]>(`/demandes/beneficiaires${qs({ q: texte.trim() })}`).then((r) => {
        setTrouves(r);
        setConnus((c) => ({ ...c, ...Object.fromEntries(r.map((p) => [p.id, p])) }));
      }).catch(() => setTrouves([]));
    }, 250);
  };
  const libelle = (v: { libelle_fr: string; libelle_nl: string }) => tField(v as unknown as Record<string, unknown>, 'libelle');
  const beneficiaire = Form.useWatch('beneficiaire', form);
  const configuration = Form.useWatch('configuration_id', form);
  const repetition = Form.useWatch('repetition', form);
  // 0.31.1 (R2 de la recette de la 0.31.0) : services cochés et remarque repris dans le récapitulatif, avant de confirmer.
  const servicesVus = Form.useWatch('services', form) as number[] | undefined;
  const remarqueVue = Form.useWatch('services_remarque', form) as string | undefined;
  // 0.32.0 (étape 26 bis) : éléments à installer cochés ; ils demandent le service « Installation de la salle ».
  const installationsVues = Form.useWatch('installations', form) as number[] | undefined;
  const serviceInstallation = services.find((x) => x.code === 'installation');
  // 0.33.0 (« démo », point 2) : écran et ordinateur, toujours installés par le service informatique ; la GMAO ne fait pas
  // la demande au service informatique, elle le rappelle au demandeur.
  const serviceInformatique = services.find((x) => x.code === 'informatique');
  const informatiqueCoche = !!serviceInformatique && (servicesVus || []).includes(serviceInformatique.id);
  // 0.33.1 (R2 de la recette de la 0.33.0) : un ajustement demande aussi l'installation (règle 15 du serveur).
  const ajustVu = [Form.useWatch('ajust_tables', form), Form.useWatch('ajust_chaises', form), Form.useWatch('ajust_public', form), Form.useWatch('ajust_ecran', form)]
    .some((x) => x !== null && x !== undefined);
  const configurationFixe = !!salle?.capacites.find((c) => c.configuration_id === configuration)?.fixe;
  useEffect(() => {
    if (!(installationsVues?.length || (ajustVu && !configurationFixe)) || !serviceInstallation) return;
    const coches = (form.getFieldValue('services') as number[] | undefined) || [];
    if (!coches.includes(serviceInstallation.id)) form.setFieldValue('services', [...coches, serviceInstallation.id]);
  }, [installationsVues, ajustVu, configurationFixe, serviceInstallation]);

  useEffect(() => {
    if (!ouvert || !salle) return;
    setEtape(0);
    setErreur(null);
    setFaite(null);
    setApercu(null);
    setSerieFaite(null);
    setTrouves([]);
    setArticles([]);
    setQuantites({});
    form.resetFields();
    form.setFieldsValue({
      date: creneau ? dayjs(creneau.date) : null, debut: creneau ? dayjs(`2000-01-01T${creneau.debut}`) : null, fin: creneau ? dayjs(`2000-01-01T${creneau.fin === '24:00' ? '23:59' : creneau.fin}`) : null,
      beneficiaire: 'interne', services: [], installations: [], repetition: 'aucune', participants: [], ajust_public: null,
      // 0.29.0 (R2) : configuration et nombre de personnes de la recherche repris ; sinon la seule configuration de la salle.
      configuration_id: creneau?.configuration_id && salle.capacites.some((c) => c.configuration_id === creneau.configuration_id) ? creneau.configuration_id
        : salle.capacites.length === 1 ? salle.capacites[0].configuration_id : undefined,
      nombre: creneau?.personnes ?? undefined,
    });
    api.page<ValeurSalle>(`/listes-valeurs${qs({ liste: 'service_salle', is_active: 1, limit: 200 })}`).then((r) => setServices(r.data)).catch(() => setServices([]));
  }, [ouvert, salle]);

  if (!salle) return null;
  const capacite = salle.capacites.find((c) => c.configuration_id === configuration)?.capacite;
  const configurationVue = salle.capacites.find((c) => c.configuration_id === configuration);
  // 0.33.0 (« démo », point 4) : ajustement de la disposition, sauf pour une disposition fixe ; null s'il ne dit rien.
  const ajustementDe = (v: Saisie): Ajustement | null => {
    const c = salle.capacites.find((x) => x.configuration_id === v.configuration_id);
    if (!c || c.fixe) return null;
    const a: Ajustement = { tables: v.ajust_tables ?? null, chaises: v.ajust_chaises ?? null, public_fond: v.ajust_public ?? null, ecran: v.ajust_ecran ?? null };
    return Object.values(a).some((x) => x !== null) ? a : null;
  };
  const aInstaller = (salle.installations || []).filter((i) => i.is_active);
  const CHAMPS: (keyof Saisie)[][] = [['date', 'debut', 'fin', 'repetition', 'jusqu_au'], ['objet', 'nombre', 'configuration_id', 'ajust_tables', 'ajust_chaises', 'ajust_public', 'ajust_ecran', 'beneficiaire', 'beneficiaire_nom', 'beneficiaire_contact', 'participants'], ['installations', 'services', 'services_remarque']];
  const suivant = async () => {
    if (etape === 0 && (await verifierSaisie())) return;
    try { await form.validateFields(CHAMPS[etape]); } catch { return; /* messages sous les champs */ }
    setErreur(null);
    if (etape === 1 && form.getFieldValue('repetition') !== 'aucune') {
      try { setApercu((await api.post<{ dates: DateSerie[] }>('/reservations/serie/apercu', corps())).dates); } catch (e) { setApercu(null); setErreur(e instanceof ApiError ? e.message : t('common.error')); return; }
    } else setApercu(null);
    // 0.30.0 (MAT-09) : le matériel disponible sur le créneau, pour une réservation d'un seul jour.
    if (etape === 1 && avecMateriel && form.getFieldValue('repetition') === 'aucune') {
      const c = corps();
      api.page<Article>(`/materiel${qs({ debut: `${c.date} ${c.heure_debut}`, fin: `${c.date} ${c.heure_fin === '24:00' ? '23:59' : c.heure_fin}`, limit: 200 })}`)
        .then((r) => setArticles(r.data.filter((a) => a.is_active))).catch(() => setArticles([]));
    } else if (etape === 1) setArticles([]);
    setEtape(etape + 1);
  };
  const materielChoisi = () => (articles.length ? Object.entries(quantites).filter(([, q]) => q && q > 0).map(([id, q]) => ({ article_id: Number(id), quantite: q as number })) : []);
  const fin24 = (d: Dayjs) => (d.format('HH:mm') === '23:59' ? '24:00' : d.format('HH:mm'));

  /** Corps de la réservation (et de la série si elle se répète), depuis la saisie des trois étapes. */
  const corps = () => {
    const v = form.getFieldsValue(true) as Saisie;
    return {
      salle_id: salle.id, date: v.date!.format('YYYY-MM-DD'), heure_debut: v.debut!.format('HH:mm'), heure_fin: fin24(v.fin!),
        objet: v.objet!.trim(), nombre: v.nombre, configuration_id: v.configuration_id, beneficiaire: v.beneficiaire,
        beneficiaire_nom: v.beneficiaire === 'tiers' ? v.beneficiaire_nom?.trim() || null : null,
        beneficiaire_contact: v.beneficiaire === 'tiers' ? v.beneficiaire_contact?.trim() || null : null,
        services: v.services || [], services_remarque: v.services_remarque?.trim() || null, participants: v.participants || [],
        installations: v.installations || [], ajustement: ajustementDe(v),
      ...(v.repetition !== 'aucune' && v.jusqu_au ? { repetition: { frequence: v.repetition, jusqu_au: v.jusqu_au.format('YYYY-MM-DD') } } : {}),
      ...(v.repetition === 'aucune' && materielChoisi().length ? { materiel: materielChoisi() } : {}),
    };
  };
  const envoyer = async () => {
    const c = corps();
    setEnvoi(true);
    setErreur(null);
    try {
      if ('repetition' in c) {
        const s = await api.post<SerieFaite>('/reservations/serie', c);
        setSerieFaite(s);
        setFaite(s.creees[0]);
        onDone(s.creees[0]);
      } else {
        const r = await api.post<Reservation>('/reservations', c);
        setFaite(r);
        onDone(r);
      }
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : t('common.error'));
      if (e instanceof ApiError && ['RESERVATION_HORS_REGLES', 'RESERVATION_CONFLIT', 'CRENEAU_PASSE', 'CRENEAU_INVALIDE', 'SERIE_DATES', 'SERIE_TROP_LONGUE', 'SERIE_VIDE'].includes(e.code)) setEtape(0);
      if (e instanceof ApiError && ['RESERVATION_CAPACITE', 'RESERVATION_CONFIGURATION', 'RESERVATION_BENEFICIAIRE'].includes(e.code)) setEtape(1);
      // 0.30.0 (MAT-09) : matériel plus disponible : la dernière étape reste ouverte, quantités à revoir.
      if (e instanceof ApiError && ['PRET_INDISPONIBLE', 'RESERVATION_INSTALLATION'].includes(e.code)) setEtape(2);
    } finally { setEnvoi(false); }
  };

  const v = form.getFieldsValue(true) as Saisie;
  const recap = etape === 2 && v.date && v.debut && v.fin ? [
    { key: 'salle', label: t('salles.col.salle'), children: nomSalle(salle, lang) },
    { key: 'quand', label: t('resa.recap.quand'), children: `${jourFr(v.date.format('YYYY-MM-DD'))}, ${v.debut.format('HH:mm')}–${fin24(v.fin)}` },
    { key: 'objet', label: t('resa.champ.objet'), children: v.objet },
    { key: 'pers', label: t('resa.champ.nombre'), children: `${v.nombre} · ${libelle(salle.capacites.find((c) => c.configuration_id === v.configuration_id) || { libelle_fr: '', libelle_nl: '' })}` },
    ...(texteAjustement(ajustementDe(v), t) ? [{ key: 'ajust', label: t('ajust.libelle'), children: texteAjustement(ajustementDe(v), t) }] : []),
    { key: 'benef', label: t('resa.champ.beneficiaire'), children: v.beneficiaire === 'tiers' ? v.beneficiaire_nom : t('resa.beneficiaire.interne') },
    ...(v.participants && v.participants.length ? [{ key: 'part', label: t('resa.champ.participants'), children: v.participants.map((id) => (connus[id] ? nomDe(connus[id]) : `#${id}`)).join(', ') }] : []),
    ...(v.repetition && v.repetition !== 'aucune' && v.jusqu_au ? [{ key: 'rep', label: t('resa.champ.repetition'), children: `${t(`resa.repetition.${v.repetition}`)}, ${t('resa.serie.jusqua')} ${jourFr(v.jusqu_au.format('YYYY-MM-DD'))}` }] : []),
    ...(installationsVues && installationsVues.length ? [{ key: 'inst', label: t('mep.champ.a_installer'), children: installationsVues.map((id) => { const x = aInstaller.find((i) => i.id === id); return x ? libelle(x) : `#${id}`; }).join(', ') }] : []),
    ...(servicesVus && servicesVus.length ? [{ key: 'serv', label: t('resa.champ.services'), children: servicesVus.map((id) => { const s = services.find((x) => x.id === id); return s ? libelle(s) : `#${id}`; }).join(', ')
      + (informatiqueCoche ? ` — ${t('resa.informatique.recap')}` : '') }] : []),
    ...(remarqueVue && remarqueVue.trim() ? [{ key: 'rem', label: t('resa.champ.remarque'), children: <span style={{ whiteSpace: 'pre-wrap' }}>{remarqueVue.trim()}</span> }] : []),
    { key: 'conf', label: t('salles.champ.mode'), children: t(salle.mode_confirmation === 'immediate' ? 'resa.recap.immediate' : 'resa.recap.validation') },
    ...(materielChoisi().length ? [{ key: 'mat', label: t('pret.col.materiel'), children: `${materielChoisi().map((m) => `${m.quantite} × ${nomArticle(articles.find((a) => a.id === m.article_id) || { nom_fr: '', nom_nl: '' }, lang)}`).join(', ')} (${t('resa.materiel.attente')})` }] : []),
  ] : [];

  return (
    <Drawer open={ouvert} onClose={onClose} width={mobile ? '100%' : 620} destroyOnHidden className="assistant-reservation"
      title={t('resa.titre').replace('{salle}', nomSalle(salle, lang))}>
      {faite ? (
        <Result status={faite.etat === 'confirmee' ? 'success' : 'info'}
          title={serieFaite ? t(faite.etat === 'confirmee' ? 'resa.serie.faite.confirmee' : 'resa.serie.faite.attente').replace('{n}', String(serieFaite.creees.length))
            : t(faite.etat === 'confirmee' ? 'resa.faite.confirmee' : 'resa.faite.attente').replace('{numero}', faite.numero)}
          subTitle={`${t(faite.etat === 'confirmee' ? 'resa.faite.confirmee.aide' : 'resa.faite.attente.aide')}${serieFaite && serieFaite.ecartees.length ? ` ${t('resa.serie.ecartees').replace('{dates}', serieFaite.ecartees.map((d) => jourFr(d.date)).join(', '))}` : ''}`}
          extra={[
            <Button key="voir" type="primary" onClick={() => { onClose(); navigate(`/reservations?reservation=${faite.id}`); }}>{t('resa.voir')}</Button>,
            <Button key="fermer" onClick={onClose}>{t('common.close')}</Button>,
          ]} />
      ) : (
        <>
          <Steps current={etape} size="small" direction={mobile ? 'vertical' : 'horizontal'} style={{ marginBottom: 16 }}
            items={[{ title: t('resa.etape.creneau') }, { title: t('resa.etape.details') }, { title: t('resa.etape.services') }]} />
          {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
          <Form form={form} layout="vertical" requiredMark="optional">
            <div style={{ display: etape === 0 ? 'block' : 'none' }}>
              <Typography.Paragraph type="secondary">
                {t('resa.regles').replace('{min}', duree(salle.duree_min_min, lang)).replace('{max}', duree(salle.duree_max_min, lang))
                  .replace('{h}', String(salle.prevenance_min_h)).replace('{j}', String(salle.prevenance_max_j))}
              </Typography.Paragraph>
              <Space wrap size={16}>
                <Form.Item name="date" label={t('salles.champ.date')} tooltip={hint('resa.date')} rules={[{ required: true, message: t('form.obligatoire') }]}>
                  <ChampDate format="DD/MM/YYYY" disabledDate={(d) => d.isBefore(dayjs(), 'day')} style={{ width: 150 }} />
                </Form.Item>
                <Form.Item name="debut" label={t('salles.champ.debut')} tooltip={hint('salles.debut')} rules={[{ required: true, message: t('form.obligatoire') }]}>
                  <ChampHeure format="HH:mm" minuteStep={15} style={{ width: 110 }} />
                </Form.Item>
                <Form.Item name="fin" label={t('salles.champ.fin')} tooltip={hint('salles.fin')} rules={[{ required: true, message: t('form.obligatoire') }]}>
                  <ChampHeure format="HH:mm" minuteStep={15} style={{ width: 110 }} />
                </Form.Item>
              </Space>
              <Form.Item name="repetition" label={t('resa.champ.repetition')} tooltip={hint('resa.repetition')}>
                <Radio.Group options={[{ value: 'aucune', label: t('resa.repetition.aucune') }, { value: 'hebdomadaire', label: t('resa.repetition.hebdomadaire') },
                  { value: 'mensuelle', label: t('resa.repetition.mensuelle') }]} />
              </Form.Item>
              {repetition && repetition !== 'aucune' && (
                <Form.Item name="jusqu_au" label={t('resa.champ.jusqu_au')} tooltip={hint('resa.jusqu_au')} rules={[{ required: true, message: t('form.obligatoire') }]}>
                  <ChampDate format="DD/MM/YYYY" disabledDate={(d) => d.isBefore(dayjs(), 'day') || d.isAfter(dayjs().add(13, 'month'))} style={{ width: 150 }} />
                </Form.Item>
              )}
            </div>
            <div style={{ display: etape === 1 ? 'block' : 'none' }}>
              <Form.Item name="objet" label={t('resa.champ.objet')} tooltip={hint('resa.objet')} rules={[{ required: true, whitespace: true, message: t('form.obligatoire') }]}>
                <Input maxLength={200} showCount />
              </Form.Item>
              <Space wrap size={16} align="start">
                {/* 0.33.1 (R1 de la recette de la 0.33.0) : champ obligatoire, sans « (optionnel) » ; SelectObligatoire retire
                    l'aria-required qu'antd pose sur le cadre du Select (refusé par axe-core : aria-allowed-attr). */}
                <Form.Item name="configuration_id" label={t('salles.champ.configuration')} tooltip={hint('resa.configuration')}
                  rules={[{ required: true, message: t('form.obligatoire') }]}>
                  <SelectObligatoire style={{ width: 230 }} options={salle.capacites.map((c) => ({ value: c.configuration_id, label: `${libelle(c)} (${t('salles.places').replace('{n}', String(c.capacite))})` }))} />
                </Form.Item>
                <Form.Item name="nombre" label={t('resa.champ.nombre')} tooltip={hint('resa.nombre')} extra={capacite ? t('resa.nombre.max').replace('{n}', String(capacite)) : undefined}
                  rules={[{ required: true, message: t('form.obligatoire') }, { type: 'number', max: capacite ?? 5000, message: t('resa.nombre.trop').replace('{n}', String(capacite ?? '')) }]}>
                  <InputNumber min={1} max={5000} precision={0} style={{ width: 120 }} />
                </Form.Item>
              </Space>
              {configurationVue && (configurationVue.consigne_fr || configurationVue.has_plan === 1) && (
                <div className="resa-mep" style={{ marginBottom: 16 }}>
                  <Typography.Text strong>{t('mep.disposition').replace('{configuration}', libelle(configurationVue))}</Typography.Text>
                  <MiseEnPlace salleId={salle.id} configurationId={configurationVue.configuration_id} mep={configurationVue} configuration={libelle(configurationVue)} largeur={mobile ? 260 : 320} />
                </div>
              )}
              {/* 0.33.0 (« démo », point 4) : ajustement léger, à partir de la disposition et de son plan ; le mariage reste fixe. */}
              {configurationVue && (configurationVue.fixe ? (
                <Typography.Paragraph type="secondary" className="resa-fixe">{t('ajust.fixe')}</Typography.Paragraph>
              ) : (
                <fieldset className="resa-ajustement" style={{ border: '1px solid var(--ant-color-border, #d9d9d9)', borderRadius: 8, padding: '8px 12px 0', marginBottom: 16, minWidth: 0 }}>
                  <legend style={{ fontSize: 14, fontWeight: 600, width: 'auto', marginBottom: 0, paddingInline: 4, border: 0 }}>{t('ajust.titre')}</legend>
                  <Typography.Paragraph type="secondary" style={{ fontSize: 13, marginBottom: 8 }}>{t('ajust.aide')}</Typography.Paragraph>
                  <Space wrap size={16} align="start">
                    <Form.Item name="ajust_tables" label={t('ajust.tables')} tooltip={hint('resa.ajustement')}>
                      <InputNumber min={0} max={200} precision={0} style={{ width: 110 }} />
                    </Form.Item>
                    <Form.Item name="ajust_chaises" label={t('ajust.chaises')} tooltip={hint('resa.ajustement')}>
                      <InputNumber min={0} max={2000} precision={0} style={{ width: 110 }} />
                    </Form.Item>
                    <Form.Item name="ajust_public" label={t('ajust.public')} tooltip={hint('resa.ajustement')}>
                      <Radio.Group optionType="button" options={[{ value: null as unknown as number, label: t('ajust.public.indifferent') }, { value: 1, label: t('ajust.oui') }, { value: 0, label: t('ajust.non') }]} />
                    </Form.Item>
                    <Form.Item name="ajust_ecran" label={t('ajust.ecran')} tooltip={hint('resa.ajustement')}>
                      <Select<PositionEcran> allowClear style={{ width: 150 }} placeholder={t('ajust.public.indifferent')} aria-label={t('ajust.ecran')}
                        options={POSITIONS_ECRAN.map((p) => ({ value: p, label: t(`ajust.ecran.${p}`) }))} />
                    </Form.Item>
                  </Space>
                </fieldset>
              ))}
              <Form.Item name="beneficiaire" label={t('resa.champ.beneficiaire')} tooltip={hint('resa.beneficiaire')}>
                <Radio.Group options={[{ value: 'interne', label: t('resa.beneficiaire.interne') }, { value: 'tiers', label: t('resa.beneficiaire.tiers') }]} />
              </Form.Item>
              <Form.Item name="participants" label={t('resa.champ.participants')} tooltip={hint('resa.participants')} extra={t('resa.participants.aide')}>
                <Select mode="multiple" showSearch filterOption={false} onSearch={chercherCollegues} maxCount={50} className="resa-participants"
                  notFoundContent={null} placeholder={t('resa.participants.chercher')}
                  options={[...trouves, ...Object.values(connus).filter((p) => !trouves.some((x) => x.id === p.id))].map((p) => ({ value: p.id, label: nomDe(p) }))} />
              </Form.Item>
              {beneficiaire === 'tiers' && (
                <>
                  <Form.Item name="beneficiaire_nom" label={t('resa.champ.beneficiaire_nom')} tooltip={hint('resa.beneficiaire_nom')} rules={[{ required: true, whitespace: true, message: t('form.obligatoire') }]}>
                    <Input maxLength={200} />
                  </Form.Item>
                  <Form.Item name="beneficiaire_contact" label={t('resa.champ.beneficiaire_contact')} tooltip={hint('resa.beneficiaire_contact')}>
                    <Input maxLength={200} />
                  </Form.Item>
                </>
              )}
            </div>
            <div style={{ display: etape === 2 ? 'block' : 'none' }}>
              {aInstaller.length > 0 && (
                <Form.Item name="installations" label={t('mep.champ.a_installer')} tooltip={hint('mep.a_installer')} extra={serviceInstallation ? t('mep.a_installer.aide') : undefined}>
                  <Checkbox.Group className="resa-installations" options={aInstaller.map((i) => ({ value: i.id, label: libelle(i) }))} style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} />
                </Form.Item>
              )}
              <Form.Item name="services" label={t('resa.champ.services')} tooltip={hint('resa.services')}>
                <Checkbox.Group options={services.map((s) => ({ value: s.id, label: libelle(s) }))} style={{ display: 'flex', flexDirection: 'column', gap: 6 }} />
              </Form.Item>
              {informatiqueCoche && <Alert type="warning" showIcon className="resa-informatique" style={{ marginBottom: 16 }} message={t('resa.informatique.avis')} />}
              <Form.Item name="services_remarque" label={t('resa.champ.remarque')} tooltip={hint('resa.remarque')}>
                <Input.TextArea rows={3} maxLength={1000} showCount />
              </Form.Item>
              {articles.length > 0 && (
                <div className="resa-materiel" style={{ marginBottom: 12 }}>
                  <Typography.Text strong>{t('resa.materiel')}</Typography.Text>
                  <Typography.Paragraph type="secondary" style={{ marginBottom: 4 }}>{t('resa.materiel.aide')}</Typography.Paragraph>
                  <List size="small" dataSource={articles} renderItem={(a) => (
                    <List.Item key={a.id}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, width: '100%', flexWrap: 'wrap' }}>
                        <span>{nomArticle(a, lang)} <Tag color={a.disponible ? 'green' : 'red'}>{t('mat.disponible.n').replace('{n}', String(a.disponible ?? 0))}</Tag></span>
                        <InputNumber min={0} max={a.disponible ?? 0} precision={0} value={quantites[a.id] ?? null} disabled={!a.disponible} placeholder="0" style={{ width: 100 }}
                          aria-label={t('pret.quantite.pour').replace('{article}', nomArticle(a, lang))} onChange={(q) => setQuantites((x) => ({ ...x, [a.id]: q }))} />
                      </div>
                    </List.Item>
                  )} />
                </div>
              )}
              {recap.length > 0 && <Descriptions size="small" column={1} bordered title={t('resa.recap.titre')} items={recap} />}
              {apercu && (
                <div className="resa-dates" style={{ marginTop: 12 }}>
                  <Typography.Text strong>{t('resa.serie.dates').replace('{ok}', String(apercu.filter((d) => !d.motifs.length).length)).replace('{n}', String(apercu.length))}</Typography.Text>
                  <List size="small" dataSource={apercu} renderItem={(d) => (
                    <List.Item key={d.date}>
                      <span>{jourFr(d.date)}</span>
                      {d.motifs.length
                        ? <Tag color="red">{d.motifs.map((m) => t(`resa.motif.${m}`)).join(', ')}</Tag>
                        : <Tag color="green">{t('resa.serie.ok')}</Tag>}
                    </List.Item>
                  )} />
                </div>
              )}
            </div>
          </Form>
          {/* 0.32.0 : à 320 px, « Confirmer la réservation » sortait de l'écran à côté de « Précédent » : les boutons passent à la ligne. */}
          <Space wrap style={{ marginTop: 16, justifyContent: 'space-between', width: '100%' }}>
            <Button onClick={() => (etape ? setEtape(etape - 1) : onClose())}>{etape ? t('resa.precedent') : t('common.cancel')}</Button>
            {etape < 2
              ? <Button type="primary" onClick={suivant}>{t('resa.suivant')}</Button>
              : <Button type="primary" loading={envoi} onClick={envoyer} className="resa-confirmer" disabled={!!apercu && !apercu.some((d) => !d.motifs.length)}>
                {apercu ? t('resa.serie.confirmer').replace('{n}', String(apercu.filter((d) => !d.motifs.length).length)) : t('resa.confirmer')}
              </Button>}
          </Space>
        </>
      )}
    </Drawer>
  );
}
