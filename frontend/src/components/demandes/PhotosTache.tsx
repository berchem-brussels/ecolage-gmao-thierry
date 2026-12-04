/**
 * Photos avant et après d'une tâche (version 0.22.0, étape 18, point 5 bis ; cahier des charges OUV-04, DV-211).
 *   - PhotosTache : sur la fiche d'intervention de l'ouvrier, du chef d'équipe ou du service. Le moment se choisit
 *     (« Avant », « Après » ; proposé d'après l'état de la tâche), puis le gros bouton « Photo » ouvre l'appareil du
 *     téléphone ou le choix d'un fichier sur un ordinateur. La photo est réduite et nettoyée dans le navigateur
 *     (photo.ts : 1 600 pixels, réencodée en JPEG, sans métadonnées) ; le serveur contrôle de nouveau. « Retirer » avec
 *     confirmation quand le serveur le permet (peut_supprimer). Plafond par tâche affiché (« 2 / 5 »).
 *   - PhotosIntervention : sur la fiche d'une demande, en lecture : photos de ses tâches, avant puis après. Le serveur
 *     ne rend au demandeur que les photos « après », et seulement si la qualification les montre (photos_visibles ; SUI-08).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Image, Popconfirm, Segmented, Space, Tag, Typography, message } from 'antd';
import { CameraOutlined, DeleteOutlined } from '@ant-design/icons';
import api, { ApiError } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { reduirePhoto } from '../../photo';
import { useAuth } from '../../contexts/AuthContext';
import { EVENEMENT, type ActionAppareil, actions, executer } from '../../fileEnvoi';
import { estHorsReseau } from '../../horsLigne';

export type Moment = 'avant' | 'apres';
export interface PhotoTache {
  id: number; tache_id: number; demande_id: number; moment: Moment; type: string; octets: number;
  largeur: number | null; hauteur: number | null; created_at: string; peut_supprimer: 0 | 1;
  auteur_id?: number; auteur_prenom?: string | null; auteur_nom?: string | null;
}
interface PhotosDeTache { photos: PhotoTache[]; plafond: number; octets_max: number; peut_ajouter: 0 | 1; hors_ligne?: true }

export const fichierPhoto = (id: number) => `/api/taches/photos/${id}/fichier`;
export const MOMENTS: Moment[] = ['avant', 'apres'];

/** Vignettes d'un moment ; aperçu agrandi au toucher ; « Retirer » si permis. */
function Vignettes({ photos, moment, onRetirer }: { photos: PhotoTache[]; moment: Moment; onRetirer?: (p: PhotoTache) => void }) {
  const { t } = useI18n();
  const liste = photos.filter((p) => p.moment === moment);
  if (!liste.length) return null;
  return (
    <div className="photos-moment">
      <Typography.Text strong>{t(`photo.moment.${moment}`)}</Typography.Text>
      <ul className="dem-pieces-liste" aria-label={t(`photo.liste.${moment}`)}>
        {liste.map((p, i) => (
          <li key={p.id} className="dem-piece">
            <Image src={fichierPhoto(p.id)} width={96} height={96} alt={`${t(`photo.moment.${moment}`)} ${i + 1}`} style={{ objectFit: 'cover', borderRadius: 6 }} />
            {onRetirer && p.peut_supprimer === 1 && (
              <Popconfirm title={t('photo.retirer.confirm')} okText={t('demande.pieces.retirer')} cancelText={t('common.cancel')} onConfirm={() => onRetirer(p)}>
                <Button size="small" type="text" danger icon={<DeleteOutlined />} aria-label={`${t('demande.pieces.retirer')} ${t(`photo.moment.${moment}`)} ${i + 1}`}
                  className="photos-retirer">
                  {t('demande.pieces.retirer')}
                </Button>
              </Popconfirm>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Moment proposé : « Avant » pour une tâche à faire, « Après » pour une tâche terminée ; en cours, « Après » dès qu'une
 * photo « Avant » existe. La personne peut toujours changer.
 */
export function momentPropose(etatTache: string, photos: PhotoTache[]): Moment {
  if (etatTache === 'terminee') return 'apres';
  if (etatTache === 'en_cours' && photos.some((p) => p.moment === 'avant')) return 'apres';
  return 'avant';
}

/**
 * 0.24.0 (étape 20, point 2 ; OUV-07) : photos prises sans réseau, gardées sur l'appareil jusqu'à l'envoi, montrées avec
 * « À envoyer » (adresse locale du navigateur, jamais envoyée ailleurs).
 */
function PhotosEnAttente({ attente }: { attente: ActionAppareil[] }) {
  const { t } = useI18n();
  const urls = useMemo(() => attente.map((a) => (a.fichier ? URL.createObjectURL(a.fichier) : '')), [attente]);
  useEffect(() => () => { urls.forEach((u) => u && URL.revokeObjectURL(u)); }, [urls]);
  if (!attente.length) return null;
  return (
    <div data-testid="photos-a-envoyer">
      <Typography.Text strong>{t('envoi.photos')}</Typography.Text>
      <Space size={8} wrap style={{ display: 'flex', marginTop: 6 }}>
        {attente.map((a, i) => (
          <Space key={a.cle} direction="vertical" size={2} align="center">
            {urls[i] && <img src={urls[i]} alt={`${t(/apres/.test(a.chemin) ? 'photo.moment.apres' : 'photo.moment.avant')} ${i + 1} (${t('envoi.a_envoyer')})`} width={96} height={72} style={{ objectFit: 'cover', borderRadius: 6 }} />}
            <Tag color={a.statut === 'a_envoyer' ? 'blue' : 'red'} style={{ marginInlineEnd: 0 }}>{t(a.statut === 'a_envoyer' ? 'envoi.a_envoyer' : 'envoi.refusee')}</Tag>
          </Space>
        ))}
      </Space>
    </div>
  );
}

/** Photos d'une tâche, sur la fiche d'intervention. */
export function PhotosTache({ tacheId, etatTache, numero = '' }: { tacheId: number; etatTache: string; numero?: string }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const [attente, setAttente] = useState<ActionAppareil[]>([]);
  const lireFile = useCallback(async () => {
    if (user) setAttente((await actions(user.id)).filter((a) => a.type === 'photo' && a.tache_id === tacheId));
  }, [user, tacheId]);
  useEffect(() => {
    void lireFile();
    const h = () => { void lireFile(); };
    window.addEventListener(EVENEMENT, h);
    return () => window.removeEventListener(EVENEMENT, h);
  }, [lireFile]);
  const [etat, setEtat] = useState<PhotosDeTache | null>(null);
  const [moment, setMoment] = useState<Moment>('avant');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const entree = useRef<HTMLInputElement>(null);
  const charger = useCallback(() => {
    api.get<PhotosDeTache>(`/taches/${tacheId}/photos`).then((r) => {
      const ok = r && Array.isArray(r.photos) ? r : null;
      setEtat(ok);
      if (ok) setMoment(momentPropose(etatTache, ok.photos));
    }).catch((e) => {
      // 0.24.0 : sans réseau, la photo se prend quand même ; le serveur contrôle le plafond à l'envoi.
      if (estHorsReseau(e)) setEtat({ photos: [], plafond: 0, octets_max: 0, peut_ajouter: etatTache === 'annulee' ? 0 : 1, hors_ligne: true });
      else setEtat(null);
    });
  }, [tacheId, etatTache]);
  useEffect(() => { charger(); }, [charger]);

  const envoyer = async (f: File | undefined) => {
    if (!f) return;
    setErreur(null);
    setEnvoi(true);
    try {
      let blob: Blob;
      try { blob = await reduirePhoto(f); } catch { setErreur(t('photo.erreur.lecture')); return; }
      if (user) {
        const r = await executer(user.id, { type: 'photo', tache_id: tacheId, demande_numero: numero, methode: 'POST', chemin: `/taches/${tacheId}/photos?moment=${moment}`, fichier: blob, nom_fichier: 'photo.jpg' });
        if (r.statut === 'envoyee') {
          const d = r.reponse as PhotosDeTache;
          if (d && Array.isArray(d.photos)) setEtat(d); else charger();
          message.success(t('photo.ajoutee'));
        } else { message.info(t('envoi.garde')); void lireFile(); }
      } else {
        const r = await api.upload<PhotosDeTache>(`/taches/${tacheId}/photos?moment=${moment}`, blob, 'photo.jpg');
        if (r && Array.isArray(r.photos)) setEtat(r); else charger();
        message.success(t('photo.ajoutee'));
      }
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setEnvoi(false); }
  };
  const retirer = async (p: PhotoTache) => {
    try { await api.del(`/taches/photos/${p.id}`); message.success(t('photo.retiree')); charger(); } catch (e) {
      message.error(e instanceof ApiError ? e.message : t('common.error'));
    }
  };

  if (!etat) return null;
  const n = etat.photos.length;
  if (!n && !etat.peut_ajouter && !attente.length) return null;
  return (
    <section className="photos-tache" aria-label={t('photo.titre')}>
      <Space direction="vertical" size={8} style={{ width: '100%' }}>
        <Typography.Title level={3} style={{ fontSize: 17, margin: 0 }}>
          {t('photo.titre')} {!etat.hors_ligne && <Typography.Text type="secondary" style={{ fontSize: 14, fontWeight: 400 }}>{n} / {etat.plafond}</Typography.Text>}
        </Typography.Title>
        {etat.peut_ajouter === 1 && (
          <>
            <Segmented block size="large" className="journee-onglets" value={moment} aria-label={t('photo.moment')}
              options={MOMENTS.map((m) => ({ value: m, label: t(`photo.moment.${m}`) }))} onChange={(v) => setMoment(v as Moment)} />
            <Button size="large" block className="journee-action" icon={<CameraOutlined aria-hidden />} loading={envoi}
              onClick={() => entree.current?.click()}>
              {t(`photo.prendre.${moment}`)}
            </Button>
            <input ref={entree} type="file" accept="image/*" hidden aria-hidden="true" tabIndex={-1} style={{ display: 'none' }}
              data-testid="photo-tache-fichier" onChange={(e) => { envoyer(e.target.files?.[0]); e.target.value = ''; }} />
          </>
        )}
        {erreur && <Alert type="error" showIcon message={erreur} />}
        {MOMENTS.map((m) => <Vignettes key={m} photos={etat.photos} moment={m} onRetirer={retirer} />)}
        <PhotosEnAttente attente={attente} />
      </Space>
    </section>
  );
}

/** Photos des tâches d'une demande, en lecture (fiche de la demande). Rien quand il n'y en a pas. */
export function PhotosIntervention({ demandeId }: { demandeId: number }) {
  const { t } = useI18n();
  const [photos, setPhotos] = useState<PhotoTache[]>([]);
  useEffect(() => {
    let vivant = true;
    api.get<{ photos?: PhotoTache[] }>(`/demandes/${demandeId}/photos-taches`)
      .then((r) => { if (vivant) setPhotos(Array.isArray(r?.photos) ? r.photos : []); }).catch(() => { if (vivant) setPhotos([]); });
    return () => { vivant = false; };
  }, [demandeId]);
  if (!photos.length) return null;
  return (
    <section className="photos-intervention" aria-label={t('photo.intervention')} style={{ marginBlock: 12 }}>
      <Typography.Title level={3} style={{ fontSize: 16 }}>{t('photo.intervention')}</Typography.Title>
      {MOMENTS.map((m) => <Vignettes key={m} photos={photos} moment={m} />)}
    </section>
  );
}
