/**
 * Centre d'aide (standard, section 13.1 ; DV-100, 0.12.0), mis en page en 0.28.0 selon le kit « menu, style et mode
 * d'emploi » de Renaud (E-62, DV-224 ; HelpCenter de SAGA 0.173.0 et de Stega 7.2.57) : à gauche, la recherche et un
 * sommaire (parcours pas à pas, fiches rangées comme le menu « Par thèmes », questions générales, groupe « Informations ») ;
 * à droite, le contenu choisi. La GMAO garde ce que le kit ne prévoit pas ou retire :
 *
 * - les 24 fiches par écran (help/topics), montrées seulement si le rôle a accès à l'écran, avec « Où le trouver » dans les
 *   deux vues du menu (help/ou.ts) ;
 * - la FAQ locale en base, commune et de l'entité active (standard, section 13.5 ; E-44) : ajout, modification, retrait
 *   avec motif et rétablissement par qui la gère ; les questions écrites dans le code (help.faq.qN) restent ;
 * - les documents de référence de l'entité (AID-01, 0.22.0), les nouveautés et le contact, dans « Informations » avec la
 *   protection des données et les délais ;
 * - la recherche sans accents dans les fiches, les procédures, les questions et les rubriques, FR ou NL selon l'écran ;
 * - l'impression complète (?print=1 : tout déplié, parcours compris, impression lancée).
 *
 * L'élément ouvert est dans l'adresse : ?fiche=<id>, ?parcours=<id>, ?onglet=faq | documents | nouveautes | contact | rgpd
 * | delais (adresses des versions précédentes gardées) ; sans paramètre, le premier parcours que la personne peut suivre.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, Collapse, Descriptions, Empty, Input, List, Menu, Space, Switch, Tag, Typography, message } from 'antd';
import type { MenuProps } from 'antd';
import { EditOutlined, PlusOutlined, CompassOutlined, PrinterOutlined, StopOutlined, UndoOutlined, BookOutlined } from '@ant-design/icons';
import { ouvrirVisite } from '../components/VisiteGuidee';
import { useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import api, { ApiError, qs } from '../api';
import { useI18n } from '../contexts/I18nContext';
import { useSettings } from '../contexts/SettingsContext';
import { useAuth, type NoteVersion } from '../contexts/AuthContext';
import { hasPermission, useRoles } from '../useRoles';
import { moduleActif, useModules } from '../moduleMap';
import { TOPICS, topicById, useHelpAccess } from '../help';
import TopicView, { type LocalFaq } from '../help/TopicView';
import FaqModal, { RetraitFaqModal } from '../help/FaqModal';
import DocumentsReference from '../help/DocumentsReference';
import RichText, { plain } from '../help/RichText';
import { JOURNEYS } from '../help/journeys';
import { groupeDeFiche } from '../help/ou';
import { THEMES } from '../kit/kit-config';
import type { Journey, L } from '../help/types';
import { insecables } from '../typo';

/**
 * Questions écrites dans le code ; une question rattachée à un module n'apparaît que si le module est actif, une question
 * réservée (administrateur ou permission) seulement à qui peut agir.
 */
const FAQ: { n: number; module?: string; admin?: boolean; permission?: string; traitant?: boolean }[] = [
  { n: 1 }, { n: 2 }, { n: 3 }, { n: 4, module: 'patrimoine' }, { n: 5, module: 'patrimoine' }, { n: 6, module: 'patrimoine' }, { n: 7 },
  { n: 8, admin: true }, { n: 9, admin: true }, { n: 10 }, { n: 11, permission: 'parametres:gerer' },
  { n: 12 }, { n: 13 }, { n: 14, permission: 'delais:gerer' }, { n: 15, permission: 'categories:gerer' },
  // 0.5.0 : demandes d'intervention.
  { n: 16, module: 'demandes' }, { n: 17, module: 'demandes' }, { n: 18, module: 'demandes' }, { n: 19, permission: 'parametres:gerer' },
  // 0.7.0 : « Moi aussi », danger, brouillon, questions des catégories, protection des données.
  { n: 20, module: 'demandes' }, { n: 21, module: 'demandes' }, { n: 22, module: 'demandes' }, { n: 23, permission: 'categories:gerer' }, { n: 24, module: 'demandes' },
  // 0.8.0 : photos et pièces jointes des demandes.
  { n: 25, module: 'demandes' }, { n: 26, module: 'demandes' },
  // 0.9.0 : tableau de bord et qualification, pour le service technique.
  { n: 27, permission: 'demandes:entite' }, { n: 28, permission: 'demandes:entite' },
  // 0.11.0 : tickets ; le traitement pour qui traite une file (service technique ou administrateur).
  { n: 29 }, { n: 30, traitant: true },
];
/** Rubriques du groupe « Informations » ; « rgpd » seulement quand l'entité active a ses mentions. */
const INFOS = ['documents', 'nouveautes', 'contact', 'rgpd', 'delais'] as const;
type Info = typeof INFOS[number];
const sansAccents = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Élément ouvert, lu dans l'adresse (adresses des versions précédentes comprises). */
function lireChoix(p: URLSearchParams): string | null {
  if (p.get('fiche')) return `t:${p.get('fiche')}`;
  if (p.get('parcours')) return `j:${p.get('parcours')}`;
  const o = p.get('onglet');
  if (o === 'faq') return 'faq';
  if (o && (INFOS as readonly string[]).includes(o)) return `info:${o}`;
  return null;
}
function adresseDe(choix: string): Record<string, string> {
  const [k, id] = [choix.slice(0, choix.indexOf(':') < 0 ? choix.length : choix.indexOf(':')), choix.slice(choix.indexOf(':') + 1)];
  if (k === 't') return { fiche: id };
  if (k === 'j') return { parcours: id };
  if (k === 'faq') return { onglet: 'faq' };
  if (k === 'info') return { onglet: id };
  return {};
}

export default function HelpPage() {
  const { t, tField, lang } = useI18n();
  const { settings } = useSettings();
  const [search, setSearch] = useSearchParams();
  const printMode = search.get('print') === '1';
  const { isAdmin, roles, user, entite } = useAuth();
  const catalogue = useRoles();
  const can = (p: string) => hasPermission(catalogue, roles, p);
  const { modules } = useModules();
  const on = (m?: string) => moduleActif(modules, m);
  const voit = useHelpAccess();
  const gere = isAdmin || (!!entite && can('faq:gerer'));
  const [query, setQuery] = useState('');
  const q = sansAccents(query.trim());
  const cherche = q.length >= 2;
  const tx = (l: L) => l[lang] || l.fr;

  // Toutes les notes de version de la personne (filtrées par le serveur selon son rôle), de la plus récente à la plus ancienne.
  const [notes, setNotes] = useState<NoteVersion[] | null>(null);
  useEffect(() => {
    api.page<NoteVersion>(`/notes-version${qs({ limit: 200 })}`).then((r) => setNotes(r.data)).catch(() => setNotes([]));
  }, [user?.entite_active_id]);
  // Contact du service technique de l'entité active (paramètres de l'entité, ADM-03) ; absent quand rien n'est renseigné.
  const [contact, setContact] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!user?.entite_active_id) { setContact({}); return; }
    api.page<{ cle: string; valeur: string }>(`/parametres-entite${qs({ groupe: 'contact' })}`)
      .then((r) => setContact(Object.fromEntries(r.data.map((p) => [p.cle, p.valeur]))))
      .catch(() => setContact({}));
  }, [user?.entite_active_id]);
  const nomService = tField({ nom_fr: contact['contact.nom_fr'], nom_nl: contact['contact.nom_nl'] }, 'nom') || contact['contact.nom_fr'] || contact['contact.nom_nl'] || '';
  const contactVide = !nomService && !contact['contact.telephone'] && !contact['contact.courriel'];

  // FAQ locale : communes et de l'entité active ; avec les questions retirées pour qui les gère, s'il le demande.
  const [retirees, setRetirees] = useState(false);
  const [faq, setFaq] = useState<LocalFaq[]>([]);
  const [faqRecue, setFaqRecue] = useState(false);
  const loadFaq = useCallback(() => {
    api.page<LocalFaq>(`/faq${qs({ limit: 200, inclure_inactives: retirees ? 1 : undefined })}`).then((r) => setFaq(Array.isArray(r.data) ? r.data : [])).catch(() => setFaq([]))
      .finally(() => setFaqRecue(true));
  }, [retirees, user?.entite_active_id]);
  useEffect(() => { loadFaq(); }, [loadFaq]);
  const [edition, setEdition] = useState<{ faq?: LocalFaq | null; topicId?: string | null } | null>(null);
  const [retrait, setRetrait] = useState<LocalFaq | null>(null);
  const retablir = async (f: LocalFaq) => {
    try { await api.put(`/faq/${f.id}`, { is_active: 1 }); message.success(t('faq.retablie')); loadFaq(); }
    catch (e) { message.error(e instanceof ApiError ? e.message : t('common.error')); }
  };
  const actions = (f: LocalFaq) => (printMode || !f.can_manage ? null : (
    <Space wrap size={4}>
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        {f.entite_code ? t('faq.portee.entite.code').replace('{code}', f.entite_code) : t('faq.portee.commune.liste')}
        {f.source_ticket_reference ? ` · ${f.source_ticket_reference}` : ''}
        {!f.is_active && f.motif_desactivation ? ` · ${t('faq.motif')} : ${f.motif_desactivation}` : ''}
      </Typography.Text>
      {f.is_active
        ? <>
            <Button size="small" icon={<EditOutlined />} onClick={() => setEdition({ faq: f })}>{t('common.edit')}</Button>
            <Button size="small" danger icon={<StopOutlined />} onClick={() => setRetrait(f)}>{t('faq.remove')}</Button>
          </>
        : <Button size="small" icon={<UndoOutlined />} onClick={() => retablir(f)}>{t('faq.retablir')}</Button>}
    </Space>
  ));

  // 0.13.0 (M1 de la recette de la 0.12.0) : impression une fois les captures chargées, les notes de version et la FAQ
  // reçues ; au plus 8 secondes d'attente.
  useEffect(() => {
    if (!printMode) return undefined;
    let fini = false;
    const debut = Date.now();
    const pret = () => notes !== null && faqRecue
      && [...document.querySelectorAll<HTMLImageElement>('.help-print img')].every((i) => i.complete);
    const id = window.setInterval(() => {
      if (fini || (!pret() && Date.now() - debut < 8000)) return;
      fini = true;
      window.clearInterval(id);
      window.print();
    }, 150);
    return () => { fini = true; window.clearInterval(id); };
  }, [printMode, notes, faqRecue]);

  const fiches = useMemo(() => TOPICS.filter((tp) => voit(tp.acces)), [voit]);
  const parcours = useMemo(() => JOURNEYS.filter((j) => voit(j.acces)), [voit]);
  const localDe = (id: string) => faq.filter((f) => f.topic_id === id);
  const ficheDe = (id: string | null) => (id ? fiches.find((tp) => tp.id === id) : undefined);

  // Rubriques transversales, hors écran : protection des données (si l'entité active a ses mentions) et délais.
  const rgpdTexte = user?.protection_donnees ? (lang === 'nl' ? user.protection_donnees.mention_nl : user.protection_donnees.mention_fr) : '';
  const infos: { key: Info; label: string }[] = ([
    { key: 'documents', label: t('help.documents') },
    { key: 'nouveautes', label: t('help.nouveautes') },
    { key: 'contact', label: t('help.contact') },
    ...(user?.protection_donnees ? [{ key: 'rgpd', label: t('help.guide.rgpd.titre') }] : []),
    { key: 'delais', label: t('help.guide.delais.titre') },
  ] as { key: Info; label: string }[]);

  const faqCode = FAQ.filter((f) => on(f.module) && (!f.admin || isAdmin) && (!f.permission || can(f.permission)) && (!f.traitant || !!user?.files_tickets?.length))
    .map(({ n }) => ({ key: `q${n}`, label: t(`help.faq.q${n}`), texte: t(`help.faq.a${n}`) }));
  // 0.13.0 (M3) : les questions générales montrent aussi les questions locales rattachées à un écran que la personne voit,
  // avec le nom de l'écran ; à l'impression, elles restent dans la fiche de leur écran.
  const generales = faq.filter((f) => !f.topic_id || (!printMode && !!ficheDe(f.topic_id)));

  // Élément ouvert : l'adresse, sinon le premier parcours, sinon la première fiche.
  const premier = parcours[0] ? `j:${parcours[0].id}` : fiches[0] ? `t:${fiches[0].id}` : 'faq';
  const choix = lireChoix(search) || premier;
  const choisir = (c: string) => { setQuery(''); setSearch(adresseDe(c), { replace: true }); };
  const [ouvrirProc, setOuvrirProc] = useState<string | undefined>(undefined);
  const premierChoix = useRef(true);
  useEffect(() => {
    // L'élément choisi reste visible dans le sommaire quand celui-ci défile (Informations, en bas) ; la page ne bouge pas.
    const id = window.setTimeout(() => {
      const cadre = document.querySelector<HTMLElement>('.app-help-side');
      const el = cadre?.querySelector<HTMLElement>('.app-help-menu .ant-menu-item-selected');
      if (!cadre || !el || cadre.scrollHeight <= cadre.clientHeight) return;
      const haut = el.getBoundingClientRect().top - cadre.getBoundingClientRect().top;
      if (haut < 0 || haut + el.offsetHeight > cadre.clientHeight) cadre.scrollTop += haut - cadre.clientHeight / 3;
    }, 150);
    return () => window.clearTimeout(id);
  }, [choix]);
  useEffect(() => {
    // Un lien « Voir aussi » change ?fiche= sans recharger l'écran : le contenu remonte en haut. À l'arrivée sur l'écran,
    // rien ne défile (le titre et le sommaire restent visibles), ni quand le haut du contenu est déjà dans l'écran.
    // Arrivée avec une fiche dans l'adresse (bouton « ? » d'un écran) : sur téléphone, la fiche est sous le sommaire et remonte.
    // 0.29.0 (R6 de la recette de la 0.28.0) : sur téléphone, le sommaire raccourcit encore après le premier défilement
    // (groupes refermés, questions locales arrivées) ; la fiche remontait alors trop haut. Le contenu est recalé tant que
    // la mise en page bouge (1,5 s au plus), sauf si la personne a défilé elle-même entre-temps.
    const arrivee = premierChoix.current;
    premierChoix.current = false;
    if (arrivee && !lireChoix(search)) return undefined;
    let pose: number | null = null;
    let arret = false;
    let minuteur = 0;
    const debut = Date.now();
    const parLaPersonne = () => { arret = true; };
    window.addEventListener('wheel', parLaPersonne, { passive: true });
    window.addEventListener('touchstart', parLaPersonne, { passive: true });
    window.addEventListener('keydown', parLaPersonne);
    const tic = () => {
      if (arret) return;
      const el = document.getElementById('app-help-content');
      if (el) {
        const haut = el.getBoundingClientRect().top;
        const cible = Math.max(0, Math.round(haut + window.scrollY - 72));
        if (pose === null) {
          // Téléphone : le contenu est sous le sommaire ; il remonte aussi quand il est plus bas que l'écran.
          if (haut < 0 || haut > window.innerHeight * 0.6) { pose = cible; window.scrollTo?.({ top: cible }); }
        } else if (Math.abs(window.scrollY - pose) > 8) {
          arret = true; // la personne a défilé : on ne touche plus à rien
        } else if (Math.abs(cible - pose) > 8) { pose = cible; window.scrollTo?.({ top: cible }); }
      }
      if (!arret && Date.now() - debut < 1500) minuteur = window.setTimeout(tic, 150);
    };
    minuteur = window.setTimeout(tic, 100);
    return () => {
      arret = true;
      window.clearTimeout(minuteur);
      window.removeEventListener('wheel', parLaPersonne);
      window.removeEventListener('touchstart', parLaPersonne);
      window.removeEventListener('keydown', parLaPersonne);
    };
  }, [choix]);

  // Recherche (kit) : fiches, procédures, questions de la fiche, questions générales et locales, rubriques ; un clic ouvre.
  const resultats = useMemo(() => {
    if (!cherche) return [];
    const out: { key: string; label: string; sous: string; ouvrir: () => void }[] = [];
    const inclut = (...s: string[]) => sansAccents(s.map((x) => plain(x, t)).join(' ')).includes(q);
    for (const tp of fiches) {
      const titre = t(tp.titleKey);
      if (inclut(titre, tx(tp.purpose), ...tp.layout.map(tx))) out.push({ key: `t-${tp.id}`, label: titre, sous: plain(tx(tp.purpose), t).slice(0, 140), ouvrir: () => { setOuvrirProc(undefined); choisir(`t:${tp.id}`); } });
      for (const p of tp.procedures.filter((x) => voit(x.acces))) {
        if (inclut(tx(p.title), tx(p.when), tx(p.result), ...p.steps.map(tx))) out.push({ key: `p-${tp.id}-${p.title.fr}`, label: `${titre} : ${tx(p.title)}`, sous: plain(tx(p.steps[0] || p.when), t).slice(0, 140), ouvrir: () => { setOuvrirProc(p.title.fr); choisir(`t:${tp.id}`); } });
      }
      for (const f of tp.faq.filter((x) => voit(x.acces))) if (inclut(tx(f.q), tx(f.a))) out.push({ key: `fq-${tp.id}-${f.q.fr}`, label: plain(tx(f.q), t), sous: titre, ouvrir: () => choisir(`t:${tp.id}`) });
    }
    for (const j of parcours) if (inclut(tx(j.title), tx(j.intro), ...j.steps.map((s) => tx(s.text)))) out.push({ key: `j-${j.id}`, label: tx(j.title), sous: t('help.parcours'), ouvrir: () => choisir(`j:${j.id}`) });
    for (const f of faqCode) if (inclut(f.label, f.texte)) out.push({ key: `c-${f.key}`, label: f.label, sous: t('help.questions_generales'), ouvrir: () => choisir('faq') });
    for (const f of faq) {
      const qf = lang === 'nl' ? f.question_nl : f.question_fr;
      if (sansAccents(`${qf} ${lang === 'nl' ? f.answer_nl : f.answer_fr}`).includes(q)) out.push({ key: `l-${f.id}`, label: qf, sous: f.topic_id && ficheDe(f.topic_id) ? t(ficheDe(f.topic_id)!.titleKey) : t('help.questions_generales'), ouvrir: () => choisir(f.topic_id && ficheDe(f.topic_id) ? `t:${f.topic_id}` : 'faq') });
    }
    if (inclut(t('help.guide.delais.titre'), t('help.guide.delais'))) out.push({ key: 'i-delais', label: t('help.guide.delais.titre'), sous: t('help.informations'), ouvrir: () => choisir('info:delais') });
    if (rgpdTexte && inclut(t('help.guide.rgpd.titre'), rgpdTexte)) out.push({ key: 'i-rgpd', label: t('help.guide.rgpd.titre'), sous: t('help.informations'), ouvrir: () => choisir('info:rgpd') });
    return out.slice(0, 60);
    // Dépendances réduites aux données lues (fonctions de traduction et de choix recréées à chaque rendu).
  }, [q, lang, fiches, parcours, faq, faqCode.length, rgpdTexte]);

  const questions = (
    <>
      {gere && !printMode && (
        <Space wrap style={{ marginBottom: 12 }}>
          <Button icon={<PlusOutlined />} onClick={() => setEdition({ topicId: null })}>{t('help.faq.add')}</Button>
          <Space size={6}><Switch size="small" checked={retirees} onChange={setRetirees} aria-label={t('faq.voir_retirees')} /><span>{t('faq.voir_retirees')}</span></Space>
        </Space>
      )}
      {faqCode.length === 0 && generales.length === 0 ? <Empty description={t('help.no_result')} /> : (
        <Collapse defaultActiveKey={printMode ? [...generales.map((f) => `l${f.id}`), ...faqCode.map((f) => f.key)] : []} items={[
          ...generales.map((f) => ({
            key: `l${f.id}`,
            label: <span>{lang === 'nl' ? f.question_nl : f.question_fr}
              {f.topic_id && ficheDe(f.topic_id) && <Tag style={{ marginInlineStart: 8 }}>{t('faq.ecran').replace('{ecran}', t(ficheDe(f.topic_id)!.titleKey))}</Tag>}
              {!f.is_active && <Tag style={{ marginInlineStart: 8 }}>{t('faq.retiree')}</Tag>}</span>,
            children: <Space direction="vertical" style={{ width: '100%' }}><span style={{ whiteSpace: 'pre-wrap' }}>{lang === 'nl' ? f.answer_nl : f.answer_fr}</span>{actions(f)}</Space>,
          })),
          ...faqCode.map((f) => ({ key: f.key, label: f.label, children: <Typography.Paragraph>{f.texte}</Typography.Paragraph> })),
        ]} />
      )}
      {faq.some((f) => f.topic_id) && !printMode && <Typography.Paragraph type="secondary" style={{ marginTop: 12 }}>{t('faq.par_ecran')}</Typography.Paragraph>}
    </>
  );

  const nouveautes = (
    <List loading={notes === null} dataSource={notes || []} rowKey="version" locale={{ emptyText: t('common.nodata') }} renderItem={(n) => (
      <List.Item style={{ display: 'block' }}>
        <Typography.Title level={3} style={{ fontSize: 15 }}>
          {t('nouveautes.version').replace('{v}', n.version)} · {dayjs(n.date).format('L')}
        </Typography.Title>
        <ul style={{ paddingInlineStart: 20, margin: 0 }}>
          {n.lignes.map((l, i) => <li key={i}>{insecables(lang === 'nl' ? l.nl : l.fr)}</li>)}
        </ul>
      </List.Item>
    )} />
  );

  const contactBloc = (
    <>
      <Typography.Title level={3} style={{ fontSize: 16 }}>{t('help.contact.technique')}{entite ? ` · ${entite.code}` : ''}</Typography.Title>
      {contactVide ? <Typography.Paragraph type="secondary">{t('help.contact.technique.absent')}</Typography.Paragraph> : (
        <Descriptions column={1} size="small" style={{ marginBottom: 16 }}>
          {nomService && <Descriptions.Item label={t('help.contact.service')}>{nomService}</Descriptions.Item>}
          {contact['contact.telephone'] && <Descriptions.Item label={t('help.contact.telephone')}><a href={`tel:${contact['contact.telephone'].replace(/[^+0-9]/g, '')}`}>{contact['contact.telephone']}</a></Descriptions.Item>}
          {contact['contact.courriel'] && <Descriptions.Item label={t('help.contact.courriel')}><a href={`mailto:${contact['contact.courriel']}`}>{contact['contact.courriel']}</a></Descriptions.Item>}
        </Descriptions>
      )}
      <Typography.Title level={3} style={{ fontSize: 16 }}>{t('help.contact.support')}</Typography.Title>
      <Typography.Paragraph>{settings.app.support_contact || t('help.contact.support.absent')}</Typography.Paragraph>
    </>
  );

  const rgpdBloc = user?.protection_donnees ? (
    <>
      <Typography.Paragraph style={{ whiteSpace: 'pre-wrap' }}>{rgpdTexte}</Typography.Paragraph>
      <Typography.Paragraph type="secondary">{t('help.guide.rgpd.dpo')} : {user.protection_donnees.dpo_contact || t('help.guide.rgpd.dpo.absent')}</Typography.Paragraph>
    </>
  ) : null;

  const infoContenu = (k: string) => (k === 'documents' ? <DocumentsReference recherche={query} />
    : k === 'nouveautes' ? nouveautes
      : k === 'contact' ? contactBloc
        : k === 'rgpd' ? rgpdBloc
          : <Typography.Paragraph>{t('help.guide.delais')}</Typography.Paragraph>);

  /** Fiches rangées comme le menu « Par thèmes » (kit) ; un groupe vide disparaît. */
  const groupesFiches = THEMES.map((g) => ({ key: g.key, label: t(g.labelKey), fiches: fiches.filter((tp) => groupeDeFiche(tp) === g.key) })).filter((g) => g.fiches.length);

  const JourneyView = ({ j }: { j: Journey }) => (
    <div>
      <Typography.Title level={2} style={{ fontSize: 18, marginTop: 0 }}>{tx(j.title)}</Typography.Title>
      <Typography.Paragraph style={{ fontSize: 15 }}><RichText text={tx(j.intro)} /></Typography.Paragraph>
      <ol className="app-help-journey">
        {j.steps.map((s, i) => {
          const tp = ficheDe(s.topic);
          const p = tp?.procedures.find((x) => x.title.fr === s.procedure && voit(x.acces));
          return (
            <li key={i}>
              <div><RichText text={tx(s.text)} /></div>
              {tp && !printMode && (
                <Button size="small" type="link" icon={<BookOutlined aria-hidden />} style={{ paddingLeft: 0 }}
                  onClick={() => { setOuvrirProc(p?.title.fr); choisir(`t:${tp.id}`); }}>
                  {t(tp.titleKey)}{p ? ` : ${tx(p.title)}` : ''}
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );

  if (printMode) {
    return (
      <div className="help-print">
        <Typography.Title level={1} style={{ fontSize: 22 }}>{t('help.title')}</Typography.Title>
        <Typography.Paragraph type="secondary">{t('help.print.entete').replace('{date}', dayjs().format('L')).replace('{version}', settings.version || '')}</Typography.Paragraph>
        {parcours.length > 0 && <Typography.Title level={2} style={{ fontSize: 18 }}>{t('help.parcours')}</Typography.Title>}
        {parcours.map((j) => <Card key={j.id} style={{ marginBottom: 16, breakInside: 'avoid' }}><JourneyView j={j} /></Card>)}
        {groupesFiches.map((g) => (
          <section key={g.key} aria-label={g.label} className="app-help-print-page">
            <Typography.Title level={2} style={{ fontSize: 18 }}>{g.label}</Typography.Title>
            {g.fiches.map((tp) => <Card key={tp.id} style={{ marginBottom: 16, breakInside: 'avoid' }}><TopicView topic={tp} expanded localFaq={localDe(tp.id)} /></Card>)}
          </section>
        ))}
        <Typography.Title level={2} style={{ fontSize: 18, marginTop: 24 }}>{t('help.questions_generales')}</Typography.Title>
        {questions}
        <Typography.Title level={2} style={{ fontSize: 18, marginTop: 24 }}>{t('help.informations')}</Typography.Title>
        {rgpdBloc && <><Typography.Title level={3} style={{ fontSize: 16 }}>{t('help.guide.rgpd.titre')}</Typography.Title>{rgpdBloc}</>}
        <Typography.Title level={3} style={{ fontSize: 16 }}>{t('help.guide.delais.titre')}</Typography.Title>
        <Typography.Paragraph>{t('help.guide.delais')}</Typography.Paragraph>
        <Typography.Title level={3} style={{ fontSize: 16 }}>{t('help.contact')}</Typography.Title>
        {contactBloc}
      </div>
    );
  }

  const menuItems: MenuProps['items'] = [
    ...(parcours.length ? [{ key: 'g-parcours', type: 'group' as const, label: t('help.parcours'), children: parcours.map((j) => ({ key: `j:${j.id}`, label: tx(j.title) })) }] : []),
    ...groupesFiches.map((g) => ({ key: `g-${g.key}`, type: 'group' as const, label: g.label, children: g.fiches.map((tp) => ({ key: `t:${tp.id}`, label: t(tp.titleKey) })) })),
    { key: 'g-faq', type: 'group' as const, label: t('help.questions_generales'), children: [{ key: 'faq', label: t('help.faq') }] },
    { key: 'g-info', type: 'group' as const, label: t('help.informations'), children: infos.map((i) => ({ key: `info:${i.key}`, label: i.label })) },
  ];
  const [kind, id] = [choix.split(':')[0], choix.split(':').slice(1).join(':')];
  const topic = kind === 't' ? ficheDe(id) : undefined;
  const journey = kind === 'j' ? parcours.find((j) => j.id === id) : undefined;
  const info = kind === 'info' ? infos.find((i) => i.key === id) : undefined;

  // Documents de référence ouverts : la recherche filtre la liste des documents sur place (comme avant la 0.28.0).
  const filtreDocuments = info?.key === 'documents';
  const contenu = cherche && !filtreDocuments ? (
    resultats.length ? (
      <div>
        <Typography.Title level={2} style={{ fontSize: 18, marginTop: 0 }}>{t('help.resultats').replace('{n}', String(resultats.length))}</Typography.Title>
        {resultats.map((r) => (
          <div key={r.key} className="app-help-result" role="button" tabIndex={0} onClick={r.ouvrir}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); r.ouvrir(); } }}>
            <Typography.Text strong>{r.label}</Typography.Text><br /><Typography.Text type="secondary">{r.sous}</Typography.Text>
          </div>
        ))}
      </div>
    ) : <Empty description={t('help.no_result')} />
  ) : journey ? <JourneyView j={journey} />
    : topic ? <TopicView key={`${topic.id}-${ouvrirProc || ''}`} topic={topic} localFaq={localDe(topic.id)} faqActions={actions} procedureOuverte={ouvrirProc} />
      : info ? <><Typography.Title level={2} style={{ fontSize: 18, marginTop: 0 }}>{info.label}</Typography.Title>{infoContenu(info.key)}</>
        : <><Typography.Title level={2} style={{ fontSize: 18, marginTop: 0 }}>{t('help.faq')}</Typography.Title>{questions}</>;

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
        <Typography.Title level={1} style={{ fontSize: 22, margin: 0, minWidth: 0 }}>{t('help.title')}</Typography.Title>
        <Space wrap className="page-header-actions">
          {/* 0.18.0 (point 4, ERG-07) : la visite guidée se revoit ici. */}
          <Button icon={<CompassOutlined />} onClick={ouvrirVisite}>{t('visite.revoir')}</Button>
          <Button icon={<PrinterOutlined />} onClick={() => window.open(`/help?print=1&t=${Date.now()}`, '_blank')}>{t('help.print')}</Button>
        </Space>
      </div>
      <div className="app-help-center">
        <nav className="app-help-side" aria-label={t('help.sommaire')}>
          <Input.Search className="help-search" allowClear aria-label={t('help.search')} placeholder={t('help.search')} value={query}
            onChange={(e) => setQuery(e.target.value)} style={{ marginBottom: 8 }} />
          <Menu className="app-help-menu" mode="inline" selectedKeys={cherche && !filtreDocuments ? [] : [choix]} items={menuItems}
            onClick={(e) => { setOuvrirProc(undefined); choisir(String(e.key)); }} />
        </nav>
        <Card className="app-help-main" id="app-help-content">{contenu}</Card>
      </div>
      <FaqModal open={!!edition} faq={edition?.faq} topicId={edition?.topicId} onClose={() => setEdition(null)} onSaved={loadFaq} />
      <RetraitFaqModal faq={retrait} onClose={() => setRetrait(null)} onDone={loadFaq} />
    </div>
  );
}
