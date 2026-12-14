/**
 * Écran « Prêts » (0.30.0, étape 25, point 3 ; MAT-03 ; module « materiel »).
 *   - Toute personne : ses prêts (à venir d'abord, ou tous), état en texte et en couleur, fiche en volet, annulation tant
 *     que le prêt n'a pas commencé ; « Demander un prêt ».
 *   - Qui gère le matériel : « À valider » : « Accorder » ouvre l'arbitrage (quantité accordée de chaque article, de zéro à
 *     la quantité demandée, avec le disponible sans ce prêt) ; « Refuser » avec un motif ; « Tous » : annuler avec un motif.
 * Un prêt joint à une réservation de salle (MAT-09) renvoie à sa réservation. ?pret=<id> ouvre la fiche (liens des avis).
 * 0.31.0 (étape 26 ; MAT-04 à MAT-06) : qui gère « Remet le matériel » d'un prêt accordé et « Enregistre le retour » d'un prêt
 * remis (components/materiel/SortieRetourPret.tsx) ; vue « Sortis » (matériel dehors, en retard d'abord signalé) ; la fiche
 * montre la sortie, le retour, le montant, les signatures, les photos, la demande de logistique et le bon PDF.
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Descriptions, Drawer, Empty, Grid, Input, InputNumber, List, Modal, Segmented, Space, Switch, Table, Tag, Typography, message } from 'antd';
import { Link, useSearchParams } from 'react-router-dom';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import PretForm from '../components/materiel/PretForm';
import { BlocSortieRetour, RemisePret, RetourPret } from '../components/materiel/SortieRetourPret';
import { COULEUR_PRET, lignesTexte, moment, nomArticle, periode, quantiteLigne, type Pret } from '../materiel';

type Vue = 'miens' | 'a_valider' | 'remis' | 'entite';

export default function PretsPage() {
  const { t, lang } = useI18n();
  const { roles, user } = useAuth();
  const catalogue = useRoles();
  const gerer = hasPermission(catalogue, roles, 'materiel:gerer');
  const mobile = Grid.useBreakpoint().md === false;
  const [params, setParams] = useSearchParams();
  const [vue, setVue] = useState<Vue>('miens');
  const [aVenir, setAVenir] = useState(true);
  const [rows, setRows] = useState<Pret[]>([]);
  const [aValider, setAValider] = useState(0);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fiche, setFiche] = useState<Pret | null>(null);
  const [action, setAction] = useState<'accorder' | 'refuser' | 'annuler' | null>(null);
  const [accordees, setAccordees] = useState<Record<number, number | null>>({});
  const [motif, setMotif] = useState('');
  const [nouveau, setNouveau] = useState(false);
  const [sortie, setSortie] = useState<'remise' | 'retour' | null>(null);
  const fail = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));

  const charger = useCallback(async () => {
    setLoading(true);
    setErreur(null);
    try {
      const filtre = vue === 'remis' ? { perimetre: 'entite', etat: 'remis' } : { perimetre: vue, a_venir: aVenir && vue !== 'a_valider' ? 1 : undefined };
      setRows((await api.page<Pret>(`/prets${qs({ ...filtre, limit: 200 })}`)).data);
      if (gerer) setAValider((await api.page<Pret>(`/prets${qs({ perimetre: 'a_valider', limit: 1 })}`)).pagination.total);
    } catch (e) {
      setRows([]);
      setErreur(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setLoading(false); }
  }, [vue, aVenir, gerer, t]);
  useEffect(() => { charger(); }, [charger]);

  useEffect(() => {
    const id = Number(params.get('pret'));
    if (!id || (fiche && fiche.id === id)) return;
    api.get<Pret>(`/prets/${id}`).then(setFiche).catch(fail);
  }, [params]);
  const ouvrir = (p: Pret) => { setFiche(p); const x = new URLSearchParams(params); x.set('pret', String(p.id)); setParams(x, { replace: true }); };
  const fermer = () => { setFiche(null); const x = new URLSearchParams(params); x.delete('pret'); setParams(x, { replace: true }); };
  const demarrer = (p: Pret, a: 'accorder' | 'refuser' | 'annuler') => {
    setFiche(p); setMotif('');
    if (a === 'accorder') setAccordees(Object.fromEntries(p.lignes.map((l) => [l.article_id, Math.min(l.quantite_demandee, l.disponible ?? l.quantite_demandee)])));
    setAction(a);
  };
  const apres = (p: Pret, texte: string) => { message.success(texte.replace('{numero}', p.numero)); setFiche(p); setAction(null); setMotif(''); charger(); };

  const valider = async () => {
    if (!fiche || !action) return;
    try {
      if (action === 'accorder') {
        apres(await api.post<Pret>(`/prets/${fiche.id}/confirmer`, { lignes: fiche.lignes.map((l) => ({ article_id: l.article_id, quantite_accordee: accordees[l.article_id] ?? 0 })) }), t('pret.ok.accorde'));
      } else if (action === 'refuser') apres(await api.post<Pret>(`/prets/${fiche.id}/refuser`, { motif: motif.trim() }), t('pret.ok.refuse'));
      else apres(await api.post<Pret>(`/prets/${fiche.id}/annuler`, { motif: motif.trim() || null }), t('pret.ok.annule'));
    } catch (e) { fail(e); }
  };
  // Le motif est exigé d'un refus, et de l'annulation par qui gère le prêt d'autrui ou un prêt commencé.
  const motifExige = !!fiche && (action === 'refuser' || (action === 'annuler' && (fiche.demandeur.id !== user?.id || !!fiche.commence)));
  const rienAccorde = action === 'accorder' && !!fiche && !fiche.lignes.some((l) => (accordees[l.article_id] ?? 0) > 0);

  const etat = (p: Pret) => (
    <Space size={4} wrap>
      <Tag color={COULEUR_PRET[p.etat]}>{t(`pret.etat.${p.etat}`)}</Tag>
      {p.en_retard ? <Tag color="red">{t('pret.en_retard')}</Tag> : null}
    </Space>
  );
  const apresSortie = (p: Pret) => { setFiche(p); charger(); };
  // Dans le tableau, une demande à décider montre « Accorder » et « Refuser » ; « Annuler le prêt » reste dans la fiche
  // (le tableau tient alors dans un écran de bureau, colonne des actions comprise).
  const actions = (p: Pret, tableau = false) => (
    <Space wrap size={4} className="no-print">
      {p.peut_decider ? <Button size="small" type="primary" onClick={() => demarrer(p, 'accorder')}>{t('pret.accorder')}</Button> : null}
      {p.peut_remettre ? <Button size="small" type="primary" className="pret-remettre" onClick={() => { setFiche(p); setSortie('remise'); }}>{t('pret.remettre')}</Button> : null}
      {p.peut_rendre ? <Button size="small" type="primary" className="pret-rendre" onClick={() => { setFiche(p); setSortie('retour'); }}>{t('pret.rendre')}</Button> : null}
      {p.peut_decider ? <Button size="small" onClick={() => demarrer(p, 'refuser')}>{t('resa.refuser')}</Button> : null}
      {p.peut_annuler && !(tableau && (p.peut_decider || p.peut_remettre)) ? <Button size="small" danger onClick={() => demarrer(p, 'annuler')}>{t('pret.annuler')}</Button> : null}
    </Space>
  );
  const periodeEnLignes = (p: Pret) => (p.debut.slice(0, 10) === p.fin.slice(0, 10) ? periode(p.debut, p.fin)
    : <>{moment(p.debut)}<br />{`→ ${moment(p.fin)}`}</>);
  // Objet sous le numéro, période et matériel sur plusieurs lignes : le tableau tient dans un écran de bureau sans passer
  // sous la colonne des actions (relevé sur la capture de l'aide, 0.30.0).
  // 0.31.0 : l'état passe à côté du numéro (« Enregistrer le retour », plus large, cachait la colonne « État » sous les actions).
  const colonnes = [
    { title: t('resa.col.numero'), key: 'numero', render: (_: unknown, p: Pret) => (
      <div style={{ maxWidth: 220, whiteSpace: 'normal' }}>
        <Space size={6} wrap><Button type="link" style={{ padding: 0, height: 'auto' }} onClick={() => ouvrir(p)}>{p.numero}</Button>{etat(p)}</Space>
        <div style={{ color: 'var(--app-text-secondary)', fontSize: 13 }}>{p.objet}{p.reservation ? <Tag color="blue" style={{ marginLeft: 6 }}>{t('pret.avec_salle')}</Tag> : null}</div>
      </div>
    ) },
    { title: t('pret.col.periode'), key: 'periode', render: (_: unknown, p: Pret) => <span style={{ whiteSpace: 'nowrap' }}>{periodeEnLignes(p)}</span> },
    { title: t('pret.col.materiel'), key: 'materiel', render: (_: unknown, p: Pret) => <div style={{ minWidth: 160, maxWidth: 240, whiteSpace: 'normal' }}>{lignesTexte(p.lignes, lang)}</div> },
    ...(vue !== 'miens' ? [{ title: t('resa.col.demandeur'), key: 'demandeur', render: (_: unknown, p: Pret) => [p.demandeur.prenom, p.demandeur.nom].filter(Boolean).join(' ') }] : []),
    { title: t('resa.col.actions'), key: 'actions', fixed: 'right' as const, onHeaderCell: () => ({ style: { whiteSpace: 'nowrap' as const } }), render: (_: unknown, p: Pret) => actions(p, true) },
  ];

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
        <Typography.Title level={1} style={{ fontSize: 22, margin: 0 }}>{t('nav.prets')}</Typography.Title>
        <Space wrap>
          <Button type="primary" onClick={() => setNouveau(true)} className="pret-nouveau">{t('pret.nouveau')}</Button>
          <Link to="/materiel"><Button>{t('pret.catalogue')}</Button></Link>
        </Space>
      </div>
      <Typography.Paragraph type="secondary">{t(gerer ? 'pret.intro.gerer' : 'pret.intro')}</Typography.Paragraph>
      <Space wrap style={{ marginBottom: 12 }}>
        {gerer && (
          <Segmented<Vue> value={vue} onChange={setVue} vertical={mobile} block={mobile} className="prets-vues" options={[
            { value: 'miens', className: 'vue-miens', label: t('pret.vue.miens') },
            { value: 'a_valider', className: 'vue-a_valider', label: `${t('resa.vue.a_valider')}${aValider ? ` (${aValider})` : ''}` },
            { value: 'remis', className: 'vue-remis', label: t('pret.vue.remis') },
            { value: 'entite', className: 'vue-entite', label: t('pret.vue.entite') },
          ]} />
        )}
        {vue !== 'a_valider' && vue !== 'remis' && <Space size={6}><Switch checked={aVenir} onChange={setAVenir} aria-label={t('pret.a_venir')} /><span>{t('pret.a_venir')}</span></Space>}
      </Space>
      {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
      {mobile ? (
        <List<Pret> loading={loading} dataSource={rows} locale={{ emptyText: <Empty description={t(`pret.vide.${vue}`)} /> }} renderItem={(p) => (
          <List.Item key={p.id} className={`pret-etat-${p.etat}`}>
            <div style={{ width: '100%' }}>
              <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
                <Button type="link" style={{ padding: 0, fontWeight: 600 }} onClick={() => ouvrir(p)}>{periode(p.debut, p.fin)}</Button>
                {etat(p)}
              </Space>
              <div>{lignesTexte(p.lignes, lang)}</div>
              <div style={{ color: 'var(--app-text-secondary)', fontSize: 13 }}>{p.objet} · {p.numero}</div>
              {(p.peut_decider || p.peut_annuler || p.peut_remettre || p.peut_rendre) ? <div style={{ marginTop: 4 }}>{actions(p)}</div> : null}
            </div>
          </List.Item>
        )} />
      ) : (
        <Table<Pret> rowKey="id" rowClassName={(p) => `pret-etat-${p.etat}`} size="middle" loading={loading} dataSource={rows} columns={colonnes} scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 25, hideOnSinglePage: true }} locale={{ emptyText: <Empty description={t(`pret.vide.${vue}`)} /> }} />
      )}

      <Drawer open={!!fiche && !action && !sortie} onClose={fermer} width={mobile ? '100%' : 560} title={fiche ? fiche.numero : ''} className="pret-fiche" destroyOnHidden>
        {fiche && (
          <>
            <Space wrap style={{ marginBottom: 12 }}>{etat(fiche)}{fiche.passe ? <Tag>{t('resa.passee')}</Tag> : null}</Space>
            <div style={{ marginBottom: 12 }}>{actions(fiche)}</div>
            {fiche.motif && <Alert type={fiche.etat === 'refusee' ? 'error' : 'warning'} showIcon style={{ marginBottom: 12 }} message={`${t('salles.motif')} : ${fiche.motif}`} />}
            {fiche.etat === 'en_attente' && <Alert type="info" showIcon style={{ marginBottom: 12 }} message={t('pret.attente.aide')} />}
            <Descriptions size="small" column={1} bordered items={[
              { key: 'periode', label: t('pret.col.periode'), children: periode(fiche.debut, fiche.fin) },
              { key: 'lignes', label: t('pret.col.materiel'), children: (
                <Space direction="vertical" size={2}>
                  {fiche.lignes.map((l) => (
                    <span key={l.article_id}>
                      {fiche.etat === 'confirmee' && l.quantite_accordee !== l.quantite_demandee
                        ? t('pret.ligne.reduite').replace('{a}', String(l.quantite_accordee ?? 0)).replace('{d}', String(l.quantite_demandee)).replace('{article}', nomArticle(l, lang))
                        : `${quantiteLigne(l)} × ${nomArticle(l, lang)}`}
                    </span>
                  ))}
                </Space>
              ) },
              { key: 'objet', label: t('pret.champ.objet'), children: fiche.objet },
              { key: 'remise', label: t('pret.champ.mode'), children: fiche.mode === 'livraison' && fiche.lieu
                ? `${t('pret.mode.livraison')} · ${fiche.lieu.code} · ${lang === 'nl' ? fiche.lieu.nom_nl : fiche.lieu.nom_fr}` : t('pret.mode.retrait') },
              { key: 'benef', label: t('pret.champ.beneficiaire'), children: fiche.beneficiaire === 'tiers'
                ? [fiche.beneficiaire_nom, fiche.beneficiaire_contact].filter(Boolean).join(' · ') : t('resa.beneficiaire.interne') },
              { key: 'demandeur', label: t('resa.col.demandeur'), children: [fiche.demandeur.prenom, fiche.demandeur.nom].filter(Boolean).join(' ') },
              ...(fiche.reservation ? [{ key: 'resa', label: t('pret.reservation'), children: <Link to={`/reservations?reservation=${fiche.reservation.id}`}>{fiche.reservation.numero}</Link> }] : []),
              ...(fiche.remarque ? [{ key: 'rem', label: t('resa.champ.remarque'), children: <span style={{ whiteSpace: 'pre-wrap' }}>{fiche.remarque}</span> }] : []),
            ]} />
            <BlocSortieRetour pret={fiche} gerer={gerer} onChange={(p) => { setFiche(p); charger(); }} />
          </>
        )}
      </Drawer>

      <Modal open={!!action} title={action === 'accorder' ? t('pret.accorder.titre') : action === 'refuser' ? t('pret.refuser.titre') : t('pret.annuler.titre')}
        onCancel={() => { setAction(null); setMotif(''); }} onOk={valider}
        okText={action === 'accorder' ? t('pret.accorder') : action === 'refuser' ? t('resa.refuser') : t('pret.annuler')}
        okButtonProps={{ danger: action !== 'accorder', disabled: (motifExige && !motif.trim()) || rienAccorde }}>
        {fiche && <Typography.Paragraph>{`${fiche.numero} · ${periode(fiche.debut, fiche.fin)}`}</Typography.Paragraph>}
        {action === 'accorder' && fiche ? (
          <>
            <Typography.Paragraph type="secondary">{t('pret.accorder.aide')}</Typography.Paragraph>
            <List size="small" dataSource={fiche.lignes} className="pret-arbitrage" renderItem={(l) => (
              <List.Item key={l.article_id}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, width: '100%', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>{nomArticle(l, lang)}</div>
                    <div style={{ fontSize: 13 }}>{t('pret.arbitrage.ligne').replace('{d}', String(l.quantite_demandee)).replace('{dispo}', String(l.disponible ?? '—'))}</div>
                  </div>
                  <InputNumber min={0} max={Math.min(l.quantite_demandee, l.disponible ?? l.quantite_demandee)} precision={0} value={accordees[l.article_id] ?? 0}
                    aria-label={t('pret.accorde.pour').replace('{article}', nomArticle(l, lang))} style={{ width: 110 }}
                    onChange={(q) => setAccordees((x) => ({ ...x, [l.article_id]: q }))} />
                </div>
              </List.Item>
            )} />
            {rienAccorde && <Typography.Paragraph type="danger">{t('pret.accorder.rien')}</Typography.Paragraph>}
          </>
        ) : (
          <>
            <Typography.Paragraph type="secondary">{t(motifExige ? 'resa.motif.exige' : 'resa.motif.facultatif')}</Typography.Paragraph>
            <Input.TextArea value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={500} rows={3} aria-label={t('salles.motif')} />
          </>
        )}
      </Modal>

      {fiche && <RemisePret pret={fiche} ouvert={sortie === 'remise'} onFermer={() => setSortie(null)} onFait={apresSortie} />}
      {fiche && <RetourPret pret={fiche} ouvert={sortie === 'retour'} onFermer={() => setSortie(null)} onFait={apresSortie} />}
      <PretForm ouvert={nouveau} onClose={() => setNouveau(false)} onDone={() => charger()} />
    </div>
  );
}
