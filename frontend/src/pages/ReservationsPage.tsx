/**
 * Écran « Réservations » (0.27.0, étape 23, point 2 ; SAL-05, SAL-12 ; module « salles »).
 *   - Toute personne : ses réservations (à venir d'abord, ou toutes), état en texte et en couleur, fiche en volet,
 *     annulation jusqu'au délai de la salle (la limite est écrite).
 *   - Qui gère les salles : « À valider » (confirmer, ou refuser avec un motif) et « Toutes » (annuler avec un motif) ;
 *     export et impression de la liste affichée (IMP-03).
 * Série (SAL-04, point 3) : la fiche le dit ; « Confirmer la série » (qui gère) et « Annuler la suite de la série »
 * traitent aussi les dates suivantes, chacune selon ses règles.
 * ?reservation=<id> ouvre la fiche (lien des avis et des courriels).
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Descriptions, Drawer, Empty, Grid, Input, List, Modal, Segmented, Space, Switch, Table, Tag, Typography, message } from 'antd';
import { useSearchParams, Link } from 'react-router-dom';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import OutilsListe, { EnteteImpression, useImpression } from '../components/OutilsListe';
import { COULEUR_ETAT, jourFr, momentLisible, nomSalleReservation, type Reservation, texteAjustement } from '../reservations';
import RemiseCle from '../components/salles/RemiseCle';
import MiseEnPlace from '../components/salles/MiseEnPlace';
import { COULEUR_REMISE, heureLisible, personneDe } from '../cles';
import { COULEUR_PRET, lignesTexte } from '../materiel';

type Vue = 'miennes' | 'a_valider' | 'entite';

export default function ReservationsPage() {
  const { t, lang, tField } = useI18n();
  const { roles, user } = useAuth();
  const catalogue = useRoles();
  const gerer = hasPermission(catalogue, roles, 'salles:gerer');
  const mobile = Grid.useBreakpoint().md === false;
  const [params, setParams] = useSearchParams();
  const [vue, setVue] = useState<Vue>('miennes');
  const [aVenir, setAVenir] = useState(true);
  const [rows, setRows] = useState<Reservation[]>([]);
  const [total, setTotal] = useState(0);
  const [aValider, setAValider] = useState(0);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fiche, setFiche] = useState<Reservation | null>(null);
  const [action, setAction] = useState<'refuser' | 'annuler' | null>(null);
  const [motif, setMotif] = useState('');
  const [serie, setSerie] = useState(false);
  // 0.29.0 (point 3 ; SAL-09) : remise d'une clé ou d'un badge depuis la fiche.
  const [remise, setRemise] = useState(false);
  const { enImpression, imprimer } = useImpression();
  const fail = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));
  const filtres = { perimetre: vue, a_venir: aVenir && vue !== 'a_valider' ? 1 : undefined };

  const charger = useCallback(async () => {
    setLoading(true);
    setErreur(null);
    try {
      const r = await api.page<Reservation>(`/reservations${qs({ ...filtres, limit: 200 })}`);
      setRows(r.data);
      setTotal(r.pagination.total);
      if (gerer) setAValider((await api.page<Reservation>(`/reservations${qs({ perimetre: 'a_valider', limit: 1 })}`)).pagination.total);
    } catch (e) {
      setRows([]);
      setErreur(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setLoading(false); }
  }, [vue, aVenir, gerer, t]);
  useEffect(() => { charger(); }, [charger]);

  useEffect(() => {
    const id = Number(params.get('reservation'));
    if (!id || (fiche && fiche.id === id)) return;
    api.get<Reservation>(`/reservations/${id}`).then(setFiche).catch(fail);
  }, [params]);
  const ouvrir = (r: Reservation) => { setFiche(r); const p = new URLSearchParams(params); p.set('reservation', String(r.id)); setParams(p, { replace: true }); };
  const fermer = () => { setFiche(null); const p = new URLSearchParams(params); p.delete('reservation'); setParams(p, { replace: true }); };
  const apres = (r: Reservation, texte: string) => {
    message.success(r.traitees && r.traitees > 1 ? t('resa.ok.serie').replace('{n}', String(r.traitees)) : texte.replace('{numero}', r.numero));
    setFiche(r); setAction(null); setMotif(''); setSerie(false); charger();
  };

  const confirmer = async (r: Reservation, toute = false) => {
    try { apres(await api.post<Reservation>(`/reservations/${r.id}/confirmer`, toute ? { serie: 1 } : {}), t('resa.ok.confirmee')); } catch (e) { fail(e); }
  };
  const valider = async () => {
    if (!fiche || !action) return;
    try {
      const corps = action === 'refuser' ? { motif: motif.trim() } : { motif: motif.trim() || null, ...(serie ? { serie: 1 } : {}) };
      apres(await api.post<Reservation>(`/reservations/${fiche.id}/${action}`, corps), t(action === 'refuser' ? 'resa.ok.refusee' : 'resa.ok.annulee'));
    } catch (e) { fail(e); }
  };
  // Le motif est exigé d'un refus, et de l'annulation par qui gère une réservation d'autrui ou hors délai.
  const motifExige = !!fiche && (action === 'refuser' || (action === 'annuler' && (fiche.demandeur.id !== user?.id || fiche.annulation_jusqu_au < maintenant())));

  const etat = (r: Reservation) => <Tag color={COULEUR_ETAT[r.etat]}>{t(`resa.etat.${r.etat}`)}</Tag>;
  const quand = (r: Reservation) => `${jourFr(r.date)} · ${r.heure_debut}–${r.heure_fin}`;
  const salle = (r: Reservation) => `${nomSalleReservation(r, lang)} (${r.lieu_code})`;
  const titreVue = t(`resa.vue.${vue}`);

  const colonnes = [
    { title: t('resa.col.numero'), key: 'numero', render: (_: unknown, r: Reservation) => <Button type="link" style={{ padding: 0 }} onClick={() => ouvrir(r)}>{r.numero}</Button> },
    { title: t('resa.col.quand'), key: 'quand', render: (_: unknown, r: Reservation) => quand(r) },
    { title: t('salles.col.salle'), key: 'salle', render: (_: unknown, r: Reservation) => salle(r) },
    { title: t('resa.champ.objet'), key: 'objet', render: (_: unknown, r: Reservation) => <span>{r.objet}{r.serie_id ? <Tag color="blue" style={{ marginLeft: 6 }}>{t('resa.serie.court')}</Tag> : null}</span> },
    ...(vue !== 'miennes' ? [{ title: t('resa.col.demandeur'), key: 'demandeur', render: (_: unknown, r: Reservation) => [r.demandeur.prenom, r.demandeur.nom].filter(Boolean).join(' ') }] : []),
    { title: t('resa.col.etat'), key: 'etat', render: (_: unknown, r: Reservation) => etat(r) },
    // 0.29.0 (R1 de la recette de la 0.28.0) : colonne des actions tenue à droite, jamais coupée par le défilement du tableau.
    ...(enImpression ? [] : [{ title: t('resa.col.actions'), key: 'actions', fixed: 'right' as const, onHeaderCell: () => ({ style: { whiteSpace: 'nowrap' as const } }), render: (_: unknown, r: Reservation) => (
      <Space wrap size={4} className="no-print">
        {r.peut_decider ? <Button size="small" type="primary" onClick={() => confirmer(r)}>{t('resa.confirmer.court')}</Button> : null}
        {r.peut_decider ? <Button size="small" onClick={() => { setFiche(r); setAction('refuser'); }}>{t('resa.refuser')}</Button> : null}
        {r.peut_annuler ? <Button size="small" danger onClick={() => { setFiche(r); setAction('annuler'); }}>{t('resa.annuler')}</Button> : null}
      </Space>
    ) }]),
  ];

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
        <Typography.Title level={1} style={{ fontSize: 22, margin: 0 }}>{t('resa.page.titre')}</Typography.Title>
        <Space wrap className="no-print">
          <Link to="/salles"><Button type="primary">{t('resa.nouvelle')}</Button></Link>
          {gerer && vue !== 'miennes' && <OutilsListe chemin="/reservations/export" filtres={filtres} onImprimer={imprimer} />}
        </Space>
      </div>
      <Typography.Paragraph type="secondary" className="no-print">{t(gerer ? 'resa.page.intro.gerer' : 'resa.page.intro')}</Typography.Paragraph>
      <Space wrap style={{ marginBottom: 12 }} className="no-print">
        {gerer && (
          // Sur téléphone, les trois vues l'une sous l'autre (0.27.0, mobile:check : « Alle » sortait de l'écran à 320 px en NL).
          <Segmented<Vue> value={vue} onChange={setVue} vertical={mobile} block={mobile} options={[
            { value: 'miennes', className: 'vue-miennes', label: t('resa.vue.miennes') },
            { value: 'a_valider', className: 'vue-a_valider', label: `${t('resa.vue.a_valider')}${aValider ? ` (${aValider})` : ''}` },
            { value: 'entite', className: 'vue-entite', label: t('resa.vue.entite') },
          ]} />
        )}
        {vue !== 'a_valider' && (
          <Space size={6}><Switch checked={aVenir} onChange={setAVenir} aria-label={t('resa.a_venir')} /><span>{t('resa.a_venir')}</span></Space>
        )}
      </Space>
      {enImpression && <EnteteImpression titre={titreVue} affichees={rows.length} total={total} />}
      {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
      {mobile && !enImpression ? (
        <List<Reservation> loading={loading} dataSource={rows} locale={{ emptyText: <Empty description={t(`resa.vide.${vue}`)} /> }}
          renderItem={(r) => (
            <List.Item key={r.id}>
              <div style={{ width: '100%' }}>
                <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
                  <Button type="link" style={{ padding: 0, fontWeight: 600 }} onClick={() => ouvrir(r)}>{quand(r)}</Button>
                  <Space size={4}>{r.serie_id ? <Tag color="blue">{t('resa.serie.court')}</Tag> : null}{etat(r)}</Space>
                </Space>
                <div>{salle(r)}</div>
                <div style={{ color: 'var(--app-text-secondary)', fontSize: 13 }}>{r.objet} · {r.numero}</div>
              </div>
            </List.Item>
          )} />
      ) : (
        // Défilement dans le cadre du tableau (0.27.0) : sans lui, la page dépassait l'écran de 768 px (mobile:check, tablette).
        <Table<Reservation> rowKey="id" size="middle" loading={loading} dataSource={rows} columns={colonnes} scroll={{ x: 'max-content' }}
          pagination={enImpression ? false : { pageSize: 25, hideOnSinglePage: true }} locale={{ emptyText: <Empty description={t(`resa.vide.${vue}`)} /> }} />
      )}

      {fiche && gerer && <RemiseCle reservation={fiche} ouvert={remise} onClose={() => setRemise(false)}
        onDone={() => { setRemise(false); api.get<Reservation>(`/reservations/${fiche.id}`).then(setFiche).catch(fail); }} />}
      <Drawer open={!!fiche && !action && !remise} onClose={fermer} width={mobile ? '100%' : 560} title={fiche ? `${fiche.numero}` : ''} className="reservation-fiche" destroyOnHidden>
        {fiche && (
          <>
            <Space wrap style={{ marginBottom: 12 }}>{etat(fiche)}{fiche.passee ? <Tag>{t('resa.passee')}</Tag> : null}
              {fiche.serie_id && fiche.serie_frequence ? <Tag color="blue">{`${t(`resa.repetition.${fiche.serie_frequence}`)}, ${t('resa.serie.jusqua')} ${jourFr(fiche.serie_jusqu_au || '')}`}</Tag> : null}</Space>
            {/* Actions sous les repères (0.27.0) : dans l'en-tête, elles écrasaient le numéro sur trois lignes. */}
            <Space wrap className="reservation-actions" style={{ display: 'flex', marginBottom: 12 }}>
              {fiche.peut_decider ? <Button type="primary" onClick={() => confirmer(fiche)}>{t('resa.confirmer.court')}</Button> : null}
              {fiche.peut_decider ? <Button onClick={() => setAction('refuser')}>{t('resa.refuser')}</Button> : null}
              {fiche.peut_annuler ? <Button danger onClick={() => setAction('annuler')}>{t('resa.annuler')}</Button> : null}
              {fiche.serie_id && fiche.peut_decider ? <Button onClick={() => confirmer(fiche, true)}>{t('resa.serie.confirmer_tout')}</Button> : null}
              {fiche.serie_id && fiche.peut_annuler ? <Button danger onClick={() => { setSerie(true); setAction('annuler'); }}>{t('resa.serie.annuler_suite')}</Button> : null}
              {/* 0.29.0 (point 2 ; SAL-08) : le rendez-vous dans son agenda (fichier .ics). */}
              {['confirmee', 'en_attente'].includes(fiche.etat) && !fiche.passee
                ? <Button href={`/api/reservations/${fiche.id}/ical`} className="resa-agenda" download>{t('resa.agenda')}</Button> : null}
              {/* 0.29.0 (point 3 ; SAL-09) : remettre une clé ou un badge de la salle, qui gère les salles. */}
              {gerer && ['confirmee', 'en_attente'].includes(fiche.etat) && !fiche.passee
                ? <Button onClick={() => setRemise(true)} className="resa-remettre-cle"
                  type={fiche.services.some((s) => s.code === 'cles') && !(fiche.cles || []).some((c) => !c.retour_le) ? 'primary' : 'default'}>{t('cles.remettre')}</Button> : null}
            </Space>
            {fiche.motif && <Alert type={fiche.etat === 'refusee' ? 'error' : 'warning'} showIcon style={{ marginBottom: 12 }} message={`${t('salles.motif')} : ${fiche.motif}`} />}
            {fiche.etat === 'en_attente' && <Alert type="info" showIcon style={{ marginBottom: 12 }} message={t('resa.attente.aide')} />}
            {/* 0.33.0 (R2 de la recette de la 0.32.0) : sur téléphone, libellés au-dessus des valeurs ; le plan prend toute la largeur
                (153 px seulement dans la colonne de droite). */}
            <Descriptions size="small" column={1} bordered layout={mobile ? 'vertical' : 'horizontal'} items={[
              { key: 'salle', label: t('salles.col.salle'), children: <Link to={`/salles?salle=${fiche.salle_id}`}>{salle(fiche)}</Link> },
              { key: 'quand', label: t('resa.recap.quand'), children: quand(fiche) },
              { key: 'objet', label: t('resa.champ.objet'), children: fiche.objet },
              { key: 'nombre', label: t('resa.champ.nombre'), children: `${fiche.nombre} · ${tField(fiche as unknown as Record<string, unknown>, 'configuration_libelle')}` },
              // 0.33.0 (« démo », point 4) : ajustement de la disposition par le demandeur.
              ...(texteAjustement(fiche.ajustement, t) ? [{ key: 'ajust', label: t('ajust.libelle'), children: texteAjustement(fiche.ajustement, t) }] : []),
              { key: 'benef', label: t('resa.champ.beneficiaire'), children: fiche.beneficiaire === 'tiers'
                ? [fiche.beneficiaire_nom, fiche.beneficiaire_contact].filter(Boolean).join(' · ') : t('resa.beneficiaire.interne') },
              { key: 'demandeur', label: t('resa.col.demandeur'), children: [fiche.demandeur.prenom, fiche.demandeur.nom].filter(Boolean).join(' ') },
              // 0.32.0 (étape 26 bis) : disposition (consigne et plan de la configuration) et éléments à installer.
              ...(fiche.mise_en_place && (fiche.mise_en_place.consigne_fr || fiche.mise_en_place.has_plan) ? [{ key: 'mep', label: t('mep.titre'), children: (
                <MiseEnPlace salleId={fiche.salle_id} configurationId={fiche.configuration_id} mep={fiche.mise_en_place}
                  configuration={tField(fiche as unknown as Record<string, unknown>, 'configuration_libelle')} largeur={mobile ? 480 : 280} />
              ) }] : []),
              ...(fiche.installations && fiche.installations.length ? [{ key: 'inst', label: t('mep.champ.a_installer'),
                children: fiche.installations.map((x) => tField(x as unknown as Record<string, unknown>, 'libelle')).join(', ') }] : []),
              { key: 'services', label: t('resa.champ.services'), children: fiche.services.map((s) => tField(s as unknown as Record<string, unknown>, 'libelle')).join(', ') || '—' },
              // 0.29.0 (point 2 ; SAL-03, SAL-08) : participants invités.
              ...(fiche.participants && fiche.participants.length ? [{ key: 'part', label: t('resa.champ.participants'),
                children: fiche.participants.map((p) => [p.prenom, p.nom].filter(Boolean).join(' ')).join(', ') }] : []),
              // 0.29.0 (point 3 ; SAL-09) : clés et badges remis pour la réservation.
              ...(fiche.cles && fiche.cles.length ? [{ key: 'cles', label: t('cles.fiche'), children: (
                <Space direction="vertical" size={2}>
                  {fiche.cles.map((c) => (
                    <span key={c.id}>
                      {`${t(`cles.type.${c.type}`)} ${c.numero} · ${personneDe(c)} · ${c.retour_le ? `${t('cles.col.retour_le')} ${heureLisible(c.retour_le)}` : `${t('cles.col.retour_prevu')} ${heureLisible(c.retour_prevu_le)}`} `}
                      <Tag color={COULEUR_REMISE[c.etat]}>{t(`cles.etat.${c.etat}`)}</Tag>
                    </span>
                  ))}
                  {gerer && <Link to="/cles">{t('nav.cles')}</Link>}
                </Space>
              ) }] : []),
              // 0.29.0 (point 1 ; SAL-07) : demande de logistique des services liés ; le demandeur l'ouvre dans « Mes demandes ».
              ...(fiche.logistique ? [{ key: 'logi', label: t('resa.logistique'), children: fiche.demandeur.id === user?.id
                ? <Link to={`/demandes?demande=${fiche.logistique.id}`}>{fiche.logistique.numero}</Link> : <span>{fiche.logistique.numero}</span> }] : []),
              // 0.30.0 (point 4 ; MAT-09) : matériel commandé avec la salle (prêt joint, accordé à part).
              ...(fiche.pret ? [{ key: 'pret', label: t('resa.materiel'), children: (
                <Space wrap size={4}>
                  <Link to={`/prets?pret=${fiche.pret.id}`}>{fiche.pret.numero}</Link>
                  <span>{lignesTexte(fiche.pret.lignes, lang)}</span>
                  <Tag color={COULEUR_PRET[fiche.pret.etat]}>{t(`pret.etat.${fiche.pret.etat}`)}</Tag>
                </Space>
              ) }] : []),
              ...(fiche.services_remarque ? [{ key: 'rem', label: t('resa.champ.remarque'), children: <span style={{ whiteSpace: 'pre-wrap' }}>{fiche.services_remarque}</span> }] : []),
              // 0.29.0 (R3) : qui gère lit le délai du demandeur, pas « Annulable par vous ».
              ...(['en_attente', 'confirmee'].includes(fiche.etat) && !fiche.passee ? [{ key: 'annul', label: t(fiche.demandeur.id === user?.id ? 'resa.annulation.jusqua' : 'resa.annulation.jusqua.demandeur'), children: momentLisible(fiche.annulation_jusqu_au, lang) }] : []),
            ]} />
            {fiche.services.length > 0 && <Typography.Paragraph type="secondary" style={{ marginTop: 8, fontSize: 13 }}>{t(fiche.logistique ? 'resa.logistique.aide' : 'resa.services.aide')}</Typography.Paragraph>}
          </>
        )}
      </Drawer>

      <Modal open={!!action} title={action === 'refuser' ? t('resa.refuser.titre') : t(serie ? 'resa.serie.annuler_suite' : 'resa.annuler.titre')} onCancel={() => { setAction(null); setMotif(''); setSerie(false); }}
        okText={action === 'refuser' ? t('resa.refuser') : t(serie ? 'resa.serie.annuler_ok' : 'resa.annuler')} okButtonProps={{ danger: true, disabled: motifExige && !motif.trim() }} onOk={valider}>
        {fiche && <Typography.Paragraph>{`${fiche.numero} · ${quand(fiche)} · ${salle(fiche)}`}</Typography.Paragraph>}
        {serie && <Typography.Paragraph>{t('resa.serie.annuler_aide')}</Typography.Paragraph>}
        {/* 0.31.1 (R3 de la recette de la 0.31.0) : ce qui part avec la réservation est dit avant de confirmer. */}
        {action === 'annuler' && fiche && (fiche.pret && ['en_attente', 'confirmee'].includes(fiche.pret.etat) || (fiche.logistique && fiche.logistique.etat !== 'annulee')) && (
          <Typography.Paragraph className="resa-annuler-liens">{[
            fiche.pret && ['en_attente', 'confirmee'].includes(fiche.pret.etat) ? t('resa.annuler.pret').replace('{numero}', fiche.pret.numero) : null,
            fiche.logistique && fiche.logistique.etat !== 'annulee' ? t('resa.annuler.logistique').replace('{numero}', fiche.logistique.numero) : null,
          ].filter(Boolean).join(' ')}</Typography.Paragraph>
        )}
        <Typography.Paragraph type="secondary">{t(motifExige ? 'resa.motif.exige' : 'resa.motif.facultatif')}</Typography.Paragraph>
        <Input.TextArea value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={500} rows={3} aria-label={t('salles.motif')} />
      </Modal>
    </div>
  );
}

/** Heure de Bruxelles « AAAA-MM-JJ HH:MM », pour savoir si le délai d'annulation du demandeur est passé. */
function maintenant() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}
