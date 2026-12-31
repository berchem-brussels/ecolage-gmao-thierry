/**
 * Étiquettes QR (0.38.0, étape 32, point 3 ; DEM-13, OUV-11, D-03 ; module « patrimoine », qui gère les lieux) : choisir les lieux ou
 * les équipements d'un bâtiment, un format, puis imprimer. ?lieu= ou ?equipement= : une seule étiquette, depuis une fiche.
 * L'adresse du code est celle où l'application est ouverte ; elle est écrite en clair, car une étiquette collée ne se corrige pas.
 */
import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Checkbox, Empty, Segmented, Select, Space, Spin, Typography, message } from 'antd';
import { PrinterOutlined } from '@ant-design/icons';
import { useSearchParams } from 'react-router-dom';
import api, { ApiError, qs } from '../api';
import EtiquetteQr, { type AEtiqueter } from '../components/EtiquetteQr';
import { useImpression } from '../components/OutilsListe';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { ancestors, flatten, type Lieu, type Nature } from '../lieux';
import type { Equipement } from '../equipements';
import { FORMATS, type Format, type QuoiQr } from '../qr';

type Tri = 'local' | 'batiment' | 'tous';

export default function EtiquettesPage() {
  const { t, tField } = useI18n();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const { imprimer } = useImpression();
  const seulLieu = Number(params.get('lieu')) || null;
  const seulEquipement = Number(params.get('equipement')) || null;
  const seul = seulLieu || seulEquipement;
  const [quoi, setQuoi] = useState<QuoiQr>(seulEquipement ? 'equipement' : 'lieu');
  const [format, setFormat] = useState<Format>('moyenne');
  const [tri, setTri] = useState<Tri>('local');
  const [batiment, setBatiment] = useState<number | undefined>();
  const [lieux, setLieux] = useState<Lieu[] | null>(null);
  const [equipements, setEquipements] = useState<Equipement[] | null>(null);
  const [exclus, setExclus] = useState<Set<number>>(new Set());

  useEffect(() => {
    let vivant = true;
    setLieux(null); setBatiment(undefined);
    api.get<{ racines: Lieu[] }>('/lieux/arbre').then((a) => { if (vivant) setLieux(flatten(a.racines)); })
      .catch((e) => { if (vivant) { setLieux([]); message.error(e instanceof ApiError ? e.message : t('common.error')); } });
    return () => { vivant = false; };
  }, [user?.entite_active_id]);

  // Tous les équipements actifs : « limit=200 » sans « offset » lit aussi les pages suivantes (api.ts).
  useEffect(() => {
    if (quoi !== 'equipement') return undefined;
    let vivant = true;
    setEquipements(null);
    api.page<Equipement>(`/equipements${qs({ lieu_id: batiment, is_active: 1, limit: 200 })}`).then((r) => { if (vivant) setEquipements(r.data); })
      .catch((e) => { if (vivant) { setEquipements([]); message.error(e instanceof ApiError ? e.message : t('common.error')); } });
    return () => { vivant = false; };
  }, [quoi, batiment, user?.entite_active_id]);

  const nom = (x: object) => tField(x as Record<string, unknown>, 'nom');
  const actifs = (lieux || []).filter((l) => l.is_active);
  const byId = useMemo(() => new Map((lieux || []).map((l) => [l.id, l])), [lieux]);
  const montres: AEtiqueter[] | null = useMemo(() => {
    if (quoi === 'equipement') return equipements && (seulEquipement ? equipements.filter((e) => e.id === seulEquipement) : equipements);
    if (!lieux) return null;
    if (seulLieu) return actifs.filter((l) => l.id === seulLieu);
    const garder = (n: Nature) => tri === 'tous' || n === tri;
    return actifs.filter((l) => garder(l.nature) && (!batiment || l.id === batiment || ancestors(l.id, byId).some((a) => a.id === batiment)));
  }, [quoi, equipements, lieux, seulLieu, seulEquipement, tri, batiment, byId]);
  useEffect(() => { setExclus(new Set()); }, [quoi, batiment, tri, seul]);
  const choisies = (montres || []).filter((e) => !exclus.has(e.id));

  const basculer = (id: number, dedans: boolean) => setExclus((x) => { const n = new Set(x); if (dedans) n.delete(id); else n.add(id); return n; });
  const toutes = () => { setQuoi(seulEquipement ? 'equipement' : 'lieu'); setParams({}, { replace: true }); };

  return (
    <div className="etiquettes-page">
      <div className="page-header no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, gap: 12, flexWrap: 'wrap' }}>
        <Typography.Title level={1} style={{ fontSize: 22, margin: 0, minWidth: 0 }}>{t('nav.etiquettes')}</Typography.Title>
        <Button type="primary" icon={<PrinterOutlined aria-hidden />} disabled={!choisies.length} onClick={imprimer}>{`${t('qr.imprimer')} (${choisies.length})`}</Button>
      </div>
      <Alert className="no-print" type="warning" showIcon style={{ marginBottom: 16 }} message={<span style={{ overflowWrap: 'anywhere' }}>{t('qr.adresse')} <strong>{window.location.origin}</strong></span>} description={t('qr.adresse.aide')} />
      <Space wrap className="no-print etiquettes-choix" style={{ marginBottom: 16 }}>
        {!seul && <Segmented<QuoiQr> aria-label={t('qr.quoi')} value={quoi} onChange={setQuoi} options={[{ value: 'lieu', label: t('qr.quoi.lieu') }, { value: 'equipement', label: t('qr.quoi.equipement') }]} />}
        {!seul && quoi === 'lieu' && (
          <Segmented<Tri> aria-label={t('qr.tri')} value={tri} onChange={setTri} options={(['local', 'batiment', 'tous'] as Tri[]).map((v) => ({ value: v, label: t(`qr.tri.${v}`) }))} />
        )}
        {!seul && (
          <Select allowClear showSearch optionFilterProp="label" aria-label={t('equip.filtre.batiment')} placeholder={t('equip.filtre.batiment')} style={{ width: 240, maxWidth: 'calc(100vw - 48px)' }}
            value={batiment} onChange={setBatiment} options={actifs.filter((l) => l.nature === 'batiment').map((l) => ({ value: l.id, label: `${l.code} · ${nom(l)}` }))} />
        )}
        <Segmented<Format> aria-label={t('qr.format')} value={format} onChange={setFormat} options={FORMATS.map((f) => ({ value: f, label: t(`qr.format.${f}`) }))} />
        {seul && <Button onClick={toutes}>{t('qr.toutes')}</Button>}
        {!seul && (montres || []).length > 1 && (
          <Button onClick={() => setExclus(choisies.length ? new Set((montres || []).map((e) => e.id)) : new Set())}>{t(choisies.length ? 'qr.aucune' : 'qr.tout')}</Button>
        )}
      </Space>
      {!montres ? <div style={{ textAlign: 'center', padding: 48 }}><Spin aria-label={t('qr.ouverture')} /></div>
        : !montres.length ? <Empty description={t('qr.vide')} />
          : (
            <div className={`etiquettes etiquettes-${format}`}>
              {montres.map((e) => (
                <div key={e.id} className={`etiquette-case${exclus.has(e.id) ? ' no-print etiquette-exclue' : ''}`}>
                  {!seul && <Checkbox checked={!exclus.has(e.id)} onChange={(ev) => basculer(e.id, ev.target.checked)} aria-label={`${t('qr.garder')} ${e.code}`} />}
                  <EtiquetteQr quoi={quoi} element={e} format={format} />
                </div>
              ))}
            </div>
          )}
    </div>
  );
}
