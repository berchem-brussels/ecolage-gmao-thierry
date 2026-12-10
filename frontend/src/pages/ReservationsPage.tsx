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
import { COULEUR_ETAT, jourFr, momentLisible, nomSalleReservation, type Reservation } from '../reservations';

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
    ...(enImpression ? [] : [{ title: t('resa.col.actions'), key: 'actions', render: (_: unknown, r: Reservation) => (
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

      <Drawer open={!!fiche && !action} onClose={fermer} width={mobile ? '100%' : 560} title={fiche ? `${fiche.numero}` : ''} className="reservation-fiche" destroyOnHidden>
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
            </Space>
            {fiche.motif && <Alert type={fiche.etat === 'refusee' ? 'error' : 'warning'} showIcon style={{ marginBottom: 12 }} message={`${t('salles.motif')} : ${fiche.motif}`} />}
            {fiche.etat === 'en_attente' && <Alert type="info" showIcon style={{ marginBottom: 12 }} message={t('resa.attente.aide')} />}
            <Descriptions size="small" column={1} bordered items={[
              { key: 'salle', label: t('salles.col.salle'), children: <Link to={`/salles?salle=${fiche.salle_id}`}>{salle(fiche)}</Link> },
              { key: 'quand', label: t('resa.recap.quand'), children: quand(fiche) },
              { key: 'objet', label: t('resa.champ.objet'), children: fiche.objet },
              { key: 'nombre', label: t('resa.champ.nombre'), children: `${fiche.nombre} · ${tField(fiche as unknown as Record<string, unknown>, 'configuration_libelle')}` },
              { key: 'benef', label: t('resa.champ.beneficiaire'), children: fiche.beneficiaire === 'tiers'
                ? [fiche.beneficiaire_nom, fiche.beneficiaire_contact].filter(Boolean).join(' · ') : t('resa.beneficiaire.interne') },
              { key: 'demandeur', label: t('resa.col.demandeur'), children: [fiche.demandeur.prenom, fiche.demandeur.nom].filter(Boolean).join(' ') },
              { key: 'services', label: t('resa.champ.services'), children: fiche.services.map((s) => tField(s as unknown as Record<string, unknown>, 'libelle')).join(', ') || '—' },
              ...(fiche.services_remarque ? [{ key: 'rem', label: t('resa.champ.remarque'), children: <span style={{ whiteSpace: 'pre-wrap' }}>{fiche.services_remarque}</span> }] : []),
              ...(['en_attente', 'confirmee'].includes(fiche.etat) && !fiche.passee ? [{ key: 'annul', label: t('resa.annulation.jusqua'), children: momentLisible(fiche.annulation_jusqu_au, lang) }] : []),
            ]} />
            {fiche.services.length > 0 && <Typography.Paragraph type="secondary" style={{ marginTop: 8, fontSize: 13 }}>{t('resa.services.aide')}</Typography.Paragraph>}
          </>
        )}
      </Drawer>

      <Modal open={!!action} title={action === 'refuser' ? t('resa.refuser.titre') : t(serie ? 'resa.serie.annuler_suite' : 'resa.annuler.titre')} onCancel={() => { setAction(null); setMotif(''); setSerie(false); }}
        okText={action === 'refuser' ? t('resa.refuser') : t('resa.annuler')} okButtonProps={{ danger: true, disabled: motifExige && !motif.trim() }} onOk={valider}>
        {fiche && <Typography.Paragraph>{`${fiche.numero} · ${quand(fiche)} · ${salle(fiche)}`}</Typography.Paragraph>}
        {serie && <Typography.Paragraph>{t('resa.serie.annuler_aide')}</Typography.Paragraph>}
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
