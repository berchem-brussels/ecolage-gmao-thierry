/**
 * Avis des personnes concernées par une demande (version 0.17.0, étape 13, point 4 ; cahier des charges NOT-01, NOT-02,
 * NOT-04, NOT-06, DEM-04, DEM-07, DEM-12, DEM-15, LNG-05 ; DV-135). Chaque avis va dans la cloche (notifications.js) et
 * part par courriel (courriel.js, modèle de modeles-courriel.js), dans la transaction de l'action qui le cause.
 *   1. Dépôt : accusé de réception au demandeur (variante « validation » si la demande attend le chef de service) et au
 *      bénéficiaire (variante « beneficiaire ») ; « demande à valider » au chef de service et au suppléant en période ;
 *      « danger parti sans validation » à eux aussi quand une demande à valider signale un danger (DV-135).
 *   2. Décision du chef : « validée » ou « refusée » au demandeur et au bénéficiaire. Dès que la demande quitte l'attente de
 *      validation (décision, annulation), « demande à valider » est marquée lue chez le chef et le suppléant : plus rien
 *      à faire, la cloche ne la compte plus.
 *   3. Changement d'état (NOT-01 : intervention prévue, en attente, travaux terminés, clôturée ; et les
 *      fermetures que le demandeur doit connaître : refusée par le service, annulée, regroupée) : au demandeur, au
 *      bénéficiaire et aux personnes qui suivent la demande (« Moi aussi » ou abonnement, DEM-04). « En cours » et
 *      « Rouverte » ne font pas d'avis (étape intermédiaire ; réouverture faite par le demandeur).
 *   4. Personne n'est averti de sa propre action : la notification naît lue, aucun courriel ne part. Seule exception,
 *      l'accusé de réception par courriel de qui envoie sa propre demande (DEM-12 : « à l'écran et par courriel »). Un compte inactif
 *      ou sans rôle dans l'entité n'est pas averti. Un compte sans adresse ne reçoit que la cloche ; en envoi réel, une
 *      adresse d'un domaine réservé (.invalid, comptes de démonstration) n'est pas envoyée (en mode test, elle est retenue).
 *   6. Fil (point 5) : un message du demandeur ou du bénéficiaire avertit le service : la personne qui a qualifié la
 *      demande et celles du service qui ont déjà écrit dans le fil, sinon tout le service technique de l'entité ; un
 *      message du service avertit le demandeur et le bénéficiaire (jamais les personnes qui suivent : elles ne lisent pas
 *      le fil). Une note interne n'avertit que les collègues mentionnés. Lire le fil marque lues ces notifications.
 *   7. Tickets (point 5) : à la création, accusé à l'auteur (cloche née lue, courriel comme DEM-12) et avis aux
 *      personnes qui traitent la file du ticket ; une réponse publique de qui traite avertit l'auteur. Lien
 *      « /tickets?id= ». Sans entité (ticket informatique d'un compte sans rôle), seul le courriel part.
 *   8. Échéances (point 6 ; PRI-03, E-35) : une demande en cours dont l'échéance qui compte (prise en charge si elle est
 *      « À qualifier » ou « Rouverte », sinon fin des travaux) est à moins de deux jours ouvrés de l'entité (règle du
 *      tableau de bord) fait une alerte « échéance proche » ; dépassée, une alerte « en retard ». Une seule alerte par
 *      demande, type et échéance (table demande_alertes) : une échéance qui change en refait une. Une attente qui
 *      suspend le délai, une demande terminée ou fermée n'en font pas. Destinataire (décision de Thierry du 17/11/2026) :
 *      la personne qui a qualifié la demande si elle est active et lit encore les demandes de l'entité, sinon tout le
 *      service technique de l'entité. Contrôle dans l'API au démarrage et toutes les 15 minutes, sans tâche planifiée.
 *      Au passage en 0.17.0, les retards déjà là sont notés comme signalés sans avis (rattraper) : pas de rafale le jour
 *      de la mise à jour ; le tableau de bord les compte toujours. 8 bis (0.22.0, R4, DV-208) : une demande « À qualifier »
 *      n'a son « échéance proche » qu'une fois passée la moitié du délai de prise en charge (miDelai) : pas de second
 *      avis juste après « demande nouvelle ».
 *   9. Demande nouvelle (0.21.3, DV-180) : à son arrivée au service technique (dépôt sans validation, danger, encodage ;
 *      validation du chef), avis au gestionnaire et au responsable de l'entité, cloche et courriel ; un danger porte la
 *      variante « danger » (priorité absolue), qui ne pourra pas être désactivée quand les préférences viendront (NOT-03).
 *  10. Suivi (0.22.0, R5, DV-208) : plus d'avis pour « Qualifiée » ; un avis non lu du suivi d'une demande (reçue,
 *      validée, refusée, état, date prévue) est remplacé par le suivant : une demande, une ligne dans la cloche. Courriel
 *      à la même règle, sauf l'accusé de réception (DEM-12) : en envoi réel, il attend cinq minutes dans la file et le
 *      suivant le remplace ; en mode test, un courriel retenu depuis moins de cinq minutes est remplacé.
 *  11. Tâches (0.22.0, OUV-13) : voir tache().
 *  12. Préférences (0.25.0, étape 21 A, point 2 ; NOT-03, NOT-05) : chaque personne coupe la cloche ou le courriel d'un
 *      événement, ou reçoit ses courriels en un résumé quotidien (services/preferences-notification.js) ; un avis
 *      verrouillé (danger, garde, danger parti sans validation) part toujours, tout de suite.
 *  13. Garde (0.25.0, point 2 ; PLA-09) : voir garde().
 *  14. Escalade (0.26.0, étape 21 B, point 0 ; PRI-04) : voir verifierEscalades().
 *  16. Installation sans personne (0.33.0, « démo », point 3) : voir verifierInstallations().
 *   5. Contenu minimal (NOT-06) : numéro, lieu, état et délai dans la langue de la personne qui reçoit (LNG-05), lien vers
 *      son écran ; jamais la description, un commentaire, un motif ni un nom.
 */
const { rolesIn } = require('../auth');
const notifications = require('./notifications');
const courriel = require('./courriel');
const modeles = require('./modeles-courriel');
const echeances = require('./echeances');
const preferences = require('./preferences-notification');

/** États d'arrivée qui font un avis au demandeur, au bénéficiaire et aux personnes qui suivent (règle 3). */
// 0.22.0 (R5, DV-208) : plus d'avis pour « Qualifiée » (l'état reste lisible sur la fiche du demandeur).
const ETATS_AVIS = new Set(['planifiee', 'en_attente', 'externe', 'terminee', 'cloturee', 'refusee', 'annulee', 'fusionnee']);
const DELAI = {
  indicatif: { fr: 'au plus tard le {date}', nl: 'uiterlijk op {date}' },
  convenir: { fr: 'date à convenir avec le service technique', nl: 'datum af te spreken met de technische dienst' },
  danger: { fr: 'priorité absolue', nl: 'absolute voorrang' },
  validation: { fr: "après l'accord du chef de service", nl: 'na het akkoord van het diensthoofd' },
};

/**
 * Règle 10 (0.22.0, R5, DV-208) : avis du suivi d'une demande, une ligne dans la cloche. Un avis non lu de l'une de ces
 * familles est remplacé par le suivant (supprimé, le nouveau prend sa place) : une demande, une ligne, au dernier état.
 * Les messages, mentions et alertes du service gardent leur propre ligne (lus avec le fil, ou à traiter).
 */
const SUIVI = ['demande.recue', 'demande.validee', 'demande.refusee_validation', 'demande.etat', 'demande.date_prevue'];
/**
 * Règle 10 (courriel) : même règle pour les courriels du suivi, sauf l'accusé de réception (DEM-12), qui part toujours.
 * En envoi réel, un courriel du suivi attend REGROUPEMENT_MIN minutes dans la file ; un suivant pour la même personne et
 * la même demande le remplace. En mode test, un courriel retenu depuis moins de REGROUPEMENT_MIN minutes est remplacé.
 */
const SUIVI_COURRIEL = SUIVI.filter((e) => e !== 'demande.recue');
const REGROUPEMENT_MIN = 5;
const lienDemandeur = (id) => `/demandes?demande=${id}`;
const lienValideur = (id) => `/a-valider?demande=${id}`;
const lienService = (id) => `/demandes-entite?demande=${id}`;
const { rolesWith, ROLES } = require('../roles');

function charger(db, id) {
  return db.prepare(`SELECT d.id, d.entite_id, d.numero, d.etat, d.lieu_id, d.danger, d.echeance_le, d.date_convenue, d.service_id, d.date_prevue_connue,
    d.demandeur_id, d.beneficiaire_id, d.qualifiee_par, e.nom_fr AS entite_fr, e.nom_nl AS entite_nl
    FROM demandes d JOIN entites e ON e.id = d.entite_id WHERE d.id = ?`).get(id);
}

/** Règle 5 : valeurs du courriel dans une langue. */
const DATE_A_FIXER = { fr: 'à fixer', nl: 'nog vast te leggen' };

function valeurs(db, d, lang) {
  const chemin = require('./demandes').chemin(d.lieu_id).map((l) => l[`nom_${lang}`] || l.code).join(' › ');
  const e = db.prepare('SELECT libelle_fr, libelle_nl FROM demande_etats WHERE entite_id = ? AND code = ?').get(d.entite_id, d.etat);
  const libelle = e ? { l: lang === 'nl' ? e.libelle_nl : e.libelle_fr } : null;
  let delai;
  if (d.etat === 'en_validation') delai = DELAI.validation[lang];
  else if (d.danger) delai = DELAI.danger[lang];
  else if (d.echeance_le && !d.date_convenue) {
    const local = echeances.texteLocal(new Date(`${d.echeance_le.replace(' ', 'T')}Z`)).slice(0, 10).split('-').reverse().join('/');
    delai = DELAI.indicatif[lang].replace('{date}', local);
  } else delai = DELAI.convenir[lang];
  // 0.21.0 (point 5, SUI-03) : date prévue de l'intervention, au format jj/mm/aaaa.
  const datePrevue = d.date_prevue_connue ? d.date_prevue_connue.split('-').reverse().join('/') : DATE_A_FIXER[lang];
  return { numero: d.numero, lieu: chemin, etat: libelle ? libelle.l : d.etat, delai, date_prevue: datePrevue, entite: lang === 'nl' ? d.entite_nl : d.entite_fr };
}

/**
 * Règle 4 : cloche et courriel pour chaque destinataire. destinataires : [{ userId, lien, variante }] ; la variante
 * choisit le texte de la cloche et le modèle du courriel (« demande.recue.validation »).
 */
function avertir(db, { evenement, d, destinataires, auteurId, courrielAuteur = false, surcharge = null, remplace = null }) {
  const valides = destinataires.filter((x) => x && x.userId);
  const suivi = SUIVI.includes(evenement);
  notifications.notifier(db, { evenement, entiteId: d.entite_id, objet: 'demande', objetId: d.id, numero: d.numero, auteurId, destinataires: valides,
    remplace: remplace || (suivi ? SUIVI : null) });
  const vus = new Set();
  const smtp = courriel.mode() === 'smtp';
  let n = 0;
  for (const x of valides) {
    if (vus.has(x.userId) || (x.userId === auteurId && !courrielAuteur)) continue;
    vus.add(x.userId);
    const u = db.prepare('SELECT id, email, preferred_lang, is_active FROM users WHERE id = ?').get(x.userId);
    if (!u || !u.is_active || !u.email || !rolesIn(u.id, d.entite_id).length) continue;
    if (smtp && /\.invalid$/i.test(u.email)) continue;
    // Règle 12 (0.25.0, NOT-03, NOT-05) : courriel coupé par la personne, ou gardé pour son résumé quotidien ; un avis
    // verrouillé (danger, garde) part toujours tout de suite.
    const voie = preferences.courriel(db, u.id, evenement, x.variante);
    if (voie === 'aucun') continue;
    if (voie === 'resume') {
      preferences.ajouterAuResume(db, { userId: u.id, entiteId: d.entite_id, evenement, variante: x.variante, objet: 'demande', objetId: d.id, numero: d.numero, lien: x.lien });
      continue;
    }
    const lang = u.preferred_lang === 'nl' ? 'nl' : 'fr';
    // Modèle de la variante s'il existe (« demande.recue.validation »), sinon celui de l'événement (composer).
    const modele = x.variante && x.variante !== 'defaut' ? `${evenement}.${x.variante}` : evenement;
    const c = modeles.composer(modele, lang, { ...valeurs(db, d, lang), ...(surcharge ? surcharge(lang) : {}), lien: x.lien });
    const regroupe = SUIVI_COURRIEL.includes(evenement);
    if (regroupe) remplacerCourriels(db, u.id, d.id);
    courriel.mettreEnFile(db, { destinataire: u.email, userId: u.id, entiteId: d.entite_id, langue: lang, evenement, objet: 'demande', objetId: d.id,
      numero: d.numero, sujet: c.sujet, corps: c.corps, auteurId, differeMin: regroupe ? REGROUPEMENT_MIN : 0 });
    n += 1;
  }
  return n;
}

/** Règle 10 : courriels du suivi pas encore partis (file) ou retenus depuis moins de REGROUPEMENT_MIN minutes (mode test). */
function remplacerCourriels(db, userId, demandeId) {
  const inQ = SUIVI_COURRIEL.map(() => '?').join(', ');
  db.prepare(`DELETE FROM courriels WHERE user_id = ? AND objet = 'demande' AND objet_id = ? AND evenement IN (${inQ})
    AND ((etat = 'en_attente' AND essais = 0) OR (etat = 'test' AND created_at >= datetime('now', ?)))`)
    .run(userId, demandeId, ...SUIVI_COURRIEL, `-${REGROUPEMENT_MIN} minutes`);
}

/** Règle 1 : dépôt d'une demande. validation : null, 'demandee', 'danger', 'sans_valideur' ou 'auteur_valideur'. */
function depot(db, { demandeId, validation, auteurId }) {
  const d = charger(db, demandeId);
  avertir(db, { evenement: 'demande.recue', d, auteurId, courrielAuteur: true, destinataires: [
    { userId: d.demandeur_id, lien: lienDemandeur(d.id), variante: d.etat === 'en_validation' ? 'validation' : 'defaut' },
    { userId: d.beneficiaire_id, lien: lienDemandeur(d.id), variante: 'beneficiaire' },
  ] });
  if ((validation === 'demandee' || validation === 'danger') && d.service_id) {
    const chefs = require('./services').valideurs(d.service_id).map((userId) => ({ userId, lien: lienValideur(d.id) }));
    avertir(db, { evenement: validation === 'danger' ? 'demande.danger_sans_validation' : 'demande.validation_demandee', d, auteurId, destinataires: chefs });
  }
  if (d.etat === 'a_qualifier') nouvelleAuService(db, d, auteurId);
}

/**
 * Règle 9 (0.21.3, audit M-02 ; DEM-06, NOT-01, DV-180) : une demande qui arrive au service technique (dépôt direct,
 * danger, encodage, puis plus tard la GRC ; ou validation du chef de service) avertit le gestionnaire et le responsable
 * de l'entité (« demandes:traiter »), cloche et courriel ; variante « danger » en priorité absolue. Pas l'auteur de
 * l'action (encodage par un gestionnaire : ses collègues seulement).
 */
function nouvelleAuService(db, d, auteurId) {
  avertir(db, { evenement: 'demande.nouvelle', d, auteurId,
    destinataires: equipeService(db, d.entite_id).filter((userId) => userId !== auteurId)
      .map((userId) => ({ userId, lien: lienService(d.id), variante: d.danger ? 'danger' : 'defaut' })) });
  // Règle 13 (0.25.0, PLA-09) : un danger qui arrive hors des heures de service alerte la garde.
  if (d.danger) garde(db, { demandeId: d.id, auteurId });
}

/**
 * Règle 13 (0.25.0, étape 21 A, point 2 ; PLA-09) : une demande en priorité absolue (danger signalé à son arrivée au
 * service, ou qualifiée P1) qui arrive hors des heures de service de l'entité avertit les personnes de garde à cet
 * instant (services/gardes.js), cloche et courriel, avis verrouillé ; une seule fois par demande (garde_alertes), même
 * sans personne de garde (la demande reste au service, qui la voit à la reprise). Lien : la fiche du service pour qui
 * lit les demandes de l'entité, « Ma journée » pour un ouvrier. Dans la transaction de l'appelant ; rend le nombre de
 * personnes averties, ou null si rien n'est fait.
 */
function garde(db, { demandeId, auteurId, maintenant = new Date() }) {
  const gardes = require('./gardes');
  const d = charger(db, demandeId);
  if (!d || db.prepare('SELECT 1 FROM garde_alertes WHERE demande_id = ?').get(d.id)) return null;
  if (!gardes.horsHeures(d.entite_id, maintenant)) return null;
  const qui = gardes.deGarde(d.entite_id, maintenant);
  db.prepare('INSERT INTO garde_alertes (demande_id, entite_id, personnes) VALUES (?, ?, ?)').run(d.id, d.entite_id, qui.length);
  if (!qui.length) return 0;
  avertir(db, { evenement: 'demande.garde', d, auteurId,
    destinataires: qui.map((userId) => ({ userId, lien: aLaPermission(userId, d.entite_id, 'demandes:entite') ? lienService(d.id) : '/ma-journee' })) });
  return qui.length;
}

/** Personnes qui suivent la demande (« Moi aussi » ou abonnement). */
const suiveurs = (db, id) => db.prepare('SELECT user_id FROM demande_suiveurs WHERE demande_id = ?').all(id).map((r) => r.user_id);

/** Règles 2 et 3 : appelé par cycle.ecrire() à chaque changement d'état d'une demande existante. */
function changement(db, { demandeId, de, vers, auteurId }) {
  if (!de || de === vers) return;
  const d = charger(db, demandeId);
  if (de === 'en_validation') {
    db.prepare("UPDATE notifications SET lue_le = datetime('now') WHERE objet = 'demande' AND objet_id = ? AND evenement = 'demande.validation_demandee' AND lue_le IS NULL").run(d.id);
  }
  const concernes = [{ userId: d.demandeur_id, lien: lienDemandeur(d.id) }, { userId: d.beneficiaire_id, lien: lienDemandeur(d.id) }];
  if (de === 'en_validation' && vers === 'a_qualifier') {
    avertir(db, { evenement: 'demande.validee', d, auteurId, destinataires: concernes });
    nouvelleAuService(db, d, auteurId);
  } else if (de === 'en_validation' && vers === 'refusee_validation') avertir(db, { evenement: 'demande.refusee_validation', d, auteurId, destinataires: concernes });
  else if (ETATS_AVIS.has(vers)) {
    // La variante (état d'arrivée) choisit le texte de la cloche ; le courriel prend le modèle « demande.etat ».
    const tous = [...concernes, ...suiveurs(db, d.id).map((userId) => ({ userId, lien: lienDemandeur(d.id) }))].map((x) => ({ ...x, variante: vers }));
    avertir(db, { evenement: 'demande.etat', d, auteurId, destinataires: tous });
  }
}

/** 0.21.0 (point 5, SUI-03) : date prévue changée, au demandeur, au bénéficiaire et aux personnes qui suivent. */
function datePrevue(db, { demandeId, auteurId }) {
  const d = charger(db, demandeId);
  const tous = [d.demandeur_id, d.beneficiaire_id, ...suiveurs(db, d.id)].map((userId) => ({ userId, lien: lienDemandeur(d.id) }));
  avertir(db, { evenement: 'demande.date_prevue', d, auteurId, destinataires: tous });
}

/**
 * Règle 11 (0.22.0, étape 18, point 3 ; OUV-13, M-05) : tâche confiée (variante defaut), date ou heure changée (modifiee),
 * retirée (retiree) ou annulée (annulee), à chaque personne concernée (ouvriers de la tâche, membres et chef de son
 * équipe), cloche et courriel ; lien vers sa fiche d'intervention ; jamais la description ni les consignes (NOT-06). Un
 * avis non lu de tâche sur la même demande est remplacé par le suivant (une ligne dans la cloche).
 */
function tache(db, { demandeId, tacheId, date, heure, destinataires, auteurId }) {
  const valides = destinataires.filter((x) => x.userId && x.userId !== auteurId);
  if (!valides.length) return;
  const d = charger(db, demandeId);
  const quand = (lang) => (date ? `${date.split('-').reverse().join('/')}${heure ? `${lang === 'nl' ? ' om ' : ' à '}${heure}` : ''}` : DATE_A_FIXER[lang]);
  avertir(db, { evenement: 'tache.affectation', d, auteurId, remplace: ['tache.affectation'],
    destinataires: valides.map((x) => ({ userId: x.userId, variante: x.variante, lien: `/ma-journee?tache=${tacheId}` })),
    surcharge: (lang) => ({ date_prevue: quand(lang) }) });
}

/**
 * Règle 13 (0.23.0, étape 19, point 2 ; OUV-05) : une tâche mise en attente sur le terrain avertit le gestionnaire et le
 * responsable de l'entité (« demandes:traiter »), cloche et courriel, lien vers la fiche du service ; jamais l'auteur ;
 * ni le motif écrit ni le commentaire (NOT-06) : ils se lisent sur la fiche.
 */
function tacheAttente(db, { demandeId, auteurId }) {
  const d = charger(db, demandeId);
  avertir(db, { evenement: 'tache.attente', d, auteurId,
    destinataires: equipeService(db, d.entite_id).filter((userId) => userId !== auteurId).map((userId) => ({ userId, lien: lienService(d.id) })) });
}

/** Rôles de l'entité qui ont une permission (« demandes:entite »…). */
const aLaPermission = (userId, entiteId, permission) => rolesIn(userId, entiteId).some((r) => rolesWith(permission).includes(r));

/** Règle 6 : personnes du service à avertir d'un message du demandeur. */
function equipe(db, d) {
  const ids = new Set();
  if (d.qualifiee_par) ids.add(d.qualifiee_par);
  for (const r of db.prepare("SELECT DISTINCT user_id FROM demande_messages WHERE demande_id = ? AND auteur = 'service' AND user_id IS NOT NULL").all(d.id)) ids.add(r.user_id);
  let out = [...ids].filter((u) => aLaPermission(u, d.entite_id, 'demandes:entite'));
  if (!out.length) out = equipeService(db, d.entite_id);
  return out;
}

/** Règle 6 : nouveau message du fil (auteur : demandeur, beneficiaire ou service) et mentions d'une note interne. */
function message(db, { demandeId, auteur, interne, mentions = [], auteurId }) {
  const d = charger(db, demandeId);
  if (mentions.length) avertir(db, { evenement: 'demande.mention', d, auteurId, destinataires: mentions.map((userId) => ({ userId, lien: lienService(d.id) })) });
  if (interne) return;
  const destinataires = auteur === 'service'
    ? [{ userId: d.demandeur_id, lien: lienDemandeur(d.id) }, { userId: d.beneficiaire_id, lien: lienDemandeur(d.id) }]
    : equipe(db, d).map((userId) => ({ userId, lien: lienService(d.id) }));
  avertir(db, { evenement: 'demande.message', d, auteurId, destinataires });
}

/** Règle 6 : fil lu jusqu'au bout : ses avis de message et de mention sont lus. */
function filLu(db, { demandeId, userId }) {
  db.prepare(`UPDATE notifications SET lue_le = datetime('now') WHERE user_id = ? AND objet = 'demande' AND objet_id = ?
    AND evenement IN ('demande.message', 'demande.mention') AND lue_le IS NULL`).run(userId, demandeId);
}

const INSTANCE = new Set(ROLES.filter((r) => r.portee === 'instance').map((r) => r.code));

/** Règle 7 : personnes qui traitent la file d'un ticket (rôles de la file en paramètres). */
function traitants(db, t) {
  const roles = require('./parametres').valeur(t.queue === 'business' ? 'tickets.business_roles' : 'tickets.it_roles');
  const liste = String(roles || '').split(',').map((x) => x.trim()).filter(Boolean);
  const ids = new Set();
  const instance = liste.filter((r) => INSTANCE.has(r));
  if (instance.length) {
    const inQ = instance.map(() => '?').join(', ');
    for (const r of db.prepare(`SELECT id FROM users WHERE is_active = 1 AND user_role IN (${inQ})`).all(...instance)) ids.add(r.id);
  }
  const entite = liste.filter((r) => !INSTANCE.has(r));
  if (entite.length && t.entite_id) {
    const inQ = entite.map(() => '?').join(', ');
    for (const r of db.prepare(`SELECT DISTINCT ur.user_id AS id FROM user_roles ur JOIN users u ON u.id = ur.user_id WHERE ur.entite_id = ? AND ur.is_active = 1 AND u.is_active = 1
      AND ur.role IN (${inQ})`).all(t.entite_id, ...entite)) ids.add(r.id);
  }
  return [...ids];
}

/** Règle 7 : cloche (si le ticket a une entité) et courriel ; courrielAuteur : accusé de l'auteur. */
function avertirTicket(db, { evenement, t, destinataires, auteurId, courrielAuteur = false }) {
  const lien = `/tickets?id=${t.id}`;
  if (t.entite_id) {
    notifications.notifier(db, { evenement, entiteId: t.entite_id, objet: 'ticket', objetId: t.id, numero: t.reference, auteurId,
      destinataires: destinataires.map((x) => ({ userId: x.userId, variante: x.variante, lien })) });
  }
  const smtp = courriel.mode() === 'smtp';
  const entite = t.entite_id ? db.prepare('SELECT nom_fr, nom_nl FROM entites WHERE id = ?').get(t.entite_id) : null;
  const vus = new Set();
  for (const x of destinataires) {
    const userId = x.userId;
    if (!userId || vus.has(userId) || (userId === auteurId && !courrielAuteur)) continue;
    vus.add(userId);
    const u = db.prepare('SELECT id, email, preferred_lang, is_active FROM users WHERE id = ?').get(userId);
    if (!u || !u.is_active || !u.email || (smtp && /\.invalid$/i.test(u.email))) continue;
    // Règle 12 (0.25.0) : préférences de la personne, comme pour les demandes.
    const voie = preferences.courriel(db, u.id, evenement, x.variante);
    if (voie === 'aucun') continue;
    if (voie === 'resume') {
      preferences.ajouterAuResume(db, { userId: u.id, entiteId: t.entite_id, evenement, variante: x.variante, objet: 'ticket', objetId: t.id, numero: t.reference, lien });
      continue;
    }
    const lang = u.preferred_lang === 'nl' ? 'nl' : 'fr';
    const c = modeles.composer(x.variante && x.variante !== 'defaut' ? `${evenement}.${x.variante}` : evenement, lang, { numero: t.reference, entite: entite ? entite[`nom_${lang}`] : '', lien });
    courriel.mettreEnFile(db, { destinataire: u.email, userId: u.id, entiteId: t.entite_id, langue: lang, evenement, objet: 'ticket', objetId: t.id,
      numero: t.reference, sujet: c.sujet, corps: c.corps, auteurId });
  }
}

function ticketCree(db, { ticketId, auteurId }) {
  const t = db.prepare('SELECT id, reference, queue, entite_id, requester_id FROM tickets WHERE id = ?').get(ticketId);
  avertirTicket(db, { evenement: 'ticket.cree', t, auteurId, courrielAuteur: true,
    destinataires: [{ userId: t.requester_id }, ...traitants(db, t).filter((u) => u !== t.requester_id).map((userId) => ({ userId, variante: 'traiter' }))] });
}

function ticketReponse(db, { ticketId, auteurId }) {
  const t = db.prepare('SELECT id, reference, queue, entite_id, requester_id FROM tickets WHERE id = ?').get(ticketId);
  if (t.requester_id === auteurId) return;
  avertirTicket(db, { evenement: 'ticket.reponse', t, auteurId, destinataires: [{ userId: t.requester_id }] });
}

const MOMENT = { fr: 'le {date} à {heure}', nl: 'op {date} om {heure}' };
/** Échéance lisible, heure de Bruxelles. */
function moment(sql, lang) {
  const t = echeances.texteLocal(new Date(`${sql.replace(' ', 'T')}Z`));
  return MOMENT[lang].replace('{date}', t.slice(0, 10).split('-').reverse().join('/')).replace('{heure}', t.slice(11, 16));
}

/** Règle 8 : un passage du contrôle ; rend le nombre d'alertes faites. */
function verifierEcheances(maintenant = new Date()) {
  const db = require('../database').getDb();
  if (!require('../modules').estActif('demandes')) return 0;
  const qualification = require('./qualification');
  let n = 0;
  for (const e of db.prepare('SELECT id FROM entites WHERE is_active = 1').all()) {
    for (const type of ['retard', 'proche']) {
      const f = qualification.filtreEcheance(e.id, type, maintenant);
      const sql = `SELECT d.id, d.etat, d.priorite, COALESCE(d.decompte_depuis, d.created_at) AS depuis, ${qualification.ECHEANCE} AS ech
        FROM demandes d WHERE d.entite_id = ? AND ${f.sql}
        AND NOT EXISTS (SELECT 1 FROM demande_alertes a WHERE a.demande_id = d.id AND a.type = ? AND a.echeance_le = ${qualification.ECHEANCE})`;
      for (const r of db.prepare(sql).all(e.id, ...f.params, type)) {
        // Règle 8 bis (0.22.0, R4, DV-208) : une demande « À qualifier », déjà annoncée « nouvelle » au service (règle 9),
        // n'a son alerte « échéance proche » qu'une fois passée la moitié du délai de prise en charge ; rien n'est noté
        // avant, le passage suivant la reprend.
        if (type === 'proche' && r.etat === 'a_qualifier' && maintenant < miDelai(db, e.id, r.priorite, r.depuis, r.ech)) continue;
        db.transaction(() => {
          db.prepare('INSERT INTO demande_alertes (demande_id, type, echeance_le) VALUES (?, ?, ?)').run(r.id, type, r.ech);
          const d = charger(db, r.id);
          const qualifie = d.qualifiee_par && aLaPermission(d.qualifiee_par, d.entite_id, 'demandes:entite')
            && db.prepare('SELECT is_active FROM users WHERE id = ?').get(d.qualifiee_par)?.is_active ? [d.qualifiee_par] : null;
          const qui = qualifie || equipeService(db, d.entite_id);
          avertir(db, { evenement: type === 'retard' ? 'demande.retard' : 'demande.echeance_proche', d, auteurId: null,
            destinataires: qui.map((userId) => ({ userId, lien: lienService(d.id) })), surcharge: (lang) => ({ delai: moment(r.ech, lang) }) });
        })();
        n += 1;
      }
    }
  }
  return n;
}

/** Règle 14 : priorités escaladées et variante de l'avis (P1 verrouillée, config/notifications.json). */
const ESCALADE = { P1: 'p1', P2: 'defaut' };
const SQL_ESCALADE = `d.entite_id = ? AND d.etat IN ('a_qualifier', 'rouverte') AND d.priorite IN ('P1', 'P2')
  AND d.prise_en_charge_le IS NOT NULL AND d.prise_en_charge_le < ?
  AND NOT EXISTS (SELECT 1 FROM demande_escalades x WHERE x.demande_id = d.id AND x.echeance_le = d.prise_en_charge_le)`;

/** Responsables de l'entité (« demandes:escalade »), comptes actifs ; à défaut, tout le service technique. */
function responsables(db, entiteId) {
  const roles = rolesWith('demandes:escalade');
  const inQ = roles.map(() => '?').join(', ') || "''";
  const qui = db.prepare(`SELECT DISTINCT ur.user_id FROM user_roles ur JOIN users u ON u.id = ur.user_id
    WHERE ur.entite_id = ? AND ur.is_active = 1 AND u.is_active = 1 AND ur.role IN (${inQ})`).all(entiteId, ...roles).map((r) => r.user_id);
  return qui.length ? qui : equipeService(db, entiteId);
}

/**
 * Règle 14 (0.26.0, étape 21 B, point 0 ; PRI-04) : une demande P1 ou P2 encore « À qualifier » ou « Rouverte » dont
 * l'échéance de prise en charge est passée est escaladée au responsable du service technique de l'entité (permission
 * « demandes:escalade » ; à défaut de responsable actif, tout le service), cloche et courriel, lien vers la fiche du
 * service. Une seule fois par demande et par échéance (demande_escalades) : une réouverture, qui recalcule l'échéance,
 * en refait une. L'avis d'une P1 ne se désactive pas (variante « p1 » verrouillée) ; celui d'une P2 se règle dans les
 * préférences. Teams viendra avec l'étape 39. Contrôle des alertes (toutes les 15 minutes) ; rend le nombre d'escalades.
 */
function verifierEscalades(maintenant = new Date()) {
  const db = require('../database').getDb();
  if (!require('../modules').estActif('demandes')) return 0;
  const now = maintenant.toISOString().replace('T', ' ').slice(0, 19);
  const sql = SQL_ESCALADE;
  let n = 0;
  for (const e of db.prepare('SELECT id FROM entites WHERE is_active = 1').all()) {
    for (const r of db.prepare(`SELECT d.id, d.priorite, d.prise_en_charge_le FROM demandes d WHERE ${sql} ORDER BY d.prise_en_charge_le, d.id`).all(e.id, now)) {
      db.transaction(() => {
        const d = charger(db, r.id);
        const qui = responsables(db, d.entite_id);
        db.prepare('INSERT INTO demande_escalades (demande_id, entite_id, echeance_le, personnes) VALUES (?, ?, ?, ?)').run(d.id, d.entite_id, r.prise_en_charge_le, qui.length);
        avertir(db, { evenement: 'demande.escalade', d, auteurId: null,
          destinataires: qui.map((userId) => ({ userId, lien: lienService(d.id), variante: ESCALADE[r.priorite] })),
          surcharge: (lang) => ({ delai: moment(r.prise_en_charge_le, lang) }) });
      })();
      n += 1;
    }
  }
  return n;
}

/** Règle 14 : escalades déjà dues au passage en 0.26.0, notées sans avis (étape de la migration 024). */
function rattraperEscalades(db, maintenant = new Date()) {
  const now = maintenant.toISOString().replace('T', ' ').slice(0, 19);
  const sql = SQL_ESCALADE;
  let n = 0;
  for (const e of db.prepare('SELECT id FROM entites').all()) {
    n += db.prepare(`INSERT OR IGNORE INTO demande_escalades (demande_id, entite_id, echeance_le, personnes)
      SELECT d.id, d.entite_id, d.prise_en_charge_le, 0 FROM demandes d WHERE ${sql}`).run(e.id, now).changes;
  }
  return n;
}

const instant = (sql) => new Date(`${sql.replace(' ', 'T')}Z`);

/**
 * Règle 8 bis : moitié du délai entre le début du décompte et l'échéance, comptée comme la priorité compte (minutes
 * ouvrables de l'entité, ou calendaires pour une priorité en heures calendaires).
 */
function miDelai(db, entiteId, priorite, depuisSql, echSql) {
  const debut = instant(depuisSql);
  const fin = instant(echSql);
  if (fin <= debut) return debut;
  const p = priorite ? db.prepare('SELECT unite FROM priorites WHERE entite_id = ? AND code = ?').get(entiteId, priorite) : null;
  const unite = p ? p.unite : 'heures_calendaires';
  if (unite === 'heures_calendaires') return new Date(debut.getTime() + (fin - debut) / 2);
  const moitie = Math.floor(echeances.minutesOuvrables(entiteId, debut, fin) / 2);
  return moitie ? echeances.repousser(entiteId, debut, unite, { ouvrables: moitie }) : debut;
}

/** Tout le service technique d'une entité (« demandes:traiter »), comptes actifs. */
function equipeService(db, entiteId) {
  const roles = rolesWith('demandes:traiter');
  const inQ = roles.map(() => '?').join(', ') || "''";
  return db.prepare(`SELECT DISTINCT ur.user_id FROM user_roles ur JOIN users u ON u.id = ur.user_id
    WHERE ur.entite_id = ? AND ur.is_active = 1 AND u.is_active = 1 AND ur.role IN (${inQ})`).all(entiteId, ...roles).map((r) => r.user_id);
}

/** Règle 8 : retards déjà là, notés comme signalés sans avis (étape de la migration 015). */
function rattraper(db, maintenant = new Date()) {
  const qualification = require('./qualification');
  let n = 0;
  for (const e of db.prepare('SELECT id FROM entites').all()) {
    const f = qualification.filtreEcheance(e.id, 'retard', maintenant);
    const sql = `INSERT OR IGNORE INTO demande_alertes (demande_id, type, echeance_le)
      SELECT d.id, 'retard', ${qualification.ECHEANCE} FROM demandes d WHERE d.entite_id = ? AND ${f.sql}`;
    n += db.prepare(sql).run(e.id, ...f.params).changes;
  }
  return n;
}

/**
 * Règle 16 (0.33.0, « démo », point 3) : une tâche à échéance (installation d'une salle) encore « À faire », confiée à
 * personne (ni ouvrier, ni équipe, ni prestataire), est signalée au service technique de l'entité (« demandes:traiter »)
 * au début de la dernière journée ouvrée qui précède le jour de son échéance (au plus tard 24 heures avant si l'entité
 * n'a aucune plage ouvrée dans les 14 jours), cloche et courriel, lien vers la fiche du service. Une seule fois par
 * échéance (echeance_signalee) : une échéance changée peut l'être de nouveau. Rend le nombre de tâches signalées.
 */
function seuilInstallation(plage, echeance) {
  const plusJours = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  for (let i = 1; i <= 14; i += 1) {
    const date = plusJours(echeance.slice(0, 10), -i);
    const h = plage(date);
    if (h) return `${date} ${hhmm(h.o)}`;
  }
  return require('./reservations').decaler(echeance.slice(0, 10), echeance.slice(11, 16), -24 * 60);
}
function verifierInstallations(maintenant = new Date()) {
  const db = require('../database').getDb();
  if (!require('../modules').estActif('demandes')) return 0;
  const { DEMANDE_MODIFIABLE } = require('./taches');
  const local = require('./gardes').maintenantLocal(maintenant);
  const inQ = DEMANDE_MODIFIABLE.map(() => '?').join(', ');
  let n = 0;
  for (const e of db.prepare('SELECT id FROM entites WHERE is_active = 1').all()) {
    const plage = require('./logistique-prets').plages(e.id);
    const taches = db.prepare(`SELECT t.id, t.demande_id, t.echeance FROM demande_taches t JOIN demandes d ON d.id = t.demande_id
      WHERE t.entite_id = ? AND t.echeance IS NOT NULL AND t.etat = 'a_faire' AND t.equipe_id IS NULL AND t.prestataire_id IS NULL
      AND (t.echeance_signalee IS NULL OR t.echeance_signalee <> t.echeance) AND d.etat IN (${inQ})
      AND NOT EXISTS (SELECT 1 FROM tache_ouvriers o WHERE o.tache_id = t.id) ORDER BY t.echeance, t.id`).all(e.id, ...DEMANDE_MODIFIABLE);
    for (const t of taches) {
      if (local < seuilInstallation(plage, t.echeance)) continue;
      db.transaction(() => {
        db.prepare('UPDATE demande_taches SET echeance_signalee = echeance WHERE id = ?').run(t.id);
        const d = charger(db, t.demande_id);
        const jour = (lang) => ({ delai: `${t.echeance.slice(8, 10)}/${t.echeance.slice(5, 7)}/${t.echeance.slice(0, 4)}${lang === 'nl' ? ' om ' : ' à '}${t.echeance.slice(11, 16)}` });
        avertir(db, { evenement: 'tache.installation_non_affectee', d, auteurId: null,
          destinataires: equipeService(db, d.entite_id).map((userId) => ({ userId, lien: lienService(d.id) })), surcharge: jour });
      })();
      n += 1;
    }
  }
  return n;
}

let minuteur = null;
/** Règle 8 : au démarrage de l'API (index.js), puis toutes les 15 minutes ; une erreur n'arrête pas l'API. */
function demarrerAlertes() {
  if (minuteur) return;
  const passe = () => {
    try { const n = verifierEcheances(); if (n) console.log(`[ALERTES] ${n} alerte(s) d'échéance`); } catch (e) { console.error('[ALERTES]', e.message); }
    // 0.26.0 (étape 21 B, point 0 ; PRI-04, CLO-02) : escalades au responsable, puis clôture automatique des travaux terminés.
    try { const n = verifierEscalades(); if (n) console.log(`[ESCALADES] ${n} escalade(s)`); } catch (e) { console.error('[ESCALADES]', e.message); }
    try { const n = require('./cycle').cloturerAutomatiquement(); if (n) console.log(`[CLOTURE] ${n} demande(s) clôturée(s) automatiquement`); } catch (e) { console.error('[CLOTURE]', e.message); }
    // 0.29.0 (étape 24, point 1 ; SAL-07) : demandes de logistique des réservations confirmées des 14 prochains jours.
    try { const n = require('./logistique-salles').generer(); if (n) console.log(`[LOGISTIQUE] ${n} demande(s) de logistique de réservation`); } catch (e) { console.error('[LOGISTIQUE]', e.message); }
    // 0.31.0 (étape 26, point 1 ; MAT-04) : demandes de logistique des prêts accordés des 14 prochains jours.
    try { const n = require('./logistique-prets').generer(); if (n) console.log(`[LOGISTIQUE] ${n} demande(s) de logistique de prêt`); } catch (e) { console.error('[LOGISTIQUE]', e.message); }
    try { const n = require('./prets').rappelsRetour(); if (n) console.log(`[PRETS] ${n} rappel(s) de retour de matériel`); } catch (e) { console.error('[PRETS]', e.message); }
    // 0.33.0 (« démo », point 3) : installations de salle encore confiées à personne à la veille de leur échéance.
    try { const n = verifierInstallations(); if (n) console.log(`[INSTALLATIONS] ${n} installation(s) sans personne signalée(s)`); } catch (e) { console.error('[INSTALLATIONS]', e.message); }
    // 0.29.0 (étape 24, point 3 ; SAL-09) : clés et badges non rendus à temps.
    try { const n = require('./cles-salles').verifierRetards(); if (n) console.log(`[CLES] ${n} retard(s) de clé ou de badge signalé(s)`); } catch (e) { console.error('[CLES]', e.message); }
    // 0.35.0 (étape 27, point 4 ; PAT-03) : validité des documents des bâtiments et des équipements, proche puis échue.
    try { const n = require('./documents-patrimoine').verifierValidites(); if (n) console.log(`[DOCUMENTS] ${n} alerte(s) de validité de document`); } catch (e) { console.error('[DOCUMENTS]', e.message); }
    // 0.37.0 (étape 30, point 2 ; CTL-02) : échéances des contrôles réglementaires, aux délais de l'entité puis échues.
    try { const n = require('./controles').verifierEcheances(); if (n) console.log(`[CONTROLES] ${n} alerte(s) d'échéance de contrôle`); } catch (e) { console.error('[CONTROLES]', e.message); }
    // 0.36.0 (étapes 28 et 29, point 2 ; PRE-02, TEC-04) : fiches préventives dont le jour de génération est atteint.
    try { const n = require('./preventif').generer(); if (n) console.log(`[PREVENTIF] ${n} fiche(s) préventive(s) générée(s)`); } catch (e) { console.error('[PREVENTIF]', e.message); }
    // 0.25.0 (étape 21 A, point 2 ; NOT-05) : résumés quotidiens, au premier passage après l'heure prévue.
    try { const n = preferences.envoyerResumes(); if (n) console.log(`[RESUMES] ${n} résumé(s) quotidien(s)`); } catch (e) { console.error('[RESUMES]', e.message); }
  };
  minuteur = setInterval(passe, 15 * 60000);
  if (minuteur.unref) minuteur.unref();
  setTimeout(passe, 5000).unref?.();
}

module.exports = { verifierInstallations, verifierEscalades, rattraperEscalades, garde, tache, tacheAttente, depot, changement, datePrevue, message, filLu, ticketCree, ticketReponse, verifierEcheances, rattraper, demarrerAlertes, avertir, valeurs, miDelai, ETATS_AVIS, SUIVI, REGROUPEMENT_MIN };
