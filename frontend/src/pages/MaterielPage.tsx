/**
 * Écran « Matériel » (0.30.0, étape 25, points 1 et 2 ; MAT-01, MAT-02, MAT-08 ; module « materiel »).
 *   - Toute personne de l'entité : le catalogue du matériel prêtable (photo, nom, quantité en service, lieu de stockage),
 *     cherché par nom ou code ; « Voir la disponibilité » d'une période donne la quantité libre de chaque article ;
 *     la fiche montre la disponibilité de chaque jour sur 14 jours et les conditions ; « Demander un prêt ».
 *   - Qui gère le matériel (responsable, gestionnaire des réservations) : ajouter, modifier, désactiver un article ; photo ;
 *     unités numérotées ; mettre hors service (avec la demande de réparation) et remettre en service ; vue « Hors service ».
 * ?article=<id> ouvre la fiche (recherche globale).
 */
import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Descriptions, Drawer, Empty, Form, Grid, Image, Input, InputNumber, List, Modal, Popconfirm, Radio, Segmented, Select, Space, Table, Tag, Typography, message } from 'antd';
import { CameraOutlined, DeleteOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import type { Dayjs } from 'dayjs';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import { ChampPeriode, useSaisieRetenue } from '../components/ChampDate';
import { reduirePhoto } from '../photo';
import { jourFr } from '../reservations';
import type { Lieu } from '../lieux';
import type { Demande } from '../demandes';
import PretForm from '../components/materiel/PretForm';
import { baremeTexte, moment, nomArticle, type Article, type Calendrier, type HorsService } from '../materiel';
import BoutonImport from '../components/BoutonImport';

type Vue = 'catalogue' | 'hors_service';
interface SaisieArticle {
  code?: string; nom_fr?: string; nom_nl?: string; suivi: 'quantite' | 'unite'; quantite_totale?: number | null; unites?: string[]; lieu_stockage_id?: number | null;
  preparation_h?: number; retour_h?: number; description_fr?: string; description_nl?: string; conditions_fr?: string; conditions_nl?: string;
  bareme_manque?: number | null; bareme_degat?: number | null;
}
/** 0.31.0 (MAT-05) : barème saisi en euros, gardé en centimes par le serveur. */
const versCentimes = (e?: number | null) => (e === null || e === undefined ? null : Math.round(e * 100));
const versEuros = (c?: number | null) => (c === null || c === undefined ? null : c / 100);

export default function MaterielPage() {
  const { t, lang, hint } = useI18n();
  const { roles } = useAuth();
  const catalogue = useRoles();
  const gerer = hasPermission(catalogue, roles, 'materiel:gerer');
  const voitDemandesEntite = hasPermission(catalogue, roles, 'demandes:entite');
  const mobile = Grid.useBreakpoint().md === false;
  const [params, setParams] = useSearchParams();
  const [vue, setVue] = useState<Vue>('catalogue');
  const [q, setQ] = useState('');
  const [periodeVue, setPeriodeVue] = useState<[Dayjs, Dayjs] | null>(null);
  const [rows, setRows] = useState<Article[]>([]);
  const [hs, setHs] = useState<HorsService[]>([]);
  const [hsToutes, setHsToutes] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fiche, setFiche] = useState<Article | null>(null);
  const [cal, setCal] = useState<Calendrier | null>(null);
  const [edition, setEdition] = useState<Article | 'nouveau' | null>(null);
  const [desactiver, setDesactiver] = useState<{ type: 'article' | 'unite'; id: number; nom: string } | null>(null);
  const [motif, setMotif] = useState('');
  const [nouvelleUnite, setNouvelleUnite] = useState('');
  const [hsOuvert, setHsOuvert] = useState(false);
  const [pret, setPret] = useState<{ article: Article | null } | null>(null);
  const [lieux, setLieux] = useState<Lieu[]>([]);
  const [demandes, setDemandes] = useState<Demande[]>([]);
  const [envoiPhoto, setEnvoiPhoto] = useState(false);
  const [form] = Form.useForm<SaisieArticle>();
  const [formHs] = Form.useForm<{ quantite?: number; unite_id?: number; demande_id?: number; motif?: string }>();
  const verifierSaisie = useSaisieRetenue();
  const suivi = Form.useWatch('suivi', form);
  const fail = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));
  const bornes = periodeVue ? { debut: `${periodeVue[0].format('YYYY-MM-DD')} 00:00`, fin: `${periodeVue[1].format('YYYY-MM-DD')} 23:59` } : {};

  const charger = useCallback(async () => {
    setLoading(true);
    setErreur(null);
    try {
      if (vue === 'hors_service') setHs((await api.page<HorsService>(`/materiel/hors-service${qs({ etat: hsToutes ? 'toutes' : 'en_cours', limit: 200 })}`)).data);
      else setRows((await api.page<Article>(`/materiel${qs({ q: q.trim() || undefined, ...bornes, limit: 200 })}`)).data);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setLoading(false); }
  }, [vue, q, periodeVue, hsToutes, t]);
  useEffect(() => { const m = setTimeout(charger, 250); return () => clearTimeout(m); }, [charger]);

  const ouvrirFiche = async (id: number) => {
    try {
      setFiche(await api.get<Article>(`/materiel/${id}`));
      setCal(await api.get<Calendrier>(`/materiel/${id}/calendrier`));
    } catch (e) { fail(e); }
  };
  useEffect(() => {
    const id = Number(params.get('article'));
    if (id && (!fiche || fiche.id !== id)) ouvrirFiche(id);
  }, [params]);
  const ouvrir = (a: Article) => { const p = new URLSearchParams(params); p.set('article', String(a.id)); setParams(p, { replace: true }); ouvrirFiche(a.id); };
  const fermer = () => { setFiche(null); setCal(null); const p = new URLSearchParams(params); p.delete('article'); setParams(p, { replace: true }); };
  const recharger = async () => { if (fiche) await ouvrirFiche(fiche.id); charger(); };

  useEffect(() => {
    if (!edition) return;
    if (!lieux.length) api.page<Lieu>(`/lieux${qs({ is_active: 1, limit: 200 })}`).then((r) => setLieux(r.data)).catch(() => setLieux([]));
    form.resetFields();
    if (edition === 'nouveau') form.setFieldsValue({ suivi: 'quantite', preparation_h: 0, retour_h: 0, unites: [] });
    else form.setFieldsValue({ code: edition.code, nom_fr: edition.nom_fr, nom_nl: edition.nom_nl, suivi: edition.suivi, quantite_totale: edition.quantite_totale,
      lieu_stockage_id: edition.lieu_stockage_id, preparation_h: edition.preparation_h, retour_h: edition.retour_h,
      bareme_manque: versEuros(edition.bareme_manque_cents), bareme_degat: versEuros(edition.bareme_degat_cents),
      description_fr: edition.description_fr ?? undefined, description_nl: edition.description_nl ?? undefined,
      conditions_fr: edition.conditions_fr ?? undefined, conditions_nl: edition.conditions_nl ?? undefined });
  }, [edition]);

  const texte = (s?: string | null) => (s && s.trim() ? s.trim() : null);
  const enregistrer = async () => {
    let v: SaisieArticle;
    try { v = await form.validateFields(); } catch { return; }
    const corps = { code: v.code!.trim(), nom_fr: v.nom_fr!.trim(), nom_nl: v.nom_nl!.trim(), lieu_stockage_id: v.lieu_stockage_id ?? null,
      preparation_h: v.preparation_h ?? 0, retour_h: v.retour_h ?? 0, description_fr: texte(v.description_fr), description_nl: texte(v.description_nl),
      conditions_fr: texte(v.conditions_fr), conditions_nl: texte(v.conditions_nl),
      bareme_manque_cents: versCentimes(v.bareme_manque), bareme_degat_cents: versCentimes(v.bareme_degat) };
    try {
      if (edition === 'nouveau') {
        const a = await api.post<Article>('/materiel', { ...corps, suivi: v.suivi, ...(v.suivi === 'quantite' ? { quantite_totale: v.quantite_totale } : { unites: (v.unites || []).map((x) => x.trim()).filter(Boolean) }) });
        setEdition(null); charger(); ouvrir(a);
      } else if (edition) {
        await api.put<Article>(`/materiel/${edition.id}`, { ...corps, ...(edition.suivi === 'quantite' ? { quantite_totale: v.quantite_totale } : {}) });
        setEdition(null); recharger();
      }
      message.success(t('mat.enregistre'));
    } catch (e) { fail(e); }
  };
  const confirmerDesactivation = async () => {
    if (!desactiver) return;
    try {
      await api.del(desactiver.type === 'article' ? `/materiel/${desactiver.id}` : `/materiel/unites/${desactiver.id}`, { motif: motif.trim() });
      setDesactiver(null); setMotif(''); recharger();
    } catch (e) { fail(e); }
  };
  const reactiver = async (a: Article) => { try { await api.put<Article>(`/materiel/${a.id}`, { is_active: 1 }); recharger(); } catch (e) { fail(e); } };
  const ajouterUnite = async () => {
    if (!fiche || !nouvelleUnite.trim()) return;
    try { setFiche(await api.post<Article>(`/materiel/${fiche.id}/unites`, { numero: nouvelleUnite.trim() })); setNouvelleUnite(''); charger(); } catch (e) { fail(e); }
  };
  const choisirPhoto = async (file: File | undefined) => {
    if (!fiche || !file) return;
    setEnvoiPhoto(true);
    try { await api.upload<Article>(`/materiel/${fiche.id}/photo`, await reduirePhoto(file)); message.success(t('lieux.photo.saved')); recharger(); }
    catch (e) { if (e instanceof ApiError) fail(e); else message.error(t('lieux.photo.unreadable')); } finally { setEnvoiPhoto(false); }
  };
  const effacerPhoto = async () => { if (fiche) try { await api.del(`/materiel/${fiche.id}/photo`); recharger(); } catch (e) { fail(e); } };

  const ouvrirHs = () => {
    formHs.resetFields();
    setHsOuvert(true);
    setDemandes([]);
  };
  const chercherDemandes = (texteCherche: string) => {
    if (texteCherche.trim().length < 2) return;
    api.page<Demande>(`/demandes${qs({ perimetre: voitDemandesEntite ? 'entite' : 'miennes', q: texteCherche.trim(), limit: 20 })}`).then((r) => setDemandes(r.data)).catch(() => setDemandes([]));
  };
  const enregistrerHs = async () => {
    if (!fiche) return;
    let v: { quantite?: number; unite_id?: number; demande_id?: number; motif?: string };
    try { v = await formHs.validateFields(); } catch { return; }
    try {
      await api.post<HorsService>(`/materiel/${fiche.id}/hors-service`, { ...(fiche.suivi === 'quantite' ? { quantite: v.quantite } : { unite_id: v.unite_id }),
        ...(v.demande_id ? { demande_id: v.demande_id } : {}), motif: v.motif!.trim() });
      message.success(t('mat.hs.ok'));
      setHsOuvert(false); recharger();
    } catch (e) { fail(e); }
  };
  const remettre = async (h: HorsService) => {
    try { await api.post<HorsService>(`/materiel/hors-service/${h.id}/remise`, {}); message.success(t('mat.hs.remis')); recharger(); } catch (e) { fail(e); }
  };

  const photo = (a: Article, taille = 48) => (a.has_photo
    ? <img src={`/api/materiel/${a.id}/photo?v=${encodeURIComponent(a.photo_at || '')}`} alt={t('mat.photo.alt').replace('{nom}', nomArticle(a, lang))}
      width={taille} height={taille} style={{ objectFit: 'cover', borderRadius: 6 }} />
    : <span aria-hidden style={{ display: 'inline-block', width: taille, height: taille, borderRadius: 6, background: 'var(--app-bg-subtle, #f0f0f0)' }} />);
  const quantite = (a: Article) => (a.hors_service ? t('mat.quantite.hs').replace('{n}', String(a.en_service)).replace('{total}', String(a.quantite)) : String(a.quantite));
  const dispo = (a: Article) => (a.disponible === undefined ? null : <Tag color={a.disponible ? 'green' : 'red'}>{t('mat.disponible.n').replace('{n}', String(a.disponible))}</Tag>);
  const stockage = (a: Article) => (a.stockage ? `${a.stockage.code} · ${lang === 'nl' ? a.stockage.nom_nl : a.stockage.nom_fr}` : '—');
  const etatHs = (h: HorsService) => <Tag color={h.etat === 'en_cours' ? 'red' : 'default'}>{t(`mat.hs.etat.${h.etat || 'en_cours'}`)}</Tag>;
  const hsTexte = (h: HorsService) => `${h.unite_numero ? `${t('mat.unite')} ${h.unite_numero}` : `${h.quantite}`}${h.pret_numero ? ` · ${t('mat.hs.retour_pret').replace('{numero}', h.pret_numero)}` : ''}${h.demande_numero ? ` · ${h.demande_numero}` : ''} · ${t('mat.hs.depuis')} ${moment(h.depuis_le)}`;

  const colonnes = [
    { title: <span className="sr-only">{t('mat.col.photo')}</span>, key: 'photo', width: 64, render: (_: unknown, a: Article) => photo(a) },
    { title: t('mat.col.article'), key: 'nom', render: (_: unknown, a: Article) => (
      <Space direction="vertical" size={0}>
        <Button type="link" style={{ padding: 0, height: 'auto', whiteSpace: 'normal', textAlign: 'left' }} onClick={() => ouvrir(a)}>{nomArticle(a, lang)}</Button>
        <span style={{ color: 'var(--app-text-secondary)', fontSize: 13 }}>{a.code}{a.suivi === 'unite' ? ` · ${t('mat.suivi.unite.court')}` : ''}</span>
      </Space>
    ) },
    { title: t('mat.col.quantite'), key: 'quantite', render: (_: unknown, a: Article) => quantite(a) },
    ...(periodeVue ? [{ title: t('mat.col.disponible'), key: 'dispo', render: (_: unknown, a: Article) => dispo(a) }] : []),
    { title: t('mat.col.stockage'), key: 'stockage', render: (_: unknown, a: Article) => stockage(a) },
    ...(gerer ? [{ title: t('resa.col.etat'), key: 'etat', render: (_: unknown, a: Article) => (a.is_active ? null : <Tag>{t('mat.inactif')}</Tag>) }] : []),
  ];

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
        <Typography.Title level={1} style={{ fontSize: 22, margin: 0 }}>{t('nav.materiel')}</Typography.Title>
        <Space wrap>
          <Button type="primary" onClick={() => setPret({ article: null })} className="mat-demander">{t('pret.nouveau')}</Button>
          {gerer && <BoutonImport liste="materiel" />}
          {gerer && <Button onClick={() => setEdition('nouveau')} className="mat-ajouter">{t('mat.ajouter')}</Button>}
        </Space>
      </div>
      <Typography.Paragraph type="secondary">{t(gerer ? 'mat.intro.gerer' : 'mat.intro')}</Typography.Paragraph>
      {gerer && (
        <Segmented<Vue> value={vue} onChange={setVue} style={{ marginBottom: 12 }} className="materiel-vues" options={[
          { value: 'catalogue', label: t('mat.vue.catalogue') }, { value: 'hors_service', className: 'vue-hors-service', label: t('mat.vue.hors_service') },
        ]} />
      )}
      {vue === 'catalogue' && (
        <Space wrap style={{ marginBottom: 12 }} align="end">
          <Input.Search allowClear value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('mat.chercher')} aria-label={t('mat.chercher')} style={{ width: mobile ? '100%' : 260 }} />
          <Space direction="vertical" size={2} className="mat-periode-bloc">
            <span aria-hidden>{t('mat.periode')}</span>
            <ChampPeriode format="DD/MM/YYYY" value={periodeVue} onChange={async (v) => { if (await verifierSaisie()) return; setPeriodeVue(v as [Dayjs, Dayjs] | null); }}
              aria-label={t('mat.periode')} className="mat-periode" />
          </Space>
        </Space>
      )}
      {erreur && <Alert type="error" showIcon role="alert" message={erreur} style={{ marginBottom: 12 }} />}
      {vue === 'hors_service' ? (
        <>
          <Space size={6} style={{ marginBottom: 8 }}>
            <Radio.Group value={hsToutes ? 'toutes' : 'en_cours'} onChange={(e) => setHsToutes(e.target.value === 'toutes')}
              options={[{ value: 'en_cours', label: t('mat.hs.en_cours') }, { value: 'toutes', label: t('mat.hs.toutes') }]} />
          </Space>
          <List<HorsService> loading={loading} dataSource={hs} locale={{ emptyText: <Empty description={t('mat.hs.vide')} /> }} renderItem={(h) => (
            <List.Item key={h.id} actions={h.etat === 'en_cours' ? [<Button key="r" size="small" onClick={() => remettre(h)}>{t('mat.hs.remettre')}</Button>] : []}>
              <div>
                <Space wrap><Button type="link" style={{ padding: 0, fontWeight: 600 }} onClick={() => ouvrirFiche(h.article_id)}>{`${h.article_code} · ${lang === 'nl' ? h.article_nom_nl : h.article_nom_fr}`}</Button>{etatHs(h)}</Space>
                <div style={{ color: 'var(--app-text-secondary)', fontSize: 13 }}>{hsTexte(h)}</div>
              </div>
            </List.Item>
          )} />
        </>
      ) : mobile ? (
        <List<Article> loading={loading} dataSource={rows} locale={{ emptyText: <Empty description={t('mat.vide')} /> }} renderItem={(a) => (
          <List.Item key={a.id}>
            <Space align="start">
              {photo(a, 56)}
              <div>
                <Button type="link" style={{ padding: 0, fontWeight: 600, height: 'auto', whiteSpace: 'normal', textAlign: 'left' }} onClick={() => ouvrir(a)}>{nomArticle(a, lang)}</Button>
                <div style={{ fontSize: 13 }}>{`${t('mat.col.quantite')} : ${quantite(a)}`}</div>
                <Space wrap size={4}>{dispo(a)}{!a.is_active && <Tag>{t('mat.inactif')}</Tag>}</Space>
              </div>
            </Space>
          </List.Item>
        )} />
      ) : (
        <Table<Article> rowKey="id" size="middle" loading={loading} dataSource={rows} columns={colonnes} scroll={{ x: 'max-content' }}
          pagination={{ pageSize: 25, hideOnSinglePage: true }} locale={{ emptyText: <Empty description={t('mat.vide')} /> }} />
      )}

      <Drawer open={!!fiche && !edition && !hsOuvert && !desactiver && !pret} onClose={fermer} width={mobile ? '100%' : 600} destroyOnHidden className="materiel-fiche"
        title={fiche ? nomArticle(fiche, lang) : ''}>
        {fiche && (
          <>
            <Space wrap className="materiel-actions" style={{ display: 'flex', marginBottom: 12 }}>
              {fiche.is_active ? <Button type="primary" onClick={() => setPret({ article: fiche })}>{t('pret.nouveau')}</Button> : <Tag>{t('mat.inactif')}</Tag>}
              {gerer && fiche.is_active ? <Button onClick={() => setEdition(fiche)}>{t('mat.modifier')}</Button> : null}
              {gerer && fiche.is_active ? <Button onClick={ouvrirHs} className="mat-hs">{t('mat.hs.mettre')}</Button> : null}
              {gerer && fiche.is_active ? <Button danger onClick={() => setDesactiver({ type: 'article', id: fiche.id, nom: nomArticle(fiche, lang) })}>{t('mat.desactiver')}</Button> : null}
              {gerer && !fiche.is_active ? <Button onClick={() => reactiver(fiche)}>{t('mat.reactiver')}</Button> : null}
            </Space>
            <div style={{ marginBottom: 12 }}>
              {fiche.has_photo
                ? <Image src={`/api/materiel/${fiche.id}/photo?v=${encodeURIComponent(fiche.photo_at || '')}`} alt={t('mat.photo.alt').replace('{nom}', nomArticle(fiche, lang))}
                  style={{ maxHeight: 240, maxWidth: '100%', objectFit: 'cover', borderRadius: 6 }} />
                : <Typography.Text type="secondary">{t('mat.photo.aucune')}</Typography.Text>}
              {gerer && fiche.is_active === 1 && (
                <Space wrap style={{ display: 'flex', marginTop: 8 }}>
                  <Button icon={<CameraOutlined />} loading={envoiPhoto} onClick={() => document.getElementById('mat-photo')?.click()}>
                    {fiche.has_photo ? t('lieux.photo.replace') : t('lieux.photo.add')}
                  </Button>
                  <input id="mat-photo" type="file" accept="image/*" aria-label={t('lieux.photo.add')} style={{ display: 'none' }}
                    onChange={(e) => { choisirPhoto(e.target.files?.[0]); e.target.value = ''; }} />
                  {fiche.has_photo === 1 && (
                    <Popconfirm title={t('lieux.photo.delete.confirm')} okText={t('yes')} cancelText={t('no')} onConfirm={effacerPhoto}>
                      <Button danger icon={<DeleteOutlined />}>{t('lieux.photo.delete')}</Button>
                    </Popconfirm>
                  )}
                </Space>
              )}
            </div>
            <Descriptions size="small" column={1} bordered items={[
              { key: 'code', label: t('mat.champ.code'), children: fiche.code },
              { key: 'suivi', label: t('mat.champ.suivi'), children: t(`mat.suivi.${fiche.suivi}`) },
              { key: 'quantite', label: t('mat.col.quantite'), children: quantite(fiche) },
              { key: 'stockage', label: t('mat.col.stockage'), children: stockage(fiche) },
              { key: 'delais', label: t('mat.champ.delais'), children: t('mat.delais').replace('{p}', String(fiche.preparation_h)).replace('{r}', String(fiche.retour_h)) },
              { key: 'bareme', label: t('mat.champ.bareme'), children: baremeTexte(fiche, t) },
              ...(fiche.description_fr ? [{ key: 'desc', label: t('mat.champ.description'), children: <span style={{ whiteSpace: 'pre-wrap' }}>{lang === 'nl' ? fiche.description_nl : fiche.description_fr}</span> }] : []),
              ...(fiche.conditions_fr ? [{ key: 'cond', label: t('mat.champ.conditions'), children: <span style={{ whiteSpace: 'pre-wrap' }}>{lang === 'nl' ? fiche.conditions_nl : fiche.conditions_fr}</span> }] : []),
            ]} />
            {cal && (
              <div style={{ marginTop: 16 }} className="materiel-calendrier">
                <Typography.Title level={2} style={{ fontSize: 16 }}>{t('mat.calendrier')}</Typography.Title>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))', gap: 6 }}>
                  {cal.jours.map((j) => (
                    <div key={j.date} style={{ border: '1px solid var(--app-border, #d9d9d9)', borderRadius: 6, padding: '4px 6px' }}>
                      <div style={{ fontSize: 12 }}>{jourFr(j.date).slice(0, 5)}</div>
                      <div style={{ fontWeight: 600, color: j.disponible ? undefined : 'var(--app-danger, #a8071a)' }}>{t('mat.disponible.court').replace('{n}', String(j.disponible))}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {fiche.suivi === 'unite' && (
              <div style={{ marginTop: 16 }}>
                <Typography.Title level={2} style={{ fontSize: 16 }}>{t('mat.unites')}</Typography.Title>
                <List size="small" dataSource={fiche.unites} locale={{ emptyText: t('mat.unites.vide') }} renderItem={(u) => (
                  <List.Item key={u.id} actions={gerer && u.is_active ? [<Button key="d" size="small" danger onClick={() => setDesactiver({ type: 'unite', id: u.id, nom: `${t('mat.unite')} ${u.numero}` })}>{t('mat.desactiver')}</Button>] : []}>
                    <Space wrap><span>{`${t('mat.unite')} ${u.numero}`}</span>{u.hors_service ? <Tag color="red">{t('mat.hs.etat.en_cours')}</Tag> : null}{!u.is_active ? <Tag>{t('mat.inactif')}</Tag> : null}</Space>
                  </List.Item>
                )} />
                {gerer && fiche.is_active === 1 && (
                  <Space.Compact style={{ marginTop: 8 }}>
                    <Input value={nouvelleUnite} onChange={(e) => setNouvelleUnite(e.target.value)} maxLength={30} placeholder={t('mat.unite.numero')} aria-label={t('mat.unite.numero')} onPressEnter={ajouterUnite} />
                    <Button onClick={ajouterUnite} disabled={!nouvelleUnite.trim()}>{t('mat.unite.ajouter')}</Button>
                  </Space.Compact>
                )}
              </div>
            )}
            {gerer && fiche.hors_service_en_cours.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <Typography.Title level={2} style={{ fontSize: 16 }}>{t('mat.vue.hors_service')}</Typography.Title>
                <List size="small" dataSource={fiche.hors_service_en_cours} renderItem={(h) => (
                  <List.Item key={h.id} actions={[<Button key="r" size="small" onClick={() => remettre(h)}>{t('mat.hs.remettre')}</Button>]}>{hsTexte(h)}</List.Item>
                )} />
              </div>
            )}
          </>
        )}
      </Drawer>

      <Modal open={!!edition} title={t(edition === 'nouveau' ? 'mat.ajouter' : 'mat.modifier')} onCancel={() => setEdition(null)} onOk={enregistrer} okText={t('common.save')}
        destroyOnHidden width={mobile ? '100%' : 640}>
        <Form form={form} layout="vertical" requiredMark="optional">
          <Space wrap size={16} align="start">
            <Form.Item name="code" label={t('mat.champ.code')} tooltip={hint('mat.code')} rules={[{ required: true, whitespace: true, message: t('form.obligatoire') },
              { pattern: /^[A-Za-z0-9][A-Za-z0-9._+-]{0,19}$/, message: t('mat.code.format') }]}>
              <Input maxLength={20} style={{ width: 140 }} />
            </Form.Item>
            <Form.Item name="nom_fr" label={t('mat.champ.nom_fr')} tooltip={hint('mat.nom_fr')} rules={[{ required: true, whitespace: true, message: t('form.obligatoire') }]}>
              <Input maxLength={120} style={{ width: mobile ? '100%' : 200 }} />
            </Form.Item>
            <Form.Item name="nom_nl" label={t('mat.champ.nom_nl')} tooltip={hint('mat.nom_nl')} rules={[{ required: true, whitespace: true, message: t('form.obligatoire') }]}>
              <Input maxLength={120} style={{ width: mobile ? '100%' : 200 }} />
            </Form.Item>
          </Space>
          {edition === 'nouveau' && (
            <Form.Item name="suivi" label={t('mat.champ.suivi')} tooltip={hint('mat.suivi')}>
              <Radio.Group options={[{ value: 'quantite', label: t('mat.suivi.quantite') }, { value: 'unite', label: t('mat.suivi.unite') }]} />
            </Form.Item>
          )}
          {(edition === 'nouveau' ? suivi === 'quantite' : edition && edition.suivi === 'quantite') && (
            <Form.Item name="quantite_totale" label={t('mat.champ.quantite')} tooltip={hint('mat.quantite')} rules={[{ required: true, message: t('form.obligatoire') }]}>
              <InputNumber min={1} max={100000} precision={0} style={{ width: 140 }} />
            </Form.Item>
          )}
          {edition === 'nouveau' && suivi === 'unite' && (
            <Form.Item name="unites" label={t('mat.unites')} tooltip={hint('mat.unites')} extra={t('mat.unites.aide')}>
              <Select mode="tags" open={false} tokenSeparators={[',', ';']} maxTagTextLength={30} aria-label={t('mat.unites')} />
            </Form.Item>
          )}
          <Form.Item name="lieu_stockage_id" label={t('mat.col.stockage')} tooltip={hint('mat.stockage')}>
            <Select allowClear showSearch optionFilterProp="label" className="mat-stockage" options={lieux.map((l) => ({ value: l.id, label: `${l.code} · ${lang === 'nl' ? l.nom_nl : l.nom_fr}` }))} />
          </Form.Item>
          <Space wrap size={16}>
            <Form.Item name="preparation_h" label={t('mat.champ.preparation')} tooltip={hint('mat.preparation')}>
              <InputNumber min={0} max={336} precision={0} addonAfter="h" style={{ width: 140 }} />
            </Form.Item>
            <Form.Item name="retour_h" label={t('mat.champ.retour')} tooltip={hint('mat.retour')}>
              <InputNumber min={0} max={336} precision={0} addonAfter="h" style={{ width: 140 }} />
            </Form.Item>
          </Space>
          <Space wrap size={16}>
            <Form.Item name="bareme_manque" label={t('mat.champ.bareme_manque')} tooltip={hint('mat.bareme_manque')}>
              <InputNumber min={0} max={1000000} precision={2} decimalSeparator="," addonAfter="€" style={{ width: 160 }} className="mat-bareme-manque" />
            </Form.Item>
            <Form.Item name="bareme_degat" label={t('mat.champ.bareme_degat')} tooltip={hint('mat.bareme_degat')}>
              <InputNumber min={0} max={1000000} precision={2} decimalSeparator="," addonAfter="€" style={{ width: 160 }} className="mat-bareme-degat" />
            </Form.Item>
          </Space>
          <Typography.Paragraph type="secondary">{t('mat.textes.aide')}</Typography.Paragraph>
          <Form.Item name="description_fr" label={t('mat.champ.description_fr')} tooltip={hint('mat.description')}><Input.TextArea rows={2} maxLength={2000} /></Form.Item>
          <Form.Item name="description_nl" label={t('mat.champ.description_nl')} tooltip={hint('mat.description')}><Input.TextArea rows={2} maxLength={2000} /></Form.Item>
          <Form.Item name="conditions_fr" label={t('mat.champ.conditions_fr')} tooltip={hint('mat.conditions')}><Input.TextArea rows={2} maxLength={2000} /></Form.Item>
          <Form.Item name="conditions_nl" label={t('mat.champ.conditions_nl')} tooltip={hint('mat.conditions')}><Input.TextArea rows={2} maxLength={2000} /></Form.Item>
        </Form>
      </Modal>

      <Modal open={hsOuvert} title={t('mat.hs.mettre')} onCancel={() => setHsOuvert(false)} onOk={enregistrerHs} okText={t('mat.hs.mettre')} destroyOnHidden>
        {fiche && (
          <Form form={formHs} layout="vertical" requiredMark="optional">
            <Typography.Paragraph>{nomArticle(fiche, lang)}</Typography.Paragraph>
            {fiche.suivi === 'quantite' ? (
              <Form.Item name="quantite" label={t('mat.champ.quantite.hs')} tooltip={hint('mat.hs.quantite')} rules={[{ required: true, message: t('form.obligatoire') }]} extra={t('mat.en_service').replace('{n}', String(fiche.en_service))}>
                <InputNumber min={1} max={fiche.en_service || 1} precision={0} style={{ width: 140 }} />
              </Form.Item>
            ) : (
              <Form.Item name="unite_id" label={t('mat.unite')} tooltip={hint('mat.hs.unite')} rules={[{ validator: (_, x) => (x ? Promise.resolve() : Promise.reject(new Error(t('form.obligatoire')))) }]}>
                <Select className="mat-hs-unite" options={fiche.unites.filter((u) => u.is_active && !u.hors_service).map((u) => ({ value: u.id, label: u.numero }))} />
              </Form.Item>
            )}
            <Form.Item name="demande_id" label={t('mat.champ.reparation')} tooltip={hint('mat.reparation')} extra={t('mat.reparation.aide')}>
              <Select allowClear showSearch filterOption={false} onSearch={chercherDemandes} notFoundContent={null} placeholder={t('mat.reparation.chercher')}
                options={demandes.map((d) => ({ value: d.id, label: `${d.numero} · ${d.lieu_code}` }))} />
            </Form.Item>
            <Form.Item name="motif" label={t('mat.champ.motif.hs')} tooltip={hint('mat.hs.motif')} rules={[{ required: true, whitespace: true, message: t('form.obligatoire') }]}>
              <Input.TextArea rows={2} maxLength={500} />
            </Form.Item>
          </Form>
        )}
      </Modal>

      <Modal open={!!desactiver} title={t('mat.desactiver')} onCancel={() => { setDesactiver(null); setMotif(''); }} okText={t('mat.desactiver')}
        okButtonProps={{ danger: true, disabled: !motif.trim() }} onOk={confirmerDesactivation}>
        {desactiver && <Typography.Paragraph>{t('mat.desactiver.confirmer').replace('{nom}', desactiver.nom)}</Typography.Paragraph>}
        <Input.TextArea value={motif} onChange={(e) => setMotif(e.target.value)} maxLength={500} rows={2} aria-label={t('salles.motif')} placeholder={t('mat.desactiver.motif')} />
      </Modal>

      <PretForm ouvert={!!pret} articleDepart={pret?.article || null} onClose={() => setPret(null)} onDone={() => charger()} />
    </div>
  );
}
