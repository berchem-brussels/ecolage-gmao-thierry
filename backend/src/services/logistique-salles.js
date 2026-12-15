/**
 * Logistique des réservations de salles (cahier des charges SAL-07 ; version 0.29.0, étape 24, point 1).
 *   1. Une réservation confirmée qui demande des services liés (liste « service_salle » : installation, nettoyage,
 *      matériel, clés…) reçoit une demande de logistique pour le service technique, au plus tôt 14 jours avant son
 *      jour (DELAI_JOURS) : tout de suite à la confirmation quand elle est proche, sinon par le contrôle des alertes de
 *      15 minutes (services/avis.js ; aucun minuteur de plus, E-53). Une seule demande par réservation, jamais recréée,
 *      même annulée par le service (demandes.reservation_id, unique).
 *   2. La demande est au nom du demandeur de la réservation, sur le local de la salle, dans la catégorie « Aménagement
 *      d'un local » (à défaut son domaine ; sans l'une ni l'autre, active, rien n'est créé et le journal du conteneur le
 *      dit). Elle arrive « À qualifier » sans passer par le chef de service (elle découle d'une réservation déjà décidée)
 *      et le service technique en est averti comme de toute demande nouvelle (services/avis.js, règle 9).
 *   3. Une tâche par service coché, datée et à l'heure : avant le créneau pour l'installation, le matériel et les clés
 *      (pendant le tampon avant de la salle, 30 minutes au moins ; 15 pour les clés), après le créneau pour le nettoyage
 *      (pendant le tampon après, 30 minutes au moins). Corps de métier proposé par le service (manutention, propreté),
 *      s'il est actif dans l'entité. La remarque de la réservation devient la consigne de chaque tâche. Le service
 *      technique les affecte ensuite (planning, ouvriers proposés) ; elles ne démarrent qu'après la qualification.
 *   4. Réservation annulée, refusée, fermée ou salle désactivée : la demande de logistique encore ouverte passe
 *      « Annulée » (passage du service, système, commentaire qui cite la réservation) et ses tâches ouvertes sont
 *      annulées avec elle (services/cycle.js) ; les ouvriers en sont avertis.
 *   5. Journal : demande créée (avec reservation_id), tâches créées (auto « reservation »), passage automatique.
 *   6. Mise en place (0.32.0, étape 26 bis ; SAL-07) : la description de la demande dit la disposition choisie et les
 *      éléments à installer ; la tâche « installation » reçoit en consigne la consigne de la configuration (langue de la
 *      demande), les éléments à installer, puis la remarque de la réservation. La fiche d'intervention et le bon de
 *      travail de chaque tâche de la demande montrent la disposition, sa consigne, son plan et les éléments à installer
 *      (miseEnPlaceDe), lus au moment de l'affichage : un plan remplacé ensuite est celui qui s'affiche.
 *   3 bis. Installation (0.33.0, « démo », point 3) : la tâche « installation » n'a ni jour ni heure imposés ; elle porte
 *      une échéance « prête pour » (ECHEANCE_MARGE_MIN avant le début de la réservation, ramenée à la fin de la dernière
 *      plage ouvrée de l'entité si elle tombe hors des heures : réunion à 9 h, salle prête pour 8 h ; réunion à 19 h,
 *      salle prête avant la fin de la journée des ouvriers), deux ouvriers prévus (OUVRIERS_INSTALLATION) et la durée
 *      d'installation de la configuration (à défaut celle de la règle 3). Le chef de service la place dans le planning ;
 *      une installation encore sans personne est signalée au service (services/avis.js, règle 16).
 *   8. Ajustement (0.33.0, « démo », point 4) : l'ajustement de la disposition par le demandeur (tables, chaises, public au
 *      fond, écran) s'écrit dans la description, en deuxième ligne de la consigne de l'installation (« Ajusté : … ») et
 *      dans la mise en place rendue (ajustement).
 *   7. Écran et ordinateur (0.33.0, « démo », point 2) : le service « informatique » est installé par le service
 *      informatique, jamais par les ouvriers. Il ne donne ni tâche ni demande de logistique ; la GMAO ne fait pas la
 *      demande au service informatique : la description de la demande de logistique, la fiche d'intervention et le bon
 *      de travail le disent (informatique = 1).
 */
const { getDb } = require('../database');
const { logAudit } = require('../audit');

const DELAI_JOURS = 14;
const REGLES = {
  installation: { avant: true, corps: 'manutention', min: 30 },
  materiel: { avant: true, corps: 'manutention', min: 30 },
  cles: { avant: true, corps: null, min: 15 },
  nettoyage: { avant: false, corps: 'proprete', min: 30 },
};
const REGLE_AUTRE = { avant: true, corps: null, min: 30 };
// Règle 3 bis : la salle prête une heure avant le début ; deux ouvriers prévus pour une installation.
const ECHEANCE_MARGE_MIN = 60;
const OUVRIERS_INSTALLATION = 2;
// Règle 7 : service qui ne donne aucune tâche au service technique (écran et ordinateur, par le service informatique).
const INFORMATIQUE = 'informatique';
const SYSTEME = { id: null, roles: [], lang: 'fr', entiteId: null };

const local = (d) => require('./gardes').maintenantLocal(d);
const plusJours = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const enMinutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const enHeure = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Règle 3 : jour, heure et durée d'une tâche, avant ou après le créneau de la réservation. */
function horaire(r, regle) {
  if (regle.avant) {
    const duree = Math.max(regle.min, r.tampon_avant_min || 0);
    const debut = Math.max(0, enMinutes(r.heure_debut) - duree);
    return { date: r.date, heure: enHeure(debut), duree: Math.max(15, enMinutes(r.heure_debut) - debut) };
  }
  const duree = Math.max(regle.min, r.tampon_apres_min || 0);
  const fin = enMinutes(r.heure_fin);
  // Une réservation qui finit à minuit (ou presque) : le nettoyage passe au lendemain matin, à 08:00.
  if (fin + 15 > 24 * 60 - 1) return { date: plusJours(r.date, 1), heure: '08:00', duree };
  return { date: r.date, heure: enHeure(fin), duree: Math.min(duree, 24 * 60 - 1 - fin) };
}

/** Règle 8 (0.33.0, point 4) : ajustement de la disposition par le demandeur, en clair ; null sans ajustement. */
const ECRAN = { fr: { devant: 'devant', fond: 'au fond', milieu: 'au milieu', gauche: 'à gauche', droite: 'à droite' },
  nl: { devant: 'vooraan', fond: 'achteraan', milieu: 'in het midden', gauche: 'links', droite: 'rechts' } };
function texteAjustement(a, lang) {
  if (!a) return null;
  const l = lang === 'nl' ? 'nl' : 'fr';
  const parts = l === 'nl'
    ? [a.tables !== null && a.tables !== undefined ? `${a.tables} tafels` : null, a.chaises !== null && a.chaises !== undefined ? `${a.chaises} stoelen` : null,
      a.public_fond === 1 ? 'publiek achteraan' : a.public_fond === 0 ? 'geen publiek achteraan' : null, a.ecran ? `scherm ${ECRAN.nl[a.ecran]}` : null]
    : [a.tables !== null && a.tables !== undefined ? `${a.tables} tables` : null, a.chaises !== null && a.chaises !== undefined ? `${a.chaises} chaises` : null,
      a.public_fond === 1 ? 'public au fond' : a.public_fond === 0 ? 'sans public au fond' : null, a.ecran ? `écran ${ECRAN.fr[a.ecran]}` : null];
  const t = parts.filter(Boolean).join(', ');
  return t || null;
}
const ajustementDe = (r) => (r.ajust_tables === null && r.ajust_chaises === null && r.ajust_public === null && r.ajust_ecran === null ? null
  : { tables: r.ajust_tables, chaises: r.ajust_chaises, public_fond: r.ajust_public, ecran: r.ajust_ecran });

/** Règle 3 bis : échéance « prête pour » de l'installation (heure locale AAAA-MM-JJ HH:MM). */
function echeanceInstallation(r) {
  const limite = require('./reservations').decaler(r.date, r.heure_debut, -ECHEANCE_MARGE_MIN);
  const plage = require('./logistique-prets').plages(r.entite_id);
  for (let i = 0; i <= DELAI_JOURS; i += 1) {
    const date = plusJours(limite.slice(0, 10), -i);
    const h = plage(date);
    if (!h) continue;
    const m = i === 0 ? Math.min(h.c, enMinutes(limite.slice(11, 16))) : h.c;
    if (m < h.o) continue;
    return `${date} ${enHeure(m)}`;
  }
  return limite;
}

/** Règle 2 : catégorie de la demande de logistique dans l'entité (nature, sinon domaine), active ; null sinon. */
function categorie(db, entiteId) {
  return db.prepare(`SELECT id FROM categories WHERE entite_id = ? AND is_active = 1 AND code IN ('amenagement_local', 'amenagement')
    ORDER BY CASE code WHEN 'amenagement_local' THEN 0 ELSE 1 END LIMIT 1`).get(entiteId)?.id ?? null;
}

const corpsMetier = (db, entiteId, code) => (code ? db.prepare(`SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = 'corps_metier' AND code = ?
  AND is_active = 1`).get(entiteId, code)?.id ?? null : null);

function reservation(db, id) {
  return db.prepare(`SELECT r.id, r.entite_id, r.numero, r.date, r.heure_debut, r.heure_fin, r.etat, r.demandeur_id, r.services_remarque, r.nombre,
    r.salle_id, r.configuration_id, cv.libelle_fr AS configuration_libelle_fr, cv.libelle_nl AS configuration_libelle_nl, sc.consigne_fr, sc.consigne_nl, sc.duree_installation_min,
    r.ajust_tables, r.ajust_chaises, r.ajust_public, r.ajust_ecran,
    s.lieu_id, s.tampon_avant_min, s.tampon_apres_min, l.code AS lieu_code, l.nom_fr, l.nom_nl, u.preferred_lang
    FROM reservations r JOIN salles s ON s.id = r.salle_id JOIN lieux l ON l.id = s.lieu_id JOIN users u ON u.id = r.demandeur_id
    JOIN listes_valeurs cv ON cv.id = r.configuration_id LEFT JOIN salle_capacites sc ON sc.salle_id = r.salle_id AND sc.configuration_id = r.configuration_id
    WHERE r.id = ?`).get(id);
}
// Règle 6 : éléments à installer demandés par la réservation.
const installationsDe = (db, id) => db.prepare(`SELECT v.id, v.code, v.libelle_fr, v.libelle_nl FROM reservation_installations ri JOIN listes_valeurs v ON v.id = ri.valeur_id
  WHERE ri.reservation_id = ? ORDER BY v.ordre, v.libelle_fr`).all(id);
const servicesDe = (db, id) => db.prepare(`SELECT v.code, v.libelle_fr, v.libelle_nl FROM reservation_services rs JOIN listes_valeurs v ON v.id = rs.valeur_id
  WHERE rs.reservation_id = ? ORDER BY v.ordre, v.libelle_fr`).all(id).filter((s) => s.code !== INFORMATIQUE);
/** Règle 7 : la réservation demande-t-elle l'écran et l'ordinateur au service informatique ? */
const informatiqueDe = (db, id) => !!db.prepare(`SELECT 1 FROM reservation_services rs JOIN listes_valeurs v ON v.id = rs.valeur_id
  WHERE rs.reservation_id = ? AND v.code = ?`).get(id, INFORMATIQUE);

/** Règle 1 : la réservation attend-elle encore sa demande de logistique ? */
function aGenerer(db, r, maintenant) {
  if (!r || r.etat !== 'confirmee') return false;
  const aujourdhui = local(maintenant).slice(0, 10);
  if (r.date < aujourdhui || r.date > plusJours(aujourdhui, DELAI_JOURS)) return false;
  if (`${r.date} ${r.heure_fin}` <= local(maintenant)) return false;
  if (db.prepare('SELECT 1 FROM demandes WHERE reservation_id = ?').get(r.id)) return false;
  return servicesDe(db, r.id).length > 0;
}

/**
 * Règles 1 à 3 : crée la demande de logistique d'une réservation et ses tâches, si elle en attend une. Hors de toute
 * transaction (la création d'une demande ouvre la sienne) ; rend l'identifiant de la demande ou null.
 */
function genererPour(reservationId, maintenant = new Date()) {
  const db = getDb();
  const r = reservation(db, reservationId);
  if (!aGenerer(db, r, maintenant)) return null;
  const categorieId = categorie(db, r.entite_id);
  if (!categorieId) { console.error(`[LOGISTIQUE] ${r.numero} : aucune catégorie « Aménagement » active, demande non créée`); return null; }
  const services = servicesDe(db, r.id);
  const lang = r.preferred_lang === 'nl' ? 'nl' : 'fr';
  const jour = `${r.date.slice(8, 10)}/${r.date.slice(5, 7)}/${r.date.slice(0, 4)}`;
  const salle = `${r.lieu_code} · ${lang === 'nl' ? r.nom_nl : r.nom_fr}`;
  const liste = services.map((s) => (lang === 'nl' ? s.libelle_nl : s.libelle_fr).toLowerCase()).join(', ');
  // Règle 6 : disposition et éléments à installer.
  const installations = installationsDe(db, r.id).map((x) => (lang === 'nl' ? x.libelle_nl : x.libelle_fr).toLowerCase());
  const disposition = lang === 'nl' ? r.configuration_libelle_nl : r.configuration_libelle_fr;
  // Règle 8 (0.33.0, point 4) : ajustement du demandeur, dans la description et la consigne de l'installation.
  const ajust = texteAjustement(ajustementDe(r), lang);
  const ligneAjust = ajust ? `${lang === 'nl' ? 'Aangepast' : 'Ajusté'} : ${ajust}` : null;
  const mep = lang === 'nl'
    ? ` Opstelling: ${disposition} (${r.nombre} personen).${ajust ? ` Aangepast: ${ajust}.` : ''}${installations.length ? ` Te installeren: ${installations.join(', ')}.` : ''}`
    : ` Disposition : ${disposition} (${r.nombre} personnes).${ajust ? ` Ajusté : ${ajust}.` : ''}${installations.length ? ` À installer : ${installations.join(', ')}.` : ''}`;
  const informatique = !informatiqueDe(db, r.id) ? '' : (lang === 'nl'
    ? ' Scherm en computer: door de informaticadienst, op aanvraag van de aanvrager.' : ' Écran et ordinateur : par le service informatique, à la demande du demandeur.');
  const description = (lang === 'nl'
    ? `Logistiek van zaalreservatie ${r.numero} (${salle}, op ${jour} van ${r.heure_debut} tot ${r.heure_fin}): ${liste}.`
    : `Logistique de la réservation de salle ${r.numero} (${salle}, le ${jour} de ${r.heure_debut} à ${r.heure_fin}) : ${liste}.`) + mep + informatique;
  const consigneConf = lang === 'nl' ? r.consigne_nl : r.consigne_fr;
  const consignesInstallation = [consigneConf, ligneAjust, installations.length ? `${lang === 'nl' ? 'Te installeren' : 'À installer'} : ${installations.join(', ')}` : null,
    r.services_remarque].filter(Boolean).join('\n') || null;
  const taches = require('./taches');
  // Règles 2 et 3 : la demande et ses tâches dans une seule transaction (création de la demande, puis ceci).
  const apres = (tx, demandeId) => {
    let rang = 0;
    for (const s of services) {
      const regle = REGLES[s.code] || REGLE_AUTRE;
      // Règle 3 bis : l'installation, sans jour ni heure, avec son échéance, ses ouvriers prévus et sa durée.
      const installation = s.code === 'installation';
      const h = installation
        ? { date: null, heure: null, duree: r.duree_installation_min || Math.max(regle.min, r.tampon_avant_min || 0), echeance: echeanceInstallation(r), ouvriers: OUVRIERS_INSTALLATION }
        : { ...horaire(r, regle), echeance: null, ouvriers: null };
      rang += 1;
      const titre = `${lang === 'nl' ? s.libelle_nl : s.libelle_fr} · ${r.numero}`.slice(0, 200);
      const corps = corpsMetier(tx, r.entite_id, regle.corps);
      const consignes = s.code === 'installation' ? (consignesInstallation ? consignesInstallation.slice(0, 2000) : null)
        : (r.services_remarque ? r.services_remarque.slice(0, 2000) : null);
      const t = tx.prepare(`INSERT INTO demande_taches (demande_id, entite_id, rang, titre, consignes, corps_metier_id, duree_estimee_min, date_prevue, heure_debut,
        echeance, ouvriers_prevus, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)`)
        .run(demandeId, r.entite_id, rang, titre, consignes, corps, h.duree, h.date, h.heure, h.echeance, h.ouvriers);
      logAudit(null, 'tache.create', 'tache', t.lastInsertRowid, { numero: tx.prepare('SELECT numero FROM demandes WHERE id = ?').get(demandeId).numero, rang,
        titre_longueur: titre.length, consignes_donnees: consignes ? 1 : 0, corps_metier_id: corps, duree_estimee_min: h.duree, date_prevue: h.date,
        echeance: h.echeance, ouvriers_prevus: h.ouvriers, auto: 'reservation' },
      'systeme', r.entite_id);
    }
    taches.suivreDate(tx, SYSTEME, demandeId, 'systeme');
  };
  return require('./demandes').create({ ...SYSTEME, entiteId: r.entite_id }, { lieu_id: r.lieu_id, categorie_id: categorieId, description: description.slice(0, 2000), langue: lang },
    'systeme', { reservation: { id: r.id, entiteId: r.entite_id, demandeurId: r.demandeur_id, apres } });
}

/** Règle 1 : passage du contrôle des alertes ; rend le nombre de demandes créées. Chaque réservation à part. */
function generer(maintenant = new Date()) {
  if (!require('../modules').estActif('salles') || !require('../modules').estActif('demandes')) return 0;
  const db = getDb();
  const aujourdhui = local(maintenant).slice(0, 10);
  const ids = db.prepare(`SELECT r.id FROM reservations r WHERE r.etat = 'confirmee' AND r.date BETWEEN ? AND ?
    AND EXISTS (SELECT 1 FROM reservation_services rs JOIN listes_valeurs v ON v.id = rs.valeur_id WHERE rs.reservation_id = r.id
      AND v.code <> ?)
    AND NOT EXISTS (SELECT 1 FROM demandes d WHERE d.reservation_id = r.id) ORDER BY r.date, r.heure_debut`).all(aujourdhui, plusJours(aujourdhui, DELAI_JOURS), INFORMATIQUE).map((x) => x.id);
  let n = 0;
  for (const id of ids) {
    try { if (genererPour(id, maintenant)) n += 1; } catch (e) { console.error('[LOGISTIQUE]', id, e.message); }
  }
  return n;
}

/** Après la confirmation d'une réservation (ou d'une série) : demandes proches créées tout de suite ; une erreur n'annule rien. */
function apresConfirmation(ids, maintenant = new Date()) {
  for (const id of ids) {
    try { genererPour(id, maintenant); } catch (e) { console.error('[LOGISTIQUE]', id, e.message); }
  }
}

/**
 * Règle 4 : dans la transaction qui annule, refuse ou ferme la réservation : sa demande de logistique encore ouverte
 * passe « Annulée » (passage du service actif dans la table), ses tâches ouvertes avec elle. Rend l'état d'arrivée ou null.
 */
function annulerPour(db, reservationId) {
  const cycle = require('./cycle');
  const { COLONNES_TRANSITION } = cycle;
  const d = db.prepare(`SELECT d.id, d.entite_id, d.numero, d.etat, d.demandeur_id, d.beneficiaire_id, d.priorite, d.categorie_id, d.prise_en_charge_le,
    d.echeance_le, d.date_convenue, d.etat_depuis, d.attente_suspend, d.service_id, d.langue, r.numero AS reservation_numero
    FROM demandes d JOIN reservations r ON r.id = d.reservation_id WHERE d.reservation_id = ?`).get(reservationId);
  if (!d) return null;
  const t = db.prepare(`SELECT ${COLONNES_TRANSITION} FROM demande_transitions WHERE de_etat = ? AND vers_etat = 'annulee' AND acteur = 'service' AND is_active = 1
    AND via IS NULL`).get(d.etat);
  if (!t) return null;
  const commentaire = d.langue === 'nl' ? `Zaalreservatie ${d.reservation_numero} geannuleerd.` : `Réservation de salle ${d.reservation_numero} annulée.`;
  cycle.executer(db, SYSTEME, d, t, { commentaire, auto: 'reservation' }, 'systeme');
  return 'annulee';
}

/**
 * Règle 6 : mise en place pour une demande de logistique de réservation (fiche d'intervention, bon de travail) ; null pour
 * une autre demande. Rend la réservation, la salle et la configuration, la consigne FR et NL, le plan (présent ou non)
 * et les éléments à installer. Sans contrôle de droit : l'appelant a déjà contrôlé l'accès à la tâche.
 */
function miseEnPlaceDe(demandeId) {
  const db = getDb();
  const d = db.prepare('SELECT reservation_id FROM demandes WHERE id = ?').get(demandeId);
  if (!d || !d.reservation_id) return null;
  const r = reservation(db, d.reservation_id);
  if (!r) return null;
  const plan = db.prepare('SELECT created_at FROM salle_plans WHERE salle_id = ? AND configuration_id = ?').get(r.salle_id, r.configuration_id);
  return { reservation_id: r.id, reservation_numero: r.numero, salle_id: r.salle_id, configuration_id: r.configuration_id, nombre: r.nombre,
    configuration_libelle_fr: r.configuration_libelle_fr, configuration_libelle_nl: r.configuration_libelle_nl,
    consigne_fr: r.consigne_fr, consigne_nl: r.consigne_nl, has_plan: plan ? 1 : 0, plan_at: plan ? plan.created_at : null,
    installations: installationsDe(db, r.id), informatique: informatiqueDe(db, r.id) ? 1 : 0, ajustement: ajustementDe(r) };
}

/** Demande de logistique d'une réservation (numéro et état), pour sa fiche ; null sans demande. */
const demandeDe = (reservationId) => getDb().prepare('SELECT id, numero, etat FROM demandes WHERE reservation_id = ?').get(reservationId) || null;

module.exports = { genererPour, generer, apresConfirmation, annulerPour, demandeDe, miseEnPlaceDe, horaire, echeanceInstallation, texteAjustement, DELAI_JOURS, REGLES, ECHEANCE_MARGE_MIN };
