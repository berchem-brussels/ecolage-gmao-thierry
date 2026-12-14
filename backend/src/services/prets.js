/**
 * Prêts de matériel (cahier des charges MAT-03, MAT-09 ; version 0.30.0, étape 25, points 3 et 4).
 *   1. Toute personne qui a un rôle dans l'entité demande un prêt (module « materiel ») : début et fin « AAAA-MM-JJ
 *      HH:MM » (heure de Bruxelles ; le début est à venir, le prêt dure au plus 60 jours et commence dans l'année), un
 *      objet (pour quoi), le retrait au lieu de stockage ou la livraison à un lieu actif de l'entité, le bénéficiaire (son
 *      service, ou un tiers dont le nom est exigé et le contact facultatif), une remarque, et des lignes : article actif
 *      de l'entité et quantité, chaque article une fois.
 *   2. Disponibilité (MAT-02, services/materiel.js) : chaque quantité demandée est au plus la quantité disponible sur la
 *      période (préparation et retour de l'article compris), contrôlée avant et dans la transaction qui enregistre le
 *      prêt ; sinon 409 PRET_INDISPONIBLE avec, par article, la quantité disponible. Un prêt en attente retient la
 *      quantité demandée, comme une réservation de salle en attente retient son créneau.
 *   3. Numéro par entité, type « PR » réglable (AC-PR-2026-00001), attribué dans la même transaction (NUM-04).
 *   4. Arbitrage (MAT-03) : tout prêt naît « en_attente » ; les personnes qui gèrent le matériel de l'entité sont
 *      averties (pret.a_valider). Elles accordent, article par article, une quantité de zéro à la quantité demandée (au
 *      moins un article), dans la limite de ce qui est disponible sans ce prêt (409 PRET_INDISPONIBLE) ; ou refusent avec
 *      un motif. Le demandeur est averti (pret.confirmee, variante « reduite » si une quantité est réduite ;
 *      pret.refusee). Une décision marque lues les alertes « à valider » des autres.
 *   5. Annulation : le demandeur annule son prêt en attente ou accordé tant qu'il n'a pas commencé (409 PRET_COMMENCE) ;
 *      qui gère le matériel l'annule avant sa fin, avec un motif, et le demandeur est averti (pret.annulee). Le matériel
 *      est libéré tout de suite.
 *   6. Lecture : le demandeur voit ses prêts ; qui gère le matériel voit ceux de l'entité (cloison SEC-01). Sur un prêt en
 *      attente, qui gère lit pour chaque article la quantité disponible sans ce prêt (aide à l'arbitrage).
 *   7. Journal : création (numéro, période, mode, lignes : article et quantité), décision (quantités accordées, réduite),
 *      refus et annulation (motif_donne). Ni l'objet, ni le bénéficiaire, ni la remarque (textes libres).
 *   8. Matériel avec une salle (MAT-09, point 4) : une réservation de salle peut demander du matériel ; un prêt naît avec
 *      elle, sur le créneau de la réservation (début et fin du jour réservé), livré à la salle, joint à la réservation
 *      (reservation_id), dans la même transaction (services/reservations.js). La réservation annulée ou refusée annule son
 *      prêt encore en attente ou accordé (pret.annulee, variante « reservation »).
 *   9. 0.31.0 (étape 26, point 1 ; MAT-04) : un prêt accordé reçoit une demande de logistique et ses tâches
 *      (services/logistique-prets.js) ; le prêt annulé annule sa demande de logistique encore ouverte.
 *  10. 0.31.0 (point 2 ; MAT-06) : remise. Qui gère le matériel remet un prêt accordé, de sept jours avant son début
 *      jusqu'à sa fin : quantité sortie de chaque article (de 0 à la quantité accordée, défaut : accordée ; au moins un
 *      article), numéros des unités sorties pour un article suivi à l'unité (autant que la quantité sortie, unités
 *      actives de l'article, ni hors service ni déjà sorties avec un autre prêt), nom de la personne qui reçoit le
 *      matériel (2 à 120 caractères). Le prêt passe « remis » ; il n'est plus annulable. Signature de la personne qui
 *      reçoit, dessinée sur l'écran (comme celle d'une intervention, OUV-09), facultative ; une par moment (remise,
 *      retour), refaite tant que le prêt est dans l'état du moment. Un prêt remis dont la fin est passée est « en retard ».
 *      Rappel de retour au demandeur 24 heures avant la fin d'un prêt remis, une fois ; en retard, avis au demandeur et à
 *      qui gère le matériel, une fois (materiel.rappel_retour, contrôle des alertes de 15 minutes).
 *  11. 0.31.0 (point 3 ; MAT-05) : retour. Qui gère enregistre le retour d'un prêt remis, article par article : quantités
 *      manquantes et abîmées (le reste revient complet ; somme au plus la quantité sortie), ou l'état de chaque unité
 *      sortie (complet, manquant, abîmé). Chaque manque et chaque dégât est chiffré par le serveur au barème de l'article
 *      (centimes ; sans barème, 0 et la ligne le dit) ; le total est gardé sur le prêt. Le manquant et l'abîmé passent hors
 *      service, liés au prêt (sans le contrôle des prêts accordés : le matériel n'est plus là ; les prêts accordés qui en
 *      manquent maintenant sont rendus, prets_touches, et notés au journal). Demande de réparation du matériel abîmé, sur
 *      choix (reparation = 1) : au nom de qui enregistre le retour, catégorie « Mobilier › Réparation » (active ; sinon
 *      pas de demande, et la réponse le dit), au lieu de stockage du premier article abîmé qui en a un, sinon au lieu de livraison ; les mises hors
 *      service de l'abîmé lui sont liées et finissent avec elle (MAT-08). Remarque du retour facultative. Le prêt passe
 *      « rendu » ; le demandeur est averti (pret.rendu, variante « manques » s'il manque ou s'il y a un dégât). Photos du
 *      retour (dix au plus par prêt, JPEG ou PNG, plafond de taille de l'entité) par qui gère, sur un prêt remis ou rendu ;
 *      lues par qui gère et le demandeur ; supprimées réellement par qui gère.
 *      La facturation d'un manque ou d'un dégât à un tiers (caution, facture ; MAT-07, D-02) viendra à l'étape 45.
 *  12. Bon de prêt et de retour en PDF (services/bon-pret.js), lu par le demandeur et par qui gère.
 *  13. Journal : remise (quantités sorties, unités, remis_a_donne), retour (manquant, abîmé, montant, mises hors service,
 *      demande de réparation, prêts touchés), signature (moment, taille, remplacée), photo ajoutée ou supprimée. Jamais le
 *      nom de la personne qui reçoit ou qui signe, ni la remarque, ni les images.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { assertActif } = require('../modules');
const { PIECES_DIR, PIECE_MAX_OCTETS } = require('../config');
const { controler, IMAGES } = require('../fichiers');
const numerotation = require('./numerotation');
const materiel = require('./materiel');

const MODULE = 'materiel';
const ACTIFS = ['en_attente', 'confirmee'];
const DUREE_MAX_J = 60;
const REMISE_AVANCE_J = 7;
const PHOTOS_MAX = 10;
const SIGNATURE_OCTETS_MAX = 150000;
const NOM_SIGNATURE = /^[a-f0-9]{32}\.png$/;
const NOM_PHOTO = /^[a-f0-9]{32}\.(jpg|png)$/;
const DATA_URL = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/;
const EXTENSION = { 'image/jpeg': 'jpg', 'image/png': 'png' };
const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const gere = (user) => peut(user, 'materiel:gerer');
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

const COLUMNS = `p.*, u.first_name AS demandeur_prenom, u.last_name AS demandeur_nom, l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl,
  r.numero AS reservation_numero`;
const FROM = 'prets p JOIN users u ON u.id = p.demandeur_id LEFT JOIN lieux l ON l.id = p.lieu_id LEFT JOIN reservations r ON r.id = p.reservation_id';

function lignesDe(id) {
  const lignes = getDb().prepare(`SELECT g.article_id, g.quantite_demandee, g.quantite_accordee, g.quantite_sortie, g.quantite_manquante, g.quantite_abimee,
    g.montant_cents, a.code, a.nom_fr, a.nom_nl, a.suivi, a.is_active, a.bareme_manque_cents, a.bareme_degat_cents,
    CASE WHEN a.photo_fichier IS NULL THEN 0 ELSE 1 END AS has_photo FROM pret_lignes g JOIN materiel_articles a ON a.id = g.article_id WHERE g.pret_id = ? ORDER BY a.code`).all(id);
  const unites = getDb().prepare(`SELECT pu.article_id, pu.unite_id, pu.etat_retour, u.numero FROM pret_unites pu JOIN materiel_unites u ON u.id = pu.unite_id
    WHERE pu.pret_id = ? ORDER BY u.numero`).all(id);
  return lignes.map((l) => ({ ...l, unites: unites.filter((u) => u.article_id === l.article_id).map(({ article_id: _a, ...u }) => u) }));
}

const signaturesDe = (id) => Object.fromEntries(['remise', 'retour'].map((m) => {
  const s = getDb().prepare('SELECT signataire, created_at, octets FROM pret_signatures WHERE pret_id = ? AND moment = ?').get(id, m);
  return [m, s ? { signataire: s.signataire, le: s.created_at } : null];
}));
const photosDe = (id) => getDb().prepare('SELECT id, article_id, type, octets, largeur, hauteur, created_at FROM pret_photos WHERE pret_id = ? ORDER BY id').all(id);

function sortie(user, p, maintenant = new Date()) {
  const { annee: _a, sequence: _s, ...reste } = p;
  const now = local(maintenant);
  const mien = p.demandeur_id === user.id;
  const commence = p.debut <= now;
  const fini = p.fin <= now;
  const g = gere(user);
  const avance = materiel.decalerH(p.debut, -REMISE_AVANCE_J * 24);
  let lignes = lignesDe(p.id);
  // Règle 6 : aide à l'arbitrage, quantité disponible sans ce prêt.
  if (g && p.etat === 'en_attente' && !fini) {
    lignes = lignes.map((x) => ({ ...x, disponible: materiel.calculer(getDb().prepare('SELECT * FROM materiel_articles WHERE id = ?').get(x.article_id), p.debut, p.fin,
      { sauf: p.id }).disponible }));
  }
  return {
    ...reste,
    demandeur: { id: p.demandeur_id, prenom: p.demandeur_prenom, nom: p.demandeur_nom },
    lieu: p.lieu_id ? { id: p.lieu_id, code: p.lieu_code, nom_fr: p.lieu_nom_fr, nom_nl: p.lieu_nom_nl } : null,
    reservation: p.reservation_id ? { id: p.reservation_id, numero: p.reservation_numero } : null,
    lignes, commence: commence ? 1 : 0, passe: fini ? 1 : 0,
    peut_annuler: ACTIFS.includes(p.etat) && !fini && ((mien && !commence) || g) ? 1 : 0,
    peut_decider: p.etat === 'en_attente' && !fini && g ? 1 : 0,
    // 0.31.0 (règles 9 à 12).
    en_retard: p.etat === 'remis' && fini ? 1 : 0,
    peut_remettre: p.etat === 'confirmee' && g && !fini && now >= avance ? 1 : 0,
    peut_rendre: p.etat === 'remis' && g ? 1 : 0,
    peut_photo: (p.etat === 'remis' || p.etat === 'rendu') && g ? 1 : 0,
    signatures: signaturesDe(p.id),
    photos: photosDe(p.id),
    logistique: require('./logistique-prets').demandeDe(p.id),
  };
}

function charger(user, id) {
  const p = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE p.id = ?`).get(id);
  if (!p) throw new AppError(404, 'NOT_FOUND');
  if (p.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  if (p.demandeur_id !== user.id && !gere(user)) throw new AppError(404, 'NOT_FOUND');
  return p;
}

function get(user, id) {
  lecteur(user);
  return sortie(user, charger(user, id));
}

/** Règle 6 : « miens » pour tous ; « entite » et « a_valider » pour qui gère le matériel. */
function list(user, { perimetre = 'miens', etat, article_id: articleId, a_venir: aVenir, en_retard: enRetard, q, limit = 50, offset = 0, maintenant = new Date() } = {}) {
  lecteur(user);
  if (perimetre !== 'miens' && !gere(user)) throw new AppError(403, 'FORBIDDEN');
  const where = ['p.entite_id = ?'];
  const params = [user.entiteId];
  if (perimetre === 'miens') { where.push('p.demandeur_id = ?'); params.push(user.id); }
  if (perimetre === 'a_valider') where.push("p.etat = 'en_attente'");
  if (etat) { where.push('p.etat = ?'); params.push(etat); }
  if (articleId) { where.push('EXISTS (SELECT 1 FROM pret_lignes g WHERE g.pret_id = p.id AND g.article_id = ?)'); params.push(articleId); }
  if (aVenir) { where.push("(p.fin > ? OR p.etat = 'remis')"); params.push(local(maintenant)); }
  if (enRetard) { where.push("p.etat = 'remis' AND p.fin <= ?"); params.push(local(maintenant)); }
  if (q) {
    where.push('(p.numero LIKE ? OR p.objet LIKE ? OR p.beneficiaire_nom LIKE ? OR EXISTS (SELECT 1 FROM pret_lignes g JOIN materiel_articles a ON a.id = g.article_id WHERE g.pret_id = p.id AND (a.code LIKE ? OR a.nom_fr LIKE ? OR a.nom_nl LIKE ?)))');
    const like = `%${String(q).replace(/[%_]/g, '')}%`;
    params.push(like, like, like, like, like, like);
  }
  const clause = where.join(' AND ');
  const ordre = perimetre === 'miens' && !aVenir ? 'p.debut DESC' : 'p.debut';
  const total = getDb().prepare(`SELECT COUNT(*) AS n FROM ${FROM} WHERE ${clause}`).get(...params).n;
  const sql = `${clause} ORDER BY ${ordre}, p.id`;
  const rows = getDb().prepare(`SELECT ${COLUMNS} FROM ${FROM} WHERE ${sql} LIMIT ? OFFSET ?`).all(...params, limit, offset);
  return { rows: rows.map((p) => sortie(user, p, maintenant)), pagination: { total, limit, offset } };
}

/** Période « du … au … » lisible pour les courriels. */
const periodeTexte = (p, lang) => {
  const f = (m) => `${m.slice(8, 10)}/${m.slice(5, 7)}/${m.slice(0, 4)} ${m.slice(11, 16)}`;
  return lang === 'nl' ? `van ${f(p.debut)} tot ${f(p.fin)}` : `du ${f(p.debut)} au ${f(p.fin)}`;
};

/** Personnes qui gèrent le matériel de l'entité (comptes et rôles actifs). */
function gestionnaires(db, entiteId) {
  const roles = rolesWith('materiel:gerer');
  const inQ = roles.map(() => '?').join(', ');
  return db.prepare(`SELECT DISTINCT ur.user_id AS id FROM user_roles ur JOIN users u ON u.id = ur.user_id WHERE ur.entite_id = ? AND ur.is_active = 1
    AND u.is_active = 1 AND ur.role IN (${inQ})`).all(entiteId, ...roles).map((x) => x.id);
}

/** Avis d'un prêt : cloche et courriel (préférences de la personne), jamais à qui agit. */
function avertir(db, { evenement, pretId, destinataires, auteurId, variante = 'defaut' }) {
  const notifications = require('./notifications');
  const courriel = require('./courriel');
  const modeles = require('./modeles-courriel');
  const preferences = require('./preferences-notification');
  const p = db.prepare(`SELECT p.id, p.entite_id, p.numero, p.debut, p.fin, p.mode, l.code AS lieu_code, l.nom_fr, l.nom_nl FROM prets p LEFT JOIN lieux l ON l.id = p.lieu_id
    WHERE p.id = ?`).get(pretId);
  const lien = `/prets?pret=${p.id}`;
  const ids = [...new Set(destinataires)].filter((u) => u && u !== auteurId);
  if (!ids.length) return;
  notifications.notifier(db, { evenement, entiteId: p.entite_id, objet: 'pret', objetId: p.id, numero: p.numero, auteurId,
    destinataires: ids.map((userId) => ({ userId, lien, variante })) });
  const smtp = courriel.mode() === 'smtp';
  const entite = db.prepare('SELECT nom_fr, nom_nl FROM entites WHERE id = ?').get(p.entite_id);
  for (const userId of ids) {
    const u = db.prepare('SELECT id, email, preferred_lang, is_active FROM users WHERE id = ?').get(userId);
    if (!u || !u.is_active || !u.email || (smtp && /\.invalid$/i.test(u.email))) continue;
    const voie = preferences.courriel(db, u.id, evenement, variante);
    if (voie === 'aucun') continue;
    if (voie === 'resume') {
      preferences.ajouterAuResume(db, { userId: u.id, entiteId: p.entite_id, evenement, variante, objet: 'pret', objetId: p.id, numero: p.numero, lien });
      continue;
    }
    const lang = u.preferred_lang === 'nl' ? 'nl' : 'fr';
    const remise = p.mode === 'livraison' ? `${lang === 'nl' ? 'levering' : 'livraison'} : ${p.lieu_code} · ${lang === 'nl' ? p.nom_nl : p.nom_fr}`
      : lang === 'nl' ? 'afhaling in de opslagplaats' : 'retrait au lieu de stockage';
    const c = modeles.composer(variante === 'defaut' ? evenement : `${evenement}.${variante}`, lang, { numero: p.numero, lieu: remise, creneau: periodeTexte(p, lang),
      entite: entite ? entite[`nom_${lang}`] : '', lien });
    courriel.mettreEnFile(db, { destinataire: u.email, userId: u.id, entiteId: p.entite_id, langue: lang, evenement, objet: 'pret', objetId: p.id,
      numero: p.numero, sujet: c.sujet, corps: c.corps, auteurId });
  }
}

const alertesLues = (db, id) => db.prepare("UPDATE notifications SET lue_le = datetime('now') WHERE objet = 'pret' AND objet_id = ? AND evenement = 'pret.a_valider' AND lue_le IS NULL").run(id);

/** Règle 1 : période, lieu, bénéficiaire et lignes. Rend les articles et les lignes nettoyées. */
function preparer(user, data, maintenant) {
  const { debut, fin } = data;
  materiel.momentRecu(debut); materiel.momentRecu(fin);
  if (fin <= debut) throw new AppError(409, 'PERIODE_INVALIDE');
  const now = local(maintenant);
  if (debut <= now) throw new AppError(409, 'PRET_PASSE');
  const decaler = (m, jours) => materiel.decalerH(m, jours * 24);
  if (fin > decaler(debut, DUREE_MAX_J) || debut > decaler(now, 366)) throw new AppError(409, 'PRET_DUREE', { jours_max: DUREE_MAX_J });
  const livraison = data.mode === 'livraison';
  if (livraison) {
    const l = getDb().prepare('SELECT entite_id, is_active FROM lieux WHERE id = ?').get(data.lieu_id || 0);
    if (!l || l.entite_id !== user.entiteId || !l.is_active) throw new AppError(409, 'PRET_LIEU');
  } else if (data.lieu_id) throw new AppError(409, 'PRET_LIEU');
  const tiers = data.beneficiaire === 'tiers';
  const nomTiers = tiers ? String(data.beneficiaire_nom || '').trim() : '';
  if (tiers && !nomTiers) throw new AppError(409, 'PRET_BENEFICIAIRE');
  const lignes = data.lignes || [];
  if (!lignes.length || new Set(lignes.map((x) => x.article_id)).size !== lignes.length) throw new AppError(409, 'PRET_LIGNES');
  const articles = lignes.map((x) => materiel.pretable(user, x.article_id));
  return { livraison, tiers, nomTiers, lignes, articles };
}

/** Règle 2 : lignes qui dépassent la quantité disponible (sauf : prêt à ne pas compter). */
function manques(articles, lignes, debut, fin, sauf = 0, cle = 'quantite') {
  return lignes.map((x, i) => ({ x, a: articles[i] })).map(({ x, a }) => ({ article_id: a.id, code: a.code, demande: x[cle], disponible: materiel.calculer(a, debut, fin, { sauf }).disponible }))
    .filter((m) => m.demande > m.disponible);
}

/**
 * Enregistre un prêt dans la transaction de l'appelant (règles 1 à 4 et 8) : numéro, ligne, lignes, journal, avis.
 * reservationId : prêt joint à une réservation de salle (MAT-09). Rend son identifiant.
 */
function inserer(db, user, p, data, channel, maintenant, reservationId = null) {
  const manque = manques(p.articles, p.lignes, data.debut, data.fin);
  if (manque.length) throw new AppError(409, 'PRET_INDISPONIBLE', { articles: manque });
  const n = numerotation.attribuer(user.entiteId, 'pret', maintenant);
  const texte = (v) => (v && String(v).trim() ? String(v).trim() : null);
  const r = db.prepare(`INSERT INTO prets (entite_id, numero, annee, sequence, demandeur_id, debut, fin, objet, mode, lieu_id, beneficiaire, beneficiaire_nom,
    beneficiaire_contact, remarque, etat, reservation_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'en_attente', ?)`)
    .run(user.entiteId, n.numero, n.annee, n.sequence, user.id, data.debut, data.fin, String(data.objet).trim().slice(0, 200), p.livraison ? 'livraison' : 'retrait',
      p.livraison ? data.lieu_id : null, p.tiers ? 'tiers' : 'interne', p.tiers ? p.nomTiers : null, p.tiers ? texte(data.beneficiaire_contact) : null, texte(data.remarque), reservationId);
  const id = r.lastInsertRowid;
  for (const x of p.lignes) db.prepare('INSERT INTO pret_lignes (pret_id, article_id, quantite_demandee) VALUES (?, ?, ?)').run(id, x.article_id, x.quantite);
  logAudit(user.id, 'pret.create', 'pret', id, { numero: n.numero, debut: data.debut, fin: data.fin, mode: p.livraison ? 'livraison' : 'retrait', tiers: p.tiers ? 1 : 0,
    lignes: p.lignes.map((x) => [x.article_id, x.quantite]), ...(reservationId ? { reservation_id: reservationId } : {}) }, channel, user.entiteId);
  avertir(db, { evenement: 'pret.a_valider', pretId: id, destinataires: gestionnaires(db, user.entiteId), auteurId: user.id });
  return id;
}

/** Règles 1 à 4 : demande un prêt. Rend le prêt. */
function create(user, data, channel = 'api', maintenant = new Date()) {
  lecteur(user);
  const p = preparer(user, data, maintenant);
  const manque = manques(p.articles, p.lignes, data.debut, data.fin);
  if (manque.length) throw new AppError(409, 'PRET_INDISPONIBLE', { articles: manque });
  const db = getDb();
  const id = db.transaction(() => inserer(db, user, p, data, channel, maintenant))();
  return sortie(user, charger(user, id), maintenant);
}

/** Règle 4 : accorder un prêt en attente, article par article (quantités de 0 à la quantité demandée). */
function confirmer(user, id, { lignes: accordees = [] } = {}, channel = 'api', maintenant = new Date()) {
  gestion(user);
  const p = charger(user, id);
  if (p.etat !== 'en_attente') throw new AppError(409, 'PRET_ETAT', { etat: p.etat });
  if (p.fin <= local(maintenant)) throw new AppError(409, 'PRET_FINI');
  const lignes = lignesDe(id);
  const voulu = new Map();
  for (const x of accordees) {
    const l = lignes.find((y) => y.article_id === x.article_id);
    if (!l || voulu.has(x.article_id) || x.quantite_accordee < 0 || x.quantite_accordee > l.quantite_demandee) throw new AppError(409, 'PRET_QUANTITES');
    voulu.set(x.article_id, x.quantite_accordee);
  }
  const finales = lignes.map((l) => ({ ...l, quantite_accordee: voulu.has(l.article_id) ? voulu.get(l.article_id) : l.quantite_demandee }));
  if (!finales.some((l) => l.quantite_accordee > 0)) throw new AppError(409, 'PRET_QUANTITES');
  const articles = finales.map((l) => materiel.pretable(user, l.article_id));
  const db = getDb();
  const reduite = finales.some((l) => l.quantite_accordee < l.quantite_demandee);
  db.transaction(() => {
    const manque = manques(articles, finales, p.debut, p.fin, id, 'quantite_accordee');
    if (manque.length) throw new AppError(409, 'PRET_INDISPONIBLE', { articles: manque });
    for (const l of finales) db.prepare('UPDATE pret_lignes SET quantite_accordee = ? WHERE pret_id = ? AND article_id = ?').run(l.quantite_accordee, id, l.article_id);
    db.prepare("UPDATE prets SET etat = 'confirmee', decide_par = ?, decide_le = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(user.id, id);
    logAudit(user.id, 'pret.confirm', 'pret', id, { numero: p.numero, reduite: reduite ? 1 : 0, lignes: finales.map((l) => [l.article_id, l.quantite_demandee, l.quantite_accordee]) },
      channel, p.entite_id);
    alertesLues(db, id);
    avertir(db, { evenement: 'pret.confirmee', variante: reduite ? 'reduite' : 'defaut', pretId: id, destinataires: [p.demandeur_id], auteurId: user.id });
  })();
  // Règle 9 (MAT-04) : demande de logistique tout de suite si le prêt est proche ; une erreur n'annule pas l'accord.
  require('./logistique-prets').apresAccord(id, maintenant);
  return sortie(user, charger(user, id), maintenant);
}

/** Règle 4 : refuser un prêt en attente, avec un motif ; le matériel est libéré. */
function refuser(user, id, motif, channel = 'api', maintenant = new Date()) {
  gestion(user);
  const p = charger(user, id);
  if (p.etat !== 'en_attente') throw new AppError(409, 'PRET_ETAT', { etat: p.etat });
  const db = getDb();
  db.transaction(() => {
    db.prepare("UPDATE prets SET etat = 'refusee', motif = ?, decide_par = ?, decide_le = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(motif.trim(), user.id, id);
    logAudit(user.id, 'pret.refuse', 'pret', id, { numero: p.numero, motif_donne: 1 }, channel, p.entite_id);
    alertesLues(db, id);
    avertir(db, { evenement: 'pret.refusee', pretId: id, destinataires: [p.demandeur_id], auteurId: user.id });
  })();
  return sortie(user, charger(user, id), maintenant);
}

/** Règle 5 : qui annule, et à quel titre ; lève l'erreur sinon. */
function droitAnnulation(user, p, motif, maintenant) {
  if (!ACTIFS.includes(p.etat)) throw new AppError(409, 'PRET_ETAT', { etat: p.etat });
  const now = local(maintenant);
  if (p.fin <= now) throw new AppError(409, 'PRET_FINI');
  const mien = p.demandeur_id === user.id;
  const avantDebut = now < p.debut;
  const commeGestionnaire = gere(user) && !(mien && avantDebut);
  if (!commeGestionnaire && !mien) throw new AppError(403, 'FORBIDDEN');
  if (!commeGestionnaire && !avantDebut) throw new AppError(409, 'PRET_COMMENCE');
  if (commeGestionnaire && !(motif && motif.trim())) throw new AppError(409, 'PRET_MOTIF');
  return { commeGestionnaire };
}

function annuler(user, id, motif, channel = 'api', maintenant = new Date()) {
  lecteur(user);
  const p = charger(user, id);
  const { commeGestionnaire } = droitAnnulation(user, p, motif, maintenant);
  const texte = motif && motif.trim() ? motif.trim() : null;
  const db = getDb();
  db.transaction(() => {
    db.prepare("UPDATE prets SET etat = 'annulee', motif = ?, annule_par = ?, annule_le = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(texte, user.id, id);
    logAudit(user.id, 'pret.cancel', 'pret', id, { numero: p.numero, motif_donne: texte ? 1 : 0, par: commeGestionnaire ? 'gestionnaire' : 'demandeur' }, channel, p.entite_id);
    alertesLues(db, id);
    require('./logistique-prets').annulerPour(db, id);
    if (p.demandeur_id !== user.id) avertir(db, { evenement: 'pret.annulee', pretId: id, destinataires: [p.demandeur_id], auteurId: user.id });
  })();
  return sortie(user, charger(user, id), maintenant);
}

function resumeAnnulation(user, id, motif) {
  lecteur(user);
  const p = charger(user, id);
  droitAnnulation(user, p, motif, new Date());
  return { action: 'annuler_pret', pret: { id: p.id, numero: p.numero, debut: p.debut, fin: p.fin, lignes: lignesDe(id).map((l) => `${l.quantite_accordee ?? l.quantite_demandee} × ${l.code}`) },
    motif: motif || null };
}

/**
 * Règle 8 (MAT-09) : prêt joint à une réservation, dans la transaction de la réservation. materiel = [{ article_id,
 * quantite }] ; créneau du jour réservé, livré à la salle. Rend l'identifiant du prêt, ou null sans matériel.
 */
function pourReservation(db, user, { reservationId, salleLieuId, date, debut, fin, objet, beneficiaire, beneficiaireNom, beneficiaireContact, materiel: lignes, remarque },
  channel, maintenant) {
  if (!lignes || !lignes.length) return null;
  assertActif(MODULE);
  const data = { debut: `${date} ${debut}`, fin: `${date} ${fin}`, objet, mode: 'livraison', lieu_id: salleLieuId, beneficiaire, beneficiaire_nom: beneficiaireNom,
    beneficiaire_contact: beneficiaireContact, remarque, lignes };
  const p = preparer(user, data, maintenant);
  return inserer(db, user, p, data, channel, maintenant, reservationId);
}

/** Règle 8 : contrôle du matériel d'une réservation avant sa transaction (disponibilité), sans rien écrire. */
function controlerPourReservation(user, { salleLieuId, date, debut, fin, materiel: lignes }, maintenant) {
  if (!lignes || !lignes.length) return;
  assertActif(MODULE);
  const data = { debut: `${date} ${debut}`, fin: `${date} ${fin}`, mode: 'livraison', lieu_id: salleLieuId, lignes };
  const p = preparer(user, data, maintenant);
  const manque = manques(p.articles, p.lignes, data.debut, data.fin);
  if (manque.length) throw new AppError(409, 'PRET_INDISPONIBLE', { articles: manque });
}

/** Règle 8 : la réservation annulée ou refusée annule son prêt encore actif (dans la transaction de l'appelant). */
function annulerPourReservation(db, user, reservationId, channel = 'api') {
  const p = db.prepare('SELECT id, numero, entite_id, etat, demandeur_id FROM prets WHERE reservation_id = ?').get(reservationId);
  if (!p || !ACTIFS.includes(p.etat)) return false;
  db.prepare("UPDATE prets SET etat = 'annulee', annule_par = ?, annule_le = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(user.id, p.id);
  logAudit(user.id, 'pret.cancel', 'pret', p.id, { numero: p.numero, motif_donne: 0, par: 'reservation', reservation_id: reservationId }, channel, p.entite_id);
  alertesLues(db, p.id);
  require('./logistique-prets').annulerPour(db, p.id);
  avertir(db, { evenement: 'pret.annulee', variante: 'reservation', pretId: p.id, destinataires: [p.demandeur_id], auteurId: null });
  return true;
}

/** Prêt joint à une réservation (fiche de la réservation). */
const deLaReservation = (reservationId) => {
  const p = getDb().prepare('SELECT id, numero, etat FROM prets WHERE reservation_id = ?').get(reservationId);
  return p ? { ...p, lignes: lignesDe(p.id).map((l) => ({ article_id: l.article_id, code: l.code, nom_fr: l.nom_fr, nom_nl: l.nom_nl, quantite_demandee: l.quantite_demandee,
    quantite_accordee: l.quantite_accordee })) } : null;
};

/* ---------- Remise (règle 10, MAT-06) ---------- */

/** Unités sorties avec un autre prêt remis (pas encore rendu). */
const unitesDehors = (db, sauf) => new Set(db.prepare(`SELECT pu.unite_id FROM pret_unites pu JOIN prets p ON p.id = pu.pret_id WHERE p.etat = 'remis' AND p.id <> ?`)
  .all(sauf).map((x) => x.unite_id));

/** Règle 10 : contrôle de la remise ; rend les lignes finales { article_id, quantite_sortie, unites }. */
function preparerRemise(user, p, { remis_a: remisA, lignes: saisies = [] }, maintenant) {
  if (p.etat !== 'confirmee') throw new AppError(409, 'PRET_ETAT', { etat: p.etat });
  const now = local(maintenant);
  if (p.fin <= now) throw new AppError(409, 'PRET_FINI');
  if (now < materiel.decalerH(p.debut, -REMISE_AVANCE_J * 24)) throw new AppError(409, 'PRET_REMISE_TROP_TOT', { jours: REMISE_AVANCE_J });
  const nom = String(remisA || '').trim();
  if (nom.length < 2 || nom.length > 120) throw new AppError(400, 'VALIDATION');
  const lignes = lignesDe(p.id);
  const voulu = new Map();
  for (const x of saisies) {
    const l = lignes.find((y) => y.article_id === x.article_id);
    if (!l || voulu.has(x.article_id)) throw new AppError(409, 'PRET_SORTIE');
    voulu.set(x.article_id, x);
  }
  const db = getDb();
  const dehors = unitesDehors(db, p.id);
  const finales = lignes.map((l) => {
    const x = voulu.get(l.article_id) || {};
    const accordee = l.quantite_accordee ?? 0;
    const q = x.quantite_sortie !== undefined ? x.quantite_sortie : x.unites ? x.unites.length : accordee;
    if (q < 0 || q > accordee) throw new AppError(409, 'PRET_SORTIE');
    let unites = [];
    if (l.suivi === 'unite') {
      unites = x.unites || [];
      if (unites.length !== q) throw new AppError(409, 'PRET_UNITES', { article_id: l.article_id, attendu: q });
      const hs = new Set(materiel.horsServiceEnCours(l.article_id).map((h) => h.unite_id));
      for (const uid of unites) {
        const u = db.prepare('SELECT id, article_id, is_active FROM materiel_unites WHERE id = ?').get(uid);
        if (!u || u.article_id !== l.article_id || !u.is_active || hs.has(uid) || dehors.has(uid)) throw new AppError(409, 'PRET_UNITES', { article_id: l.article_id, unite_id: uid });
      }
    } else if (x.unites && x.unites.length) throw new AppError(409, 'PRET_UNITES', { article_id: l.article_id });
    return { article_id: l.article_id, quantite_sortie: q, unites };
  });
  if (!finales.some((l) => l.quantite_sortie > 0)) throw new AppError(409, 'PRET_SORTIE');
  return { nom, finales };
}

/** Règle 10 : remet le matériel d'un prêt accordé. Rend le prêt. */
function remettre(user, id, data, channel = 'api', maintenant = new Date()) {
  gestion(user);
  const p = charger(user, id);
  const { nom, finales } = preparerRemise(user, p, data, maintenant);
  const db = getDb();
  db.transaction(() => {
    for (const l of finales) {
      db.prepare('UPDATE pret_lignes SET quantite_sortie = ? WHERE pret_id = ? AND article_id = ?').run(l.quantite_sortie, id, l.article_id);
      for (const uid of l.unites) db.prepare('INSERT INTO pret_unites (pret_id, article_id, unite_id) VALUES (?, ?, ?)').run(id, l.article_id, uid);
    }
    db.prepare("UPDATE prets SET etat = 'remis', remis_le = ?, remis_par = ?, remis_a = ?, updated_at = datetime('now') WHERE id = ?").run(local(maintenant), user.id, nom, id);
    logAudit(user.id, 'pret.remise', 'pret', id, { numero: p.numero, lignes: finales.map((l) => [l.article_id, l.quantite_sortie]),
      unites: finales.reduce((n, l) => n + l.unites.length, 0), remis_a_donne: 1 }, channel, p.entite_id);
  })();
  return sortie(user, charger(user, id), maintenant);
}

/* ---------- Retour (règle 11, MAT-05) ---------- */

const motifHs = (lang, abime, numero) => (lang === 'nl'
  ? `${abime ? 'Beschadigd' : 'Ontbrekend'} bij de terugkeer van uitlening ${numero}`
  : `${abime ? 'Abîmé' : 'Manquant'} au retour du prêt ${numero}`);

/** Règle 11 : contrôle du retour ; rend les lignes finales avec leurs quantités et leur montant. */
function preparerRetour(user, p, { lignes: saisies = [] }) {
  if (p.etat !== 'remis') throw new AppError(409, 'PRET_ETAT', { etat: p.etat });
  const lignes = lignesDe(p.id).filter((l) => (l.quantite_sortie ?? 0) > 0);
  const voulu = new Map();
  for (const x of saisies) {
    const l = lignes.find((y) => y.article_id === x.article_id);
    if (!l || voulu.has(x.article_id)) throw new AppError(409, 'PRET_RETOUR');
    voulu.set(x.article_id, x);
  }
  return lignes.map((l) => {
    const x = voulu.get(l.article_id) || {};
    let manq = 0;
    let abim = 0;
    let unites = [];
    if (l.suivi === 'unite') {
      const etats = new Map();
      for (const u of x.unites || []) {
        if (!l.unites.some((v) => v.unite_id === u.unite_id) || etats.has(u.unite_id)) throw new AppError(409, 'PRET_UNITES', { article_id: l.article_id, unite_id: u.unite_id });
        etats.set(u.unite_id, u.etat);
      }
      if (x.quantite_manquante || x.quantite_abimee) throw new AppError(409, 'PRET_RETOUR');
      unites = l.unites.map((u) => ({ unite_id: u.unite_id, etat: etats.get(u.unite_id) || 'complet' }));
      manq = unites.filter((u) => u.etat === 'manquant').length;
      abim = unites.filter((u) => u.etat === 'abime').length;
    } else {
      if (x.unites && x.unites.length) throw new AppError(409, 'PRET_UNITES', { article_id: l.article_id });
      manq = x.quantite_manquante || 0;
      abim = x.quantite_abimee || 0;
      if (manq + abim > l.quantite_sortie) throw new AppError(409, 'PRET_RETOUR');
    }
    const montant = manq * (l.bareme_manque_cents || 0) + abim * (l.bareme_degat_cents || 0);
    const sansBareme = (manq > 0 && l.bareme_manque_cents === null) || (abim > 0 && l.bareme_degat_cents === null);
    return { ...l, manq, abim, unitesRetour: unites, montant, sansBareme };
  });
}

/** Catégorie de la demande de réparation : la nature « Mobilier › Réparation », active ; null sinon. */
function categorieReparation(entiteId) {
  return getDb().prepare("SELECT id FROM categories WHERE entite_id = ? AND is_active = 1 AND code = 'reparation_mobilier'").get(entiteId)?.id ?? null;
}

/** Règle 11 : demande de réparation du matériel abîmé, après le retour. Rend son identifiant, ou null (et pourquoi). */
function demanderReparation(user, p, abimes, channel) {
  const db = getDb();
  const categorieId = categorieReparation(p.entite_id);
  let lieuId = null;
  for (const l of abimes) {
    const a = db.prepare('SELECT a.lieu_stockage_id FROM materiel_articles a JOIN lieux x ON x.id = a.lieu_stockage_id WHERE a.id = ? AND x.is_active = 1').get(l.article_id);
    if (a && a.lieu_stockage_id) { lieuId = a.lieu_stockage_id; break; }
  }
  if (!lieuId && p.lieu_id) lieuId = p.lieu_id;
  if (!categorieId || !lieuId) return { id: null, raison: !categorieId ? 'categorie' : 'lieu' };
  const lang = user.lang === 'nl' ? 'nl' : 'fr';
  const liste = abimes.map((l) => `${l.abim} × ${lang === 'nl' ? l.nom_nl : l.nom_fr}${l.unitesRetour.length
    ? ` (${l.unitesRetour.filter((u) => u.etat === 'abime').map((u) => l.unites.find((v) => v.unite_id === u.unite_id).numero).join(', ')})` : ''}`).join(', ');
  const description = lang === 'nl' ? `Herstelling van materiaal beschadigd bij de terugkeer van uitlening ${p.numero}: ${liste}.`
    : `Réparation du matériel abîmé au retour du prêt ${p.numero} : ${liste}.`;
  try {
    const id = require('./demandes').create(user, { lieu_id: lieuId, categorie_id: categorieId, description: description.slice(0, 2000), langue: lang }, channel,
      { reparation: { entiteId: p.entite_id, demandeurId: user.id } });
    return { id, raison: null };
  } catch (e) {
    if (e instanceof AppError) return { id: null, raison: e.code };
    throw e;
  }
}

/** Règle 11 : enregistre le retour d'un prêt remis. Rend le prêt, avec prets_touches et reparation. */
function rendre(user, id, data = {}, channel = 'api', maintenant = new Date()) {
  gestion(user);
  const p = charger(user, id);
  const lignes = preparerRetour(user, p, data);
  const remarque = data.remarque && String(data.remarque).trim() ? String(data.remarque).trim().slice(0, 1000) : null;
  const total = lignes.reduce((n, l) => n + l.montant, 0);
  const avecManques = lignes.some((l) => l.manq > 0 || l.abim > 0);
  const lang = user.lang === 'nl' ? 'nl' : 'fr';
  const now = local(maintenant);
  const db = getDb();
  const hsAbimes = [];
  let touches = [];
  db.transaction(() => {
    let nbHs = 0;
    const inserer = (l, quantite, uniteId, abime) => {
      const r = db.prepare(`INSERT INTO materiel_hors_service (entite_id, article_id, unite_id, quantite, demande_id, motif, depuis_le, created_by, pret_id)
        VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)`).run(p.entite_id, l.article_id, uniteId, quantite, motifHs(lang, abime, p.numero), now, user.id, id);
      nbHs += 1;
      if (abime) hsAbimes.push(r.lastInsertRowid);
    };
    for (const l of lignes) {
      db.prepare('UPDATE pret_lignes SET quantite_manquante = ?, quantite_abimee = ?, montant_cents = ? WHERE pret_id = ? AND article_id = ?')
        .run(l.manq, l.abim, l.manq || l.abim ? l.montant : 0, id, l.article_id);
      if (l.suivi === 'unite') {
        for (const u of l.unitesRetour) {
          db.prepare('UPDATE pret_unites SET etat_retour = ? WHERE pret_id = ? AND unite_id = ?').run(u.etat, id, u.unite_id);
          if (u.etat !== 'complet') inserer(l, 1, u.unite_id, u.etat === 'abime');
        }
      } else {
        if (l.manq) inserer(l, l.manq, null, false);
        if (l.abim) inserer(l, l.abim, null, true);
      }
    }
    db.prepare(`UPDATE prets SET etat = 'rendu', rendu_le = ?, rendu_par = ?, rendu_remarque = ?, montant_cents = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(now, user.id, remarque, avecManques ? total : null, id);
    // Prêts accordés à venir qui manquent maintenant de matériel (le manquant et l'abîmé ne sont plus prêtables).
    const vus = new Set();
    for (const l of lignes.filter((x) => x.manq || x.abim)) {
      const a = db.prepare('SELECT * FROM materiel_articles WHERE id = ?').get(l.article_id);
      for (const t of materiel.pretsTouchesParHs(a, 0)) if (!vus.has(t.id)) { vus.add(t.id); touches.push({ id: t.id, numero: t.numero }); }
    }
    logAudit(user.id, 'pret.retour', 'pret', id, { numero: p.numero, lignes: lignes.map((l) => [l.article_id, l.quantite_sortie, l.manq, l.abim]),
      montant_cents: avecManques ? total : 0, hors_service: nbHs, remarque_donnee: remarque ? 1 : 0, ...(touches.length ? { prets_touches: touches.map((t) => t.id) } : {}) },
    channel, p.entite_id);
    avertir(db, { evenement: 'pret.rendu', variante: avecManques ? 'manques' : 'defaut', pretId: id, destinataires: [p.demandeur_id], auteurId: user.id });
  })();
  // Demande de réparation de l'abîmé, sur choix ; ses mises hors service lui sont liées (MAT-08).
  let reparation = null;
  const abimes = lignes.filter((l) => l.abim > 0);
  if (data.reparation === 1 && abimes.length) {
    const r = demanderReparation(user, p, abimes, channel);
    if (r.id) {
      for (const h of hsAbimes) db.prepare('UPDATE materiel_hors_service SET demande_id = ? WHERE id = ?').run(r.id, h);
      const d = db.prepare('SELECT id, numero, etat FROM demandes WHERE id = ?').get(r.id);
      logAudit(user.id, 'pret.reparation', 'pret', id, { numero: p.numero, demande_id: r.id }, channel, p.entite_id);
      reparation = d;
    } else reparation = { id: null, raison: r.raison };
  }
  return { ...sortie(user, charger(user, id), maintenant), prets_touches: touches, reparation };
}

/* ---------- Signatures (règle 10) ---------- */

function cheminFichier(nom, motif) {
  if (!motif.test(nom)) throw new AppError(500, 'INTERNAL');
  const f = path.resolve(PIECES_DIR, nom);
  if (path.dirname(f) !== path.resolve(PIECES_DIR)) throw new AppError(500, 'INTERNAL');
  return f;
}
function effacer(nom, motif) {
  try { fs.unlinkSync(cheminFichier(nom, motif)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
}
function ecrireFichier(contenu, extension, motif) {
  fs.mkdirSync(PIECES_DIR, { recursive: true });
  const nom = `${crypto.randomBytes(16).toString('hex')}.${extension}`;
  const cible = cheminFichier(nom, motif);
  fs.writeFileSync(`${cible}.tmp`, contenu);
  fs.renameSync(`${cible}.tmp`, cible);
  return nom;
}

/** Règle 10 : signature de la remise (prêt remis) ou du retour (prêt rendu), dessinée sur l'écran. Rend le prêt. */
function signer(user, id, { moment, signataire, image }, channel = 'api') {
  gestion(user);
  const p = charger(user, id);
  if (!['remise', 'retour'].includes(moment)) throw new AppError(400, 'VALIDATION');
  if ((moment === 'remise' && p.etat !== 'remis') || (moment === 'retour' && p.etat !== 'rendu')) throw new AppError(409, 'PRET_SIGNATURE_FIGEE', { etat: p.etat });
  const nom = String(signataire || '').trim();
  if (nom.length < 2 || nom.length > 120) throw new AppError(400, 'VALIDATION');
  const m = DATA_URL.exec(String(image || ''));
  if (!m) throw new AppError(400, 'FILE_TYPE');
  const buf = Buffer.from(m[1], 'base64');
  if (!buf.length) throw new AppError(400, 'FILE_MISSING');
  if (buf.length > SIGNATURE_OCTETS_MAX) throw new AppError(413, 'PAYLOAD_TOO_LARGE');
  const r = controler(buf, 'image/png', ['image/png']);
  if (r.error) throw new AppError(400, r.error);
  const fichier = ecrireFichier(r.data, 'png', NOM_SIGNATURE);
  const db = getDb();
  const avant = db.prepare('SELECT id, fichier FROM pret_signatures WHERE pret_id = ? AND moment = ?').get(id, moment);
  try {
    db.transaction(() => {
      if (avant) db.prepare('DELETE FROM pret_signatures WHERE id = ?').run(avant.id);
      db.prepare(`INSERT INTO pret_signatures (entite_id, pret_id, moment, signataire, auteur_id, fichier, octets, largeur, hauteur) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(p.entite_id, id, moment, nom, user.id, fichier, r.data.length, r.width || null, r.height || null);
      logAudit(user.id, 'pret.signature', 'pret', id, { numero: p.numero, moment, octets: r.data.length, remplacee: avant ? 1 : 0 }, channel, p.entite_id);
    })();
  } catch (e) {
    effacer(fichier, NOM_SIGNATURE);
    throw e;
  }
  if (avant) effacer(avant.fichier, NOM_SIGNATURE);
  return sortie(user, charger(user, id));
}

/** Image d'une signature (qui gère le matériel). */
function fichierSignature(user, id, moment) {
  gestion(user);
  charger(user, id);
  if (!['remise', 'retour'].includes(moment)) throw new AppError(400, 'VALIDATION');
  const s = getDb().prepare('SELECT fichier FROM pret_signatures WHERE pret_id = ? AND moment = ?').get(id, moment);
  if (!s) throw new AppError(404, 'NOT_FOUND');
  const f = cheminFichier(s.fichier, NOM_SIGNATURE);
  if (!fs.existsSync(f)) throw new AppError(404, 'NOT_FOUND');
  return { file: f, type: 'image/png', nom: `signature-${id}-${moment}.png` };
}

/** Image d'une signature pour le bon (demandeur ou qui gère) : chemin ou null. */
function signaturePourBon(id, moment) {
  const s = getDb().prepare('SELECT fichier, signataire, created_at FROM pret_signatures WHERE pret_id = ? AND moment = ?').get(id, moment);
  if (!s) return null;
  const f = cheminFichier(s.fichier, NOM_SIGNATURE);
  return fs.existsSync(f) ? { file: f, signataire: s.signataire, le: s.created_at } : null;
}

/* ---------- Photos du retour (règle 11) ---------- */

/** Contrôle avant la lecture du fichier : droit, module, état, nombre ; rend les plafonds. */
function peutAjouterPhoto(user, id, articleId) {
  gestion(user);
  const p = charger(user, id);
  if (p.etat !== 'remis' && p.etat !== 'rendu') throw new AppError(409, 'PRET_ETAT', { etat: p.etat });
  if (articleId && !getDb().prepare('SELECT 1 FROM pret_lignes WHERE pret_id = ? AND article_id = ?').get(id, articleId)) throw new AppError(409, 'PRET_ARTICLE');
  const n = getDb().prepare('SELECT COUNT(*) AS n FROM pret_photos WHERE pret_id = ?').get(id).n;
  if (n >= PHOTOS_MAX) throw new AppError(409, 'PRET_PHOTOS_PLAFOND', { max: PHOTOS_MAX });
  const mo = Number(require('./parametres-entite').valeur(p.entite_id, 'pieces.taille_max_mo')) || 10;
  return { p, octets: Math.min(mo * 1024 * 1024, PIECE_MAX_OCTETS), types: [...IMAGES] };
}

function ajouterPhoto(user, id, articleId, buf, annonce, channel = 'api') {
  const c = peutAjouterPhoto(user, id, articleId);
  if (!Buffer.isBuffer(buf) || !buf.length) throw new AppError(400, 'FILE_MISSING');
  if (buf.length > c.octets) throw new AppError(413, 'PAYLOAD_TOO_LARGE');
  const r = controler(buf, annonce, c.types);
  if (r.error) throw new AppError(400, r.error);
  const fichier = ecrireFichier(r.data, EXTENSION[r.type], NOM_PHOTO);
  try {
    getDb().prepare(`INSERT INTO pret_photos (entite_id, pret_id, article_id, fichier, type, octets, largeur, hauteur, auteur_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(c.p.entite_id, id, articleId || null, fichier, r.type, r.data.length, r.width || null, r.height || null, user.id);
  } catch (e) {
    effacer(fichier, NOM_PHOTO);
    throw e;
  }
  logAudit(user.id, 'pret.photo', 'pret', id, { numero: c.p.numero, article_id: articleId || null, octets: r.data.length }, channel, c.p.entite_id);
  return sortie(user, charger(user, id));
}

function chargerPhoto(user, photoId) {
  const ph = getDb().prepare('SELECT id, entite_id, pret_id, fichier, type FROM pret_photos WHERE id = ?').get(photoId);
  if (!ph) throw new AppError(404, 'NOT_FOUND');
  const p = charger(user, ph.pret_id);
  return { ph, p };
}

/** Fichier d'une photo du retour : qui gère et le demandeur du prêt. */
function fichierPhoto(user, photoId) {
  lecteur(user);
  const { ph } = chargerPhoto(user, photoId);
  const f = cheminFichier(ph.fichier, NOM_PHOTO);
  if (!fs.existsSync(f)) throw new AppError(404, 'NOT_FOUND');
  return { file: f, type: ph.type, nom: `pret-photo-${ph.id}.${EXTENSION[ph.type]}` };
}

function resumeSuppressionPhoto(user, photoId) {
  gestion(user);
  const { ph, p } = chargerPhoto(user, photoId);
  return { action: 'delete_photo_pret', photo: { id: ph.id }, pret: { id: p.id, numero: p.numero } };
}

/** Suppression réelle d'une photo du retour (qui gère). Rend le prêt. */
function supprimerPhoto(user, photoId, channel = 'api') {
  gestion(user);
  const { ph, p } = chargerPhoto(user, photoId);
  getDb().prepare('DELETE FROM pret_photos WHERE id = ?').run(ph.id);
  effacer(ph.fichier, NOM_PHOTO);
  logAudit(user.id, 'pret.photo_supprimee', 'pret', p.id, { numero: p.numero }, channel, p.entite_id);
  return sortie(user, charger(user, p.id));
}

/* ---------- Rappel de retour et retard (règle 10, événement materiel.rappel_retour) ---------- */

/**
 * Passage du contrôle des alertes de 15 minutes : un prêt remis dont la fin tombe dans les 24 heures reçoit un rappel au
 * demandeur, une fois ; un prêt remis dont la fin est passée, un avis « pas encore rendu » au demandeur et à qui gère le
 * matériel, une fois. Rend le nombre d'avis envoyés.
 */
function rappelsRetour(maintenant = new Date()) {
  if (!require('../modules').estActif(MODULE)) return 0;
  const db = getDb();
  const now = local(maintenant);
  const demain = materiel.decalerH(now, 24);
  let n = 0;
  const aRappeler = db.prepare("SELECT id, demandeur_id FROM prets WHERE etat = 'remis' AND rappel_retour_le IS NULL AND fin > ? AND fin <= ?").all(now, demain);
  for (const p of aRappeler) {
    db.transaction(() => {
      db.prepare("UPDATE prets SET rappel_retour_le = datetime('now') WHERE id = ?").run(p.id);
      avertir(db, { evenement: 'materiel.rappel_retour', pretId: p.id, destinataires: [p.demandeur_id], auteurId: null });
    })();
    n += 1;
  }
  const enRetard = db.prepare("SELECT id, entite_id, demandeur_id FROM prets WHERE etat = 'remis' AND retard_signale_le IS NULL AND fin <= ?").all(now);
  for (const p of enRetard) {
    db.transaction(() => {
      db.prepare("UPDATE prets SET retard_signale_le = datetime('now'), rappel_retour_le = COALESCE(rappel_retour_le, datetime('now')) WHERE id = ?").run(p.id);
      avertir(db, { evenement: 'materiel.rappel_retour', variante: 'retard', pretId: p.id, destinataires: [p.demandeur_id, ...gestionnaires(db, p.entite_id)], auteurId: null });
    })();
    n += 1;
  }
  return n;
}

/** Prêt lisible par la personne (bon) : demandeur ou qui gère ; brut. */
function lisible(user, id) {
  lecteur(user);
  return charger(user, id);
}

module.exports = { list, get, create, confirmer, refuser, annuler, resumeAnnulation, pourReservation, controlerPourReservation, annulerPourReservation, deLaReservation,
  gestionnaires, gere, remettre, rendre, signer, fichierSignature, signaturePourBon, peutAjouterPhoto, ajouterPhoto, fichierPhoto, resumeSuppressionPhoto, supprimerPhoto,
  lisible, lignesDe, rappelsRetour, PHOTOS_MAX, REMISE_AVANCE_J };
