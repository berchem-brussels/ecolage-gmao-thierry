/**
 * « Mon bâtiment » (cahier des charges SUI-10 ; 0.35.0, étape 27, point 3 ; DV-241) : pour la personne désignée
 * responsable d'un ou de plusieurs bâtiments sur leur fiche (Patrimoine), une carte par bâtiment avec les demandes
 * ouvertes du bâtiment et de tout ce qu'il contient (numéro, état, lieu, catégorie, début de la description, date
 * prévue) et les interventions prévues (date, heure, travail, lieu). Lecture seule, sans nom de demandeur ni d'ouvrier :
 * le serveur ne les rend pas. Sur téléphone, les cartes et les listes passent l'une sous l'autre.
 */
import { useCallback, useEffect, useState } from 'react';
import { Card, Col, Empty, List, Row, Space, Spin, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import api from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { COULEUR_ETAT, COULEUR_TACHE, type Etat, type EtatTache } from '../demandes';

interface DemandeBat {
  id: number; numero: string; etat: Etat; priorite: string | null; danger: number; created_at: string; lieu_id: number; lieu_code: string;
  lieu_nom_fr: string; lieu_nom_nl: string; categorie_libelle_fr: string; categorie_libelle_nl: string; extrait: string; date_prevue: string | null;
}
interface InterventionBat {
  id: number; demande_id: number; numero: string; titre: string; etat: EtatTache; date_prevue: string; heure_debut: string | null;
  lieu_id: number; lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string;
}
interface Batiment {
  id: number; code: string; nom_fr: string; nom_nl: string; adresse: string | null; code_postal: string | null; commune: string | null;
  demandes: DemandeBat[]; interventions: InterventionBat[];
}
interface Vue { batiments: Batiment[]; total_demandes: number; total_interventions: number }

const jour = (iso: string) => dayjs(iso).format('DD/MM/YYYY');

export default function MonBatimentPage() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [vue, setVue] = useState<Vue | null>(null);
  const [erreur, setErreur] = useState(false);

  const charger = useCallback(async () => {
    try { setVue(await api.get<Vue>('/lieux/mon-batiment')); setErreur(false); } catch { setVue(null); setErreur(true); }
  }, []);
  useEffect(() => { charger(); }, [charger, user?.entite_active_id]);

  const nom = (x: { nom_fr: string; nom_nl: string }) => (lang === 'nl' ? x.nom_nl : x.nom_fr);
  const lieu = (x: { lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string }) => `${x.lieu_code} · ${lang === 'nl' ? x.lieu_nom_nl : x.lieu_nom_fr}`;

  return (
    <div>
      <Typography.Title level={1} style={{ fontSize: 22, marginBottom: 8 }}>{t('nav.mon_batiment')}</Typography.Title>
      <Typography.Paragraph type="secondary">{t('monbat.intro')}</Typography.Paragraph>
      {!vue && !erreur && <Spin />}
      {erreur && <Empty description={t('common.error')} />}
      {vue && !vue.batiments.length && <Empty description={t('monbat.aucun')} />}
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        {vue?.batiments.map((b) => (
          <Card key={b.id} title={<span>{b.code} · {nom(b)}</span>}>
            {b.adresse && (
              <Typography.Paragraph type="secondary" style={{ marginTop: -8 }}>
                {[b.adresse, [b.code_postal, b.commune].filter(Boolean).join(' ')].filter(Boolean).join(', ')}
              </Typography.Paragraph>
            )}
            <Row gutter={[16, 16]}>
              <Col xs={24} lg={14}>
                <Typography.Title level={2} style={{ fontSize: 16 }}>{t('monbat.demandes').replace('{n}', String(b.demandes.length))}</Typography.Title>
                {b.demandes.length ? (
                  <List size="small" dataSource={b.demandes} renderItem={(d) => (
                    <List.Item key={d.id}>
                      <Space direction="vertical" size={2} style={{ width: '100%' }}>
                        <Space wrap size={6}>
                          <Typography.Text strong>{d.numero}</Typography.Text>
                          <Tag color={COULEUR_ETAT[d.etat]} style={{ marginInlineEnd: 0 }}>{t(`demande.etat.${d.etat}`)}</Tag>
                          {d.priorite && <Tag style={{ marginInlineEnd: 0 }}>{d.priorite}</Tag>}
                        </Space>
                        <Typography.Text>{d.extrait}</Typography.Text>
                        <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                          {[lieu(d), lang === 'nl' ? d.categorie_libelle_nl : d.categorie_libelle_fr].join(' · ')}
                        </Typography.Text>
                        {d.date_prevue && <Typography.Text style={{ fontSize: 13 }}>{t('monbat.prevue').replace('{date}', jour(d.date_prevue))}</Typography.Text>}
                      </Space>
                    </List.Item>
                  )} />
                ) : <Typography.Paragraph type="secondary">{t('monbat.demandes.aucune')}</Typography.Paragraph>}
              </Col>
              <Col xs={24} lg={10}>
                <Typography.Title level={2} style={{ fontSize: 16 }}>{t('monbat.interventions').replace('{n}', String(b.interventions.length))}</Typography.Title>
                {b.interventions.length ? (
                  <List size="small" dataSource={b.interventions} renderItem={(x) => (
                    <List.Item key={x.id}>
                      <Space direction="vertical" size={2} style={{ width: '100%' }}>
                        <Typography.Text strong>{[jour(x.date_prevue), x.heure_debut].filter(Boolean).join(' · ')}</Typography.Text>
                        <Typography.Text>{x.titre}</Typography.Text>
                        <Space wrap size={6}>
                          <Typography.Text type="secondary" style={{ fontSize: 13 }}>{x.numero}</Typography.Text>
                          <Tag color={COULEUR_TACHE[x.etat]} style={{ marginInlineEnd: 0 }}>{t(`tache.etat.${x.etat}`)}</Tag>
                        </Space>
                        <Typography.Text type="secondary" style={{ fontSize: 13 }}>{lieu(x)}</Typography.Text>
                      </Space>
                    </List.Item>
                  )} />
                ) : <Typography.Paragraph type="secondary">{t('monbat.interventions.aucune')}</Typography.Paragraph>}
              </Col>
            </Row>
          </Card>
        ))}
      </Space>
    </div>
  );
}
