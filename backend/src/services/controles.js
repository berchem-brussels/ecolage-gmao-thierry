/**
 * Contrôles réglementaires d'une entité : échéancier, passages, remarques (cahier des charges CTL-02, CTL-03 ; 0.37.0,
 * étape 30, point 2). Les types et leurs références légales sont dans services/types-controle.js.
 *   1. Un contrôle lie un type actif à un lieu (site, bâtiment, niveau, local) ou à un équipement (dont le lieu est repris, et suivi s'il
 *      déménage : services/equipements.js) ;
 *      référence propre à l'entité (CR-0001), organisme habituel facultatif, prochaine échéance (une date passée est admise :
 *      le contrôle est déjà échu). Un seul contrôle actif par type et par cible (409 CTL_DUPLICATE). La cible ne change pas.
 *   2. État au jour de Bruxelles : « echu » (échéance passée), « proche » (dans le plus grand délai d'alerte de l'entité, le
 *      jour même compris), sinon « a_jour ». Il ne dit rien du résultat du dernier passage ni des remarques, donnés à part.
 *   3. Passage (enregistrer) : date passée ou d'aujourd'hui (409 CTL_JOUR_FUTUR), pas avant le passage précédent
 *      (409 CTL_ANTERIEUR) ni le même jour (409 CTL_DEJA : double clic, double encodage) ; organisme : un prestataire de l'entité ou un nom, l'un des deux (409 CTL_ORGANISME) ; résultat
 *      « conforme » (sans remarque), « remarques » ou « non_conforme » (une remarque au moins ; 409 CTL_REMARQUES). La version
 *      du type applicable ce jour-là est notée avec le passage.
 *   4. Échéance suivante : date du passage plus la fréquence de cette version (preventif.echeanceSuivante). Une autre date se
 *      donne : plus tôt, librement ; plus tard que la fréquence, avec une raison (409 CTL_PROCHAINE_RAISON). Sans fréquence
 *      légale, elle est obligatoire (409 CTL_PROCHAINE) ; après un résultat « non conforme » aussi (409 CTL_PROCHAINE_NON_CONFORME) :
 *      sinon une installation refusée passerait « à jour » pour des années. Toujours après le passage (409 CTL_PROCHAINE_AVANT).
 *   5. Rapport : PDF, JPEG ou PNG (10 Mo), déposé au moment du passage ou plus tard ; un nouveau dépôt devient la version
 *      suivante, les précédentes restent lisibles.
 *   6. Remarque : ouverte jusqu'à sa levée, avec un délai facultatif ; levée par le service avec une explication, le jour même
 *      ou un jour passé, jamais avant le passage ; rouverte avec une explication. Elle survit au passage suivant. Une fiche
 *      d'intervention peut en naître, une seule (409 CTL_FICHE_EXISTE) ; la fiche terminée ne lève pas la remarque d'office.
 *   7. Erreur d'encodage : le dernier passage seulement s'annule avec un motif (409 CTL_DERNIER) ; il reste lisible, ses
 *      remarques ne comptent plus et l'échéance d'avant revient. Une fiche déjà créée suit son cours.
 *   8. Échéance corrigée à la main (update) : avec une raison (409 CTL_ECHEANCE_RAISON), au journal.
 *   9. Retrait d'un contrôle avec un motif, remise en route ; rien ne s'efface.
 *  10. Alertes (verifierEcheances, contrôle des 15 minutes d'avis.js) : aux délais de l'entité (controles.alerte_premiere,
 *      _deuxieme et _troisieme_jours : 90, 30, 7 ; 0 : pas d'alerte), puis le lendemain de l'échéance ; une fois par contrôle, délai et échéance, et
 *      seulement la plus proche si plusieurs sont dues ; cloche et courriel à qui porte « controles:gerer » dans l'entité.
 *      Rien pour un contrôle retiré, une cible désactivée ou le module éteint.
 *  12. Tableau de conformité (conformite, CTL-04, point 3) : une ligne par bâtiment actif de l'entité, même sans aucun contrôle
 *      suivi (l'oubli se voit), par bâtiment désactivé qui en a encore, et une ligne « hors bâtiment » (site) s'il y en a. Compte
 *      les contrôles actifs par état d'échéance, ceux dont le dernier résultat est « non conforme », ceux sans aucun résultat
 *      enregistré, les remarques ouvertes et en retard, les références légales non validées. « a_traiter » : aucun contrôle
 *      suivi, ou un échu, un non conforme ou une remarque ouverte. Il montre ce qui est encodé et n'atteste rien.
 *  11. Lecture : « controles:gerer », « controles:regler » ou « demandes:traiter ». Écriture : « controles:gerer » (gestionnaire
 *      et responsable), puis module actif. Cloison : 403 d'une autre entité.
 * Journal : références, dates, résultat, nombre de remarques ; jamais le texte d'une remarque ni un nom de fichier.
 */
const fs = require('fs');
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { assertActif, estActif } = require('../modules');
const { maintenant } = require('../horloge');
const { PIECE_MAX_OCTETS } = require('../config');
const { IMAGES, PDF } = require('../fichiers');
const types = require('./types-controle');
const { echeanceSuivante } = require('./preventif');

const TYPES_FICHIER = [...IMAGES, PDF];
const ETATS = ['a_jour', 'proche', 'echu'];
const RESULTATS = ['conforme', 'remarques', 'non_conforme'];
const ALERTES = ['controles.alerte_premiere_jours', 'controles.alerte_deuxieme_jours', 'controles.alerte_troisieme_jours'];
const JOUR_MS = 86400000;
const COLUMNS = `c.id, c.entite_id, c.reference, c.type_id, c.lieu_id, c.equipement_id, c.prestataire_id, c.prochaine_echeance, c.is_active,
  c.motif_desactivation, c.created_at, c.updated_at, t.code AS type_code, t.famille, t.libelle_fr AS type_libelle_fr, t.libelle_nl AS type_libelle_nl,
  l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl, l.nature AS lieu_nature, l.is_active AS lieu_actif,
  e.code AS equipement_code, e.nom_fr AS equipement_nom_fr, e.nom_nl AS equipement_nom_nl, e.is_active AS equipement_actif, p.nom AS prestataire_nom`;
const FROM = `FROM controles c JOIN types_controle t ON t.id = c.type_id JOIN lieux l ON l.id = c.lieu_id
  LEFT JOIN equipements e ON e.id = c.equipement_id LEFT JOIN prestataires p ON p.id = c.prestataire_id`;

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const jourBruxelles = (instant = maintenant()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(instant);
const joursEntre = (de, a) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / JOUR_MS);
const texte = (t) => (typeof t === 'string' && t.trim() ? t.trim() : null);

/** Règle 11. */
function lecteur(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!['controles:gerer', 'controles:regler', 'demandes:traiter'].some((p) => peut(user, p))) throw new AppError(403, 'FORBIDDEN');
}
function gestion(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!peut(user, 'controles:gerer')) throw new AppError(403, 'FORBIDDEN');
  assertActif('controles');
}

const ENTITE_DE = {
  lieux: 'SELECT id, entite_id, is_active FROM lieux WHERE id = ?',
  equipements: 'SELECT id, entite_id, is_active, lieu_id FROM equipements WHERE id = ?',
  prestataires: 'SELECT id, entite_id, is_active FROM prestataires WHERE id = ?',
  types: 'SELECT id, entite_id, is_active, code FROM types_controle WHERE id = ?',
};
/** Ligne d'une autre table, dans l'entité active : 404 inconnue, 403 d'une autre entité. */
function deLEntite(table, id, entiteId) {
  const x = getDb().prepare(ENTITE_DE[table]).get(id);
  if (!x) throw new AppError(404, 'NOT_FOUND');
  if (x.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  return x;
}

/** Règle 10 : délais d'alerte de l'entité, du plus court au plus long, sans les zéros ni les doublons. */
function delais(entiteId) {
  const parametres = require('./parametres-entite');
  return [...new Set(ALERTES.map((k) => Number(parametres.valeur(entiteId, k))).filter((n) => n > 0))].sort((a, b) => a - b);
}

/** Règle 2. */
function etatEcheance(echeance, plusGrandDelai, aujourdhui) {
  const reste = joursEntre(aujourdhui, echeance);
  if (reste < 0) return 'echu';
  return plusGrandDelai > 0 && reste <= plusGrandDelai ? 'proche' : 'a_jour';
}

/** Bâtiment d'un lieu : lui-même ou son premier ancêtre « batiment » ; null s'il n'y en a pas (site). */
function batimentDe(lieuId) {
  const db = getDb();
  for (let id = lieuId, i = 0; id && i < 10; i += 1) {
    const l = db.prepare('SELECT id, parent_id, nature, code, nom_fr, nom_nl FROM lieux WHERE id = ?').get(id);
    if (!l) return null;
    if (l.nature === 'batiment') return l;
    id = l.parent_id;
  }
  return null;
}

const DERNIER = `SELECT p.id, p.date_controle, p.resultat, COALESCE(x.nom, p.organisme) AS organisme FROM controle_passages p LEFT JOIN prestataires x ON x.id = p.prestataire_id
  WHERE p.controle_id = ? AND p.annule = 0 ORDER BY p.date_controle DESC, p.id DESC LIMIT 1`;

function enrichir(c, { delai, aujourdhui }) {
  const db = getDb();
  const versions = db.prepare('SELECT date_effet, frequence_nombre, frequence_unite, organisme_agree, validee_le FROM types_controle_versions WHERE type_id = ? ORDER BY numero').all(c.type_id);
  const v = types.versionAu(versions, aujourdhui);
  const d = db.prepare(DERNIER).get(c.id);
  const b = batimentDe(c.lieu_id);
  const { lieu_actif: lieuActif, equipement_actif: equipementActif, ...reste } = c;
  return {
    ...reste,
    cible_active: lieuActif && equipementActif !== 0 ? 1 : 0,
    batiment_id: b ? b.id : null, batiment_code: b ? b.code : null, batiment_nom_fr: b ? b.nom_fr : null, batiment_nom_nl: b ? b.nom_nl : null,
    frequence_nombre: v ? v.frequence_nombre : null, frequence_unite: v ? v.frequence_unite : null, organisme_agree: v ? v.organisme_agree : 0,
    reference_validee: v && v.validee_le ? 1 : 0,
    etat: etatEcheance(c.prochaine_echeance, delai, aujourdhui), jours_restants: joursEntre(aujourdhui, c.prochaine_echeance),
    dernier_passage: d ? { id: d.id, date_controle: d.date_controle, resultat: d.resultat, organisme: d.organisme } : null,
    remarques_ouvertes: db.prepare(`SELECT COUNT(*) AS n FROM controle_remarques r JOIN controle_passages p ON p.id = r.passage_id
      WHERE p.controle_id = ? AND p.annule = 0 AND r.etat = 'ouverte'`).get(c.id).n,
  };
}
const contexte = (entiteId) => ({ delai: Math.max(0, ...delais(entiteId)), aujourdhui: jourBruxelles() });

function load(user, id) {
  const c = getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE c.id = ?`).get(id);
  if (!c) throw new AppError(404, 'NOT_FOUND');
  if (c.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  return c;
}

const SOUS_LIEUX = 'SELECT id FROM (WITH RECURSIVE sous(id) AS (SELECT ? UNION ALL SELECT x.id FROM lieux x JOIN sous s ON x.parent_id = s.id) SELECT id FROM sous)';
const sousLieux = (lieuId) => new Set(getDb().prepare(SOUS_LIEUX).all(lieuId).map((x) => x.id));
const net = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function list(user, { limit = 50, offset = 0, q, lieu_id: lieuId, equipement_id: equipementId, type_id: typeId, famille, etat, resultat, remarques, echeance_avant: avant, is_active: actif } = {}) {
  lecteur(user);
  const lieux = lieuId ? (deLEntite('lieux', lieuId, user.entiteId), sousLieux(lieuId)) : null;
  if (equipementId) deLEntite('equipements', equipementId, user.entiteId);
  if (typeId) deLEntite('types', typeId, user.entiteId);
  const ctx = contexte(user.entiteId);
  const cherche = net(q).trim();
  const lignes = getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE c.entite_id = ? AND c.is_active = ? ORDER BY c.prochaine_echeance, c.id`).all(user.entiteId, actif ?? 1)
    .filter((c) => (!lieux || lieux.has(c.lieu_id)) && (!equipementId || c.equipement_id === equipementId) && (!typeId || c.type_id === typeId)
      && (!famille || c.famille === famille) && (!avant || c.prochaine_echeance <= avant)
      && (!cherche || [c.reference, c.type_code, c.type_libelle_fr, c.type_libelle_nl, c.lieu_code, c.lieu_nom_fr, c.lieu_nom_nl, c.equipement_code, c.equipement_nom_fr,
        c.equipement_nom_nl, c.prestataire_nom].some((s) => net(s).includes(cherche))))
    .map((c) => enrichir(c, ctx))
    .filter((c) => (!etat || c.etat === etat) && (!resultat || (c.dernier_passage ? c.dernier_passage.resultat : 'aucun') === resultat) && (remarques === undefined || (c.remarques_ouvertes > 0) === (remarques === 1)));
  return { rows: lignes.slice(offset, offset + limit), pagination: { total: lignes.length, limit, offset } };
}

const REMARQUES = `SELECT r.id, r.passage_id, r.ordre, r.texte, r.delai_le, r.etat, r.levee_le, r.explication, r.demande_id, d.numero AS demande_numero, d.etat AS demande_etat
  FROM controle_remarques r LEFT JOIN demandes d ON d.id = r.demande_id WHERE r.passage_id = ? ORDER BY r.ordre`;

function passagesDe(controleId) {
  const db = getDb();
  return db.prepare(`SELECT p.id, p.date_controle, p.prestataire_id, COALESCE(x.nom, p.organisme) AS organisme, p.resultat, p.commentaire, p.prochaine_echeance,
    p.raison_echeance, p.annule, p.motif_annulation, p.created_at, v.numero AS version_numero
    FROM controle_passages p LEFT JOIN prestataires x ON x.id = p.prestataire_id LEFT JOIN types_controle_versions v ON v.id = p.version_id
    WHERE p.controle_id = ? ORDER BY p.date_controle DESC, p.id DESC`).all(controleId)
    .map((p) => ({ ...p, remarques: db.prepare(REMARQUES).all(p.id),
      rapports: db.prepare('SELECT id, numero, nom, type, octets, created_at FROM controle_rapports WHERE passage_id = ? ORDER BY numero DESC').all(p.id) }));
}

function get(user, id) {
  lecteur(user);
  return { ...enrichir(load(user, id), contexte(user.entiteId)), passages: passagesDe(id) };
}

/** Règle 1 : cible active de l'entité. */
function cible(entiteId, data) {
  if (!data.lieu_id === !data.equipement_id) throw new AppError(409, 'CTL_CIBLE');
  const x = data.equipement_id ? deLEntite('equipements', data.equipement_id, entiteId) : deLEntite('lieux', data.lieu_id, entiteId);
  if (!x.is_active) throw new AppError(409, 'CANCELLED');
  return data.equipement_id ? { lieuId: x.lieu_id, equipementId: x.id } : { lieuId: x.id, equipementId: null };
}
function prestataireUtilisable(entiteId, id, actuel) {
  if (id === null || id === undefined || id === actuel) return;
  if (!deLEntite('prestataires', id, entiteId).is_active) throw new AppError(409, 'PRESTATAIRE_INVALIDE', { prestataire_id: id });
}
/** Règle 1 : un seul contrôle actif par type et par cible. */
function unique(entiteId, typeId, lieuId, equipementId, saufId = 0) {
  const autre = getDb().prepare(`SELECT reference FROM controles WHERE entite_id = ? AND type_id = ? AND is_active = 1 AND id <> ?
    AND ((? IS NULL AND equipement_id IS NULL AND lieu_id = ?) OR equipement_id = ?)`).get(entiteId, typeId, saufId, equipementId, lieuId, equipementId);
  if (autre) throw new AppError(409, 'CTL_DUPLICATE', { reference: autre.reference });
}

function create(user, data, channel = 'api') {
  gestion(user);
  const entiteId = user.entiteId;
  const type = deLEntite('types', data.type_id, entiteId);
  if (!type.is_active) throw new AppError(409, 'CTL_TYPE_INACTIF');
  const { lieuId, equipementId } = cible(entiteId, data);
  prestataireUtilisable(entiteId, data.prestataire_id);
  unique(entiteId, data.type_id, lieuId, equipementId);
  const db = getDb();
  const id = db.transaction(() => {
    const n = db.prepare('SELECT MAX(CAST(substr(reference, 4) AS INTEGER)) AS n FROM controles WHERE entite_id = ?').get(entiteId).n || 0;
    const reference = `CR-${String(n + 1).padStart(4, '0')}`;
    const r = db.prepare(`INSERT INTO controles (entite_id, reference, type_id, lieu_id, equipement_id, prestataire_id, prochaine_echeance, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(entiteId, reference, data.type_id, lieuId, equipementId, data.prestataire_id ?? null, data.prochaine_echeance, user.id, user.id);
    logAudit(user.id, 'controle.create', 'controle', r.lastInsertRowid, { reference, type_controle: type.code, lieu_id: lieuId, equipement_id: equipementId,
      prestataire_id: data.prestataire_id ?? null, prochaine_echeance: data.prochaine_echeance }, channel, entiteId);
    return r.lastInsertRowid;
  })();
  return get(user, id);
}

/** Règles 8 et 9 : organisme habituel, échéance corrigée avec une raison, remise en route. */
function update(user, id, data, channel = 'api') {
  gestion(user);
  const c = load(user, id);
  if (!c.is_active && data.is_active !== 1) throw new AppError(409, 'CANCELLED');
  const reactive = data.is_active === 1 && !c.is_active;
  if (reactive) {
    if (!c.lieu_actif || c.equipement_actif === 0) throw new AppError(409, 'CANCELLED');
    unique(c.entite_id, c.type_id, c.lieu_id, c.equipement_id, id);
  }
  const avant = {};
  const apres = {};
  for (const k of ['prestataire_id', 'prochaine_echeance']) if (data[k] !== undefined && data[k] !== c[k]) { avant[k] = c[k]; apres[k] = data[k]; }
  if ('prestataire_id' in apres) prestataireUtilisable(c.entite_id, apres.prestataire_id);
  const raison = texte(data.raison);
  if (apres.prochaine_echeance && !raison) throw new AppError(409, 'CTL_ECHEANCE_RAISON');
  if (!Object.keys(apres).length && !reactive) return get(user, id);
  const s = { ...c, ...apres };
  const db = getDb();
  db.transaction(() => {
    db.prepare(`UPDATE controles SET prestataire_id = ?, prochaine_echeance = ?, is_active = 1, motif_desactivation = NULL, updated_by = ?, updated_at = datetime('now')
      WHERE id = ?`).run(s.prestataire_id, s.prochaine_echeance, user.id, id);
    if (reactive) logAudit(user.id, 'controle.reactivate', 'controle', id, { reference: c.reference }, channel, c.entite_id);
    if (Object.keys(apres).length) logAudit(user.id, 'controle.update', 'controle', id, { reference: c.reference, avant, apres, ...(apres.prochaine_echeance && { raison }) }, channel, c.entite_id);
  })();
  return get(user, id);
}

function resumeRetrait(user, id, motif) {
  gestion(user);
  const c = load(user, id);
  if (!c.is_active) throw new AppError(409, 'CANCELLED');
  return { action: 'deactivate_controle', controle: { id: c.id, reference: c.reference, type: c.type_libelle_fr, lieu: c.lieu_code, equipement: c.equipement_code }, motif,
    effet: 'retiré de l’échéancier : plus d’alerte ; passages, rapports et remarques gardés ; remise en route possible' };
}
function deactivate(user, id, motif, channel = 'api') {
  resumeRetrait(user, id, motif);
  const m = texte(motif);
  if (!m) throw new AppError(400, 'VALIDATION');
  const c = load(user, id);
  getDb().prepare("UPDATE controles SET is_active = 0, motif_desactivation = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(m, user.id, id);
  logAudit(user.id, 'controle.deactivate', 'controle', id, { reference: c.reference, motif: m }, channel, c.entite_id);
  return get(user, id);
}

/** Règle 4 : échéance suivante d'après la version applicable au jour du passage. */
function prochaine(version, date, resultat, donnee, raison) {
  if (!donnee && resultat === 'non_conforme') throw new AppError(409, 'CTL_PROCHAINE_NON_CONFORME');
  const calculee = version && version.frequence_nombre ? echeanceSuivante(date, version.frequence_nombre, version.frequence_unite) : null;
  if (!donnee && !calculee) throw new AppError(409, 'CTL_PROCHAINE');
  const retenue = donnee || calculee;
  if (retenue <= date) throw new AppError(409, 'CTL_PROCHAINE_AVANT');
  const tardive = !!calculee && retenue > calculee;
  if (tardive && !raison) throw new AppError(409, 'CTL_PROCHAINE_RAISON', { calculee });
  return { retenue, raison: retenue !== calculee ? raison : null };
}

/** Règles 3 et 4. */
function enregistrer(user, id, data, channel = 'api') {
  gestion(user);
  const c = load(user, id);
  if (!c.is_active) throw new AppError(409, 'CANCELLED');
  const date = data.date_controle;
  if (date > jourBruxelles()) throw new AppError(409, 'CTL_JOUR_FUTUR');
  const db = getDb();
  const precedent = db.prepare(DERNIER).get(id);
  if (precedent && date < precedent.date_controle) throw new AppError(409, 'CTL_ANTERIEUR', { precedent: precedent.date_controle });
  if (precedent && date === precedent.date_controle) throw new AppError(409, 'CTL_DEJA', { passage_id: precedent.id });
  const organisme = texte(data.organisme);
  if (!data.prestataire_id === !organisme) throw new AppError(409, 'CTL_ORGANISME');
  prestataireUtilisable(c.entite_id, data.prestataire_id, c.prestataire_id);
  const remarques = (data.remarques || []).map((r) => ({ texte: texte(r.texte), delai_le: r.delai_le || null }));
  if (remarques.some((r) => !r.texte) || (data.resultat === 'conforme') !== (remarques.length === 0)) throw new AppError(409, 'CTL_REMARQUES');
  if (remarques.some((r) => r.delai_le && r.delai_le < date)) throw new AppError(409, 'CTL_REMARQUE_DELAI');
  const versions = db.prepare('SELECT id, numero, date_effet, frequence_nombre, frequence_unite FROM types_controle_versions WHERE type_id = ? ORDER BY numero').all(c.type_id);
  const version = types.versionAu(versions, date);
  const suite = prochaine(version, date, data.resultat, data.prochaine_echeance, texte(data.raison_echeance));
  const passageId = db.transaction(() => {
    const r = db.prepare(`INSERT INTO controle_passages (controle_id, entite_id, version_id, date_controle, prestataire_id, organisme, resultat, commentaire,
      prochaine_echeance, raison_echeance, echeance_avant, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, c.entite_id, version ? version.id : null, date,
      data.prestataire_id || null, organisme, data.resultat, texte(data.commentaire), suite.retenue, suite.raison, c.prochaine_echeance, user.id);
    const ins = db.prepare('INSERT INTO controle_remarques (passage_id, entite_id, ordre, texte, delai_le) VALUES (?, ?, ?, ?, ?)');
    remarques.forEach((x, i) => ins.run(r.lastInsertRowid, c.entite_id, i + 1, x.texte, x.delai_le));
    db.prepare("UPDATE controles SET prochaine_echeance = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(suite.retenue, user.id, id);
    logAudit(user.id, 'controle.passage', 'controle', id, { reference: c.reference, date_controle: date, resultat: data.resultat, remarques: remarques.length,
      prestataire_id: data.prestataire_id || null, prochaine_echeance: suite.retenue, ...(suite.raison && { raison: suite.raison }) }, channel, c.entite_id);
    return r.lastInsertRowid;
  })();
  return { ...get(user, id), passage_id: passageId };
}

/** Passage de l'entité active, avec son contrôle. */
function loadPassage(user, passageId) {
  const p = getDb().prepare('SELECT id, controle_id, entite_id, date_controle, annule, echeance_avant FROM controle_passages WHERE id = ?').get(passageId);
  if (!p) throw new AppError(404, 'NOT_FOUND');
  if (p.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  return { p, c: load(user, p.controle_id) };
}

/** Règle 7. */
function resumeAnnulation(user, passageId, motif) {
  gestion(user);
  const { p, c } = loadPassage(user, passageId);
  if (p.annule || !c.is_active) throw new AppError(409, 'CANCELLED');
  if (getDb().prepare(DERNIER).get(c.id).id !== p.id) throw new AppError(409, 'CTL_DERNIER');
  return { action: 'annuler_passage_controle', passage: { id: p.id, controle: c.reference, date_controle: p.date_controle }, motif,
    effet: `passage annulé, gardé lisible ; ses remarques ne comptent plus ; l'échéance redevient le ${p.echeance_avant}` };
}
function annulerPassage(user, passageId, motif, channel = 'api') {
  resumeAnnulation(user, passageId, motif);
  const m = texte(motif);
  if (!m) throw new AppError(400, 'VALIDATION');
  const { p, c } = loadPassage(user, passageId);
  const db = getDb();
  db.transaction(() => {
    db.prepare("UPDATE controle_passages SET annule = 1, motif_annulation = ?, annule_par = ?, annule_le = datetime('now') WHERE id = ?").run(m, user.id, p.id);
    db.prepare("UPDATE controles SET prochaine_echeance = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(p.echeance_avant, user.id, c.id);
    logAudit(user.id, 'controle.passage_annule', 'controle', c.id, { reference: c.reference, date_controle: p.date_controle, motif: m, prochaine_echeance: p.echeance_avant }, channel, c.entite_id);
  })();
  return get(user, c.id);
}

/* ---------- Rapport (règle 5) ---------- */

function peutDeposer(user, passageId) {
  gestion(user);
  const { p, c } = loadPassage(user, passageId);
  if (p.annule || !c.is_active) throw new AppError(409, 'CANCELLED');
  return { octets: PIECE_MAX_OCTETS, types: TYPES_FICHIER, passage: p, controle: c };
}

function deposer(user, passageId, buf, annonce, origine, channel = 'api') {
  const { octets, types: permis, passage: p, controle: c } = peutDeposer(user, passageId);
  const documents = require('./documents-patrimoine');
  const f = documents.stocker(buf, annonce, permis, octets);
  const db = getDb();
  try {
    db.transaction(() => {
      const numero = (db.prepare('SELECT MAX(numero) AS n FROM controle_rapports WHERE passage_id = ?').get(p.id).n || 0) + 1;
      db.prepare('INSERT INTO controle_rapports (passage_id, entite_id, numero, fichier, nom, type, octets, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .run(p.id, p.entite_id, numero, f.fichier, require('./pieces').nomAffiche(origine, f.type), f.type, f.octets, user.id);
      logAudit(user.id, 'controle.rapport', 'controle', c.id, { reference: c.reference, date_controle: p.date_controle, numero, type: f.type, octets: f.octets }, channel, c.entite_id);
    })();
  } catch (e) { f.oublier(); throw e; }
  return get(user, c.id);
}

function fichier(user, rapportId) {
  lecteur(user);
  const r = getDb().prepare('SELECT entite_id, fichier, nom, type FROM controle_rapports WHERE id = ?').get(rapportId);
  if (!r) throw new AppError(404, 'NOT_FOUND');
  if (r.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  const file = require('./documents-patrimoine').chemin(r.fichier);
  if (!fs.existsSync(file)) throw new AppError(404, 'NOT_FOUND');
  return { file, type: r.type, nom: r.nom };
}

/* ---------- Remarques (règle 6) ---------- */

function listRemarques(user, { limit = 50, offset = 0, etat = 'ouverte', lieu_id: lieuId, en_retard: retard } = {}) {
  lecteur(user);
  const lieux = lieuId ? (deLEntite('lieux', lieuId, user.entiteId), sousLieux(lieuId)) : null;
  const aujourdhui = jourBruxelles();
  const lignes = getDb().prepare(`SELECT r.id, r.passage_id, r.ordre, r.texte, r.delai_le, r.etat, r.levee_le, r.explication, r.demande_id, d.numero AS demande_numero,
    d.etat AS demande_etat, p.date_controle, p.resultat, c.id AS controle_id, c.reference, t.libelle_fr AS type_libelle_fr, t.libelle_nl AS type_libelle_nl,
    c.lieu_id, l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl, e.code AS equipement_code, e.nom_fr AS equipement_nom_fr, e.nom_nl AS equipement_nom_nl
    FROM controle_remarques r JOIN controle_passages p ON p.id = r.passage_id JOIN controles c ON c.id = p.controle_id JOIN types_controle t ON t.id = c.type_id
    JOIN lieux l ON l.id = c.lieu_id LEFT JOIN equipements e ON e.id = c.equipement_id LEFT JOIN demandes d ON d.id = r.demande_id
    WHERE r.entite_id = ? AND p.annule = 0 AND c.is_active = 1 AND r.etat = ? ORDER BY r.delai_le IS NULL, r.delai_le, p.date_controle, r.id`).all(user.entiteId, etat)
    .map((r) => ({ ...r, en_retard: r.etat === 'ouverte' && r.delai_le && r.delai_le < aujourdhui ? 1 : 0 }))
    .filter((r) => (!lieux || lieux.has(r.lieu_id)) && (retard === undefined || r.en_retard === retard));
  return { rows: lignes.slice(offset, offset + limit), pagination: { total: lignes.length, limit, offset } };
}

function loadRemarque(user, id) {
  gestion(user);
  const r = getDb().prepare('SELECT id, passage_id, entite_id, ordre, texte, etat, demande_id FROM controle_remarques WHERE id = ?').get(id);
  if (!r) throw new AppError(404, 'NOT_FOUND');
  if (r.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  const { p, c } = loadPassage(user, r.passage_id);
  if (p.annule || !c.is_active) throw new AppError(409, 'CANCELLED');
  return { r, p, c };
}

function ecrireRemarque(user, { r, c }, action, champs, channel) {
  getDb().prepare("UPDATE controle_remarques SET etat = ?, levee_le = ?, explication = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?")
    .run(champs.etat, champs.levee_le, champs.explication, user.id, r.id);
  logAudit(user.id, action, 'controle', c.id, { reference: c.reference, ordre: r.ordre, ...(champs.levee_le && { levee_le: champs.levee_le }) }, channel, c.entite_id);
  return get(user, c.id);
}

function lever(user, id, data, channel = 'api') {
  const x = loadRemarque(user, id);
  if (x.r.etat !== 'ouverte') throw new AppError(409, 'CTL_REMARQUE_LEVEE');
  const explication = texte(data.explication);
  if (!explication) throw new AppError(400, 'VALIDATION', ['explication']);
  const leveeLe = data.levee_le || jourBruxelles();
  if (leveeLe > jourBruxelles()) throw new AppError(409, 'CTL_JOUR_FUTUR');
  if (leveeLe < x.p.date_controle) throw new AppError(409, 'CTL_REMARQUE_DELAI');
  return ecrireRemarque(user, x, 'controle.remarque_levee', { etat: 'levee', levee_le: leveeLe, explication }, channel);
}

function rouvrir(user, id, data, channel = 'api') {
  const x = loadRemarque(user, id);
  if (x.r.etat !== 'levee') throw new AppError(409, 'CTL_REMARQUE_OUVERTE');
  const explication = texte(data.explication);
  if (!explication) throw new AppError(400, 'VALIDATION', ['explication']);
  return ecrireRemarque(user, x, 'controle.remarque_rouverte', { etat: 'ouverte', levee_le: null, explication }, channel);
}

/** Règle 6 : fiche d'intervention d'une remarque ouverte, au nom de la personne qui la crée, au lieu du contrôle. */
function creerFiche(user, id, data, channel = 'api') {
  const { r, p, c } = loadRemarque(user, id);
  if (r.etat !== 'ouverte') throw new AppError(409, 'CTL_REMARQUE_LEVEE');
  if (r.demande_id) throw new AppError(409, 'CTL_FICHE_EXISTE');
  const nl = user.lang === 'nl';
  const jour = p.date_controle.split('-').reverse().join('/');
  const description = (nl ? `Opmerking bij de keuring ${c.reference} (${c.type_libelle_nl}) van ${jour}: ${r.texte}`
    : `Remarque du contrôle ${c.reference} (${c.type_libelle_fr}) du ${jour} : ${r.texte}`).slice(0, 5000);
  const db = getDb();
  const d = require('./demandes').create(user, { lieu_id: c.lieu_id, categorie_id: data.categorie_id, description, ...(c.equipement_id && { equipement_id: c.equipement_id }) }, channel);
  db.transaction(() => {
    db.prepare("UPDATE controle_remarques SET demande_id = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(d.id, user.id, r.id);
    logAudit(user.id, 'controle.remarque_fiche', 'controle', c.id, { reference: c.reference, ordre: r.ordre, demande_numero: d.numero }, channel, c.entite_id);
  })();
  return { id: d.id, numero: d.numero, remarque_id: r.id };
}

/* ---------- Tableau de conformité (règle 12) ---------- */

const COMPTES = ['total', 'a_jour', 'proches', 'echus', 'non_conformes', 'sans_resultat', 'remarques_ouvertes', 'remarques_en_retard', 'references_a_valider'];

function conformite(user, { lieu_id: lieuId, famille, a_traiter: aTraiter } = {}) {
  const controles = list(user, { lieu_id: lieuId, famille, limit: Number.MAX_SAFE_INTEGER }).rows;
  const retards = new Map();
  for (const r of listRemarques(user, { lieu_id: lieuId, en_retard: 1, limit: Number.MAX_SAFE_INTEGER }).rows) retards.set(r.controle_id, (retards.get(r.controle_id) || 0) + 1);
  const lieux = lieuId ? sousLieux(lieuId) : null;
  const vide = (b, id = null) => ({ batiment_id: id, batiment_code: b.code, batiment_nom_fr: b.nom_fr, batiment_nom_nl: b.nom_nl, is_active: b.is_active,
    ...Object.fromEntries(COMPTES.map((k) => [k, 0])), prochaine_echeance: null });
  const lignes = new Map();
  const batiments = getDb().prepare("SELECT id, code, nom_fr, nom_nl, is_active FROM lieux WHERE entite_id = ? AND nature = 'batiment' ORDER BY code").all(user.entiteId);
  for (const b of batiments) if (!lieux || lieux.has(b.id) || controles.some((c) => c.batiment_id === b.id)) lignes.set(b.id, vide(b, b.id));
  for (const c of controles) {
    if (!lignes.has(c.batiment_id)) lignes.set(c.batiment_id, vide({ code: null, nom_fr: null, nom_nl: null, is_active: 1 }));
    const l = lignes.get(c.batiment_id);
    l.total += 1;
    l[{ a_jour: 'a_jour', proche: 'proches', echu: 'echus' }[c.etat]] += 1;
    if (!c.dernier_passage) l.sans_resultat += 1;
    else if (c.dernier_passage.resultat === 'non_conforme') l.non_conformes += 1;
    l.remarques_ouvertes += c.remarques_ouvertes;
    l.remarques_en_retard += retards.get(c.id) || 0;
    if (!c.reference_validee) l.references_a_valider += 1;
    if (!l.prochaine_echeance || c.prochaine_echeance < l.prochaine_echeance) l.prochaine_echeance = c.prochaine_echeance;
  }
  const toutes = [...lignes.values()].filter((l) => l.is_active || l.total)
    .map((l) => ({ ...l, a_traiter: !l.total || l.echus || l.non_conformes || l.remarques_ouvertes ? 1 : 0 }));
  const retenues = toutes.filter((l) => aTraiter === undefined || l.a_traiter === aTraiter);
  return { etabli_le: jourBruxelles(), lignes: retenues,
    totaux: { batiments: retenues.filter((l) => l.batiment_id).length, sans_controle: retenues.filter((l) => !l.total).length,
      ...Object.fromEntries(COMPTES.map((k) => [k, retenues.reduce((n, l) => n + l[k], 0)])) } };
}

/* ---------- Alertes (règle 10) ---------- */

/** Alertes dues au moment donné ; rend leur nombre. seuil 0 : échéance passée. */
function verifierEcheances(instant = maintenant()) {
  if (!estActif('controles')) return 0;
  const db = getDb();
  const aujourdhui = jourBruxelles(instant);
  const parEntite = new Map();
  let n = 0;
  for (const c of db.prepare(`SELECT ${COLUMNS} ${FROM} JOIN entites en ON en.id = c.entite_id WHERE c.is_active = 1 AND en.is_active = 1 ORDER BY c.id`).all()) {
    if (!c.lieu_actif || c.equipement_actif === 0) continue;
    if (!parEntite.has(c.entite_id)) parEntite.set(c.entite_id, delais(c.entite_id));
    const reste = joursEntre(aujourdhui, c.prochaine_echeance);
    const seuil = reste < 0 ? 0 : parEntite.get(c.entite_id).find((d) => reste <= d);
    if (seuil === undefined) continue;
    db.transaction(() => {
      if (!db.prepare('INSERT OR IGNORE INTO controle_alertes (controle_id, seuil, echeance) VALUES (?, ?, ?)').run(c.id, seuil, c.prochaine_echeance).changes) return;
      const nom = (l) => (c.equipement_code ? `${c.equipement_code} · ${c[`equipement_nom_${l}`]}` : `${c.lieu_code} · ${c[`lieu_nom_${l}`]}`);
      require('./avertir').avertir(db, { evenement: seuil === 0 ? 'controle.echu' : 'controle.proche', entiteId: c.entite_id, permission: 'controles:gerer', objet: 'controle',
        objetId: c.id, numero: c.reference, lien: `/controles?controle=${c.id}`, lieu: { fr: nom('fr'), nl: nom('nl') }, date: c.prochaine_echeance });
      n += 1;
    })();
  }
  return n;
}

module.exports = { ETATS, RESULTATS, list, get, create, update, resumeRetrait, deactivate, enregistrer, resumeAnnulation, annulerPassage, peutDeposer, deposer, fichier,
  listRemarques, conformite, lever, rouvrir, creerFiche, verifierEcheances };
