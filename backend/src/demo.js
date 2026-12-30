/**
 * Comptes de démonstration fictifs pour les ateliers (standard v3.2, section 7.2 : jeu « Démonstration »,
 * sur demande explicite, jamais en production). Lancé par une commande, jamais au démarrage du serveur.
 *
 *   node src/demo.js            crée ou réactive les comptes et leur donne un nouveau mot de passe commun, affiché une fois ;
 *                               crée les lieux de démonstration qui manquent (version 0.2.0)
 *   node src/demo.js --retirer  désactive tous les comptes et tous les lieux de démonstration
 *
 * Refusé sans DEMO_ALLOWED=1 dans l'environnement (variable du fichier .env d'une installation d'acceptance).
 * Avec sql.js, un seul processus écrit dans la base : le service api doit être arrêté pendant la commande.
 * Pour chaque entité active : un compte par rôle de portée « entite ». Un compte de plus a les rôles de gestionnaire
 * et de demandeur dans toutes les entités actives, pour montrer le changement d'entité.
 * Les comptes portent is_demo = 1, une adresse en .invalid (domaine réservé, RFC 2606) et des noms fictifs.
 *
 * Lieux (version 0.2.0) : pour chaque entité active, deux sites fictifs avec bâtiments, niveaux et locaux, marqués
 * is_demo = 1, codes préfixés du code de l'entité, adresse fictive. La première entité (ordre des codes) reçoit le
 * modèle « administration », la deuxième le modèle « action sociale », puis on alterne. Un lieu dont le code existe déjà
 * n'est jamais modifié : relancer la commande garde les photos déposées et les corrections faites à l'écran.
 * Aucune photo n'est livrée : les photos se déposent à l'écran, dans la base de l'installation seulement.
 *
 * Service (version 0.16.0, étape 11) : pour chaque entité active, un service fictif « <ENTITE>-DEMO », marqué is_demo = 1,
 * dont le valideur est le compte « valideur.<entité> » et dont « agent.<entité> » est membre (s'il n'a pas déjà un
 * service) : une demande d'aménagement de l'agent passe ainsi par la validation. Un service déjà présent n'est jamais
 * modifié ; --retirer le désactive avec les comptes.
 *
 * Équipes (version 0.19.0, étape 15) : pour chaque entité active, deux ouvriers de plus (« ouvrier-2 » et « ouvrier-3 »)
 * et deux équipes fictives, marquées is_demo = 1 : « Bâtiment » (chef « chef-equipe », membres « ouvrier » et
 * « ouvrier-2 », horaire de l'entité) et « Propreté du week-end » (membre « ouvrier-3 », samedi et dimanche de 07:00 à
 * 13:00). Corps de métier et compétences donnés aux ouvriers qui n'en ont pas encore. Une équipe ou un profil déjà
 * présent n'est jamais modifié ; --retirer désactive les équipes avec les comptes.
 * Prestataires (version 0.19.0, point 3) : deux prestataires fictifs par entité, sans numéro d'entreprise (aucune société
 * réelle visée), courriel en .invalid ; créés s'ils manquent (nom), jamais modifiés ; --retirer les désactive.
 * Salles (version 0.27.0, étapes 22 et 23) : les locaux de démonstration de type « salle de réunion » ou « classe » deviennent des salles
 * réservables, marquées is_demo = 1, horaire de l'entité : la première confirmée tout de suite, les autres à valider.
 * Créées si elles manquent (une par local), jamais modifiées ; --retirer les désactive. Aucune réservation n'est créée.
 * Matériel (version 0.30.0, étape 25) : six articles prêtables fictifs par entité (chaises, tables, tonnelles, barrières,
 * podium, sono à l'unité), marqués is_demo = 1, rangés à l'atelier ou au local technique de démonstration quand il
 * existe ; créés s'ils manquent (code), jamais modifiés ; --retirer les désactive. Aucun prêt n'est créé.
 *   node src/demo.js --materiel  ajoute seulement le matériel de démonstration qui manque, sans toucher aux comptes ni
 *                                 aux mots de passe (mise à jour d'une installation déjà garnie).
 * Mise en place (version 0.32.0, étape 26 bis) : une « Salle des fêtes (démo) » de plus dans l'administration communale
 * (théâtre 80, banquet 64, debout 120) ; pour chaque salle de démonstration, consigne FR et NL des configurations qui
 * n'en ont pas, plan fictif de la disposition (dessiné pour la démonstration, src/demo/plans) s'il manque, éléments à
 * installer s'il n'y en a aucun. Rien de ce qui est déjà écrit n'est modifié.
 *   node src/demo.js --mise-en-place  ajoute seulement cela (et le local de la salle des fêtes), sans toucher aux comptes
 *                                     ni aux mots de passe.
 * Salles de la démo (version 0.33.0, « démo », point 2) : dans l'administration communale (modèle « administration »),
 * les vraies salles avec des plans fictifs : salle du conseil (aussi appelée salle du Collège : U de 12, U de 24,
 * théâtre, mariage à disposition fixe), salle des fêtes (côté théâtre, côté bar, salle entière), salle Opposition,
 * petite salle de l'accueil du 33. Configurations ajoutées à la liste de l'entité si elles manquent ; locaux créés s'ils
 * manquent et renommés seulement s'ils portent encore le nom livré ; salles de démonstration de ces locaux remises dans
 * la configuration de la démo (confirmation, capacités, consignes FR et NL, plans, équipements, éléments à installer),
 * l'ancien plan effacé. Écran et projecteur retirés des éléments à installer de toutes les salles de démonstration :
 * ils relèvent du service informatique (service « informatique » de la réservation).
 *   node src/demo.js --salles  fait seulement cela, sans toucher aux comptes ni aux mots de passe (aussi fait par la
 *                              commande complète).
 * Équipements (version 0.35.0, étape 27, point 2) : une chaufferie de plus dans chaque modèle de lieux, une chaudière
 * avec son brûleur (et un circulateur dans l'administration), un ascenseur, et dans l'administration le tableau électrique
 * général et la ventilation de la salle du conseil, marqués is_demo = 1 ; --retirer les désactive.
 *   node src/demo.js --equipements  fait seulement cela, sans toucher aux comptes ni aux mots de passe (aussi fait par la
 *                                   commande complète).
 * Plan pluriannuel (version 0.35.0, étape 27, point 6 ; PAT-07) : une douzaine d'actions sur les bâtiments de
 * démonstration, de l'année en cours à quatre ans plus tard, dont une « à chiffrer », marquées is_demo = 1 ; une action
 * déjà présente (même bâtiment, même titre) n'est jamais réécrite ; --retirer les abandonne avec le motif du retrait,
 * la commande suivante les remet « prévues ». Fait aussi par --equipements et par la commande complète.
 * Plans préventifs (version 0.36.0, étapes 28 et 29) : huit plans sur les équipements et les bâtiments de démonstration
 * (chaudières, éclairage de secours, ventilation, tableau électrique, extincteurs), avec listes de contrôle, dont trois
 * à moins de quatorze jours de leur échéance : leurs fiches sont créées au démarrage suivant de l'API. Au nom du compte
 * « gestionnaire.<entité> » s'il existe ; marqués is_demo = 1 ; un plan déjà présent (même lieu, même titre) n'est jamais
 * réécrit ; --retirer les annule avec le motif du retrait, la commande suivante les remet en route. Faits aussi par
 * --equipements et par la commande complète. La catégorie est la plus proche des catégories livrées (il n'y a pas de
 * catégorie « entretien » ; la chaudière est rangée sous « Radiateur »).
 * Compteurs et contrôles (version 0.37.0, étapes 30 et 31) : sept compteurs avec un relevé par mois depuis janvier de
 * l'année précédente, un plan de plus déclenché toutes les 500 heures (le compteur s'arrête 40 heures avant), sept contrôles
 * réglementaires (un échu, plusieurs proches, trois remarques ouvertes, organisme fictif, aucun rapport). Marqués is_demo = 1,
 * jamais réécrits, retirés par --retirer et remis par la commande suivante. Faits aussi par --equipements.
 * Jeu prêt à montrer (version 0.37.1) :
 *   node src/demo.js --scenario [--remplacer]  efface demandes, réservations, prêts, plans préventifs, compteurs et contrôles,
 *                                              puis crée un jeu propre daté du jour ; comptes et mots de passe inchangés.
 *                                              Détail et tables gardées : src/demo/scenario.js.
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { initDb, getDb, saveNow } = require('./database');
const { logAudit } = require('./audit');
const { ROLES, ENTITE_ROLES, DEFAULT_ROLE } = require('./roles');
const { VERSION, PHOTOS_DIR } = require('./config');
const listes = require('./services/listes-valeurs');

const DOMAIN = 'demo.invalid';

function fail(msg) {
  console.error(`[DEMO] ${msg}`);
  process.exit(1);
}

function upsertAccount(db, { email, first, last, entiteId, hash }) {
  const u = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (u) {
    db.prepare("UPDATE users SET password_hash = ?, is_active = 1, must_change_password = 0, updated_at = datetime('now') WHERE id = ?").run(hash, u.id);
    return u.id;
  }
  // Compte nouveau : la note de la version installée ne lui est pas montrée (version_vue = version installée).
  return db.prepare(`INSERT INTO users (email, first_name, last_name, user_role, entite_id, password_hash, is_demo, version_vue)
    VALUES (?, ?, ?, 'agent', ?, ?, 1, ?)`).run(email, first, last, entiteId, hash, VERSION).lastInsertRowid;
}

function ensureRole(db, userId, entiteId, role) {
  const has = db.prepare('SELECT 1 FROM user_roles WHERE user_id = ? AND entite_id = ? AND role = ? AND is_active = 1').get(userId, entiteId, role);
  if (!has) db.prepare('INSERT INTO user_roles (user_id, entite_id, role) VALUES (?, ?, ?)').run(userId, entiteId, role);
}

/**
 * Modèles d'arbre : [code relatif, nature, code relatif du parent, nom FR, nom NL, code du type].
 * Les codes s'écrivent ensuite « <ENTITE>-<code> ». Un local sans niveau ou rangé sous un site illustre les règles 1 et 2.
 */
const MODELES = [
  [
    ['S1', 'site', null, 'Site administratif (démo)', 'Administratieve site (demo)', null],
    ['B1', 'batiment', 'S1', 'Maison communale (démo)', 'Gemeentehuis (demo)', null],
    ['B1-R0', 'niveau', 'B1', 'Rez-de-chaussée', 'Gelijkvloers', null],
    ['B1-R1', 'niveau', 'B1', 'Premier étage', 'Eerste verdieping', null],
    ['B1-L01', 'local', 'B1-R0', 'Accueil', 'Onthaal', 'bureau'],
    ['B1-L02', 'local', 'B1-R0', 'Salle du conseil (salle du Collège)', 'Raadzaal (Collegezaal)', 'salle_reunion'],
    ['B1-L03', 'local', 'B1-R1', 'Bureau 1.01', 'Kantoor 1.01', 'bureau'],
    ['B1-L04', 'local', 'B1-R0', 'Sanitaires', 'Sanitair', 'sanitaires'],
    // 0.32.0 (étape 26 bis) : salle des fêtes, pour la mise en place (chaises en rangs, banquet, debout).
    ['B1-L05', 'local', 'B1-R0', 'Salle des fêtes', 'Feestzaal', 'salle_reunion'],
    // 0.33.0 (« démo », point 2) : salles de moins de 10 personnes.
    ['B1-L06', 'local', 'B1-R1', 'Salle Opposition', 'Oppositiezaal', 'salle_reunion'],
    ['B1-L07', 'local', 'B1-R0', 'Petite salle de l’accueil du 33', 'Kleine zaal bij het onthaal van nr. 33', 'salle_reunion'],
    ['B2', 'batiment', 'S1', 'Annexe technique (démo)', 'Technisch bijgebouw (demo)', null],
    ['B2-L01', 'local', 'B2', 'Atelier', 'Werkplaats', 'atelier'],
    ['B2-L02', 'local', 'B2', 'Garage', 'Garage', 'garage'],
    // 0.35.0 (étape 27, point 2) : chaufferie de la maison communale, pour l'historique d'une chaudière.
    ['B1-L08', 'local', 'B1-R0', 'Chaufferie', 'Stookplaats', 'technique'],
    ['S2', 'site', null, 'École (démo)', 'School (demo)', null],
    ['B3', 'batiment', 'S2', 'Bâtiment des classes (démo)', 'Klassengebouw (demo)', null],
    ['B3-R0', 'niveau', 'B3', 'Rez-de-chaussée', 'Gelijkvloers', null],
    ['B3-L01', 'local', 'B3-R0', 'Classe 1', 'Klas 1', 'classe'],
    ['B3-L02', 'local', 'B3-R0', 'Cuisine', 'Keuken', 'cuisine'],
    ['S2-X01', 'local', 'S2', 'Cour de récréation', 'Speelplaats', 'exterieur'],
  ],
  [
    ['S1', 'site', null, 'Siège (démo)', 'Hoofdzetel (demo)', null],
    ['B1', 'batiment', 'S1', 'Bâtiment principal (démo)', 'Hoofdgebouw (demo)', null],
    ['B1-R0', 'niveau', 'B1', 'Rez-de-chaussée', 'Gelijkvloers', null],
    ['B1-R1', 'niveau', 'B1', 'Premier étage', 'Eerste verdieping', null],
    ['B1-L01', 'local', 'B1-R0', 'Accueil social', 'Sociaal onthaal', 'bureau'],
    ['B1-L02', 'local', 'B1-R1', 'Bureau', 'Kantoor', 'bureau'],
    ['B1-L03', 'local', 'B1-R1', 'Salle de réunion', 'Vergaderzaal', 'salle_reunion'],
    ['S1-X01', 'local', 'S1', 'Parking', 'Parking', 'exterieur'],
    ['S2', 'site', null, 'Résidence (démo)', 'Residentie (demo)', null],
    ['B2', 'batiment', 'S2', 'Résidence pour aînés (démo)', 'Residentie voor senioren (demo)', null],
    ['B2-R0', 'niveau', 'B2', 'Rez-de-chaussée', 'Gelijkvloers', null],
    ['B2-R1', 'niveau', 'B2', 'Premier étage', 'Eerste verdieping', null],
    ['B2-L01', 'local', 'B2-R0', 'Cuisine', 'Keuken', 'cuisine'],
    ['B2-L02', 'local', 'B2-R1', 'Salle commune', 'Gemeenschappelijke zaal', 'salle_reunion'],
    // 0.35.0 (étape 27, point 2).
    ['B2-L03', 'local', 'B2-R0', 'Chaufferie', 'Stookplaats', 'technique'],
  ],
];
const ADRESSE = { adresse: 'Rue Fictive 1', code_postal: '9999', commune: 'Démoville / Demostad' };
/**
 * Matériel prêtable de démonstration : [code, nom FR, nom NL, suivi, quantité ou numéros, préparation h, retour h, conditions FR, conditions NL,
 * barème du manque, barème du dégât (centimes, montants fictifs ; 0.31.0)].
 */
const MATERIEL = [
  ['CH-01', 'Chaise pliante (démo)', 'Klapstoel (demo)', 'quantite', 120, 24, 24, 'Rendre les chaises propres, pliées et empilées par dix.', 'Stoelen proper, geplooid en per tien gestapeld terugbrengen.', 2500, 800],
  ['TB-01', 'Table pliante 180 × 75 cm (démo)', 'Klaptafel 180 × 75 cm (demo)', 'quantite', 30, 24, 24, 'Rendre les tables propres, sans ruban adhésif.', 'Tafels proper terugbrengen, zonder plakband.', 6000, 2000],
  ['TN-01', 'Tonnelle 3 × 3 m (démo)', 'Partytent 3 × 3 m (demo)', 'quantite', 6, 48, 48, 'Montage par deux personnes ; ne pas monter par vent fort.', 'Opbouw door twee personen; niet opzetten bij harde wind.', 30000, 8000],
  ['BA-01', 'Barrière Nadar (démo)', 'Nadarhek (demo)', 'quantite', 40, 24, 24, null, null, 9000, 3000],
  ['PO-01', 'Élément de podium 2 × 1 m (démo)', 'Podiumelement 2 × 1 m (demo)', 'quantite', 8, 48, 48, 'Montage par le service technique seulement.', 'Opbouw alleen door de technische dienst.', 25000, 6000],
  ['SO-01', 'Sono portable avec micro (démo)', 'Draagbare geluidsinstallatie met micro (demo)', 'unite', ['SO-1', 'SO-2'], 2, 2, 'Rendre avec les câbles et le micro.', 'Terugbrengen met de kabels en de micro.', 40000, 15000],
];

/** Crée le matériel de démonstration qui manque dans l'entité ; rend le nombre d'articles créés. */
function seedMateriel(db, entite) {
  let n = 0;
  const stockage = db.prepare(`SELECT l.id FROM lieux l JOIN listes_valeurs t ON t.id = l.type_id WHERE l.entite_id = ? AND l.is_demo = 1 AND l.is_active = 1
    AND t.code IN ('atelier', 'garage', 'local_technique') ORDER BY l.code LIMIT 1`).get(entite.id)?.id || null;
  db.prepare("UPDATE materiel_articles SET is_active = 1, motif_desactivation = NULL, updated_at = datetime('now') WHERE entite_id = ? AND is_demo = 1 AND is_active = 0 AND motif_desactivation = ?")
    .run(entite.id, MOTIF_RETRAIT);
  for (const [code, fr, nl, suivi, quantite, prep, retour, cfr, cnl, manque, degat] of MATERIEL) {
    if (db.prepare('SELECT 1 FROM materiel_articles WHERE entite_id = ? AND code = ?').get(entite.id, code)) {
      // 0.31.0 : un article de démonstration d'une version précédente reçoit son barème, s'il n'en a pas.
      db.prepare(`UPDATE materiel_articles SET bareme_manque_cents = ?, bareme_degat_cents = ? WHERE entite_id = ? AND code = ? AND is_demo = 1
        AND bareme_manque_cents IS NULL AND bareme_degat_cents IS NULL`).run(manque, degat, entite.id, code);
      continue;
    }
    const id = db.prepare(`INSERT INTO materiel_articles (entite_id, code, nom_fr, nom_nl, conditions_fr, conditions_nl, suivi, quantite_totale, lieu_stockage_id,
      preparation_h, retour_h, bareme_manque_cents, bareme_degat_cents, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`)
      .run(entite.id, code, fr, nl, cfr, cnl, suivi, suivi === 'quantite' ? quantite : null, stockage, prep, retour, manque, degat).lastInsertRowid;
    if (suivi === 'unite') for (const u of quantite) db.prepare('INSERT INTO materiel_unites (entite_id, article_id, numero) VALUES (?, ?, ?)').run(entite.id, id, u);
    n += 1;
  }
  return n;
}
const MOTIF_RETRAIT = 'Retrait des données de démonstration';

/**
 * 0.35.0 (étape 27, point 2) : équipements de démonstration, sur les lieux de démonstration du modèle de l'entité :
 * [code relatif, parent relatif, lieu relatif, nom FR, nom NL, catégorie, marque, modèle, mise en service, fin de garantie,
 * criticité]. Marques et modèles d'usage courant, numéros de série absents (fictifs, rien à inventer).
 */
const EQUIPEMENTS = [
  [
    ['CH-01', null, 'B1-L08', 'Chaudière gaz à condensation', 'Gascondensatieketel', 'chauffage', 'Viessmann', 'Vitocrossal 300', '2015-10-01', '2017-10-01', 'haute'],
    ['CH-01-BR', 'CH-01', null, 'Brûleur', 'Brander', 'chauffage', 'Viessmann', 'MatriX', '2015-10-01', null, 'haute'],
    ['CH-01-CI', 'CH-01', null, 'Circulateur', 'Circulatiepomp', 'chauffage', 'Grundfos', 'Magna3', '2021-03-15', '2026-03-15', 'moyenne'],
    ['ASC-01', null, 'B1', 'Ascenseur', 'Lift', 'ascenseur', 'Schindler', '3300', '2012-06-01', null, 'haute'],
    ['TGBT-01', null, 'B1-R0', 'Tableau électrique général', 'Algemeen elektriciteitsbord', 'electricite', null, null, '2009-01-01', null, 'haute'],
    ['VMC-01', null, 'B1-L02', 'Ventilation de la salle du conseil', 'Ventilatie van de raadzaal', 'ventilation', null, null, null, null, 'basse'],
  ],
  [
    ['CH-01', null, 'B2-L03', 'Chaudière gaz', 'Gasketel', 'chauffage', 'Vaillant', 'ecoTEC plus', '2018-09-01', '2028-09-01', 'haute'],
    ['CH-01-BR', 'CH-01', null, 'Brûleur', 'Brander', 'chauffage', 'Vaillant', null, '2018-09-01', null, 'haute'],
    ['ASC-01', null, 'B2', 'Ascenseur', 'Lift', 'ascenseur', 'Kone', 'MonoSpace', '2016-04-01', null, 'haute'],
  ],
];

/** Crée les équipements de démonstration qui manquent dans l'entité (modèle de lieux de l'entité) ; rend leur nombre. */
function seedEquipements(db, entite, modele) {
  let n = 0;
  const code = (rel) => `${entite.code}-${rel}`;
  const LIRE = { lieux: 'SELECT id FROM lieux WHERE entite_id = ? AND code = ?', equipements: 'SELECT id FROM equipements WHERE entite_id = ? AND code = ?' };
  const id = (table, rel) => db.prepare(LIRE[table]).get(entite.id, code(rel))?.id || null;
  db.prepare("UPDATE equipements SET is_active = 1, motif_desactivation = NULL, updated_at = datetime('now') WHERE entite_id = ? AND is_demo = 1 AND is_active = 0 AND motif_desactivation = ?")
    .run(entite.id, MOTIF_RETRAIT);
  for (const [rel, parentRel, lieuRel, fr, nl, cat, marque, modeleEq, mes, garantie, criticite] of modele) {
    if (id('equipements', rel)) continue;
    const parent = parentRel ? id('equipements', parentRel) : null;
    const lieu = parent ? db.prepare('SELECT lieu_id FROM equipements WHERE id = ?').get(parent).lieu_id : id('lieux', lieuRel);
    if (!lieu) continue;
    const categorie = db.prepare("SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = 'categorie_equipement' AND code = ?").get(entite.id, cat)?.id || null;
    db.prepare(`INSERT INTO equipements (entite_id, lieu_id, parent_id, code, nom_fr, nom_nl, categorie_id, marque, modele, mise_en_service, garantie_fin,
      criticite, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`)
      .run(entite.id, lieu, parent, code(rel), fr, nl, categorie, marque, modeleEq, mes, garantie, criticite);
    n += 1;
  }
  return n;
}

/**
 * 0.35.0 (étape 27, point 3 ; PAT-01, SUI-10) : fiches des bâtiments de démonstration (usages, année, données techniques,
 * conciergerie fictive) ; le compte « valideur.<entité> » est responsable du premier bâtiment et voit « Mon bâtiment ».
 * Une fiche déjà remplie (à l'écran ou par une commande précédente) n'est jamais réécrite. Rend le nombre de fiches créées.
 */
const FICHES_BATIMENT = [
  [
    ['B1', ['administration', 'accueil_public', 'salles'], 1909, 'Chaudière gaz à condensation (2015), radiateurs, vannes thermostatiques',
      'Toiture en ardoises, zinguerie refaite en 2018', 'LED dans les bureaux, éclairage de secours contrôlé chaque année',
      'Un ascenseur 8 personnes (2012)', 'Intrusion et détection incendie, centrale au rez', 'Loge de la conciergerie, rez-de-chaussée', '02 000 00 10', true],
    ['B2', ['atelier'], 1975, 'Chaudière gaz (2018)', 'Toiture plate, membrane bitumineuse', 'Tubes fluorescents dans l’atelier', null,
      'Intrusion', null, null, false],
    ['B3', ['ecole'], 1962, 'Chaufferie commune avec le site', 'Toiture plate, isolée en 2020', 'LED dans les classes', null,
      'Détection incendie', 'Conciergerie de l’école', '02 000 00 11', false],
  ],
  [
    ['B1', ['administration', 'social', 'accueil_public'], 1988, 'Chaudière gaz (2018), deux circuits', 'Toiture plate, membrane EPDM',
      'LED et détecteurs de présence', 'Un ascenseur 6 personnes (2016)', 'Intrusion et détection incendie', 'Accueil du bâtiment', '02 000 00 20', true],
    ['B2', ['logement', 'social'], 2004, 'Chaudière collective', 'Toiture à versants, tuiles', 'LED dans les couloirs', null,
      'Détection incendie et appel infirmier', null, null, false],
  ],
];

function seedFichesBatiment(db, entite, modele) {
  let n = 0;
  const responsable = db.prepare('SELECT id FROM users WHERE email = ? AND is_active = 1').get(`valideur.${entite.code.toLowerCase()}@${DOMAIN}`)?.id || null;
  for (const [rel, usages, annee, chauffage, toiture, eclairage, ascenseurs, alarme, concierge, tel, avecResponsable] of modele) {
    const lieu = db.prepare("SELECT id FROM lieux WHERE entite_id = ? AND code = ? AND nature = 'batiment'").get(entite.id, `${entite.code}-${rel}`);
    if (!lieu || db.prepare('SELECT 1 FROM batiment_fiches WHERE lieu_id = ?').get(lieu.id)) continue;
    db.prepare(`INSERT INTO batiment_fiches (lieu_id, entite_id, annee_construction, chauffage, toiture, eclairage, ascenseurs, alarme,
      conciergerie_libelle, conciergerie_telephone) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(lieu.id, entite.id, annee, chauffage, toiture, eclairage, ascenseurs, alarme, concierge, tel);
    usages.forEach((code, i) => {
      const v = db.prepare("SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = 'usage_batiment' AND code = ?").get(entite.id, code);
      if (v) db.prepare('INSERT OR IGNORE INTO batiment_usages (lieu_id, valeur_id, ordre) VALUES (?, ?, ?)').run(lieu.id, v.id, i + 1);
    });
    if (avecResponsable && responsable) db.prepare('INSERT OR IGNORE INTO batiment_responsables (lieu_id, user_id) VALUES (?, ?)').run(lieu.id, responsable);
    n += 1;
  }
  return n;
}

/**
 * 0.35.0 (étape 27, point 6 ; PAT-07) : actions du plan pluriannuel de démonstration : [décalage en années depuis l'année
 * en cours, bâtiment relatif, équipement relatif ou null, titre, nature, coût estimé TVAC (null : à chiffrer), priorité, état].
 */
const PLAN_PLURIANNUEL = [
  [
    [0, 'B1', 'ASC-01', 'Contrôle et modernisation de l’ascenseur', 'conformite', 18000, 'obligatoire', 'budgetee'],
    [0, 'B2', null, 'Remplacement des tubes fluorescents par des LED', 'remplacement', 9500, 'necessaire', 'prevue'],
    [1, 'B1', 'CH-01-CI', 'Remplacement du circulateur', 'remplacement', 2200, 'necessaire', 'prevue'],
    [1, 'B3', null, 'Mise en conformité de la détection incendie', 'conformite', 14000, 'obligatoire', 'prevue'],
    [1, 'B3', null, 'Audit énergétique de l’école', 'etude', null, 'souhaitable', 'prevue'],
    [2, 'B1', null, 'Réfection de la zinguerie et des corniches', 'entretien', 35000, 'necessaire', 'prevue'],
    [3, 'B2', null, 'Isolation et nouvelle membrane de la toiture plate', 'renovation', 68000, 'souhaitable', 'prevue'],
    [4, 'B1', 'CH-01', 'Remplacement de la chaudière', 'remplacement', 45000, 'necessaire', 'prevue'],
  ],
  [
    [0, 'B1', null, 'Rafraîchissement des peintures de l’accueil', 'entretien', 6500, 'souhaitable', 'en_cours'],
    [1, 'B2', 'ASC-01', 'Mise en conformité de l’ascenseur', 'conformite', 21000, 'obligatoire', 'budgetee'],
    [2, 'B2', 'CH-01', 'Entretien approfondi de la chaudière collective', 'entretien', 3800, 'necessaire', 'prevue'],
    [3, 'B1', null, 'Remplacement de la membrane EPDM', 'renovation', 42000, 'necessaire', 'prevue'],
  ],
];

/** Crée les actions de démonstration qui manquent (même bâtiment, même titre) ; remet « prévues » celles du retrait. Rend leur nombre. */
function seedPlanPluriannuel(db, entite, modele) {
  db.prepare("UPDATE plan_pluriannuel_actions SET etat = 'prevue', motif_abandon = NULL, updated_at = datetime('now') WHERE entite_id = ? AND is_demo = 1 AND etat = 'abandonnee' AND motif_abandon = ?")
    .run(entite.id, MOTIF_RETRAIT);
  const annee = Number(new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' }).slice(0, 4));
  let n = 0;
  for (const [k, batRel, eqRel, titre, nature, cout, priorite, etat] of modele) {
    const lieu = db.prepare("SELECT id FROM lieux WHERE entite_id = ? AND code = ? AND nature = 'batiment'").get(entite.id, `${entite.code}-${batRel}`);
    if (!lieu || db.prepare('SELECT 1 FROM plan_pluriannuel_actions WHERE lieu_id = ? AND titre = ?').get(lieu.id, titre)) continue;
    const equipement = eqRel ? db.prepare('SELECT id FROM equipements WHERE entite_id = ? AND code = ?').get(entite.id, `${entite.code}-${eqRel}`)?.id || null : null;
    const natureId = db.prepare("SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = 'nature_action_pluriannuelle' AND code = ?").get(entite.id, nature)?.id || null;
    const max = db.prepare('SELECT MAX(CAST(substr(reference, 5) AS INTEGER)) AS n FROM plan_pluriannuel_actions WHERE entite_id = ?').get(entite.id).n || 0;
    db.prepare(`INSERT INTO plan_pluriannuel_actions (entite_id, reference, lieu_id, equipement_id, annee, annee_initiale, titre, nature_id, cout_estime,
      priorite, etat, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`)
      .run(entite.id, `PPE-${String(max + 1).padStart(4, '0')}`, lieu.id, equipement, annee + k, annee + k, titre, natureId, cout, priorite, etat);
    n += 1;
  }
  return n;
}

/**
 * 0.36.0 (étapes 28 et 29) : plans préventifs de démonstration : [lieu relatif (bâtiment ou local) ou null, équipement
 * relatif ou null, titre, nature de catégorie, corps de métier, prestataire (début du nom) ou null, nombre, unité,
 * décalage de la première échéance en jours, base, durée en minutes, points [libellé, type, unité, min, max]].
 */
const POINTS_CHAUDIERE = [['Brûleur nettoyé', 'case'], ['Pression du circuit', 'mesure', 'bar', 1, 2.5], ['Évacuation des fumées', 'conformite'],
  ['Taux de CO dans les fumées', 'mesure', 'ppm', null, 100]];
const POINTS_SECOURS = [['Blocs allumés à la coupure', 'conformite'], ['Autonomie', 'mesure', 'min', 60, null], ['Pictogrammes lisibles', 'case']];
const PLANS_PREVENTIFS = [
  [
    [null, 'CH-01', 'Entretien annuel de la chaudière', 'radiateur', 'chauffage', 'Chauffagiste fictif', 1, 'annee', 10, 'prevue', 180, POINTS_CHAUDIERE],
    ['B1', null, 'Contrôle de l’éclairage de secours', 'eclairage_secours', 'electricite', null, 1, 'mois', 5, 'prevue', 60, POINTS_SECOURS],
    [null, 'VMC-01', 'Nettoyage des filtres de la ventilation', 'ventilation', 'chauffage', null, 3, 'mois', 40, 'realisation', 45,
      [['Filtres nettoyés ou remplacés', 'case'], ['Débit d’air', 'mesure', 'm³/h', 400, 600]]],
    [null, 'TGBT-01', 'Thermographie du tableau électrique', 'tableau_electrique', 'electricite', 'Fictieve elektriciens', 1, 'annee', 120, 'prevue', 120,
      [['Aucun point chaud', 'conformite'], ['Serrage des bornes vérifié', 'case']]],
    ['B3', null, 'Contrôle des extincteurs de l’école', 'extincteur', 'polyvalent', null, 6, 'mois', 60, 'prevue', 90,
      [['Extincteurs à leur place', 'case'], ['Pression dans le vert', 'conformite'], ['Scellés intacts', 'case']]],
    // 0.37.0 (CPT-04) : toutes les 500 heures, au plus tard tous les ans.
    [null, 'VMC-01', 'Révision de la ventilation', 'ventilation', 'chauffage', null, 1, 'annee', 200, 'realisation', 90,
      [['Courroie vérifiée', 'conformite'], ['Moteur graissé', 'case']], { pas: 500, prochain: 4500 }],
  ],
  [
    [null, 'CH-01', 'Entretien de la chaudière collective', 'radiateur', 'chauffage', 'Chauffagiste fictif', 1, 'annee', 8, 'prevue', 180, POINTS_CHAUDIERE],
    ['B1', null, 'Contrôle de l’éclairage de secours', 'eclairage_secours', 'electricite', null, 1, 'mois', 20, 'prevue', 60, POINTS_SECOURS],
  ],
];

/** Jour de Bruxelles, dates relatives et auteur (gestionnaire.<entité> s'il existe) des données de démonstration (0.37.0). */
function reperes(db, entite) {
  const jour = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' });
  const dans = (n) => { const d = new Date(`${jour}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const auteur = db.prepare('SELECT id FROM users WHERE email = ? AND is_active = 1').get(`gestionnaire.${entite.code.toLowerCase()}@${DOMAIN}`)?.id || null;
  return { jour, dans, auteur };
}
/** Lieu, et équipement éventuel, d'une donnée de démonstration ; null s'il manque. */
function cibleDemo(db, entite, lieuRel, eqRel) {
  if (eqRel) {
    const e = db.prepare('SELECT id, lieu_id FROM equipements WHERE entite_id = ? AND code = ? AND is_active = 1').get(entite.id, `${entite.code}-${eqRel}`);
    return e ? { lieuId: e.lieu_id, equipementId: e.id } : null;
  }
  const l = db.prepare('SELECT id FROM lieux WHERE entite_id = ? AND code = ? AND is_active = 1').get(entite.id, `${entite.code}-${lieuRel}`);
  return l ? { lieuId: l.id, equipementId: null } : null;
}

/** Crée les plans de démonstration qui manquent (même lieu, même titre) ; remet en route ceux du retrait. Rend leur nombre. */
function seedPlansPreventifs(db, entite, modele) {
  db.prepare("UPDATE plans_preventifs SET etat = 'actif', motif_annulation = NULL, updated_at = datetime('now') WHERE entite_id = ? AND is_demo = 1 AND etat = 'annule' AND motif_annulation = ?")
    .run(entite.id, MOTIF_RETRAIT);
  const { dans, auteur } = reperes(db, entite);
  let n = 0;
  for (const [lieuRel, eqRel, titre, nature, corpsCode, prestataireNom, nombre, unite, decalage, base, duree, points, heures = null] of modele) {
    const equipement = eqRel ? db.prepare('SELECT id, lieu_id FROM equipements WHERE entite_id = ? AND code = ? AND is_active = 1').get(entite.id, `${entite.code}-${eqRel}`) : null;
    const lieuId = equipement ? equipement.lieu_id : (lieuRel ? db.prepare('SELECT id FROM lieux WHERE entite_id = ? AND code = ? AND is_active = 1').get(entite.id, `${entite.code}-${lieuRel}`)?.id : null);
    if (!lieuId || (eqRel && !equipement)) continue;
    if (db.prepare('SELECT 1 FROM plans_preventifs WHERE lieu_id = ? AND titre = ?').get(lieuId, titre)) continue;
    const categorie = db.prepare("SELECT c.id FROM categories c WHERE c.entite_id = ? AND c.code = ? AND c.parent_id IS NOT NULL AND c.is_active = 1").get(entite.id, nature)?.id;
    if (!categorie) continue;
    const prestataire = prestataireNom ? db.prepare('SELECT id FROM prestataires WHERE entite_id = ? AND is_active = 1 AND nom LIKE ?').get(entite.id, `${prestataireNom}%`)?.id || null : null;
    const corps = prestataire ? null : db.prepare("SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = 'corps_metier' AND code = ?").get(entite.id, corpsCode)?.id || null;
    if (!prestataire && !corps) continue;
    const max = db.prepare('SELECT MAX(CAST(substr(reference, 4) AS INTEGER)) AS n FROM plans_preventifs WHERE entite_id = ?').get(entite.id).n || 0;
    const r = db.prepare(`INSERT INTO plans_preventifs (entite_id, reference, lieu_id, equipement_id, titre, categorie_id, priorite, duree_estimee_min, corps_metier_id,
      prestataire_id, frequence_nombre, frequence_unite, base_calcul, prochaine_echeance, delai_generation_jours, is_demo, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, 'P3', ?, ?, ?, ?, ?, ?, ?, 14, 1, ?, ?)`)
      .run(entite.id, `PP-${String(max + 1).padStart(4, '0')}`, lieuId, equipement ? equipement.id : null, titre, categorie, duree, corps, prestataire, nombre, unite, base,
        dans(decalage), auteur, auteur);
    points.forEach(([libelle, type, uniteP = null, min = null, maxP = null], i) => {
      db.prepare('INSERT INTO plan_preventif_points (plan_id, ordre, libelle, type, unite, valeur_min, valeur_max) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(r.lastInsertRowid, i + 1, libelle, type, uniteP, min, maxP);
    });
    // 0.37.0 : plan à compteur d'heures ; sans compteur, il garde son calendrier seul.
    const compteur = heures && equipement ? db.prepare("SELECT id FROM compteurs WHERE equipement_id = ? AND type = 'heures' AND is_active = 1 AND is_demo = 1").get(equipement.id) : null;
    if (compteur) db.prepare("UPDATE plans_preventifs SET declencheur = 'compteur', compteur_id = ?, seuil_pas = ?, prochain_seuil = ? WHERE id = ?").run(compteur.id, heures.pas, heures.prochain, r.lastInsertRowid);
    n += 1;
  }
  return n;
}

/**
 * Compteurs de démonstration (0.37.0) : [lieu, équipement, nom FR, nom NL, type, unité, emplacement, index de départ, par mois
 * [été, hiver]] ; un relevé le 1er de chaque mois depuis janvier de l'année précédente. Le compteur d'heures finit à 40 heures
 * du seuil de la « Révision de la ventilation » : un relevé en atelier crée sa fiche.
 */
const COMPTEURS = [
  [
    ['B1', null, 'Électricité, maison communale', 'Elektriciteit, gemeentehuis', 'electricite', 'kWh', 'Local technique, à gauche de la porte', 182400, [5200, 8900]],
    ['B1', null, 'Gaz, maison communale', 'Gas, gemeentehuis', 'gaz', 'm³', 'Coffret en façade', 45210, [60, 2100]],
    ['B1', null, 'Eau, maison communale', 'Water, gemeentehuis', 'eau', 'm³', 'Cave', 3120, [38, 52]],
    ['B3', null, 'Électricité, école', 'Elektriciteit, school', 'electricite', 'kWh', 'Couloir du rez-de-chaussée', 96050, [1400, 6100]],
    [null, 'VMC-01', 'Heures de la ventilation', 'Uren van de ventilatie', 'heures', 'h', 'Sur l’armoire de commande', null, null],
  ],
  [
    ['B1', null, 'Électricité, siège', 'Elektriciteit, zetel', 'electricite', 'kWh', 'Local technique', 77300, [3100, 5200]],
    ['B1', null, 'Eau, siège', 'Water, zetel', 'eau', 'm³', 'Cave', 1540, [30, 41]],
  ],
];
const INDEX_VENTILATION = 4460;

/** Crée les compteurs de démonstration qui manquent (même lieu, même nom), avec leurs relevés ; remet en service ceux du retrait. */
function seedCompteurs(db, entite, modele) {
  db.prepare("UPDATE compteurs SET is_active = 1, motif_desactivation = NULL, updated_at = datetime('now') WHERE entite_id = ? AND is_demo = 1 AND is_active = 0 AND motif_desactivation = ?")
    .run(entite.id, MOTIF_RETRAIT);
  const { jour, auteur } = reperes(db, entite);
  const annee = Number(jour.slice(0, 4));
  const premiers = [];
  for (let a = annee - 1; a <= annee; a += 1) for (let m = 1; m <= 12; m += 1) { const d = `${a}-${String(m).padStart(2, '0')}-01`; if (d <= jour) premiers.push(d); }
  let n = 0;
  for (const [lieuRel, eqRel, fr, nl, type, unite, emplacement, depart, mois] of modele) {
    const cible = cibleDemo(db, entite, lieuRel, eqRel);
    if (!cible || db.prepare('SELECT 1 FROM compteurs WHERE lieu_id = ? AND nom_fr = ?').get(cible.lieuId, fr)) continue;
    const max = db.prepare('SELECT MAX(CAST(substr(reference, 4) AS INTEGER)) AS n FROM compteurs WHERE entite_id = ?').get(entite.id).n || 0;
    const id = db.prepare(`INSERT INTO compteurs (entite_id, reference, type, unite, nom_fr, nom_nl, lieu_id, equipement_id, principal, emplacement, is_demo, created_by, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`).run(entite.id, `CP-${String(max + 1).padStart(4, '0')}`, type, unite, fr, nl, cible.lieuId, cible.equipementId, eqRel ? 0 : 1, emplacement, auteur, auteur).lastInsertRowid;
    const ins = db.prepare('INSERT INTO compteur_releves (compteur_id, entite_id, date_releve, valeur, created_by) VALUES (?, ?, ?, ?, ?)');
    let index = depart;
    premiers.forEach((d, i) => {
      if (type === 'heures') { ins.run(id, entite.id, d, INDEX_VENTILATION - (premiers.length - 1 - i) * 180, auteur); return; }
      ins.run(id, entite.id, d, index, auteur);
      const m = Number(d.slice(5, 7));
      const froid = (1 + Math.cos(((m - 1) / 12) * 2 * Math.PI)) / 2; // 1 en janvier, 0 en juillet
      // Année en cours : 6 % de moins, pour que la comparaison se voie.
      index += Math.round((mois[0] + (mois[1] - mois[0]) * froid) * (d.startsWith(String(annee)) ? 0.94 : 1));
    });
    n += 1;
  }
  return n;
}

/** Contrôles de démonstration (0.37.0) : [code du type, lieu, équipement, échéance dans … jours, dernier passage [il y a … jours, résultat, remarques [texte, délai dans … jours]]]. */
const CONTROLES = [
  [
    ['INC-EXT', 'B3', null, -12, [377, 'conforme', []]],
    ['ASC-TRI', null, 'ASC-01', 20, [71, 'remarques', [['Éclairage de la cabine à remplacer', 10], ['Consignes en néerlandais absentes', -15]]]],
    ['CHAUD-GAZ', null, 'CH-01', 75, [660, 'conforme', []]],
    ['ELEC-BT', 'B1', null, 420, [1400, 'remarques', [['Schéma du tableau général à mettre à jour', null]]]],
    ['JEUX', 'B3', null, 45, null],
  ],
  [
    ['ASC-TRI', null, 'ASC-01', 25, [66, 'conforme', []]],
    ['ELEC-BT', 'B1', null, 6, [1820, 'conforme', []]],
  ],
];

/** Suit les contrôles de démonstration qui manquent (même type, même cible) ; remet en route ceux du retrait. Rend leur nombre. */
function seedControles(db, entite, modele) {
  db.prepare("UPDATE controles SET is_active = 1, motif_desactivation = NULL, updated_at = datetime('now') WHERE entite_id = ? AND is_demo = 1 AND is_active = 0 AND motif_desactivation = ?")
    .run(entite.id, MOTIF_RETRAIT);
  require('./services/types-controle').seedEntite(entite.id, db);
  const { dans, auteur } = reperes(db, entite);
  let n = 0;
  for (const [code, lieuRel, eqRel, decalage, passage] of modele) {
    const cible = cibleDemo(db, entite, lieuRel, eqRel);
    const type = db.prepare('SELECT id FROM types_controle WHERE entite_id = ? AND code = ? AND is_active = 1').get(entite.id, code);
    if (!cible || !type) continue;
    if (db.prepare('SELECT 1 FROM controles WHERE type_id = ? AND lieu_id = ? AND equipement_id IS ?').get(type.id, cible.lieuId, cible.equipementId)) continue;
    const max = db.prepare('SELECT MAX(CAST(substr(reference, 4) AS INTEGER)) AS n FROM controles WHERE entite_id = ?').get(entite.id).n || 0;
    const id = db.prepare(`INSERT INTO controles (entite_id, reference, type_id, lieu_id, equipement_id, prochaine_echeance, is_demo, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`)
      .run(entite.id, `CR-${String(max + 1).padStart(4, '0')}`, type.id, cible.lieuId, cible.equipementId, dans(decalage), auteur, auteur).lastInsertRowid;
    if (passage) {
      const [ilYA, resultat, remarques] = passage;
      const version = db.prepare('SELECT id FROM types_controle_versions WHERE type_id = ? ORDER BY numero LIMIT 1').get(type.id);
      const p = db.prepare(`INSERT INTO controle_passages (controle_id, entite_id, version_id, date_controle, organisme, resultat, commentaire, prochaine_echeance, echeance_avant, created_by)
        VALUES (?, ?, ?, ?, 'Organisme fictif (démo)', ?, 'Passage de démonstration, sans rapport réel.', ?, ?, ?)`)
        .run(id, entite.id, version ? version.id : null, dans(-ilYA), resultat, dans(decalage), dans(-ilYA), auteur).lastInsertRowid;
      remarques.forEach(([texte, delai], i) => db.prepare('INSERT INTO controle_remarques (passage_id, entite_id, ordre, texte, delai_le, updated_by) VALUES (?, ?, ?, ?, ?, ?)')
        .run(p, entite.id, i + 1, texte, delai === null ? null : dans(delai), auteur));
    }
    n += 1;
  }
  return n;
}

/**
 * Salles de démonstration (0.27.0) : une salle par local « salle de réunion » ou « classe » de démonstration qui n'en a
 * pas ; la première de l'entité confirmée tout de suite ; la salle des fêtes (0.32.0) a ses propres capacités.
 */
function seedSalles(db, e) {
  let n = 0;
  const valeur = (liste, code) => db.prepare('SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = ? AND code = ? AND is_active = 1').get(e.id, liste, code)?.id;
  const locaux = db.prepare(`SELECT l.id, l.code FROM lieux l JOIN listes_valeurs t ON t.id = l.type_id
    WHERE l.entite_id = ? AND l.is_demo = 1 AND l.is_active = 1 AND l.nature = 'local' AND t.code IN ('salle_reunion', 'classe')
      AND NOT EXISTS (SELECT 1 FROM salles s WHERE s.lieu_id = l.id) ORDER BY l.code`).all(e.id);
  const dejaDemo = db.prepare('SELECT COUNT(*) AS n FROM salles WHERE entite_id = ? AND is_demo = 1').get(e.id).n;
  const horaire = db.prepare('SELECT jour, debut, fin FROM horaires WHERE entite_id = ? AND debut IS NOT NULL AND fin IS NOT NULL ORDER BY jour').all(e.id);
  locaux.forEach((l, i) => {
    const fetes = l.code.endsWith('-B1-L05');
    const immediate = !fetes && dejaDemo + i === 0;
    const id = db.prepare(`INSERT INTO salles (entite_id, lieu_id, mode_confirmation, pmr, regles_fr, regles_nl, prevenance_min_h, annulation_delai_h, is_demo)
      VALUES (?, ?, ?, ?, ?, ?, ?, 24, 1)`).run(e.id, l.id, immediate ? 'immediate' : 'validation', immediate || fetes ? 1 : 0,
      'Laissez la salle rangée et fermez les fenêtres (démo).', 'Laat de zaal opgeruimd achter en sluit de ramen (demo).', immediate ? 2 : 24).lastInsertRowid;
    const capacites = fetes ? [['theatre', 80], ['banquet', 64], ['debout', 120]]
      : [['reunion', immediate ? 20 : 12], ['theatre', immediate ? 40 : 0], ['classe', immediate ? 0 : 10]];
    for (const [code, c] of capacites) {
      const v = valeur('configuration_salle', code);
      if (v && c) db.prepare('INSERT INTO salle_capacites (salle_id, configuration_id, capacite) VALUES (?, ?, ?)').run(id, v, c);
    }
    for (const code of fetes ? ['ecran', 'sono', 'cuisine', 'wifi'] : immediate ? ['ecran', 'visio', 'wifi'] : ['tableau', 'wifi']) {
      const v = valeur('equipement_salle', code);
      if (v) db.prepare('INSERT INTO salle_equipements (salle_id, valeur_id) VALUES (?, ?)').run(id, v);
    }
    for (const h of horaire) db.prepare('INSERT INTO salle_horaires (salle_id, jour, debut, fin) VALUES (?, ?, ?, ?)').run(id, h.jour, h.debut, h.fin);
    n += 1;
  });
  return n;
}

/** Mise en place de démonstration (0.32.0) : consigne FR et NL, plan fictif (fichier de src/demo/plans), par configuration. */
const MISE_EN_PLACE = {
  reunion: ['Tables en U, une chaise par place ; table du président face à la porte ; écran au milieu du U (démo).',
    'Tafels in U-vorm, één stoel per plaats; tafel van de voorzitter tegenover de deur; scherm in het midden van de U (demo).', 'plan-reunion-u.png'],
  theatre: ['Chaises seules, en rangs de chaque côté d’une allée centrale ; écran devant si demandé (démo).',
    'Alleen stoelen, in rijen aan weerszijden van een middengang; scherm vooraan indien gevraagd (demo).', 'plan-theatre.png'],
  banquet: ['Tables rondes de huit, une allée libre vers la porte (démo).', 'Ronde tafels van acht, een vrije doorgang naar de deur (demo).', 'plan-banquet.png'],
  debout: ['Mange-debout le long des murs, centre de la salle libre (démo).', 'Statafels langs de muren, midden van de zaal vrij (demo).', null],
  classe: ['Tables face au tableau, deux chaises par table (démo).', 'Tafels naar het bord gericht, twee stoelen per tafel (demo).', null],
};
const PLANS_DEMO = path.join(__dirname, 'demo', 'plans');

/** Rend le nombre de salles de démonstration complétées (consigne, plan ou éléments ajoutés). */
function seedMiseEnPlace(db, e) {
  let n = 0;
  const valeur = (liste, code) => db.prepare('SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = ? AND code = ? AND is_active = 1').get(e.id, liste, code)?.id;
  const salles = db.prepare(`SELECT s.id, s.mode_confirmation, l.code FROM salles s JOIN lieux l ON l.id = s.lieu_id
    WHERE s.entite_id = ? AND s.is_demo = 1 AND s.is_active = 1 ORDER BY s.id`).all(e.id);
  for (const s of salles) {
    // 0.33.0 : les salles de la démo (SALLES_DEMO) ont leur propre mise en place (seedSallesDemo), jamais complétée ici.
    if (SALLES_DEMO[s.code.slice(e.code.length + 1)]) continue;
    let touchee = false;
    const capacites = db.prepare(`SELECT c.configuration_id, c.consigne_fr, v.code FROM salle_capacites c JOIN listes_valeurs v ON v.id = c.configuration_id
      WHERE c.salle_id = ?`).all(s.id);
    for (const c of capacites) {
      const m = MISE_EN_PLACE[c.code];
      if (!m) continue;
      if (!c.consigne_fr) {
        db.prepare('UPDATE salle_capacites SET consigne_fr = ?, consigne_nl = ? WHERE salle_id = ? AND configuration_id = ?').run(m[0], m[1], s.id, c.configuration_id);
        touchee = true;
      }
      const source = m[2] ? path.join(PLANS_DEMO, m[2]) : null;
      if (source && fs.existsSync(source) && !db.prepare('SELECT 1 FROM salle_plans WHERE salle_id = ? AND configuration_id = ?').get(s.id, c.configuration_id)) {
        fs.mkdirSync(PHOTOS_DIR, { recursive: true });
        const nom = `${crypto.randomBytes(16).toString('hex')}.png`;
        const donnees = fs.readFileSync(source);
        fs.writeFileSync(path.join(PHOTOS_DIR, nom), donnees);
        db.prepare("INSERT INTO salle_plans (salle_id, configuration_id, fichier, type, octets, auteur_id) VALUES (?, ?, ?, 'image/png', ?, NULL)")
          .run(s.id, c.configuration_id, nom, donnees.length);
        touchee = true;
      }
    }
    if (!db.prepare('SELECT 1 FROM salle_installations WHERE salle_id = ?').get(s.id)) {
      // 0.33.0 : écran et projecteur relèvent du service informatique, jamais des ouvriers.
      const codes = s.code.endsWith('-B1-L05') ? ['sono', 'micro'] : s.mode_confirmation === 'immediate' ? ['micro', 'pupitre'] : ['micro'];
      for (const code of codes) {
        const v = valeur('installation_salle', code);
        if (v) { db.prepare('INSERT INTO salle_installations (salle_id, valeur_id) VALUES (?, ?)').run(s.id, v); touchee = true; }
      }
    }
    if (touchee) n += 1;
  }
  return n;
}

/* ---------- 0.33.0 (« démo », point 2) : vraies salles de l'administration communale, plans fictifs. ---------- */

/** Configurations ajoutées à la liste « configuration_salle » de l'entité si elles manquent : [code, FR, NL]. */
const CONFIGURATIONS_DEMO = [
  ['u12', 'U de 12 personnes', 'U-opstelling, 12 personen'],
  ['u24', 'U de 24 personnes', 'U-opstelling, 24 personen'],
  ['mariage', 'Mariage (disposition fixe)', 'Huwelijk (vaste opstelling)'],
  ['fetes_theatre', 'Côté théâtre', 'Theaterkant'],
  ['fetes_bar', 'Côté bar', 'Barkant'],
  ['fetes_entiere', 'Salle entière', 'Volledige zaal'],
];
/** Noms livrés avant la 0.33.0 : un local qui les porte encore reçoit le nouveau nom ; un nom changé à l'écran reste. */
const RENOMMAGES = [
  ['B1-L02', 'Salle du conseil', 'Raadzaal'],
  ['B1-L05', 'Salle des fêtes (démo)', 'Feestzaal (demo)'],
];
/**
 * Salles de la démo, par code relatif du local : confirmation, accès PMR, configurations [code, capacité, consigne FR,
 * consigne NL, plan, durée d'installation en minutes (fictive, 0.33.0 point 3)], équipements, éléments à installer
 * (jamais l'écran ni le projecteur : service informatique).
 */
const SALLES_DEMO = {
  'B1-L02': { mode: 'validation', pmr: 1, equipements: ['wifi', 'sono'], installations: ['micro', 'pupitre'], capacites: [
    ['u12', 12, 'Tables en U pour 12 : six places au fond, président au centre, trois de chaque côté ; place libre au milieu du U pour l’écran du service informatique (démo).',
      'Tafels in U-vorm voor 12: zes plaatsen achteraan, voorzitter in het midden, drie aan elke kant; vrije plaats in het midden van de U voor het scherm van de informaticadienst (demo).', 'plan-conseil-u12.png', 45],
    ['u24', 24, 'Tables en U pour 24 : huit places au fond, président au centre, huit de chaque côté ; place libre au milieu du U pour l’écran du service informatique (démo).',
      'Tafels in U-vorm voor 24: acht plaatsen achteraan, voorzitter in het midden, acht aan elke kant; vrije plaats in het midden van de U voor het scherm van de informaticadienst (demo).', 'plan-conseil-u24.png', 75],
    ['theatre', 50, 'Chaises en rangs de chaque côté d’une allée centrale, face à la table du président (démo).',
      'Stoelen in rijen aan weerszijden van een middengang, naar de tafel van de voorzitter gericht (demo).', 'plan-theatre.png', 60],
    ['mariage', 40, 'Disposition fixe du mariage : table de l’officier de l’état civil, chaises des époux et des témoins, rangs du public de part et d’autre de l’allée. Ne pas modifier (démo).',
      'Vaste opstelling voor het huwelijk: tafel van de ambtenaar van de burgerlijke stand, stoelen van de echtgenoten en de getuigen, rijen voor het publiek aan weerszijden van de gang. Niet wijzigen (demo).', 'plan-conseil-mariage.png', 60],
  ] },
  'B1-L05': { mode: 'validation', pmr: 1, equipements: ['sono', 'cuisine', 'wifi', 'vestiaire'], installations: ['sono', 'micro', 'pupitre'], capacites: [
    ['fetes_theatre', 112, 'Côté théâtre : rangs de chaises face à la scène, allée centrale libre (démo).',
      'Theaterkant: rijen stoelen naar het podium gericht, middengang vrij (demo).', 'plan-fetes-theatre.png', 150],
    ['fetes_bar', 80, 'Côté bar : tables de huit face au bar, passage libre vers la porte (démo).',
      'Barkant: tafels van acht tegenover de bar, vrije doorgang naar de deur (demo).', 'plan-fetes-bar.png', 120],
    ['fetes_entiere', 160, 'Salle entière : tables de banquet de huit, scène au fond, passage libre vers la porte (démo).',
      'Volledige zaal: banketttafels van acht, podium achteraan, vrije doorgang naar de deur (demo).', 'plan-fetes-entiere.png', 180],
  ] },
  'B1-L06': { mode: 'immediate', pmr: 0, equipements: ['wifi', 'tableau'], installations: [], capacites: [
    ['reunion', 8, 'Une table de huit au centre, chaises autour (démo).', 'Eén tafel van acht in het midden, stoelen rondom (demo).', 'plan-opposition.png', 15],
  ] },
  'B1-L07': { mode: 'immediate', pmr: 1, equipements: ['wifi'], installations: [], capacites: [
    ['reunion', 6, 'Une table de six au centre, chaises autour (démo).', 'Eén tafel van zes in het midden, stoelen rondom (demo).', 'plan-accueil33.png', 15],
  ] },
};

/** Configurations de la démo dans la liste de l'entité (créées si elles manquent, jamais modifiées). */
function seedConfigurationsDemo(db, e) {
  CONFIGURATIONS_DEMO.forEach(([code, fr, nl], i) => {
    if (db.prepare("SELECT 1 FROM listes_valeurs WHERE entite_id = ? AND liste = 'configuration_salle' AND code = ?").get(e.id, code)) return;
    db.prepare("INSERT INTO listes_valeurs (entite_id, liste, code, libelle_fr, libelle_nl, ordre) VALUES (?, 'configuration_salle', ?, ?, ?, ?)")
      .run(e.id, code, fr, nl, 100 + i * 10);
  });
}

/** Écran et projecteur retirés des éléments à installer des salles de démonstration (service informatique). */
function retirerEcrans(db, e) {
  return db.prepare(`DELETE FROM salle_installations WHERE salle_id IN (SELECT id FROM salles WHERE entite_id = ? AND is_demo = 1)
    AND valeur_id IN (SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = 'installation_salle' AND code IN ('ecran', 'projecteur'))`).run(e.id, e.id).changes;
}

/** Salles de la démo (modèle « administration ») ; rend le nombre de salles remises dans la configuration de la démo. */
function seedSallesDemo(db, e) {
  seedConfigurationsDemo(db, e);
  for (const [rel, ancienFr, ancienNl] of RENOMMAGES) {
    const m = MODELES[0].find((x) => x[0] === rel);
    db.prepare("UPDATE lieux SET nom_fr = ?, nom_nl = ?, updated_at = datetime('now') WHERE entite_id = ? AND code = ? AND is_demo = 1 AND nom_fr = ? AND nom_nl = ?")
      .run(m[3], m[4], e.id, `${e.code}-${rel}`, ancienFr, ancienNl);
  }
  const valeur = (liste, code) => db.prepare('SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = ? AND code = ? AND is_active = 1').get(e.id, liste, code)?.id;
  const horaire = db.prepare('SELECT jour, debut, fin FROM horaires WHERE entite_id = ? AND debut IS NOT NULL AND fin IS NOT NULL ORDER BY jour').all(e.id);
  let n = 0;
  for (const [rel, cfg] of Object.entries(SALLES_DEMO)) {
    const lieu = db.prepare("SELECT id FROM lieux WHERE entite_id = ? AND code = ? AND is_demo = 1 AND is_active = 1 AND nature = 'local'").get(e.id, `${e.code}-${rel}`);
    if (!lieu) continue;
    let s = db.prepare('SELECT id, is_demo FROM salles WHERE lieu_id = ?').get(lieu.id);
    if (s && !s.is_demo) continue; // une salle créée à l'écran n'est jamais touchée
    if (!s) {
      s = { id: db.prepare(`INSERT INTO salles (entite_id, lieu_id, mode_confirmation, pmr, regles_fr, regles_nl, prevenance_min_h, annulation_delai_h, is_demo)
        VALUES (?, ?, ?, ?, ?, ?, 2, 24, 1)`).run(e.id, lieu.id, cfg.mode, cfg.pmr, 'Laissez la salle rangée et fermez les fenêtres (démo).',
        'Laat de zaal opgeruimd achter en sluit de ramen (demo).').lastInsertRowid };
      for (const h of horaire) db.prepare('INSERT INTO salle_horaires (salle_id, jour, debut, fin) VALUES (?, ?, ?, ?)').run(s.id, h.jour, h.debut, h.fin);
    } else {
      db.prepare("UPDATE salles SET mode_confirmation = ?, pmr = ?, is_active = 1, motif_desactivation = NULL, updated_at = datetime('now') WHERE id = ?").run(cfg.mode, cfg.pmr, s.id);
    }
    // Plans précédents effacés (fichiers compris), puis capacités, consignes et plans de la démo.
    for (const p of db.prepare('SELECT fichier FROM salle_plans WHERE salle_id = ?').all(s.id)) {
      try { fs.unlinkSync(path.join(PHOTOS_DIR, p.fichier)); } catch (err) { if (err.code !== 'ENOENT') throw err; }
    }
    db.prepare('DELETE FROM salle_plans WHERE salle_id = ?').run(s.id);
    db.prepare('DELETE FROM salle_capacites WHERE salle_id = ?').run(s.id);
    for (const [code, capacite, fr, nl, plan, duree] of cfg.capacites) {
      const v = valeur('configuration_salle', code);
      if (!v) continue;
      // 0.33.0 (point 4) : le mariage est une disposition fixe (aucun ajustement par le demandeur).
      db.prepare('INSERT INTO salle_capacites (salle_id, configuration_id, capacite, consigne_fr, consigne_nl, duree_installation_min, fixe) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(s.id, v, capacite, fr, nl, duree, code === 'mariage' ? 1 : 0);
      const source = path.join(PLANS_DEMO, plan);
      if (!fs.existsSync(source)) continue;
      fs.mkdirSync(PHOTOS_DIR, { recursive: true });
      const nom = `${crypto.randomBytes(16).toString('hex')}.png`;
      const donnees = fs.readFileSync(source);
      fs.writeFileSync(path.join(PHOTOS_DIR, nom), donnees);
      db.prepare("INSERT INTO salle_plans (salle_id, configuration_id, fichier, type, octets, auteur_id) VALUES (?, ?, ?, 'image/png', ?, NULL)").run(s.id, v, nom, donnees.length);
    }
    db.prepare('DELETE FROM salle_equipements WHERE salle_id = ?').run(s.id);
    for (const code of cfg.equipements) {
      const v = valeur('equipement_salle', code);
      if (v) db.prepare('INSERT INTO salle_equipements (salle_id, valeur_id) VALUES (?, ?)').run(s.id, v);
    }
    db.prepare('DELETE FROM salle_installations WHERE salle_id = ?').run(s.id);
    for (const code of cfg.installations) {
      const v = valeur('installation_salle', code);
      if (v) db.prepare('INSERT INTO salle_installations (salle_id, valeur_id) VALUES (?, ?)').run(s.id, v);
    }
    n += 1;
  }
  return n;
}

/** Crée les lieux du modèle qui manquent dans l'entité ; rend le nombre de lieux créés. */
function seedLieux(db, entite, modele) {
  let n = 0;
  const idOf = (rel) => {
    const r = db.prepare('SELECT id FROM lieux WHERE entite_id = ? AND code = ?').get(entite.id, `${entite.code}-${rel}`);
    return r ? r.id : null;
  };
  for (const [rel, nature, parentRel, nomFr, nomNl, typeCode] of modele) {
    if (idOf(rel)) continue;
    const type = typeCode ? db.prepare("SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = 'type_lieu' AND code = ?").get(entite.id, typeCode) : null;
    const adr = nature === 'site' || nature === 'batiment' ? ADRESSE : { adresse: null, code_postal: null, commune: null };
    db.prepare(`INSERT INTO lieux (entite_id, parent_id, nature, code, nom_fr, nom_nl, type_id, adresse, code_postal, commune, is_demo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`)
      .run(entite.id, parentRel ? idOf(parentRel) : null, nature, `${entite.code}-${rel}`, nomFr, nomNl, type ? type.id : null,
        adr.adresse, adr.code_postal, adr.commune);
    n += 1;
  }
  return n;
}

async function main() {
  if (process.env.DEMO_ALLOWED !== '1') fail('Refusé : DEMO_ALLOWED=1 absent. Les comptes de démonstration sont réservés à une installation d\'acceptance.');
  await initDb();
  const db = getDb();

  if (process.argv.includes('--retirer')) {
    const r = db.prepare("UPDATE users SET is_active = 0, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 1").run();
    db.prepare('DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE is_demo = 1)').run();
    const l = db.prepare("UPDATE lieux SET is_active = 0, motif_desactivation = ?, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 1")
      .run(MOTIF_RETRAIT);
    const sv = db.prepare("UPDATE services SET is_active = 0, motif_desactivation = ?, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 1")
      .run(MOTIF_RETRAIT);
    const eq = db.prepare("UPDATE equipes SET is_active = 0, motif_desactivation = ?, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 1")
      .run(MOTIF_RETRAIT);
    const pr = db.prepare("UPDATE prestataires SET is_active = 0, motif_desactivation = ?, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 1")
      .run(MOTIF_RETRAIT);
    const sa = db.prepare("UPDATE salles SET is_active = 0, motif_desactivation = ?, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 1")
      .run(MOTIF_RETRAIT);
    const ma = db.prepare("UPDATE materiel_articles SET is_active = 0, motif_desactivation = ?, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 1")
      .run(MOTIF_RETRAIT);
    // 0.35.0 : équipements de démonstration.
    const eqp = db.prepare("UPDATE equipements SET is_active = 0, motif_desactivation = ?, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 1")
      .run(MOTIF_RETRAIT);
    // 0.35.0 (point 6) : actions du plan pluriannuel de démonstration abandonnées (rien ne s'efface).
    const ppe = db.prepare("UPDATE plan_pluriannuel_actions SET etat = 'abandonnee', motif_abandon = ?, updated_at = datetime('now') WHERE is_demo = 1 AND etat <> 'abandonnee'")
      .run(MOTIF_RETRAIT);
    // 0.36.0 : plans préventifs de démonstration annulés (rien ne s'efface ; les fiches déjà créées suivent leur cours).
    const pp = db.prepare("UPDATE plans_preventifs SET etat = 'annule', motif_annulation = ?, updated_at = datetime('now') WHERE is_demo = 1 AND etat <> 'annule'")
      .run(MOTIF_RETRAIT);
    // 0.37.0 : compteurs hors service et contrôles retirés de l'échéancier (relevés et passages gardés).
    const cpt = db.prepare("UPDATE compteurs SET is_active = 0, motif_desactivation = ?, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 1")
      .run(MOTIF_RETRAIT);
    const ctl = db.prepare("UPDATE controles SET is_active = 0, motif_desactivation = ?, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 1")
      .run(MOTIF_RETRAIT);
    logAudit(null, 'demo.retrait', 'user', null, { comptes: r.changes, lieux: l.changes, services: sv.changes, equipes: eq.changes, prestataires: pr.changes,
      salles: sa.changes, materiel: ma.changes, equipements: eqp.changes, plan_pluriannuel: ppe.changes, plans_preventifs: pp.changes, compteurs: cpt.changes, controles: ctl.changes }, 'cli');
    saveNow();
    console.log(`[DEMO] ${r.changes} compte(s) et ${l.changes} lieu(x) de démonstration désactivé(s).`);
    return;
  }

  if (!db.prepare('SELECT COUNT(*) AS n FROM users').get().n) fail("Refusé : l'installation n'est pas faite. Créez d'abord l'administrateur dans le navigateur.");
  const entites = db.prepare('SELECT id, code FROM entites WHERE is_active = 1 ORDER BY code').all();
  if (!entites.length) fail('Refusé : aucune entité active.');

  // 0.35.0 (étape 27, point 2) : --equipements ajoute la chaufferie et les équipements de démonstration, sans comptes ni mot de passe nouveau.
  if (process.argv.includes('--equipements')) {
    let lieuxCrees = 0;
    let n = 0;
    let fiches = 0;
    let actions = 0;
    let plans = 0;
    let compteurs = 0;
    let controles = 0;
    db.transaction(() => {
      entites.forEach((e, i) => { lieuxCrees += seedLieux(db, e, MODELES[i % MODELES.length]); });
      entites.forEach((e, i) => { n += seedEquipements(db, e, EQUIPEMENTS[i % EQUIPEMENTS.length]); });
      entites.forEach((e, i) => { fiches += seedFichesBatiment(db, e, FICHES_BATIMENT[i % FICHES_BATIMENT.length]); });
      entites.forEach((e, i) => { actions += seedPlanPluriannuel(db, e, PLAN_PLURIANNUEL[i % PLAN_PLURIANNUEL.length]); });
      entites.forEach((e, i) => { compteurs += seedCompteurs(db, e, COMPTEURS[i % COMPTEURS.length]); });
      entites.forEach((e, i) => { plans += seedPlansPreventifs(db, e, PLANS_PREVENTIFS[i % PLANS_PREVENTIFS.length]); });
      entites.forEach((e, i) => { controles += seedControles(db, e, CONTROLES[i % CONTROLES.length]); });
      logAudit(null, 'demo.chargement', 'user', null, { lieux: lieuxCrees, equipements: n, fiches_batiment: fiches, plan_pluriannuel: actions, plans_preventifs: plans, compteurs, controles }, 'cli');
    })();
    saveNow();
    console.log(`[DEMO] ${lieuxCrees} lieu(x), ${n} équipement(s), ${fiches} fiche(s) de bâtiment, ${actions} action(s) du plan pluriannuel, ${plans} plan(s) préventif(s), ${compteurs} compteur(s) et ${controles} contrôle(s) réglementaire(s) de démonstration créé(s) ; les comptes et les mots de passe ne changent pas.`);
    return;
  }
  // 0.37.1 : --scenario remplace les mouvements par un jeu prêt à montrer, sans comptes ni mot de passe nouveau.
  if (process.argv.includes('--scenario')) {
    const scenario = require('./demo/scenario');
    const oubliees = scenario.nonRangees(db);
    if (oubliees.length) fail(`Refusé : table(s) non prévue(s) par le jeu de démonstration : ${oubliees.join(', ')}. Rien n'a changé.`);
    const manquants = entites.filter((e) => !db.prepare('SELECT 1 FROM users WHERE email = ? AND is_active = 1').get(`gestionnaire.${e.code.toLowerCase()}@${DOMAIN}`));
    if (manquants.length) fail(`Refusé : comptes de démonstration absents (${manquants.map((e) => e.code).join(', ')}). Lancez d'abord node src/demo.js. Rien n'a changé.`);
    if (scenario.dejaGarni(db) && !process.argv.includes('--remplacer')) {
      fail("Refusé : l'installation a déjà des demandes, des réservations ou des prêts. Faites une sauvegarde, puis ajoutez --remplacer : ils seront effacés. Rien n'a changé.");
    }
    const { fichiers, comptes } = scenario.vider(db);
    const r = scenario.charger(db, entites, () => db.transaction(() => {
      entites.forEach((e, i) => { seedLieux(db, e, MODELES[i % MODELES.length]); });
      entites.forEach((e, i) => { seedEquipements(db, e, EQUIPEMENTS[i % EQUIPEMENTS.length]); });
      entites.forEach((e, i) => { seedCompteurs(db, e, COMPTEURS[i % COMPTEURS.length]); });
      entites.forEach((e, i) => { seedPlansPreventifs(db, e, PLANS_PREVENTIFS[i % PLANS_PREVENTIFS.length]); });
      entites.forEach((e, i) => { seedControles(db, e, CONTROLES[i % CONTROLES.length]); });
    })());
    logAudit(null, 'demo.chargement', 'user', null, { scenario: 1, efface: comptes, demandes: r.demandes, reservations: r.reservations, prets: r.prets, refuses: r.erreurs.length }, 'cli');
    saveNow();
    const effaces = scenario.effacerFichiers(fichiers);
    scenario.effacerFichiers(r.fichiers);
    console.log(`[DEMO] Effacé : ${comptes.demandes} demande(s), ${comptes.reservations} réservation(s), ${comptes.prets} prêt(s), ${comptes.plans_preventifs} plan(s) préventif(s), `
      + `${comptes.compteurs} compteur(s), ${comptes.controles} contrôle(s) et ${effaces} fichier(s).`);
    console.log(`[DEMO] Créé : ${r.demandes} demande(s), ${r.reservations} réservation(s) et ${r.prets} prêt(s), datés autour d'aujourd'hui ; les comptes et les mots de passe ne changent pas.`);
    for (const e of r.erreurs) console.log(`[DEMO] Non créé : ${e}`);
    for (const [quoi, noms] of scenario.restes(db)) console.log(`[DEMO] Gardé, à revoir avant la démo : ${noms.length} ${quoi} hors démonstration (${noms.slice(0, 8).join(', ')}${noms.length > 8 ? '…' : ''}).`);
    return;
  }
  // 0.30.0 : --materiel ajoute le seul matériel de démonstration, sans comptes ni mot de passe nouveau.
  if (process.argv.includes('--materiel')) {
    let n = 0;
    db.transaction(() => {
      for (const e of entites) n += seedMateriel(db, e);
      logAudit(null, 'demo.chargement', 'user', null, { materiel: n }, 'cli');
    })();
    saveNow();
    console.log(`[DEMO] ${n} article(s) de matériel de démonstration créé(s) ; les comptes et les mots de passe ne changent pas.`);
    return;
  }
  // 0.32.0 : --mise-en-place ajoute la salle des fêtes et la mise en place des salles de démonstration, sans comptes ni mot de passe nouveau.
  if (process.argv.includes('--mise-en-place')) {
    let lieuxCrees = 0;
    let sallesCreees = 0;
    let completees = 0;
    db.transaction(() => {
      entites.forEach((e, i) => { lieuxCrees += seedLieux(db, e, MODELES[i % MODELES.length]); });
      for (const e of entites) sallesCreees += seedSalles(db, e);
      for (const e of entites) completees += seedMiseEnPlace(db, e);
      logAudit(null, 'demo.chargement', 'user', null, { lieux: lieuxCrees, salles: sallesCreees, mise_en_place: completees }, 'cli');
    })();
    saveNow();
    console.log(`[DEMO] ${lieuxCrees} lieu(x) et ${sallesCreees} salle(s) de démonstration créé(s) ; mise en place ajoutée à ${completees} salle(s) ; les comptes et les mots de passe ne changent pas.`);
    return;
  }

  // 0.33.0 : --salles met en place les salles de la démo (vraies salles, plans fictifs), sans comptes ni mot de passe nouveau.
  if (process.argv.includes('--salles')) {
    let lieuxCrees = 0;
    let sallesDemo = 0;
    let ecrans = 0;
    db.transaction(() => {
      entites.forEach((e, i) => { lieuxCrees += seedLieux(db, e, MODELES[i % MODELES.length]); });
      for (const e of entites) seedSalles(db, e);
      for (const e of entites) seedMiseEnPlace(db, e);
      for (const e of entites) ecrans += retirerEcrans(db, e);
      entites.forEach((e, i) => { if (i % MODELES.length === 0) sallesDemo += seedSallesDemo(db, e); });
      logAudit(null, 'demo.chargement', 'user', null, { lieux: lieuxCrees, salles_demo: sallesDemo, ecrans_retires: ecrans }, 'cli');
    })();
    saveNow();
    console.log(`[DEMO] ${lieuxCrees} lieu(x) créé(s) ; ${sallesDemo} salle(s) de la démo mise(s) en place (conseil, fêtes, Opposition, accueil du 33) ; `
      + `${ecrans} écran(s) ou projecteur(s) retiré(s) des éléments à installer ; les comptes et les mots de passe ne changent pas.`);
    return;
  }

  const password = crypto.randomBytes(12).toString('base64url');
  const hash = bcrypt.hashSync(password, 10);
  const label = (code) => ROLES.find((r) => r.code === code).label_fr;
  const created = [];
  let lieux = 0;
  let services = 0;
  let equipes = 0;
  let prestataires = 0;
  let salles = 0;
  let materiel = 0;

  db.transaction(() => {
    for (const e of entites) {
      for (const role of ENTITE_ROLES) {
        const email = `${role.replace(/_/g, '-')}.${e.code.toLowerCase()}@${DOMAIN}`;
        const id = upsertAccount(db, { email, first: 'Démo', last: `${label(role)} ${e.code}`, entiteId: e.id, hash });
        ensureRole(db, id, e.id, DEFAULT_ROLE);
        ensureRole(db, id, e.id, role);
        created.push(email);
      }
    }
    const multi = `multi-entites@${DOMAIN}`;
    const id = upsertAccount(db, { email: multi, first: 'Démo', last: 'Plusieurs entités', entiteId: entites[0].id, hash });
    for (const e of entites) {
      ensureRole(db, id, e.id, DEFAULT_ROLE);
      ensureRole(db, id, e.id, 'gestionnaire');
    }
    created.push(multi);
    // Lieux retirés par --retirer : réactivés ; un lieu désactivé à l'écran pour un autre motif reste désactivé.
    db.prepare("UPDATE lieux SET is_active = 1, motif_desactivation = NULL, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 0 AND motif_desactivation = ?")
      .run(MOTIF_RETRAIT);
    entites.forEach((e, i) => { lieux += seedLieux(db, e, MODELES[i % MODELES.length]); });
    // 0.35.0 (étape 27, point 2) : équipements de démonstration.
    entites.forEach((e, i) => { seedEquipements(db, e, EQUIPEMENTS[i % EQUIPEMENTS.length]); });
    // Service de démonstration (0.16.0) : créé s'il manque, réactivé s'il a été retiré par --retirer.
    db.prepare("UPDATE services SET is_active = 1, motif_desactivation = NULL, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 0 AND motif_desactivation = ?")
      .run(MOTIF_RETRAIT);
    for (const e of entites) {
      const code = `${e.code}-DEMO`;
      const compte = (role) => db.prepare('SELECT id FROM users WHERE email = ?').get(`${role}.${e.code.toLowerCase()}@${DOMAIN}`).id;
      let sv = db.prepare('SELECT id FROM services WHERE entite_id = ? AND code = ?').get(e.id, code);
      if (!sv) {
        const r = db.prepare(`INSERT INTO services (entite_id, code, nom_fr, nom_nl, valideur_id, ordre, is_demo) VALUES (?, ?, ?, ?, ?, 10, 1)`)
          .run(e.id, code, 'Secrétariat (démo)', 'Secretariaat (demo)', compte('valideur'));
        sv = { id: r.lastInsertRowid };
        services += 1;
      }
      db.prepare('UPDATE users SET service_id = ? WHERE id = ? AND service_id IS NULL').run(sv.id, compte('agent'));
    }
    // Équipes (0.19.0) : deux ouvriers de plus, deux équipes, profils des ouvriers ; équipes retirées par --retirer réactivées.
    db.prepare("UPDATE equipes SET is_active = 1, motif_desactivation = NULL, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 0 AND motif_desactivation = ?")
      .run(MOTIF_RETRAIT);
    for (const e of entites) {
      listes.seedEntite(e.id);
      const bas = e.code.toLowerCase();
      for (const n of [2, 3]) {
        const email = `ouvrier-${n}.${bas}@${DOMAIN}`;
        const id = upsertAccount(db, { email, first: 'Démo', last: `Ouvrier ${n} ${e.code}`, entiteId: e.id, hash });
        ensureRole(db, id, e.id, DEFAULT_ROLE);
        ensureRole(db, id, e.id, 'ouvrier');
        created.push(email);
      }
      const compte = (nom) => db.prepare('SELECT id FROM users WHERE email = ?').get(`${nom}.${bas}@${DOMAIN}`).id;
      const valeur = (liste, code) => db.prepare('SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = ? AND code = ? AND is_active = 1')
        .get(e.id, liste, code)?.id;
      const EQUIPES = [
        { code: `${e.code}-BAT`, nom_fr: 'Bâtiment (démo)', nom_nl: 'Gebouwen (demo)', chef: 'chef-equipe', membres: ['ouvrier', 'ouvrier-2'], horaire: [], ordre: 10 },
        { code: `${e.code}-PROP`, nom_fr: 'Propreté du week-end (démo)', nom_nl: 'Netheid in het weekend (demo)', chef: null, membres: ['ouvrier-3'],
          horaire: [[6, '07:00', '13:00'], [7, '07:00', '13:00']], ordre: 20 },
      ];
      for (const q of EQUIPES) {
        if (db.prepare('SELECT 1 FROM equipes WHERE entite_id = ? AND code = ?').get(e.id, q.code)) continue;
        const id = db.prepare('INSERT INTO equipes (entite_id, code, nom_fr, nom_nl, chef_id, ordre, is_demo) VALUES (?, ?, ?, ?, ?, ?, 1)')
          .run(e.id, q.code, q.nom_fr, q.nom_nl, q.chef ? compte(q.chef) : null, q.ordre).lastInsertRowid;
        for (const m of q.membres) db.prepare('INSERT INTO equipe_membres (equipe_id, user_id) VALUES (?, ?)').run(id, compte(m));
        for (const [jour, debut, fin] of q.horaire) db.prepare('INSERT INTO equipe_horaires (equipe_id, jour, debut, fin) VALUES (?, ?, ?, ?)').run(id, jour, debut, fin);
        equipes += 1;
      }
      const PROFILS = [['ouvrier', 'electricite', ['ba4']], ['ouvrier-2', 'plomberie', ['vca']], ['ouvrier-3', 'proprete', ['permis_c']],
        ['chef-equipe', 'polyvalent', ['vca', 'hauteur']]];
      for (const [nom, corps, comps] of PROFILS) {
        const uid = compte(nom);
        if (db.prepare('SELECT 1 FROM ouvrier_profils WHERE user_id = ? AND entite_id = ?').get(uid, e.id)) continue;
        db.prepare('INSERT INTO ouvrier_profils (user_id, entite_id, corps_metier_id) VALUES (?, ?, ?)').run(uid, e.id, valeur('corps_metier', corps) ?? null);
        for (const c of comps) {
          const v = valeur('competence', c);
          if (v) db.prepare('INSERT OR IGNORE INTO ouvrier_competences (user_id, entite_id, valeur_id) VALUES (?, ?, ?)').run(uid, e.id, v);
        }
      }
    }
    // Prestataires (0.19.0, point 3) : réactivés s'ils ont été retirés par --retirer ; créés s'ils manquent.
    db.prepare("UPDATE prestataires SET is_active = 1, motif_desactivation = NULL, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 0 AND motif_desactivation = ?")
      .run(MOTIF_RETRAIT);
    const PRESTATAIRES = [
      { nom: 'Chauffagiste fictif (démo)', langue: 'fr', contact: 'Claire Fictive', ref: 'Contrat d’entretien des chaudières (démo)', corps: ['chauffage', 'plomberie'] },
      { nom: 'Fictieve elektriciens (demo)', langue: 'nl', contact: 'Jan Fictief', ref: 'Raamovereenkomst elektriciteit (demo)', corps: ['electricite'] },
    ];
    for (const e of entites) {
      for (const p of PRESTATAIRES) {
        if (db.prepare('SELECT 1 FROM prestataires WHERE entite_id = ? AND nom = ?').get(e.id, p.nom)) continue;
        const courriel = `${p.langue === 'nl' ? 'elektriciens' : 'chauffagiste'}.${e.code.toLowerCase()}@${DOMAIN}`;
        const id = db.prepare(`INSERT INTO prestataires (entite_id, nom, langue, contact_nom, telephone, courriel, adresse, code_postal, commune, reference_marche, is_demo)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`).run(e.id, p.nom, p.langue, p.contact, '02 000 00 00', courriel, ADRESSE.adresse, ADRESSE.code_postal,
          ADRESSE.commune, p.ref).lastInsertRowid;
        for (const c of p.corps) {
          const v = db.prepare("SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = 'corps_metier' AND code = ? AND is_active = 1").get(e.id, c);
          if (v) db.prepare('INSERT INTO prestataire_corps (prestataire_id, valeur_id) VALUES (?, ?)').run(id, v.id);
        }
        prestataires += 1;
      }
    }
    // Salles (0.27.0) : réactivées si retirées par --retirer ; une salle par local « salle de réunion » ou « classe » de démonstration qui n'en a pas.
    db.prepare("UPDATE salles SET is_active = 1, motif_desactivation = NULL, updated_at = datetime('now') WHERE is_demo = 1 AND is_active = 0 AND motif_desactivation = ?")
      .run(MOTIF_RETRAIT);
    for (const e of entites) salles += seedSalles(db, e);
    // 0.32.0 : mise en place des salles de démonstration ; 0.33.0 : salles de la démo, écrans au service informatique.
    for (const e of entites) seedMiseEnPlace(db, e);
    for (const e of entites) retirerEcrans(db, e);
    // 0.35.0 (étape 27, point 3) : fiches des bâtiments ; valideur.<entité> responsable du premier (« Mon bâtiment »).
    entites.forEach((e, i) => { seedFichesBatiment(db, e, FICHES_BATIMENT[i % FICHES_BATIMENT.length]); });
    // 0.35.0 (étape 27, point 6) : plan pluriannuel des bâtiments de démonstration.
    entites.forEach((e, i) => { seedPlanPluriannuel(db, e, PLAN_PLURIANNUEL[i % PLAN_PLURIANNUEL.length]); });
    // 0.36.0 (étapes 28 et 29) : plans préventifs de démonstration (après les prestataires).
    // 0.37.0 (étapes 30 et 31) : compteurs (avant les plans, dont un suit un compteur d'heures) et contrôles réglementaires.
    entites.forEach((e, i) => { seedCompteurs(db, e, COMPTEURS[i % COMPTEURS.length]); });
    entites.forEach((e, i) => { seedControles(db, e, CONTROLES[i % CONTROLES.length]); });
    entites.forEach((e, i) => { seedPlansPreventifs(db, e, PLANS_PREVENTIFS[i % PLANS_PREVENTIFS.length]); });
    entites.forEach((e, i) => { if (i % MODELES.length === 0) seedSallesDemo(db, e); });
    // Matériel (0.30.0) : articles de démonstration qui manquent.
    for (const e of entites) materiel += seedMateriel(db, e);
    logAudit(null, 'demo.chargement', 'user', null, { comptes: created.length, lieux, services, equipes, prestataires, salles, materiel }, 'cli');
  })();
  saveNow();

  console.log(`[DEMO] ${created.length} comptes de démonstration prêts.`);
  for (const email of created) console.log(`  ${email}`);
  console.log(`[DEMO] ${lieux} lieu(x) de démonstration créé(s) ; les lieux déjà présents sont gardés tels quels.`);
  console.log(`[DEMO] ${services} service(s) de démonstration créé(s) (valideur : valideur.<entité>, membre : agent.<entité>).`);
  console.log(`[DEMO] ${equipes} équipe(s) de démonstration créée(s) (Bâtiment, et Propreté du week-end le samedi et le dimanche).`);
  console.log(`[DEMO] ${prestataires} prestataire(s) de démonstration créé(s), sans numéro d'entreprise.`);
  console.log(`[DEMO] ${salles} salle(s) de démonstration créée(s) (la première confirmée tout de suite, les autres à valider).`);
  console.log(`[DEMO] ${materiel} article(s) de matériel de démonstration créé(s) (chaises, tables, tonnelles, barrières, podium, sono).`);
  console.log(`[DEMO] Mot de passe commun, affiché une seule fois : ${password}`);
  console.log('[DEMO] Relancer la commande donne un nouveau mot de passe ; --retirer désactive ces comptes et ces lieux.');
}

// 0.35.0 (point 3) : sortie explicite une fois le travail fait et la base enregistrée. Sous Node 20, la commande est restée
// figée à sa sortie naturelle 2 fois sur ~500 lancements (travail fini, 0 % de processeur) ; sur Linux, la sortie vers un
// terminal, un tube ou un fichier est synchrone : rien de ce qui est affiché n'est perdu.
main().then(() => process.exit(0)).catch((e) => { console.error('[DEMO] Échec :', e.message); process.exit(1); });
