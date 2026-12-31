/**
 * Jeu de démonstration prêt à montrer (0.37.1, DV-264) : node src/demo.js --scenario [--remplacer].
 *
 *   1. Il efface les mouvements (demandes, tâches, messages, réservations, prêts, avis, plans préventifs, compteurs,
 *      contrôles…) et leurs fichiers, puis en crée de nouveaux. Il garde les comptes et leurs mots de passe, les rôles, les
 *      réglages, les lieux et leurs photos, les équipements, les salles, le matériel, les documents, les tickets, le plan
 *      pluriannuel et le journal d'audit. Chaque table est rangée dans MOUVEMENTS ou GARDEES ; une table oubliée arrête la
 *      commande (et un test).
 *   2. Avec des mouvements déjà présents, il refuse sans --remplacer. La sauvegarde se fait avant (backup.sh).
 *   3. Rien n'est écrit en SQL dans les fiches : chaque geste passe par le service de l'application, au nom d'un compte de
 *      démonstration, dans l'ordre du temps. L'heure de chaque geste est simulée par la classe Date de ce seul processus
 *      (jamais celle du serveur), pour que numéros, délais, historique et dates soient ceux d'une vraie semaine.
 *   4. Les dates partent du jour du chargement, en jours ouvrés de l'entité : le charger la veille ou le matin de la démo.
 *   5. Un geste refusé (réglage ou catégorie changés à l'écran) est nommé dans la sortie et passé ; le reste continue.
 *   6. Tout ou rien : la base n'est enregistrée qu'à la fin (demo.js), les fichiers ne s'effacent qu'après.
 *   7. Aucun courriel ne part : la file est vidée à la fin. Les avis de plus d'un jour sont marqués lus ; la fenêtre
 *      « Nouveautés » est marquée lue pour les comptes de démonstration.
 */
const fs = require('fs');
const path = require('path');
const { VERSION, PIECES_DIR } = require('../config');
const { rolesIn } = require('../auth');
const echeances = require('../services/echeances');

const DOMAIN = 'demo.invalid';
const JOUR_MS = 86400000;

/** Vidage, écrit en toutes lettres (aucun nom de table inséré dans une requête, règle de securite.test.js) ; le jeu les remplit ensuite. */
const VIDAGE = `
  DELETE FROM actions_appareil; DELETE FROM brouillons; DELETE FROM cle_remises; DELETE FROM compteur_releves; DELETE FROM compteurs; DELETE FROM controle_alertes;
  DELETE FROM controle_passages; DELETE FROM controle_rapports; DELETE FROM controle_remarques; DELETE FROM controles; DELETE FROM courriels;
  DELETE FROM demande_alertes; DELETE FROM demande_avis; DELETE FROM demande_complements; DELETE FROM demande_escalades; DELETE FROM demande_historique;
  DELETE FROM demande_mentions; DELETE FROM demande_messages; DELETE FROM demande_messages_lus; DELETE FROM demande_reponses; DELETE FROM demande_suiveurs;
  DELETE FROM demande_taches; DELETE FROM demandes; DELETE FROM garde_alertes; DELETE FROM gardes; DELETE FROM indisponibilites; DELETE FROM materiel_hors_service;
  DELETE FROM notifications; DELETE FROM pieces_jointes; DELETE FROM plan_preventif_points; DELETE FROM plans_preventifs; DELETE FROM preventif_occurrences;
  DELETE FROM pret_lignes; DELETE FROM pret_photos; DELETE FROM pret_signatures; DELETE FROM pret_unites; DELETE FROM prets; DELETE FROM reservation_installations;
  DELETE FROM reservation_participants; DELETE FROM reservation_series; DELETE FROM reservation_services; DELETE FROM reservations; DELETE FROM resume_elements;
  DELETE FROM salle_fermetures; DELETE FROM tache_controles; DELETE FROM tache_envois; DELETE FROM tache_ouvriers; DELETE FROM tache_pauses;
  DELETE FROM tache_photos; DELETE FROM tache_rapports; DELETE FROM tache_signatures`.split(';').map((x) => x.trim());
/** Tables vidées, lues dans le vidage. */
const MOUVEMENTS = VIDAGE.map((x) => x.replace('DELETE FROM ', ''));
/** Tables jamais touchées (sauf « sequences » : seuls les compteurs de demandes, réservations et prêts repartent à 1). */
const GARDEES = ['app_settings', 'audit_log', 'auth_pending', 'batiment_fiches', 'batiment_responsables', 'batiment_usages', 'categories', 'demande_etats',
  'demande_transitions', 'document_fichiers', 'documents', 'entites', 'equipe_horaires', 'equipe_membres', 'equipements', 'equipes', 'help_faq', 'horaires',
  'jours_non_ouvres', 'lieux', 'listes_valeurs', 'materiel_articles', 'materiel_unites', 'modeles_courriel', 'modeles_demande', 'modeles_reponse',
  'notification_preferences', 'notification_reglages', 'ouvrier_competences', 'ouvrier_profils', 'parametres_entite', 'patrimoine_document_alertes',
  'patrimoine_document_versions', 'patrimoine_documents', 'plan_pluriannuel_actions', 'prestataire_corps', 'prestataires', 'priorites', 'questions_categorie',
  'salle_capacites', 'salle_cles', 'salle_equipements', 'salle_horaires', 'salle_installations', 'salle_jetons', 'salle_plans', 'salles', 'schema_migrations',
  'sequences', 'services', 'sessions', 'ticket_messages', 'tickets', 'types_controle', 'types_controle_versions', 'user_roles', 'users', 'vues_demandes'];
/** Fichiers du dossier des pièces nommés par les tables vidées. */
const FICHIERS = `SELECT fichier FROM pieces_jointes UNION SELECT fichier FROM tache_photos UNION SELECT fichier FROM tache_rapports UNION SELECT fichier FROM tache_signatures
  UNION SELECT fichier FROM pret_photos UNION SELECT fichier FROM pret_signatures UNION SELECT fichier FROM controle_rapports`;

const tables = (db) => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all().map((t) => t.name);
/** Tables de la base qui ne sont rangées ni dans MOUVEMENTS ni dans GARDEES : une migration qui en ajoute doit les ranger ici. */
const nonRangees = (db) => tables(db).filter((t) => !MOUVEMENTS.includes(t) && !GARDEES.includes(t));

const decompte = (db) => db.prepare(`SELECT (SELECT COUNT(*) FROM demandes) AS demandes, (SELECT COUNT(*) FROM reservations) AS reservations, (SELECT COUNT(*) FROM prets) AS prets,
  (SELECT COUNT(*) FROM plans_preventifs) AS plans_preventifs, (SELECT COUNT(*) FROM compteurs) AS compteurs, (SELECT COUNT(*) FROM controles) AS controles`).get();
/** Vrai si l'installation porte déjà des demandes, des réservations ou des prêts. */
const dejaGarni = (db) => { const n = decompte(db); return n.demandes + n.reservations + n.prets > 0; };

/** Fichiers générés pour la file des courriels (invitations, bons) : personne d'autre ne les nomme. */
const fichiersCourriels = (db) => db.prepare('SELECT pieces FROM courriels WHERE pieces IS NOT NULL').all()
  .flatMap((c) => JSON.parse(c.pieces)).filter((p) => p.genere && p.fichier).map((p) => p.fichier);

/** Vide les mouvements dans une transaction ; rend les fichiers à effacer une fois la base enregistrée. */
function vider(db) {
  const fichiers = db.prepare(FICHIERS).all().map((x) => x.fichier).concat(fichiersCourriels(db));
  const comptes = decompte(db);
  db.transaction(() => {
    db.prepare('PRAGMA defer_foreign_keys = ON').run();
    for (const sql of VIDAGE) db.prepare(sql).run();
    db.prepare("DELETE FROM sequences WHERE type IN ('demande', 'reservation', 'pret')").run();
  })();
  return { fichiers, comptes };
}

/** Efface les fichiers des mouvements vidés, dans le dossier des pièces seulement. */
function effacerFichiers(fichiers) {
  let n = 0;
  for (const nom of fichiers) {
    const p = path.resolve(PIECES_DIR, nom);
    if (path.dirname(p) !== path.resolve(PIECES_DIR) || !fs.existsSync(p)) continue;
    fs.unlinkSync(p);
    n += 1;
  }
  return n;
}

const VraieDate = Date;
/** Lance fn avec l'heure donnée pour tout le processus (new Date(), Date.now(), datetime('now') de sql.js), puis remet la vraie. */
function aLHeure(quand, fn) {
  const ms = quand.getTime();
  globalThis.Date = class extends VraieDate {
    constructor(...a) { if (a.length) super(...a); else super(ms); }

    static now() { return ms; }
  };
  try { return fn(); } finally { globalThis.Date = VraieDate; }
}

/** Repères de temps d'une entité : jours ouvrés autour d'aujourd'hui, instants à l'heure de Bruxelles. */
function calendrier(entiteId, maintenant) {
  const numero = (iso) => Math.round(VraieDate.parse(`${iso}T00:00:00Z`) / JOUR_MS);
  const iso = (dn) => new VraieDate(dn * JOUR_MS).toISOString().slice(0, 10);
  const auj = numero(maintenant.toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' }));
  /** Jour ouvré n° n : 0 aujourd'hui (ou le prochain jour ouvré), -1 le précédent, 1 le suivant. */
  const jour = (n) => {
    let dn = auj;
    const pas = n < 0 ? -1 : 1;
    if (n >= 0) while (!echeances.jourOuvre(entiteId, iso(dn))) dn += 1;
    for (let k = Math.abs(n); k > 0;) { dn += pas; if (echeances.jourOuvre(entiteId, iso(dn))) k -= 1; }
    return iso(dn);
  };
  const instant = (n, hhmm) => echeances.versInstant(numero(jour(n)), Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3)));
  return { jour, instant, ilYA: (minutes) => new VraieDate(maintenant.getTime() - minutes * 60000) };
}

/** Outils d'une entité : comptes, lieux, catégories, valeurs de liste, et gestes nommés du scénario. */
function outils(db, entite, erreurs) {
  const services = Object.fromEntries(['demandes', 'qualification', 'taches', 'cycle', 'messages', 'reservations', 'prets', 'indisponibilites', 'preventif']
    .map((s) => [s, require(`../services/${s}`)]));
  const manque = (quoi) => { throw new Error(`${quoi} introuvable`); };
  const compte = (nom) => db.prepare('SELECT id FROM users WHERE email = ? AND is_active = 1').get(`${nom}.${entite.code.toLowerCase()}@${DOMAIN}`)?.id || manque(`compte ${nom}`);
  /** Utilisateur tel que l'intergiciel d'authentification le donne à un service. */
  const qui = (nom) => {
    const u = db.prepare('SELECT id, email, user_role AS role, preferred_lang AS lang FROM users WHERE id = ?').get(compte(nom));
    return { ...u, sid: 'demo', entiteId: entite.id, roles: rolesIn(u.id, entite.id) };
  };
  const lieu = (rel) => db.prepare('SELECT id FROM lieux WHERE entite_id = ? AND code = ? AND is_active = 1').get(entite.id, `${entite.code}-${rel}`)?.id || manque(`lieu ${rel}`);
  const equipement = (rel) => db.prepare('SELECT id FROM equipements WHERE entite_id = ? AND code = ? AND is_active = 1').get(entite.id, `${entite.code}-${rel}`)?.id || manque(`équipement ${rel}`);
  const categorie = (code) => db.prepare('SELECT id FROM categories WHERE entite_id = ? AND code = ? AND parent_id IS NOT NULL AND is_active = 1').get(entite.id, code)?.id || manque(`catégorie ${code}`);
  const valeur = (liste, code) => db.prepare('SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = ? AND code = ? AND is_active = 1').get(entite.id, liste, code)?.id || manque(`${liste} ${code}`);
  const prestataire = (debut) => db.prepare("SELECT id FROM prestataires WHERE entite_id = ? AND nom LIKE ? || '%' AND is_active = 1").get(entite.id, debut)?.id || manque(`prestataire ${debut}`);
  const equipe = (rel) => db.prepare('SELECT id FROM equipes WHERE entite_id = ? AND code = ? AND is_active = 1').get(entite.id, `${entite.code}-${rel}`)?.id || manque(`équipe ${rel}`);
  const salle = (rel) => db.prepare('SELECT id FROM salles WHERE lieu_id = ? AND is_active = 1').get(lieu(rel))?.id || manque(`salle ${rel}`);
  const article = (code) => db.prepare('SELECT id FROM materiel_articles WHERE entite_id = ? AND code = ? AND is_active = 1').get(entite.id, code)?.id || manque(`article ${code}`);
  const fiches = {};
  const evenements = [];
  /** Un geste du scénario : à quand, sur quelle fiche (clé) ; un refus passe aussi les gestes suivants de la même fiche. */
  const a = (quand, cle, geste) => evenements.push({ quand, cle, geste, rang: evenements.length });
  const jouer = () => {
    evenements.sort((x, y) => x.quand - y.quand || x.rang - y.rang);
    const perdues = new Set();
    for (const e of evenements) {
      if (perdues.has(e.cle)) continue;
      try { aLHeure(e.quand, () => e.geste(fiches[e.cle] || (fiches[e.cle] = {}))); } catch (err) {
        perdues.add(e.cle);
        erreurs.push(`${entite.code}, « ${e.cle} » : ${err.code || err.message}`);
      }
    }
  };
  const gest = (nom = 'gestionnaire') => qui(nom);
  const g = {
    demande: (quand, cle, par, rel, cat, description, plus = {}) => a(quand, cle, (f) => {
      const { eq, ...data } = plus;
      f.id = services.demandes.create(qui(par), { lieu_id: lieu(rel), categorie_id: categorie(cat), description, ...(eq ? { equipement_id: equipement(eq) } : {}), ...data }).id;
    }),
    valider: (quand, cle) => a(quand, cle, (f) => services.cycle.appliquer(qui('valideur'), f.id, { etat: 'a_qualifier' })),
    qualifier: (quand, cle, priorite, corps) => a(quand, cle, (f) => {
      const d = db.prepare('SELECT lieu_id, categorie_id FROM demandes WHERE id = ?').get(f.id);
      services.qualification.qualifier(gest(), f.id, { ...d, priorite, motif_priorite: 'Selon l’organisation du service', corps_metier_id: valeur('corps_metier', corps) });
    }),
    tache: (quand, cle, titre, duree, plus = {}) => a(quand, cle, (f) => { f.tache = services.taches.create(gest(), f.id, { titre, duree_estimee_min: duree, ...plus }).id; }),
    /** Tâche déjà là (fiche préventive ou logistique) : la première de la demande. */
    reprendreTache: (f) => { f.tache = db.prepare('SELECT id FROM demande_taches WHERE demande_id = ? ORDER BY rang LIMIT 1').get(f.id)?.id || manque('tâche'); },
    affecter: (quand, cle, { ouvriers = [], equipe: eq, entreprise, date, heure }) => a(quand, cle, (f) => services.taches.affecter(gest(), f.tache, {
      ouvriers: ouvriers.map(compte), ...(eq ? { equipe_id: equipe(eq) } : {}), ...(entreprise ? { prestataire_id: prestataire(entreprise) } : {}),
      ...(date ? { date_prevue: date } : {}), ...(heure ? { heure_debut: heure } : {}) })),
    demarrer: (quand, cle, par) => a(quand, cle, (f) => services.taches.passer(qui(par), f.tache, { etat: 'en_cours' })),
    terminer: (quand, cle, par, texte) => a(quand, cle, (f) => services.taches.passer(qui(par), f.tache, { etat: 'terminee', compte_rendu: texte })),
    /** Termine les n premières tâches encore ouvertes de la demande, 30 minutes de travail chacune, finies à l'instant donné. */
    finirTaches: (quand, cle, n, par) => a(quand, cle, (f) => {
      for (const t of db.prepare("SELECT id FROM demande_taches WHERE demande_id = ? AND etat = 'a_faire' ORDER BY rang LIMIT ?").all(f.id, n)) {
        services.taches.affecter(gest(), t.id, { ouvriers: [compte(par)] });
        services.taches.passer(gest(), t.id, { etat: 'terminee', debut: new VraieDate(quand.getTime() - 1800000).toISOString(), fin: quand.toISOString() });
      }
    }),
    attendre: (quand, cle, motif, commentaire) => a(quand, cle, (f) => services.cycle.appliquer(gest(), f.id, { etat: 'en_attente', motif_id: valeur('motif_attente', motif), commentaire })),
    cloturer: (quand, cle, cause, commentaire) => a(quand, cle, (f) => services.cycle.appliquer(gest(), f.id, { etat: 'cloturee', motif_id: valeur('cause_panne', cause), commentaire })),
    avis: (quand, cle, par, note, commentaire) => a(quand, cle, (f) => services.cycle.donnerAvis(qui(par), f.id, { note, ...(commentaire ? { commentaire } : {}) })),
    message: (quand, cle, par, texte) => a(quand, cle, (f) => services.messages.create(qui(par), f.id, { texte })),
    lire: (quand, cle, par) => a(quand, cle, (f) => services.messages.marquerLus(qui(par), f.id)),
    reserver: (quand, cle, par, rel, configuration, date, debut, fin, objet, nombre, plus = {}) => a(quand, cle, (f) => {
      f.id = services.reservations.create(qui(par), { salle_id: salle(rel), configuration_id: valeur('configuration_salle', configuration), date, heure_debut: debut, heure_fin: fin, objet, nombre,
        beneficiaire: 'interne', services: (plus.services || []).map((s) => valeur('service_salle', s)) }).id;
    }),
    confirmer: (quand, cle) => a(quand, cle, (f) => services.reservations.confirmer(gest('gestionnaire-reservations'), f.id)),
    preter: (quand, cle, par, du, au, objet, lignes) => a(quand, cle, (f) => {
      f.id = services.prets.create(qui(par), { debut: `${du} 09:00`, fin: `${au} 16:00`, objet, mode: 'retrait', beneficiaire: 'interne',
        lignes: lignes.map(([code, quantite]) => ({ article_id: article(code), quantite })) }).id;
    }),
    accorder: (quand, cle) => a(quand, cle, (f) => services.prets.confirmer(gest('gestionnaire-reservations'), f.id)),
    remettre: (quand, cle) => a(quand, cle, (f) => services.prets.remettre(gest('gestionnaire-reservations'), f.id, { remis_a: 'Démo Demandeur' })),
    rendre: (quand, cle) => a(quand, cle, (f) => services.prets.rendre(gest('gestionnaire-reservations'), f.id, {})),
    absence: (quand, cle, nom, du, au, motif) => a(quand, cle, () => services.indisponibilites.create(gest(), { user_id: compte(nom), du, au, motif })),
    /** Fiches préventives dues : créées maintenant, comme au démarrage du serveur ; la clé reçoit celle du plan nommé. */
    preventif: (quand, cle, titre) => a(quand, cle, (f) => {
      services.preventif.generer({ entiteId: entite.id });
      f.id = db.prepare('SELECT o.demande_id AS id FROM preventif_occurrences o JOIN plans_preventifs p ON p.id = o.plan_id WHERE p.entite_id = ? AND p.titre = ?').get(entite.id, titre)?.id || manque(`fiche du plan ${titre}`);
      g.reprendreTache(f);
    }),
    /** Demande de logistique née d'une réservation ou d'un prêt. */
    logistique: (quand, cle, depuis, colonne) => a(quand, cle, (f) => {
      const SQL = { reservation_id: 'SELECT id FROM demandes WHERE reservation_id = ?', pret_id: 'SELECT id FROM demandes WHERE pret_id = ?' };
      f.id = db.prepare(SQL[colonne]).get(fiches[depuis]?.id || 0)?.id || manque(`logistique de ${depuis}`);
      g.reprendreTache(f);
    }),
  };
  return { ...g, jouer };
}

/** Administration communale : une quinzaine de demandes à tous les stades, un planning rempli, des salles et du matériel. */
function administration(o, { jour, instant, ilYA }) {
  // Fermées, avec avis : l'historique des bâtiments et d'une chaudière.
  o.demande(instant(-18, '08:40'), 'brûleur', 'agent', 'B1-L08', 'pas_chauffage', 'Plus de chauffage au rez-de-chaussée depuis ce matin, la chaudière affiche une erreur.', { eq: 'CH-01' });
  o.qualifier(instant(-18, '09:05'), 'brûleur', 'P2', 'chauffage');
  o.tache(instant(-18, '09:10'), 'brûleur', 'Remettre la chaudière en marche', 90);
  o.affecter(instant(-18, '09:12'), 'brûleur', { ouvriers: ['chef-equipe'], date: jour(-18), heure: '10:00' });
  o.demarrer(instant(-18, '10:05'), 'brûleur', 'chef-equipe');
  o.terminer(instant(-18, '11:20'), 'brûleur', 'chef-equipe', 'Électrode d’allumage nettoyée, brûleur relancé, pression remise à 1,5 bar.');
  o.cloturer(instant(-17, '09:00'), 'brûleur', 'usure', 'Le chauffage fonctionne à nouveau.');
  o.avis(instant(-17, '10:30'), 'brûleur', 'agent', 5, 'Très rapide, merci !');

  o.demande(instant(-14, '09:20'), 'néon', 'gestionnaire-reservations', 'B1-L03', 'eclairage', 'Le néon au-dessus du bureau clignote sans arrêt.');
  o.qualifier(instant(-14, '11:00'), 'néon', 'P3', 'electricite');
  o.tache(instant(-14, '11:02'), 'néon', 'Remplacer le tube et le starter', 45);
  o.affecter(instant(-14, '11:05'), 'néon', { ouvriers: ['ouvrier'], date: jour(-13), heure: '09:00' });
  o.demarrer(instant(-13, '09:10'), 'néon', 'ouvrier');
  o.terminer(instant(-13, '09:40'), 'néon', 'ouvrier', 'Tube et starter remplacés.');
  o.cloturer(instant(-13, '14:00'), 'néon', 'usure', 'Éclairage réparé.');
  o.avis(instant(-12, '08:50'), 'néon', 'gestionnaire-reservations', 4);

  o.demande(instant(-10, '10:15'), 'dalle', 'agent', 'B1-L01', 'danger', 'Une dalle du faux plafond menace de tomber au-dessus du guichet.', { danger: 1 });
  o.qualifier(instant(-10, '10:22'), 'dalle', 'P1', 'polyvalent');
  o.tache(instant(-10, '10:23'), 'dalle', 'Sécuriser le guichet et refixer la dalle', 60);
  o.affecter(instant(-10, '10:24'), 'dalle', { ouvriers: ['chef-equipe'], date: jour(-10), heure: '10:30' });
  o.demarrer(instant(-10, '10:35'), 'dalle', 'chef-equipe');
  o.terminer(instant(-10, '11:25'), 'dalle', 'chef-equipe', 'Zone balisée, dalle remplacée, les autres dalles sont vérifiées.');
  o.cloturer(instant(-10, '15:00'), 'dalle', 'defaut', 'Plus aucun danger, le guichet est rouvert.');
  o.avis(instant(-9, '09:15'), 'dalle', 'agent', 5);

  // Travaux terminés, à clôturer pendant la démo.
  o.demande(instant(-6, '13:30'), 'robinet', 'valideur', 'B1-L04', 'robinetterie', 'Le robinet du lavabo de gauche goutte en permanence.');
  o.qualifier(instant(-5, '08:30'), 'robinet', 'P3', 'plomberie');
  o.tache(instant(-5, '08:32'), 'robinet', 'Remplacer le joint du robinet', 30);
  o.affecter(instant(-5, '08:35'), 'robinet', { ouvriers: ['ouvrier-2'], date: jour(-2), heure: '10:00' });
  o.demarrer(instant(-2, '10:05'), 'robinet', 'ouvrier-2');
  o.terminer(instant(-2, '10:30'), 'robinet', 'ouvrier-2', 'Joint remplacé, plus de fuite.');

  // En attente d'une pièce, avec un message auquel répondre.
  o.demande(instant(-6, '09:00'), 'store', 'agent', 'B1-L06', 'fenetre_volet', 'Le store de la salle Opposition reste bloqué en bas.');
  o.qualifier(instant(-6, '11:00'), 'store', 'P3', 'menuiserie');
  o.tache(instant(-6, '11:05'), 'store', 'Remplacer le mécanisme du store', 60);
  o.attendre(instant(-4, '09:30'), 'store', 'piece', 'Mécanisme commandé, livraison attendue la semaine prochaine.');
  o.message(instant(-1, '15:40'), 'store', 'agent', 'Bonjour, savez-vous quand la pièce arrivera ? Nous avons une réunion importante dans cette salle.');

  // Validée par le chef de service, planifiée à deux.
  o.demande(instant(-5, '10:00'), 'poste', 'agent', 'B1-L03', 'amenagement_local', 'Installer un deuxième poste de travail : déplacer l’armoire et monter un bureau.');
  o.valider(instant(-5, '14:10'), 'poste');
  o.qualifier(instant(-4, '08:45'), 'poste', 'P4', 'manutention');
  o.tache(instant(-4, '08:50'), 'poste', 'Déplacer l’armoire et monter le bureau', 120, { ouvriers_prevus: 2, lieu_enlevement: 'Atelier de l’annexe technique' });
  o.affecter(instant(-4, '08:55'), 'poste', { ouvriers: ['ouvrier', 'ouvrier-2'], date: jour(1), heure: '13:00' });

  // La journée de l'ouvrier : une intervention en cours, une à démarrer.
  o.demande(instant(-3, '09:30'), 'prise', 'lecteur', 'B1-L01', 'prises', 'Une prise du comptoir est descellée, on voit les fils.');
  o.qualifier(instant(-3, '10:00'), 'prise', 'P2', 'electricite');
  o.tache(instant(-3, '10:05'), 'prise', 'Refixer la prise et contrôler le circuit', 60, { consignes: 'Couper le circuit 4 au tableau avant de commencer.' });
  o.affecter(instant(-1, '10:10'), 'prise', { ouvriers: ['ouvrier'], date: jour(0), heure: '09:00' });
  o.demarrer(ilYA(25), 'prise', 'ouvrier');
  o.demande(instant(-3, '14:00'), 'lampe', 'valideur', 'B3-L01', 'eclairage', 'Deux lampes sur quatre ne s’allument plus dans la classe 1.');
  o.qualifier(instant(-2, '08:40'), 'lampe', 'P3', 'electricite');
  o.tache(instant(-2, '08:42'), 'lampe', 'Remplacer les lampes', 45, { consignes: 'Lampes LED dans l’armoire de l’atelier.' });
  o.affecter(instant(-2, '08:45'), 'lampe', { ouvriers: ['ouvrier'], date: jour(0), heure: '14:00' });

  // Le reste du planning.
  o.demande(instant(-2, '08:30'), 'évier', 'agent', 'B3-L02', 'bouchage', 'L’évier de la cuisine de l’école se vide très lentement.');
  o.qualifier(instant(-2, '09:00'), 'évier', 'P3', 'plomberie');
  o.tache(instant(-2, '09:02'), 'évier', 'Déboucher l’évier et nettoyer le siphon', 60);
  o.affecter(instant(-2, '09:05'), 'évier', { ouvriers: ['ouvrier-2'], date: jour(0), heure: '10:00' });
  o.demande(instant(-2, '13:15'), 'serrure', 'gestionnaire-reservations', 'B1-L07', 'porte_serrure', 'La clé tourne dans le vide, la porte ne se ferme plus à clé.');
  o.qualifier(instant(-2, '15:00'), 'serrure', 'P3', 'serrurerie');
  o.tache(instant(-2, '15:02'), 'serrure', 'Remplacer le cylindre', 45);
  o.affecter(instant(-2, '15:05'), 'serrure', { ouvriers: ['chef-equipe'], date: jour(1), heure: '09:00' });
  o.demande(instant(-2, '16:00'), 'mur', 'agent', 'B3-L01', 'murs_sols', 'La peinture s’écaille sous la fenêtre, sur un mètre environ.');
  o.qualifier(instant(-1, '08:30'), 'mur', 'P4', 'peinture');
  o.tache(instant(-1, '08:32'), 'mur', 'Gratter, enduire et repeindre', 180);
  o.affecter(instant(-1, '08:35'), 'mur', { equipe: 'BAT', date: jour(3), heure: '08:30' });
  o.preventif(ilYA(50), 'secours', 'Contrôle de l’éclairage de secours');
  o.affecter(ilYA(48), 'secours', { ouvriers: ['ouvrier'], date: jour(2), heure: '09:00' });
  o.absence(instant(-5, '16:00'), 'absence', 'ouvrier-2', jour(3), jour(3), 'conge');

  // Confiée à une entreprise extérieure.
  o.demande(instant(-4, '11:20'), 'tableau', 'magasinier', 'B2-L01', 'panne_courant', 'Le disjoncteur de l’atelier saute dès qu’on branche une machine.');
  o.qualifier(instant(-4, '11:45'), 'tableau', 'P3', 'electricite');
  o.tache(instant(-4, '11:50'), 'tableau', 'Diagnostic et remplacement du disjoncteur', 120);
  o.affecter(instant(-4, '13:00'), 'tableau', { entreprise: 'Fictieve elektriciens', date: jour(2) });

  // À traiter pendant la démo : deux demandes à qualifier, une à valider par le chef de service.
  o.demande(instant(-1, '16:10'), 'armoire', 'valideur', 'B1-L03', 'reparation_mobilier', 'La porte de l’armoire ne tient plus, une charnière est cassée.');
  o.demande(ilYA(35), 'extincteur', 'agent', 'B1-L01', 'extincteur', 'L’extincteur près de l’entrée n’est plus accroché au mur.');
  o.demande(ilYA(20), 'déménagement', 'agent', 'B1-L03', 'demenagement', 'Déménager deux bureaux vers le rez-de-chaussée avant la fin du mois.');

  // Salles.
  o.reserver(instant(-8, '10:00'), 'salle passée', 'agent', 'B1-L06', 'reunion', jour(-3), '10:00', '12:00', 'Réunion d’équipe', 6);
  o.reserver(instant(-3, '10:20'), 'salle du jour', 'valideur', 'B1-L07', 'reunion', jour(0), '10:30', '11:30', 'Entretien annuel', 3);
  o.reserver(instant(-2, '11:30'), 'salle demain', 'agent', 'B1-L06', 'reunion', jour(1), '10:00', '12:00', 'Suivi du budget', 7);
  o.reserver(instant(-4, '14:00'), 'collège', 'valideur', 'B1-L02', 'u12', jour(2), '10:00', '12:00', 'Réunion du Collège', 10, { services: ['installation'] });
  o.confirmer(instant(-4, '15:00'), 'collège');
  o.logistique(instant(-3, '08:20'), 'installation du collège', 'collège', 'reservation_id');
  o.qualifier(instant(-3, '08:25'), 'installation du collège', 'P4', 'manutention');
  o.affecter(instant(-3, '08:30'), 'installation du collège', { ouvriers: ['chef-equipe', 'ouvrier-2'], date: jour(2), heure: '08:00' });
  o.reserver(instant(-1, '09:45'), 'salle des fêtes', 'agent', 'B1-L05', 'fetes_entiere', jour(6), '09:00', '12:00', 'Accueil des nouveaux habitants', 120);

  // Matériel : un prêt rendu, un sorti, un à accorder.
  o.preter(instant(-9, '09:00'), 'prêt rendu', 'agent', jour(-6), jour(-4), 'Petit-déjeuner du personnel', [['CH-01', 20], ['TB-01', 4]]);
  o.accorder(instant(-9, '11:00'), 'prêt rendu');
  o.remettre(instant(-6, '09:05'), 'prêt rendu');
  o.rendre(instant(-4, '15:30'), 'prêt rendu');
  o.preter(instant(-3, '13:00'), 'prêt sorti', 'valideur', jour(-1), jour(2), 'Exposition à l’école', [['BA-01', 6]]);
  o.accorder(instant(-3, '14:00'), 'prêt sorti');
  o.remettre(instant(-1, '09:10'), 'prêt sorti');
  o.logistique(instant(-9, '14:30'), 'logistique rendue', 'prêt rendu', 'pret_id');
  o.qualifier(instant(-9, '14:35'), 'logistique rendue', 'P4', 'manutention');
  o.finirTaches(instant(-6, '08:50'), 'logistique rendue', 1, 'chef-equipe');
  o.finirTaches(instant(-3, '10:00'), 'logistique rendue', 9, 'chef-equipe');
  o.cloturer(instant(-3, '15:00'), 'logistique rendue', 'amenagement', 'Matériel contrôlé et rangé.');
  o.logistique(instant(-3, '14:30'), 'logistique sortie', 'prêt sorti', 'pret_id');
  o.qualifier(instant(-3, '14:35'), 'logistique sortie', 'P4', 'manutention');
  o.finirTaches(instant(-1, '08:55'), 'logistique sortie', 1, 'chef-equipe');
  o.preter(ilYA(90), 'prêt demandé', 'agent', jour(4), jour(5), 'Bourse aux livres', [['TB-01', 10], ['CH-01', 40]]);
}

/** Action sociale : quelques fiches, pour montrer la numérotation propre et la cloison entre entités. */
function actionSociale(o, { jour, instant, ilYA }) {
  o.demande(instant(-9, '09:10'), 'fuite', 'agent', 'B2-L01', 'fuite_eau', 'De l’eau coule sous l’évier de la cuisine de la résidence.');
  o.qualifier(instant(-9, '09:20'), 'fuite', 'P2', 'plomberie');
  o.tache(instant(-9, '09:22'), 'fuite', 'Réparer la fuite sous l’évier', 60);
  o.affecter(instant(-9, '09:25'), 'fuite', { ouvriers: ['ouvrier-2'], date: jour(-9), heure: '10:00' });
  o.demarrer(instant(-9, '10:00'), 'fuite', 'ouvrier-2');
  o.terminer(instant(-9, '10:50'), 'fuite', 'ouvrier-2', 'Raccord remplacé, sol séché.');
  o.cloturer(instant(-9, '14:00'), 'fuite', 'usure', 'Fuite réparée.');
  o.avis(instant(-8, '09:00'), 'fuite', 'agent', 5);
  o.demande(instant(-3, '10:40'), 'radiateur', 'valideur', 'B1-L02', 'radiateur', 'Le radiateur du bureau reste froid.');
  o.qualifier(instant(-3, '13:00'), 'radiateur', 'P3', 'chauffage');
  o.tache(instant(-3, '13:05'), 'radiateur', 'Purger le radiateur et vérifier la vanne', 45);
  o.affecter(instant(-3, '13:10'), 'radiateur', { ouvriers: ['ouvrier'], date: jour(0), heure: '11:00' });
  o.demande(instant(-2, '15:00'), 'parking', 'agent', 'S1-X01', 'signaletique', 'Le panneau de la place pour personnes à mobilité réduite est tombé.');
  o.qualifier(instant(-1, '09:00'), 'parking', 'P3', 'polyvalent');
  o.tache(instant(-1, '09:05'), 'parking', 'Refixer le panneau', 30);
  o.affecter(instant(-1, '09:10'), 'parking', { ouvriers: ['chef-equipe'], date: jour(1), heure: '09:30' });
  o.demande(ilYA(40), 'fenêtre', 'agent', 'B2-L02', 'fenetre_volet', 'Une fenêtre de la salle commune ne ferme plus bien, il y a un courant d’air.');
  o.reserver(instant(-2, '09:30'), 'réunion', 'agent', 'B1-L03', 'reunion', jour(1), '09:00', '11:00', 'Réunion des assistants sociaux', 12);
  o.preter(ilYA(70), 'prêt', 'agent', jour(4), jour(5), 'Goûter des aînés', [['CH-01', 30]]);
}

/** Ce que des recettes à l'écran ont pu laisser et que la commande ne touche pas : à revoir à la main avant une démo. */
function restes(db) {
  const lire = (sql) => db.prepare(sql).all().map((x) => x.nom);
  return [
    ['ouvrier(s) réel(s)', lire(`SELECT DISTINCT u.first_name || ' ' || u.last_name AS nom FROM user_roles r JOIN users u ON u.id = r.user_id
      WHERE r.role IN ('ouvrier', 'chef_equipe') AND r.is_active = 1 AND u.is_active = 1 AND u.is_demo = 0`)],
    ['lieu(x)', lire('SELECT code AS nom FROM lieux WHERE is_demo = 0 AND is_active = 1')],
    ['équipement(s)', lire('SELECT code AS nom FROM equipements WHERE is_demo = 0 AND is_active = 1')],
    ['équipe(s)', lire('SELECT code AS nom FROM equipes WHERE is_demo = 0 AND is_active = 1')],
    ['prestataire(s)', lire('SELECT nom FROM prestataires WHERE is_demo = 0 AND is_active = 1')],
    ['article(s) de matériel', lire('SELECT code AS nom FROM materiel_articles WHERE is_demo = 0 AND is_active = 1')],
    ['document(s)', lire('SELECT titre_fr AS nom FROM documents WHERE is_active = 1')],
    // 0.38.0 (point 0) : plans et attestations déposés sur un bâtiment ou un équipement (DOC-…), oubliés de cette liste en 0.37.1.
    ['document(s) de bâtiment ou d’équipement', lire("SELECT reference || ' ' || titre AS nom FROM patrimoine_documents WHERE is_active = 1 ORDER BY reference")],
    ['demande(s) fréquente(s)', lire('SELECT titre_fr AS nom FROM modeles_demande WHERE is_active = 1')],
    ['action(s) du plan pluriannuel', lire("SELECT titre AS nom FROM plan_pluriannuel_actions WHERE is_demo = 0 AND etat <> 'abandonnee'")],
  ].filter(([, noms]) => noms.length);
}

/**
 * Remplit une base vidée. `remettre` recrée compteurs, plans préventifs et contrôles (fonctions de demo.js). Rend les gestes
 * refusés et le nombre de fiches créées.
 */
function charger(db, entites, remettre) {
  const erreurs = [];
  const maintenant = new VraieDate();
  remettre();
  entites.forEach((e, i) => {
    const o = outils(db, e, erreurs);
    (i % 2 === 0 ? administration : actionSociale)(o, calendrier(e.id, maintenant));
    o.jouer();
  });
  const fichiers = fichiersCourriels(db);
  const sql = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
  db.transaction(() => {
    db.prepare('DELETE FROM courriels').run();
    db.prepare('DELETE FROM resume_elements').run();
    db.prepare('UPDATE notifications SET lue_le = created_at WHERE lue_le IS NULL AND created_at < ?').run(sql(new VraieDate(maintenant.getTime() - JOUR_MS)));
    // 0.38.0 (point 0) : affichage « Simple » pour tous, qu'une recette a pu laisser en « Complet » ; la démonstration part du plus simple.
    db.prepare("UPDATE users SET version_vue = ?, ui_mode = 'simple' WHERE is_demo = 1").run(VERSION);
  })();
  return { erreurs, fichiers, ...decompte(db) };
}

module.exports = { MOUVEMENTS, GARDEES, tables, nonRangees, dejaGarni, vider, effacerFichiers, charger, restes, aLHeure };
