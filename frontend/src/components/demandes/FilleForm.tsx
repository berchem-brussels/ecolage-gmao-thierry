/**
 * Fiche fille (version 0.26.0, étape 21 B, point 1 ; cahier des charges GES-10), dans la fiche du service technique :
 * travail complémentaire découvert sur place, déposé comme une demande nouvelle au nom du demandeur de cette demande.
 * - Description obligatoire (10 caractères au moins) ; catégorie et lieu facultatifs (« Comme la demande mère »).
 * - Après l'envoi : le numéro créé ; la fiche mère liste ses fiches filles, chaque fille renvoie à sa mère.
 * - Le serveur refait tous les contrôles (services/demandes.js, règle 17) ; un refus s'affiche, la saisie reste (ERG-09).
 * Champs pleine largeur : tenu dans 320 px (DV-102).
 */
import { useMemo, useState } from 'react';
import { Alert, Button, Select, Space, TreeSelect, Typography, message } from 'antd';
import ZoneTexte from '../ZoneTexte';
import api, { ApiError } from '../../api';
import { useI18n } from '../../contexts/I18nContext';
import type { Categorie } from '../../referentiel';
import type { Lieu } from '../../lieux';
import { type Demande, DESCRIPTION_MIN } from '../../demandes';

export default function FilleForm({ d, arbre, lieux, onDone, onCancel }: {
  d: Demande; arbre: Categorie[]; lieux: Lieu[]; onDone: (fille: Demande) => void; onCancel: () => void;
}) {
  const { t, lang } = useI18n();
  const [description, setDescription] = useState('');
  const [categorieId, setCategorieId] = useState<number | null>(null);
  const [lieuId, setLieuId] = useState<number | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const lbl = (o: { libelle_fr: string; libelle_nl: string }) => (lang === 'nl' ? o.libelle_nl : o.libelle_fr);
  // Une nature se choisit ; un domaine seulement s'il n'a aucune nature active (règle du dépôt).
  const categories = useMemo(() => arbre.filter((x) => x.is_active).map((dom) => {
    const natures = (dom.natures || []).filter((n) => n.is_active);
    return { value: dom.id, title: lbl(dom), selectable: natures.length === 0, children: natures.map((n) => ({ value: n.id, title: lbl(n) })) };
  }), [arbre, lang]);
  const optionsLieux = useMemo(() => lieux.filter((l) => l.is_active)
    .map((l) => ({ value: l.id, label: `${lang === 'nl' ? l.nom_nl : l.nom_fr} (${l.code})` })), [lieux, lang]);
  const court = description.length > 0 && description.trim().length < DESCRIPTION_MIN;
  const valable = description.trim().length >= DESCRIPTION_MIN;

  const envoyer = async () => {
    if (!valable) return;
    setEnvoi(true);
    setErreur(null);
    try {
      const r = await api.post<Demande>(`/demandes/${d.id}/fille`, {
        description: description.trim(), langue: lang, ...(categorieId ? { categorie_id: categorieId } : {}), ...(lieuId ? { lieu_id: lieuId } : {}),
      });
      message.success(t('fille.faite').replace('{numero}', r.numero));
      onDone(r);
    } catch (e) {
      setErreur(e instanceof ApiError ? e.message : t('common.error'));
    } finally { setEnvoi(false); }
  };

  return (
    <Space direction="vertical" size={12} style={{ width: '100%' }} className="fille-form">
      <Typography.Paragraph type="secondary" style={{ marginBottom: 0 }}>
        {t('fille.intro').split('{numero}').join(d.numero).replace('{demandeur}', `${d.demandeur_prenom || ''} ${d.demandeur_nom || ''}`.trim())}
      </Typography.Paragraph>
      {erreur && <Alert type="error" showIcon role="alert" message={erreur} />}
      <div>
        <label htmlFor="fille-description" className="dem-complement-label">{t('fille.description')}</label>
        <ZoneTexte id="fille-description" rows={4} maxLength={5000} lang={lang} value={description} onChange={(e) => setDescription(e.target.value)}
          status={court ? 'error' : undefined} aria-invalid={court || undefined} aria-describedby="fille-description-aide" />
        <Typography.Text id="fille-description-aide" type={court ? 'danger' : 'secondary'} style={{ fontSize: 12 }}>{t('fille.description.aide')}</Typography.Text>
      </div>
      <div>
        <label htmlFor="fille-categorie" className="dem-complement-label">{t('decoupage.categorie')}</label>
        <TreeSelect id="fille-categorie" style={{ width: '100%' }} allowClear showSearch treeNodeFilterProp="title" treeData={categories}
          placeholder={t('fille.comme_mere')} value={categorieId ?? undefined} onChange={(v) => setCategorieId((v as number) ?? null)} />
      </div>
      <div>
        <label htmlFor="fille-lieu" className="dem-complement-label">{t('decoupage.lieu')}</label>
        <Select<number> id="fille-lieu" style={{ width: '100%' }} allowClear showSearch optionFilterProp="label" options={optionsLieux}
          placeholder={t('fille.comme_mere')} value={lieuId ?? undefined} onChange={(v) => setLieuId(v ?? null)} />
      </div>
      <Space wrap>
        <Button type="primary" loading={envoi} disabled={!valable} onClick={envoyer}>{t('fille.envoyer')}</Button>
        <Button onClick={onCancel}>{t('common.cancel')}</Button>
      </Space>
    </Space>
  );
}
