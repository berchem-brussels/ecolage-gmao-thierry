/**
 * Écran « Importer » (0.38.0, étape 32 ; IMP-01, IMP-02) : une liste se remplit depuis un fichier Excel ou CSV en trois étapes.
 *   1. Fichier : la liste voulue, le modèle à télécharger, le fichier. Il est lu par le serveur et n'est jamais gardé.
 *   2. Colonnes : l'application reconnaît ce qu'elle peut ; la personne corrige et dit quoi mettre quand une case est vide.
 *   3. Résultat : la simulation d'abord, ligne par ligne, sans rien enregistrer ; puis l'import, avec les mêmes lignes.
 * Une ligne déjà connue n'est jamais modifiée. La liste ouverte est dans l'adresse (?liste=lieux).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Checkbox, Empty, Grid, Input, Radio, Select, Space, Spin, Steps, Table, Tag, Typography, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { remettre } from '../components/BoutonExport';
import {
  csvRapport, proposer, ranger, rangTitres, typeFichier,
  type ChampImport, type EtatLigne, type Envoi, type FichierLu, type LigneRapport, type Rapport, type TypeImport,
} from '../imports';

const COULEUR: Record<EtatLigne, string> = { cree: 'green', present: 'default', refuse: 'red' };

export default function ImportsPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const navigate = useNavigate();
  const mobile = !Grid.useBreakpoint().md;
  const [params, setParams] = useSearchParams();
  const [types, setTypes] = useState<TypeImport[] | null>(null);
  // 0.38.1 (recette de la 0.38.0, D2) : une liste qui ne se charge pas n'est pas une liste vide.
  const [panne, setPanne] = useState(false);
  const [essai, setEssai] = useState(0);
  const [etape, setEtape] = useState(0);
  const [occupe, setOccupe] = useState(false);
  const [fichier, setFichier] = useState<File | null>(null);
  const [lu, setLu] = useState<FichierLu | null>(null);
  const [titres, setTitres] = useState(0);
  const [colonnes, setColonnes] = useState<Record<string, number>>({});
  const [siVide, setSiVide] = useState<Record<string, string>>({});
  const [nlRepris, setNlRepris] = useState(false);
  const [envoi, setEnvoi] = useState<Envoi | null>(null);
  const [rapport, setRapport] = useState<Rapport | null>(null);
  const [filtre, setFiltre] = useState<EtatLigne | 'tous'>('tous');
  const entree = useRef<HTMLInputElement>(null);

  const nom = useCallback((x: { titre_fr: string; titre_nl: string }) => (lang === 'nl' ? x.titre_nl : x.titre_fr), [lang]);
  const type = types?.find((x) => x.code === params.get('liste')) || types?.[0] || null;
  const recommencer = useCallback(() => {
    setEtape(0); setFichier(null); setLu(null); setTitres(0); setColonnes({}); setSiVide({}); setNlRepris(false); setEnvoi(null); setRapport(null); setFiltre('tous');
  }, []);
  // Changer d'entité active recommence tout : un fichier lu pour l'une ne s'importe jamais dans l'autre.
  useEffect(() => {
    recommencer();
    setPanne(false);
    api.get<TypeImport[]>('/imports').then((r) => setTypes(Array.isArray(r) ? r : [])).catch(() => setPanne(true));
  }, [recommencer, user?.entite_active_id, essai]);

  const echec = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'), 8);
  const reconnaitre = (ty: TypeImport, f: FichierLu, rang: number) => { setTitres(rang); setColonnes(proposer(ty.champs, f.lignes[rang]?.c || [])); };

  const lire = async (f: File, feuille?: number) => {
    if (!type) return;
    setOccupe(true);
    try {
      const r = await api.upload<FichierLu>(`/imports/${type.code}/fichier${qs({ feuille })}`, new Blob([f], { type: typeFichier(f.name) }), f.name);
      setFichier(f); setLu(r); setRapport(null); setEnvoi(null);
      reconnaitre(type, r, rangTitres(r.lignes));
      setEtape(1);
    } catch (e) { echec(e); } finally { setOccupe(false); }
  };
  const telechargerModele = async () => {
    if (!type) return;
    try { const r = await api.telecharger(`/imports/${type.code}/modele`); remettre(r.blob, r.fichier); } catch (e) { echec(e); }
  };

  const lignes = useMemo(() => (lu ? ranger(lu.lignes, titres, colonnes) : []), [lu, titres, colonnes]);
  const manquants = type ? type.champs.filter((c) => c.requis && !(c.cle in colonnes) && !siVide[c.cle]) : [];
  const trop = !!type && lignes.length > type.lignes_max;

  const simuler = async () => {
    if (!type) return;
    const e: Envoi = { lignes, si_vide: Object.fromEntries(Object.entries(siVide).filter(([, v]) => v.trim())), nl_depuis_fr: nlRepris ? 1 : 0 };
    setOccupe(true);
    try {
      const r = await api.post<Rapport>(`/imports/${type.code}/simuler`, e);
      setEnvoi(e); setRapport(r); setFiltre(r.refuses ? 'refuse' : 'tous'); setEtape(2);
    } catch (x) { echec(x); } finally { setOccupe(false); }
  };
  const importer = async () => {
    if (!type || !envoi) return;
    setOccupe(true);
    try {
      const r = await api.post<Rapport>(`/imports/${type.code}`, envoi);
      setRapport(r); setFiltre('tous');
      message.success(`${t(type.rattache ? 'imp.fait.rattache' : 'imp.fait')} ${r.crees}`);
    } catch (x) { echec(x); } finally { setOccupe(false); }
  };

  if (panne) {
    return (
      <>
        <Typography.Title level={1} style={{ fontSize: 22 }}>{t('nav.imports')}</Typography.Title>
        <Alert type="error" showIcon message={t('imp.panne')} action={<Button size="small" onClick={() => { setTypes(null); setEssai((n) => n + 1); }}>{t('qr.reessayer')}</Button>} />
      </>
    );
  }
  if (!types) return <Spin />;
  if (!type) return <><Typography.Title level={1} style={{ fontSize: 22 }}>{t('nav.imports')}</Typography.Title><Empty description={t('imp.aucune')} /></>;

  const fini = !!rapport && !rapport.simulation;
  // Les agents ne sont pas créés mais rattachés, et « déjà présents » veut dire « rien à changer ».
  const mot = (e: EtatLigne, sorte: 'etat' | 'nb') => {
    const suite = type.rattache && e !== 'refuse' ? '.rattache' : '';
    return t(e === 'cree' && !fini ? `imp.etat.acreer${suite}` : `imp.${sorte}.${e}${suite}`);
  };
  const libelleEtat = (e: EtatLigne) => mot(e, 'etat');
  const libelleNombre = (e: EtatLigne) => mot(e, 'nb');
  const entetes = lu?.lignes[titres]?.c || [];
  const exemple = (i: number) => lu?.lignes.slice(titres + 1).map((l) => l.c[i]).find(Boolean) || '';
  const lettre = (i: number) => (i >= 26 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26));
  // Une colonne remplie du fichier que rien ne reprend se dit : rien ne se perd en silence.
  const ignorees = entetes.map((h, i) => ({ h, i })).filter(({ i }) => !Object.values(colonnes).includes(i) && exemple(i)).map(({ h, i }) => h || `${t('imp.colonne')} ${lettre(i)}`);

  const champDefaut = (c: ChampImport) => {
    const libelle = `${t('imp.sivide')} : ${nom(c)}`;
    if (['nom_fr', 'nom_nl', 'code', 'nom', 'courriel', 'ean', 'numero_entreprise', 'numero_serie', 'compteur', 'unites'].includes(c.cle)) return null;
    const poser = (v?: string) => setSiVide((s) => { const { [c.cle]: _, ...r } = s; return v ? { ...r, [c.cle]: v } : r; });
    return c.valeurs
      ? <Select allowClear showSearch optionFilterProp="label" style={{ width: '100%', minWidth: 130 }} aria-label={libelle} placeholder={t('imp.rien')} value={siVide[c.cle]} onChange={poser}
          options={c.valeurs.map((v) => ({ value: v.code, label: lang === 'nl' ? v.nl : v.fr }))} />
      : <Input style={{ minWidth: 130 }} aria-label={libelle} placeholder={t('imp.rien')} value={siVide[c.cle] || ''} maxLength={500} onChange={(e) => poser(e.target.value)} />;
  };
  const colonnesChamps: ColumnsType<ChampImport> = [
    { key: 'champ', title: t('imp.champ'), width: mobile ? 150 : 260, render: (_, c) => (
      <div><span>{nom(c)}{c.requis ? <span aria-label={t('imp.obligatoire')}> *</span> : null}</span>
        {(lang === 'nl' ? c.aide_nl : c.aide_fr) && <div><Typography.Text type="secondary" style={{ fontSize: 12 }}>{lang === 'nl' ? c.aide_nl : c.aide_fr}</Typography.Text></div>}</div>) },
    { key: 'colonne', title: t('imp.colonne'), width: 260, render: (_, c) => (
      <Select allowClear showSearch optionFilterProp="label" style={{ width: '100%', minWidth: 170 }} aria-label={`${t('imp.colonne')} : ${nom(c)}`} placeholder={t('imp.pasdecolonne')}
        value={colonnes[c.cle]} onChange={(v?: number) => setColonnes((s) => { const { [c.cle]: _, ...r } = s; return v === undefined ? r : { ...r, [c.cle]: v }; })}
        options={entetes.map((h, i) => ({ value: i, label: `${lettre(i)} · ${h || t('imp.sanstitre')}` }))} />) },
    { key: 'exemple', title: t('imp.exemple'), width: 180, render: (_, c) => <Typography.Text type="secondary" style={{ overflowWrap: 'anywhere' }}>{c.cle in colonnes ? exemple(colonnes[c.cle]).slice(0, 80) : ''}</Typography.Text> },
    { key: 'defaut', title: t('imp.sivide'), width: 210, render: (_, c) => champDefaut(c) },
  ];
  const colonnesRapport: ColumnsType<LigneRapport> = [
    { key: 'ligne', title: t('imp.ligne'), dataIndex: 'ligne', width: 70 },
    { key: 'etat', title: t('imp.etat'), width: 130, render: (_, l) => <Tag color={COULEUR[l.etat]}>{libelleEtat(l.etat)}</Tag> },
    { key: 'code', title: t('imp.code'), width: 150, render: (_, l) => l.code || '' },
    { key: 'nom', title: t('imp.nom'), width: 220, render: (_, l) => <span style={{ overflowWrap: 'anywhere' }}>{l.nom}</span> },
    { key: 'messages', title: t('imp.message'), width: 380, render: (_, l) => l.messages.map((m) => <div key={m} style={{ overflowWrap: 'anywhere' }}>{m}</div>) },
  ];
  const telechargerRapport = () => rapport && remettre(csvRapport([t('imp.ligne'), t('imp.etat'), t('imp.code'), t('imp.nom'), t('imp.message')],
    rapport.lignes.map((l) => [String(l.ligne), libelleEtat(l.etat), l.code || '', l.nom, l.messages.join(' ')])), `${t('imp.rapport.fichier')}-${type.code}.csv`);

  return (
    <div className="imports">
      <Typography.Title level={1} style={{ fontSize: 22, marginTop: 0 }}>{t('nav.imports')}</Typography.Title>
      <Steps current={fini ? 3 : etape} size="small" direction={mobile ? 'vertical' : 'horizontal'} style={{ marginBottom: 20, maxWidth: 760 }}
        items={[{ title: t('imp.etape.fichier') }, { title: t('imp.etape.colonnes') }, { title: t('imp.etape.resultat') }]} />

      {etape === 0 && (
        <Space direction="vertical" size={20} style={{ width: '100%' }} className="imports-fichier">
          <div>
            <Typography.Title level={2} style={{ fontSize: 16 }}>{t('imp.quoi')}</Typography.Title>
            <Radio.Group value={type.code} onChange={(e) => setParams({ liste: e.target.value }, { replace: true })} aria-label={t('imp.quoi')}>
              <Space direction="vertical">{types.map((x) => <Radio key={x.code} value={x.code}>{nom(x)}</Radio>)}</Space>
            </Radio.Group>
          </div>
          <div>
            <Typography.Paragraph>{t('imp.modele.aide')}</Typography.Paragraph>
            <Button icon={<DownloadOutlined aria-hidden />} onClick={telechargerModele}>{t('imp.modele')}</Button>
          </div>
          <div>
            <Typography.Paragraph>{t('imp.fichier.aide')}</Typography.Paragraph>
            <input ref={entree} type="file" accept=".xlsx,.csv,.txt" style={{ display: 'none' }} data-testid="import-fichier" aria-label={t('imp.fichier')}
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) lire(f); }} />
            <Button type="primary" icon={<UploadOutlined aria-hidden />} loading={occupe} onClick={() => entree.current?.click()}>{t('imp.fichier')}</Button>
          </div>
        </Space>
      )}

      {etape === 1 && lu && (
        <div className="imports-colonnes">
          <Typography.Paragraph><strong>{fichier?.name}</strong> · {nom(type)} · {lignes.length} {t('imp.lignes')}</Typography.Paragraph>
          <Space wrap size={[24, 12]} style={{ marginBottom: 16 }}>
            {lu.feuilles.length > 1 && (
              <label>{t('imp.feuille')}{' '}
                <Select style={{ minWidth: 180 }} aria-label={t('imp.feuille')} value={lu.feuille} loading={occupe} onChange={(v: number) => fichier && lire(fichier, v)} options={lu.feuilles.map((f, i) => ({ value: i, label: f }))} />
              </label>)}
            <label>{t('imp.titres')}{' '}
              <Select style={mobile ? { width: 'calc(100vw - 24px)', display: 'block' } : { width: 420 }} aria-label={t('imp.titres')} value={titres} onChange={(v: number) => reconnaitre(type, lu, v)}
                options={lu.lignes.slice(0, 15).map((l, i) => ({ value: i, label: `${l.n} · ${l.c.filter(Boolean).slice(0, 4).join(' | ')}`.slice(0, 70) }))} />
            </label>
          </Space>
          <Table<ChampImport> size="small" rowKey="cle" columns={colonnesChamps} dataSource={type.champs} pagination={false} scroll={{ x: 900 }} />
          {type.champs.some((c) => c.cle === 'nom_nl') && (
            <div style={{ marginTop: 16 }}><Checkbox checked={nlRepris} onChange={(e) => setNlRepris(e.target.checked)}>{t('imp.nl')}</Checkbox></div>)}
          {ignorees.length > 0 && <Alert style={{ marginTop: 16 }} type="info" showIcon message={`${t('imp.ignorees')} ${ignorees.join(', ')}`} />}
          {manquants.length > 0 && <Alert style={{ marginTop: 16 }} type="warning" showIcon message={`${t('imp.manque')} ${manquants.map(nom).join(', ')}`} />}
          {trop && <Alert style={{ marginTop: 16 }} type="error" showIcon message={`${t('imp.trop')} ${type.lignes_max}`} />}
          {!lignes.length && <Alert style={{ marginTop: 16 }} type="warning" showIcon message={t('imp.sanslignes')} />}
          <Space wrap style={{ marginTop: 16 }}>
            <Button onClick={recommencer} disabled={occupe}>{t('imp.autre')}</Button>
            <Button type="primary" loading={occupe} disabled={!!manquants.length || trop || !lignes.length} onClick={simuler}>{t('imp.simuler')}</Button>
          </Space>
          <Typography.Paragraph type="secondary" style={{ marginTop: 8 }}>{t('imp.simuler.aide')}</Typography.Paragraph>
        </div>
      )}

      {etape === 2 && rapport && (
        <div className="imports-resultat">
          <Alert showIcon type={fini ? 'success' : rapport.refuses ? 'warning' : 'info'} style={{ marginBottom: 16 }} message={t(fini ? 'imp.fini' : 'imp.simulation')}
            description={`${libelleNombre('cree')} : ${rapport.crees} · ${libelleNombre('present')} : ${rapport.presents} · ${libelleNombre('refuse')} : ${rapport.refuses}`} />
          <Space wrap style={{ marginBottom: 12 }}>
            {!fini && <Button disabled={occupe} onClick={() => setEtape(1)}>{t('imp.retour')}</Button>}
            {!fini && <Button type="primary" loading={occupe} disabled={!rapport.crees} onClick={importer}>{`${t('imp.importer')} (${rapport.crees})`}</Button>}
            {fini && <Button type="primary" onClick={() => navigate(type.ecran)}>{t('imp.voir')}</Button>}
            {fini && <Button onClick={recommencer}>{t('imp.autre')}</Button>}
            <Button icon={<DownloadOutlined aria-hidden />} onClick={telechargerRapport}>{t('imp.rapport')}</Button>
          </Space>
          {!fini && <Typography.Paragraph type="secondary">{t('imp.importer.aide')}</Typography.Paragraph>}
          <div style={{ marginBottom: 12 }}>
            <Radio.Group value={filtre} onChange={(e) => setFiltre(e.target.value)} optionType="button" aria-label={t('imp.etat')}
              options={[{ value: 'tous', label: `${t('imp.tous')} (${rapport.total})` }, { value: 'cree', label: `${libelleNombre('cree')} (${rapport.crees})` },
                { value: 'present', label: `${libelleNombre('present')} (${rapport.presents})` }, { value: 'refuse', label: `${libelleNombre('refuse')} (${rapport.refuses})` }]} />
          </div>
          <Table<LigneRapport> size="small" rowKey={(l) => `${l.ligne}`} columns={colonnesRapport} dataSource={rapport.lignes.filter((l) => filtre === 'tous' || l.etat === filtre)}
            pagination={{ pageSize: 50, hideOnSinglePage: true, showSizeChanger: false }} scroll={{ x: 950 }} />
        </div>
      )}
    </div>
  );
}
