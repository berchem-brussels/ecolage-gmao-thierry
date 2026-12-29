/**
 * Écran « Types de contrôle » (0.37.0, étape 30, point 1 ; CTL-01, CTL-05) : contrôles réglementaires de l'entité active,
 * avec leur texte légal, leur fréquence et leur relecture ; fiche avec toutes les versions ; export et impression.
 *   - Une référence non relue à la source ou non validée par le conseiller en prévention se voit dans la liste et dans la
 *     fiche ; un bandeau en donne le nombre. L'application ne dit jamais qu'un contrôle est « conforme » de ce seul fait.
 *   - Lecture : service technique (« demandes:traiter »). Écriture : responsable (« controles:regler »). Le serveur
 *     contrôle chaque appel. Sur téléphone, le contrôle vient en premier et la liste défile de côté dans son cadre.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Button, Checkbox, Descriptions, Drawer, Grid, Input, Select, Space, Table, Tag, Typography, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { CheckCircleOutlined, EditOutlined, FileAddOutlined, PlusOutlined, StopOutlined, UndoOutlined } from '@ant-design/icons';
import api, { ApiError, qs } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import OutilsListe, { EnteteImpression, useImpression } from '../components/OutilsListe';
import FormulaireControle, { type ActionControle } from '../components/controles/FormulairesControle';
import {
  FAMILLES_CONTROLE, estType, frequenceControle, jourFr, sourceSure, texteLegal, typesValides, type FamilleControle, type TypeControle, type VersionControle,
} from '../controles';

type Relecture = 'a_verifier' | 'a_valider';

/** Lecture et réglage selon les rôles de l'entité active (confort d'affichage). */
export function useDroitsControles() {
  const { roles, entite } = useAuth();
  const catalogue = useRoles();
  const regle = !!entite && hasPermission(catalogue, roles, 'controles:regler');
  return { regle, lit: regle || (!!entite && hasPermission(catalogue, roles, 'demandes:traiter')) };
}

export default function TypesControlePage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const { lit, regle } = useDroitsControles();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [famille, setFamille] = useState<FamilleControle | undefined>();
  const [relecture, setRelecture] = useState<Relecture | undefined>();
  const [inactifs, setInactifs] = useState(false);
  const [lignes, setLignes] = useState<TypeControle[] | null>(null);
  const [aValider, setAValider] = useState(0);
  const [creer, setCreer] = useState(false);
  const { enImpression, imprimer } = useImpression();
  const ouvert = /^[1-9]\d*$/.test(params.get('type') || '') ? Number(params.get('type')) : null;
  const ouvrir = (id: number | null) => {
    const p = new URLSearchParams(params);
    if (id) p.set('type', String(id)); else p.delete('type');
    setParams(p, { replace: true });
  };

  const filtres = useMemo(() => ({ q: q.trim() || undefined, famille, is_active: inactifs ? 0 : undefined, ...(relecture && { [relecture]: 1 }) }), [q, famille, inactifs, relecture]);
  const charger = useCallback(() => {
    if (!lit) return;
    api.page<TypeControle>(`/types-controle${qs({ ...filtres, limit: 200 })}`).then((r) => setLignes(typesValides(r.data))).catch(() => setLignes([]));
    api.page<TypeControle>(`/types-controle${qs({ a_valider: 1, limit: 1 })}`).then((r) => setAValider(Number(r?.pagination?.total) || 0)).catch(() => setAValider(0));
  }, [lit, filtres]);
  useEffect(() => { const m = window.setTimeout(charger, filtres.q ? 300 : 0); return () => window.clearTimeout(m); }, [charger, filtres.q, user?.entite_active_id]);

  if (!lit) return null;
  const libelle = (x: TypeControle) => (lang === 'nl' ? x.libelle_nl : x.libelle_fr);

  const colonnes: ColumnsType<TypeControle> = [
    {
      title: t('tcr.col.controle'), key: 'controle', width: 260, onHeaderCell: () => ({ style: { minWidth: 200 } }), render: (_, x) => (
        <Space direction="vertical" size={0}>
          <Button type="link" onClick={() => ouvrir(x.id)} style={{ padding: 0, height: 'auto', whiteSpace: 'normal', textAlign: 'start', fontWeight: 600 }}>{libelle(x)}</Button>
          <Typography.Text type="secondary" style={{ fontSize: 13 }}>{x.code} · {t(`tcr.famille.${x.famille}`)}</Typography.Text>
        </Space>
      ),
    },
    { title: t('tcr.col.texte'), key: 'texte', width: 290, render: (_, x) => texteLegal(t, x.version, lang) },
    { title: t('prev.col.frequence'), key: 'frequence', width: 120, render: (_, x) => frequenceControle(t, x.version) },
    { title: t('tcr.organisme'), key: 'organisme', width: 100, render: (_, x) => t(x.version?.organisme_agree ? 'yes' : 'no') },
    { title: t('tcr.col.relecture'), key: 'relecture', width: 200, render: (_, x) => <Relectures version={x.version} /> },
  ];

  return (
    <div>
      <Typography.Title level={1} style={{ fontSize: 22, marginBottom: 8 }}>{t('nav.types_controle')}</Typography.Title>
      <Typography.Paragraph type="secondary">{t('tcr.intro')}</Typography.Paragraph>
      <EnteteImpression titre={t('nav.types_controle')} />
      {aValider > 0 && <Alert type="warning" showIcon style={{ marginBottom: 16 }} message={(aValider === 1 ? t('tcr.bandeau.un') : t('tcr.bandeau.n')).replace('{n}', String(aValider))} />}
      <Space wrap style={{ marginBottom: 16 }}>
        <Input.Search allowClear aria-label={t('tcr.chercher')} placeholder={t('tcr.chercher')} value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 240 }} />
        <Select allowClear aria-label={t('tcr.famille')} placeholder={t('tcr.famille')} value={famille} onChange={setFamille} style={{ minWidth: 200 }}
          options={FAMILLES_CONTROLE.map((f) => ({ value: f, label: t(`tcr.famille.${f}`) }))} />
        <Select allowClear aria-label={t('tcr.col.relecture')} placeholder={t('tcr.col.relecture')} value={relecture} onChange={setRelecture} style={{ minWidth: 220 }}
          options={(['a_verifier', 'a_valider'] as const).map((k) => ({ value: k, label: t(`tcr.${k}`) }))} />
        <Checkbox checked={inactifs} onChange={(e) => setInactifs(e.target.checked)}>{t('tcr.inactifs')}</Checkbox>
        <OutilsListe chemin="/types-controle/export" filtres={filtres} onImprimer={imprimer} />
        {regle && <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreer(true)}>{t('tcr.creer.titre')}</Button>}
      </Space>
      <Table<TypeControle> rowKey="id" size="small" columns={colonnes} dataSource={lignes || []} loading={lignes === null} scroll={{ x: 970 }}
        pagination={enImpression ? false : { pageSize: 50, hideOnSinglePage: true }} locale={{ emptyText: t('tcr.aucun') }} />
      {ouvert !== null && <FicheTypeControle key={ouvert} id={ouvert} regle={regle} onClose={() => ouvrir(null)} onChange={charger} />}
      {creer && <FormulaireControle action="creer" onClose={() => setCreer(false)} onDone={(x) => { charger(); if (estType(x)) ouvrir(x.id); }} />}
    </div>
  );
}

/** Lecture à la source et validation du conseiller en prévention, dites en mots (jamais par la seule couleur). */
function Relectures({ version }: { version: VersionControle | null }) {
  const { t } = useI18n();
  if (!version) return null;
  return (
    <Space direction="vertical" size={2}>
      <Tag color={version.verifiee_le ? 'green' : 'orange'} style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}>{version.verifiee_le ? t('tcr.lue_le').replace('{date}', jourFr(version.verifiee_le)) : t('tcr.a_verifier')}</Tag>
      <Tag color={version.validee_le ? 'green' : 'orange'} style={{ marginInlineEnd: 0, whiteSpace: 'normal' }}>{version.validee_le ? t('tcr.validee').replace('{date}', jourFr(version.validee_le)) : t('tcr.a_valider')}</Tag>
    </Space>
  );
}

/** Fiche : version applicable aujourd'hui, versions passées et à venir, actions du responsable. */
export function FicheTypeControle({ id, regle, onClose, onChange }: { id: number; regle: boolean; onClose: () => void; onChange: () => void }) {
  const { t, lang } = useI18n();
  const [x, setX] = useState<TypeControle | null>(null);
  const [action, setAction] = useState<{ action: ActionControle; version?: VersionControle } | null>(null);
  useEffect(() => {
    let vivant = true;
    api.get<TypeControle>(`/types-controle/${id}`).then((r) => { if (vivant) setX(estType(r) ? r : null); })
      .catch((e) => { if (vivant) message.error(e instanceof ApiError ? e.message : t('common.error')); });
    return () => { vivant = false; };
  }, [id]);
  const mobile = Grid.useBreakpoint().md === false;
  const recu = (r: TypeControle) => { if (estType(r)) setX(r); onChange(); };
  const remettre = async () => {
    try { recu(await api.put<TypeControle>(`/types-controle/${id}`, { is_active: 1 })); message.success(t('tcr.remettre.ok')); } catch (e) {
      message.error(e instanceof ApiError ? e.message : t('common.error'));
    }
  };
  const versions = Array.isArray(x?.versions) ? x.versions : [];
  const actif = x?.is_active === 1;
  const detail = (v: VersionControle) => {
    const source = sourceSure(v.source_url);
    const precision = lang === 'nl' ? v.precision_nl : v.precision_fr;
    return [
      { key: 'texte', label: t('tcr.col.texte'), children: texteLegal(t, v, lang) },
      { key: 'frequence', label: t('prev.col.frequence'), children: frequenceControle(t, v) },
      { key: 'organisme', label: t('tcr.organisme'), children: t(v.organisme_agree ? 'yes' : 'no') },
      ...(precision ? [{ key: 'precision', label: t('tcr.precision'), children: precision }] : []),
      { key: 'effet', label: t('tcr.date_effet'), children: v.date_effet ? jourFr(v.date_effet) : t('tcr.effet.inconnue') },
      { key: 'relecture', label: t('tcr.col.relecture'), children: (
        <Space wrap>
          <Relectures version={v} />
          {regle && actif && <Button size="small" icon={<CheckCircleOutlined />} onClick={() => setAction({ action: 'relecture', version: v })}
            aria-label={`${t('tcr.relecture.titre')} · ${t('tcr.version').replace('{n}', String(v.numero))}`}>{t('tcr.relecture.titre')}</Button>}
        </Space>
      ) },
      ...(source ? [{ key: 'source', label: t('tcr.source'), children: <a href={source} target="_blank" rel="noopener noreferrer" style={{ overflowWrap: 'anywhere' }}>{source}</a> }] : []),
    ];
  };
  const etatVersion = (v: VersionControle) => (v.numero === x?.version?.numero ? 'courante' : v.numero > (x?.version?.numero ?? 0) ? 'a_venir' : 'ancienne');
  return (
    <Drawer open onClose={onClose} width={620} title={x ? `${x.code} · ${lang === 'nl' ? x.libelle_nl : x.libelle_fr}` : t('nav.types_controle')} destroyOnHidden>
      {!x ? null : (
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          <Space wrap>
            <Tag>{t(`tcr.famille.${x.famille}`)}</Tag>
            {!actif && <Tag>{t('tcr.desactive')}</Tag>}
            {regle && actif && <Button icon={<FileAddOutlined />} onClick={() => setAction({ action: 'version' })}>{t('tcr.version.titre')}</Button>}
            {regle && actif && <Button icon={<EditOutlined />} onClick={() => setAction({ action: 'modifier' })}>{t('tcr.modifier.titre')}</Button>}
            {regle && actif && <Button danger icon={<StopOutlined />} onClick={() => setAction({ action: 'desactiver' })}>{t('tcr.desactiver.titre')}</Button>}
            {regle && !actif && <Button icon={<UndoOutlined />} onClick={remettre}>{t('prev.remettre')}</Button>}
          </Space>
          {!actif && x.motif_desactivation && <Typography.Paragraph type="secondary">{t('tcr.motif').replace('{motif}', x.motif_desactivation)}</Typography.Paragraph>}
          {versions.map((v) => (
            <section key={v.numero} aria-label={t('tcr.version').replace('{n}', String(v.numero))}>
              <Typography.Title level={2} style={{ fontSize: 16 }}>
                {t('tcr.version').replace('{n}', String(v.numero))} <Tag color={etatVersion(v) === 'courante' ? 'blue' : undefined}>{t(`tcr.version.${etatVersion(v)}`)}</Tag>
              </Typography.Title>
              <Descriptions size="small" column={1} bordered layout={mobile ? 'vertical' : 'horizontal'} items={detail(v)} />
            </section>
          ))}
        </Space>
      )}
      {action && x && <FormulaireControle action={action.action} type={x} version={action.version} onClose={() => setAction(null)} onDone={recu} />}
    </Drawer>
  );
}
