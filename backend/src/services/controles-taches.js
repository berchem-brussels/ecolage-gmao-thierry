/**
 * Listes de contrôle d'une tâche (cahier des charges PRE-04 ; version 0.36.0, étapes 28 et 29, point 5).
 *   1. Les points sont copiés du plan préventif à la génération (services/preventif.js, table tache_controles) ; une tâche
 *      sans liste rend une liste vide, complète.
 *   2. Lecture : l'intervenant de la tâche et qui voit les demandes de l'entité (règle de l'intervention, services/taches.js) ;
 *      404 pour un ouvrier qui n'y intervient pas, 403 sans droit ou d'une autre entité.
 *   3. Un point est « répondu » quand il a sa réponse : case (coche 1 fait, 0 pas fait), mesure (valeur), conformité (conforme
 *      1 ou 0). Il est « non conforme » si la case dit « pas fait », la réponse « non conforme », ou la mesure sort des
 *      bornes (« hors_bornes »). Totaux : total, repondus, non_conformes, complete.
 *   4. Réponses (repondre) : l'intervenant ou le service (contrôle de l'intervenant de services/taches.js), tâche à faire ou
 *      en cours (sinon 409 TACHE_FERMEE), par lots partiels ; ordre inconnu : 409 CONTROLE_INCONNU ; réponse qui ne va pas
 *      avec le type du point : 409 CONTROLE_REPONSE ; null efface la réponse ; commentaire facultatif (500). Journal
 *      « tache.controles » : numéro, ordres touchés, nombre de réponses et de non-conformités, jamais le contenu. Une action
 *      renvoyée par le téléphone (X-Action-Id) n'est jamais appliquée deux fois (routes/actions-appareil.js).
 *   5. « Terminée » (services/taches.js, controlerPassage) : refusée tant qu'un point n'a pas de réponse (409
 *      CONTROLES_INCOMPLETS, avec les ordres manquants), pour l'intervenant comme pour le service.
 *   6. Fiche corrective (corrective) : d'un point non conforme seulement (sinon 409 CONTROLE_CONFORME), une seule par point
 *      (409 CONTROLE_CORRECTIVE_EXISTE) ; c'est un signalement depuis la tâche (taches.signaler : demandeur, droits, fiche
 *      qualifiée d'office selon le paramètre de l'entité) au lieu et dans la catégorie de la fiche préventive ; sa
 *      description cite le point, la mesure et son unité, le commentaire, le plan et la fiche ; le point garde son lien.
 * Le MCP lit, répond et crée la fiche corrective par les mêmes fonctions.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { maintenant } = require('../horloge');

const versSql = (date) => date.toISOString().replace('T', ' ').slice(0, 19);
const FERMEES = ['terminee', 'annulee'];
const CHAMP = { case: 'coche', mesure: 'valeur', conformite: 'conforme' };

/** Règle 3. */
function etatPoint(p) {
  const repondu = p[CHAMP[p.type]] !== null && p[CHAMP[p.type]] !== undefined;
  const horsBornes = p.type === 'mesure' && repondu && ((p.valeur_min !== null && p.valeur < p.valeur_min) || (p.valeur_max !== null && p.valeur > p.valeur_max));
  const nonConforme = repondu && ((p.type === 'case' && p.coche === 0) || (p.type === 'conformite' && p.conforme === 0) || horsBornes);
  return { ...p, repondu, hors_bornes: horsBornes, non_conforme: nonConforme };
}

function pointsDe(tacheId) {
  return getDb().prepare(`SELECT c.id, c.ordre, c.libelle, c.type, c.unite, c.valeur_min, c.valeur_max, c.coche, c.valeur, c.conforme, c.commentaire,
    c.repondu_par, c.repondu_le, c.demande_corrective_id, d.numero AS demande_corrective_numero
    FROM tache_controles c LEFT JOIN demandes d ON d.id = c.demande_corrective_id WHERE c.tache_id = ? ORDER BY c.ordre`).all(tacheId).map(etatPoint);
}

function bilan(tacheId) {
  const points = pointsDe(tacheId);
  const repondus = points.filter((p) => p.repondu).length;
  return { points, total: points.length, repondus, non_conformes: points.filter((p) => p.non_conforme).length, complete: repondus === points.length };
}

/** Règle 2 : même accès que l'intervention. */
function lire(user, tacheId) {
  require('./taches').intervention(user, tacheId);
  return bilan(tacheId);
}

/** Règle 5 : ordres sans réponse ; [] quand la liste est complète ou absente. */
function manquants(tacheId) {
  return pointsDe(tacheId).filter((p) => !p.repondu).map((p) => p.ordre);
}

/** Règle 4. */
function repondre(user, tacheId, { reponses }, channel = 'api') {
  const { t, d } = require('./taches').controlerIntervenant(user, tacheId);
  if (FERMEES.includes(t.etat)) throw new AppError(409, 'TACHE_FERMEE', { etat: t.etat });
  const points = new Map(pointsDe(tacheId).map((p) => [p.ordre, p]));
  const changements = reponses.map((r) => {
    const p = points.get(r.ordre);
    if (!p) throw new AppError(409, 'CONTROLE_INCONNU', { ordre: r.ordre });
    const champ = CHAMP[p.type];
    for (const autre of Object.values(CHAMP)) if (autre !== champ && r[autre] !== undefined) throw new AppError(409, 'CONTROLE_REPONSE', { ordre: r.ordre, type: p.type });
    const valeur = r[champ];
    if (valeur === undefined && r.commentaire === undefined) throw new AppError(409, 'CONTROLE_REPONSE', { ordre: r.ordre, type: p.type });
    const commentaire = r.commentaire === undefined ? p.commentaire : (typeof r.commentaire === 'string' && r.commentaire.trim() ? r.commentaire.trim().slice(0, 500) : null);
    return { p, champ, valeur: valeur === undefined ? p[champ] : valeur, commentaire };
  });
  const db = getDb();
  const quand = versSql(maintenant());
  db.transaction(() => {
    for (const c of changements) {
      const reponse = c.valeur !== null && c.valeur !== undefined;
      db.prepare(`UPDATE tache_controles SET coche = ?, valeur = ?, conforme = ?, commentaire = ?, repondu_par = ?, repondu_le = ? WHERE id = ?`).run(
        c.champ === 'coche' ? c.valeur : c.p.coche, c.champ === 'valeur' ? c.valeur : c.p.valeur, c.champ === 'conforme' ? c.valeur : c.p.conforme,
        c.commentaire, reponse ? user.id : null, reponse ? quand : null, c.p.id,
      );
    }
    const b = bilan(tacheId);
    logAudit(user.id, 'tache.controles', 'tache', tacheId, { numero: d.numero, ordres: changements.map((c) => c.p.ordre), repondus: b.repondus,
      non_conformes: b.non_conformes }, channel, d.entite_id);
  })();
  return bilan(tacheId);
}

const nombre = (v) => String(v).replace('.', ',');

/** Règle 6. */
function corrective(user, tacheId, ordre, channel = 'api') {
  const taches = require('./taches');
  const { t, d } = taches.controlerIntervenant(user, tacheId);
  const p = pointsDe(tacheId).find((x) => x.ordre === ordre);
  if (!p) throw new AppError(409, 'CONTROLE_INCONNU', { ordre });
  if (!p.non_conforme) throw new AppError(409, 'CONTROLE_CONFORME', { ordre });
  if (p.demande_corrective_id) throw new AppError(409, 'CONTROLE_CORRECTIVE_EXISTE', { numero: p.demande_corrective_numero });
  const db = getDb();
  const source = db.prepare('SELECT categorie_id, lieu_id, equipement_id FROM demandes WHERE id = ?').get(d.id);
  const plan = db.prepare(`SELECT p.reference FROM preventif_occurrences o JOIN plans_preventifs p ON p.id = o.plan_id WHERE o.tache_id = ?`).get(t.id);
  const lang = user.lang === 'nl' ? 'nl' : 'fr';
  const reponse = p.type === 'mesure' ? `${nombre(p.valeur)}${p.unite ? ` ${p.unite}` : ''}`
    : p.type === 'case' ? (lang === 'nl' ? 'niet gedaan' : 'pas fait') : (lang === 'nl' ? 'niet conform' : 'non conforme');
  const origine = [plan ? plan.reference : null, d.numero].filter(Boolean).join(lang === 'nl' ? ', fiche ' : ', fiche ');
  const description = (lang === 'nl'
    ? `Niet-conformiteit « ${p.libelle} » (${origine}): ${reponse}.${p.commentaire ? ` ${p.commentaire}` : ''}`
    : `Non-conformité « ${p.libelle} » (${origine}) : ${reponse}.${p.commentaire ? ` ${p.commentaire}` : ''}`).slice(0, 5000);
  const nouvelle = taches.signaler(user, tacheId, { description: description.length >= 10 ? description : `${description} …`, categorie_id: source.categorie_id,
    lieu_id: source.lieu_id }, channel);
  db.transaction(() => {
    if (source.equipement_id) db.prepare('UPDATE demandes SET equipement_id = COALESCE(equipement_id, ?) WHERE id = ?').run(source.equipement_id, nouvelle.id);
    db.prepare('UPDATE tache_controles SET demande_corrective_id = ? WHERE id = ?').run(nouvelle.id, p.id);
    logAudit(user.id, 'tache.controle_corrective', 'tache', tacheId, { numero: d.numero, ordre, demande_id: nouvelle.id, demande_numero: nouvelle.numero }, channel, d.entite_id);
  })();
  return { id: nouvelle.id, numero: nouvelle.numero, ordre };
}

module.exports = { lire, repondre, corrective, manquants, bilan };
