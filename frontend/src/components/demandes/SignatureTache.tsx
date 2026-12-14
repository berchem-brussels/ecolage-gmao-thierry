/**
 * Signature du responsable du local à la fin d'une intervention (version 0.23.0, étape 19, point 4 ; cahier des charges
 * OUV-09 ; services/signatures-taches.js).
 *   - SignatureIntervention : bloc de la fiche d'intervention (ouvrier, chef d'équipe, service). Le serveur dit si la
 *     catégorie l'exige, si elle est donnée et si la personne peut faire signer (signature.possible). « Faire signer »
 *     ouvre une fenêtre : nom du signataire, puis signature au doigt sur un canevas natif (pointeurs : doigt, stylet,
 *     souris), « Effacer » ; l'image part en PNG. Une signature donnée montre le nom, la date et l'image (route
 *     authentifiée). Jamais montrée au demandeur : le serveur ne la lui rend pas.
 *   - SignatureService : sur la fiche de la demande, au service technique (lecture : nom, date, qui a fait signer, image).
 * Aucune bibliothèque : canevas HTML et événements de pointeur du navigateur.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Form, Image, Input, Modal, Space, Typography, message, theme } from 'antd';
import { ClearOutlined, EditOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import { ApiError } from '../../api';
import { useAuth } from '../../contexts/AuthContext';
import { executer } from '../../fileEnvoi';
import { useI18n } from '../../contexts/I18nContext';
import type { SignatureEtat } from '../../demandes';

dayjs.extend(utc);

export type { SignatureEtat };

// L'encre et le fond de la signature sont ceux d'une feuille (noir sur blanc), quel que soit le thème : l'image gardée doit
// se lire de la même façon partout ; le cadre suit le thème.
const ENCRE = '#000';
const FEUILLE = '#fff';
const local = (sql: string) => dayjs.utc(sql.replace(' ', 'T')).local();
const fichier = (tacheId: number, le: string | null) => `/api/taches/${tacheId}/signature/fichier?v=${encodeURIComponent(le || '')}`;

/** Canevas de signature : trace au pointeur, rend l'image PNG (adresse de données) ou null s'il est vide. Repris par la signature d'un prêt (0.31.0). */
export function Canevas({ onTrace, effacer, label }: { onTrace: (vide: boolean) => void; effacer: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const dessine = useRef(false);
  const prepare = useCallback(() => {
    const c = ref.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ENCRE;
    onTrace(true);
  }, [onTrace]);
  useEffect(() => { prepare(); }, [prepare, effacer]);
  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const c = ref.current as HTMLCanvasElement;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * c.width) / (r.width || c.width), y: ((e.clientY - r.top) * c.height) / (r.height || c.height) };
  };
  const debut = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    dessine.current = true;
    ref.current?.setPointerCapture?.(e.pointerId);
    const p = point(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };
  const trace = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = ref.current?.getContext('2d');
    if (!dessine.current || !ctx) return;
    const p = point(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    onTrace(false);
  };
  const fin = () => { dessine.current = false; };
  return (
    <canvas ref={ref} width={600} height={220} className="signature-canevas" role="img" aria-label={label}
      onPointerDown={debut} onPointerMove={trace} onPointerUp={fin} onPointerLeave={fin} onPointerCancel={fin}
      style={{ width: '100%', height: 'auto', aspectRatio: '600 / 220', touchAction: 'none', border: '1px solid currentColor', borderRadius: 6, background: FEUILLE, display: 'block' }} />
  );
}

/** Fenêtre « Faire signer » : nom, canevas, « Effacer » ; envoie l'image PNG. */
export function FenetreSignature({ tacheId, numero = '', ouvert, onFermer, onSigne }: { tacheId: number; numero?: string; ouvert: boolean; onFermer: () => void; onSigne: () => void }) {
  const { t, hint } = useI18n();
  const { user } = useAuth();
  const [form] = Form.useForm<{ signataire: string }>();
  const [vide, setVide] = useState(true);
  const [effacer, setEffacer] = useState(0);
  const [envoi, setEnvoi] = useState(false);
  const zone = useRef<HTMLDivElement>(null);
  const surTrace = useCallback((v: boolean) => setVide(v), []);
  const enregistrer = async (v: { signataire: string }) => {
    const c = zone.current?.querySelector('canvas');
    if (!c || vide) { message.warning(t('signature.vide')); return; }
    setEnvoi(true);
    try {
      // 0.24.0 (point 2 ; OUV-07) : sans réseau, la signature est gardée sur l'appareil et part au retour du réseau.
      if (!user) return;
      const r = await executer(user.id, { type: 'signature', tache_id: tacheId, demande_numero: numero, methode: 'POST', chemin: `/taches/${tacheId}/signature`,
        corps: { signataire: v.signataire.trim(), image: c.toDataURL('image/png') } });
      message[r.statut === 'envoyee' ? 'success' : 'info'](t(r.statut === 'envoyee' ? 'signature.enregistree' : 'envoi.garde'));
      form.resetFields();
      onSigne();
    } catch (e) { message.error(e instanceof ApiError ? e.message : t('common.error')); } finally { setEnvoi(false); }
  };
  return (
    <Modal open={ouvert} onCancel={onFermer} destroyOnHidden width={460} title={t('signature.titre')} confirmLoading={envoi}
      okText={t('common.save')} cancelText={t('common.cancel')} okButtonProps={{ size: 'large', htmlType: 'submit', form: `signature-${tacheId}`, disabled: vide }}
      cancelButtonProps={{ size: 'large' }}>
      <Form id={`signature-${tacheId}`} form={form} layout="vertical" onFinish={enregistrer} requiredMark={false}>
        <Form.Item name="signataire" label={t('signature.nom')} tooltip={hint('signature.nom')}
          rules={[{ required: true, whitespace: true, message: t('signature.nom.requis') }, { min: 2, message: t('signature.nom.requis') }]}>
          <Input size="large" maxLength={120} autoComplete="off" />
        </Form.Item>
      </Form>
      <Typography.Paragraph style={{ marginBottom: 6 }}>{t('signature.consigne')}</Typography.Paragraph>
      <div ref={zone}><Canevas onTrace={surTrace} effacer={effacer} label={t('signature.zone')} /></div>
      <Button className="journee-lien" type="link" icon={<ClearOutlined aria-hidden />} onClick={() => setEffacer((n) => n + 1)} style={{ marginTop: 6 }}>{t('signature.effacer')}</Button>
    </Modal>
  );
}

/** Bloc de la fiche d'intervention. `ouvrir` vient de « Terminer » quand la signature manque. */
export function SignatureIntervention({ tacheId, numero, s, ouvrir, onOuvrir, onChange }:
  { tacheId: number; numero?: string; s: SignatureEtat | null | undefined; ouvrir: boolean; onOuvrir: (v: boolean) => void; onChange: () => void }) {
  const { t } = useI18n();
  const { token } = theme.useToken();
  if (!s || (!s.exigee && !s.donnee && !s.possible)) return null;
  return (
    <section className="journee-signature" aria-labelledby={`signature-titre-${tacheId}`}>
      <Typography.Title level={3} id={`signature-titre-${tacheId}`} style={{ fontSize: 18, margin: '0 0 6px' }}><EditOutlined aria-hidden /> {t('signature.titre')}</Typography.Title>
      {s.exigee === 1 && s.donnee !== 1 && <Alert type="info" showIcon message={t('signature.exigee')} style={{ marginBottom: 8 }} />}
      {s.donnee === 1 && (
        <Space direction="vertical" size={4} style={{ width: '100%', marginBottom: 8 }}>
          <Typography.Text style={{ fontSize: 17 }}>{`${t('signature.par')} ${s.signataire || ''}`}</Typography.Text>
          {s.le && <Typography.Text type="secondary" style={{ fontSize: 14 }}>{`${t('signature.le')} ${local(s.le).format('DD/MM/YYYY HH:mm')}`}</Typography.Text>}
          <Image src={s.apercu || fichier(tacheId, s.le)} alt={`${t('signature.image')} ${s.signataire || ''}`} width={240} preview={false} style={{ background: FEUILLE, border: `1px solid ${token.colorBorder}`, borderRadius: 6 }} />
        </Space>
      )}
      {s.possible === 1 && (
        <Button size="large" block className="journee-action" icon={<EditOutlined aria-hidden />} onClick={() => onOuvrir(true)}>
          {t(s.donnee === 1 ? 'signature.refaire' : 'signature.faire')}
        </Button>
      )}
      <FenetreSignature tacheId={tacheId} numero={numero} ouvert={ouvrir} onFermer={() => onOuvrir(false)} onSigne={() => { onOuvrir(false); onChange(); }} />
    </section>
  );
}

/** Fiche de la demande, service technique : signature donnée (nom, date, qui a fait signer, image) ou exigée et absente. */
export function SignatureService({ tacheId, s }: { tacheId: number; s: SignatureEtat | null | undefined }) {
  const { t } = useI18n();
  const { token } = theme.useToken();
  if (!s || (!s.exigee && !s.donnee)) return null;
  if (s.donnee !== 1) return <Typography.Text type="secondary" style={{ display: 'block', fontSize: 13 }}>{t('signature.attendue')}</Typography.Text>;
  const par = [s.auteur_prenom, s.auteur_nom].filter(Boolean).join(' ');
  return (
    <div className="tache-signature" style={{ marginTop: 6 }}>
      <Typography.Text strong style={{ fontSize: 13 }}>{t('signature.titre')}</Typography.Text>
      <Typography.Text style={{ display: 'block', fontSize: 13 }}>
        {`${t('signature.par')} ${s.signataire || ''}${s.le ? `, ${t('signature.le')} ${local(s.le).format('DD/MM/YYYY HH:mm')}` : ''}${par ? ` (${t('signature.recueillie')} ${par})` : ''}`}
      </Typography.Text>
      <Image src={fichier(tacheId, s.le)} alt={`${t('signature.image')} ${s.signataire || ''}`} width={180} style={{ background: FEUILLE, border: `1px solid ${token.colorBorder}`, borderRadius: 6 }} />
    </div>
  );
}
