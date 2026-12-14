/**
 * Invitations iCalendar des réservations de salles (cahier des charges SAL-08, M365-06, SAL-03 ; version 0.29.0, étape
 * 24, point 2).
 *   1. Participants : à la réservation, la personne choisit jusqu'à 50 collègues de l'entité (comptes actifs qui y ont un
 *      rôle) ; ils sont gardés sur la réservation (et sur chaque date d'une série). Aucune adresse extérieure : le
 *      contact d'un tiers reste celui de la réservation (SAL-13). Une réservation ne se modifie pas (annuler et refaire).
 *   2. Quand une réservation (ou une série) est confirmée, tout de suite ou par qui gère les salles : invitation
 *      « reservation.invitation » aux participants (cloche et courriel, préférences de chacun) et au demandeur (courriel
 *      seulement : c'est son accusé ; quand qui gère confirme, le fichier est joint à l'avis « confirmée »). Le courriel
 *      porte un fichier .ics (services/icalendar.js) à ouvrir pour l'ajouter à son agenda ; une série en un seul fichier.
 *   3. Annulation d'une réservation confirmée (par le demandeur, qui gère, une fermeture ou la désactivation de la salle) :
 *      les participants reçoivent l'avis d'annulation (variante « annulation ») avec un fichier qui retire le rendez-vous
 *      (même UID, SEQUENCE plus haute, STATUS:CANCELLED).
 *   4. Aucun envoi réel en écolage (mode test, DV-190) : le courriel et sa pièce se lisent dans le journal des courriels.
 *      Le fichier .ics est écrit dans le dossier des pièces (nom généré), effacé avec le courriel (90 jours).
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { rolesIn } = require('../auth');
const { PIECES_DIR } = require('../config');
const { calendrier } = require('./icalendar');

const MAX_PARTICIPANTS = 50;
const ICS = 'text/calendar';

/** Règle 1 : participants admis (identifiants uniques) ; 409 PARTICIPANT_INVALIDE sinon. */
function controler(entiteId, ids = []) {
  const uniques = [...new Set(ids)];
  if (uniques.length > MAX_PARTICIPANTS) throw new AppError(409, 'PARTICIPANTS_TROP', { max: MAX_PARTICIPANTS });
  for (const id of uniques) {
    const u = getDb().prepare('SELECT id, is_active FROM users WHERE id = ?').get(id);
    if (!u || !u.is_active || !rolesIn(id, entiteId).length) throw new AppError(409, 'PARTICIPANT_INVALIDE', { user_id: id });
  }
  return uniques;
}

const enregistrer = (db, reservationId, ids) => { for (const id of ids) db.prepare('INSERT INTO reservation_participants (reservation_id, user_id) VALUES (?, ?)').run(reservationId, id); };

/** Participants d'une réservation (prénom et nom), pour sa fiche : le demandeur et qui gère les salles seulement. */
const participantsDe = (reservationId) => getDb().prepare(`SELECT u.id, u.first_name AS prenom, u.last_name AS nom FROM reservation_participants p
  JOIN users u ON u.id = p.user_id WHERE p.reservation_id = ? ORDER BY u.last_name, u.first_name`).all(reservationId);

function lignes(db, ids) {
  const inQ = ids.map(() => '?').join(', ');
  return db.prepare(`SELECT r.id, r.entite_id, r.numero, r.date, r.heure_debut, r.heure_fin, r.objet, r.etat, r.salle_id, r.demandeur_id,
    l.code AS lieu_code, l.nom_fr, l.nom_nl FROM reservations r JOIN salles s ON s.id = r.salle_id JOIN lieux l ON l.id = s.lieu_id
    WHERE r.id IN (${inQ}) ORDER BY r.date, r.heure_debut`).all(...ids);
}

/** Le fichier .ics d'une ou de plusieurs réservations, dans une langue ; annulation : rendez-vous retirés. */
function contenu(rs, lang, { annulation = false } = {}) {
  return calendrier(rs.map((r) => ({
    uid: `${r.numero}@gmao`, date: r.date, debut: r.heure_debut, fin: r.heure_fin, resume: r.objet,
    lieu: `${lang === 'nl' ? r.nom_nl : r.nom_fr} (${r.lieu_code})`,
    description: lang === 'nl' ? `Zaalreservatie ${r.numero}` : `Réservation de salle ${r.numero}`,
    statut: annulation ? 'CANCELLED' : r.etat === 'en_attente' ? 'TENTATIVE' : 'CONFIRMED', sequence: annulation ? 1 : 0,
  })));
}

/** Règle 4 : pièce jointe .ics écrite dans le dossier des pièces (nom généré), pour le courriel. */
function piece(texte, numero, annulation) {
  fs.mkdirSync(PIECES_DIR, { recursive: true });
  const fichier = `${crypto.randomBytes(16).toString('hex')}.ics`;
  fs.writeFileSync(path.join(PIECES_DIR, fichier), texte, 'utf8');
  return { nom: `${annulation ? 'annulation' : 'invitation'}-${numero}.ics`, type: ICS, octets: Buffer.byteLength(texte, 'utf8'), fichier, genere: 1 };
}
/** Pièces jointes d'un envoi, par langue (le fichier n'est écrit qu'une fois par langue). */
function piecesPar(rs, options) {
  const faites = {};
  return (lang) => {
    if (!faites[lang]) faites[lang] = [piece(contenu(rs, lang, options), rs[0].numero, options.annulation)];
    return faites[lang];
  };
}

const creneauTexte = (rs, lang) => {
  const j = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
  const r = rs[0];
  const premier = lang === 'nl' ? `op ${j(r.date)} van ${r.heure_debut} tot ${r.heure_fin}` : `le ${j(r.date)} de ${r.heure_debut} à ${r.heure_fin}`;
  if (rs.length === 1) return premier;
  return lang === 'nl' ? `${premier} en nog ${rs.length - 1} datum(s) (zie de bijlage)` : `${premier} et ${rs.length - 1} autre(s) date(s) (voir la pièce jointe)`;
};

/**
 * Règles 2 et 3 : envoie l'invitation (ou son annulation) d'une ou de plusieurs réservations d'une même série, dans la
 * transaction de l'appelant. demandeur : aussi au demandeur, par courriel seulement (accusé, même s'il est l'auteur).
 */
function envoyer(db, { ids, auteurId = null, annulation = false, demandeur = false }) {
  if (!ids.length) return 0;
  const rs = lignes(db, ids);
  if (!rs.length) return 0;
  const notifications = require('./notifications');
  const courriel = require('./courriel');
  const modeles = require('./modeles-courriel');
  const preferences = require('./preferences-notification');
  const r = rs[0];
  const inQ = ids.map(() => '?').join(', ');
  const participants = db.prepare(`SELECT DISTINCT user_id FROM reservation_participants WHERE reservation_id IN (${inQ})`).all(...ids)
    .map((x) => x.user_id).filter((id) => id !== auteurId && id !== r.demandeur_id);
  const evenement = 'reservation.invitation';
  const variante = annulation ? 'annulation' : 'defaut';
  const lienSalle = `/salles?salle=${r.salle_id}`;
  const lienResa = `/reservations?reservation=${r.id}`;
  if (participants.length) {
    notifications.notifier(db, { evenement, entiteId: r.entite_id, objet: 'reservation', objetId: r.id, numero: r.numero, auteurId,
      destinataires: participants.map((userId) => ({ userId, lien: lienSalle, variante })) });
  }
  const pieces = piecesPar(rs, { annulation });
  const smtp = courriel.mode() === 'smtp';
  const entite = db.prepare('SELECT nom_fr, nom_nl FROM entites WHERE id = ?').get(r.entite_id);
  const destinataires = [...participants.map((id) => ({ id, lien: lienSalle })), ...(demandeur ? [{ id: r.demandeur_id, lien: lienResa }] : [])];
  let n = 0;
  for (const d of destinataires) {
    const u = db.prepare('SELECT id, email, preferred_lang, is_active FROM users WHERE id = ?').get(d.id);
    if (!u || !u.is_active || !u.email || (smtp && /\.invalid$/i.test(u.email))) continue;
    const voie = preferences.courriel(db, u.id, evenement, variante);
    if (voie === 'aucun') continue;
    if (voie === 'resume') {
      preferences.ajouterAuResume(db, { userId: u.id, entiteId: r.entite_id, evenement, variante, objet: 'reservation', objetId: r.id, numero: r.numero, lien: d.lien });
      continue;
    }
    const lang = u.preferred_lang === 'nl' ? 'nl' : 'fr';
    const c = modeles.composer(annulation ? 'reservation.invitation.annulation' : 'reservation.invitation', lang, {
      numero: r.numero, lieu: `${r.lieu_code} · ${lang === 'nl' ? r.nom_nl : r.nom_fr}`, creneau: creneauTexte(rs, lang), entite: entite ? entite[`nom_${lang}`] : '', lien: d.lien });
    courriel.mettreEnFile(db, { destinataire: u.email, userId: u.id, entiteId: r.entite_id, langue: lang, evenement, objet: 'reservation', objetId: r.id,
      numero: r.numero, sujet: c.sujet, corps: c.corps, auteurId, pieces: pieces(lang) });
    n += 1;
  }
  return n;
}

/** Le fichier .ics d'une réservation, pour « Ajouter à mon agenda » (demandeur, qui gère les salles). */
function fichier(reservation, lang) {
  const rs = lignes(getDb(), [reservation.id]);
  return { nom: `${reservation.numero}.ics`, texte: contenu(rs, lang, { annulation: reservation.etat === 'annulee' || reservation.etat === 'refusee' }) };
}

module.exports = { controler, enregistrer, participantsDe, envoyer, piecesPar, contenu, fichier, lignes, MAX_PARTICIPANTS };
