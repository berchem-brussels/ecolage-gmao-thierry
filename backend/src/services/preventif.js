/**
 * Plans préventifs (cahier des charges PRE-01, PRE-03 ; version 0.36.0, étapes 28 et 29, point 1).
 *   1. Cible : un bâtiment, un niveau ou un local actif de l'entité active (un site : 409 PREVENTIF_CIBLE, rien : idem), ou
 *      un équipement actif de l'entité (inactif : 409 EQUIPEMENT_INVALIDE) dont le lieu devient celui du plan ; un lieu
 *      donné avec l'équipement doit être le sien (409 PREVENTIF_EQUIPEMENT_LIEU). La cible ne change plus ensuite.
 *   2. Quoi : titre (3 à 200, comme une tâche), consignes (2000), catégorie précise et active de l'entité (règles de la
 *      catégorie d'une demande : DEMANDE_CATEGORIE_A_PRECISER, DEMANDE_CATEGORIE_INACTIVE), durée estimée (15 minutes à
 *      une semaine), priorité de la fiche générée (P3 par défaut).
 *   3. Qui : un corps de métier (valeur de la liste « corps_metier ») ou un prestataire actif de l'entité, l'un des deux,
 *      jamais les deux ni aucun (409 PREVENTIF_QUI ; prestataire inactif : 409 PRESTATAIRE_INVALIDE).
 *   4. Quand : fréquence en jours, semaines, mois ou années (1 à 999) ; déclenchement au calendrier, ou par un compteur
 *      d'heures (règle 18) ; prochaine échéance aujourd'hui (Bruxelles) ou plus
 *      tard, à la création et à chaque changement (409 PREVENTIF_ECHEANCE_PASSEE) ; génération de la fiche N jours avant
 *      (0 à 365, 14 par défaut) ; échéance suivante depuis la date prévue (défaut) ou la date de réalisation (PRE-03).
 *   5. Échéance suivante (echeanceSuivante) : jours et semaines ajoutés tels quels ; mois et années au même quantième,
 *      ramené au dernier jour du mois quand il n'existe pas (31 janvier + 1 mois = 28 ou 29 février).
 *   6. Liste de contrôle : 0 à 50 points ordonnés (libellé ; case, mesure ou conforme / non conforme) ; seule une mesure
 *      porte une unité et des bornes, la plus petite d'abord (409 PREVENTIF_POINT) ; remplacée en entier par « points ».
 *   7. États : actif, suspendu (aucune fiche générée), annulé par DELETE avec un motif ; rien ne s'efface. Un plan annulé
 *      ne se modifie plus (409 CANCELLED) ; « etat » actif ou suspendu le remet en route et efface le motif.
 *   8. Lecture : « preventif:gerer » ou « demandes:traiter » (service technique) ; écriture : « preventif:gerer » et
 *      module Préventif actif (rôle d'abord, module ensuite). Cloison : 403 d'une autre entité.
 *   9. Liste : sans les annulés, sauf filtre « etat=annule » ; filtre par lieu (ce lieu et tout ce qu'il contient),
 *      équipement, corps de métier, prestataire, catégorie, échéance au plus tard ; ordre échéance, référence.
 *  10. Journal : création (référence, cible, catégorie, qui, fréquence, échéance, nombre de points), champs changés (avant,
 *      après ; nombre de points avant et après), annulation (état quitté, motif), remise en route (référence, état).
 *  11. Génération (0.36.0, point 2 ; PRE-02, TEC-04) : au passage du contrôle des alertes (services/avis.js, toutes les 15
 *      minutes et au démarrage ; aucun minuteur de plus, E-53), chaque plan actif dont le jour de génération (échéance
 *      moins le délai) est atteint reçoit une fiche pour son échéance, une seule (preventif_occurrences, unique par plan et
 *      échéance). Module Préventif ou Demandes éteint : rien. Un plan en échec (lieu, catégorie, équipement retirés, aucun
 *      demandeur possible) est passé et le journal du conteneur le dit ; les autres continuent.
 *  12. Fiche : canal « preventif », registre de l'entité, lieu du plan et son équipement s'il est encore actif, catégorie,
 *      priorité du plan, au nom de l'auteur du plan (à défaut le dernier qui l'a modifié, puis une personne qui gère le
 *      préventif dans l'entité), description qui cite la référence, le titre et l'échéance. Elle passe aussitôt
 *      « Qualifiée » (prise en charge par le système : corps de métier, durée, consignes ; échéance à la fin du jour
 *      d'échéance), avec une tâche (titre, consignes, corps de métier, durée ; confiée au prestataire du plan, ce qui met la
 *      fiche « Confiée à une entreprise extérieure » ; le bon n'est pas envoyé). La liste de contrôle est copiée sur la tâche
 *      (tache_controles) : un plan modifié ensuite ne change pas les fiches déjà créées.
 *  13. Échéance suivante : base « prévue », elle avance à la création ; base « réalisation », quand la fiche passe
 *      « Travaux terminés » (ou « Clôturée » sans passer par là), depuis ce jour. Fiche annulée, refusée ou regroupée : le
 *      plan repart de l'échéance. Si l'échéance suivante est déjà passée (serveur arrêté, plan en retard), le plan saute à
 *      la première échéance qui ne l'est pas : une seule fiche pour les échéances manquées ; le nombre de sauts est au journal.
 *  14. « Créer la fiche maintenant » (genererMaintenant, preventif:gerer, module actif) : fiche de la prochaine échéance
 *      même avant le jour de génération ; plan suspendu (409 PREVENTIF_SUSPENDU), annulé (409 CANCELLED), fiche déjà
 *      créée pour cette échéance (409 PREVENTIF_DEJA_GENERE). « Lancer la génération » (lancer) : le passage de la règle 11
 *      pour l'entité active seulement ; rend le nombre et les numéros des fiches créées.
 *  15. Journal : plan_preventif.generation (référence, échéance, numéro, sauts, anticipée), canal « systeme » pour le
 *      passage, sinon celui de l'appel ; plan_preventif.avance (échéance d'avant et d'après, cause) pour les règles 13.
 *      La fiche d'un plan rend sa dernière fiche générée (derniere_fiche : numéro, état, échéance).
 *  16. Calendrier annuel (0.36.0, point 3 ; PRE-05) : une ligne par plan de l'entité qui a une fiche ou une échéance
 *      prévue dans l'année, regroupée par bâtiment (code, puis échéance, puis référence) ; douze mois ; dans chaque mois
 *      les fiches créées (type « fiche » : jour d'échéance, numéro, état, réalisée le) et, pour un plan actif, les échéances
 *      prévues (type « prevue ») calculées depuis la prochaine échéance (celle-ci exclue si sa fiche existe déjà) ; base
 *      « réalisation » : les échéances après la prochaine sont « estimées » (l'entretien supposé fait à l'échéance),
 *      toutes pour un plan à compteur (les heures peuvent l'avancer).
 *      Charge par mois : somme des durées estimées des entrées, et nombre d'entrées sans durée. Filtres bâtiment (ce lieu
 *      et ce qu'il contient) et corps de métier ; année obligatoire (2000 à 2100). Lecture : règle 8.
 *  17. Tableau de bord (GES-01, E-35) : compterProches(entité) = plans actifs dont l'échéance tombe d'ici 30 jours
 *      (aujourd'hui compris, échéances passées comprises) ; null quand le module est éteint.
 *  18. Compteur d'heures (0.37.0, étape 31 ; CPT-04, PRE-01) : « declencheur » compteur, compteur_id d'un compteur d'heures
 *      actif de l'entité (409 PREVENTIF_COMPTEUR), seuil_pas (toutes les N heures) et prochain_seuil (dernier index plus N par
 *      défaut ; toujours au-dessus du dernier index : 409 PREVENTIF_SEUIL). La fréquence reste un maximum : « toutes les 500 h,
 *      au plus tard tous les ans », au premier des deux termes. Seuil atteint par un relevé : la fiche se crée aussitôt
 *      (genererSeuil), ou au passage suivant, pour aujourd'hui ; l'échéance du plan est ramenée à ce jour. Une fiche de la même
 *      échéance ou du même seuil existe déjà : pas de seconde. Seuil suivant : base « prévue », le seuil plus N (au-delà de
 *      l'index) ; fiche née du calendrier, ou base « réalisation » quand le travail est fait : dernier index plus N. Relevé
 *      annulé (apresAnnulation) : le seuil qu'il avait fait avancer revient ; sa fiche annulée aussi : l'échéance d'avant revient. Module Compteurs éteint : le calendrier seul.
 * Le MCP lit, crée, modifie et annule (en deux temps), lance la génération, crée une fiche en avance et lit le calendrier,
 * par les mêmes fonctions.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { assertActif } = require('../modules');
const { maintenant } = require('../horloge');
const listes = require('./listes-valeurs');
const { categorieDeDemande } = require('./demandes');

const UNITES = ['jour', 'semaine', 'mois', 'annee'];
const TYPES_POINT = ['case', 'mesure', 'conformite'];
const CHAMPS = ['titre', 'consignes', 'categorie_id', 'priorite', 'duree_estimee_min', 'corps_metier_id', 'prestataire_id',
  'frequence_nombre', 'frequence_unite', 'base_calcul', 'prochaine_echeance', 'delai_generation_jours', 'etat',
  'declencheur', 'compteur_id', 'seuil_pas', 'prochain_seuil'];
const COLUMNS = `p.id, p.entite_id, p.reference, p.lieu_id, p.equipement_id, p.titre, p.consignes, p.categorie_id, p.priorite,
  p.duree_estimee_min, p.corps_metier_id, p.prestataire_id, p.declencheur, p.frequence_nombre, p.frequence_unite, p.base_calcul,
  p.prochaine_echeance, p.delai_generation_jours, p.etat, p.motif_annulation, p.created_at, p.updated_at,
  p.compteur_id, p.seuil_pas, p.prochain_seuil, co.reference AS compteur_reference, co.nom_fr AS compteur_nom_fr, co.nom_nl AS compteur_nom_nl,
  (SELECT r.valeur FROM compteur_releves r WHERE r.compteur_id = p.compteur_id AND r.annule = 0 ORDER BY r.date_releve DESC, r.id DESC LIMIT 1) AS compteur_index,
  date(p.prochaine_echeance, '-' || p.delai_generation_jours || ' days') AS generation_le,
  l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl, l.nature AS lieu_nature,
  e.code AS equipement_code, e.nom_fr AS equipement_nom_fr, e.nom_nl AS equipement_nom_nl,
  c.code AS categorie_code, c.libelle_fr AS categorie_libelle_fr, c.libelle_nl AS categorie_libelle_nl,
  v.code AS corps_metier_code, v.libelle_fr AS corps_metier_libelle_fr, v.libelle_nl AS corps_metier_libelle_nl,
  pr.nom AS prestataire_nom`;
const FROM = `FROM plans_preventifs p JOIN lieux l ON l.id = p.lieu_id JOIN categories c ON c.id = p.categorie_id
  LEFT JOIN equipements e ON e.id = p.equipement_id LEFT JOIN listes_valeurs v ON v.id = p.corps_metier_id
  LEFT JOIN prestataires pr ON pr.id = p.prestataire_id LEFT JOIN compteurs co ON co.id = p.compteur_id`;

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));

function entiteActive(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  return user.entiteId;
}

/** Règle 8 : service technique. */
function lecteur(user) {
  entiteActive(user);
  if (!['preventif:gerer', 'demandes:traiter'].some((p) => peut(user, p))) throw new AppError(403, 'FORBIDDEN');
}

/** Règle 8 : rôle d'abord, module ensuite. */
function gestion(user) {
  entiteActive(user);
  if (!peut(user, 'preventif:gerer')) throw new AppError(403, 'FORBIDDEN');
  assertActif('preventif');
}

/** Jour de Bruxelles (AAAA-MM-JJ). */
const jourBruxelles = (instant = maintenant()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(instant);

/** Règle 5 : échéance suivante d'une date AAAA-MM-JJ. */
function echeanceSuivante(jour, nombre, unite) {
  if (!UNITES.includes(unite)) throw new Error(`Unité inconnue : ${unite}`);
  const [a, m, j] = jour.split('-').map(Number);
  if (unite === 'jour' || unite === 'semaine') {
    const d = new Date(Date.UTC(a, m - 1, j));
    d.setUTCDate(d.getUTCDate() + nombre * (unite === 'semaine' ? 7 : 1));
    return d.toISOString().slice(0, 10);
  }
  const mois = (m - 1) + nombre * (unite === 'annee' ? 12 : 1);
  const annee = a + Math.floor(mois / 12);
  const moisFinal = mois % 12;
  const dernier = new Date(Date.UTC(annee, moisFinal + 1, 0)).getUTCDate();
  return new Date(Date.UTC(annee, moisFinal, Math.min(j, dernier))).toISOString().slice(0, 10);
}

/** Règle 4. */
function controlerEcheance(jour) {
  if (jour < jourBruxelles()) throw new AppError(409, 'PREVENTIF_ECHEANCE_PASSEE');
}

/** Règle 1 : lieu de l'entité, actif, qui n'est pas un site. */
function controlerLieu(entiteId, lieuId) {
  const l = getDb().prepare('SELECT id, entite_id, nature, is_active FROM lieux WHERE id = ?').get(lieuId);
  if (!l) throw new AppError(404, 'NOT_FOUND');
  if (l.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  if (l.nature === 'site') throw new AppError(409, 'PREVENTIF_CIBLE');
  if (!l.is_active) throw new AppError(409, 'CANCELLED');
  return l;
}

/** Règle 1 : cible du plan (lieu et équipement). */
function cible(entiteId, data) {
  if (data.equipement_id) {
    const e = getDb().prepare('SELECT id, entite_id, lieu_id, is_active FROM equipements WHERE id = ?').get(data.equipement_id);
    if (!e) throw new AppError(404, 'NOT_FOUND');
    if (e.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
    if (!e.is_active) throw new AppError(409, 'EQUIPEMENT_INVALIDE');
    if (data.lieu_id && data.lieu_id !== e.lieu_id) throw new AppError(409, 'PREVENTIF_EQUIPEMENT_LIEU');
    return { lieuId: e.lieu_id, equipementId: e.id };
  }
  if (!data.lieu_id) throw new AppError(409, 'PREVENTIF_CIBLE');
  return { lieuId: controlerLieu(entiteId, data.lieu_id).id, equipementId: null };
}

/** Règle 3 : un corps de métier ou un prestataire, l'un des deux. */
function controlerQui(entiteId, corpsId, prestataireId, actuel = {}) {
  if ((corpsId === null) === (prestataireId === null)) throw new AppError(409, 'PREVENTIF_QUI');
  if (corpsId !== null) listes.assertUsable(entiteId, 'corps_metier', corpsId, actuel.corps_metier_id);
  if (prestataireId !== null && prestataireId !== actuel.prestataire_id
    && !getDb().prepare('SELECT 1 FROM prestataires WHERE id = ? AND entite_id = ? AND is_active = 1').get(prestataireId, entiteId)) {
    throw new AppError(409, 'PRESTATAIRE_INVALIDE', { prestataire_id: prestataireId });
  }
}

/** Règle 6 : points nettoyés et contrôlés. */
function pointsNets(points) {
  return points.map((p, i) => {
    const libelle = typeof p.libelle === 'string' ? p.libelle.trim() : '';
    if (!libelle || !TYPES_POINT.includes(p.type)) throw new AppError(409, 'PREVENTIF_POINT', { ordre: i + 1 });
    const unite = typeof p.unite === 'string' && p.unite.trim() ? p.unite.trim() : null;
    const min = p.valeur_min ?? null;
    const max = p.valeur_max ?? null;
    if (p.type !== 'mesure' && (unite !== null || min !== null || max !== null)) throw new AppError(409, 'PREVENTIF_POINT', { ordre: i + 1 });
    if (min !== null && max !== null && min > max) throw new AppError(409, 'PREVENTIF_POINT', { ordre: i + 1 });
    return { ordre: i + 1, libelle, type: p.type, unite, valeur_min: min, valeur_max: max };
  });
}

function ecrirePoints(db, planId, points) {
  db.prepare('DELETE FROM plan_preventif_points WHERE plan_id = ?').run(planId);
  const ins = db.prepare('INSERT INTO plan_preventif_points (plan_id, ordre, libelle, type, unite, valeur_min, valeur_max) VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (const p of points) ins.run(planId, p.ordre, p.libelle, p.type, p.unite, p.valeur_min, p.valeur_max);
}

const pointsDe = (planId) => getDb().prepare(`SELECT id, ordre, libelle, type, unite, valeur_min, valeur_max FROM plan_preventif_points
  WHERE plan_id = ? ORDER BY ordre`).all(planId);

/** Bâtiment d'un lieu : lui-même ou son premier ancêtre « batiment » ; null s'il n'y en a pas. */
function batimentDe(lieuId) {
  const db = getDb();
  for (let id = lieuId, i = 0; id && i < 10; i += 1) {
    const l = db.prepare('SELECT id, parent_id, nature FROM lieux WHERE id = ?').get(id);
    if (!l) return null;
    if (l.nature === 'batiment') return l.id;
    id = l.parent_id;
  }
  return null;
}

const avecBatiment = (p) => (p ? { ...p, batiment_id: batimentDe(p.lieu_id) } : p);
const row = (id) => avecBatiment(getDb().prepare(`SELECT ${COLUMNS} ${FROM} WHERE p.id = ?`).get(id));

/** Plan de l'entité active : 404 s'il n'existe pas, 403 d'une autre entité. */
function load(user, id) {
  const p = row(id);
  if (!p) throw new AppError(404, 'NOT_FOUND');
  if (p.entite_id !== entiteActive(user)) throw new AppError(403, 'FORBIDDEN');
  return p;
}

/** Règle 9 : contrôle d'appartenance d'un filtre (404 inconnu, 403 d'une autre entité). */
const ENTITE_DE = {
  lieux: 'SELECT entite_id FROM lieux WHERE id = ?',
  equipements: 'SELECT entite_id FROM equipements WHERE id = ?',
  prestataires: 'SELECT entite_id FROM prestataires WHERE id = ?',
};
function filtreDeLEntite(table, id, entiteId) {
  const x = getDb().prepare(ENTITE_DE[table]).get(id);
  if (!x) throw new AppError(404, 'NOT_FOUND');
  if (x.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
}

function filtres(user, q = {}, { tous = false } = {}) {
  const entiteId = user.entiteId;
  const where = ['p.entite_id = ?'];
  const params = [entiteId];
  if (q.lieu_id) {
    filtreDeLEntite('lieux', q.lieu_id, entiteId);
    where.push(`p.lieu_id IN (WITH RECURSIVE sous(id) AS (SELECT ? UNION ALL SELECT x.id FROM lieux x JOIN sous s ON x.parent_id = s.id WHERE x.entite_id = ?) SELECT id FROM sous)`);
    params.push(q.lieu_id, entiteId);
  }
  if (q.equipement_id) { filtreDeLEntite('equipements', q.equipement_id, entiteId); where.push('p.equipement_id = ?'); params.push(q.equipement_id); }
  if (q.prestataire_id) { filtreDeLEntite('prestataires', q.prestataire_id, entiteId); where.push('p.prestataire_id = ?'); params.push(q.prestataire_id); }
  if (q.corps_metier_id) { where.push('p.corps_metier_id = ?'); params.push(q.corps_metier_id); }
  if (q.categorie_id) { where.push('p.categorie_id = ?'); params.push(q.categorie_id); }
  if (q.echeance_avant) { where.push('p.prochaine_echeance <= ?'); params.push(q.echeance_avant); }
  if (q.etat) { where.push('p.etat = ?'); params.push(q.etat); } else if (!tous) where.push("p.etat <> 'annule'");
  return { clause: `WHERE ${where.join(' AND ')}`, params };
}

function list(user, query = {}) {
  lecteur(user);
  const { limit = 50, offset = 0 } = query;
  const { clause, params } = filtres(user, query);
  const db = getDb();
  const total = db.prepare(`SELECT COUNT(*) AS n ${FROM} ${clause}`).get(...params).n;
  const rows = db.prepare(`SELECT ${COLUMNS} ${FROM} ${clause} ORDER BY p.prochaine_echeance, p.reference, p.id LIMIT ? OFFSET ?`)
    .all(...params, limit, offset).map(avecBatiment);
  return { rows, pagination: { total, limit, offset } };
}

const derniereFiche = (planId) => getDb().prepare(`SELECT d.id, d.numero, d.etat, o.echeance, o.realisee_le FROM preventif_occurrences o
  JOIN demandes d ON d.id = o.demande_id WHERE o.plan_id = ? ORDER BY o.echeance DESC, o.id DESC LIMIT 1`).get(planId) || null;

function get(user, id) {
  lecteur(user);
  return { ...load(user, id), points: pointsDe(id), derniere_fiche: derniereFiche(id) };
}

function prochaineReference(entiteId) {
  const r = getDb().prepare('SELECT MAX(CAST(substr(reference, 4) AS INTEGER)) AS n FROM plans_preventifs WHERE entite_id = ?').get(entiteId);
  return `PP-${String((r.n || 0) + 1).padStart(4, '0')}`;
}

const texte = (t) => (typeof t === 'string' && t.trim() ? t.trim() : null);

const arrondi = (x) => Math.round((x + Number.EPSILON) * 1000) / 1000;
/** Dernier relevé d'un compteur : { id, valeur } ou null. */
const releveDe = (compteurId) => require('./compteurs').dernierDe(compteurId);

/** Règle 18 : déclencheur, compteur et seuils d'un plan ; « p » est le plan avant la modification. */
function declencheurDe(entiteId, data, p = null) {
  const declencheur = data.declencheur ?? (p ? p.declencheur : 'calendrier');
  if (declencheur === 'calendrier') return { declencheur, compteur_id: null, seuil_pas: null, prochain_seuil: null };
  const compteurId = data.compteur_id ?? p?.compteur_id ?? null;
  const c = compteurId && getDb().prepare('SELECT id, entite_id, type, is_active FROM compteurs WHERE id = ?').get(compteurId);
  if (c && c.entite_id !== entiteId) throw new AppError(403, 'FORBIDDEN');
  const pas = data.seuil_pas ?? p?.seuil_pas ?? null;
  if (!c || c.type !== 'heures' || !c.is_active || !pas) throw new AppError(409, 'PREVENTIF_COMPTEUR');
  const d = releveDe(c.id);
  const index = d ? d.valeur : 0;
  const memeCompteur = p && p.compteur_id === c.id;
  const seuil = arrondi(data.prochain_seuil ?? (memeCompteur ? p.prochain_seuil : index + pas));
  if (seuil <= index && !(memeCompteur && seuil === p.prochain_seuil)) throw new AppError(409, 'PREVENTIF_SEUIL', { index });
  return { declencheur, compteur_id: c.id, seuil_pas: pas, prochain_seuil: seuil };
}

function create(user, data, channel = 'api') {
  gestion(user);
  const entiteId = user.entiteId;
  const { lieuId, equipementId } = cible(entiteId, data);
  const titre = texte(data.titre);
  if (!titre || titre.length < 3) throw new AppError(400, 'VALIDATION', ['titre: trois caractères au moins']);
  categorieDeDemande(entiteId, data.categorie_id);
  const corps = data.corps_metier_id ?? null;
  const prestataire = data.prestataire_id ?? null;
  controlerQui(entiteId, corps, prestataire);
  const quand = declencheurDe(entiteId, data);
  controlerEcheance(data.prochaine_echeance);
  const points = pointsNets(data.points || []);
  const db = getDb();
  const id = db.transaction(() => {
    const reference = prochaineReference(entiteId);
    const r = db.prepare(`INSERT INTO plans_preventifs (entite_id, reference, lieu_id, equipement_id, titre, consignes, categorie_id, priorite,
      duree_estimee_min, corps_metier_id, prestataire_id, frequence_nombre, frequence_unite, base_calcul, prochaine_echeance, delai_generation_jours,
      declencheur, compteur_id, seuil_pas, prochain_seuil, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(entiteId, reference, lieuId, equipementId, titre, texte(data.consignes), data.categorie_id, data.priorite || 'P3', data.duree_estimee_min ?? null,
        corps, prestataire, data.frequence_nombre, data.frequence_unite, data.base_calcul || 'prevue', data.prochaine_echeance,
        data.delai_generation_jours ?? 14, quand.declencheur, quand.compteur_id, quand.seuil_pas, quand.prochain_seuil, user.id, user.id);
    ecrirePoints(db, r.lastInsertRowid, points);
    logAudit(user.id, 'plan_preventif.create', 'plan_preventif', r.lastInsertRowid, { reference, lieu_id: lieuId, equipement_id: equipementId, titre,
      categorie_id: data.categorie_id, corps_metier_id: corps, prestataire_id: prestataire, frequence_nombre: data.frequence_nombre,
      frequence_unite: data.frequence_unite, prochaine_echeance: data.prochaine_echeance, points: points.length,
      ...(quand.compteur_id && { declencheur: quand.declencheur, compteur_id: quand.compteur_id, seuil_pas: quand.seuil_pas, prochain_seuil: quand.prochain_seuil }) }, channel, entiteId);
    return r.lastInsertRowid;
  })();
  return get(user, id);
}

function update(user, id, data, channel = 'api') {
  gestion(user);
  const p = load(user, id);
  if (p.etat === 'annule' && data.etat === undefined) throw new AppError(409, 'CANCELLED');
  const nouveau = {};
  if (data.titre !== undefined) {
    const t = texte(data.titre);
    if (!t || t.length < 3) throw new AppError(400, 'VALIDATION', ['titre: trois caractères au moins']);
    nouveau.titre = t;
  }
  if (data.consignes !== undefined) nouveau.consignes = texte(data.consignes);
  if (data.categorie_id !== undefined && data.categorie_id !== p.categorie_id) {
    categorieDeDemande(p.entite_id, data.categorie_id);
    nouveau.categorie_id = data.categorie_id;
  }
  for (const k of ['priorite', 'duree_estimee_min', 'frequence_nombre', 'frequence_unite', 'base_calcul', 'delai_generation_jours', 'etat']) {
    if (data[k] !== undefined) nouveau[k] = data[k];
  }
  // Règle 18 ; un plan annulé qui repart revoit aussi son compteur.
  if (['declencheur', 'compteur_id', 'seuil_pas', 'prochain_seuil'].some((k) => data[k] !== undefined) || (p.etat === 'annule' && p.compteur_id)) {
    Object.assign(nouveau, declencheurDe(p.entite_id, data, p));
  }
  if (data.corps_metier_id !== undefined || data.prestataire_id !== undefined) {
    const corps = data.corps_metier_id !== undefined ? data.corps_metier_id : p.corps_metier_id;
    const prestataire = data.prestataire_id !== undefined ? data.prestataire_id : p.prestataire_id;
    controlerQui(p.entite_id, corps, prestataire, p);
    nouveau.corps_metier_id = corps;
    nouveau.prestataire_id = prestataire;
  }
  if (data.prochaine_echeance !== undefined && data.prochaine_echeance !== p.prochaine_echeance) {
    controlerEcheance(data.prochaine_echeance);
    nouveau.prochaine_echeance = data.prochaine_echeance;
  }
  const avant = {};
  const apres = {};
  for (const k of CHAMPS) if (k in nouveau && nouveau[k] !== p[k]) { avant[k] = p[k]; apres[k] = nouveau[k]; }
  let points = null;
  const anciens = pointsDe(id);
  if (data.points !== undefined) {
    points = pointsNets(data.points);
    const cle = (x) => JSON.stringify([x.ordre, x.libelle, x.type, x.unite, x.valeur_min, x.valeur_max]);
    if (points.map(cle).join('|') === anciens.map(cle).join('|')) points = null;
  }
  const remise = p.etat === 'annule' && 'etat' in apres;
  if (!Object.keys(apres).length && !points) return get(user, id);
  const db = getDb();
  db.transaction(() => {
    const sets = [];
    const params = [];
    for (const k of CHAMPS) if (k in apres) { sets.push(`${k} = ?`); params.push(apres[k]); }
    if (remise) sets.push('motif_annulation = NULL');
    if ('prochain_seuil' in apres || 'compteur_id' in apres) sets.push('seuil_releve_id = NULL', 'seuil_avant = NULL');
    sets.push('updated_by = ?', "updated_at = datetime('now')");
    db.prepare(`UPDATE plans_preventifs SET ${sets.join(', ')} WHERE id = ?`).run(...params, user.id, id);
    if (points) ecrirePoints(db, id, points);
    if (remise) {
      logAudit(user.id, 'plan_preventif.reactivate', 'plan_preventif', id, { reference: p.reference, etat: apres.etat }, channel, p.entite_id);
      delete avant.etat; delete apres.etat;
    }
    if (Object.keys(apres).length || points) {
      logAudit(user.id, 'plan_preventif.update', 'plan_preventif', id, { avant, apres, ...(points && { points: { avant: anciens.length, apres: points.length } }) },
        channel, p.entite_id);
    }
  })();
  return get(user, id);
}

/** Règle 7 : résumé de l'annulation pour le MCP (deux appels). */
function resumeAnnulation(user, id, motif) {
  gestion(user);
  const p = load(user, id);
  if (p.etat === 'annule') throw new AppError(409, 'CANCELLED');
  return { action: 'deactivate_plan_preventif', plan_preventif: { id: p.id, reference: p.reference, titre: p.titre, lieu: p.lieu_code,
    prochaine_echeance: p.prochaine_echeance }, motif,
  effet: 'annulé : plus aucune fiche générée ; les fiches déjà générées suivent leur cours ; gardé et lisible avec le filtre « annulé », remise en route possible' };
}

function deactivate(user, id, motif, channel = 'api') {
  resumeAnnulation(user, id, motif);
  const m = typeof motif === 'string' ? motif.trim() : '';
  if (!m) throw new AppError(400, 'VALIDATION');
  const p = row(id);
  getDb().prepare("UPDATE plans_preventifs SET etat = 'annule', motif_annulation = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(m, user.id, id);
  logAudit(user.id, 'plan_preventif.deactivate', 'plan_preventif', id, { etat: p.etat, motif_annulation: m }, channel, p.entite_id);
  return get(user, id);
}

// ---------------------------------------------------------------------------------------------------------------------
// Règles 11 à 15 : génération des fiches préventives.
const SYSTEME = { id: null, roles: [], lang: 'fr', entiteId: null };
const versSql = (date) => date.toISOString().replace('T', ' ').slice(0, 19);
const jourFr = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** Règle 13 : première échéance à partir de « jour » (compris) en suivant la fréquence ; rend l'échéance et le nombre de sauts. */
function rattraper(echeance, nombre, unite, aujourdhui) {
  let e = echeance;
  let sauts = 0;
  while (e < aujourdhui && sauts < 10000) { e = echeanceSuivante(e, nombre, unite); sauts += 1; }
  return { echeance: e, sauts };
}

/** Règle 12 : demandeur de la fiche, personne active qui a encore un rôle dans l'entité. */
function demandeurDe(db, p) {
  const { rolesIn } = require('../auth');
  const actif = (id) => id && db.prepare('SELECT 1 FROM users WHERE id = ? AND is_active = 1').get(id) && rolesIn(id, p.entite_id).length;
  if (actif(p.created_by)) return p.created_by;
  if (actif(p.updated_by)) return p.updated_by;
  const roles = rolesWith('preventif:gerer');
  const u = db.prepare(`SELECT ur.user_id FROM user_roles ur JOIN users u ON u.id = ur.user_id WHERE ur.entite_id = ? AND ur.is_active = 1 AND u.is_active = 1
    AND ur.role IN (SELECT value FROM json_each(?)) ORDER BY ur.user_id LIMIT 1`).get(p.entite_id, JSON.stringify(roles));
  return u ? u.user_id : null;
}

const planBrut = (db, id) => db.prepare(`SELECT p.*, date(p.prochaine_echeance, '-' || p.delai_generation_jours || ' days') AS generation_le
  FROM plans_preventifs p WHERE p.id = ?`).get(id);

/** Règle 13 : nouvelle échéance du plan, au journal ; dans la transaction de l'appelant. */
function avancer(db, p, nouvelle, cause, userId, channel) {
  db.prepare("UPDATE plans_preventifs SET prochaine_echeance = ?, updated_at = datetime('now') WHERE id = ?").run(nouvelle, p.id);
  logAudit(userId, 'plan_preventif.avance', 'plan_preventif', p.id, { reference: p.reference, avant: p.prochaine_echeance, apres: nouvelle, cause }, channel, p.entite_id);
}

const nombre = (x) => String(x).replace('.', ',');

/**
 * Règle 18 : seuil suivant, dans la transaction de l'appelant. « atteint » : le seuil plus N, au-delà de l'index, et l'ancien
 * seuil gardé pour l'annulation du relevé ; sinon le travail est fait (ou prévu) : dernier index plus N ; « avant » : seuil
 * d'une fiche annulée, rendu si le relevé l'est aussi.
 */
function avancerSeuil(db, p, releve, atteint, avant = null) {
  const index = releve ? releve.valeur : 0;
  const suivant = atteint ? p.prochain_seuil + p.seuil_pas * (Math.floor((index - p.prochain_seuil) / p.seuil_pas) + 1) : index + p.seuil_pas;
  db.prepare("UPDATE plans_preventifs SET prochain_seuil = ?, seuil_releve_id = ?, seuil_avant = ?, updated_at = datetime('now') WHERE id = ?")
    .run(arrondi(suivant), releve ? releve.id : null, atteint ? p.prochain_seuil : avant, p.id);
}

/**
 * Règle 18 : relevé faux et sa fiche annulés, dans un ordre ou dans l'autre : l'entretien n'a pas eu lieu, le plan retrouve
 * l'échéance d'avant (une fois). Rend vrai si elle a été rendue.
 */
function rendreEcheance(db, planId) {
  const p = planBrut(db, planId);
  const o = db.prepare(`SELECT o.id, o.echeance_avant FROM preventif_occurrences o JOIN demandes d ON d.id = o.demande_id
    WHERE o.plan_id = ? AND o.seuil = ? AND o.echeance_avant IS NOT NULL AND d.etat IN ('annulee', 'refusee')`).get(planId, p.prochain_seuil);
  if (!o) return false;
  db.prepare('UPDATE preventif_occurrences SET echeance_avant = NULL WHERE id = ?').run(o.id);
  if (o.echeance_avant !== p.prochaine_echeance) avancer(db, p, o.echeance_avant, 'releve_annule', null, 'systeme');
  return true;
}

/** Règle 18 : après un relevé, fiches des plans dont le seuil est atteint ; rend [{ plan, id, numero, echeance }]. */
function genererSeuil(compteurId = null, { entiteId = null, user = null, channel = 'systeme' } = {}) {
  const mod = require('../modules');
  if (!['preventif', 'demandes', 'compteurs'].every((m) => mod.estActif(m))) return [];
  const plans = getDb().prepare(`SELECT id, reference, compteur_id, prochain_seuil FROM plans_preventifs WHERE etat = 'actif' AND compteur_id IS NOT NULL
    AND (? IS NULL OR compteur_id = ?) AND (? IS NULL OR entite_id = ?) ORDER BY prochain_seuil, id`).all(compteurId, compteurId, entiteId, entiteId);
  const fiches = [];
  for (const p of plans) {
    try {
      const d = releveDe(p.compteur_id);
      const r = d && d.valeur >= p.prochain_seuil ? genererPour(p.id, { seuil: true, user, channel }) : null;
      if (r) fiches.push({ plan: p.reference, ...r });
    } catch (e) { console.error('[PREVENTIF]', p.id, e.message); }
  }
  return fiches;
}

/** Règle 18 : relevé annulé (déjà marqué) ; les plans dont il avait fixé le seuil le retrouvent. */
function apresAnnulation(db, compteurId, releveId) {
  const d = releveDe(compteurId);
  for (const p of db.prepare('SELECT id, seuil_pas, seuil_avant FROM plans_preventifs WHERE compteur_id = ? AND seuil_releve_id = ?').all(compteurId, releveId)) {
    db.prepare("UPDATE plans_preventifs SET prochain_seuil = ?, seuil_releve_id = ?, seuil_avant = NULL, updated_at = datetime('now') WHERE id = ?")
      .run(p.seuil_avant ?? arrondi((d ? d.valeur : 0) + p.seuil_pas), p.seuil_avant === null && d ? d.id : null, p.id);
    if (p.seuil_avant !== null) rendreEcheance(db, p.id);
  }
}

/**
 * Règles 11 à 13 : crée la fiche de la prochaine échéance d'un plan (hors de toute transaction : la création d'une
 * demande ouvre la sienne). Rend { id, numero, echeance } ou null quand il n'y a rien à faire.
 */
function genererPour(planId, { anticipee = false, seuil = false, user = null, channel = 'systeme' } = {}) {
  const db = getDb();
  const p = planBrut(db, planId);
  if (!p || p.etat !== 'actif') return null;
  const aujourdhui = jourBruxelles();
  // Règle 18 : dernier relevé du compteur ; seuil atteint, la fiche est pour aujourd'hui.
  const releve = p.compteur_id ? releveDe(p.compteur_id) : null;
  if (seuil ? !(releve && releve.valeur >= p.prochain_seuil) : !anticipee && p.generation_le > aujourdhui) return null;
  if (db.prepare('SELECT 1 FROM preventif_occurrences WHERE plan_id = ? AND echeance = ?').get(p.id, p.prochaine_echeance)) return null;
  const existe = (jour) => db.prepare('SELECT 1 FROM preventif_occurrences WHERE plan_id = ? AND echeance = ?').get(p.id, jour);
  if (seuil) {
    // La fiche de ce seuil existe déjà (relevé annulé puis refait) : le seuil avance, sans seconde fiche.
    if (db.prepare(`SELECT 1 FROM preventif_occurrences o JOIN demandes d ON d.id = o.demande_id WHERE o.plan_id = ? AND o.seuil = ?
      AND d.etat NOT IN ('annulee', 'refusee', 'fusionnee')`).get(p.id, p.prochain_seuil)) { avancerSeuil(db, p, releve, true); return null; }
    if (existe(aujourdhui)) return null;
  }
  const demandeurId = demandeurDe(db, p);
  if (!demandeurId) { console.error(`[PREVENTIF] ${p.reference} : aucun demandeur possible dans l'entité, fiche non créée`); return null; }
  const demandeur = db.prepare('SELECT preferred_lang FROM users WHERE id = ?').get(demandeurId);
  const lang = demandeur.preferred_lang === 'nl' ? 'nl' : 'fr';
  const equipementActif = p.equipement_id && db.prepare('SELECT 1 FROM equipements WHERE id = ? AND is_active = 1').get(p.equipement_id) ? p.equipement_id : null;
  const echeance = seuil ? aujourdhui : p.prochaine_echeance;
  const description = (lang === 'nl'
    ? `Preventief onderhoud ${p.reference}: ${p.titre}. Vervaldag ${jourFr(echeance)}.`
    : `Entretien préventif ${p.reference} : ${p.titre}. Échéance du ${jourFr(echeance)}.`)
    .concat(seuil ? (lang === 'nl' ? ` Urenteller: ${nombre(releve.valeur)} u, drempel ${nombre(p.prochain_seuil)} u.` : ` Compteur : ${nombre(releve.valeur)} h, seuil ${nombre(p.prochain_seuil)} h.`) : '')
    .slice(0, 2000);
  const points = pointsDe(p.id);
  let resultat = null;
  const apres = (tx, demandeId) => {
    const instant = new Date();
    const fin = versSql(require('./qualification').finDuJour(echeance));
    const d = tx.prepare('SELECT numero, etat FROM demandes WHERE id = ?').get(demandeId);
    // Règle 12 : prise en charge par le système.
    tx.prepare(`UPDATE demandes SET priorite = ?, priorite_proposee = ?, corps_metier_id = ?, duree_estimee_minutes = ?, consignes = ?, prise_en_charge_le = ?,
      echeance_le = ?, etat = 'qualifiee', etat_depuis = ?, qualifiee_le = ?, qualifiee_par = NULL, updated_at = ? WHERE id = ?`)
      .run(p.priorite, p.priorite, p.corps_metier_id, p.duree_estimee_min, p.consignes, versSql(instant), fin, versSql(instant), versSql(instant), versSql(instant), demandeId);
    require('./cycle').ecrire(tx, { demandeId, entiteId: p.entite_id, de: d.etat, vers: 'qualifiee', userId: null, channel: 'systeme', quand: versSql(instant) });
    const t = tx.prepare(`INSERT INTO demande_taches (demande_id, entite_id, rang, titre, consignes, corps_metier_id, duree_estimee_min, prestataire_id, created_by, updated_by)
      VALUES (?, ?, 1, ?, ?, ?, ?, ?, NULL, NULL)`).run(demandeId, p.entite_id, p.titre, p.consignes, p.corps_metier_id, p.duree_estimee_min, p.prestataire_id);
    logAudit(null, 'tache.create', 'tache', t.lastInsertRowid, { numero: d.numero, rang: 1, titre_longueur: p.titre.length, consignes_donnees: p.consignes ? 1 : 0,
      corps_metier_id: p.corps_metier_id, duree_estimee_min: p.duree_estimee_min, prestataire_id: p.prestataire_id, auto: 'preventif' }, 'systeme', p.entite_id);
    const ins = tx.prepare(`INSERT INTO tache_controles (tache_id, entite_id, ordre, libelle, type, unite, valeur_min, valeur_max) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const x of points) ins.run(t.lastInsertRowid, p.entite_id, x.ordre, x.libelle, x.type, x.unite, x.valeur_min, x.valeur_max);
    tx.prepare('INSERT INTO preventif_occurrences (plan_id, entite_id, echeance, demande_id, tache_id, seuil, echeance_avant) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(p.id, p.entite_id, echeance, demandeId, t.lastInsertRowid, seuil ? p.prochain_seuil : null, seuil ? p.prochaine_echeance : null);
    // Règle 12 : prestataire, fiche confiée à une entreprise extérieure (table des passages).
    require('./taches').replanifier(tx, SYSTEME, demandeId, 'systeme', { parIntervenant: true });
    // Règle 13 : base « prévue », l'échéance avance tout de suite (saut des échéances déjà passées).
    let sauts = 0;
    if (p.base_calcul === 'prevue') {
      const r = rattraper(echeanceSuivante(echeance, p.frequence_nombre, p.frequence_unite), p.frequence_nombre, p.frequence_unite, aujourdhui);
      sauts = r.sauts;
      // Une échéance qui a déjà sa fiche (créée en avance, puis seuil atteint) est passée : le plan resterait bloqué.
      while (existe(r.echeance)) r.echeance = echeanceSuivante(r.echeance, p.frequence_nombre, p.frequence_unite);
      tx.prepare("UPDATE plans_preventifs SET prochaine_echeance = ?, updated_at = datetime('now') WHERE id = ?").run(r.echeance, p.id);
      if (p.compteur_id) avancerSeuil(tx, p, releve, seuil);
    } else if (seuil) {
      tx.prepare("UPDATE plans_preventifs SET prochaine_echeance = ?, updated_at = datetime('now') WHERE id = ?").run(echeance, p.id);
    }
    logAudit(user ? user.id : null, 'plan_preventif.generation', 'plan_preventif', p.id, { reference: p.reference, echeance, numero: d.numero, demande_id: demandeId,
      sauts, anticipee: anticipee ? 1 : 0, ...(seuil && { index: releve.valeur, seuil: p.prochain_seuil }) }, channel, p.entite_id);
    resultat = { id: demandeId, numero: d.numero, echeance };
  };
  require('./demandes').create({ ...SYSTEME, entiteId: p.entite_id }, { lieu_id: p.lieu_id, categorie_id: p.categorie_id, equipement_id: equipementActif || undefined,
    description, langue: lang }, 'systeme', { preventif: { id: p.id, entiteId: p.entite_id, demandeurId, apres } });
  return resultat;
}

/** Règle 11 : passage ; rend le nombre de fiches créées. Chaque plan à part ; « entiteId » limite à une entité (règle 14). */
function generer({ entiteId = null } = {}, sortie = null) {
  const mod = require('../modules');
  if (!mod.estActif('preventif') || !mod.estActif('demandes')) return 0;
  const db = getDb();
  const aujourdhui = jourBruxelles();
  const ids = db.prepare(`SELECT p.id FROM plans_preventifs p WHERE p.etat = 'actif'
    AND date(p.prochaine_echeance, '-' || p.delai_generation_jours || ' days') <= ? AND (? IS NULL OR p.entite_id = ?)
    AND NOT EXISTS (SELECT 1 FROM preventif_occurrences o WHERE o.plan_id = p.id AND o.echeance = p.prochaine_echeance)
    ORDER BY p.prochaine_echeance, p.id`).all(aujourdhui, entiteId, entiteId).map((x) => x.id);
  let n = 0;
  for (const id of ids) {
    try {
      const r = genererPour(id, sortie ? { user: sortie.user, channel: sortie.channel } : {});
      if (r) { n += 1; if (sortie) sortie.numeros.push(r.numero); }
    } catch (e) { console.error('[PREVENTIF]', id, e.message); }
  }
  // Règle 18 : seuils atteints qui n'ont pas encore leur fiche (module éteint au relevé, plan repris).
  for (const r of genererSeuil(null, { entiteId, ...(sortie && { user: sortie.user, channel: sortie.channel }) })) {
    n += 1;
    if (sortie) sortie.numeros.push(r.numero);
  }
  return n;
}

/** Règle 14 : « Lancer la génération » pour l'entité active. */
function lancer(user, channel = 'api') {
  gestion(user);
  assertActif('demandes');
  const sortie = { user, channel, numeros: [] };
  const creees = generer({ entiteId: user.entiteId }, sortie);
  return { creees, numeros: sortie.numeros };
}

/** Règle 14 : « Créer la fiche maintenant ». */
function genererMaintenant(user, id, channel = 'api') {
  gestion(user);
  assertActif('demandes');
  const p = load(user, id);
  if (p.etat === 'annule') throw new AppError(409, 'CANCELLED');
  if (p.etat === 'suspendu') throw new AppError(409, 'PREVENTIF_SUSPENDU');
  if (getDb().prepare('SELECT 1 FROM preventif_occurrences WHERE plan_id = ? AND echeance = ?').get(p.id, p.prochaine_echeance)) {
    throw new AppError(409, 'PREVENTIF_DEJA_GENERE', { echeance: p.prochaine_echeance });
  }
  const r = genererPour(p.id, { anticipee: true, user, channel });
  if (!r) throw new AppError(409, 'PREVENTIF_DEMANDEUR');
  return r;
}

/**
 * Règle 13 : après chaque changement d'état d'une demande (services/cycle.js, dans sa transaction). Fiche préventive
 * terminée (ou clôturée sans l'être) : réalisée ce jour ; base « réalisation » : le plan repart de ce jour. Fiche annulée,
 * refusée ou regroupée : base « réalisation », le plan repart de l'échéance.
 */
function apresPassage(db, { demandeId, vers, quand }) {
  if (!['terminee', 'cloturee', 'annulee', 'refusee', 'fusionnee'].includes(vers)) return;
  const o = db.prepare('SELECT id, plan_id, echeance, realisee_le, seuil FROM preventif_occurrences WHERE demande_id = ?').get(demandeId);
  if (!o) return;
  const p = db.prepare('SELECT * FROM plans_preventifs WHERE id = ?').get(o.plan_id);
  const aujourdhui = jourBruxelles(quand ? new Date(`${quand.replace(' ', 'T')}Z`) : maintenant());
  if (vers === 'terminee' || vers === 'cloturee') {
    if (o.realisee_le) return;
    db.prepare('UPDATE preventif_occurrences SET realisee_le = ? WHERE id = ?').run(aujourdhui, o.id);
    if (p.base_calcul === 'realisation' && p.prochaine_echeance === o.echeance) {
      avancer(db, p, rattraper(echeanceSuivante(aujourdhui, p.frequence_nombre, p.frequence_unite), p.frequence_nombre, p.frequence_unite, aujourdhui).echeance,
        'realisation', null, 'systeme');
      if (p.compteur_id) avancerSeuil(db, p, releveDe(p.compteur_id), false);
    }
    return;
  }
  if (!o.realisee_le && o.seuil !== null && p.compteur_id && rendreEcheance(db, p.id)) return;
  if (o.realisee_le || p.base_calcul !== 'realisation' || p.prochaine_echeance !== o.echeance) return;
  avancer(db, p, rattraper(echeanceSuivante(o.echeance, p.frequence_nombre, p.frequence_unite), p.frequence_nombre, p.frequence_unite, aujourdhui).echeance,
    vers, null, 'systeme');
  if (p.compteur_id) avancerSeuil(db, p, releveDe(p.compteur_id), false, o.seuil);
}

// ---------------------------------------------------------------------------------------------------------------------
// Règles 16 et 17 : calendrier annuel et compteur du tableau de bord.
const JOURS_PROCHES = 30;

function calendrier(user, q) {
  lecteur(user);
  const entiteId = user.entiteId;
  const an = Number(q.annee);
  const debut = `${an}-01-01`;
  const fin = `${an}-12-31`;
  // Tous les états (« tous ») : un plan suspendu ou annulé garde ses fiches de l'année.
  const { clause, params } = filtres(user, { lieu_id: q.lieu_id, corps_metier_id: q.corps_metier_id }, { tous: true });
  const db = getDb();
  const plans = db.prepare(`SELECT ${COLUMNS} ${FROM} ${clause} ORDER BY p.prochaine_echeance, p.reference, p.id`).all(...params).map(avecBatiment);
  const fiches = db.prepare(`SELECT o.plan_id, o.echeance, o.realisee_le, d.id AS demande_id, d.numero, d.etat FROM preventif_occurrences o
    JOIN demandes d ON d.id = o.demande_id WHERE o.entite_id = ? AND o.echeance BETWEEN ? AND ? ORDER BY o.echeance`).all(entiteId, debut, fin);
  const parPlan = new Map();
  for (const f of fiches) { if (!parPlan.has(f.plan_id)) parPlan.set(f.plan_id, []); parPlan.get(f.plan_id).push(f); }
  const nomsBat = db.prepare('SELECT code, nom_fr, nom_nl FROM lieux WHERE id = ?');
  const charge = Array.from({ length: 12 }, (_, i) => ({ mois: i + 1, minutes: 0, sans_duree: 0, entrees: 0 }));
  const lignes = [];
  for (const p of plans) {
    const mois = Array.from({ length: 12 }, () => []);
    const ajouter = (e) => {
      const i = Number(e.jour.slice(5, 7)) - 1;
      mois[i].push(e);
      charge[i].entrees += 1;
      if (p.duree_estimee_min) charge[i].minutes += p.duree_estimee_min; else charge[i].sans_duree += 1;
    };
    const siennes = parPlan.get(p.id) || [];
    for (const f of siennes) {
      ajouter({ jour: f.echeance, type: 'fiche', estimee: false, demande_id: f.demande_id, numero: f.numero, etat: f.etat, realisee_le: f.realisee_le });
    }
    if (p.etat === 'actif') {
      const dejaCreees = new Set(db.prepare('SELECT echeance FROM preventif_occurrences WHERE plan_id = ?').all(p.id).map((x) => x.echeance));
      let e = p.prochaine_echeance;
      for (let i = 0; e <= fin && i < 400; i += 1) {
        if (e >= debut && !dejaCreees.has(e)) ajouter({ jour: e, type: 'prevue', estimee: p.compteur_id !== null || (p.base_calcul === 'realisation' && i > 0) });
        e = echeanceSuivante(e, p.frequence_nombre, p.frequence_unite);
      }
    }
    if (mois.some((m) => m.length)) {
      for (const m of mois) m.sort((x, y) => (x.jour < y.jour ? -1 : x.jour > y.jour ? 1 : 0));
      const b = p.batiment_id ? nomsBat.get(p.batiment_id) : null;
      lignes.push({ ...p, batiment_code: b ? b.code : null, batiment_nom_fr: b ? b.nom_fr : null, batiment_nom_nl: b ? b.nom_nl : null, mois });
    }
  }
  lignes.sort((x, y) => (x.batiment_code || '~').localeCompare(y.batiment_code || '~') || (x.prochaine_echeance < y.prochaine_echeance ? -1 : x.prochaine_echeance > y.prochaine_echeance ? 1 : 0)
    || x.reference.localeCompare(y.reference));
  return { annee: an, plans: lignes, charge };
}

function compterProches(entiteId) {
  if (!require('../modules').estActif('preventif')) return { preventif_proche: null, preventif_jusqu_au: null, jours_preventif: JOURS_PROCHES };
  const d = new Date(`${jourBruxelles()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + JOURS_PROCHES);
  const jusquAu = d.toISOString().slice(0, 10);
  const n = getDb().prepare("SELECT COUNT(*) AS n FROM plans_preventifs WHERE entite_id = ? AND etat = 'actif' AND prochaine_echeance <= ?").get(entiteId, jusquAu).n;
  return { preventif_proche: n, preventif_jusqu_au: jusquAu, jours_preventif: JOURS_PROCHES };
}

module.exports = {
  calendrier, compterProches, JOURS_PROCHES,
  UNITES, TYPES_POINT, echeanceSuivante, jourBruxelles, list, get, create, update, resumeAnnulation, deactivate,
  generer, genererPour, lancer, genererMaintenant, apresPassage, rattraper, genererSeuil, apresAnnulation,
};
