/**
 * Formulaires des compteurs (0.37.0, étape 31, point 4 ; CPT-01, CPT-02) : compteur, relevé, remplacement, motif.
 * Relevé : l'index d'avant se lit au-dessus du champ ; un saut anormal revient du serveur (RELEVE_A_CONFIRMER) avec la moyenne,
 * et la personne coche qu'elle a relu le compteur. Un seuil d'entretien atteint : le message nomme la fiche créée.
 */
import { useState } from 'react';
import { Alert, Checkbox, Form, Input, InputNumber, Radio, Select, Typography, message } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import api, { ApiError } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import { ChampDate } from '../ChampDate';
import { Fenetre, useChoisi, useRecherche } from '../controles/FormulairesPassage';
import { TYPES_COMPTEUR, UNITES_COMPTEUR, avecUnite, estCompteur, nomCompteur, uniteAffichee, type Compteur, type Releve, type TypeCompteur } from '../../compteurs';
import { jourFr } from '../../controles';

type Valeurs = Record<string, unknown>;
type Suite = { compteur: Compteur; onClose: () => void; onDone: (c: Compteur) => void };
const FORMAT = 'DD/MM/YYYY';
const iso = (d: unknown) => (dayjs.isDayjs(d) ? d.format('YYYY-MM-DD') : undefined);
const net = (x: unknown) => (typeof x === 'string' && x.trim() ? x.trim() : null);
const futur = (d: Dayjs) => d.isAfter(dayjs(), 'day');

/** Index : chiffres, virgule ou point ; clavier numérique du téléphone. */
function ChampIndex({ unite, ...reste }: { unite: string; id?: string; value?: number | null; onChange?: (v: number | null) => void; autoFocus?: boolean }) {
  const { lang } = useI18n();
  // La virgule tapée reste une virgule à l'écran ; espaces d'un nombre collé retirés.
  return (
    <InputNumber<number> {...reste} min={0} max={1000000000} inputMode="decimal" controls={false} suffix={uniteAffichee(unite, lang)} style={{ width: 220 }}
      formatter={(v, { userTyping, input }) => (userTyping ? input : String(v ?? '').replace('.', ','))} parser={(s) => String(s || '').replace(/\s/g, '').replace(',', '.') as unknown as number} />
  );
}
const DernierIndex = ({ compteur }: { compteur: Compteur }) => {
  const { t, lang } = useI18n();
  const d = compteur.dernier_releve;
  return <Typography.Paragraph>{d ? t('cpt.dernier.phrase').replace('{valeur}', avecUnite(d.valeur, compteur.unite, lang)).replace('{date}', jourFr(d.date_releve)) : t('cpt.dernier.aucun')}</Typography.Paragraph>;
};

function annoncer(t: (k: string) => string, c: Compteur, ok: string) {
  message.success(t(ok));
  const f = c.fiches || [];
  if (f.length) message.info(t(f.length === 1 ? 'cpt.fiche.un' : 'cpt.fiche.n').replace('{numeros}', f.map((x) => x.numero).join(', ')), 8);
}

export function Relever({ compteur, onClose, onDone }: Suite) {
  const { t, lang, hint } = useI18n();
  const [anormal, setAnormal] = useState<{ cle: string; moyenne: number; releve: number } | null>(null);
  const cleDe = (v: Valeurs) => `${v.valeur}|${iso(v.date_releve)}`;
  const envoyer = async (v: Valeurs) => {
    try {
      const c = await api.post<Compteur>(`/compteurs/${compteur.id}/releves`, { valeur: v.valeur, date_releve: iso(v.date_releve), ...(net(v.commentaire) && { commentaire: net(v.commentaire) }),
        ...(v.confirme === true && anormal?.cle === cleDe(v) && { confirme: 1 }) });
      annoncer(t, c, 'cpt.releve.ok');
      if (estCompteur(c)) onDone(c);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'RELEVE_A_CONFIRMER') {
        const d = e.details as unknown as { moyenne_jour?: number; releve_jour?: number } | undefined;
        setAnormal({ cle: cleDe(v), moyenne: d?.moyenne_jour ?? 0, releve: d?.releve_jour ?? 0 });
      }
      throw e;
    }
  };
  return (
    <Fenetre titre={`${t('cpt.relever')} · ${nomCompteur(compteur, lang)}`} bouton={t('cpt.relever.bouton')} initiales={{ date_releve: dayjs() }} onEnvoi={envoyer} onClose={onClose}>
      <DernierIndex compteur={compteur} />
      {compteur.emplacement && <Typography.Paragraph type="secondary">{t('cpt.emplacement')} : {compteur.emplacement}</Typography.Paragraph>}
      <Form.Item name="valeur" label={t('cpt.index')} tooltip={hint('cpt.index')} rules={[{ required: true, message: t('prev.requis') }]}><ChampIndex unite={compteur.unite} autoFocus /></Form.Item>
      <Form.Item name="date_releve" label={t('cpt.releve_le')} tooltip={hint('cpt.releve_le')} rules={[{ required: true, message: t('prev.requis') }]}><ChampDate format={FORMAT} style={{ width: 180 }} disabledDate={futur} /></Form.Item>
      <Form.Item name="commentaire" label={t('cpt.commentaire')} tooltip={hint('cpt.commentaire')}><Input maxLength={500} /></Form.Item>
      {anormal && (
        <Alert type="warning" showIcon role="alert" message={t('cpt.anormal').replace('{releve}', avecUnite(anormal.releve, compteur.unite, lang, 1)).replace('{moyenne}', avecUnite(anormal.moyenne, compteur.unite, lang, 1))}
          description={<Form.Item name="confirme" valuePropName="checked" label={t('cpt.anormal.titre')} tooltip={hint('cpt.anormal')} style={{ marginBottom: 0 }}><Checkbox>{t('cpt.anormal.confirmer')}</Checkbox></Form.Item>} />
      )}
    </Fenetre>
  );
}

export function RemplacerCompteur({ compteur, onClose, onDone }: Suite) {
  const { t, hint } = useI18n();
  const envoyer = async (v: Valeurs) => {
    const c = await api.post<Compteur>(`/compteurs/${compteur.id}/remplacement`, { valeur_fin: v.valeur_fin, valeur_debut: v.valeur_debut, date_releve: iso(v.date_releve),
      ...(net(v.numero_serie) && { numero_serie: net(v.numero_serie) }) });
    annoncer(t, c, 'cpt.remplacer.ok');
    if (estCompteur(c)) onDone(c);
  };
  const requis = [{ required: true, message: t('prev.requis') }];
  return (
    <Fenetre titre={t('cpt.remplacer')} aide={t('cpt.remplacer.aide')} bouton={t('common.save')} initiales={{ date_releve: dayjs(), valeur_debut: 0 }} onEnvoi={envoyer} onClose={onClose}>
      <DernierIndex compteur={compteur} />
      <Form.Item name="valeur_fin" label={t('cpt.index.fin')} tooltip={hint('cpt.index.fin')} rules={requis}><ChampIndex unite={compteur.unite} /></Form.Item>
      <Form.Item name="valeur_debut" label={t('cpt.index.debut')} tooltip={hint('cpt.index.debut')} rules={requis}><ChampIndex unite={compteur.unite} /></Form.Item>
      <Form.Item name="date_releve" label={t('cpt.remplacer.date')} tooltip={hint('cpt.remplacer.date')} rules={requis}><ChampDate format={FORMAT} style={{ width: 180 }} disabledDate={futur} /></Form.Item>
      <Form.Item name="numero_serie" label={t('cpt.remplacer.serie')} tooltip={hint('cpt.numero_serie')}><Input maxLength={100} /></Form.Item>
    </Fenetre>
  );
}

/** Création, ou modification d'un compteur ; après le premier relevé, type et unité ne se changent plus. */
export function FormulaireCompteur({ compteur, onClose, onDone }: Omit<Suite, 'compteur'> & { compteur?: Compteur }) {
  const { t, lang, hint } = useI18n();
  const choisi = useChoisi();
  const [cible, setCible] = useState<'lieu' | 'equipement'>('lieu');
  const nom = (x: { code: string; nom_fr: string; nom_nl: string }) => `${x.code} · ${lang === 'nl' ? x.nom_nl : x.nom_fr}`;
  const lieux = useRecherche('lieux', nom);
  const equipements = useRecherche('equipements', (x) => `${nom(x)} (${x.lieu_code})`);
  const fige = !!compteur?.dernier_releve;
  const envoyer = async (v: Valeurs) => {
    const type = v.type as TypeCompteur;
    const champs = { nom_fr: net(v.nom_fr), nom_nl: net(v.nom_nl), ...(!fige && { type, unite: v.unite }), ean: ['electricite', 'gaz'].includes(type) ? net(v.ean) : null, numero_serie: net(v.numero_serie),
      emplacement: net(v.emplacement), principal: v.principal ? 1 : 0 };
    const c = compteur ? await api.put<Compteur>(`/compteurs/${compteur.id}`, champs)
      : await api.post<Compteur>('/compteurs', { ...champs, ...(cible === 'lieu' ? { lieu_id: v.lieu_id } : { equipement_id: v.equipement_id }) });
    message.success(compteur ? t('common.saved') : t('cpt.creer.ok').replace('{reference}', c?.reference || ''));
    if (estCompteur(c)) onDone(c);
  };
  const requis = { required: true, whitespace: true, message: t('prev.requis') };
  return (
    <Fenetre titre={compteur ? `${t('cpt.modifier')} · ${compteur.reference}` : t('cpt.creer')} bouton={compteur ? t('common.save') : t('cpt.creer.bouton')} onEnvoi={envoyer} onClose={onClose}
      initiales={compteur ? { ...compteur, principal: !!compteur.principal } : { principal: true }}>
      <Form.Item name="type" label={t('cpt.type')} tooltip={hint('cpt.type')} rules={[choisi]} extra={fige ? t('cpt.fige') : undefined}>
        <Select disabled={fige} options={TYPES_COMPTEUR.map((x) => ({ value: x, label: t(`cpt.type.${x}`) }))} />
      </Form.Item>
      <Form.Item noStyle shouldUpdate={(a, b) => a.type !== b.type}>
        {({ getFieldValue, setFieldValue }) => {
          const type = getFieldValue('type') as TypeCompteur | undefined;
          const unites = type ? UNITES_COMPTEUR[type] : [];
          if (type && !unites.includes(getFieldValue('unite'))) window.setTimeout(() => setFieldValue('unite', unites[0]), 0);
          return (
            <>
              <Form.Item name="unite" label={t('cpt.unite')} tooltip={hint('cpt.unite')} rules={[choisi]}>
                <Select disabled={fige || !type} style={{ width: 160 }} options={unites.map((u) => ({ value: u, label: uniteAffichee(u, lang) }))} />
              </Form.Item>
              {type && ['electricite', 'gaz'].includes(type) && <Form.Item name="ean" label={t('cpt.ean')} tooltip={hint('cpt.ean')}><Input maxLength={30} inputMode="numeric" /></Form.Item>}
            </>
          );
        }}
      </Form.Item>
      <Form.Item name="nom_fr" label={t('cpt.nom_fr')} tooltip={hint('cpt.nom')} rules={[requis]}><Input maxLength={200} /></Form.Item>
      <Form.Item name="nom_nl" label={t('cpt.nom_nl')} tooltip={hint('cpt.nom')} rules={[requis]}><Input maxLength={200} /></Form.Item>
      {!compteur && (
        <>
          <Form.Item label={t('cpt.cible')} tooltip={hint('cpt.cible')}>
            <Radio.Group value={cible} onChange={(e) => setCible(e.target.value)} aria-label={t('cpt.cible')} options={[{ value: 'lieu', label: t('prev.assistant.cible.lieu') }, { value: 'equipement', label: t('prev.assistant.cible.equipement') }]} />
          </Form.Item>
          {cible === 'lieu' ? (
            <Form.Item key="lieu" name="lieu_id" label={t('prev.champ.lieu')} tooltip={hint('cpt.cible')} rules={[choisi]}><Select showSearch filterOption={false} onSearch={lieux.chercher} options={lieux.options} /></Form.Item>
          ) : (
            <Form.Item key="equipement" name="equipement_id" label={t('prev.champ.equipement')} tooltip={hint('cpt.cible')} rules={[choisi]}><Select showSearch filterOption={false} onSearch={equipements.chercher} options={equipements.options} /></Form.Item>
          )}
        </>
      )}
      <Form.Item name="emplacement" label={t('cpt.emplacement')} tooltip={hint('cpt.emplacement')}><Input maxLength={300} /></Form.Item>
      <Form.Item name="numero_serie" label={t('audit.detail.numero_serie')} tooltip={hint('cpt.numero_serie')}><Input maxLength={100} /></Form.Item>
      <Form.Item name="principal" valuePropName="checked" label={t('cpt.principal.titre')} tooltip={hint('cpt.principal')}><Checkbox>{t('cpt.principal')}</Checkbox></Form.Item>
    </Fenetre>
  );
}

/** Motif : compteur mis hors service, ou relevé annulé. */
export function MotifCompteur({ compteur, releve, onClose, onDone }: Suite & { releve?: Releve }) {
  const { t, lang, hint } = useI18n();
  const cle = releve ? 'cpt.annuler' : 'cpt.arreter';
  const envoyer = async (v: Valeurs) => {
    const motif = net(v.motif);
    const c = releve ? await api.post<Compteur>(`/compteurs/releves/${releve.id}/annuler`, { motif }) : await api.del<Compteur>(`/compteurs/${compteur.id}`, { motif });
    message.success(t(`${cle}.ok`));
    if (estCompteur(c)) onDone(c);
  };
  return (
    <Fenetre titre={releve ? `${t(cle)} · ${jourFr(releve.date_releve)}, ${avecUnite(releve.valeur, compteur.unite, lang)}` : t(cle)} aide={t(`${cle}.aide`)} bouton={t(cle)} danger onEnvoi={envoyer} onClose={onClose}>
      <Form.Item name="motif" label={t('prev.motif')} tooltip={hint(cle)} rules={[{ required: true, whitespace: true, message: t('prev.requis') }]}><Input.TextArea rows={3} maxLength={500} /></Form.Item>
    </Fenetre>
  );
}
