/**
 * Liste de contrôle d'une tâche préventive (0.36.0, étapes 28 et 29, point 5 ; PRE-04).
 *   - Un point par cadre (groupe nommé « n. libellé ») : « Fait » / « Pas fait » pour une case, la mesure et son unité (bornes
 *     rappelées) pour une mesure, « Conforme » / « Non conforme » pour une conformité ; grands boutons pour le doigt.
 *   - Chaque réponse part tout de suite, point par point (envoyer : la file d'envoi de « Ma journée », qui garde l'action
 *     sans réseau ; chez le service, l'API) ; une mesure part à la sortie du champ quand elle a changé.
 *   - Non conforme (« Pas fait », « Non conforme », mesure hors des bornes) : dit en mots et par une icône, jamais par la
 *     couleur seule ; commentaire facultatif (ZoneTexte, dictée possible, DV-219 ; part à la sortie du champ) ; « Créer une fiche corrective », remplacé par le
 *     numéro de la fiche une fois créée.
 *   - 0.37.0 (D1 de la recette de la 0.36.0) : la sortie d'un champ ne grise plus ce bouton (le premier clic se perdait) ;
 *     la fiche attend la mesure ou le commentaire en cours d'envoi, repris dans sa description. Commentaire ou mesure
 *     refusés, ou mesure revenue dans les bornes : pas de fiche.
 *   - Progression « n sur m points » et le nombre de non-conformités ; la tâche ne se termine qu'une fois tout répondu
 *     (le serveur le refuse sinon : CONTROLES_INCOMPLETS).
 *   - Lecture seule (tâche terminée ou annulée, personne sans droit) : réponses lues, aucun champ.
 * ControlesService : la même liste dans les tâches d'une fiche, chez le service (lue et envoyée par l'API) ; rien quand la
 * tâche n'a pas de liste.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, InputNumber, Radio, Space, Typography, message } from 'antd';
import ZoneTexte from '../ZoneTexte';
import { CheckCircleOutlined, ExclamationCircleOutlined, FileAddOutlined } from '@ant-design/icons';
import api, { ApiError } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import type { BilanControles, ControleTache, ReponseControle } from '../../preventif';

type Envoi = (ordre: number, reponse: Omit<ReponseControle, 'ordre'>) => Promise<boolean>;

const nombre = (v: number | null) => (v === null || v === undefined ? '' : String(v).replace('.', ','));

export default function ListeControle({ bilan, modifiable, envoyer, creerCorrective }: {
  bilan: BilanControles; modifiable: boolean; envoyer: Envoi; creerCorrective: (ordre: number) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const points = Array.isArray(bilan?.points) ? bilan.points : [];
  if (!points.length) return null;
  const progression = [t('ctl.progression').replace('{n}', String(bilan.repondus)).replace('{m}', String(bilan.total)),
    bilan.non_conformes ? t(bilan.non_conformes === 1 ? 'ctl.non_conformes.un' : 'ctl.non_conformes.n').replace('{n}', String(bilan.non_conformes)) : ''].filter(Boolean).join(' · ');
  return (
    <section className="liste-controle" aria-labelledby="liste-controle-titre">
      <Typography.Title level={3} id="liste-controle-titre" style={{ fontSize: 18, margin: '0 0 4px' }}>{t('ctl.titre')}</Typography.Title>
      <Typography.Paragraph type="secondary" style={{ marginBottom: 8 }}>{progression}</Typography.Paragraph>
      <Space direction="vertical" size={8} style={{ width: '100%' }}>
        {points.map((p) => <Point key={p.ordre} p={p} modifiable={modifiable} envoyer={envoyer} creerCorrective={creerCorrective} />)}
      </Space>
    </section>
  );
}

function Point({ p, modifiable, envoyer, creerCorrective }: { p: ControleTache; modifiable: boolean; envoyer: Envoi; creerCorrective: (ordre: number) => Promise<boolean> }) {
  const { t } = useI18n();
  const [mesure, setMesure] = useState<number | null>(p.valeur);
  const [commentaire, setCommentaire] = useState(p.commentaire || '');
  const [envoi, setEnvoi] = useState(false);
  const [creation, setCreation] = useState(false);
  // Dernière mesure et dernier commentaire partis, avec leur envoi : jamais envoyés deux fois, attendus par la fiche corrective.
  const mesureEnvoyee = useRef<{ valeur: number; suite: Promise<boolean> } | null>(null);
  const commentaireEnvoye = useRef<{ texte: string; suite: Promise<boolean> } | null>(null);
  const creationEnCours = useRef(false);
  useEffect(() => { setMesure(p.valeur); mesureEnvoyee.current = null; }, [p.valeur]);
  useEffect(() => { setCommentaire(p.commentaire || ''); commentaireEnvoye.current = null; }, [p.commentaire]);
  const id = `ctl-${p.ordre}`;
  const envoyerPoint = async (r: Omit<ReponseControle, 'ordre'>) => { setEnvoi(true); try { return await envoyer(p.ordre, r); } finally { setEnvoi(false); } };
  const garderMesure = (): Promise<boolean> => {
    if (mesureEnvoyee.current && mesureEnvoyee.current.valeur === mesure) return mesureEnvoyee.current.suite;
    if (mesure === null || mesure === p.valeur) return Promise.resolve(true);
    const suite = envoyerPoint({ valeur: mesure }).then((ok) => { if (!ok) mesureEnvoyee.current = null; return ok; });
    mesureEnvoyee.current = { valeur: mesure, suite };
    return suite;
  };
  const garderCommentaire = (): Promise<boolean> => {
    const texte = commentaire.trim();
    if (commentaireEnvoye.current && commentaireEnvoye.current.texte === texte) return commentaireEnvoye.current.suite;
    if (texte === (p.commentaire || '')) return Promise.resolve(true);
    const suite = envoyer(p.ordre, { commentaire: texte || null }).then((ok) => { if (!ok) commentaireEnvoye.current = null; return ok; });
    commentaireEnvoye.current = { texte, suite };
    return suite;
  };
  const dansBornes = p.type === 'mesure' && mesure !== null && (p.valeur_min === null || mesure >= p.valeur_min) && (p.valeur_max === null || mesure <= p.valeur_max);
  const corrective = async () => {
    if (creationEnCours.current) return;
    creationEnCours.current = true;
    setCreation(true);
    try {
      const mesureGardee = p.type !== 'mesure' || await garderMesure();
      const commentaireGarde = await garderCommentaire();
      if (mesureGardee && commentaireGarde && !dansBornes) await creerCorrective(p.ordre);
    } finally { creationEnCours.current = false; setCreation(false); }
  };
  const bornes = p.type === 'mesure' && (p.valeur_min !== null || p.valeur_max !== null)
    ? (p.valeur_min !== null && p.valeur_max !== null ? t('ctl.bornes.entre').replace('{min}', nombre(p.valeur_min)).replace('{max}', nombre(p.valeur_max))
      : p.valeur_min !== null ? t('ctl.bornes.min').replace('{min}', nombre(p.valeur_min)) : t('ctl.bornes.max').replace('{max}', nombre(p.valeur_max))) + (p.unite ? ` ${p.unite}` : '')
    : null;
  const lu = () => {
    if (!p.repondu) return <Typography.Text type="secondary">{t('ctl.sans_reponse')}</Typography.Text>;
    if (p.type === 'case') return <Typography.Text>{t(p.coche === 1 ? 'ctl.fait' : 'ctl.pas_fait')}</Typography.Text>;
    if (p.type === 'conformite') return <Typography.Text>{t(p.conforme === 1 ? 'ctl.conforme' : 'ctl.non_conforme')}</Typography.Text>;
    return <Typography.Text>{`${nombre(p.valeur)}${p.unite ? ` ${p.unite}` : ''}`}</Typography.Text>;
  };
  return (
    <div role="group" aria-labelledby={`${id}-libelle`} className="liste-controle-point"
      style={{ border: '1px solid var(--ant-color-border-secondary, #f0f0f0)', borderRadius: 8, padding: 10 }}>
      <Typography.Text strong id={`${id}-libelle`} style={{ display: 'block', fontSize: 16, marginBottom: 6 }}>{`${p.ordre}. ${p.libelle}`}</Typography.Text>
      {bornes && <Typography.Text type="secondary" style={{ display: 'block', marginBottom: 6 }}>{bornes}</Typography.Text>}
      {!modifiable ? lu() : p.type === 'mesure' ? (
        <Space wrap>
          <label htmlFor={`${id}-mesure`}>{p.unite ? t('ctl.mesure.unite').replace('{unite}', p.unite) : t('ctl.mesure')}</label>
          <InputNumber id={`${id}-mesure`} size="large" value={mesure} onChange={(v) => setMesure(typeof v === 'number' ? v : null)} disabled={envoi} style={{ width: 160 }}
            onBlur={() => { void garderMesure(); }} onPressEnter={() => { void garderMesure(); }} />
        </Space>
      ) : (
        <Radio.Group size="large" optionType="button" buttonStyle="solid" disabled={envoi} aria-labelledby={`${id}-libelle`}
          value={p.type === 'case' ? p.coche : p.conforme}
          onChange={(e) => envoyerPoint(p.type === 'case' ? { coche: e.target.value } : { conforme: e.target.value })}
          options={p.type === 'case'
            ? [{ value: 1, label: t('ctl.fait') }, { value: 0, label: t('ctl.pas_fait') }]
            : [{ value: 1, label: t('ctl.conforme') }, { value: 0, label: t('ctl.non_conforme') }]} />
      )}
      {p.repondu && !p.non_conforme && p.type === 'mesure' && (
        <Typography.Text type="success" style={{ display: 'block', marginTop: 6 }}><CheckCircleOutlined aria-hidden /> {t('ctl.dans_bornes')}</Typography.Text>
      )}
      {p.non_conforme && (
        <div style={{ marginTop: 8 }}>
          <Typography.Text type="danger" style={{ display: 'block' }}>
            <ExclamationCircleOutlined aria-hidden /> {t(p.hors_bornes ? 'ctl.hors_bornes' : 'ctl.point_non_conforme')}
          </Typography.Text>
          {modifiable ? (
            <div style={{ marginTop: 6 }}>
              <label htmlFor={`${id}-commentaire`} style={{ display: 'block' }}>{t('ctl.commentaire')}</label>
              <ZoneTexte id={`${id}-commentaire`} rows={2} maxLength={500} value={commentaire} onChange={(e) => setCommentaire(e.target.value)}
                onBlur={() => { void garderCommentaire(); }} />
            </div>
          ) : p.commentaire ? <Typography.Paragraph style={{ marginTop: 4, marginBottom: 0, whiteSpace: 'pre-wrap' }}>{p.commentaire}</Typography.Paragraph> : null}
          {p.demande_corrective_numero
            ? <Typography.Text style={{ display: 'block', marginTop: 6 }}>{t('ctl.corrective.creee').replace('{numero}', p.demande_corrective_numero)}</Typography.Text>
            : modifiable && (
              <Button size="large" icon={<FileAddOutlined />} style={{ marginTop: 8 }} disabled={creation}
                onClick={() => { void corrective(); }}>{t('ctl.corrective')}</Button>
            )}
        </div>
      )}
    </div>
  );
}

const valide = (b: unknown): b is BilanControles => !!b && typeof b === 'object' && Array.isArray((b as BilanControles).points);

/** Chez le service : la liste d'une tâche, lue et envoyée par l'API. */
export function ControlesService({ tacheId, etat }: { tacheId: number; etat: string }) {
  const { t } = useI18n();
  const [bilan, setBilan] = useState<BilanControles | null>(null);
  const charger = useCallback(() => {
    api.get<BilanControles>(`/taches/${tacheId}/controles`).then((b) => setBilan(valide(b) ? b : null)).catch(() => setBilan(null));
  }, [tacheId]);
  useEffect(() => { charger(); }, [charger, etat]);
  if (!bilan || !bilan.points.length) return null;
  const echec = (e: unknown) => message.error(e instanceof ApiError ? e.message : t('common.error'));
  return (
    <ListeControle bilan={bilan} modifiable={!['terminee', 'annulee'].includes(etat)}
      envoyer={async (ordre, r) => { try { const b = await api.put<BilanControles>(`/taches/${tacheId}/controles`, { reponses: [{ ordre, ...r }] }); if (valide(b)) setBilan(b); return true; } catch (e) { echec(e); return false; } }}
      creerCorrective={async (ordre) => {
        try { const r = await api.post<{ numero: string }>(`/taches/${tacheId}/controles/${ordre}/corrective`, {}); message.success(t('ctl.corrective.ok').replace('{numero}', r?.numero || '')); charger(); return true; } catch (e) { echec(e); return false; }
      }} />
  );
}
