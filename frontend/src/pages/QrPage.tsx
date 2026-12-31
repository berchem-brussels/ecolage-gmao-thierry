/**
 * Arrivée d'un code QR (0.38.0, étape 32, point 3 ; DEM-13, OUV-11) : /qr/l/12 (lieu) ou /qr/e/34 (équipement). L'écran ne fait que
 * passer : il lit le code, se place dans l'entité de l'étiquette si la personne y a un rôle, puis ouvre la fiche de l'équipement
 * (service technique) ou la demande déjà remplie (tous les autres). Il ne reste affiché que pour dire pourquoi il ne peut pas :
 * code inconnu, élément retiré, réseau absent.
 */
import { useCallback, useEffect, useState } from 'react';
import { Button, Result, Spin, message } from 'antd';
import { useNavigate, useParams } from 'react-router-dom';
import api, { ApiError } from '../api';
import { useAuth } from '../contexts/AuthContext';
import { useI18n } from '../contexts/I18nContext';
import { quoiDe, versDemande, type CodeLu } from '../qr';

export default function QrPage() {
  const { lettre, id } = useParams();
  const { t, tField } = useI18n();
  const { user, setEntite } = useAuth();
  const navigate = useNavigate();
  const [lu, setLu] = useState<CodeLu | null>(null);
  const [erreur, setErreur] = useState<'inconnu' | 'lecture' | null>(null);
  const [essai, setEssai] = useState(0);
  const quoi = quoiDe(lettre);
  const nom = (x: object) => tField(x as Record<string, unknown>, 'nom');

  /** Se place dans l'entité de l'étiquette, et le dit : la suite (listes, demandes) en dépend. */
  const placer = useCallback(async (c: CodeLu) => {
    if (c.entite.id === user?.entite_active_id) return;
    await setEntite(c.entite.id);
    message.info(`${t('qr.entite')} ${nom(c.entite)}`);
  }, [user?.entite_active_id, setEntite, t]);

  useEffect(() => {
    let vivant = true;
    setErreur(null); setLu(null);
    if (!quoi || !/^[1-9]\d{0,9}$/.test(id || '')) { setErreur('inconnu'); return undefined; }
    (async () => {
      try {
        const c = await api.get<CodeLu>(`/qr/${quoi}/${id}`);
        if (!vivant) return;
        if (!c.ouvre) { setLu(c); return; }
        await placer(c);
        if (vivant) navigate(c.ouvre === 'fiche' ? `/equipements?equipement=${c.id}` : versDemande(c.quoi, c.id), { replace: true });
      } catch (e) {
        if (vivant) setErreur(e instanceof ApiError && (e.status === 404 || e.status === 400) ? 'inconnu' : 'lecture');
      }
    })();
    return () => { vivant = false; };
    // Une seule lecture par code : changer d'entité en route ne relance rien.
  }, [quoi, id, essai]);

  const accueil = <Button key="accueil" onClick={() => navigate('/')}>{t('qr.accueil')}</Button>;
  if (erreur === 'lecture') {
    return <Result status="warning" title={t('qr.lecture')} subTitle={t('qr.lecture.aide')} extra={[<Button key="encore" type="primary" onClick={() => setEssai((n) => n + 1)}>{t('qr.reessayer')}</Button>, accueil]} />;
  }
  if (erreur) {
    return <Result status="404" title={t('qr.inconnu')} subTitle={t('qr.inconnu.aide')} extra={[<Button key="demande" type="primary" onClick={() => navigate('/demandes/nouvelle')}>{t('nav.demande.nouvelle')}</Button>, accueil]} />;
  }
  if (lu) {
    const demander = async () => {
      try { await placer(lu); navigate(versDemande('lieu', lu.lieu.id), { replace: true }); } catch { message.error(t('common.error')); }
    };
    return (
      <Result status="info" title={`${nom(lu)} (${lu.code})`} subTitle={t(lu.is_active ? 'qr.ferme' : 'qr.retire')}
        extra={[...(lu.demande ? [<Button key="demande" type="primary" onClick={demander}>{`${t('qr.demande.lieu')} ${nom(lu.lieu)}`}</Button>] : []), accueil]} />
    );
  }
  return <div style={{ textAlign: 'center', padding: 64 }}><Spin size="large" aria-label={t('qr.ouverture')} /></div>;
}
