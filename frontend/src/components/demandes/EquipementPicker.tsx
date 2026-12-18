/**
 * 0.35.0 (étape 27, point 2 ; DEM-04, GES-04, M-14) : équipement concerné par une demande, facultatif. Les équipements
 * actifs du bâtiment du lieu choisi (règle du serveur : même bâtiment), ceux du lieu choisi en tête. Rien ne s'affiche
 * si le bâtiment n'a aucun équipement : le formulaire reste aussi simple qu'avant pour la plupart des demandes.
 */
import { useEffect, useState } from 'react';
import { Form, Select } from 'antd';
import api, { qs } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import type { LieuChoisi } from '../../demandes';
import { type Equipement, nomEquipement } from '../../equipements';

interface Props {
  lieu: LieuChoisi | null;
  value: number | null;
  onChange: (id: number | null) => void;
}

/** Bâtiment du lieu (le plus proche dans le chemin, lui-même compris) ; à défaut, la racine du chemin. */
export function perimetre(lieu: LieuChoisi): number {
  const c = lieu.chemin && lieu.chemin.length ? lieu.chemin : [{ id: lieu.id, nature: undefined }];
  const bat = [...c].reverse().find((e) => e.nature === 'batiment');
  return (bat || c[0]).id;
}

export default function EquipementPicker({ lieu, value, onChange }: Props) {
  const { t, hint, lang } = useI18n();
  const [liste, setListe] = useState<Equipement[]>([]);
  const racine = lieu ? perimetre(lieu) : null;

  useEffect(() => {
    if (!racine) { setListe([]); return undefined; }
    let vivant = true;
    api.page<Equipement>(`/equipements${qs({ lieu_id: racine, is_active: 1, limit: 200 })}`)
      .then((r) => { if (vivant) setListe(r.data); }).catch(() => { if (vivant) setListe([]); });
    return () => { vivant = false; };
  }, [racine]);

  // Un équipement choisi qui n'est plus dans la liste (autre bâtiment) est retiré.
  useEffect(() => { if (value && liste.length && !liste.some((e) => e.id === value)) onChange(null); }, [liste]);

  if (!liste.length && !value) return null;
  const ici = (e: Equipement) => (lieu && e.lieu_id === lieu.id ? 0 : 1);
  const options = [...liste].sort((a, b) => ici(a) - ici(b) || a.code.localeCompare(b.code))
    .map((e) => ({ value: e.id, label: `${nomEquipement(e, lang)} · ${lang === 'nl' ? e.lieu_nom_nl : e.lieu_nom_fr}` }));
  return (
    <Form.Item label={t('demande.equipement')} tooltip={hint('demande.equipement')} style={{ marginTop: 12, marginBottom: 0 }} htmlFor="demande-equipement">
      <Select id="demande-equipement" allowClear showSearch optionFilterProp="label" placeholder={t('demande.equipement.aucun')}
        value={value ?? undefined} onChange={(v) => onChange(v ?? null)} options={options} />
    </Form.Item>
  );
}
