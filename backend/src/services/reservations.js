/**
 * Réservations de salles (cahier des charges SAL-03 à SAL-06, SAL-12, SAL-13 ; version 0.27.0, étape 23, point 2).
 *   1. Toute personne qui a un rôle dans l'entité réserve une salle active de cette entité (module « salles ») : un
 *      créneau d'un jour (heure de Bruxelles), un objet, un nombre de personnes dans une configuration de la salle (au
 *      plus sa capacité), le bénéficiaire (son service, ou un tiers : association, autre organisme, dont le nom est
 *      exigé et le contact facultatif, SAL-13), les services liés demandés (liste « service_salle » ; transformés en
 *      tâches à l'étape 24, SAL-07) et une remarque. Tarif et caution d'un tiers : SAL-14, lot L7.
 *   2. Le créneau respecte les règles de la salle (ouverte, durée minimale et maximale, délai de prévenance minimal et
 *      maximal) : sinon 409 RESERVATION_HORS_REGLES avec les motifs. Un créneau passé : 409 CRENEAU_PASSE.
 *   3. Aucune double réservation (SAL-06) : dans la transaction qui l'enregistre, le serveur refuse une réservation dont
 *      l'occupation (créneau élargi des tampons avant et après de la salle) chevauche celle d'une réservation en attente
 *      ou confirmée de la même salle (409 RESERVATION_CONFLIT, avec les heures occupées, sans dire par qui).
 *   4. Numéro par entité, type « RS » réglable (AC-RS-2026-00001), attribué dans la même transaction (NUM-04).
 *   5. Salle à confirmation immédiate : la réservation naît « confirmee ». Salle à validation (SAL-05) : « en_attente » ;
 *      les personnes qui gèrent les salles de l'entité sont averties (reservation.a_valider) ; elles confirment, ou
 *      refusent avec un motif ; le demandeur est averti (reservation.confirmee, reservation.refusee). Une décision
 *      marque lues les alertes « à valider » des autres.
 *   6. Annulation (SAL-12) : le demandeur annule sa réservation en attente ou confirmée jusqu'au délai d'annulation de
 *      la salle avant le début (sinon 409 RESERVATION_DELAI_ANNULATION) ; qui gère les salles annule à tout moment avant
 *      la fin, avec un motif, et le demandeur est averti (reservation.annulee). Le créneau est libéré tout de suite.
 *   7. Lecture : le demandeur voit ses réservations ; qui gère les salles voit celles de l'entité (cloison SEC-01). Dans
 *      la semaine d'une salle, les autres ne voient que les heures occupées.
 *   8. Journal : création (numéro, salle, créneau, état), décision, annulation (motif). Ni l'objet ni le bénéficiaire
 *      (textes libres) ne vont au journal.
 *  10. Logistique et fermetures (0.29.0, étape 24, point 1 ; SAL-07, SAL-11) : une réservation confirmée qui demande des
 *      services liés reçoit sa demande de logistique (services/logistique-salles.js) ; une réservation annulée, refusée,
 *      fermée ou dont la salle est désactivée annule sa demande de logistique encore ouverte. Un créneau qui touche une
 *      fermeture de la salle est refusé (motif « fermeture », services/fermetures-salles.js), aussi dans la transaction.
 *      Le journal dit qu'un motif est donné (motif_donne), jamais son texte (règle 8).
 *  11. Participants et invitations (0.29.0, point 2 ; SAL-03, SAL-08) : collègues de l'entité invités (50 au plus), gardés
 *      sur la réservation ; à la confirmation, invitation .ics aux participants et au demandeur, à l'annulation d'une
 *      réservation confirmée, son retrait (services/invitations-salles.js) ; « Ajouter à mon agenda » par GET …/ical.
 *  12. Matériel avec la salle (0.30.0, étape 25, point 4 ; MAT-09) : une réservation seule (pas une série) peut commander
 *      du matériel du catalogue (materiel : [{ article_id, quantite }]) ; un prêt naît avec elle, sur son créneau, livré à
 *      la salle, en attente de l'arbitrage de qui gère le matériel (services/prets.js). Annulée ou refusée, elle annule
 *      son prêt encore actif.
 *  13. Mise en place (0.32.0, étape 26 bis ; SAL-03, SAL-07) : la réservation demande des éléments à installer
 *      (installations) parmi ceux que la salle propose (liste « installation_salle » ; un autre : 409
 *      RESERVATION_INSTALLATION). En demander ajoute le service lié « installation » s'il est actif dans l'entité (la
 *      mise en place passe par la demande de logistique). La fiche rend les éléments demandés et la mise en place de la
 *      configuration choisie (consigne FR et NL, plan présent ou non : GET /api/salles/:id/plans/:configuration_id).
 *  15. Ajustement (0.33.0, « démo », point 4) : le demandeur ajuste légèrement la disposition choisie (nombre de tables
 *      et de chaises, public au fond, position de l'écran) ; une disposition fixe (mariage) ne s'ajuste pas (409
 *      RESERVATION_DISPOSITION_FIXE). Rendu dans la fiche (ajustement), la demande de logistique, la consigne de
 *      l'installation, la fiche d'intervention et le bon de travail ; au journal, seulement qu'il y en a un. Comme les
 *      éléments à installer, un ajustement ajoute le service « installation » s'il est actif (0.33.1).
 *   9. Séries (SAL-04, point 3) : chaque semaine, ou chaque mois le même jour, jusqu'à une date (366 jours, 52 dates au
 *      plus). L'aperçu donne chaque date et ses motifs de refus (passée, règles de la salle, occupée) avant toute
 *      confirmation ; la série enregistre les dates sans motif, une réservation numérotée chacune, dans une transaction,
 *      et rend les dates écartées. Confirmer ou annuler « la série » traite aussi les suivantes, chacune selon ses règles.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { assertActif } = require('../modules');
const listes = require('./listes-valeurs');
const numerotation = require('./numerotation');

const MODULE = 'salles';
const ACTIFS = ['en_attente', 'confirmee'];
const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const gere = (user) => peut(user, 'salles:gerer');
const local = (d) => require('./gardes').maintenantLocal(d);

function lecteur(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!user.roles.length) throw new AppError(403, 'FORBIDDEN');
  assertActif(MODULE);
}
function gestion(user) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!gere(user)) throw new AppError(403, 'FORBIDDEN');
  assertActif(MODULE);
}

/** « AAAA-MM-JJ » et « HH:MM » décalés de delta minutes, heure murale (sans effet du changement d'heure) → « AAAA-MM-JJ HH:MM ». */
function decaler(date, hhmm, delta) {
  // 0.28.0 (alerte CodeQL) : texte au bon format seulement, jamais un tableau reçu d'une requête ; sinon 400.
  if (typeof date !== 'string' || typeof hhmm !== 'string') throw new AppError(400, 'VALIDATION');
  const { heureRecue, dateRecue } = require('./salles');
  dateRecue(date); heureRecue(hhmm);
  const m = Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5)) + delta;
  const jours = Math.floor(m / 1440);
  const reste = m - jours * 1440;
  const d = new Date(Date.parse(`${date}T00:00:00Z`) + jours * 86400000).toISOString().slice(0, 10);
  return `${d} ${String(Math.floor(reste / 60)).padStart(2, '0')}:${String(reste % 60).padStart(2, '0')}`;
}
/** Règle 3 : occupation d'un créneau dans une salle, tampons compris. */
const occupation = (salle, date, debut, fin) => ({ occ_debut: decaler(date, debut, -salle.tampon_avant_min), occ_fin: decaler(date, fin, salle.tampon_apres_min) });

/** Règle 3 : réservations en attente ou confirmées de la salle dont l'occupation chevauche [occDebut, occFin[. */
function conflits(salleId, { occ_debut: occDebut, occ_fin: occFin }, sauf = 0) {
  return getDb().prepare(`SELECT id, date, heure_debut, heure_fin, occ_debut, occ_fin FROM reservations WHERE salle_id = ? AND etat IN ('en_attente', 'confirmee')
    AND occ_debut < ? AND occ_fin > ? AND id <> ? ORDER BY occ_debut`).all(salleId, occFin, occDebut, sauf);
}

/** Occupations d'une salle entre deux jours (bornes comprises) : pour la semaine (services/salles.js). */
function occupationsSalle(salleId, du, au) {
  return getDb().prepare(`SELECT id, numero, demandeur_id, date, heure_debut, heure_fin, etat, objet FROM reservations
    WHERE salle_id = ? AND etat IN ('en_attente', 'confirmee') AND date BETWEEN ? AND ? ORDER BY date, heure_debut`).all(salleId, du, au);
}

const COLUMNS = `r.*, l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl, l.id AS lieu_id,
  c.libelle_fr AS configuration_libelle_fr, c.libelle_nl AS configuration_libelle_nl,
  u.first_name AS demandeur_prenom, u.last_name AS demandeur_nom, s.mode_confirmation, s.annulation_delai_h,
  rs.frequence AS serie_frequence, rs.jusqu_au AS serie_jusqu_au`;
const FROM = `reservations r JOIN salles s ON s.id = r.salle_id JOIN lieux l ON l.id = s.lieu_id JOIN listes_valeurs c ON c.id = r.configuration_id
  JOIN users u ON u.id = r.demandeur_id LEFT JOIN reservation_series rs ON rs.id = r.serie_id`;

// 0.32.0 (règle 13) : éléments à installer et mise en place de la configuration choisie.
function installationsDe(id) {
  return getDb().prepare(`SELECT v.id, v.code, v.libelle_fr, v.libelle_nl FROM reservation_installations ri JOIN listes_valeurs v ON v.id = ri.valeur_id
    WHERE ri.reservation_id = ? ORDER BY v.ordre, v.libelle_fr`).all(id);
}
function miseEnPlace(salleId, configurationId) {
  const c = getDb().prepare(`SELECT c.consigne_fr, c.consigne_nl, CASE WHEN p.fichier IS NULL THEN 0 ELSE 1 END AS has_plan FROM salle_capacites c
    LEFT JOIN salle_plans p ON p.salle_id = c.salle_id AND p.configuration_id = c.configuration_id WHERE c.salle_id = ? AND c.configuration_id = ?`).get(salleId, configurationId);
  return c || { consigne_fr: null, consigne_nl: null, has_plan: 0 };
}

function servicesDe(id) {
  return getDb().prepare(`SELECT v.id, v.code, v.libelle_fr, v.libelle_nl FROM reservation_services rs JOIN listes_valeurs v ON v.id = rs.valeur_id
    WHERE rs.reservation_id = ? ORDER BY v.ordre, v.libelle_fr`).all(id);
}

/** Règle 6 : jusqu'à quand le demandeur annule lui-même (« AAAA-MM-JJ HH:MM », heure de Bruxelles). */
const limiteAnnulation = (r) => decaler(r.date, r.heure_debut, -r.annulation_delai_h * 60);

function sortie(user, r, maintenant = new Date()) {
  const { annee: _a, sequence: _s, occ_debut: _o, occ_fin: _f, annulation_delai_h: delai, ajust_tables: _t, ajust_chaises: _c, ajust_public: _p, ajust_ecran: _e, ...reste } = r;
  const now = local(maintenant);
  const mienne = r.demandeur_id === user.id;
  const passee = decaler(r.date, r.heure_fin, 0) <= now;
  return {
    ...reste,
    demandeur: { id: r.demandeur_id, prenom: r.demandeur_prenom, nom: r.demandeur_nom },
    services: servicesDe(r.id), installations: installationsDe(r.id), ajustement: ajustementDe(r), mise_en_place: miseEnPlace(r.salle_id, r.configuration_id), participants: require('./invitations-salles').participantsDe(r.id), cles: require('./cles-salles').deLaReservation(r.id), logistique: require('./logistique-salles').demandeDe(r.id), pret: require('./prets').deLaReservation(r.id), passee: passee ? 1 : 0, annulation_jusqu_au: limiteAnnulation({ ...r, annulation_delai_h: delai }),
    peut_annuler: ACTIFS.includes(r.etat) && !passee && ((mienne && now <= limiteAnnulation({ ...r, annulation_delai_h: delai })) || gere(user)) ? 1 : 0,
    peut_decider: r.etat === 'en_attente' && !passee && gere(user) ? 1 : 0,
  };
}

function charger(user, id) {
  const r = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE r.id = ?`).get(id);
  if (!r) throw new AppError(404, 'NOT_FOUND');
  if (r.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  if (r.demandeur_id !== user.id && !gere(user)) throw new AppError(404, 'NOT_FOUND');
  return r;
}

function get(user, id) {
  lecteur(user);
  return sortie(user, charger(user, id));
}

/** Règle 7 : « miennes » pour tous ; « entite » et « a_valider » pour qui gère les salles. */
function list(user, { perimetre = 'miennes', etat, salle_id: salleId, du, au, q, a_venir: aVenir, limit = 50, offset = 0, maintenant = new Date() } = {}) {
  lecteur(user);
  if (perimetre !== 'miennes' && !gere(user)) throw new AppError(403, 'FORBIDDEN');
  const where = ['r.entite_id = ?'];
  const params = [user.entiteId];
  if (perimetre === 'miennes') { where.push('r.demandeur_id = ?'); params.push(user.id); }
  if (perimetre === 'a_valider') where.push("r.etat = 'en_attente'");
  if (etat) { where.push('r.etat = ?'); params.push(etat); }
  if (salleId) { where.push('r.salle_id = ?'); params.push(salleId); }
  if (du) { where.push('r.date >= ?'); params.push(du); }
  if (au) { where.push('r.date <= ?'); params.push(au); }
  if (aVenir) { where.push("r.date || ' ' || r.heure_fin > ?"); params.push(local(maintenant)); }
  if (q) {
    where.push('(r.numero LIKE ? OR r.objet LIKE ? OR l.nom_fr LIKE ? OR l.nom_nl LIKE ? OR l.code LIKE ? OR r.beneficiaire_nom LIKE ?)');
    const like = `%${String(q).replace(/[%_]/g, '')}%`;
    params.push(like, like, like, like, like, like);
  }
  const clause = where.join(' AND ');
  // À venir : la prochaine d'abord ; tout l'historique de ses réservations : la plus récente d'abord (0.27.0, recette des captures).
  const ordre = perimetre === 'miennes' && !aVenir ? 'r.date DESC, r.heure_debut DESC' : 'r.date, r.heure_debut';
  const total = getDb().prepare(`SELECT COUNT(*) AS n FROM ${FROM} WHERE ${clause}`).get(...params).n;
  const sql = `${clause} ORDER BY ${ordre}`;
  const rows = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE ${sql} LIMIT ? OFFSET ?`).all(...params, limit, offset);
  return { rows: rows.map((r) => sortie(user, r, maintenant)), pagination: { total, limit, offset } };
}

/** Salle de l'entité active, active, avec ses capacités et horaires (fiche du service des salles). */
function salleReservable(user, salleId) {
  const s = getDb().prepare('SELECT id, entite_id, is_active FROM salles WHERE id = ?').get(salleId);
  if (!s) throw new AppError(404, 'NOT_FOUND');
  if (s.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  if (!s.is_active) throw new AppError(409, 'SALLE_INACTIVE');
  return require('./salles').get(user, salleId);
}

/** Créneau lisible pour les courriels (« le 16/12/2026 de 10:00 à 12:00 »). */
const creneauTexte = (r, lang) => {
  const d = `${r.date.slice(8, 10)}/${r.date.slice(5, 7)}/${r.date.slice(0, 4)}`;
  return lang === 'nl' ? `op ${d} van ${r.heure_debut} tot ${r.heure_fin}` : `le ${d} de ${r.heure_debut} à ${r.heure_fin}`;
};

/** Avis d'une réservation : cloche et courriel (préférences de la personne), jamais à qui agit (règle 4 des avis). */
function avertir(db, { evenement, reservationId, destinataires, auteurId, pieces = null, modele = null }) {
  const notifications = require('./notifications');
  const courriel = require('./courriel');
  const modeles = require('./modeles-courriel');
  const preferences = require('./preferences-notification');
  const r = db.prepare(`SELECT r.id, r.entite_id, r.numero, r.date, r.heure_debut, r.heure_fin, l.code AS lieu_code, l.nom_fr, l.nom_nl
    FROM reservations r JOIN salles s ON s.id = r.salle_id JOIN lieux l ON l.id = s.lieu_id WHERE r.id = ?`).get(reservationId);
  const lien = `/reservations?reservation=${r.id}`;
  const ids = [...new Set(destinataires)].filter((u) => u && u !== auteurId);
  if (!ids.length) return;
  notifications.notifier(db, { evenement, entiteId: r.entite_id, objet: 'reservation', objetId: r.id, numero: r.numero, auteurId,
    destinataires: ids.map((userId) => ({ userId, lien })) });
  const smtp = courriel.mode() === 'smtp';
  const entite = db.prepare('SELECT nom_fr, nom_nl FROM entites WHERE id = ?').get(r.entite_id);
  for (const userId of ids) {
    const u = db.prepare('SELECT id, email, preferred_lang, is_active FROM users WHERE id = ?').get(userId);
    if (!u || !u.is_active || !u.email || (smtp && /\.invalid$/i.test(u.email))) continue;
    const voie = preferences.courriel(db, u.id, evenement, 'defaut');
    if (voie === 'aucun') continue;
    if (voie === 'resume') {
      preferences.ajouterAuResume(db, { userId: u.id, entiteId: r.entite_id, evenement, variante: 'defaut', objet: 'reservation', objetId: r.id, numero: r.numero, lien });
      continue;
    }
    const lang = u.preferred_lang === 'nl' ? 'nl' : 'fr';
    const c = modeles.composer(modele || evenement, lang, { numero: r.numero, lieu: `${r.lieu_code} · ${lang === 'nl' ? r.nom_nl : r.nom_fr}`, creneau: creneauTexte(r, lang),
      entite: entite ? entite[`nom_${lang}`] : '', lien });
    courriel.mettreEnFile(db, { destinataire: u.email, userId: u.id, entiteId: r.entite_id, langue: lang, evenement, objet: 'reservation', objetId: r.id,
      numero: r.numero, sujet: c.sujet, corps: c.corps, auteurId, ...(pieces ? { pieces: pieces(lang) } : {}) });
  }
}

/** Personnes qui gèrent les salles de l'entité (comptes et rôles actifs). */
function gestionnaires(db, entiteId) {
  const roles = rolesWith('salles:gerer');
  const inQ = roles.map(() => '?').join(', ');
  return db.prepare(`SELECT DISTINCT ur.user_id AS id FROM user_roles ur JOIN users u ON u.id = ur.user_id WHERE ur.entite_id = ? AND ur.is_active = 1
    AND u.is_active = 1 AND ur.role IN (${inQ})`).all(entiteId, ...roles).map((x) => x.id);
}

/** Règle 5 : une décision prise, les alertes « à valider » ne comptent plus. */
const alertesLues = (db, id) => db.prepare("UPDATE notifications SET lue_le = datetime('now') WHERE objet = 'reservation' AND objet_id = ? AND evenement = 'reservation.a_valider' AND lue_le IS NULL").run(id);

/** Règle 1 : salle, configuration, capacité, bénéficiaire et services, contrôlés une fois (réservation seule ou série). */
function preparer(user, data) {
  const salle = salleReservable(user, data.salle_id);
  const cap = salle.capacites.find((c) => c.configuration_id === data.configuration_id);
  if (!cap) throw new AppError(409, 'RESERVATION_CONFIGURATION');
  if (data.nombre > cap.capacite) throw new AppError(409, 'RESERVATION_CAPACITE', { capacite: cap.capacite });
  const tiers = data.beneficiaire === 'tiers';
  const nomTiers = tiers ? String(data.beneficiaire_nom || '').trim() : '';
  if (tiers && !nomTiers) throw new AppError(409, 'RESERVATION_BENEFICIAIRE');
  for (const v of data.services || []) listes.assertUsable(user.entiteId, 'service_salle', v);
  // Règle 13 : éléments à installer proposés par la salle (et encore actifs) ; ils demandent le service « installation ».
  const installations = [...new Set(data.installations || [])];
  for (const v of installations) {
    if (!salle.installations.some((i) => i.id === v && i.is_active)) throw new AppError(409, 'RESERVATION_INSTALLATION', { valeur_id: v });
  }
  const participants = require('./invitations-salles').controler(user.entiteId, data.participants || []);
  // Règle 15 (0.33.0, « démo », point 4) : ajustement léger de la disposition ; refusé pour une disposition fixe.
  const ajustement = ajustementRecu(data.ajustement);
  if (ajustement && cap.fixe) throw new AppError(409, 'RESERVATION_DISPOSITION_FIXE');
  // Règles 13 et 15 : des éléments à installer ou un ajustement demandent le service « installation » (0.33.1, R2 de la
  // recette de la 0.33.0 : sans lui, l'ajustement n'arrivait à personne).
  if (installations.length || ajustement) {
    const inst = getDb().prepare("SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = 'service_salle' AND code = 'installation' AND is_active = 1").get(user.entiteId);
    if (inst && !(data.services || []).includes(inst.id)) data.services = [...(data.services || []), inst.id];
  }
  return { salle, tiers, nomTiers, participants, installations, ajustement };
}

/** Règle 15 : ajustement reçu, null s'il ne dit rien (toutes les valeurs absentes). */
function ajustementRecu(a) {
  if (!a) return null;
  const x = { tables: a.tables ?? null, chaises: a.chaises ?? null, public_fond: a.public_fond ?? null, ecran: a.ecran ?? null };
  return Object.values(x).some((v) => v !== null) ? x : null;
}
/** Règle 15 : ajustement enregistré d'une réservation (colonnes ajust_*), null sans ajustement. */
const ajustementDe = (r) => (r.ajust_tables === null && r.ajust_chaises === null && r.ajust_public === null && r.ajust_ecran === null ? null
  : { tables: r.ajust_tables, chaises: r.ajust_chaises, public_fond: r.ajust_public, ecran: r.ajust_ecran });

/** Règles 2 et 3 pour une date : motifs de refus (« passe », règles de la salle, « occupee »). */
function motifsDate(salle, { date, debut, fin, maintenant }) {
  if (`${date} ${debut}` < local(maintenant)) return ['passe'];
  const motifs = require('./salles').motifsRefus(salle, { date, debut, fin, maintenant, sansOccupation: true });
  if (conflits(salle.id, occupation(salle, date, debut, fin)).length) motifs.push('occupee');
  return motifs;
}

/** Enregistre une réservation (dans la transaction de l'appelant) : numéro, ligne, services, journal. Rend son identifiant. */
function inserer(db, user, { salle, tiers, nomTiers, participants = [], installations = [], ajustement = null }, data, date, serieId, channel, maintenant) {
  const { heure_debut: debut, heure_fin: fin } = data;
  const occ = occupation(salle, date, debut, fin);
  if (require('./fermetures-salles').fermee(salle.id, { date, debut, fin })) throw new AppError(409, 'RESERVATION_HORS_REGLES', { motifs: ['fermeture'] });
  const deja = conflits(salle.id, occ);
  if (deja.length) throw new AppError(409, 'RESERVATION_CONFLIT', { occupe: deja.map((x) => ({ date: x.date, debut: x.heure_debut, fin: x.heure_fin })) });
  const n = numerotation.attribuer(user.entiteId, 'reservation', maintenant);
  const etat = salle.mode_confirmation === 'immediate' ? 'confirmee' : 'en_attente';
  const texte = (v) => (v && String(v).trim() ? String(v).trim() : null);
  const r = db.prepare(`INSERT INTO reservations (entite_id, numero, annee, sequence, salle_id, demandeur_id, date, heure_debut, heure_fin, occ_debut, occ_fin,
    objet, nombre, configuration_id, beneficiaire, beneficiaire_nom, beneficiaire_contact, services_remarque, etat, serie_id, ajust_tables, ajust_chaises, ajust_public, ajust_ecran)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(user.entiteId, n.numero, n.annee, n.sequence, salle.id, user.id, date, debut, fin,
    occ.occ_debut, occ.occ_fin, String(data.objet).trim(), data.nombre, data.configuration_id, tiers ? 'tiers' : 'interne', tiers ? nomTiers : null,
    tiers ? texte(data.beneficiaire_contact) : null, texte(data.services_remarque), etat, serieId,
    ajustement ? ajustement.tables : null, ajustement ? ajustement.chaises : null, ajustement ? ajustement.public_fond : null, ajustement ? ajustement.ecran : null);
  const id = r.lastInsertRowid;
  for (const v of [...new Set(data.services || [])]) db.prepare('INSERT INTO reservation_services (reservation_id, valeur_id) VALUES (?, ?)').run(id, v);
  for (const v of installations) db.prepare('INSERT INTO reservation_installations (reservation_id, valeur_id) VALUES (?, ?)').run(id, v);
  require('./invitations-salles').enregistrer(db, id, participants);
  logAudit(user.id, 'reservation.create', 'reservation', id, { numero: n.numero, salle_id: salle.id, date, debut, fin, etat, tiers: tiers ? 1 : 0,
    services: (data.services || []).length, installations: installations.length, participants: participants.length, ajustement: ajustement ? 1 : 0,
    ...(serieId ? { serie_id: serieId } : {}) }, channel, user.entiteId);
  return { id, etat };
}

/**
 * Règles 1 à 5 : enregistre une réservation. Rend la réservation. Les contrôles de créneau suivent la recherche
 * (services/salles.js) ; le refus des doubles réservations se refait dans la transaction.
 */
function create(user, data, channel = 'api', maintenant = new Date()) {
  lecteur(user);
  const salles = require('./salles');
  const p = preparer(user, data);
  const { date, heure_debut: debut, heure_fin: fin } = data;
  salles.controlerCreneau({ date, debut, fin, maintenant });
  const motifs = salles.motifsRefus(p.salle, { date, debut, fin, maintenant, sansOccupation: true });
  if (motifs.length) throw new AppError(409, 'RESERVATION_HORS_REGLES', { motifs });
  // 0.30.0 (règle 12, MAT-09) : matériel commandé avec la salle, contrôlé avant la transaction (disponibilité).
  const prets = require('./prets');
  const avecMateriel = { salleLieuId: p.salle.lieu_id, date, debut, fin, materiel: data.materiel };
  prets.controlerPourReservation(user, avecMateriel, maintenant);
  const db = getDb();
  const id = db.transaction(() => {
    const r = inserer(db, user, p, data, date, null, channel, maintenant);
    prets.pourReservation(db, user, { ...avecMateriel, reservationId: r.id, objet: data.objet, beneficiaire: data.beneficiaire, beneficiaireNom: data.beneficiaire_nom,
      beneficiaireContact: data.beneficiaire_contact, remarque: null }, channel, maintenant);
    if (r.etat === 'confirmee') require('./invitations-salles').envoyer(db, { ids: [r.id], auteurId: user.id, demandeur: true });
    if (r.etat === 'en_attente') avertir(db, { evenement: 'reservation.a_valider', reservationId: r.id, destinataires: gestionnaires(db, user.entiteId), auteurId: user.id });
    return r.id;
  })();
  require('./logistique-salles').apresConfirmation([id], maintenant);
  return sortie(user, charger(user, id), maintenant);
}

const SERIE_MAX = 52;
/**
 * Règle 9 (SAL-04) : dates d'une série, de la date du premier créneau jusqu'au jour donné (366 jours au plus) ; chaque
 * semaine, ou chaque mois le même jour (un mois qui n'a pas ce jour est sauté) ; 52 dates au plus (409 SERIE_TROP_LONGUE).
 */
function datesSerie(premier, frequence, jusquAu) {
  if (jusquAu < premier) throw new AppError(409, 'SERIE_DATES');
  if (decaler(premier, '00:00', 366 * 1440).slice(0, 10) < jusquAu) throw new AppError(409, 'SERIE_DATES');
  const dates = [];
  if (frequence === 'hebdomadaire') {
    for (let k = 0; ; k += 1) { const d = decaler(premier, '00:00', k * 7 * 1440).slice(0, 10); if (d > jusquAu) break; dates.push(d); }
  } else {
    const [a, m, j] = premier.split('-').map(Number);
    for (let k = 0; ; k += 1) {
      const mois = m - 1 + k;
      const d = new Date(Date.UTC(a + Math.floor(mois / 12), mois % 12, j));
      if (d.getUTCDate() !== j) continue;
      const s = d.toISOString().slice(0, 10);
      if (s > jusquAu) break;
      dates.push(s);
      if (k > 24) break;
    }
  }
  if (dates.length > SERIE_MAX) throw new AppError(409, 'SERIE_TROP_LONGUE', { max: SERIE_MAX, dates: dates.length });
  return dates;
}

/** Règle 9 : aperçu d'une série avant confirmation : chaque date et ses motifs de refus (vide : elle sera réservée). */
function apercuSerie(user, data, maintenant = new Date()) {
  lecteur(user);
  // 0.30.0 (règle 12) : le matériel se commande avec une réservation seule, pas avec une série.
  if ((data.materiel || []).length) throw new AppError(409, 'RESERVATION_MATERIEL_SERIE');
  const p = preparer(user, data);
  const { heure_debut: debut, heure_fin: fin } = data;
  if (typeof debut !== 'string' || typeof fin !== 'string') throw new AppError(400, 'VALIDATION');
  require('./salles').heureRecue(debut); require('./salles').heureRecue(fin);
  if (Number(fin.slice(0, 2)) * 60 + Number(fin.slice(3)) <= Number(debut.slice(0, 2)) * 60 + Number(debut.slice(3))) throw new AppError(409, 'CRENEAU_INVALIDE');
  const dates = datesSerie(data.date, data.repetition.frequence, data.repetition.jusqu_au);
  return { salle_id: p.salle.id, frequence: data.repetition.frequence, jusqu_au: data.repetition.jusqu_au,
    dates: dates.map((date) => ({ date, motifs: motifsDate(p.salle, { date, debut, fin, maintenant }) })) };
}

/**
 * Règle 9 : enregistre une série : les dates sans motif de refus, chacune avec son numéro, dans une seule transaction ;
 * les autres sont écartées et rendues. Aucune date possible : 409 SERIE_VIDE. Salle à validation : un seul avis aux
 * gestionnaires (la première date), les dates suivent dans « À valider ».
 */
function creerSerie(user, data, channel = 'api', maintenant = new Date()) {
  const apercu = apercuSerie(user, data, maintenant);
  const retenues = apercu.dates.filter((d) => !d.motifs.length).map((d) => d.date);
  if (!retenues.length) throw new AppError(409, 'SERIE_VIDE', { dates: apercu.dates });
  const p = preparer(user, data);
  const db = getDb();
  const { serieId, ids } = db.transaction(() => {
    const s = db.prepare('INSERT INTO reservation_series (entite_id, salle_id, demandeur_id, frequence, premier_jour, jusqu_au) VALUES (?, ?, ?, ?, ?, ?)')
      .run(user.entiteId, p.salle.id, user.id, data.repetition.frequence, data.date, data.repetition.jusqu_au);
    const faites = retenues.map((date) => inserer(db, user, p, data, date, s.lastInsertRowid, channel, maintenant));
    logAudit(user.id, 'reservation.serie', 'reservation_serie', s.lastInsertRowid, { salle_id: p.salle.id, frequence: data.repetition.frequence, jusqu_au: data.repetition.jusqu_au,
      creees: faites.length, ecartees: apercu.dates.length - faites.length }, channel, user.entiteId);
    if (faites[0].etat === 'en_attente') avertir(db, { evenement: 'reservation.a_valider', reservationId: faites[0].id, destinataires: gestionnaires(db, user.entiteId), auteurId: user.id });
    else require('./invitations-salles').envoyer(db, { ids: faites.map((x) => x.id), auteurId: user.id, demandeur: true });
    return { serieId: s.lastInsertRowid, ids: faites.map((x) => x.id) };
  })();
  require('./logistique-salles').apresConfirmation(ids, maintenant);
  return { serie: { id: serieId, frequence: data.repetition.frequence, jusqu_au: data.repetition.jusqu_au },
    creees: ids.map((id) => sortie(user, charger(user, id), maintenant)), ecartees: apercu.dates.filter((d) => d.motifs.length) };
}

/** Règle 9 : réservations de la même série, à partir de la date de celle-ci, encore à venir. */
function suiteDeSerie(user, r, maintenant) {
  if (!r.serie_id) return [r];
  const now = local(maintenant);
  return getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE r.serie_id = ? AND r.date >= ? ORDER BY r.date`).all(r.serie_id, r.date)
    .filter((x) => x.id === r.id || decaler(x.date, x.heure_fin, 0) > now);
}

/** Règle 5 : confirmer une réservation en attente ; serie : aussi les suivantes de sa série en attente. Un seul avis. */
function confirmer(user, id, channel = 'api', maintenant = new Date(), { serie = false } = {}) {
  gestion(user);
  const r = charger(user, id);
  if (r.etat !== 'en_attente') throw new AppError(409, 'RESERVATION_ETAT', { etat: r.etat });
  const cibles = (serie ? suiteDeSerie(user, r, maintenant) : [r]).filter((x) => x.etat === 'en_attente');
  const db = getDb();
  db.transaction(() => {
    for (const x of cibles) {
      db.prepare("UPDATE reservations SET etat = 'confirmee', decide_par = ?, decide_le = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(user.id, x.id);
      logAudit(user.id, 'reservation.confirm', 'reservation', x.id, { numero: x.numero, ...(serie ? { serie_id: r.serie_id } : {}) }, channel, r.entite_id);
      alertesLues(db, x.id);
    }
    // 0.29.0 (SAL-08) : l'invitation .ics est jointe à l'avis du demandeur ; les participants reçoivent la leur.
    const inv = require('./invitations-salles');
    const ids = cibles.map((x) => x.id);
    avertir(db, { evenement: 'reservation.confirmee', reservationId: id, destinataires: [r.demandeur_id], auteurId: user.id,
      pieces: inv.piecesPar(cibles.map((x) => ({ ...x, nom_fr: x.lieu_nom_fr, nom_nl: x.lieu_nom_nl, etat: 'confirmee' })), { annulation: false }) });
    inv.envoyer(db, { ids, auteurId: user.id });
  })();
  require('./logistique-salles').apresConfirmation(cibles.map((x) => x.id), maintenant);
  return { ...sortie(user, charger(user, id), maintenant), traitees: cibles.length };
}

/** Règle 5 : refuser une réservation en attente, avec un motif ; le créneau est libéré. */
function refuser(user, id, motif, channel = 'api', maintenant = new Date()) {
  gestion(user);
  const r = charger(user, id);
  if (r.etat !== 'en_attente') throw new AppError(409, 'RESERVATION_ETAT', { etat: r.etat });
  const db = getDb();
  db.transaction(() => {
    db.prepare("UPDATE reservations SET etat = 'refusee', motif = ?, decide_par = ?, decide_le = datetime('now'), updated_at = datetime('now') WHERE id = ?")
      .run(motif.trim(), user.id, id);
    logAudit(user.id, 'reservation.refuse', 'reservation', id, { numero: r.numero, motif_donne: 1 }, channel, r.entite_id);
    alertesLues(db, id);
    require('./logistique-salles').annulerPour(db, id);
    require('./prets').annulerPourReservation(db, user, id, channel);
    avertir(db, { evenement: 'reservation.refusee', reservationId: id, destinataires: [r.demandeur_id], auteurId: user.id });
  })();
  return sortie(user, charger(user, id), maintenant);
}

/** Règle 6 : annuler. Le demandeur jusqu'au délai ; qui gère les salles avant la fin, avec un motif. */
/** Règle 6 : qui annule cette réservation, et à quel titre ; lève l'erreur sinon. */
function droitAnnulation(user, r, motif, maintenant) {
  if (!ACTIFS.includes(r.etat)) throw new AppError(409, 'RESERVATION_ETAT', { etat: r.etat });
  const now = local(maintenant);
  if (decaler(r.date, r.heure_fin, 0) <= now) throw new AppError(409, 'RESERVATION_PASSEE');
  const mienne = r.demandeur_id === user.id;
  const dansLeDelai = now <= limiteAnnulation(r);
  const commeGestionnaire = gere(user) && !(mienne && dansLeDelai);
  if (!commeGestionnaire && !mienne) throw new AppError(403, 'FORBIDDEN');
  if (!commeGestionnaire && !dansLeDelai) throw new AppError(409, 'RESERVATION_DELAI_ANNULATION', { jusqu_au: limiteAnnulation(r) });
  if (commeGestionnaire && !(motif && motif.trim())) throw new AppError(409, 'RESERVATION_MOTIF');
  return { mienne, commeGestionnaire };
}

/**
 * Règle 6 : annuler. Le demandeur jusqu'au délai ; qui gère les salles avant la fin, avec un motif. serie (règle 9) :
 * aussi les suivantes de sa série que la même personne peut annuler ; les autres restent (rendues dans gardees).
 */
function annuler(user, id, motif, channel = 'api', maintenant = new Date(), { serie = false } = {}) {
  lecteur(user);
  const r = charger(user, id);
  droitAnnulation(user, r, motif, maintenant);
  const cibles = [];
  const gardees = [];
  for (const x of serie ? suiteDeSerie(user, r, maintenant) : [r]) {
    try { cibles.push({ x, ...droitAnnulation(user, x, motif, maintenant) }); } catch { if (ACTIFS.includes(x.etat)) gardees.push({ id: x.id, numero: x.numero, date: x.date }); }
  }
  const texte = motif && motif.trim() ? motif.trim() : null;
  const db = getDb();
  db.transaction(() => {
    for (const { x, commeGestionnaire } of cibles) {
      db.prepare("UPDATE reservations SET etat = 'annulee', motif = ?, annule_par = ?, annule_le = datetime('now'), updated_at = datetime('now') WHERE id = ?")
        .run(texte, user.id, x.id);
      logAudit(user.id, 'reservation.cancel', 'reservation', x.id, { numero: x.numero, motif_donne: texte ? 1 : 0, par: commeGestionnaire ? 'gestionnaire' : 'demandeur',
        ...(serie && r.serie_id ? { serie_id: r.serie_id } : {}) }, channel, r.entite_id);
      alertesLues(db, x.id);
      require('./logistique-salles').annulerPour(db, x.id);
      require('./prets').annulerPourReservation(db, user, x.id, channel);
    }
    // 0.29.0 (SAL-08) : les participants des dates confirmées reçoivent l'annulation, avec le fichier qui retire le rendez-vous.
    const inv = require('./invitations-salles');
    const confirmees = cibles.filter(({ x }) => x.etat === 'confirmee').map(({ x }) => x);
    if (confirmees.length) inv.envoyer(db, { ids: confirmees.map((x) => x.id), auteurId: user.id, annulation: true });
    if (r.demandeur_id !== user.id) avertir(db, { evenement: 'reservation.annulee', reservationId: id, destinataires: [r.demandeur_id], auteurId: user.id,
      pieces: confirmees.length ? inv.piecesPar(confirmees.map((x) => ({ ...x, nom_fr: x.lieu_nom_fr, nom_nl: x.lieu_nom_nl })), { annulation: true }) : null });
  })();
  return { ...sortie(user, charger(user, id), maintenant), traitees: cibles.length, gardees };
}

/**
 * Règle 10 : annulation par une fermeture ou la désactivation de la salle (cause « fermeture » ou « salle »), dans la
 * transaction de l'appelant : motif dans la langue du demandeur, qui est averti par un courriel qui dit la cause (avec
 * le fichier .ics d'annulation si elle était confirmée, 0.30.0) ; demande de logistique annulée.
 */
function annulerParLeSysteme(db, user, id, motifs, cause, channel = 'api') {
  const r = db.prepare(`SELECT r.id, r.numero, r.entite_id, r.etat, r.demandeur_id, u.preferred_lang FROM reservations r JOIN users u ON u.id = r.demandeur_id WHERE r.id = ?`).get(id);
  if (!r || !ACTIFS.includes(r.etat)) return false;
  const texte = (r.preferred_lang === 'nl' ? motifs.nl : motifs.fr).slice(0, 500);
  db.prepare("UPDATE reservations SET etat = 'annulee', motif = ?, annule_par = ?, annule_le = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(texte, user.id, id);
  logAudit(user.id, 'reservation.cancel', 'reservation', id, { numero: r.numero, motif_donne: 1, par: cause }, channel, r.entite_id);
  alertesLues(db, id);
  const inv = require('./invitations-salles');
  // 0.30.0 (point 0, R1 de la recette de la 0.29.0) : le demandeur d'une réservation confirmée reçoit aussi le fichier
  // qui retire le rendez-vous de son agenda, comme les participants. R2 : le courriel dit la cause (modèle
  // « reservation.annulee.fermeture » ou « reservation.annulee.salle »), pas « par le gestionnaire des réservations ».
  const pieces = r.etat === 'confirmee' ? inv.piecesPar(inv.lignes(db, [id]), { annulation: true }) : null;
  if (r.etat === 'confirmee') inv.envoyer(db, { ids: [id], auteurId: user.id, annulation: true });
  avertir(db, { evenement: 'reservation.annulee', reservationId: id, destinataires: [r.demandeur_id], auteurId: user.id, pieces,
    modele: `reservation.annulee.${cause === 'fermeture' ? 'fermeture' : 'salle'}` });
  require('./logistique-salles').annulerPour(db, id);
  require('./prets').annulerPourReservation(db, user, id, channel);
  return true;
}

/** Règle 10 : réservations en attente ou confirmées d'une salle, pas encore finies (désactivation de la salle). */
function aVenirDeLaSalle(salleId, maintenant = new Date()) {
  return getDb().prepare(`SELECT id, numero, date, heure_debut, heure_fin FROM reservations WHERE salle_id = ? AND etat IN ('en_attente', 'confirmee')
    AND date || ' ' || heure_fin > ? ORDER BY date, heure_debut`).all(salleId, local(maintenant));
}

function resumeAnnulation(user, id, motif) {
  lecteur(user);
  const r = charger(user, id);
  if (!ACTIFS.includes(r.etat)) throw new AppError(409, 'RESERVATION_ETAT', { etat: r.etat });
  return { action: 'annuler_reservation', reservation: { id: r.id, numero: r.numero, salle: `${r.lieu_code} · ${r.lieu_nom_fr}`, date: r.date, debut: r.heure_debut, fin: r.heure_fin }, motif: motif || null };
}

module.exports = { gestionnaires, annulerParLeSysteme, aVenirDeLaSalle, list, get, create, apercuSerie, creerSerie, datesSerie, confirmer, refuser, annuler, resumeAnnulation, conflits, occupation, occupationsSalle, decaler, gere };
