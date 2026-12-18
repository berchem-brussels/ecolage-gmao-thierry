/**
 * Plan de l'étage sur la fiche d'un local (cahier des charges PAT-04 ; 0.35.0, étape 27, point 5 ; DV-243).
 *   - Les plans sont les documents versionnés du niveau qui contient le local (déposés sur le niveau, composant
 *     DocumentsPatrimoine) ; le serveur rend le niveau et ses plans en ligne qui ont une version (GET /api/lieux/:id/plans-etage).
 *   - Une image (JPEG, PNG) s'affiche et s'agrandit d'un clic ; un PDF s'ouvre dans un nouvel onglet.
 *   - Local hors niveau ou niveau sans plan : une phrase le dit ; qui gère les lieux est conduit au niveau pour en ajouter.
 *   - Lecture comme les documents : service technique et ouvriers ; pour les autres, rien n'est affiché ni demandé.
 */
import { useEffect, useState } from 'react';
import { Button, Card, Image, Space, Typography } from 'antd';
import { FilePdfOutlined } from '@ant-design/icons';
import api from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';
import { type DocumentPatrimoine, fichierVersion } from './DocumentsPatrimoine';

interface Niveau { id: number; code: string; nom_fr: string; nom_nl: string; is_active: number }
interface Plans { lieu_id: number; niveau: Niveau | null; plans: DocumentPatrimoine[] }

const LECTURE = ['lieux:gerer', 'demandes:traiter', 'interventions:realiser'];
const IMAGES = ['image/jpeg', 'image/png'];

/** Réponse inattendue (serveur d'une autre version, erreur de réseau) : null, la page ne tombe pas. */
function valide(r: unknown): Plans | null {
  if (!r || typeof r !== 'object' || Array.isArray(r)) return null;
  const p = r as Plans;
  if (!Array.isArray(p.plans) || (p.niveau !== null && (typeof p.niveau !== 'object' || typeof p.niveau?.code !== 'string'))) return null;
  return { ...p, plans: p.plans.filter((d) => !!d && typeof d.titre === 'string' && !!d.version && typeof d.version.id === 'number') };
}

export default function PlanEtage({ lieuId, onVoirNiveau }: { lieuId: number; onVoirNiveau?: (id: number) => void }) {
  const { t, lang } = useI18n();
  const { roles, entite } = useAuth();
  const catalogue = useRoles();
  const lit = !!entite && LECTURE.some((p) => hasPermission(catalogue, roles, p));
  const gere = !!entite && hasPermission(catalogue, roles, 'lieux:gerer');
  const [plans, setPlans] = useState<Plans | null>(null);

  useEffect(() => {
    setPlans(null);
    if (!lit) return undefined;
    let vivant = true;
    api.get<unknown>(`/lieux/${lieuId}/plans-etage`).then((r) => { if (vivant) setPlans(valide(r)); }).catch(() => { if (vivant) setPlans(null); });
    return () => { vivant = false; };
  }, [lit, lieuId]);

  if (!lit || !plans) return null;
  const niveau = plans.niveau;
  const nom = (n: Niveau) => `${n.code} ${lang === 'nl' ? n.nom_nl : n.nom_fr}`;
  const titre = niveau ? `${t('plan_etage.titre')} · ${nom(niveau)}` : t('plan_etage.titre');

  return (
    <Card size="small" style={{ marginBottom: 16 }} title={titre}>
      {!niveau && <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>{t('plan_etage.sans_niveau')}</Typography.Paragraph>}
      {niveau && !plans.plans.length && (
        <Space direction="vertical" size={4}>
          <Typography.Text type="secondary">{t('plan_etage.aucun')}</Typography.Text>
          {gere && onVoirNiveau && niveau.is_active === 1 && (
            <Button size="small" onClick={() => onVoirNiveau(niveau.id)}>{t('plan_etage.ajouter').replace('{code}', niveau.code)}</Button>
          )}
        </Space>
      )}
      {niveau && plans.plans.length > 0 && (
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          {plans.plans.map((p) => {
            const v = p.version!;
            return (
              <div key={p.id} style={{ minWidth: 0 }}>
                <Typography.Text strong style={{ display: 'block', marginBottom: 4 }}>{p.titre}</Typography.Text>
                {IMAGES.includes(v.type) ? (
                  <Image src={fichierVersion(v.id)} alt={p.titre} style={{ maxWidth: '100%', maxHeight: 420, objectFit: 'contain', border: '1px solid #d9d9d9', borderRadius: 6 }} />
                ) : (
                  <a href={fichierVersion(v.id)} target="_blank" rel="noopener noreferrer" aria-label={`${t('plan_etage.ouvrir_pdf')} · ${p.titre}`}>
                    <FilePdfOutlined aria-hidden /> {t('plan_etage.ouvrir_pdf')}
                  </a>
                )}
              </div>
            );
          })}
          <Typography.Text type="secondary" style={{ fontSize: 13 }}>{t('plan_etage.aide')}</Typography.Text>
        </Space>
      )}
    </Card>
  );
}
