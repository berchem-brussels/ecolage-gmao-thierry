/**
 * Raccourcis de « Nouvelle demande » (version 0.26.0, étape 21 B, point 1 ; cahier des charges DEM-14, manque M-07) :
 * « Demandes fréquentes ». Deux sortes de boutons, rendus par le serveur (GET /api/demandes/raccourcis) :
 * - les modèles du responsable de l'entité (« Ampoule à remplacer ») : catégorie choisie et, si la description est
 *   encore vide, son début dans la langue de l'écran ;
 * - les demandes habituelles de la personne (même catégorie au même lieu, deux fois au moins en douze mois) : catégorie
 *   choisie et lieu proposé, à confirmer d'un clic comme tout lieu proposé (DV-201).
 * Rien ne part : la personne relit, complète et envoie. Le bloc n'apparaît pas sans raccourci. Boutons qui passent à la
 * ligne à 320 px.
 */
import { useEffect, useState } from 'react';
import { Button, Card, Space, Typography } from 'antd';
import { HistoryOutlined, ThunderboltOutlined } from '@ant-design/icons';
import api from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { type Etape, cheminTexte } from '../../demandes';

export interface ModeleDemande {
  id: number; titre_fr: string; titre_nl: string; categorie_id: number; categorie_libelle_fr: string; categorie_libelle_nl: string; categorie_icone: string;
  description_fr: string | null; description_nl: string | null;
}
export interface DemandeHabituelle {
  categorie_id: number; categorie_libelle_fr: string; categorie_libelle_nl: string; categorie_icone: string; lieu_id: number; lieu_chemin: Etape[]; nombre: number;
}
interface Raccourcis { modeles: ModeleDemande[]; habituelles: DemandeHabituelle[] }

const STYLE = { whiteSpace: 'normal', height: 'auto', minHeight: 40, textAlign: 'left', maxWidth: '100%' } as const;

export default function RaccourcisDemande({ entiteId, onModele, onHabituelle }: {
  entiteId: number | null | undefined; onModele: (m: ModeleDemande) => void; onHabituelle: (h: DemandeHabituelle) => void;
}) {
  const { t, lang } = useI18n();
  const [r, setR] = useState<Raccourcis | null>(null);
  useEffect(() => {
    setR(null);
    api.get<Raccourcis>('/demandes/raccourcis').then(setR).catch(() => setR(null));
  }, [entiteId]);
  const modeles = Array.isArray(r?.modeles) ? r.modeles : [];
  const habituelles = Array.isArray(r?.habituelles) ? r.habituelles : [];
  if (!modeles.length && !habituelles.length) return null;
  const lbl = (o: { categorie_libelle_fr: string; categorie_libelle_nl: string }) => (lang === 'nl' ? o.categorie_libelle_nl : o.categorie_libelle_fr);
  return (
    <Card className="dem-raccourcis">
      <Typography.Title level={2} id="dem-raccourcis" style={{ fontSize: 17 }}>{t('raccourcis.titre')}</Typography.Title>
      <Typography.Paragraph type="secondary" style={{ fontSize: 13 }}>{t('raccourcis.aide')}</Typography.Paragraph>
      <Space wrap size={8} role="group" aria-labelledby="dem-raccourcis">
        {modeles.map((m) => (
          <Button key={`m-${m.id}`} icon={<ThunderboltOutlined aria-hidden />} style={STYLE} className="dem-raccourci-modele" onClick={() => onModele(m)}>
            {lang === 'nl' ? m.titre_nl : m.titre_fr}
          </Button>
        ))}
        {habituelles.map((h) => (
          <Button key={`h-${h.categorie_id}-${h.lieu_id}`} icon={<HistoryOutlined aria-hidden />} style={STYLE} className="dem-raccourci-habituel" onClick={() => onHabituelle(h)}>
            {`${lbl(h)} · ${cheminTexte(h.lieu_chemin.slice(-2), lang)}`}
          </Button>
        ))}
      </Space>
    </Card>
  );
}
