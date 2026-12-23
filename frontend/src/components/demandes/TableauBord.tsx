/**
 * Tableau de bord du service technique (version 0.9.0 ; cahier des charges GES-01, PRI-03 ; DV-92) : quatre compteurs
 * de l'entité active, chacun en lien vers la liste du service déjà filtrée (même total que le compteur). 0.14.0 :
 * « En attente depuis plus de N jours » (N réglé par l'entité) et « À clôturer » ; « échéances préventives » arrivera
 * avec le préventif. Le retard s'affiche en rouge et par une icône : la couleur n'est jamais seule à le dire.
 * 0.9.1 (R1, DV-94) : la page qui l'affiche peut demander un nouveau chargement par `rafraichir` (après une
 * qualification) ; les compteurs restent affichés pendant ce chargement, ils ne repassent à « … » qu'au changement
 * d'entité.
 * 0.15.0 (point 2) : « Messages à lire », demandes dont le fil a un message que la personne n'a pas lu. Point 3 (GES-08) :
 * « Vous êtes mentionné », demandes où une note interne la mentionne et qu'elle n'a pas lue (en attendant la cloche).
 * 0.36.0 (étapes 28 et 29, point 3 ; GES-01, E-35) : « Échéances préventives d'ici 30 jours », plans actifs dont l'échéance
 * tombe d'ici là, en lien vers « Préventif » filtré (même total) ; absent quand le serveur rend null (module éteint).
 */
import { useEffect, useRef, useState } from 'react';
import { Card, Typography } from 'antd';
import { CalendarOutlined, CheckCircleOutlined, ClockCircleOutlined, InboxOutlined, MessageOutlined, NotificationOutlined, PauseCircleOutlined, ThunderboltOutlined, WarningOutlined } from '@ant-design/icons';
import { Link } from 'react-router-dom';
import api from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../contexts/I18nContext';
import { COMPTEURS, type TableauBord as Bord, urlGestion } from '../../demandes';

const ICONES = { a_qualifier: InboxOutlined, en_retard: WarningOutlined, p1_p2: ThunderboltOutlined, echeance_proche: ClockCircleOutlined,
  attente_longue: PauseCircleOutlined, a_cloturer: CheckCircleOutlined, messages_a_lire: MessageOutlined, mentions: NotificationOutlined };

export default function TableauBord({ titre = true, rafraichir = 0 }: { titre?: boolean; rafraichir?: number }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const [bord, setBord] = useState<Bord | null>(null);
  const [erreur, setErreur] = useState(false);
  const entite = useRef<number | null | undefined>(undefined);

  useEffect(() => {
    let actif = true;
    if (entite.current !== user?.entite_active_id) { entite.current = user?.entite_active_id; setBord(null); }
    setErreur(false);
    api.get<Bord>('/demandes/tableau-bord')
      .then((b) => { if (actif) setBord(b && typeof b.a_qualifier === 'number' ? b : null); })
      .catch(() => { if (actif) setErreur(true); });
    return () => { actif = false; };
  }, [user?.entite_active_id, rafraichir]);

  if (erreur) return null;
  return (
    <section aria-labelledby="tableau-bord-titre">
      {titre ? (
        <Typography.Title level={2} id="tableau-bord-titre" style={{ fontSize: 16, marginBottom: 8 }}>{t('bord.titre')}</Typography.Title>
      ) : <span id="tableau-bord-titre" className="sr-only">{t('bord.titre')}</span>}
      <div className="bord-compteurs">
        {COMPTEURS.map(({ cle, filtres }) => {
          const Icone = ICONES[cle];
          const n = bord ? bord[cle] : null;
          const alerte = cle === 'en_retard' && !!n;
          return (
            <Link key={cle} to={urlGestion(filtres)} className={`bord-compteur${alerte ? ' bord-alerte' : ''}`}>
              <Card size="small" hoverable style={{ height: '100%' }}>
                <div className="bord-nombre"><Icone aria-hidden /> <span aria-busy={n === null}>{n === null ? '…' : n}</span></div>
                <div className="bord-libelle">{t(`bord.${cle}`).replace('{n}', String(bord?.jours_attente ?? 5))}</div>
              </Card>
            </Link>
          );
        })}
        {bord && typeof bord.preventif_proche === 'number' && typeof bord.preventif_jusqu_au === 'string' && (
          <Link to={`/preventif?echeance_avant=${bord.preventif_jusqu_au}&etat=actif`} className="bord-compteur">
            <Card size="small" hoverable style={{ height: '100%' }}>
              <div className="bord-nombre"><CalendarOutlined aria-hidden /> <span>{bord.preventif_proche}</span></div>
              <div className="bord-libelle">{t('bord.preventif_proche').replace('{n}', String(bord.jours_preventif ?? 30))}</div>
            </Card>
          </Link>
        )}
      </div>
    </section>
  );
}
