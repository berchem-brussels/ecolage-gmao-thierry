/**
 * Grille de disponibilité d'une salle pour une semaine (0.27.0, étape 22, point 1 ; SAL-02). Du lundi au dimanche :
 * heures d'ouverture de chaque jour (bande colorée, --app-selection, lisible en thème clair et sombre), jours fermés
 * hachurés, créneau cherché en cadre pointillé, occupations posées par-dessus (réservations, point 2). Semaine précédente, suivante, « Cette semaine ». Sur téléphone, une ligne par jour au lieu des colonnes.
 * Chaque jour dit en texte ce que montre la bande (lecteur d'écran, impression).
 */
import { useEffect, useState } from 'react';
import { Alert, Button, Grid, Space, Spin, Typography } from 'antd';
import { LeftOutlined, RightOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import 'dayjs/locale/fr';
import 'dayjs/locale/nl';
import api, { ApiError, qs } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { bande, plageSemaine, plusJours, type FermetureJour, type JourSemaine, type Occupation, type SemaineSalle as Semaine } from '../../salles';

const HACHURES = 'repeating-linear-gradient(45deg, var(--app-bg-muted), var(--app-bg-muted) 6px, var(--app-bg-subtle) 6px, var(--app-bg-subtle) 12px)';

export default function SemaineSalle({ salleId, depart, creneau }: { salleId: number; depart?: string; creneau?: { date: string; debut: string; fin: string } | null }) {
  const { t, lang } = useI18n();
  const mobile = Grid.useBreakpoint().md === false;
  const [du, setDu] = useState<string | undefined>(depart);
  const [semaine, setSemaine] = useState<Semaine | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => { setDu(depart); }, [salleId, depart]);
  useEffect(() => {
    let vivant = true;
    setErreur(null);
    api.get<Semaine>(`/salles/${salleId}/semaine${qs({ du })}`)
      .then((s) => { if (vivant) setSemaine(s); })
      .catch((e) => { if (vivant) setErreur(e instanceof ApiError ? e.message : t('common.error')); });
    return () => { vivant = false; };
  }, [salleId, du, t]);

  if (erreur) return <Alert type="error" showIcon message={erreur} />;
  if (!semaine) return <div style={{ textAlign: 'center', padding: 16 }}><Spin aria-label={t('salles.semaine.chargement')} /></div>;

  const fmt = (d: string, f: string) => dayjs(d).locale(lang === 'nl' ? 'nl' : 'fr').format(f);
  const titreJour = (j: JourSemaine) => fmt(j.date, 'ddd D/MM');
  // 0.29.0 (SAL-11) : fermetures du jour et jour non ouvré de l'administration, écrits aussi en texte.
  const libelle = (x: { libelle_fr?: string; libelle_nl?: string; motif_libelle_fr?: string; motif_libelle_nl?: string }) =>
    (lang === 'nl' ? x.motif_libelle_nl ?? x.libelle_nl : x.motif_libelle_fr ?? x.libelle_fr) || '';
  const texteFermeture = (f: FermetureJour) => `${t('salles.semaine.fermeture')} ${f.debut ? `${f.debut}–${f.fin} ` : `${t('salles.semaine.journee')} `}(${libelle(f)})`;
  const toutFerme = (j: JourSemaine) => (j.fermetures || []).some((f) => !f.debut);
  const texteJour = (j: JourSemaine) => (j.ouverture
    ? `${t('salles.semaine.ouverte')} ${j.ouverture.debut}–${j.ouverture.fin}${j.occupations.length ? ` · ${t('salles.semaine.reservee')} ${j.occupations.map((o) => `${o.debut}–${o.fin}`).join(', ')}` : ''}`
    : t('salles.semaine.fermee')) + (j.fermetures || []).map((f) => ` · ${texteFermeture(f)}`).join('')
    + (j.non_ouvre ? ` · ${t(`salles.semaine.non_ouvre.${j.non_ouvre.nature}`)} : ${libelle(j.non_ouvre)}` : '')
    + (creneau && creneau.date === j.date ? ` · ${t('salles.semaine.creneau')} ${creneau.debut}–${creneau.fin}` : '');
  // Réservation d'autrui : heures seulement (le serveur ne donne rien d'autre) ; la sienne ou, pour qui gère, numéro et état.
  const texteOccupation = (o: Occupation) => [`${o.debut}–${o.fin}`, o.numero, o.etat ? t(`resa.etat.${o.etat}`) : t('salles.semaine.reservee'), o.objet].filter(Boolean).join(' · ');
  const plage = plageSemaine(semaine.jours);
  const heures = Array.from({ length: (plage.fin - plage.debut) / 60 + 1 }, (_, i) => plage.debut / 60 + i);
  const HAUTEUR = Math.max(240, (plage.fin - plage.debut) / 60 * 28);

  return (
    <section className="salle-semaine" aria-label={t('salles.semaine.titre')}>
      <Space wrap style={{ justifyContent: 'space-between', width: '100%', marginBottom: 8 }}>
        <Typography.Text strong aria-live="polite">{t('salles.semaine.du_au').replace('{du}', fmt(semaine.du, 'D MMMM')).replace('{au}', fmt(semaine.au, 'D MMMM YYYY'))}</Typography.Text>
        <Space size={4} className="no-print">
          <Button size="small" icon={<LeftOutlined aria-hidden />} aria-label={t('salles.semaine.precedente')} onClick={() => setDu(plusJours(semaine.du, -7))} />
          <Button size="small" onClick={() => setDu(semaine.aujourd_hui)} disabled={semaine.aujourd_hui >= semaine.du && semaine.aujourd_hui <= semaine.au}>{t('salles.semaine.cette')}</Button>
          <Button size="small" icon={<RightOutlined aria-hidden />} aria-label={t('salles.semaine.suivante')} onClick={() => setDu(plusJours(semaine.du, 7))} />
        </Space>
      </Space>
      {mobile ? (
        <ul className="salle-semaine-liste" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {semaine.jours.map((j) => (
            <li key={j.date} className={j.ouverture && !toutFerme(j) ? 'jour-ouvert' : 'jour-ferme'}
              style={{ display: 'flex', justifyContent: 'space-between', gap: 8, padding: '6px 8px', borderBottom: '1px solid var(--app-border)',
                background: j.ouverture && !toutFerme(j) ? undefined : HACHURES, outline: creneau && creneau.date === j.date ? '2px dashed var(--app-primary)' : undefined, fontWeight: j.date === semaine.aujourd_hui ? 600 : undefined }}>
              <span>{titreJour(j)}</span>
              <span>{texteJour(j)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="salle-semaine-grille" style={{ display: 'grid', gridTemplateColumns: '44px repeat(7, 1fr)', gap: 4 }}>
          <div />
          {semaine.jours.map((j) => (
            <div key={`t${j.date}`} style={{ textAlign: 'center', fontSize: 13, fontWeight: j.date === semaine.aujourd_hui ? 700 : 500 }}>
              {titreJour(j)}
              {j.non_ouvre && <div className="salle-non-ouvre" style={{ fontSize: 11, fontWeight: 400, color: 'var(--app-text-secondary)', overflowWrap: 'anywhere' }}>{libelle(j.non_ouvre)}</div>}
            </div>
          ))}
          <div style={{ position: 'relative', height: HAUTEUR }} aria-hidden>
            {heures.map((h) => (
              <span key={h} style={{ position: 'absolute', top: `${((h * 60 - plage.debut) / (plage.fin - plage.debut)) * 100}%`, right: 4, transform: 'translateY(-50%)', fontSize: 11,
                color: 'var(--app-text-secondary)' }}>{`${String(h).padStart(2, '0')}:00`}</span>
            ))}
          </div>
          {semaine.jours.map((j) => (
            <div key={j.date} className={`salle-jour ${j.ouverture ? 'jour-ouvert' : 'jour-ferme'}`} role="group" aria-label={`${titreJour(j)} : ${texteJour(j)}`}
              style={{ position: 'relative', height: HAUTEUR, border: '1px solid var(--app-border-strong)', borderRadius: 6, background: j.ouverture ? 'var(--app-bg-muted)' : HACHURES, overflow: 'hidden' }}>
              {j.ouverture && (
                <div className="salle-ouverture" style={{ position: 'absolute', left: 0, right: 0, ...bande(j.ouverture.debut, j.ouverture.fin, plage),
                  background: 'var(--app-selection)', borderTop: '2px solid var(--app-primary)', borderBottom: '2px solid var(--app-primary)' }}>
                  <span style={{ position: 'absolute', top: 2, left: 4, fontSize: 11, color: 'var(--app-text)' }}>{`${j.ouverture.debut}–${j.ouverture.fin}`}</span>
                </div>
              )}
              {!j.ouverture && <span style={{ position: 'absolute', top: 8, width: '100%', textAlign: 'center', fontSize: 12, color: 'var(--app-text-secondary)' }}>{t('salles.semaine.fermee')}</span>}
              {creneau && creneau.date === j.date && (
                <div className="salle-creneau" style={{ position: 'absolute', left: 2, right: 2, ...bande(creneau.debut, creneau.fin, plage), border: '2px dashed var(--app-primary)',
                  borderRadius: 4, fontSize: 11, padding: '0 3px', color: 'var(--app-text)', fontWeight: 600 }}>{t('salles.semaine.creneau')}</div>
              )}
              {(j.fermetures || []).map((f) => {
                const pos = f.debut ? bande(f.debut, f.fin!, plage) : { top: '0%', height: '100%' };
                return (
                  <div key={`f${f.id}`} className="salle-fermeture" title={texteFermeture(f)}
                    style={{ position: 'absolute', left: 0, right: 0, ...pos, background: HACHURES, borderTop: '2px solid var(--app-text-secondary)', borderBottom: '2px solid var(--app-text-secondary)',
                      fontSize: 11, padding: '0 4px', color: 'var(--app-text)', overflow: 'hidden', zIndex: 1 }}>
                    {`${t('salles.semaine.fermeture')} · ${libelle(f)}`}
                  </div>
                );
              })}
              {j.occupations.map((o) => (
                <div key={`${o.debut}${o.fin}`} className={`salle-occupation${o.etat === 'en_attente' ? ' occupation-attente' : ''}`} title={texteOccupation(o)}
                  style={{ position: 'absolute', left: 3, right: 3, ...bande(o.debut, o.fin, plage), borderRadius: 4, fontSize: 11, padding: '0 4px', overflow: 'hidden',
                    background: o.etat === 'en_attente' ? 'var(--app-bg-container)' : 'var(--app-primary)', color: o.etat === 'en_attente' ? 'var(--app-text)' : '#fff',
                    border: o.etat === 'en_attente' ? '2px dashed var(--app-primary)' : 'none' }}>
                  {`${o.debut}–${o.fin}`}{o.mienne ? ` · ${t('salles.semaine.mienne')}` : ''}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      <Typography.Paragraph type="secondary" style={{ marginTop: 8, marginBottom: 0, fontSize: 13 }}>{t(mobile ? 'salles.semaine.legende.liste' : creneau ? 'salles.semaine.legende.creneau' : 'salles.semaine.legende')}</Typography.Paragraph>
    </section>
  );
}
