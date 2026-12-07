/**
 * Prestation d'une tâche confiée à un prestataire (cahier des charges EXT-01 à EXT-03 ; version 0.25.0, étape 21 A,
 * point 1). La tâche se confie au prestataire par l'affectation (règle 24 de services/taches.js). Ici :
 *   1. Lecture (GET /api/taches/:id/prestation) : le service technique (« demandes:entite ») ; prestataire et ses
 *      coordonnées, référence, coûts prévu et réel (centimes), rapports joints, envois faits, photos qui peuvent partir
 *      (images jointes par le demandeur à la demande, photos avant et après de la tâche), mode du courriel (test : rien ne
 *      part). Jamais rendue à l'ouvrier ni au demandeur.
 *   2. Référence et coûts (PUT /api/taches/:id/prestation) : le gestionnaire et le responsable (« demandes:traiter ») ;
 *      référence libre du bon de commande ou du marché (100 caractères ; le lien avec 3P Procura passe par elle, sans
 *      échange automatique, EXT-03), coût prévu et coût réel en centimes (0 à 10 000 000,00 euros) ; une clé absente
 *      garde sa valeur, null l'efface. Tâche sans prestataire : 409 SANS_PRESTATAIRE ; demande fermée : 409
 *      PRESTATION_FIGEE. Journal tache.prestation : champs changés, valeurs avant et après (aucune donnée personnelle).
 *   3. Rapports du prestataire (EXT-01) : PDF, JPEG ou PNG, contrôlés par fichiers.js, taille plafonnée par
 *      « pieces.taille_max_mo » ; dix par tâche au plus (409 RAPPORTS_MAX) ; chaque dépôt garde les précédents ; dépôt
 *      et suppression réelle (fichier effacé) par le service (« demandes:traiter ») sur une tâche confiée à un prestataire
 *      d'une demande non fermée ; lecture par le service. Journal tache.rapport et tache.rapport_supprime (taille, type),
 *      jamais le contenu.
 *   4. Envoi au prestataire (EXT-02 ; POST /api/taches/:id/envoi-prestataire) : par le service (« demandes:traiter »),
 *      tâche à faire ou en cours, demande modifiable, prestataire actif avec une adresse électronique (409
 *      PRESTATAIRE_INACTIF, PRESTATAIRE_SANS_COURRIEL). Le courriel, dans la langue du prestataire, porte le numéro, le
 *      travail, le lieu, la référence, la date prévue, un message facultatif (1 000 caractères) et le contact de la
 *      personne qui envoie ; en pièces jointes le bon de travail de la version prestataire (services/bon-travail.js) et
 *      les photos choisies (dix au plus, de la demande ou de la tâche, 409 PHOTO_INVALIDE ; 20 Mo au plus en tout, 409
 *      ENVOI_TROP_LOURD). Il passe par la file des courriels (services/courriel.js) : en mode test, il est retenu et rien
 *      ne part. L'envoi est gardé (tache_envois : destinataire, langue, nombre de photos, message donné, mode) ; journal
 *      tache.envoi_prestataire sans le message ni l'adresse.
 *   5. RGPD-11 (0.25.0, point 2) : seuls les éléments choisis partent (photos cochées, message) ; le nom et le téléphone
 *      du demandeur ne sont transmis (courriel et bon) que si le gestionnaire coche « demandeur » ; l'envoi le garde
 *      (demandeur_transmis) et le journal aussi.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { assertActif } = require('../modules');
const { rolesWith } = require('../roles');
const { getSetting } = require('../settings');
const { PIECES_DIR, PIECE_MAX_OCTETS } = require('../config');
const { controler, IMAGES, PDF } = require('../fichiers');
const parametres = require('./parametres-entite');
const taches = require('./taches');

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const RAPPORTS_MAX = 10;
const PHOTOS_MAX = 10;
const ENVOI_MAX_OCTETS = 20 * 1024 * 1024;
const TYPES_RAPPORT = [PDF, ...IMAGES];
const EXTENSION = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };
const NOM_FICHIER = /^[a-f0-9]{32}\.(jpg|png|pdf)$/;
const CANAUX = { api: 'ecran', mcp: 'mcp' };

function chemin(nom) {
  if (!NOM_FICHIER.test(nom)) throw new AppError(404, 'NOT_FOUND');
  return path.join(PIECES_DIR, nom);
}
function effacerFichier(nom) {
  try { fs.unlinkSync(chemin(nom)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
}
function ecrireFichier(buf, type) {
  fs.mkdirSync(PIECES_DIR, { recursive: true });
  const fichier = `${crypto.randomBytes(16).toString('hex')}.${EXTENSION[type]}`;
  const cible = chemin(fichier);
  fs.writeFileSync(`${cible}.tmp`, buf);
  fs.renameSync(`${cible}.tmp`, cible);
  return fichier;
}

const fermee = (etat) => require('./cycle').FERMES.includes(etat);

/** Tâche de l'entité active et sa demande (404, 403), pour le service. */
function tacheDuService(user, id, permission) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!peut(user, permission)) throw new AppError(403, 'FORBIDDEN');
  const t = taches.charger(user, id);
  const d = getDb().prepare('SELECT id, entite_id, numero, etat, lieu_id FROM demandes WHERE id = ?').get(t.demande_id);
  return { t, d };
}

/** Règle 4 : photos qui peuvent partir (images jointes à la demande par le demandeur, photos de la tâche). */
function photosPossibles(t) {
  const db = getDb();
  const pieces = db.prepare(`SELECT id, nom, type, octets, fichier FROM pieces_jointes WHERE demande_id = ? AND message_id IS NULL AND attente_message = 0
    AND type IN ('image/jpeg', 'image/png') ORDER BY id`).all(t.demande_id).map((p) => ({ source: 'piece', id: p.id, nom: p.nom, type: p.type, octets: p.octets, fichier: p.fichier }));
  const photos = db.prepare("SELECT id, moment, type, octets, fichier FROM tache_photos WHERE tache_id = ? ORDER BY moment = 'apres', id").all(t.id)
    .map((p) => ({ source: 'tache', id: p.id, nom: `${p.moment === 'avant' ? 'avant' : 'apres'}-${p.id}.${EXTENSION[p.type]}`, moment: p.moment, type: p.type, octets: p.octets, fichier: p.fichier }));
  return [...pieces, ...photos];
}
const sansFichier = ({ fichier: _f, ...reste }) => reste;

/** Règle 1 : prestation d'une tâche, pour le service. */
function lire(user, id) {
  const { t, d } = tacheDuService(user, id, 'demandes:entite');
  const db = getDb();
  const p = t.prestataire_id ? db.prepare(`SELECT id, nom, numero_entreprise, langue, contact_nom, telephone, courriel, reference_marche, is_active
    FROM prestataires WHERE id = ?`).get(t.prestataire_id) : null;
  const rapports = db.prepare(`SELECT r.id, r.nom, r.type, r.octets, r.prestataire_id, r.created_at, u.first_name AS auteur_prenom, u.last_name AS auteur_nom
    FROM tache_rapports r LEFT JOIN users u ON u.id = r.created_by WHERE r.tache_id = ? ORDER BY r.id`).all(t.id);
  const envois = db.prepare(`SELECT e.id, e.prestataire_id, p.nom AS prestataire_nom, e.destinataire, e.langue, e.photos, e.message_donne, e.demandeur_transmis, e.mode, e.created_at,
    u.first_name AS auteur_prenom, u.last_name AS auteur_nom FROM tache_envois e LEFT JOIN prestataires p ON p.id = e.prestataire_id
    LEFT JOIN users u ON u.id = e.created_by WHERE e.tache_id = ? ORDER BY e.id DESC`).all(t.id);
  const ecrire = peut(user, 'demandes:traiter') && !fermee(d.etat);
  return {
    tache_id: t.id, demande_id: d.id, numero: d.numero, rang: t.rang, etat: t.etat,
    prestataire: p, reference: t.prestation_reference ?? null, cout_prevu_cents: t.cout_prevu_cents ?? null, cout_reel_cents: t.cout_reel_cents ?? null,
    rapports, envois, photos: photosPossibles(t).map(sansFichier),
    modifiable: ecrire && p ? 1 : 0,
    rapport_possible: ecrire && p && rapports.length < RAPPORTS_MAX ? 1 : 0,
    envoi_possible: ecrire && p && p.is_active && p.courriel && ['a_faire', 'en_cours'].includes(t.etat) && taches.DEMANDE_MODIFIABLE.includes(d.etat) ? 1 : 0,
    courriel_mode: require('./courriel').mode(),
    rapports_max: RAPPORTS_MAX, photos_max: PHOTOS_MAX,
  };
}

/** Règle 2 : référence et coûts. */
function modifier(user, id, data, channel = 'api') {
  assertActif('demandes');
  const { t, d } = tacheDuService(user, id, 'demandes:traiter');
  if (!t.prestataire_id) throw new AppError(409, 'SANS_PRESTATAIRE');
  if (fermee(d.etat)) throw new AppError(409, 'PRESTATION_FIGEE', { etat: d.etat });
  const avant = { reference: t.prestation_reference ?? null, cout_prevu_cents: t.cout_prevu_cents ?? null, cout_reel_cents: t.cout_reel_cents ?? null };
  const apres = { ...avant };
  if (data.reference !== undefined) apres.reference = data.reference === null ? null : (String(data.reference).trim() || null);
  if (data.cout_prevu_cents !== undefined) apres.cout_prevu_cents = data.cout_prevu_cents;
  if (data.cout_reel_cents !== undefined) apres.cout_reel_cents = data.cout_reel_cents;
  const changes = Object.keys(avant).filter((k) => avant[k] !== apres[k]);
  if (changes.length) {
    const db = getDb();
    db.transaction(() => {
      db.prepare(`UPDATE demande_taches SET prestation_reference = ?, cout_prevu_cents = ?, cout_reel_cents = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?`)
        .run(apres.reference, apres.cout_prevu_cents, apres.cout_reel_cents, user.id, t.id);
      logAudit(user.id, 'tache.prestation', 'tache', t.id, {
        numero: d.numero, rang: t.rang, prestataire_id: t.prestataire_id,
        avant: Object.fromEntries(changes.map((k) => [k, avant[k]])), apres: Object.fromEntries(changes.map((k) => [k, apres[k]])),
      }, channel, d.entite_id);
    })();
  }
  return lire(user, id);
}

/** Règle 3 : plafond de taille d'un rapport (réglage de l'entité, plafond de l'instance). */
const octetsMax = (entiteId) => Math.min(Number(parametres.valeur(entiteId, 'pieces.taille_max_mo')) * 1024 * 1024, PIECE_MAX_OCTETS);

/** Règle 3 : contrôle avant la lecture du fichier (route multipart). Rend les plafonds. */
function peutDeposer(user, id) {
  assertActif('demandes');
  const { t, d } = tacheDuService(user, id, 'demandes:traiter');
  if (!t.prestataire_id) throw new AppError(409, 'SANS_PRESTATAIRE');
  if (fermee(d.etat)) throw new AppError(409, 'PRESTATION_FIGEE', { etat: d.etat });
  if (getDb().prepare('SELECT COUNT(*) AS n FROM tache_rapports WHERE tache_id = ?').get(t.id).n >= RAPPORTS_MAX) throw new AppError(409, 'RAPPORTS_MAX', { max: RAPPORTS_MAX });
  return { octets: octetsMax(t.entite_id), types: [...TYPES_RAPPORT] };
}

/** Nom affiché d'un rapport : le nom d'origine nettoyé, avec l'extension du type reconnu. */
function nomRapport(origine, type) {
  const base = String(origine || '').normalize('NFC').replace(/\.[A-Za-z0-9]{1,5}$/, '').replace(/[^\p{L}\p{N} ._()-]/gu, '').trim().slice(0, 100);
  return `${base || 'rapport'}.${EXTENSION[type]}`;
}

function deposer(user, id, buf, annonce, origine, channel = 'api') {
  peutDeposer(user, id);
  const { t, d } = tacheDuService(user, id, 'demandes:traiter');
  const r = controler(buf, annonce, TYPES_RAPPORT);
  if (r.error) throw new AppError(400, r.error);
  const fichier = ecrireFichier(r.data, r.type);
  const nom = nomRapport(origine, r.type);
  let rid;
  try {
    rid = getDb().prepare(`INSERT INTO tache_rapports (entite_id, tache_id, demande_id, prestataire_id, fichier, nom, type, octets, canal, created_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(t.entite_id, t.id, d.id, t.prestataire_id, fichier, nom, r.type, r.data.length, CANAUX[channel] || 'api', user.id).lastInsertRowid;
  } catch (e) {
    effacerFichier(fichier);
    throw e;
  }
  logAudit(user.id, 'tache.rapport', 'tache', t.id, { numero: d.numero, rang: t.rang, prestataire_id: t.prestataire_id, type: r.type, octets: r.data.length }, channel, d.entite_id);
  return { id: rid, nom, type: r.type, octets: r.data.length };
}

function chargerRapport(user, rapportId, permission) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  const r = getDb().prepare('SELECT id, entite_id, tache_id, demande_id, fichier, nom, type, octets FROM tache_rapports WHERE id = ?').get(rapportId);
  if (!r) throw new AppError(404, 'NOT_FOUND');
  if (r.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  if (!peut(user, permission)) throw new AppError(403, 'FORBIDDEN');
  return r;
}

function fichierRapport(user, rapportId) {
  const r = chargerRapport(user, rapportId, 'demandes:entite');
  const f = chemin(r.fichier);
  if (!fs.existsSync(f)) throw new AppError(404, 'NOT_FOUND');
  return { file: f, type: r.type, nom: r.nom };
}

function controlerSuppression(user, rapportId) {
  const r = chargerRapport(user, rapportId, 'demandes:traiter');
  const d = getDb().prepare('SELECT numero, etat FROM demandes WHERE id = ?').get(r.demande_id);
  if (fermee(d.etat)) throw new AppError(409, 'PRESTATION_FIGEE', { etat: d.etat });
  const t = getDb().prepare('SELECT rang FROM demande_taches WHERE id = ?').get(r.tache_id);
  return { r, d, t };
}

/** Résumé avant confirmation (MCP prepare_delete_rapport_tache). */
function resumeSuppression(user, rapportId) {
  const { r, d, t } = controlerSuppression(user, rapportId);
  return { action: 'delete_rapport_tache', rapport: { id: r.id, nom: r.nom, octets: r.octets, demande_numero: d.numero, tache_rang: t.rang }, definitif: true };
}

function supprimerRapport(user, rapportId, channel = 'api') {
  assertActif('demandes');
  const { r, d, t } = controlerSuppression(user, rapportId);
  getDb().prepare('DELETE FROM tache_rapports WHERE id = ?').run(r.id);
  effacerFichier(r.fichier);
  logAudit(user.id, 'tache.rapport_supprime', 'tache', r.tache_id, { numero: d.numero, rang: t.rang, type: r.type, octets: r.octets }, channel, r.entite_id);
  return { id: r.id, supprime: 1 };
}

const TEXTE = {
  fr: {
    sujet: '{numero} — intervention demandée : {titre}',
    corps: "Bonjour,\n\n{entite} vous confie l'intervention suivante.\n\nDemande : {numero}, tâche {rang}\nTravail : {titre}\nLieu : {lieu}\n{adresse}Référence : {reference}\nDate prévue : {date}\n{demandeur}{message}\nLe bon de travail est joint à ce courriel{photos}.\n\nContact au service technique : {contact}\n\nMerci de rappeler le numéro {numero} dans votre réponse et sur votre facture.\n\n{application}",
    sans: 'à convenir', aucune: 'non communiquée', photos1: ', avec 1 photo', photosN: ', avec {n} photos', message: 'Message du service technique :', adresse: 'Adresse : ', demandeur: 'Demandeur : ',
  },
  nl: {
    sujet: '{numero} — gevraagde interventie: {titre}',
    corps: 'Goedendag,\n\n{entite} vertrouwt u de volgende interventie toe.\n\nAanvraag: {numero}, taak {rang}\nWerk: {titre}\nPlaats: {lieu}\n{adresse}Referentie: {reference}\nGeplande datum: {date}\n{demandeur}{message}\nDe werkbon is bij deze e-mail gevoegd{photos}.\n\nContact bij de technische dienst: {contact}\n\nGelieve het nummer {numero} te vermelden in uw antwoord en op uw factuur.\n\n{application}',
    sans: 'af te spreken', aucune: 'niet meegedeeld', photos1: ', met 1 foto', photosN: ', met {n} foto\'s', message: 'Bericht van de technische dienst:', adresse: 'Adres: ', demandeur: 'Aanvrager: ',
  },
};
const remplir = (modele, v) => modele.replace(/\{([a-z]+)\}/g, (m, k) => (v[k] !== undefined ? String(v[k]) : m));

/** Règle 4 : contrôle de l'envoi ; rend la tâche, la demande, le prestataire et les photos choisies (avec leur fichier). */
function controlerEnvoi(user, id, { photos = [], message, demandeur = 0 } = {}) {
  assertActif('demandes');
  const { t, d } = tacheDuService(user, id, 'demandes:traiter');
  if (!t.prestataire_id) throw new AppError(409, 'SANS_PRESTATAIRE');
  if (!['a_faire', 'en_cours'].includes(t.etat)) throw new AppError(409, 'TACHE_FERMEE', { etat: t.etat });
  if (!taches.DEMANDE_MODIFIABLE.includes(d.etat)) throw new AppError(409, 'TACHES_FIGEES', { etat: d.etat });
  const p = getDb().prepare('SELECT id, nom, langue, courriel, is_active FROM prestataires WHERE id = ?').get(t.prestataire_id);
  if (!p.is_active) throw new AppError(409, 'PRESTATAIRE_INACTIF');
  if (!p.courriel) throw new AppError(409, 'PRESTATAIRE_SANS_COURRIEL');
  if (photos.length > PHOTOS_MAX) throw new AppError(409, 'PHOTOS_TROP', { max: PHOTOS_MAX });
  const possibles = photosPossibles(t);
  const choisies = [];
  for (const ref of photos) {
    const x = possibles.find((y) => y.source === ref.source && y.id === ref.id);
    if (!x) throw new AppError(409, 'PHOTO_INVALIDE', { source: ref.source, id: ref.id });
    if (!choisies.includes(x)) choisies.push(x);
  }
  if (choisies.reduce((n, x) => n + x.octets, 0) > ENVOI_MAX_OCTETS) throw new AppError(409, 'ENVOI_TROP_LOURD', { max_mo: ENVOI_MAX_OCTETS / 1024 / 1024 });
  const texte = message === undefined || message === null ? '' : String(message).trim();
  return { t, d, p, choisies, message: texte, demandeur: demandeur ? 1 : 0 };
}

/** Résumé avant confirmation (MCP prepare_envoyer_tache_prestataire) : rien n'est écrit ni envoyé. */
function resumeEnvoi(user, id, data) {
  const { t, d, p, choisies, message, demandeur } = controlerEnvoi(user, id, data);
  return { action: 'envoyer_tache_prestataire', demandeur_transmis: demandeur, demande: { id: d.id, numero: d.numero }, tache: { id: t.id, rang: t.rang },
    prestataire: { id: p.id, nom: p.nom, langue: p.langue }, destinataire: p.courriel, photos: choisies.length, message_donne: message ? 1 : 0,
    courriel_mode: require('./courriel').mode() };
}

/** Règle 4 : envoi de la tâche au prestataire. Rend l'envoi (et la prestation à jour). */
async function envoyer(user, id, data = {}, channel = 'api') {
  const { t, d, p, choisies, message, demandeur } = controlerEnvoi(user, id, data);
  const l = p.langue === 'nl' ? 'nl' : 'fr';
  const bon = await require('./bon-travail').bonTache(user, t.id, { langue: l }, channel, { pourEnvoi: true, avecDemandeur: !!demandeur });
  const db = getDb();
  const moi = db.prepare('SELECT first_name, last_name, email, telephone FROM users WHERE id = ?').get(user.id) || {};
  const entite = db.prepare('SELECT nom_fr, nom_nl FROM entites WHERE id = ?').get(d.entite_id);
  const demandes = require('./demandes');
  const lieuChemin = d.lieu_id ? demandes.chemin(d.lieu_id) : [];
  const L = TEXTE[l];
  const adresse = (() => {
    for (let i = lieuChemin.length - 1; i >= 0; i -= 1) {
      const r = db.prepare('SELECT adresse, code_postal, commune FROM lieux WHERE id = ?').get(lieuChemin[i].id);
      if (r && (r.adresse || r.commune)) return [r.adresse, [r.code_postal, r.commune].filter(Boolean).join(' ')].filter(Boolean).join(', ');
    }
    return null;
  })();
  const v = {
    numero: d.numero, rang: t.rang, titre: t.titre, entite: l === 'nl' ? entite.nom_nl : entite.nom_fr,
    lieu: lieuChemin.map((c) => `${l === 'nl' ? c.nom_nl : c.nom_fr} (${c.code})`).join(' › ') || L.aucune,
    adresse: adresse ? `${L.adresse}${adresse}\n` : '',
    reference: t.prestation_reference || L.aucune,
    date: t.date_prevue ? `${t.date_prevue.split('-').reverse().join('/')}${t.heure_debut ? ` ${t.heure_debut}` : ''}` : L.sans,
    message: message ? `\n${L.message}\n${message}\n` : '',
    demandeur: (() => {
      if (!demandeur) return '';
      const q = db.prepare('SELECT u.first_name, u.last_name, u.telephone FROM demandes d JOIN users u ON u.id = d.demandeur_id WHERE d.id = ?').get(d.id);
      return q ? `${L.demandeur}${[`${q.first_name || ''} ${q.last_name || ''}`.trim(), q.telephone].filter(Boolean).join(', ')}\n` : '';
    })(),
    photos: choisies.length === 1 ? L.photos1 : choisies.length > 1 ? L.photosN.replace('{n}', choisies.length) : '',
    contact: [`${moi.first_name || ''} ${moi.last_name || ''}`.trim(), moi.telephone, moi.email].filter(Boolean).join(', '),
    application: getSetting(l === 'nl' ? 'app.name_nl' : 'app.name_fr') || 'GMAO',
  };
  const fichierBon = ecrireFichier(bon.contenu, PDF);
  const pieces = [{ nom: bon.nom, type: PDF, octets: bon.contenu.length, fichier: fichierBon, genere: 1 },
    ...choisies.map((x) => ({ nom: x.nom, type: x.type, octets: x.octets, fichier: x.fichier, genere: 0 }))];
  const courriel = require('./courriel');
  let envoiId;
  let courrielId;
  try {
    db.transaction(() => {
      courrielId = courriel.mettreEnFile(db, {
        destinataire: p.courriel, userId: null, entiteId: d.entite_id, langue: l, evenement: 'prestataire.envoi', objet: 'demande', objetId: d.id,
        numero: d.numero, sujet: remplir(L.sujet, v).slice(0, 200), corps: remplir(L.corps, v).slice(0, 10000), auteurId: user.id, pieces,
      });
      envoiId = db.prepare(`INSERT INTO tache_envois (entite_id, tache_id, demande_id, prestataire_id, destinataire, langue, photos, message_donne, demandeur_transmis, courriel_id, mode, canal, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(d.entite_id, t.id, d.id, p.id, p.courriel, l, choisies.length, message ? 1 : 0, demandeur, courrielId,
        courriel.mode(), CANAUX[channel] || 'api', user.id).lastInsertRowid;
      logAudit(user.id, 'tache.envoi_prestataire', 'tache', t.id, { numero: d.numero, rang: t.rang, prestataire_id: p.id, langue: l, photos: choisies.length,
        message_donne: message ? 1 : 0, demandeur_transmis: demandeur, mode: courriel.mode() }, channel, d.entite_id);
    })();
  } catch (e) {
    effacerFichier(fichierBon);
    throw e;
  }
  return { envoi: { id: envoiId, courriel_id: courrielId, destinataire: p.courriel, langue: l, photos: choisies.length, mode: courriel.mode() }, prestation: lire(user, id) };
}

module.exports = { lire, modifier, peutDeposer, deposer, fichierRapport, resumeSuppression, supprimerRapport, resumeEnvoi, envoyer, RAPPORTS_MAX, PHOTOS_MAX };
