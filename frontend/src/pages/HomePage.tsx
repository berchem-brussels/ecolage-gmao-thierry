/**
 * Accueil adapté au rôle (version 0.5.0 ; cahier des charges ERG-03, DEM-01, SUI-01) : pour tout agent, « Nouvelle
 * demande » et « Mes demandes » en gros boutons, puis ses demandes en cours ; pour le gestionnaire et le responsable,
 * en plus, le nombre de demandes à qualifier et le lien vers les demandes de l'entité (le tableau de bord arrive à
 * l'étape 8). Ensuite, comme depuis la 0.1.0 : entité active, rôles, personnes de l'entité pour les rôles habilités.
 * « Réserver » viendra avec le module des salles (étape 22).
 * 0.9.0 (GES-01) : pour le service technique, le tableau de bord sous les gros boutons ; chaque compteur ouvre la
 * liste du service filtrée.
 * 0.22.0 (étape 18, point 6 ; OUV-01, ERG-03) : pour l'ouvrier et le chef d'équipe, « Ma journée » en tête des gros
 * boutons avec le nombre de tâches du jour, les trois prochaines tâches du jour et un avertissement des tâches en retard.
 */
import { useEffect, useState } from 'react';
import { Alert, Card, List, Space, Table, Tag, Typography } from 'antd';
import { PlusOutlined, ProfileOutlined, InboxOutlined, MessageOutlined, CheckSquareOutlined, CarryOutOutlined, WarningOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import api, { qs } from '../api';
import { type Demande, type TacheJournee, COMPTEURS, cheminTexte, dateDepot } from '../demandes';
import { EtatTag, NonLusTag } from './DemandesPage';
import TableauBord from '../components/demandes/TableauBord';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { hasPermission, useRoles } from '../useRoles';

interface Membre { id: number; first_name: string; last_name: string; email: string; roles: string[] }

export default function HomePage() {
  const { user, entite, roles } = useAuth();
  const { t, tField, lang } = useI18n();
  const catalogue = useRoles();
  const [membres, setMembres] = useState<Membre[] | null>(null);
  const [enCours, setEnCours] = useState<Demande[] | null>(null);
  const [aQualifier, setAQualifier] = useState<number | null>(null);
  const voitEntite = hasPermission(catalogue, roles, 'demandes:entite');
  // 0.16.0 (étape 11) : chef de service, demandes qui attendent son accord.
  const valide = hasPermission(catalogue, roles, 'demandes:valider');
  const [aValider, setAValider] = useState<number | null>(null);
  // 0.22.0 (point 6) : ouvrier et chef d'équipe, tâches du jour et en retard (le serveur dit lesquelles, règle 15).
  const realise = hasPermission(catalogue, roles, 'interventions:realiser');
  const [jour, setJour] = useState<{ taches: TacheJournee[]; total: number } | null>(null);
  const [retard, setRetard] = useState(0);
  useEffect(() => {
    setJour(null);
    setRetard(0);
    if (!entite || !realise) return;
    api.page<TacheJournee>(`/taches${qs({ vue: 'jour', limit: 3 })}`).then((r) => setJour({ taches: r.data, total: r.pagination.total })).catch(() => setJour(null));
    api.page<TacheJournee>(`/taches${qs({ vue: 'en_retard', limit: 1 })}`).then((r) => setRetard(r.pagination.total)).catch(() => setRetard(0));
  }, [entite?.id, realise]);
  useEffect(() => {
    setAValider(null);
    if (!entite || !valide) return;
    api.page<Demande>(`/demandes/a-valider${qs({ limit: 1 })}`).then((r) => setAValider(r.pagination.total)).catch(() => setAValider(null));
  }, [entite?.id, valide]);
  const label = (code: string) => {
    const r = catalogue.find((x) => x.code === code);
    return r ? tField(r as unknown as Record<string, unknown>, 'label') : code;
  };
  // Permission lue dans le catalogue des rôles ; le serveur fait foi (403 sinon).
  const canSeeMembres = !!entite && roles.some((r) => catalogue.find((x) => x.code === r)?.permissions.includes('entites:membres'));

  useEffect(() => {
    setMembres(null);
    if (!canSeeMembres || !entite) return;
    api.get<Membre[]>(`/entites/${entite.id}/membres`).then(setMembres).catch(() => setMembres([]));
  }, [canSeeMembres, entite?.id]);

  useEffect(() => {
    setEnCours(null);
    if (!entite) return;
    api.page<Demande>(`/demandes${qs({ ouvertes: 1, limit: 3 })}`).then((r) => setEnCours(r.data)).catch(() => setEnCours([]));
  }, [entite?.id]);

  // 0.15.0 (point 2) : demandes de la personne dont le fil a un message qu'elle n'a pas lu.
  const [nouveaux, setNouveaux] = useState<number | null>(null);
  useEffect(() => {
    setNouveaux(null);
    if (!entite) return;
    api.page<Demande>(`/demandes${qs({ messages: 'non_lus', limit: 1 })}`).then((r) => setNouveaux(r.pagination.total)).catch(() => setNouveaux(null));
  }, [entite?.id]);

  useEffect(() => {
    setAQualifier(null);
    if (!entite || !voitEntite) return;
    // 0.20.0 (point 0, remarque 3 de la recette de la 0.19.0, DV-159) : même règle que le compteur « À qualifier » du tableau
    // de bord (rouvertes comprises) ; le filtre vient de COMPTEURS, partagé avec le tableau de bord.
    const etats = COMPTEURS.find((c) => c.cle === 'a_qualifier')!.filtres.etats;
    api.page<Demande>(`/demandes${qs({ perimetre: 'entite', etats, limit: 1 })}`).then((r) => setAQualifier(r.pagination.total)).catch(() => setAQualifier(null));
  }, [entite?.id, voitEntite]);

  return (
    <div>
      <Typography.Title level={1} style={{ fontSize: 22, marginBottom: 16 }}>{t('home.title')}</Typography.Title>
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        {entite && (
          <Card>
            <Typography.Paragraph style={{ fontSize: 16, marginBottom: 12 }}>{t('home.welcome')} {user?.first_name}</Typography.Paragraph>
            <div className="home-actions">
              {realise && (
                <Link to="/ma-journee" className="home-action home-action-primaire">
                  <CarryOutOutlined aria-hidden /> <span>{t('nav.journee')}{jour ? ` (${jour.total})` : ''}</span>
                </Link>
              )}
              <Link to="/demandes/nouvelle" className={realise ? 'home-action' : 'home-action home-action-primaire'}><PlusOutlined aria-hidden /> <span>{t('nav.demande.nouvelle')}</span></Link>
              <Link to="/demandes" className="home-action"><ProfileOutlined aria-hidden /> <span>{t('nav.demandes')}</span></Link>
              {valide && (
                <Link to="/a-valider" className="home-action">
                  <CheckSquareOutlined aria-hidden /> <span>{t('nav.avalider')}{aValider !== null ? ` (${aValider})` : ''}</span>
                </Link>
              )}
              {voitEntite && (
                <Link to="/demandes-entite" className="home-action">
                  <InboxOutlined aria-hidden /> <span>{t('nav.demandes.entite')}{aQualifier !== null ? ` (${aQualifier} ${t('home.aqualifier')})` : ''}</span>
                </Link>
              )}
            </div>
          </Card>
        )}
        {entite && realise && retard > 0 && (
          <Alert type="error" showIcon icon={<WarningOutlined aria-hidden />}
            message={<Link to="/ma-journee?vue=en_retard">{retard === 1 ? t('home.retard.un') : t('home.retard').replace('{n}', String(retard))}</Link>} />
        )}
        {entite && realise && jour && jour.taches.length > 0 && (
          <Card className="home-journee" title={<Typography.Title level={2} style={{ fontSize: 16, margin: 0, whiteSpace: 'normal' }}>{t('home.journee')}</Typography.Title>}
            extra={<Link to="/ma-journee">{t('home.journee.tout')}</Link>}>
            <List<TacheJournee> dataSource={jour.taches} renderItem={(x) => (
              <List.Item style={{ paddingInline: 0 }}>
                <Link to={`/ma-journee?tache=${x.id}`} className="home-tache">
                  <strong>{x.heure_debut ? x.heure_debut.slice(0, 5) : t('journee.sans_heure')}</strong>
                  <span>{cheminTexte(x.lieu_chemin, lang) || t('journee.sans_lieu')}</span>
                  <span className="home-tache-titre">{x.titre}</span>
                </Link>
              </List.Item>
            )} />
          </Card>
        )}
        {entite && !!aValider && (
          <Alert type="warning" showIcon icon={<CheckSquareOutlined aria-hidden />}
            message={<Link to="/a-valider">{aValider === 1 ? t('home.avalider.un') : t('home.avalider').replace('{n}', String(aValider))}</Link>} />
        )}
        {entite && !!nouveaux && (
          <Alert type="info" showIcon icon={<MessageOutlined aria-hidden />}
            message={<Link to="/demandes?messages=non_lus">{nouveaux === 1 ? t('home.messages.un') : t('home.messages').replace('{n}', String(nouveaux))}</Link>} />
        )}
        {entite && voitEntite && <Card><TableauBord /></Card>}
        {entite && (
          <Card title={<Typography.Title level={2} style={{ fontSize: 16, margin: 0, marginInlineEnd: 12, whiteSpace: 'normal' }}>{t('home.encours')}</Typography.Title>}
            extra={<Link to="/demandes">{t('home.encours.tout')}</Link>}>
            <List<Demande> loading={enCours === null} dataSource={enCours || []} locale={{ emptyText: t('home.encours.vide') }}
              renderItem={(d) => (
                <List.Item>
                  <Space direction="vertical" size={2} style={{ width: '100%' }}>
                    <Space wrap style={{ justifyContent: 'space-between', width: '100%' }}>
                      <Link to={`/demandes?demande=${d.id}`}><Typography.Text strong>{d.numero}</Typography.Text></Link>
                      <Space size={4} wrap><EtatTag etat={d.etat} /><NonLusTag n={d.messages_non_lus} /></Space>
                    </Space>
                    <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                      {tField(d as unknown as Record<string, unknown>, 'categorie_libelle')} · {tField(d as unknown as Record<string, unknown>, 'lieu_nom')} · {dateDepot(d.created_at)}
                    </Typography.Text>
                  </Space>
                </List.Item>
              )} />
          </Card>
        )}
        <Card className="home-entite">
          {!entite && <Typography.Paragraph style={{ fontSize: 16, marginBottom: 8 }}>{t('home.welcome')} {user?.first_name}</Typography.Paragraph>}
          {entite ? (
            <>
              <Typography.Paragraph style={{ marginBottom: 8 }}>
                {t('home.entite')} <Typography.Text strong>{tField(entite as unknown as Record<string, unknown>, 'nom')}</Typography.Text> ({entite.code})
              </Typography.Paragraph>
              <Typography.Text type="secondary">{t('home.roles')}</Typography.Text>
              <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {roles.map((r) => <Tag key={r} color="blue">{label(r)}</Tag>)}
              </div>
            </>
          ) : (
            <Alert type="warning" showIcon message={t('home.none')} />
          )}
        </Card>
        {(user?.entites?.length || 0) > 1 && <Alert type="info" showIcon message={t('home.switch')} />}
        <Alert type="info" message={<Link to="/help?onglet=nouveautes">{t('home.nouveautes')}</Link>} />
        {canSeeMembres && (
          <Card title={t('home.membres')}>
            <Table<Membre> rowKey="id" size="small" loading={membres === null} dataSource={membres || []} pagination={false}
              scroll={{ x: 'max-content' }} locale={{ emptyText: t('common.nodata') }}
              columns={[
                { title: t('home.membres.name'), key: 'name', render: (_, m) => `${m.last_name} ${m.first_name}` },
                { title: t('users.field.email'), dataIndex: 'email', key: 'email' },
                { title: t('users.field.role'), key: 'roles', render: (_, m) => m.roles.map((r) => <Tag key={r}>{label(r)}</Tag>) },
              ]} />
          </Card>
        )}
      </Space>
    </div>
  );
}
