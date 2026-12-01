/**
 * Tâches d'une demande d'intervention, ou ordres de travail (version 0.20.0, étape 16, point 1 ; cahier des charges
 * CYC-03, GES-04 ; décision DV-160).
 *   1. Une demande porte zéro, une ou plusieurs tâches, numérotées dans la demande (rang 1, 2, 3…, jamais réutilisé).
 *      Chaque tâche a un titre (3 à 200 caractères), des consignes à l'ouvrier (2 000 au plus), un corps de métier
 *      (liste « corps_metier » de l'entité ; proposé par celui de la demande), une durée estimée (15 minutes à 7 jours,
 *      comme à la qualification) et un état : à faire, en cours, terminée, annulée (motif obligatoire,
 *      TACHE_MOTIF_REQUIS). L'affectation à un ouvrier, à plusieurs ou à une équipe vient au point 2 ; les heures
 *      réalisées, avec le pointage (étape 18).
 *   2. Droits : lecture « demandes:entite » (service technique) ; écriture « demandes:traiter » (gestionnaire,
 *      responsable). Cloison : la demande doit être de l'entité active (404 inconnue, 403 autre entité, SEC-01). Le
 *      demandeur ne lit jamais les tâches (travail interne au service).
 *   3. États de la demande où les tâches se modifient : reçue par le service et pas encore « Travaux terminés » (à
 *      qualifier, rouverte, qualifiée, planifiée, en cours, en attente, confiée à une entreprise) ; sinon 409
 *      TACHES_FIGEES. Après « Travaux terminés », on repasse la demande « En cours » (passage avec commentaire) pour
 *      rouvrir ou ajouter une tâche.
 *   4. Passages d'une tâche : à faire → en cours, terminée, annulée ; en cours → à faire, terminée, annulée ; terminée ou
 *      annulée → à faire (rouvrir). Tout autre passage : 409 TACHE_PASSAGE_INTERDIT. Annuler exige un motif (500
 *      caractères), gardé sur la tâche et jamais au journal (DV-116).
 *   5. Effet sur la demande, par la table des passages seulement (services/cycle.js, passageAuto) : une tâche qui démarre
 *      fait passer la demande « En cours » si le passage existe depuis son état (qualifiée, en attente…) ; quand la
 *      dernière tâche ouverte se termine ou s'annule et qu'au moins une tâche est terminée, la demande passe « Travaux
 *      terminés » si le passage existe (qualifiée, planifiée, en cours ; rouverte et en attente depuis la 0.21.3). Une demande
 *      sans tâche garde le passage manuel.
 *   6. « Travaux terminés » demandé à la main pendant qu'une tâche est à faire ou en cours : 409 TACHES_OUVERTES.
 *   6 bis. 0.21.3 (CYC-03, DV-181) : sur une demande « À qualifier », une tâche se crée et se prépare, mais ne démarre ni ne
 *      se termine (409 DEMANDE_A_QUALIFIER) ; « Rouverte » et « En attente » passent « Travaux terminés » comme « En cours ».
 *   7. Une demande qui se ferme (annulée, refusée, regroupée, refusée par le valideur) annule ses tâches encore
 *      ouvertes ; la tâche garde l'état de la demande qui l'a annulée (annulation_auto).
 *   8. Journal : création (titre en longueur seulement, corps de métier, durée), champs changés (changements(), sans
 *      les textes), passage d'une tâche (de, vers, motif donné 0 ou 1), annulations automatiques ; numéro de la demande
 *      et rang de la tâche à chaque ligne.
 *   9. Aucune suppression (CYC-05) : une tâche s'annule.
 *  10. Affectation (point 2 ; PLA-01, DV-161) : une tâche ouverte se confie à une équipe active de l'entité, ou à un à dix
 *      ouvriers (comptes actifs qui ont, dans l'entité, un rôle portant « interventions:realiser »), jamais aux deux à la
 *      fois (409 AFFECTATION_DOUBLE, OUVRIER_INVALIDE, EQUIPE_INVALIDE) ; date prévue et heure de début (heure de
 *      Bruxelles ; une heure demande une date, 409 HEURE_SANS_DATE) ; la durée estimée peut s'y préciser. Une date nouvelle
 *      n'est jamais dans le passé (409 DATE_PASSEE) ; une date déjà notée se garde. L'affectation envoyée remplace la
 *      précédente en entier ; tout vide la retire. Journal : champs changés, avec les identifiants (nommés à la lecture).
 *  11. Effet sur la demande (DV-161, qui remplace DV-118 pour « Planifiée ») : par la table des passages (via
 *      « affecter »), une demande « Qualifiée » dont une tâche ouverte a une date passe « Planifiée » ; une demande
 *      « Planifiée » dont plus aucune tâche ouverte n'a de date revient « Qualifiée ». Le demandeur lit la première date
 *      prévue des tâches ouvertes (intervention_prevue_le), jamais le nom des ouvriers.
 *  12. Suggestion d'affectation (point 3 ; PLA-02, DV-162) : pour une tâche et un jour (celui de la tâche, sinon
 *      aujourd'hui), les ouvriers de l'entité avec leur corps de métier, leurs compétences et leurs équipes ; disponible
 *      si le jour est travaillé pour eux : une équipe à horaire propre a un créneau ce jour-là (jours fériés et fermetures
 *      de l'entité sans effet, DV-28), ou l'ouvrier suit l'horaire de l'entité (sans équipe, ou une équipe qui le suit) et
 *      le jour est ouvré (horaire, jours fériés, congés, fermetures) ; charge planifiée : durées estimées des tâches
 *      ouvertes datées de ce jour qui lui sont confiées, directement ou par une de ses équipes (la tâche elle-même
 *      exclue). Ordre : même corps de métier que la tâche, disponible, charge croissante, nom. Filtre facultatif par
 *      compétence. Rien n'est écrit ; le gestionnaire choisit. Depuis la 0.21.0 (point 2, PLA-04) : une indisponibilité de
 *      la journée rend l'ouvrier non disponible ; une demi-journée est rendue (indisponible : 'matin' ou 'apres_midi')
 *      sans changer la disponibilité ; jamais le motif. Depuis la 0.21.0 (point 4, PLA-06), l'affectation rend aussi les
 *      conflits du jour (services/planning.js, règle 8), sans bloquer.
 *  13. Heures réelles (0.21.0, point 1 ; R5 de la recette de la 0.20.0, DV-164), en UTC : « Démarrer » note l'heure de
 *      début ; « Terminer » une tâche en cours note l'heure de fin (une tâche démarrée avant la 0.21.0 reste sans heure de
 *      début) ; « Terminer » une tâche à faire exige l'heure de début et l'heure de fin (debut, fin), pour un encodage après
 *      coup : fin après début (409 TACHE_FIN_AVANT_DEBUT), ni l'une ni l'autre dans le futur (409 TACHE_HEURE_FUTURE,
 *      une minute de tolérance pour l'horloge du poste), les deux ou aucune (409 TACHE_HEURES_REQUISES) ; debut et fin
 *      sont refusés pour tout autre passage (409 TACHE_HEURES_INUTILES). Remettre à faire une tâche en cours efface le
 *      début ; rouvrir une tâche terminée ou annulée efface les deux heures ; une annulation les garde. Lues par le service,
 *      l'API et le MCP (debut_reel, fin_reelle) ; nommées au journal du passage, jamais de texte libre. Base des heures
 *      réalisées de l'ouvrier (étape 18) et des statistiques (étape 36).
 *  14. Date prévue annoncée au demandeur et mention de son changement (0.21.0, point 5 ; SUI-03) : voir suivreDate().
 *  15. Interventions (0.22.0, étape 18, point 1 ; OUV-01, OUV-02, OUV-03, E-55, DV-209). Intervenant d'une tâche : l'ouvrier
 *      à qui elle est confiée, directement ou par une équipe dont il est membre (rôle portant « interventions:realiser »
 *      dans l'entité active) ; et le chef d'une équipe active (« equipes:diriger ») pour les tâches confiées à son équipe
 *      ou à un de ses membres. Le service technique (« demandes:entite ») lit toutes les tâches de l'entité.
 *      - GET /api/taches : vue « jour » (tâches du jour non annulées, et tâches en cours), « a_venir » (à faire, datées plus
 *        tard ou sans date), « en_retard » (à faire, datées avant aujourd'hui), « toutes » (ouvertes) ; jour de Bruxelles ;
 *        filtre ouvrier_id (soi-même, un membre de ses équipes pour le chef, tout ouvrier pour le service ; sinon 404).
 *      - GET /api/taches/:id/intervention : fiche limitée (OUV-02) : la tâche, la demande (numéro, priorité, danger,
 *        catégorie, lieu et sa photo, description, consignes, date souhaitée, créneau, pièces jointes du demandeur), le
 *        contact du demandeur (nom et adresse électronique) ; jamais le fil, les notes internes, le motif de la priorité,
 *        les autres tâches. Autre entité 403 ; tâche de l'entité qui ne lui revient pas 404.
 *      - Passage : l'intervenant démarre (en_cours) ou termine (terminee) une tâche qui lui revient, mêmes règles qu'au
 *        service (heures, « À qualifier », passages automatiques de la demande par la table des passages) ; ni
 *        annulation, ni retour à faire, ni réouverture, ni affectation (403). Le chef qui agit sur une tâche qui n'est pas
 *        la sienne est noté au journal « pour » les ouvriers ou l'équipe de la tâche (pour_ouvriers, pour_equipe_id).
 *  16. Pause, reprise et correction des heures (0.22.0, étape 18, point 2 ; OUV-03, DV-210). Par l'intervenant (règle 15)
 *      ou le service (« demandes:traiter ») :
 *      - Pause d'une tâche en cours (une pause ouverte à la fois, 409 TACHE_PAS_EN_COURS, TACHE_DEJA_EN_PAUSE) ; reprise
 *        (409 TACHE_PAS_EN_PAUSE). La tâche reste « en cours », dite « en pause » (en_pause). Terminer ou annuler ferme la
 *        pause ouverte ; remettre à faire ou rouvrir efface les pauses avec les heures. Temps travaillé (duree_travail_min)
 *        : de début à fin (ou maintenant pour une tâche en cours), pauses retirées.
 *      - Correction des heures réelles (début ; et fin d'une tâche terminée) : mêmes contrôles qu'au passage (fin après
 *        début, rien dans le futur), les pauses restent dans les heures (409 TACHE_PAUSE_HORS_HEURES) ; tâche en cours ou
 *        terminée seulement (409 TACHE_HEURES_ETAT). L'intervenant corrige le jour même seulement (jour de Bruxelles de la
 *        fin, ou du début d'une tâche en cours ; sinon 403 HEURES_JOUR_MEME) ; le service sans limite. Journal : heures
 *        avant et après, « pour » comme au passage. Les pauses ne se corrigent pas.
 *  17. Avis à l'ouvrier (0.22.0, étape 18, point 3 ; OUV-13, M-05) : à l'affectation, les personnes nouvelles (ouvriers,
 *      membres et chef de l'équipe) reçoivent « tâche confiée », celles qui ne l'ont plus « retirée », les autres
 *      « modifiée » quand la date ou l'heure change ; une tâche annulée, à la main ou par la fermeture de sa demande,
 *      prévient ses personnes. Cloche et courriel (services/avis.js, tache) ; jamais l'auteur de l'action.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { avecTrace } = require('./trace');
const listes = require('./listes-valeurs');
const { porteurs } = require('./equipes');

/** Jour à Bruxelles, « AAAA-MM-JJ ». */
const jourBruxelles = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(date);

const ETATS = ['a_faire', 'en_cours', 'terminee', 'annulee'];
const OUVERTS = ['a_faire', 'en_cours'];
/** Règle 3 : états de la demande où ses tâches se modifient. */
const DEMANDE_MODIFIABLE = ['a_qualifier', 'rouverte', 'qualifiee', 'planifiee', 'en_cours', 'en_attente', 'externe'];
/** Règle 4 : passages permis d'une tâche. */
const PASSAGES = {
  a_faire: ['en_cours', 'terminee', 'annulee'],
  en_cours: ['a_faire', 'terminee', 'annulee'],
  terminee: ['a_faire'],
  annulee: ['a_faire'],
};

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const versSql = (date) => date.toISOString().replace('T', ' ').slice(0, 19);

function entiteActive(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  return user.entiteId;
}
function lecteur(user) {
  entiteActive(user);
  if (!peut(user, 'demandes:entite')) throw new AppError(403, 'FORBIDDEN');
}

/** Règle 15 : tâches confiées à la personne, directement ou par une équipe dont elle est membre (constantes et « ? »). */
const A_LUI = `(t.id IN (SELECT tache_id FROM tache_ouvriers WHERE user_id = ?) OR t.equipe_id IN (SELECT equipe_id FROM equipe_membres WHERE user_id = ?))`;
/** Règle 15 : tâches des équipes actives que la personne dirige, ou de leurs membres. */
const DE_SES_EQUIPES = `(t.equipe_id IN (SELECT id FROM equipes WHERE chef_id = ? AND is_active = 1)
  OR t.id IN (SELECT o.tache_id FROM tache_ouvriers o JOIN equipe_membres m ON m.user_id = o.user_id JOIN equipes e ON e.id = m.equipe_id
    WHERE e.chef_id = ? AND e.is_active = 1))`;

/** Règle 15 : portée de la personne : null (service, toute l'entité) ou une clause ; 403 sans aucun droit. */
function portee(user) {
  entiteActive(user);
  if (peut(user, 'demandes:entite')) return null;
  if (!peut(user, 'interventions:realiser') && !peut(user, 'equipes:diriger')) throw new AppError(403, 'FORBIDDEN');
  const parts = [A_LUI];
  const params = [user.id, user.id];
  if (peut(user, 'equipes:diriger')) { parts.push(DE_SES_EQUIPES); params.push(user.id, user.id); }
  return { sql: `(${parts.join(' OR ')})`, params };
}

/** Règle 15 : la tâche est-elle confiée à la personne (directement ou par son équipe) ? */
function estALui(user, tacheId) {
  const sql = A_LUI;
  return !!getDb().prepare(`SELECT 1 FROM demande_taches t WHERE t.id = ? AND ${sql}`).get(tacheId, user.id, user.id);
}

/** Règle 15 : la tâche revient-elle à la personne (à elle, ou à une de ses équipes pour un chef) ? */
function intervenant(user, tacheId) {
  const p = portee(user);
  if (!p) return false;
  const { sql } = p;
  return !!getDb().prepare(`SELECT 1 FROM demande_taches t WHERE t.id = ? AND ${sql}`).get(tacheId, ...p.params);
}

/** Règle 15 : la personne intervient-elle sur une tâche non annulée de la demande (pièces jointes du demandeur) ? */
function intervientSur(user, demandeId) {
  let p;
  try { p = portee(user); } catch (e) { return false; }
  if (!p) return false;
  const { sql } = p;
  return !!getDb().prepare(`SELECT 1 FROM demande_taches t WHERE t.demande_id = ? AND t.etat <> 'annulee' AND ${sql}`).get(demandeId, ...p.params);
}
function gestion(user) {
  entiteActive(user);
  if (!peut(user, 'demandes:traiter')) throw new AppError(403, 'FORBIDDEN');
}

/**
 * Règles 15 et 16 : la personne agit-elle sur cette tâche, comme service (« demandes:traiter ») ou comme intervenant ?
 * Rend la tâche, sa demande, parIntervenant et le « pour » du journal. Service en lecture seule : 403 ; tâche de l'entité
 * qui ne revient pas à l'intervenant : 404 ; autre entité : 403.
 */
function controlerIntervenant(user, id) {
  entiteActive(user);
  const t = load(user, id);
  let parIntervenant = false;
  if (!peut(user, 'demandes:traiter')) {
    if (!intervenant(user, t.id)) throw new AppError(peut(user, 'demandes:entite') ? 403 : 404, peut(user, 'demandes:entite') ? 'FORBIDDEN' : 'NOT_FOUND');
    parIntervenant = true;
  }
  const d = demandeDe(user, t.demande_id);
  const pour = parIntervenant && !estALui(user, t.id)
    ? { pour_ouvriers: ouvriersDe(t.id).map((o) => o.id), ...(t.equipe_id ? { pour_equipe_id: t.equipe_id } : {}) } : {};
  return { t, d, parIntervenant, pour };
}

/** Demande de l'entité active (404, 403). */
function demandeDe(user, demandeId) {
  const d = getDb().prepare('SELECT id, entite_id, numero, etat, corps_metier_id FROM demandes WHERE id = ?').get(demandeId);
  if (!d) throw new AppError(404, 'NOT_FOUND');
  if (d.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  return d;
}
function modifiable(d) {
  if (!DEMANDE_MODIFIABLE.includes(d.etat)) throw new AppError(409, 'TACHES_FIGEES', { etat: d.etat });
}

const COLUMNS = `t.id, t.demande_id, t.entite_id, t.rang, t.titre, t.consignes, t.corps_metier_id, t.duree_estimee_min, t.etat,
  t.motif_annulation, t.annulation_auto, t.etat_depuis, t.debut_reel, t.fin_reelle, t.created_by, t.updated_by, t.created_at, t.updated_at,
  v.code AS corps_metier_code, v.libelle_fr AS corps_metier_libelle_fr, v.libelle_nl AS corps_metier_libelle_nl,
  t.equipe_id, t.date_prevue, t.heure_debut, q.code AS equipe_code, q.nom_fr AS equipe_nom_fr, q.nom_nl AS equipe_nom_nl`;
const FROM = 'FROM demande_taches t LEFT JOIN listes_valeurs v ON v.id = t.corps_metier_id LEFT JOIN equipes q ON q.id = t.equipe_id';

/** Ouvriers d'une tâche (règle 10), par nom. */
const ouvriersDe = (tacheId) => getDb().prepare(`SELECT u.id, u.first_name AS prenom, u.last_name AS nom FROM tache_ouvriers o
  JOIN users u ON u.id = o.user_id WHERE o.tache_id = ? ORDER BY u.last_name, u.first_name`).all(tacheId);

function fiche(user, t) {
  return { ...avecTrace(user, t), passages: PASSAGES[t.etat], ouvriers: ouvriersDe(t.id), ...temps(t) };
}

/** Règle 16 : pauses d'une tâche, par début. */
const pausesDe = (tacheId) => getDb().prepare('SELECT id, debut, fin FROM tache_pauses WHERE tache_id = ? ORDER BY debut, id').all(tacheId);
const instant = (sql) => new Date(`${sql.replace(' ', 'T')}Z`).getTime();

/** Règle 16 : pauses, en_pause et temps travaillé en minutes (null sans début, ou terminée sans fin). */
function temps(t, maintenant = new Date()) {
  const pauses = pausesDe(t.id);
  const enPause = t.etat === 'en_cours' && pauses.some((p) => !p.fin) ? 1 : 0;
  let duree = null;
  const fin = t.fin_reelle ? instant(t.fin_reelle) : (t.etat === 'en_cours' ? maintenant.getTime() : null);
  if (t.debut_reel && fin !== null) {
    const debut = instant(t.debut_reel);
    let ms = Math.max(0, fin - debut);
    for (const p of pauses) {
      const a = Math.max(debut, instant(p.debut));
      const b = Math.min(fin, p.fin ? instant(p.fin) : fin);
      if (b > a) ms -= b - a;
    }
    duree = Math.max(0, Math.round(ms / 60000));
  }
  return { pauses, en_pause: enPause, duree_travail_min: duree };
}

function load(user, id) {
  const t = getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE t.id = ?`).get(id);
  if (!t) throw new AppError(404, 'NOT_FOUND');
  if (t.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  return t;
}

/** Tâches d'une demande, par rang (lecture brute, sans contrôle : appelée par une fonction qui a contrôlé). */
const deDemande = (demandeId) => getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE t.demande_id = ? ORDER BY t.rang`).all(demandeId);

/** Résumé pour la fiche de la demande : nombre de tâches et nombre de tâches ouvertes. */
function compte(demandeId) {
  const r = getDb().prepare(`SELECT COUNT(*) AS total, SUM(CASE WHEN etat IN ('a_faire', 'en_cours') THEN 1 ELSE 0 END) AS ouvertes
    FROM demande_taches WHERE demande_id = ?`).get(demandeId);
  return { total: r.total, ouvertes: r.ouvertes || 0 };
}

function list(user, demandeId) {
  lecteur(user);
  demandeDe(user, demandeId);
  return deDemande(demandeId).map((t) => fiche(user, t));
}

function get(user, id) {
  lecteur(user);
  return fiche(user, load(user, id));
}

/** Corps de métier : valeur active de la liste de l'entité ; une valeur déjà portée reste admise désactivée. */
function controlerCorps(entiteId, id, actuel) {
  if (id === null || id === undefined) return;
  listes.assertUsable(entiteId, 'corps_metier', id, actuel);
}

function create(user, demandeId, data, channel = 'api') {
  gestion(user);
  const d = demandeDe(user, demandeId);
  modifiable(d);
  // Règle 1 : le corps de métier de la demande est proposé ; une valeur explicite (même null) l'emporte.
  const corps = data.corps_metier_id !== undefined ? data.corps_metier_id : d.corps_metier_id;
  controlerCorps(d.entite_id, corps);
  const db = getDb();
  const id = db.transaction(() => {
    const rang = (db.prepare('SELECT MAX(rang) AS m FROM demande_taches WHERE demande_id = ?').get(d.id).m || 0) + 1;
    const r = db.prepare(`INSERT INTO demande_taches (demande_id, entite_id, rang, titre, consignes, corps_metier_id, duree_estimee_min, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(d.id, d.entite_id, rang, data.titre, data.consignes || null, corps ?? null, data.duree_estimee_min ?? null, user.id, user.id);
    logAudit(user.id, 'tache.create', 'tache', r.lastInsertRowid, {
      numero: d.numero, rang, titre_longueur: data.titre.length, consignes_donnees: data.consignes ? 1 : 0,
      corps_metier_id: corps ?? null, duree_estimee_min: data.duree_estimee_min ?? null,
    }, channel, d.entite_id);
    return r.lastInsertRowid;
  })();
  return get(user, id);
}

function update(user, id, data, channel = 'api') {
  gestion(user);
  const t = load(user, id);
  const d = demandeDe(user, t.demande_id);
  modifiable(d);
  if (!OUVERTS.includes(t.etat)) throw new AppError(409, 'TACHE_FERMEE', { etat: t.etat });
  if (data.corps_metier_id !== undefined) controlerCorps(d.entite_id, data.corps_metier_id, t.corps_metier_id);
  const champs = {};
  for (const k of ['titre', 'consignes', 'corps_metier_id', 'duree_estimee_min']) {
    if (data[k] === undefined) continue;
    const v = data[k] === '' ? null : data[k];
    if (v !== t[k]) champs[k] = v;
  }
  if (!Object.keys(champs).length) return fiche(user, t);
  const db = getDb();
  db.transaction(() => {
    const sets = Object.keys(champs).map((k) => `${k} = ?`);
    db.prepare(`UPDATE demande_taches SET ${sets.join(', ')}, updated_by = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(...Object.values(champs), user.id, t.id);
    // Textes jamais au journal (DV-116) : on note qu'ils ont changé ; corps de métier et durée avec leurs valeurs.
    const details = { numero: d.numero, rang: t.rang };
    for (const k of Object.keys(champs)) {
      if (k === 'titre' || k === 'consignes') details[`${k}_modifie`] = 1;
      else { details.avant = { ...(details.avant || {}), [k]: t[k] }; details.apres = { ...(details.apres || {}), [k]: champs[k] }; }
    }
    logAudit(user.id, 'tache.update', 'tache', t.id, details, channel, d.entite_id);
  })();
  return get(user, id);
}

/** Règle 15 : passages permis à l'intervenant qui n'a pas « demandes:traiter ». */
const PASSAGES_INTERVENANT = ['en_cours', 'terminee'];

/** Contrôles d'un passage de tâche (règles 2 à 4 ; règle 15 pour l'intervenant), sans rien écrire. */
function controlerPassage(user, id, { etat, motif, debut, fin }) {
  const { t, d, parIntervenant, pour } = controlerIntervenant(user, id);
  if (parIntervenant && !PASSAGES_INTERVENANT.includes(etat)) throw new AppError(403, 'FORBIDDEN');
  modifiable(d);
  if (!(PASSAGES[t.etat] || []).includes(etat)) throw new AppError(409, 'TACHE_PASSAGE_INTERDIT', { de: t.etat, vers: etat });
  // 0.21.3 (M-01 de l'audit, CYC-03, DV-181) : la qualification vient avant les travaux.
  if (d.etat === 'a_qualifier' && (etat === 'en_cours' || etat === 'terminee')) throw new AppError(409, 'DEMANDE_A_QUALIFIER');
  const m = (motif || '').trim();
  if (etat === 'annulee' && !m) throw new AppError(409, 'TACHE_MOTIF_REQUIS');
  if (etat !== 'annulee' && m) throw new AppError(409, 'TACHE_MOTIF_INUTILE');
  return { t, d, motif: m || null, heures: controlerHeures(t, etat, debut, fin), parIntervenant, pour };
}

/** Règle 13 : heures saisies pour terminer une tâche à faire, rendues en UTC « AAAA-MM-JJ HH:MM:SS » ; null sinon. */
function controlerHeures(t, etat, debut, fin) {
  const saisie = debut !== undefined || fin !== undefined;
  if (!(t.etat === 'a_faire' && etat === 'terminee')) {
    if (saisie) throw new AppError(409, 'TACHE_HEURES_INUTILES');
    return null;
  }
  if (!debut || !fin) throw new AppError(409, 'TACHE_HEURES_REQUISES');
  const d0 = new Date(debut);
  const d1 = new Date(fin);
  if (Number.isNaN(d0.getTime()) || Number.isNaN(d1.getTime())) throw new AppError(409, 'TACHE_HEURES_REQUISES');
  if (d0.getTime() > Date.now() + 60000 || d1.getTime() > Date.now() + 60000) throw new AppError(409, 'TACHE_HEURE_FUTURE');
  if (d1.getTime() <= d0.getTime()) throw new AppError(409, 'TACHE_FIN_AVANT_DEBUT');
  return { debut: versSql(d0), fin: versSql(d1) };
}

/** Règle 13 : heures réelles après le passage. */
function heuresApres(t, etat, heures, maintenant) {
  if (heures) return { debut: heures.debut, fin: heures.fin };
  if (etat === 'en_cours') return { debut: maintenant, fin: null };
  if (etat === 'terminee') return { debut: t.debut_reel, fin: maintenant };
  if (etat === 'a_faire') return { debut: null, fin: null };
  return { debut: t.debut_reel, fin: t.fin_reelle };
}

/** Effet d'un passage, sans l'écrire : première étape de l'annulation par le MCP (API-06). */
function decrirePassage(user, id, data) {
  const { t, d, heures } = controlerPassage(user, id, data);
  const restantes = deDemande(d.id).filter((x) => x.id !== t.id && OUVERTS.includes(x.etat)).length;
  return { action: 'change_etat_tache', demande: { id: d.id, numero: d.numero }, tache: { id: t.id, rang: t.rang }, de: t.etat, vers: data.etat,
    motif: data.motif ? 1 : 0, ...(heures ? { debut_reel: heures.debut, fin_reelle: heures.fin } : {}),
    taches_encore_ouvertes: OUVERTS.includes(data.etat) ? restantes + 1 : restantes };
}

/**
 * Passage d'une tâche (règle 4) et son effet sur la demande (règle 5), dans une seule transaction. Rend la tâche à jour
 * et l'état de la demande après le passage.
 */
function passer(user, id, data, channel = 'api') {
  // Règle 15 : le chef qui agit sur une tâche qui n'est pas la sienne agit « pour » ses ouvriers ou son équipe (pour).
  const { t, d, motif, heures, parIntervenant, pour } = controlerPassage(user, id, data);
  const opts = { parIntervenant };
  const db = getDb();
  const maintenant = versSql(new Date());
  const h = heuresApres(t, data.etat, heures, maintenant);
  let demandeVers = null;
  db.transaction(() => {
    db.prepare(`UPDATE demande_taches SET etat = ?, etat_depuis = ?, motif_annulation = ?, annulation_auto = NULL, debut_reel = ?, fin_reelle = ?,
      updated_by = ?, updated_at = ? WHERE id = ?`)
      .run(data.etat, maintenant, data.etat === 'annulee' ? motif : null, h.debut, h.fin, user.id, maintenant, t.id);
    // Règle 16 : terminer ou annuler ferme la pause ouverte ; remettre à faire ou rouvrir efface les pauses avec les heures.
    if (data.etat === 'a_faire') db.prepare('DELETE FROM tache_pauses WHERE tache_id = ?').run(t.id);
    else db.prepare('UPDATE tache_pauses SET fin = ? WHERE tache_id = ? AND fin IS NULL').run(maintenant, t.id);
    // Règle 17 (0.22.0) : une tâche annulée à la main prévient ses personnes.
    if (data.etat === 'annulee') avisAnnulation(db, t, d.id, user.id);
    // Règle 13 : heures nommées au journal quand le passage les note (démarrer, terminer).
    const notees = data.etat === 'en_cours' ? { debut_reel: h.debut } : data.etat === 'terminee' ? { debut_reel: h.debut, fin_reelle: h.fin } : {};
    logAudit(user.id, 'tache.etat', 'tache', t.id, { numero: d.numero, rang: t.rang, de: t.etat, vers: data.etat, motif_donne: motif ? 1 : 0, ...notees, ...pour }, channel, d.entite_id);
    const cycle = require('./cycle');
    if (data.etat === 'en_cours') demandeVers = cycle.passageAuto(db, user, d.id, 'en_cours', channel, opts);
    else if (!OUVERTS.includes(data.etat)) {
      const toutes = db.prepare('SELECT etat FROM demande_taches WHERE demande_id = ?').all(d.id).map((x) => x.etat);
      if (!toutes.some((e) => OUVERTS.includes(e)) && toutes.includes('terminee')) demandeVers = cycle.passageAuto(db, user, d.id, 'terminee', channel, opts);
    }
    // Règle 11 : une tâche fermée ou rouverte change les dates des tâches ouvertes.
    if (!demandeVers) demandeVers = replanifier(db, user, d.id, channel, opts);
    suivreDate(db, user, d.id, channel);
  })();
  const etat = getDb().prepare('SELECT etat FROM demandes WHERE id = ?').get(d.id).etat;
  const tache = parIntervenant ? intervention(user, id).tache : get(user, id);
  return { ...tache, demande_etat: etat, demande_passage_auto: demandeVers };
}

/**
 * Règle 11 : « Planifiée » si une tâche ouverte a une date, retour à « Qualifiée » sinon, par la table des passages ;
 * dans la transaction de l'appelant. Rend l'état d'arrivée ou null.
 */
function replanifier(db, user, demandeId, channel, { parIntervenant = false } = {}) {
  const datee = db.prepare(`SELECT 1 FROM demande_taches WHERE demande_id = ? AND etat IN ('a_faire', 'en_cours') AND date_prevue IS NOT NULL`).get(demandeId);
  const cycle = require('./cycle');
  return datee ? cycle.passageAuto(db, user, demandeId, 'planifiee', channel, { parIntervenant })
    : cycle.passageAuto(db, user, demandeId, 'qualifiee', channel, { seulementDepuis: 'planifiee', parIntervenant });
}

/**
 * Règle 14 (0.21.0, point 5 ; SUI-03) : la date prévue lue par le demandeur (première date des tâches ouvertes) est
 * gardée sur la demande (date_prevue_connue). Quand une date déjà annoncée change, la demande garde la date d'avant et
 * le moment du changement, le journal le note (sans texte) et le demandeur, le bénéficiaire et les personnes qui suivent
 * reçoivent l'avis « demande.date_prevue » (cloche et courriel, jamais le nom des ouvriers). La première date passe par
 * l'avis « Planifiée » ; une date retirée efface la mention (la demande revient « Qualifiée », avec son avis).
 * Dans la transaction de l'appelant (passage d'une tâche, affectation).
 */
function suivreDate(db, user, demandeId, channel) {
  const d = db.prepare('SELECT id, numero, entite_id, date_prevue_connue FROM demandes WHERE id = ?').get(demandeId);
  const nouvelle = interventionPrevue(demandeId);
  const ancienne = d.date_prevue_connue || null;
  if (nouvelle === ancienne) return null;
  if (ancienne && nouvelle) {
    db.prepare(`UPDATE demandes SET date_prevue_connue = ?, date_prevue_avant = ?, date_prevue_modifiee_le = ? WHERE id = ?`)
      .run(nouvelle, ancienne, versSql(new Date()), d.id);
    logAudit(user.id, 'demande.date_prevue', 'demande', d.id, { numero: d.numero, avant: { date_prevue: ancienne }, apres: { date_prevue: nouvelle } }, channel, d.entite_id);
    require('./avis').datePrevue(db, { demandeId: d.id, auteurId: user.id });
    return 'modifiee';
  }
  db.prepare('UPDATE demandes SET date_prevue_connue = ?, date_prevue_avant = NULL, date_prevue_modifiee_le = NULL WHERE id = ?').run(nouvelle, d.id);
  return nouvelle ? 'fixee' : 'retiree';
}

/** Première date prévue des tâches ouvertes (lue par le demandeur, règle 11), ou null. */
const interventionPrevue = (demandeId) => getDb().prepare(`SELECT MIN(date_prevue) AS d FROM demande_taches WHERE demande_id = ?
  AND etat IN ('a_faire', 'en_cours') AND date_prevue IS NOT NULL`).get(demandeId).d || null;

/** Affectation d'une tâche (règles 10 et 11). data : ouvriers, equipe_id, date_prevue, heure_debut, duree_estimee_min. */
function affecter(user, id, data, channel = 'api') {
  gestion(user);
  const t = load(user, id);
  const d = demandeDe(user, t.demande_id);
  modifiable(d);
  if (!OUVERTS.includes(t.etat)) throw new AppError(409, 'TACHE_FERMEE', { etat: t.etat });
  const ouvriers = [...new Set(data.ouvriers || [])];
  const equipe = data.equipe_id ?? null;
  if (ouvriers.length && equipe) throw new AppError(409, 'AFFECTATION_DOUBLE');
  const admis = porteurs(d.entite_id, 'interventions:realiser');
  const fautif = ouvriers.find((o) => !admis.has(o));
  if (fautif) throw new AppError(409, 'OUVRIER_INVALIDE', { user_id: fautif });
  if (equipe && !getDb().prepare('SELECT 1 FROM equipes WHERE id = ? AND entite_id = ? AND is_active = 1').get(equipe, d.entite_id)) {
    throw new AppError(409, 'EQUIPE_INVALIDE', { equipe_id: equipe });
  }
  const date = data.date_prevue ?? null;
  const heure = data.heure_debut ?? null;
  if (heure && !date) throw new AppError(409, 'HEURE_SANS_DATE');
  if (date && date !== t.date_prevue && date < jourBruxelles()) throw new AppError(409, 'DATE_PASSEE', { date_prevue: date });
  const duree = data.duree_estimee_min === undefined ? t.duree_estimee_min : data.duree_estimee_min;
  const avantOuvriers = getDb().prepare('SELECT user_id FROM tache_ouvriers WHERE tache_id = ? ORDER BY user_id').all(t.id).map((x) => x.user_id);
  const apresOuvriers = [...ouvriers].sort((a, b) => a - b);
  const avant = { ouvriers: avantOuvriers, equipe_id: t.equipe_id, date_prevue: t.date_prevue, heure_debut: t.heure_debut, duree_estimee_min: t.duree_estimee_min };
  const apres = { ouvriers: apresOuvriers, equipe_id: equipe, date_prevue: date, heure_debut: heure, duree_estimee_min: duree ?? null };
  const changes = Object.keys(avant).filter((k) => JSON.stringify(avant[k]) !== JSON.stringify(apres[k]));
  if (!changes.length) return { ...fiche(user, t), demande_etat: d.etat, demande_passage_auto: null, conflits: require('./planning').conflitsAffectation(d.entite_id, fiche(user, t)) };
  const db = getDb();
  let demandeVers = null;
  db.transaction(() => {
    db.prepare(`UPDATE demande_taches SET equipe_id = ?, date_prevue = ?, heure_debut = ?, duree_estimee_min = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(equipe, date, heure, duree ?? null, user.id, t.id);
    db.prepare('DELETE FROM tache_ouvriers WHERE tache_id = ?').run(t.id);
    for (const o of apresOuvriers) db.prepare('INSERT INTO tache_ouvriers (tache_id, user_id, created_by) VALUES (?, ?, ?)').run(t.id, o, user.id);
    logAudit(user.id, 'tache.affecter', 'tache', t.id, {
      numero: d.numero, rang: t.rang,
      avant: Object.fromEntries(changes.map((k) => [k, avant[k]])), apres: Object.fromEntries(changes.map((k) => [k, apres[k]])),
    }, channel, d.entite_id);
    demandeVers = replanifier(db, user, d.id, channel);
    suivreDate(db, user, d.id, channel);
    // Règle 17 (0.22.0, OUV-13) : confiée aux personnes nouvelles, retirée à celles qui ne l'ont plus, modifiée pour les
    // autres quand la date ou l'heure change.
    const avantP = personnesDe(db, { ouvriers: avantOuvriers, equipeId: t.equipe_id });
    const apresP = personnesDe(db, { ouvriers: apresOuvriers, equipeId: equipe });
    const quandChange = changes.includes('date_prevue') || changes.includes('heure_debut');
    const destinataires = [
      ...[...apresP].filter((u) => !avantP.has(u)).map((userId) => ({ userId, variante: 'defaut' })),
      ...[...avantP].filter((u) => !apresP.has(u)).map((userId) => ({ userId, variante: 'retiree' })),
      ...(quandChange ? [...apresP].filter((u) => avantP.has(u)).map((userId) => ({ userId, variante: 'modifiee' })) : []),
    ];
    require('./avis').tache(db, { demandeId: d.id, tacheId: t.id, date, heure, destinataires, auteurId: user.id });
  })();
  const etat = getDb().prepare('SELECT etat FROM demandes WHERE id = ?').get(d.id).etat;
  const apresTache = get(user, id);
  // 0.21.0 (point 4, PLA-06) : conflits du jour pour les personnes concernées, sans bloquer.
  return { ...apresTache, demande_etat: etat, demande_passage_auto: demandeVers, conflits: require('./planning').conflitsAffectation(d.entite_id, apresTache) };
}

/** Règle 12 : suggestion d'affectation pour une tâche (lecture seule). */
function suggestions(user, id, { date, competence_id: competence } = {}) {
  gestion(user);
  const t = load(user, id);
  demandeDe(user, t.demande_id);
  const jour = date || t.date_prevue || jourBruxelles();
  const entiteId = t.entite_id;
  const db = getDb();
  const ids = [...porteurs(entiteId, 'interventions:realiser')];
  const jourSemaine = ((new Date(`${jour}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  const entiteOuvre = require('./echeances').jourOuvre(entiteId, jour);
  const affectes = new Set(db.prepare('SELECT user_id FROM tache_ouvriers WHERE tache_id = ?').all(t.id).map((x) => x.user_id));
  const lignes = ids.map((uid) => {
    const u = db.prepare('SELECT id, first_name, last_name FROM users WHERE id = ?').get(uid);
    const corps = db.prepare(`SELECT v.id, v.code, v.libelle_fr, v.libelle_nl FROM ouvrier_profils p JOIN listes_valeurs v ON v.id = p.corps_metier_id
      WHERE p.user_id = ? AND p.entite_id = ?`).get(uid, entiteId) || null;
    const competences = db.prepare(`SELECT v.id, v.code, v.libelle_fr, v.libelle_nl FROM ouvrier_competences c JOIN listes_valeurs v ON v.id = c.valeur_id
      WHERE c.user_id = ? AND c.entite_id = ? ORDER BY v.ordre, v.libelle_fr`).all(uid, entiteId);
    const equipes = db.prepare(`SELECT q.id, q.code, q.nom_fr, q.nom_nl,
        (SELECT COUNT(*) FROM equipe_horaires h WHERE h.equipe_id = q.id) AS creneaux,
        (SELECT COUNT(*) FROM equipe_horaires h WHERE h.equipe_id = q.id AND h.jour = ?) AS creneau_du_jour
      FROM equipe_membres m JOIN equipes q ON q.id = m.equipe_id WHERE m.user_id = ? AND q.entite_id = ? AND q.is_active = 1 ORDER BY q.ordre, q.nom_fr`)
      .all(jourSemaine, uid, entiteId);
    const suitEntite = !equipes.length || equipes.some((q) => !q.creneaux);
    // 0.21.0 (point 2, PLA-04) : une indisponibilité de la journée rend l'ouvrier indisponible ; une demi-journée est dite.
    const indisponible = require('./indisponibilites').duJour(entiteId, uid, jour);
    const disponible = indisponible !== 'journee' && (equipes.some((q) => q.creneaux && q.creneau_du_jour) || (suitEntite && entiteOuvre));
    const charge = db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(t.duree_estimee_min), 0) AS minutes FROM demande_taches t
      WHERE t.entite_id = ? AND t.date_prevue = ? AND t.etat IN ('a_faire', 'en_cours') AND t.id <> ?
        AND (EXISTS (SELECT 1 FROM tache_ouvriers o WHERE o.tache_id = t.id AND o.user_id = ?)
          OR t.equipe_id IN (SELECT m.equipe_id FROM equipe_membres m WHERE m.user_id = ?))`).get(entiteId, jour, t.id, uid, uid);
    return {
      id: u.id, prenom: u.first_name, nom: u.last_name, corps_metier: corps, competences,
      equipes: equipes.map(({ id: qid, code, nom_fr: nf, nom_nl: nn }) => ({ id: qid, code, nom_fr: nf, nom_nl: nn })),
      meme_corps: t.corps_metier_id && corps && corps.id === t.corps_metier_id ? 1 : 0,
      disponible: disponible ? 1 : 0, indisponible, charge_min: charge.minutes, nb_taches: charge.n, deja_affecte: affectes.has(uid) ? 1 : 0,
    };
  }).filter((x) => !competence || x.competences.some((c) => c.id === competence));
  lignes.sort((a, b) => b.meme_corps - a.meme_corps || b.disponible - a.disponible || a.charge_min - b.charge_min
    || a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr'));
  return { tache: { id: t.id, rang: t.rang, corps_metier_id: t.corps_metier_id, duree_estimee_min: t.duree_estimee_min }, date: jour, jour_ouvre_entite: entiteOuvre ? 1 : 0, ouvriers: lignes };
}

/** Règle 6 : appelée par le passage manuel « Travaux terminés » (services/cycle.js). */
function assertToutesFinies(demandeId) {
  const { ouvertes } = compte(demandeId);
  if (ouvertes) throw new AppError(409, 'TACHES_OUVERTES', { ouvertes });
}

/** Règle 7 : appelée par cycle.ecrire() quand la demande se ferme, dans sa transaction. */
function annulerOuvertes(db, { demandeId, entiteId, userId, vers, channel = 'api' }) {
  const ouvertes = db.prepare(`SELECT id, rang, etat, equipe_id, date_prevue, heure_debut FROM demande_taches WHERE demande_id = ? AND etat IN ('a_faire', 'en_cours')`).all(demandeId);
  if (!ouvertes.length) return;
  const maintenant = versSql(new Date());
  const numero = db.prepare('SELECT numero FROM demandes WHERE id = ?').get(demandeId)?.numero;
  for (const t of ouvertes) {
    db.prepare(`UPDATE demande_taches SET etat = 'annulee', etat_depuis = ?, annulation_auto = ?, motif_annulation = NULL, updated_by = ?, updated_at = ? WHERE id = ?`)
      .run(maintenant, vers, userId || null, maintenant, t.id);
    logAudit(userId || null, 'tache.etat', 'tache', t.id, { numero, rang: t.rang, de: t.etat, vers: 'annulee', auto: vers }, channel, entiteId);
    // Règle 17 (0.22.0) : les personnes de la tâche apprennent son annulation.
    avisAnnulation(db, t, demandeId, userId || null);
  }
}

/**
 * Règle 17 (0.22.0, étape 18, point 3 ; OUV-13) : personnes concernées par une tâche : ses ouvriers, les membres et le chef
 * de son équipe (équipe active).
 */
function personnesDe(db, { ouvriers = [], equipeId = null }) {
  const ids = new Set(ouvriers);
  if (equipeId) {
    const e = db.prepare('SELECT chef_id, is_active FROM equipes WHERE id = ?').get(equipeId);
    if (e && e.is_active) {
      if (e.chef_id) ids.add(e.chef_id);
      for (const r of db.prepare('SELECT user_id FROM equipe_membres WHERE equipe_id = ?').all(equipeId)) ids.add(r.user_id);
    }
  }
  return ids;
}

/** Règle 17 : avis aux personnes d'une tâche annulée (à la main ou par la fermeture de sa demande). */
function avisAnnulation(db, t, demandeId, auteurId) {
  const ouvriers = db.prepare('SELECT user_id FROM tache_ouvriers WHERE tache_id = ?').all(t.id).map((x) => x.user_id);
  const qui = personnesDe(db, { ouvriers, equipeId: t.equipe_id });
  require('./avis').tache(db, { demandeId, tacheId: t.id, date: t.date_prevue, heure: t.heure_debut, auteurId,
    destinataires: [...qui].map((userId) => ({ userId, variante: 'annulee' })) });
}

/** Règle 16 : réponse après une action, au format de la personne (fiche d'intervention ou fiche du service). */
const reponse = (user, id, parIntervenant) => (parIntervenant ? intervention(user, id).tache : get(user, id));

/** Règle 16 : pause d'une tâche en cours. */
function pause(user, id, channel = 'api') {
  const { t, d, parIntervenant, pour } = controlerIntervenant(user, id);
  modifiable(d);
  if (t.etat !== 'en_cours') throw new AppError(409, 'TACHE_PAS_EN_COURS', { etat: t.etat });
  const db = getDb();
  if (db.prepare('SELECT 1 FROM tache_pauses WHERE tache_id = ? AND fin IS NULL').get(t.id)) throw new AppError(409, 'TACHE_DEJA_EN_PAUSE');
  db.transaction(() => {
    db.prepare('INSERT INTO tache_pauses (tache_id, debut, created_by) VALUES (?, ?, ?)').run(t.id, versSql(new Date()), user.id);
    logAudit(user.id, 'tache.pause', 'tache', t.id, { numero: d.numero, rang: t.rang, ...pour }, channel, d.entite_id);
  })();
  return reponse(user, id, parIntervenant);
}

/** Règle 16 : reprise après une pause. */
function reprendre(user, id, channel = 'api') {
  const { t, d, parIntervenant, pour } = controlerIntervenant(user, id);
  modifiable(d);
  const db = getDb();
  const p = db.prepare('SELECT id FROM tache_pauses WHERE tache_id = ? AND fin IS NULL').get(t.id);
  if (t.etat !== 'en_cours' || !p) throw new AppError(409, 'TACHE_PAS_EN_PAUSE');
  db.transaction(() => {
    db.prepare('UPDATE tache_pauses SET fin = ? WHERE id = ?').run(versSql(new Date()), p.id);
    logAudit(user.id, 'tache.reprise', 'tache', t.id, { numero: d.numero, rang: t.rang, ...pour }, channel, d.entite_id);
  })();
  return reponse(user, id, parIntervenant);
}

/** Règle 16 : correction des heures réelles (début ; fin d'une tâche terminée). */
function corrigerHeures(user, id, { debut, fin }, channel = 'api') {
  const { t, d, parIntervenant, pour } = controlerIntervenant(user, id);
  if (!['en_cours', 'terminee'].includes(t.etat)) throw new AppError(409, 'TACHE_HEURES_ETAT', { etat: t.etat });
  if (t.etat === 'en_cours' && fin !== undefined) throw new AppError(409, 'TACHE_HEURES_INUTILES');
  if (parIntervenant) {
    const reference = t.etat === 'terminee' ? t.fin_reelle : t.debut_reel;
    if (!reference || jourBruxelles(new Date(instant(reference))) !== jourBruxelles()) throw new AppError(403, 'HEURES_JOUR_MEME');
  }
  const lire = (v) => {
    const x = new Date(v);
    if (Number.isNaN(x.getTime())) throw new AppError(409, 'TACHE_HEURES_REQUISES');
    return x;
  };
  const nDebut = debut !== undefined ? lire(debut) : (t.debut_reel ? new Date(instant(t.debut_reel)) : null);
  const nFin = t.etat === 'terminee' ? (fin !== undefined ? lire(fin) : (t.fin_reelle ? new Date(instant(t.fin_reelle)) : null)) : null;
  if (!nDebut || (t.etat === 'terminee' && !nFin)) throw new AppError(409, 'TACHE_HEURES_REQUISES');
  const limite = Date.now() + 60000;
  if (nDebut.getTime() > limite || (nFin && nFin.getTime() > limite)) throw new AppError(409, 'TACHE_HEURE_FUTURE');
  if (nFin && nFin.getTime() <= nDebut.getTime()) throw new AppError(409, 'TACHE_FIN_AVANT_DEBUT');
  const borneFin = nFin ? nFin.getTime() : Date.now() + 60000;
  for (const p of pausesDe(t.id)) {
    if (instant(p.debut) < nDebut.getTime() || (p.fin ? instant(p.fin) : Date.now()) > borneFin) throw new AppError(409, 'TACHE_PAUSE_HORS_HEURES');
  }
  const apres = { debut_reel: versSql(nDebut), ...(t.etat === 'terminee' ? { fin_reelle: versSql(nFin) } : {}) };
  const avant = { debut_reel: t.debut_reel, ...(t.etat === 'terminee' ? { fin_reelle: t.fin_reelle } : {}) };
  const av = {};
  const ap = {};
  for (const k of Object.keys(apres)) if (apres[k] !== avant[k]) { av[k] = avant[k]; ap[k] = apres[k]; }
  if (!Object.keys(ap).length) return reponse(user, id, parIntervenant);
  const db = getDb();
  db.transaction(() => {
    db.prepare(`UPDATE demande_taches SET debut_reel = ?, fin_reelle = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(apres.debut_reel, t.etat === 'terminee' ? apres.fin_reelle : t.fin_reelle, user.id, t.id);
    logAudit(user.id, 'tache.heures', 'tache', t.id, { numero: d.numero, rang: t.rang, avant: av, apres: ap, ...pour }, channel, d.entite_id);
  })();
  return reponse(user, id, parIntervenant);
}

/** Règle 15 : colonnes de la demande et du lieu pour la liste des interventions (constantes). */
const LIST_COLUMNS = `d.numero AS demande_numero, d.etat AS demande_etat, d.priorite, d.danger, d.lieu_id,
  l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl,
  c.libelle_fr AS categorie_libelle_fr, c.libelle_nl AS categorie_libelle_nl`;
const VUES = ['jour', 'a_venir', 'en_retard', 'toutes'];

/** Règle 15 : clause de la vue (constantes et « ? »), et son ordre. */
function vueClause(vue, aujourdhui) {
  if (vue === 'jour') {
    return { sql: "((t.date_prevue = ? AND t.etat IN ('a_faire', 'en_cours', 'terminee')) OR t.etat = 'en_cours')", params: [aujourdhui],
      ordre: "CASE t.etat WHEN 'en_cours' THEN 0 WHEN 'a_faire' THEN 1 ELSE 2 END, t.heure_debut IS NULL, t.heure_debut" };
  }
  if (vue === 'en_retard') return { sql: "t.etat = 'a_faire' AND t.date_prevue < ?", params: [aujourdhui], ordre: 't.date_prevue, t.heure_debut IS NULL, t.heure_debut' };
  if (vue === 'a_venir') {
    return { sql: "t.etat = 'a_faire' AND (t.date_prevue > ? OR t.date_prevue IS NULL)", params: [aujourdhui],
      ordre: 't.date_prevue IS NULL, t.date_prevue, t.heure_debut IS NULL, t.heure_debut' };
  }
  return { sql: "t.etat IN ('a_faire', 'en_cours')", params: [], ordre: 't.date_prevue IS NULL, t.date_prevue, t.heure_debut IS NULL, t.heure_debut' };
}

/** Règle 15 : l'ouvrier demandé est-il visible par la personne ? Sinon 404. */
function controlerOuvrier(user, ouvrierId) {
  if (peut(user, 'demandes:entite') || ouvrierId === user.id) return;
  const membre = peut(user, 'equipes:diriger') && getDb().prepare(`SELECT 1 FROM equipe_membres m JOIN equipes e ON e.id = m.equipe_id
    WHERE m.user_id = ? AND e.chef_id = ? AND e.is_active = 1 AND e.entite_id = ?`).get(ouvrierId, user.id, user.entiteId);
  if (!membre) throw new AppError(404, 'NOT_FOUND');
}

/** Actions que la personne peut faire sur une tâche, pour l'écran (règle 15). */
function actionsDe(user, t, demandeEtat) {
  const permis = peut(user, 'demandes:traiter') ? PASSAGES[t.etat] || [] : (PASSAGES[t.etat] || []).filter((e) => PASSAGES_INTERVENANT.includes(e));
  if (!DEMANDE_MODIFIABLE.includes(demandeEtat)) return [];
  if (demandeEtat === 'a_qualifier') return permis.filter((e) => e !== 'en_cours' && e !== 'terminee');
  return permis;
}

/** Règle 15 : interventions de la personne (GET /api/taches, E-55). */
function listInterventions(user, { vue = 'jour', ouvrier_id: ouvrierId, limit = 50, offset = 0 } = {}) {
  const p = portee(user);
  if (!VUES.includes(vue)) throw new AppError(400, 'VALIDATION');
  const entiteId = user.entiteId;
  const where = ['t.entite_id = ?'];
  const params = [entiteId];
  if (p) { where.push(p.sql); params.push(...p.params); }
  if (ouvrierId) {
    controlerOuvrier(user, ouvrierId);
    where.push(A_LUI);
    params.push(ouvrierId, ouvrierId);
  }
  const v = vueClause(vue, jourBruxelles());
  where.push(v.sql);
  params.push(...v.params);
  const db = getDb();
  const base = `WHERE ${where.join(' AND ')}`;
  const sql = base;
  const total = db.prepare(`SELECT COUNT(*) AS n FROM demande_taches t ${sql}`).get(...params).n;
  const clause = `${base} ORDER BY ${v.ordre}, d.priorite IS NULL, d.priorite, d.numero, t.rang LIMIT ? OFFSET ?`;
  const rows = db.prepare(`SELECT ${COLUMNS}, ${LIST_COLUMNS} ${FROM} JOIN demandes d ON d.id = t.demande_id
    LEFT JOIN lieux l ON l.id = d.lieu_id LEFT JOIN categories c ON c.id = d.categorie_id ${clause}`).all(...params, limit, offset);
  const demandes = require('./demandes');
  const cache = new Map();
  const out = rows.map((t) => ({
    id: t.id, demande_id: t.demande_id, demande_numero: t.demande_numero, demande_etat: t.demande_etat, rang: t.rang, titre: t.titre,
    etat: t.etat, date_prevue: t.date_prevue, heure_debut: t.heure_debut, duree_estimee_min: t.duree_estimee_min,
    debut_reel: t.debut_reel, fin_reelle: t.fin_reelle, priorite: t.priorite, danger: t.danger,
    categorie_libelle_fr: t.categorie_libelle_fr, categorie_libelle_nl: t.categorie_libelle_nl,
    lieu_chemin: t.lieu_id ? demandes.chemin(t.lieu_id, cache) : [],
    equipe_id: t.equipe_id, equipe_nom_fr: t.equipe_nom_fr, equipe_nom_nl: t.equipe_nom_nl, ouvriers: ouvriersDe(t.id),
    a_moi: estALui(user, t.id) ? 1 : 0, actions: actionsDe(user, t, t.demande_etat),
    en_pause: temps(t).en_pause, duree_travail_min: temps(t).duree_travail_min,
  }));
  return { rows: out, pagination: { total, limit, offset }, vue, jour: jourBruxelles() };
}

/** Règle 15 : fiche d'intervention (OUV-02), lue par l'intervenant ou le service technique. */
function intervention(user, id) {
  entiteActive(user);
  const t = load(user, id);
  if (!peut(user, 'demandes:entite') && !intervenant(user, t.id)) {
    portee(user); // 403 sans aucun droit
    throw new AppError(404, 'NOT_FOUND');
  }
  const db = getDb();
  const d = db.prepare(`SELECT d.id, d.numero, d.etat, d.priorite, d.danger, d.lieu_id, d.description, d.consignes, d.date_souhaitee, d.creneau,
    d.demandeur_id, d.beneficiaire_id, d.beneficiaire_texte, c.libelle_fr AS categorie_libelle_fr, c.libelle_nl AS categorie_libelle_nl
    FROM demandes d LEFT JOIN categories c ON c.id = d.categorie_id WHERE d.id = ?`).get(t.demande_id);
  const personne = (uid) => (uid ? db.prepare('SELECT id, first_name AS prenom, last_name AS nom, email, telephone FROM users WHERE id = ?').get(uid) || null : null);
  const demandes = require('./demandes');
  const chemin = d.lieu_id ? demandes.chemin(d.lieu_id) : [];
  const pieces = db.prepare(`SELECT id, nom, type, octets, created_at FROM pieces_jointes WHERE demande_id = ? AND message_id IS NULL AND attente_message = 0
    ORDER BY id`).all(d.id);
  return {
    tache: {
      id: t.id, rang: t.rang, titre: t.titre, consignes: t.consignes, duree_estimee_min: t.duree_estimee_min, etat: t.etat,
      date_prevue: t.date_prevue, heure_debut: t.heure_debut, debut_reel: t.debut_reel, fin_reelle: t.fin_reelle,
      corps_metier_libelle_fr: t.corps_metier_libelle_fr, corps_metier_libelle_nl: t.corps_metier_libelle_nl,
      equipe_id: t.equipe_id, equipe_nom_fr: t.equipe_nom_fr, equipe_nom_nl: t.equipe_nom_nl, ouvriers: ouvriersDe(t.id),
      a_moi: estALui(user, t.id) ? 1 : 0, actions: actionsDe(user, t, d.etat), ...temps(t),
    },
    demande: {
      id: d.id, numero: d.numero, etat: d.etat, priorite: d.priorite, danger: d.danger,
      categorie_libelle_fr: d.categorie_libelle_fr, categorie_libelle_nl: d.categorie_libelle_nl,
      description: d.description, consignes: d.consignes, date_souhaitee: d.date_souhaitee, creneau: d.creneau,
      lieu_chemin: chemin, photo_lieu: demandes.photoDuLieu(chemin), acces: require('./lieux').accesDuChemin(chemin), pieces,
      demandeur: personne(d.demandeur_id), beneficiaire: d.beneficiaire_id ? personne(d.beneficiaire_id) : (d.beneficiaire_texte ? { texte: d.beneficiaire_texte } : null),
    },
  };
}

module.exports = {
  ETATS, OUVERTS, PASSAGES, DEMANDE_MODIFIABLE, VUES, list, get, create, update, decrirePassage, passer, affecter, suggestions, interventionPrevue, deDemande, compte,
  assertToutesFinies, annulerOuvertes, listInterventions, intervention, intervientSur, pause, reprendre, corrigerHeures,
  // 0.22.0 (point 5 bis) : contrôles partagés avec services/photos-taches.js.
  controlerIntervenant, intervenant,
};
