/**
 * Contrôle des téléphones (0.13.0, point 1 ; DV-102 : tout doit marcher sur iPhone et Android).
 * Parcourt chaque écran du menu en FR et en NL aux largeurs des téléphones courants et signale : défilement
 * horizontal, texte qui sort de l'écran, champ en moins de 16 px (l'iPhone agrandirait la page), en-tête trop large,
 * erreur de la console et appel refusé de l'API. Lecture seule, sauf la langue de la personne, remise à la fin.
 * À lancer sur un poste avec navigateur, contre une installation d'acceptance garnie des données de démonstration :
 *   npx playwright install chromium   (une fois)
 *   MOBILE_BASE_URL=https://… MOBILE_USER=… MOBILE_PASSWORD=… npm run mobile:check
 * MOBILE_CHROMIUM : chemin d'un Chromium déjà installé (facultatif). Code de sortie 1 si un défaut est trouvé.
 * 0.14.0 (point 7) : ouvre aussi la fiche (volet latéral) d'une demande de la personne et d'une demande de l'entité, si
 * elles existent, et signale un volet plus large que l'écran (un tableau qui déborde sans faire défiler la page).
 * 0.15.0 (point 6) : parmi les demandes lues, ouvre celles dont le fil est le plus garni (messages, note interne avec
 * mention, pièce jointe) ; le volet du service est mesuré une seconde fois en « Note interne au service », avec les
 * champs « Prévenir un collègue » et le fil complet (défaut de la 0.15.0 vu à la main : étiquette de mention plus large
 * que le volet de 3 px à 360 px) ; signale aussi un contenu plus large que sa bulle de message.
 * 0.16.0 (point 7) : écrans nouveaux du service technique (encoder une demande reçue, colonnes par état et bouton
 * « Déplacer », formulaires « Regrouper » et « Découper » d'une demande « À qualifier ») et deux comptes de plus,
 * facultatifs, pour les écrans que le service technique ne voit pas :
 *   MOBILE_VALIDEUR_USER (chef de service : « Demandes à valider », la fiche et le refus avec motif) ;
 *   MOBILE_ADMIN_USER (administrateur : « Services et valideurs » et sa fiche, le volet des rôles et du service d'une
 *   personne) ; mot de passe : MOBILE_VALIDEUR_PASSWORD et MOBILE_ADMIN_PASSWORD, sinon MOBILE_PASSWORD.
 * Un compte absent est signalé « non contrôlé » à la fin. Les formulaires sont ouverts, jamais envoyés.
 * 0.16.1 (méthode convenue le 14/11/2026, après la recette de la 0.16.0) :
 *   - moteur WebKit en plus de Chromium : celui de Safari et d'Edge sur iPhone, à 320 et 390 px ; Chromium garde les quatre
 *     largeurs (Android). MOBILE_MOTEURS=chromium ou =webkit pour n'en jouer qu'un (les deux par défaut) ;
 *     `npx playwright install webkit` une fois ;
 *   - image qui ne s'affiche pas (photo, vignette, capture) signalée ;
 *   - MOBILE_PARCOURS=1 : parcours complets au doigt sur chaque moteur (mobile-check/parcours.mjs), qui ÉCRIVENT dans la
 *     base : refusés hors d'une copie locale (localhost) ; compte de plus MOBILE_AGENT_USER (agent du service du chef).
 *     MOBILE_ECRANS=0 : parcours seuls, sans le tour des écrans.
 * 0.18.0 (point 0) : chaque ouverture d'écran attend la fin du chargement (ouvrir() et charge() de parcours.mjs).
 * 0.18.0 (point 1) : fenêtre de la recherche globale ouverte avec des résultats (service technique et chef de service) :
 *   47 écrans avec les trois comptes.
 * 0.18.0 (point 3) : assistant ouvert avec une réponse de suivi (service technique) : 48 écrans.
 * 0.18.0 (point 4) : visite guidée à sa dernière étape (service technique) : 49 écrans ; ouverture automatique coupée.
 * 0.19.0 (point 2) : Équipes (liste, fiche d'une équipe à horaire propre, onglet Ouvriers et fiche d'un ouvrier) : 53 écrans.
 * 0.19.0 (point 3) : onglet Prestataires et fiche d'un prestataire : 55 écrans.
 * 0.19.0 (point 4) : formulaire de qualification d'une demande « À qualifier » et fiche d'une catégorie : 57 écrans.
 * 0.19.0 (point 1) : un écran qui renvoie ailleurs (compte sans le droit) est un défaut, jamais mesuré à la place de
 *   l'écran voulu. Compte du service technique (MOBILE_USER) : administrateur avec le rôle de responsable dans l'entité,
 *   comme pour les captures de l'aide (écrans du responsable et de l'administrateur compris).
 * 0.19.0 (point 0) : chaque étape de la visite est mesurée (marges du panneau, pied sur une ligne, boutons dans le panneau),
 *   sur les six appareils, dont 320 et 390 px dans WebKit.
 * 0.20.0 (point 0, DV-159) : écran « visite et menu » (cadre et titre de la visite, menu touché pendant la visite) : 58 écrans.
 * 0.20.0 (point 5) : tâches d'une fiche, formulaire d'affectation avec les ouvriers proposés et le calendrier ouvert (le
 *   panneau du calendrier doit tenir dans l'écran), liste filtrée par équipe avec la liste « Équipe » ouverte : 61 écrans.
 * 0.21.0 (étape 17) : fenêtre « Terminer » des heures d'une tâche, formulaire d'absence d'un ouvrier, planning, ses
 *   fenêtres « Déplacer » (première période qui montre une tâche) et « Planifier » (tâche sans date) : 66 écrans.
 * 0.21.5 (E-57) : tablette (768 px) et écran de bureau (1280 px) dans Chromium, mêmes écrans et mêmes contrôles (sauf la
 *   règle des 16 px, propre aux téléphones) ; MOBILE_LARGEURS=768,1280 pour ne jouer que certaines largeurs.
 * 0.22.0 (étape 18, point 8) : compte facultatif MOBILE_OUVRIER_USER (ouvrier ; mot de passe MOBILE_OUVRIER_PASSWORD, sinon
 *   MOBILE_PASSWORD) : accueil de l'ouvrier, « Ma journée » (trois onglets), fiche d'une intervention lue par l'API
 *   (GET /api/taches, la plus garnie : boutons, accès et clé, photos), bloc des photos amené à l'écran, fenêtre « Corriger
 *   les heures » ou « Je l'ai déjà faite » ouverte (rien n'est envoyé), « Mon téléphone » et documents de référence ;
 *   service technique : documents de référence, fenêtre d'un document ouverte, « Mon téléphone » (rien n'est envoyé).
 * 0.23.0 (étape 19, point 5) : ouvrier, fenêtres « Mettre en attente » et « Faire signer » ouvertes (rien n'est envoyé) ;
 *   la tâche choisie préfère une tâche ouverte dont la catégorie exige la signature.
 * 0.25.0 (étape 21 A, point 3) : « Mes notifications » (service technique et ouvrier) ; demande « Confiée à une entreprise
 *   extérieure » : bloc « Prestation » et fenêtre « Envoyer au prestataire » (jamais envoyée) ; les gardes se mesurent avec
 *   le planning ; une demande dont une tâche est confiée à un prestataire n'est jamais prise pour « Terminer ».
 * 0.24.0 (étape 20, point 3) : ouvrier, « Ma journée » rouverte en mode avion (journée gardée sur l'appareil, bandeau
 *   « Pas de réseau ») et bandeau « À envoyer » avec son détail ouvert, sur une action fictive marquée « refusée » posée dans
 *   la base du navigateur (une action refusée n'est jamais envoyée : rien n'est écrit au serveur) ; le réseau est rendu et
 *   l'action fictive retirée avant l'écran suivant. Les erreurs de la console dues à l'absence de réseau ne comptent pas
 *   pendant ces deux écrans. Demande le service worker : contre une adresse dont le certificat n'est pas reconnu par le
 *   navigateur, ces deux écrans sont signalés en défaut (l'application ne s'ouvre pas sans réseau).
 * 0.17.0 (point 7) : volet de la cloche ouvert (service technique et chef de service), onglet Courriel de Paramètres et
 *   fiche d'un modèle de courriel avec son aperçu (administrateur) : 45 écrans avec les trois comptes.
 * 0.26.0 (étape 21 B, point 3) : onglet « Demandes fréquentes » ; deux demandes cochées, barre des actions groupées et
 *   fenêtre « Affecter » ouverte ; fenêtre « Créer une fiche fille » ; fenêtre de la tournée du premier bâtiment (rien
 *   n'est envoyé).
 * 0.29.0 (étape 24, point 4) : fermetures des salles (liste et formulaire ouvert), « Clés et badges » (remises, inventaire,
 *   formulaire d'ajout ouvert) et fenêtre « Remettre une clé » ouverte depuis une réservation (rien n'est envoyé).
 * 0.30.0 (étape 25, point 4) : « Matériel » (catalogue, fiche d'un article avec ses 14 jours, formulaire d'ajout ouvert,
 *   demande de prêt ouverte, vue « Hors service ») et « Prêts » (liste, fiche, fenêtre « Accorder » ouverte depuis
 *   « À valider ») ; rien n'est envoyé.
 * 0.35.0 (étape 27) : « Équipements » et « Plan pluriannuel d'entretien » (service technique), « Mon bâtiment » (chef de
 *   service, responsable du premier bâtiment dans la démonstration).
 * 0.36.0 (étapes 28 et 29) : « Préventif » (liste, fiche d'un plan, assistant « Nouveau plan » ouvert à sa première étape),
 *   « Calendrier préventif » (service technique) ; ouvrier : fiche d'une intervention préventive, liste de contrôle
 *   comprise (« tacheControles » : une tâche de l'ouvrier qui a une liste ; rien n'est envoyé).
 * 0.37.0 (étape 30) : « Contrôles réglementaires » (trois onglets, fiche, « Suivre un contrôle » et « Enregistrer un contrôle
 *   fait » ouverts), « Types de contrôle » (liste, fiche, « Nouvelle version » ouverte) ; rien n'est envoyé.
 */

import { chromium, webkit, devices } from '@playwright/test';
import { parcours, hoteLocal, charge, ouvrir } from './parcours.mjs';

const B = (process.env.MOBILE_BASE_URL || 'https://localhost:18443').replace(/\/$/, '');
const USER = process.env.MOBILE_USER;
const PASSWORD = process.env.MOBILE_PASSWORD;
if (!USER || !PASSWORD) { console.error('MOBILE_USER et MOBILE_PASSWORD sont requis.'); process.exit(2); }

const ROUTES = ['/', '/demandes/nouvelle', '/demandes', '/demandes-entite', '/patrimoine', '/listes',
  '/referentiel', '/referentiel?onglet=priorites', '/referentiel?onglet=calendrier', '/referentiel?onglet=simulateur', '/referentiel?onglet=etats', '/referentiel?onglet=modeles',
  '/patrimoine?photo=sans', '/reglages-entite', '/entites', '/users', '/parametres', '/parametres?onglet=modules', '/parametres?onglet=connexion',
  '/parametres?onglet=tickets', '/journal', '/tickets', '/help', '/help?fiche=journal', '/accessibility',
  // 0.16.0 : encodage, colonnes par état, « Déplacer » (le formulaire du passage s'ouvre, rien n'est envoyé).
  '/demandes/encoder', '/demandes-entite?affichage=colonnes', '/demandes-entite?affichage=colonnes#deplacer',
  // 0.19.0 (étape 15) : équipes, fiche d'une équipe à horaire propre (jours et heures), ouvriers et fiche d'un ouvrier.
  '/equipes', '/equipes#equipe', '/equipes?onglet=ouvriers', '/equipes?onglet=ouvriers#ouvrier',
  // 0.19.0 (point 3) : prestataires externes et fiche d'un prestataire.
  '/equipes?onglet=prestataires', '/equipes?onglet=prestataires#prestataire',
  // 0.21.0 (étape 17) : absences d'un ouvrier (formulaire ouvert), planning, « Déplacer » et « Planifier » (fenêtre ouverte,
  // rien n'est envoyé).
  '/equipes?onglet=ouvriers#absence', '/planning', '/planning#deplacer-planning', '/planning#planifier',
  // 0.26.0 (étape 21 B) : demandes fréquentes, actions groupées (fenêtre « Affecter » ouverte), tournée (fenêtre ouverte).
  '/referentiel?onglet=frequentes', '/demandes-entite#groupe', '/planning#tournee',
  // 0.27.0 (étapes 22 et 23) : salles (fiche et semaine, assistant de réservation, répétition, fiche de gestion) ;
  // réservations (fiche, « À valider »). Rien n'est envoyé.
  '/salles', '/salles#salle', '/salles#reserver', '/salles#reserver-serie', '/salles#salle-form', '/reservations', '/reservations#reservation',
  '/reservations#a-valider-resa',
  // 0.29.0 (étape 24) : fermetures (liste et formulaire ouvert), « Clés et badges » (remises, inventaire, ajout ouvert),
  // « Remettre une clé » ouvert depuis une réservation à venir. Rien n'est envoyé.
  '/salles#fermetures', '/salles#fermeture-ajout', '/cles', '/cles#cles-inventaire', '/cles#cle-ajout', '/reservations#remise-cle',
  // 0.30.0 (étape 25) : matériel et prêts. Rien n'est envoyé.
  '/materiel', '/materiel#article', '/materiel#article-form', '/materiel#pret-form', '/materiel#hors-service', '/prets', '/prets#pret', '/prets#accorder',
  // 0.31.0 (étape 26) : « Remettre le matériel » et « Enregistrer le retour » ouverts, fiche d'un prêt rendu. Rien n'est envoyé.
  '/prets#remettre', '/prets#retour', '/prets#pret-rendu',
  // 0.32.0 (étape 26 bis) : fiche d'une salle, section « Mise en place » (consignes, plans, boutons des plans). Rien n'est envoyé.
  '/salles#salle-mep',
  // 0.35.0 (étape 27) : équipements en arbre, plan pluriannuel d'entretien (filtres, synthèse, liste). Rien n'est envoyé.
  '/equipements', '/plan-pluriannuel',
  // 0.36.0 (étapes 28 et 29) : préventif (liste, fiche d'un plan, assistant ouvert), calendrier annuel. Rien n'est envoyé.
  '/preventif', '/preventif#plan', '/preventif#nouveau-plan', '/calendrier-preventif',
  // 0.37.0 (étape 30) : contrôles réglementaires (échéancier, tableau par bâtiment, remarques, fiche, formulaires ouverts), types de
  // contrôle (liste, fiche, nouvelle version ouverte). Rien n'est envoyé.
  '/controles', '/controles?onglet=batiments', '/controles?onglet=remarques', '/controles#controle', '/controles#controle-passage', '/controles#controle-suivre',
  // Étape 31 (point 4) : compteurs (liste, consommations, fiche, relevé ouvert, nouveau compteur). Rien n'est envoyé.
  '/compteurs', '/compteurs?onglet=consommations', '/compteurs#compteur', '/compteurs#compteur-relever', '/compteurs#compteur-creer',
  // 0.38.0 (étape 32) : import, première étape ; les deux suivantes par l'action #import-colonnes (fichier fictif, rien n'est importé).
  '/imports', '/imports#import-colonnes',
  // Point 3 : étiquettes QR ; code qui ne mène à rien (mal écrit : même écran qu'un code inconnu, sans le 404 voulu).
  '/etiquettes', '/qr/z/1',
  '/types-controle', '/types-controle#type-controle', '/types-controle#type-controle-version'];
const MOTEURS = (process.env.MOBILE_MOTEURS || 'chromium,webkit').split(',').map((m) => m.trim()).filter(Boolean);
const TOUS = [
  ['iPhone SE (320 px)', devices['iPhone SE'], 'chromium'],
  ['Android 360 px', { ...devices['Galaxy S9+'], viewport: { width: 360, height: 740 } }, 'chromium'],
  ['iPhone 13 (390 px)', devices['iPhone 13'], 'chromium'],
  ['Pixel 7 (412 px)', devices['Pixel 7'], 'chromium'],
  // 0.16.1 : moteur de Safari et d'Edge sur iPhone.
  ['iPhone SE · WebKit (320 px)', devices['iPhone SE'], 'webkit'],
  ['iPhone 13 · WebKit (390 px)', devices['iPhone 13'], 'webkit'],
  // 0.21.5 (E-57 ; ERG-05, REC-02) : tablette et écran de bureau, mêmes écrans, mêmes contrôles de débordement ; souris,
  // sans écran tactile. Ajoutés en fin de liste : les parcours prennent TOUS[1] et TOUS[4]. Un champ en 14 px n'y est
  // pas un défaut (la règle des 16 px vaut pour les téléphones, DV-51).
  ['Tablette 768 px', { viewport: { width: 768, height: 1024 } }, 'chromium', { grand: true }],
  ['Bureau 1280 px', { viewport: { width: 1280, height: 800 } }, 'chromium', { grand: true }],
];
// 0.21.5 : MOBILE_LARGEURS=768,1280 (largeurs en px, séparées par des virgules) ne joue que ces appareils, pour un essai
// ciblé ; le passage de référence se fait sans ce filtre.
const LARGEURS = (process.env.MOBILE_LARGEURS || '').split(',').map((l) => Number(l.trim())).filter(Boolean);
const APPAREILS = TOUS.filter(([, a, m]) => MOTEURS.includes(m) && (!LARGEURS.length || LARGEURS.includes(a.viewport.width)));
if (!APPAREILS.length) { console.error(`MOBILE_MOTEURS inconnu : ${MOTEURS.join(', ')} (chromium, webkit).`); process.exit(2); }
const PARCOURS = process.env.MOBILE_PARCOURS === '1';
if (PARCOURS && !hoteLocal(B)) { console.error('MOBILE_PARCOURS=1 écrit dans la base : réservé à une copie locale (localhost).'); process.exit(2); }

/**
 * Comptes contrôlés et leurs écrans ; « fiches » est lu par l'API avec le compte (0.16.0). Après « # » : une action
 * faite avant la mesure (voir agir()).
 */
const COMPTES = [
  { nom: 'service technique', user: USER, password: PASSWORD, routes: (f) => [...ROUTES, '/#cloche', '/#recherche', '/#chatbot', '/#visite', '/#visite-menu', '/planning#menu',
    ...(f.mienne ? [`/demandes?demande=${f.mienne}`] : []),
    ...(f.entite ? [`/demandes-entite?demande=${f.entite}`, `/demandes-entite?demande=${f.entite}#note-interne`] : []),
    ...(f.aQualifier ? [`/demandes-entite?demande=${f.aQualifier}#regrouper`, `/demandes-entite?demande=${f.aQualifier}#decouper`,
      // 0.19.0 (point 4) : formulaire de qualification (corps de métier proposé) ; rien n'est envoyé.
      `/demandes-entite?demande=${f.aQualifier}#qualifier`] : []),
    // 0.20.0 (point 5) : tâches, affectation (calendrier ouvert), filtre Équipe ; rien n'est envoyé.
    ...(f.taches ? [`/demandes-entite?demande=${f.taches}#taches`, `/demandes-entite?demande=${f.taches}#affecter`,
      // 0.21.0 (point 1) : « Terminer » sur une tâche à faire ouvre la fenêtre des heures ; rien n'est envoyé.
      `/demandes-entite?demande=${f.taches}#terminer`,
      // 0.26.0 (point 1) : fenêtre « Créer une fiche fille » ; rien n'est envoyé.
      `/demandes-entite?demande=${f.taches}#fille`] : []),
    ...(f.equipe ? [`/demandes-entite?equipe_id=${f.equipe}#filtre-equipe`] : []),
    // 0.19.0 (point 4) : fiche d'une catégorie (corps de métier par défaut).
    '/referentiel#categorie',
    // 0.22.0 (point 8) : documents de référence (fenêtre d'un document ouverte) et « Mon téléphone ».
    '/help?onglet=documents', '/help?onglet=documents#document', '/#telephone',
    // 0.25.0 (étape 21 A) : « Mes notifications » ; prestation d'une tâche confiée et fenêtre d'envoi (rien n'est envoyé).
    '/#notifications', ...(f.externe ? [`/demandes-entite?demande=${f.externe}#prestation`, `/demandes-entite?demande=${f.externe}#envoi`] : []),
    // 0.34.0 (« Voir comme ») : fenêtre du choix ouverte, liste dépliée ; puis vue d'un gestionnaire (bandeau mesuré) et
    // retour à son écran, dans cet ordre (la vue ne garde rien d'autre que la session).
    '/#voir-comme', '/#vue', '/#revenir'] },
  { nom: 'chef de service', user: process.env.MOBILE_VALIDEUR_USER, password: process.env.MOBILE_VALIDEUR_PASSWORD || PASSWORD,
    // 0.35.0 (étape 27) : « Mon bâtiment » (le chef de service de la démonstration est responsable du premier bâtiment).
    routes: (f) => ['/', '/#cloche', '/#recherche', '/a-valider', '/demandes', '/mon-batiment', ...(f.aValider ? [`/a-valider?demande=${f.aValider}`, `/a-valider?demande=${f.aValider}#refuser`] : [])] },
  // 0.22.0 (point 8) : ouvrier (Ma journée, fiche d'intervention, photos, heures, téléphone, documents).
  { nom: 'ouvrier', user: process.env.MOBILE_OUVRIER_USER, password: process.env.MOBILE_OUVRIER_PASSWORD || PASSWORD,
    routes: (f) => ['/', '/ma-journee', '/ma-journee?vue=a_venir', '/ma-journee?vue=en_retard', '/help?onglet=documents', '/#telephone',
      ...(f.tache ? [`/ma-journee?vue=${f.tache.vue}&tache=${f.tache.id}`, `/ma-journee?vue=${f.tache.vue}&tache=${f.tache.id}#photos`,
        `/ma-journee?vue=${f.tache.vue}&tache=${f.tache.id}#heures`,
        // 0.23.0 (étape 19) : fenêtres « Mettre en attente » et « Faire signer » ouvertes (rien n'est envoyé).
        `/ma-journee?vue=${f.tache.vue}&tache=${f.tache.id}#attente`, `/ma-journee?vue=${f.tache.vue}&tache=${f.tache.id}#signature`] : []),
      // 0.36.0 (point 5) : intervention préventive, liste de contrôle comprise (rien n'est envoyé).
      ...(f.tacheControles ? [`/ma-journee?vue=${f.tacheControles.vue}&tache=${f.tacheControles.id}#controles`] : []),
      // 0.24.0 (étape 20) : mode avion, puis actions à envoyer (action fictive « refusée », jamais envoyée).
      '/ma-journee#hors-ligne', '/ma-journee#a-envoyer',
      // 0.25.0 (étape 21 A) : « Mes notifications ».
      '/#notifications'] },
  { nom: 'administrateur', user: process.env.MOBILE_ADMIN_USER, password: process.env.MOBILE_ADMIN_PASSWORD || PASSWORD,
    // 0.17.0 (point 2) : onglet Courriel de Paramètres (réglages, essai, journal des courriels retenus).
    routes: () => ['/services', '/services#ouvrir', '/users#ouvrir', '/parametres?onglet=courriel', '/parametres?onglet=courriel#modele'] },
];

const mesurer = () => {
  const W = innerWidth;
  const sort = [...document.querySelectorAll('body *')].filter((e) => {
    const b = e.getBoundingClientRect(); const s = getComputedStyle(e);
    if (!b.width || s.visibility === 'hidden' || s.display === 'none') return false;
    // 0.21.5 (E-57) : la vue en colonnes (0.16.0) et la grille du planning sur tablette et bureau (0.21.0) défilent en
    // largeur dans leur cadre (.col-tableau, .planning-defile, .tableau-defile depuis la 0.35.0), jamais la page ; le
    // défilement de la page reste contrôlé.
    if (e.closest('.ant-table-content, .ant-table-body, .ant-tabs-nav-wrap, .ant-drawer:not(.ant-drawer-open), .ant-select-dropdown, .ant-tooltip, .col-tableau, .planning-defile, .tableau-defile')) return false;
    return b.right > W + 2 && e.childElementCount === 0 && (e.textContent || '').trim();
  }).slice(0, 3).map((e) => `« ${(e.textContent || '').trim().slice(0, 30)} »`);
  const petits = [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=hidden]), textarea')]
    .filter((i) => i.getBoundingClientRect().width && parseFloat(getComputedStyle(i).fontSize) < 16).length;
  const h = document.querySelector('header');
  const volet = document.querySelector('.ant-drawer-open .ant-drawer-body');
  // 0.15.0 (point 6) : contenu plus large que sa bulle de message (étiquette de mention, mot long, vignette).
  const bulles = [...document.querySelectorAll('.fil-bulle')].filter((b) => b.scrollWidth > b.clientWidth + 1).length;
  // 0.16.1 : image chargée mais vide (fichier refusé, introuvable ou illisible par le moteur).
  const images = [...document.querySelectorAll('img')].filter((i) => i.getBoundingClientRect().width && i.complete && i.naturalWidth === 0)
    .slice(0, 3).map((i) => (i.getAttribute('alt') || i.getAttribute('src') || '').slice(0, 40));
  return { large: document.documentElement.scrollWidth, W, sort, petits, entete: h ? h.scrollWidth - h.clientWidth : 0,
    volet: volet ? volet.scrollWidth - volet.clientWidth : 0, bulles, images };
};

/** Action avant la mesure ; rend un texte si l'élément attendu manque (signalé comme défaut). */
/** 0.24.0 : clé de l'action fictive posée par l'écran « À envoyer » (jamais envoyée : marquée « refusée »). */
const CLE_FICTIVE = 'envoi:000000000000000-mobilecheck';

/** 0.24.0 : réseau rendu et action fictive retirée après un écran « mode avion ». */
async function retablirReseau(page) {
  await page.context().setOffline(false);
  page.horsLigneMesure = false;
  await page.evaluate((cle) => new Promise((ok) => {
    const r = indexedDB.open('gmao-hors-ligne', 1);
    r.onsuccess = () => { try { const tx = r.result.transaction('donnees', 'readwrite'); tx.objectStore('donnees').delete(cle); tx.oncomplete = () => { r.result.close(); ok(); }; } catch { ok(); } };
    r.onerror = () => ok();
  }), CLE_FICTIVE).catch(() => {});
}

/** 0.24.0 : attend que la journée soit gardée sur l'appareil, puis coupe le réseau et recharge « Ma journée ». */
async function sansReseau(page) {
  const gardee = await page.waitForFunction(() => new Promise((ok) => {
    const r = indexedDB.open('gmao-hors-ligne', 1);
    r.onsuccess = () => { try { const q = r.result.transaction('donnees', 'readonly').objectStore('donnees').getAllKeys(); q.onsuccess = () => { r.result.close(); ok(q.result.some((k) => String(k).startsWith('journee:jour'))); }; } catch { ok(false); } };
    r.onerror = () => ok(false);
  }), null, { timeout: 15000, polling: 500 }).then(() => true).catch(() => false);
  if (!gardee) return 'journée non gardée sur l’appareil';
  try { await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 10000 }); } catch { return 'service worker inactif (certificat non reconnu ?) : pas de travail sans réseau'; }
  page.horsLigneMesure = true;
  await page.context().setOffline(true);
  try { await page.reload({ waitUntil: 'domcontentloaded' }); } catch { return 'page non rouverte sans réseau'; }
  try { await page.locator('[data-testid="journee-gardee"]').first().waitFor({ timeout: 10000 }); } catch { return 'journée gardée non montrée sans réseau'; }
  if (!(await page.locator('.bandeau-hors-ligne').count())) return 'bandeau « Pas de réseau » absent';
  return null;
}

async function agir(page, action) {
  const cliquer = async (loc, quoi) => {
    if (!(await loc.count())) return `${quoi} introuvable`;
    // 0.16.1 : un élément couvert (fenêtre ouverte par-dessus) est un défaut signalé, pas un arrêt du contrôle.
    try { await loc.first().click({ timeout: 5000 }); } catch (e) { return `${quoi} : clic impossible (${e.message.split('\n').find((l) => /intercepts/.test(l))?.trim() || 'délai dépassé'})`; }
    await page.waitForTimeout(700); return null;
  };
  switch (action) {
    // 0.15.0 : « Note interne au service » choisi, pour mesurer les champs propres à la note (mention).
    case 'note-interne': return cliquer(page.locator('.fil-saisie .ant-radio-button-wrapper').nth(1), '« Note interne »');
    case 'regrouper': return cliquer(page.locator('.ant-drawer-open button').filter({ hasText: /Regrouper avec|Samenvoegen met/ }), '« Regrouper »');
    case 'decouper': return cliquer(page.locator('.ant-drawer-open button:has(.anticon-scissor)'), '« Découper »');
    case 'refuser': return cliquer(page.locator('.ant-drawer-open button').filter({ hasText: /Refuser la demande|De aanvraag weigeren/ }), '« Refuser »');
    case 'deplacer': {
      const pb = await cliquer(page.locator('.col-carte button:has(.anticon-drag)'), '« Déplacer »');
      return pb || cliquer(page.locator('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item'), 'état permis');
    }
    // 0.19.0 : fiche de l'équipe qui a le plus de jours (horaire propre affiché), et fiche du premier ouvrier.
    case 'equipe': {
      const lignes = page.locator('.ant-table-row');
      const n = await lignes.count();
      let choix = -1; let max = -1;
      for (let i = 0; i < n; i += 1) {
        const jours = ((await lignes.nth(i).innerText()).match(/\d{2}:\d{2}–\d{2}:\d{2}/g) || []).length;
        if (jours > max) { max = jours; choix = i; }
      }
      if (choix < 0) return 'équipe introuvable';
      return cliquer(lignes.nth(choix).locator('.ant-btn-link'), 'équipe');
    }
    case 'ouvrier': return cliquer(page.locator('.ant-table-row .ant-btn-link'), 'ouvrier');
    // 0.27.0 : première salle (tableau ou carte), son assistant de réservation (avec « Chaque semaine »), sa fiche de gestion ;
    // première réservation ; vue « À valider ». Rien n'est envoyé.
    case 'salle': return cliquer(page.locator('.ant-table-row .ant-btn-link, .ant-list-item .ant-btn-link'), 'salle');
    case 'reserver':
    case 'reserver-serie': {
      const e = await cliquer(page.locator('.ant-table-row .ant-btn-link, .ant-list-item .ant-btn-link'), 'salle')
        || await cliquer(page.locator('.ant-drawer-open button').filter({ hasText: /^(Réserver|Reserveren)$/ }), '« Réserver »');
      if (e || action === 'reserver') return e;
      return cliquer(page.locator('.ant-drawer-open .ant-radio-wrapper').filter({ hasText: /Chaque semaine|Elke week/ }), '« Chaque semaine »');
    }
    case 'salle-form': return cliquer(page.locator('.salle-ajouter'), '« Ajouter une salle »');
    case 'salle-mep': {
      const e = await cliquer(page.locator('.ant-table-row .ant-btn-link, .ant-list-item .ant-btn-link'), 'salle');
      if (e) return e;
      const mep = page.locator('.ant-drawer-open .salle-mep');
      if (!(await mep.count())) return '« Mise en place » introuvable';
      await mep.first().scrollIntoViewIfNeeded(); await page.waitForTimeout(400); return null;
    }
    case 'reservation': return cliquer(page.locator('.ant-table-row .ant-btn-link, .ant-list-item .ant-btn-link'), 'réservation');
    case 'a-valider-resa': return cliquer(page.locator('.vue-a_valider'), '« À valider »');
    // 0.29.0 (étape 24) : fermetures, clés et badges, remise d'une clé. Rien n'est envoyé.
    case 'fermetures': return cliquer(page.locator('.salles-fermetures'), '« Fermetures »');
    case 'fermeture-ajout': {
      const e = await cliquer(page.locator('.salles-fermetures'), '« Fermetures »');
      return e || cliquer(page.locator('.ant-drawer-open button').filter({ hasText: /Ajouter une fermeture|Een sluiting toevoegen/ }), '« Ajouter une fermeture »');
    }
    case 'cles-inventaire': return cliquer(page.locator('.ant-segmented-item').filter({ hasText: /^(Clés et badges|Sleutels en badges)$/ }), '« Clés et badges »');
    case 'cle-ajout': {
      const e = await cliquer(page.locator('.ant-segmented-item').filter({ hasText: /^(Clés et badges|Sleutels en badges)$/ }), '« Clés et badges »');
      return e || cliquer(page.locator('.cles-ajouter'), '« Ajouter une clé ou un badge »');
    }
    case 'remise-cle': {
      const e = await cliquer(page.locator('.vue-entite'), '« Toutes »')
        || await cliquer(page.locator('.ant-table-row .ant-btn-link, .ant-list-item .ant-btn-link'), 'réservation');
      return e || cliquer(page.locator('.resa-remettre-cle'), '« Remettre une clé »');
    }
    // 0.30.0 (étape 25) : premier article et sa fiche, ajout ouvert, demande de prêt ouverte, vue « Hors service » ;
    // premier prêt et sa fiche ; « Accorder » ouvert depuis « À valider ». Rien n'est envoyé.
    case 'article': return cliquer(page.locator('.ant-table-row .ant-btn-link, .ant-list-item .ant-btn-link'), 'article');
    case 'article-form': return cliquer(page.locator('.mat-ajouter'), '« Ajouter un article »');
    case 'pret-form': return cliquer(page.locator('.mat-demander'), '« Demander un prêt »');
    case 'hors-service': return cliquer(page.locator('.vue-hors-service'), '« Hors service »');
    // 0.31.0 : « Tous » d'abord (un responsable sans prêt à lui voyait « Mes prêts » vide).
    case 'pret': {
      const e = await cliquer(page.locator('.vue-entite'), '« Tous »');
      return e || cliquer(page.locator('.ant-table-row .ant-btn-link, .ant-list-item .ant-btn-link'), 'prêt');
    }
    case 'accorder': {
      const e = await cliquer(page.locator('.vue-a_valider'), '« À valider »');
      return e || cliquer(page.locator('button').filter({ hasText: /^(Accorder|Toestaan)$/ }), '« Accorder »');
    }
    // 0.31.0 (étape 26) : fenêtres de remise et de retour, fiche d'un prêt rendu (base garnie : un prêt accordé à moins de
    // sept jours, un prêt remis, un prêt rendu). Rien n'est envoyé.
    case 'remettre': {
      const e = await cliquer(page.locator('.vue-entite'), '« Tous »');
      return e || cliquer(page.locator('.pret-remettre'), '« Remettre le matériel »');
    }
    case 'retour': {
      const e = await cliquer(page.locator('.vue-remis'), '« Sortis »');
      return e || cliquer(page.locator('.pret-rendre'), '« Enregistrer le retour »');
    }
    case 'pret-rendu': {
      const e = await cliquer(page.locator('.vue-entite'), '« Tous »');
      return e || cliquer(page.locator('.pret-etat-rendu .ant-btn-link'), 'prêt rendu');
    }
    case 'prestataire': return cliquer(page.locator('.ant-table-row .ant-btn-link'), 'prestataire');
    // 0.21.0 (point 2) : fiche du premier ouvrier, formulaire d'absence ouvert.
    case 'absence': {
      const e = await cliquer(page.locator('.ant-table-row .ant-btn-link'), 'ouvrier');
      if (e) return e;
      const bouton = page.locator('.ant-drawer-open .indisponibilites .ant-card-extra .ant-btn');
      if (await bouton.count()) await bouton.first().scrollIntoViewIfNeeded();
      return cliquer(bouton, '« Ajouter » une absence');
    }
    // 0.21.0 (points 3 et 4) : première période qui montre une tâche, puis sa fenêtre « Déplacer » ; « Planifier » d'une
    // tâche sans date. Rien n'est envoyé.
    case 'deplacer-planning': {
      const action = page.locator('.planning-grille .planning-action');
      for (let i = 0; i < 14 && !(await action.count()); i += 1) {
        const e = await cliquer(page.locator('.planning-barre button:has(.anticon-right)'), 'période suivante');
        if (e) return e;
      }
      const e = await cliquer(action, '« Déplacer »');
      if (e) return e;
      try { await page.locator('.planning-deplacer .ant-modal-content').first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre « Déplacer » non ouverte'; }
      return null;
    }
    // 0.26.0 (étape 21 B) : deux demandes cochées puis « Affecter » ; fiche fille ; tournée. Rien n'est envoyé.
    case 'groupe': {
      // Case visible d'une demande (cadre de la case), jamais l'input caché : sur grand écran, la ligne de mesure
      // d'Ant Design porte une copie cachée de la case de l'en-tête, et la cellule couvre l'input (0.26.0).
      const cases = page.locator('.gest-liste .ant-checkbox, .ant-table-row .ant-checkbox, .ant-list-item .ant-checkbox');
      if ((await cases.count()) < 2) return 'moins de deux demandes à cocher';
      for (const i of [0, 1]) { const e = await cliquer(cases.nth(i), 'case d’une demande'); if (e) return e; }
      // 0.27.0 (R2) : la barre est toujours là ; on attend qu'elle compte les demandes cochées.
      try { await page.locator('.actions-groupees:not(.actions-groupees-vide)').first().waitFor({ timeout: 5000 }); } catch { return 'barre des actions groupées sans sélection'; }
      const e = await cliquer(page.locator('.actions-groupees button').first(), '« Affecter »');
      if (e) return e;
      try { await page.locator('.ant-modal-content').first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre « Affecter » non ouverte'; }
      return null;
    }
    case 'fille': {
      const e = await cliquer(page.locator('.ant-drawer-open .fiche-fille'), '« Créer une fiche fille »');
      if (e) return e;
      try { await page.locator('.fille-form').first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre de la fiche fille non ouverte'; }
      return null;
    }
    case 'tournee': {
      const e = await cliquer(page.locator('.planning-batiment .ant-btn'), '« Proposer une tournée »');
      if (e) return e;
      try { await page.locator('.tournee-batiment .ant-modal-content').first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre de la tournée non ouverte'; }
      return null;
    }
    case 'planifier': {
      const e = await cliquer(page.locator('.planning-non-planifiees .planning-action'), '« Planifier »');
      if (e) return e;
      try { await page.locator('.planning-deplacer .ant-modal-content').first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre « Planifier » non ouverte'; }
      return null;
    }
    // 0.21.0 (point 1) : « Terminer » sur une tâche à faire (fenêtre des heures de début et de fin).
    case 'terminer': {
      const e = await cliquer(page.locator('.ant-drawer-open section.taches button').filter({ hasText: /^Terminer$|^Beëindigen$/ }), '« Terminer »');
      if (e) return e;
      try { await page.locator('.ant-modal-content').filter({ hasText: /Terminer la tâche|De taak beëindigen/ }).first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre des heures non ouverte'; }
      return null;
    }
    // 0.20.0 (point 5) : section des tâches amenée à l'écran.
    case 'taches': {
      const sec = page.locator('.ant-drawer-open section.taches');
      if (!(await sec.count())) return 'section « Tâches » introuvable';
      await sec.first().scrollIntoViewIfNeeded(); await page.waitForTimeout(400); return null;
    }
    // Formulaire d'affectation de la première tâche ouverte, « Ouvriers » choisi (ouvriers proposés), calendrier ouvert :
    // le panneau du calendrier doit tenir dans la largeur de l'écran.
    case 'affecter': {
      const e = await cliquer(page.locator('.ant-drawer-open section.taches button').filter({ hasText: /^Affecter$|^Toewijzen$/ }), '« Affecter »');
      if (e) return e;
      const r = await cliquer(page.locator('.tache-affectation .ant-radio-button-wrapper').first(), '« Ouvriers »');
      if (r) return r;
      try { await page.locator('.taches-proposes .ant-list-item').first().waitFor({ timeout: 5000 }); } catch { return 'ouvriers proposés absents'; }
      // Sur un écran sans toucher (tablette et bureau de ce contrôle), le calendrier ne s'ouvre que par son icône (0.21.2, DV-177).
      const tactile = await page.evaluate(() => matchMedia('(pointer: coarse)').matches);
      const c = await cliquer(tactile ? page.locator('.tache-affectation .ant-picker').first() : page.locator('.tache-affectation .champ-date-icone').first(), tactile ? 'date prévue' : 'icône du calendrier');
      if (c) return c;
      try { await page.locator('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden) .ant-picker-panel').first().waitFor({ timeout: 5000 }); } catch { return 'calendrier non ouvert'; }
      const b = await page.evaluate(() => { const r = document.querySelector('.ant-picker-dropdown:not(.ant-picker-dropdown-hidden) .ant-picker-panel').getBoundingClientRect(); return { g: r.left, d: r.right, W: innerWidth }; });
      return b.g < 0 || b.d > b.W + 1 ? `calendrier hors de l'écran (${Math.round(b.g)} à ${Math.round(b.d)} px sur ${b.W})` : null;
    }
    // Liste filtrée par équipe : filtres dépliés (repliés sur téléphone), liste « Équipe » ouverte.
    case 'filtre-equipe': {
      const repli = page.locator('.ant-collapse-header').filter({ hasText: /Filtres et vues|Filters en weergaven/ });
      if (await repli.count() && !(await page.locator('.filtre-equipe').first().isVisible())) { const e = await cliquer(repli, '« Filtres et vues »'); if (e) return e; }
      const e = await cliquer(page.locator('.filtre-equipe'), 'liste « Équipe »');
      if (e) return e;
      try { await page.locator('.ant-select-dropdown:not(.ant-select-dropdown-hidden) .ant-select-item-option').first().waitFor({ timeout: 5000 }); } catch { return 'équipes non proposées'; }
      return null;
    }
    case 'qualifier': return cliquer(page.locator('.ant-drawer-open button').filter({ hasText: /^Qualifier$|^Kwalificeren$/ }), '« Qualifier »');
    case 'categorie': return cliquer(page.locator('.ant-table-row').first(), 'catégorie');
    case 'ouvrir': return cliquer(page.locator('.ant-table-row .ant-btn-link, .ant-table-row .ant-btn:not(.ant-btn-dangerous)'), 'ligne à ouvrir');
    // 0.17.0 (point 7) : volet de la cloche (en-tête) ; fiche d'un modèle de courriel et son aperçu (Paramètres › Courriel).
    case 'cloche': return cliquer(page.locator('header button[aria-label^="Notifications"], header button[aria-label^="Meldingen"]'), 'cloche');
    case 'modele': {
      const pb = await cliquer(page.locator('.ant-card').filter({ hasText: /Modèles de courriel|E-mailmodellen/ }).locator('.ant-list-item .ant-btn-link'), 'modèle de courriel');
      return pb || cliquer(page.locator('.ant-drawer-open button').filter({ hasText: /Aperçu en français|Voorbeeld in het Frans/ }), '« Aperçu »');
    }
    // 0.18.0 (point 1) : fenêtre de la recherche globale (loupe de l'en-tête), remplie de « DI- » (numéros des demandes).
    case 'recherche': {
      // Sous 360 px, la loupe est en tête du menu latéral (l'en-tête ne la contient pas).
      const loupe = page.locator('header button[aria-label="Rechercher"], header button[aria-label="Zoeken"]');
      const pb = (await loupe.count()) ? await cliquer(loupe, 'loupe de la recherche')
        : (await cliquer(page.locator('header button').first(), 'menu')) || await cliquer(page.locator('.ant-drawer-open .recherche-menu'), '« Rechercher » du menu');
      if (pb) return pb;
      await page.locator('.ant-modal-wrap input').first().fill('DI-');
      // Résultats, ou « Aucun résultat » pour un compte sans demande à lui (chef de service de démonstration).
      try { await page.locator('.ant-modal-wrap .recherche-resultat, .ant-modal-wrap .ant-empty').first().waitFor({ timeout: 8000 }); } catch { return 'recherche sans réponse pour « DI- »'; }
      return null;
    }
    // 0.18.0 (point 3) : assistant ouvert en plein écran, question de suivi posée, réponse lue par l'API (AID-03).
    case 'chatbot': {
      const pb = await cliquer(page.locator('button[aria-label="Ouvrir l\'assistant"], button[aria-label="Assistent openen"]'), 'bouton de l’assistant');
      if (pb) return pb;
      await page.locator('.chatbot-widget input').first().fill('où en est ma demande');
      await page.locator('.chatbot-widget input').first().press('Enter');
      try { await page.locator('.chatbot-messages li, .chatbot-messages .ant-btn-link').first().waitFor({ timeout: 8000 }); } catch { return 'assistant sans réponse au suivi'; }
      return null;
    }
    // 0.18.0 (point 4) : visite guidée ouverte (comme « Revoir la visite guidée ») et menée jusqu'à sa dernière étape,
    // l'assistant en bas à droite, la plus exposée au débordement.
    // 0.19.0 (point 0, défaut 2 de la recette de la 0.18.0) : CHAQUE étape est mesurée : panneau à 8 px au moins des deux
    // bords, compteur et boutons sur une seule ligne, chaque bouton dans le panneau. La dernière reste ouverte pour la
    // mesure commune de l'écran. Passage d'une étape à l'autre attendu sur le compteur, sans attente fixe.
    case 'visite': {
      await page.evaluate(() => window.dispatchEvent(new Event('app-visite')));
      try { await page.locator('.visite-guidee .visite-compteur').first().waitFor({ timeout: 5000 }); } catch { return 'visite guidée non ouverte'; }
      const defautsVisite = [];
      for (let i = 0; i < 15; i += 1) {
        await stable(page);
        const m = await page.evaluate(() => {
          const W = window.innerWidth;
          const panneau = document.querySelector('.visite-guidee .ant-tour-content').getBoundingClientRect();
          const pied = [...document.querySelector('.visite-guidee .ant-tour-footer').querySelectorAll('.visite-compteur, .ant-btn')];
          // Une ligne de plus dès qu'un élément commence sous le bas du plus haut (aucun recouvrement vertical).
          const rects = pied.map((e) => e.getBoundingClientRect());
          const basHaut = Math.min(...rects.map((r) => r.bottom));
          const lignes = rects.some((r) => r.top >= basHaut - 1) ? 2 : 1;
          const dehors = pied.filter((e) => { const r = e.getBoundingClientRect(); return r.left < panneau.left - 1 || r.right > panneau.right + 1; })
            .map((e) => e.textContent.trim());
          const [n, total] = document.querySelector('.visite-guidee .visite-compteur').textContent.split('/').map((x) => Number(x.trim()));
          return { n, total, titre: document.querySelector('.visite-guidee .ant-tour-title')?.textContent,
            gauche: Math.round(panneau.left), droite: Math.round(W - panneau.right), lignes, dehors };
        });
        const ou = `visite, étape ${m.n}/${m.total} « ${m.titre} »`;
        if (m.gauche < 8 || m.droite < 8) defautsVisite.push(`${ou} : panneau à ${m.gauche} px du bord gauche et ${m.droite} px du bord droit (8 px au moins)`);
        if (m.lignes > 1) defautsVisite.push(`${ou} : compteur et boutons sur ${m.lignes} lignes`);
        if (m.dehors.length) defautsVisite.push(`${ou} : bouton hors du panneau (${m.dehors.join(', ')})`);
        if (!m.n || m.n >= m.total) break;
        try {
          await page.locator('.visite-guidee .ant-tour-next-btn').first().click({ timeout: 5000 });
          await page.waitForFunction((k) => document.querySelector('.visite-guidee .visite-compteur')?.textContent.trim().startsWith(`${k} /`), m.n + 1, { timeout: 5000 });
        } catch { defautsVisite.push(`${ou} : « Suivant » sans effet`); break; }
      }
      return defautsVisite.length ? defautsVisite.join(' ; ') : null;
    }
    // 0.20.0 (point 0, remarques 1 et 2 de la recette de la 0.19.0, DV-159) : visite ouverte, cadre à la couleur de
    // l'institution (2 px au moins) et titre en 18 px gras ; puis toucher du bouton du menu : un calque qui intercepte le
    // toucher est un défaut (vu sur l'iPhone : .ant-tour-mask plein écran) ; le menu s'ouvre, la visite se ferme et chaque
    // entrée du menu reçoit le toucher. Le menu reste ouvert pour la mesure commune de l'écran.
    case 'visite-menu': {
      await page.evaluate(() => window.dispatchEvent(new Event('app-visite')));
      try { await page.locator('.visite-guidee .visite-compteur').first().waitFor({ timeout: 5000 }); } catch { return 'visite guidée non ouverte'; }
      await stable(page);
      const d = [];
      const look = await page.evaluate(() => {
        const inner = getComputedStyle(document.querySelector('.visite-guidee .ant-tour-inner'));
        const titre = getComputedStyle(document.querySelector('.visite-guidee .ant-tour-title'));
        const sonde = document.createElement('i'); sonde.style.color = 'var(--app-primary)'; document.body.appendChild(sonde);
        const primaire = getComputedStyle(sonde).color; sonde.remove();
        return { bord: parseFloat(inner.borderTopWidth), couleur: inner.borderTopColor, primaire, taille: parseFloat(titre.fontSize), gras: Number(titre.fontWeight) };
      });
      if (look.bord < 2 || look.couleur !== look.primaire) d.push(`visite : cadre ${look.bord} px ${look.couleur} (attendu 2 px ${look.primaire})`);
      if (look.taille < 18 || look.gras < 700) d.push(`visite : titre en ${look.taille} px, graisse ${look.gras} (attendu 18 px gras)`);
      const bouton = page.locator('header button').first();
      try { await bouton.click({ timeout: 5000 }); } catch (e) { // Playwright refuse le clic si un autre élément le capterait
        d.push(`visite : bouton du menu inutilisable pendant la visite (${(/intercepts pointer events/.test(String(e)) ? 'toucher capté par un calque' : 'clic impossible')})`);
        return d.join(' ; ');
      }
      try { await page.locator('.ant-drawer-open .ant-menu-item').first().waitFor({ timeout: 5000 }); } catch { d.push('visite : menu non ouvert'); }
      try { await page.waitForFunction(() => !document.querySelector('.visite-guidee .ant-tour-title'), null, { timeout: 5000 }); } catch { d.push('visite : toujours ouverte après l’ouverture du menu'); }
      await stable(page);
      const couverts = await page.evaluate(() => [...document.querySelectorAll('.ant-drawer-open .ant-menu-item')].filter((i) => {
        const b = i.getBoundingClientRect(); if (!b.height || b.bottom > innerHeight) return false;
        // Couvert par un élément hors du tiroir (calque, panneau) ; une entrée du bas sous le pied du tiroir, qui défile, ne compte pas.
        const e = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
        return !!e && !e.closest('.ant-drawer-content');
      }).map((i) => i.textContent.trim().slice(0, 25)));
      if (couverts.length) d.push(`visite : entrées du menu couvertes (${couverts.join(', ')})`);
      return d.length ? d.join(' ; ') : null;
    }
    // 0.28.0 (kit de Renaud, E-62) : menu à groupes repliables. Sous 768 px, le tiroir s'ouvre par le bouton de l'en-tête
    // (au-delà, le même bouton replie la barre latérale : on ne le touche pas). « Trouver un écran » donne un résultat
    // dans l'écran ; « Par parcours » range le menu en groupes, puis la vue revient « Par thèmes » (préférence remise).
    case 'menu': {
      const etroit = (page.viewportSize()?.width || 0) < 768;
      if (etroit) {
        const e = await cliquer(page.locator('header button').first(), 'bouton du menu');
        if (e) return e;
      }
      const outils = page.locator(etroit ? '.ant-drawer-open .app-menu-tools' : '.ant-layout-sider .app-menu-tools');
      try { await outils.first().waitFor({ timeout: 5000 }); } catch { return 'menu : « Trouver un écran » absent'; }
      const champ = outils.locator('.app-menu-find input').first();
      await champ.fill('planning');
      try { await page.locator('.app-menu-found-item').first().waitFor({ timeout: 5000 }); } catch { return 'menu : aucun résultat pour « planning »'; }
      const d = [];
      const hors = await page.evaluate(() => [...document.querySelectorAll('.app-menu-found-item, .app-menu-view, .app-menu-find')]
        .filter((x) => { const b = x.getBoundingClientRect(); return b.width && (b.left < 0 || b.right > innerWidth + 0.5); }).length);
      if (hors) d.push(`menu : ${hors} élément(s) de la recherche ou du choix de vue hors de l'écran`);
      await champ.press('Escape');
      const vues = outils.locator('.app-menu-view .ant-segmented-item');
      const e2 = await cliquer(vues.nth(1), '« Par parcours »');
      if (e2) return e2;
      const groupes = await page.locator(`${etroit ? '.ant-drawer-open ' : '.ant-layout-sider '}.app-nav .ant-menu-submenu-title`).count();
      if (groupes < 2) d.push(`menu : ${groupes} groupe(s) en vue « Par parcours »`);
      const coupe = await page.evaluate(() => [...document.querySelectorAll('.app-menu-view .ant-segmented-item-label, .app-nav .ant-menu-title-content')]
        .filter((x) => x.getBoundingClientRect().width && x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent.trim().slice(0, 25)));
      if (coupe.length) d.push(`menu : libellé(s) coupé(s) (${coupe.join(', ')})`);
      await cliquer(vues.nth(0), '« Par thèmes »');
      return d.length ? d.join(' ; ') : null;
    }
    // 0.22.0 (point 8) : fenêtre « Mon téléphone » (menu du compte) ; rien n'est envoyé.
    case 'telephone': {
      const e = await cliquer(page.locator('header button[aria-label^="Mon compte"], header button[aria-label^="Mijn account"]'), 'menu du compte');
      if (e) return e;
      const t = await cliquer(page.locator('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item').filter({ hasText: /Mon téléphone|Mijn telefoon/ }), '« Mon téléphone »');
      if (t) return t;
      try { await page.locator('.ant-modal-content').filter({ hasText: /Mon téléphone|Mijn telefoon/ }).first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre « Mon téléphone » non ouverte'; }
      return null;
    }
    // 0.34.0 (« Voir comme ») : fenêtre du choix (menu du compte), liste des personnes dépliée ; rien n'est envoyé.
    case 'voir-comme': {
      const e = await cliquer(page.locator('header button.app-compte'), 'menu du compte');
      if (e) return e;
      const t = await cliquer(page.locator('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item').filter({ hasText: /Voir comme|Bekijken als/ }), '« Voir comme… »');
      if (t) return t;
      const sel = page.locator('.ant-modal-content [data-testid="vue-personne"] .ant-select-selector');
      try { await sel.first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre « Voir comme… » sans liste de personnes'; }
      await sel.first().dispatchEvent('mousedown'); await page.waitForTimeout(400); return null;
    }
    // 0.34.0 : vue de l'écran d'un gestionnaire, bandeau « Vous voyez l'écran de … — Revenir » mesuré sur l'accueil.
    case 'vue': {
      const r = await page.evaluate(async () => {
        const me = (await (await fetch('/api/auth/me')).json()).data;
        const p = (await (await fetch('/api/auth/vue/personnes')).json()).data || [];
        if (!p.length) return 'aucune personne à voir';
        const x = await fetch('/api/auth/vue', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': me.csrf_token }, body: JSON.stringify({ user_id: p[0].user_id, role: p[0].role }) });
        return x.ok ? null : `début de la vue refusé (${x.status})`;
      });
      if (r) return r;
      await ouvrir(page, `${B}/`);
      try { await page.locator('[data-testid="bandeau-vue"] .ant-alert').first().waitFor({ timeout: 5000 }); } catch { return 'bandeau de la vue absent'; }
      return null;
    }
    case 'revenir': {
      const e = await cliquer(page.locator('[data-testid="vue-revenir"]'), '« Revenir »');
      if (e) return e;
      try { await page.locator('[data-testid="bandeau-vue"] .ant-alert').first().waitFor({ state: 'detached', timeout: 10000 }); } catch { return 'la vue ne se termine pas'; }
      return null;
    }
    // 0.25.0 (étape 21 A, point 2) : fenêtre « Mes notifications » (menu du compte) ; rien n'est envoyé.
    case 'notifications': {
      const e = await cliquer(page.locator('header button.app-compte'), 'menu du compte');
      if (e) return e;
      const t = await cliquer(page.locator('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item').filter({ hasText: /Mes notifications|Mijn meldingen/ }), '« Mes notifications »');
      if (t) return t;
      try { await page.locator('.ant-modal-content .notifpref-table').first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre « Mes notifications » non ouverte'; }
      return null;
    }
    // 0.25.0 (étape 21 A, point 1) : bloc « Prestation » amené à l'écran ; fenêtre « Envoyer au prestataire » ouverte, jamais envoyée.
    case 'prestation': {
      const b = page.locator('.ant-drawer-open .tache-prestation');
      try { await b.first().waitFor({ timeout: 5000 }); } catch { return 'bloc « Prestation » introuvable'; }
      await b.first().scrollIntoViewIfNeeded(); await page.waitForTimeout(400); return null;
    }
    case 'envoi': {
      const e = await cliquer(page.locator('.ant-drawer-open .tache-prestation .presta-envoyer'), '« Envoyer au prestataire »');
      if (e) return e;
      try { await page.locator('.ant-modal-content').filter({ hasText: /Envoyer la tâche au prestataire|De taak naar de aannemer sturen/ }).first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre d’envoi non ouverte'; }
      return null;
    }
    // Fenêtre du premier document de référence (« Modifier ») ; rien n'est envoyé.
    case 'document': {
      const e = await cliquer(page.locator('.documents-reference .document-ligne button:has(.anticon-edit)'), '« Modifier » d’un document');
      if (e) return e;
      try { await page.locator('.ant-modal-content').filter({ hasText: /Modifier le document|Het document wijzigen/ }).first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre du document non ouverte'; }
      return null;
    }
    // Fiche d'intervention ouverte par l'adresse : bloc des photos amené à l'écran.
    // 0.24.0 (étape 20) : « Ma journée » rouverte sans réseau.
    case 'hors-ligne': return sansReseau(page);
    // 0.24.0 : bandeau « À envoyer » et son détail, sur une action fictive refusée (jamais envoyée).
    case 'a-envoyer': {
      const e = await sansReseau(page);
      if (e) return e;
      await page.evaluate((cle) => new Promise((ok) => {
        const r = indexedDB.open('gmao-hors-ligne', 1);
        r.onsuccess = () => {
          const st = r.result.transaction('donnees', 'readwrite').objectStore('donnees');
          const q = st.get('session');
          q.onsuccess = () => {
            st.put({ cle, id: '00000000-0000-4000-8000-000000000000', user_id: q.result.user_id, tache_id: 0, demande_numero: 'AA-DI-0000-00000', type: 'terminer',
              methode: 'POST', chemin: '/taches/0/etat', corps: {}, fait_le: new Date().toISOString(), statut: 'refusee', code: 'CONTROLE',
              erreur: 'Contrôle des téléphones : action fictive, jamais envoyée. / Controle van de telefoons: fictieve handeling, nooit verzonden.' }, cle);
            st.transaction.oncomplete = () => { r.result.close(); ok(); };
          };
        };
      }), CLE_FICTIVE);
      try { await page.reload({ waitUntil: 'domcontentloaded' }); } catch { return 'page non rouverte sans réseau'; }
      try { await page.locator('[data-testid="a-envoyer"]').first().waitFor({ timeout: 10000 }); } catch { return 'bandeau « À envoyer » absent'; }
      const ouvrirDetail = await cliquer(page.locator('[data-testid="a-envoyer"] button'), '« Voir le détail »');
      if (ouvrirDetail) return ouvrirDetail;
      try { await page.locator('.ant-drawer-open .ant-list-item').first().waitFor({ timeout: 5000 }); } catch { return 'détail des actions non ouvert'; }
      return null;
    }
    case 'photos': {
      try { await page.locator('.ant-drawer-open .journee-fiche').first().waitFor({ timeout: 8000 }); } catch { return 'fiche d’intervention non ouverte'; }
      const sec = page.locator('.ant-drawer-open .photos-tache');
      if (!(await sec.count())) return 'bloc « Photos » introuvable';
      await sec.first().scrollIntoViewIfNeeded(); await page.waitForTimeout(400); return null;
    }
    // Fenêtre des heures : « Corriger les heures » (tâche en cours ou terminée du jour) ou « Je l'ai déjà faite » (à faire).
    case 'heures': {
      try { await page.locator('.ant-drawer-open .journee-fiche').first().waitFor({ timeout: 8000 }); } catch { return 'fiche d’intervention non ouverte'; }
      const e = await cliquer(page.locator('.ant-drawer-open .journee-actions button').filter({ hasText: /Corriger les heures|De uren verbeteren|Je l'ai déjà faite|Ik heb ze al gedaan/ }), '« Corriger les heures » ou « Je l’ai déjà faite »');
      if (e) return e;
      // 0.36.0 (point 5) : une tâche dont la liste de contrôle est incomplète renvoie d'abord à la liste (message), voulu.
      const fenetre = page.locator('.ant-modal-content').filter({ hasText: /Heures du|Uren van/ }).first();
      const liste = page.locator('.ant-message').filter({ hasText: /liste de contrôle|controlelijst/ }).first();
      try { await fenetre.or(liste).waitFor({ timeout: 5000 }); } catch { return 'fenêtre des heures non ouverte'; }
      return null;
    }
    // 0.23.0 (point 5) : fenêtre « Mettre en attente » (motifs en gros boutons) ; tâche ouverte attendue.
    case 'attente': {
      try { await page.locator('.ant-drawer-open .journee-fiche').first().waitFor({ timeout: 8000 }); } catch { return 'fiche d’intervention non ouverte'; }
      const e = await cliquer(page.locator('.ant-drawer-open .journee-actions button').filter({ hasText: /Mettre en attente|In wacht zetten/ }), '« Mettre en attente »');
      if (e) return e;
      try { await page.locator('.ant-modal-content .journee-motifs').first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre de mise en attente non ouverte'; }
      return null;
    }
    // 0.23.0 (point 5) : fenêtre « Faire signer » (nom, canevas) ; la base doit donner une tâche dont la catégorie l'exige.
    case 'signature': {
      try { await page.locator('.ant-drawer-open .journee-fiche').first().waitFor({ timeout: 8000 }); } catch { return 'fiche d’intervention non ouverte'; }
      const e = await cliquer(page.locator('.ant-drawer-open .journee-signature button'), '« Faire signer »');
      if (e) return e;
      try { await page.locator('.ant-modal-content .signature-canevas').first().waitFor({ timeout: 5000 }); } catch { return 'fenêtre de signature non ouverte'; }
      return null;
    }
    // 0.36.0 (étapes 28 et 29) : fiche du premier plan, assistant « Nouveau plan », liste de contrôle d'une intervention.
    case 'plan': return cliquer(page.locator('.ant-table-row button:has(.anticon-eye)'), 'plan préventif');
    // 0.37.0 : premier contrôle, premier type ; le résultat « Non conforme » montre les remarques et la date obligatoire.
    case 'controle': case 'compteur': case 'type-controle': return cliquer(page.locator('tbody .ant-table-row .ant-btn-link').first(), 'première ligne');
    // 0.38.0 (étape 32) : étape « Colonnes » puis simulation d'un petit fichier fictif ; rien n'est importé.
    case 'import-colonnes': {
      await page.locator('[data-testid="import-fichier"]').setInputFiles({ name: 'essai.csv', mimeType: 'text/csv', buffer: Buffer.from('Nature;Code;Nom en français;Nom en néerlandais\nSite;MOBILE-1;Site fictif du contrôle mobile;Fictieve site van de mobiele controle\nLocal;;Local refusé;Geweigerd lokaal\n') });
      await page.locator('.imports-colonnes').waitFor({ timeout: 10000 });
      const e = await cliquer(page.locator('button').filter({ hasText: /^(Simuler|Simuleren)$/ }), '« Simuler »');
      if (e) return e;
      await page.locator('.imports-resultat').waitFor({ timeout: 10000 });
      return null;
    }
    case 'compteur-relever': return cliquer(page.locator('tbody .ant-table-row button').filter({ hasText: /^(Relever|Opnemen)$/ }).first(), '« Relever »');
    case 'compteur-creer': return cliquer(page.locator('button').filter({ hasText: /^(Nouveau compteur|Nieuwe meter)$/ }), '« Nouveau compteur »');
    case 'controle-suivre': return cliquer(page.locator('button').filter({ hasText: /^(Suivre un contrôle|Een keuring opvolgen)$/ }), '« Suivre un contrôle »');
    case 'controle-passage': {
      const e = await cliquer(page.locator('tbody .ant-table-row .ant-btn-link').first(), 'première ligne');
      if (e) return e;
      await page.waitForTimeout(600);
      const f = await cliquer(page.locator('button').filter({ hasText: /^(Enregistrer un contrôle fait|Een uitgevoerde keuring registreren)$/ }), '« Enregistrer un contrôle fait »');
      if (f) return f;
      await page.waitForTimeout(500);
      return cliquer(page.locator('.ant-modal .ant-radio-wrapper').filter({ hasText: /^(Non conforme|Niet conform)$/ }), '« Non conforme »');
    }
    case 'type-controle-version': {
      const e = await cliquer(page.locator('tbody .ant-table-row .ant-btn-link').first(), 'première ligne');
      if (e) return e;
      await page.waitForTimeout(600);
      return cliquer(page.locator('button').filter({ hasText: /^(Nouvelle version|Nieuwe versie)$/ }), '« Nouvelle version »');
    }
    case 'nouveau-plan': return cliquer(page.locator('button').filter({ hasText: /^(Nouveau plan|Nieuw plan)$/ }), '« Nouveau plan »');
    case 'controles': {
      const l = page.locator('.liste-controle');
      if (!(await l.count())) return 'liste de contrôle introuvable';
      await l.first().scrollIntoViewIfNeeded(); await page.waitForTimeout(400); return null;
    }
    default: return null;
  }
}

const preferer = (page, lg) => page.evaluate(async (l) => {
  const me = await fetch('/api/auth/me').then((r) => r.json());
  await fetch('/api/auth/preferences', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': me.data.csrf_token }, body: JSON.stringify({ preferred_lang: l }) });
}, lg);

/**
 * Attend la fin des animations (0.16.1) : dans WebKit, le volet latéral glisse encore depuis la droite plus d'une seconde
 * après l'ouverture, et sa mesure ferait croire à du texte hors de l'écran. Rend un défaut si rien ne s'est arrêté en 5 s.
 */
async function stable(page) {
  try {
    await page.waitForFunction(() => [...document.querySelectorAll('.ant-drawer-open .ant-drawer-content-wrapper, .ant-modal-wrap .ant-modal')]
      .every((e) => ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(e).transform))
      && document.getAnimations().every((a) => a.playState !== 'running'), null, { timeout: 5000, polling: 100 });
    return null;
  } catch { return 'animation encore en cours après 5 s'; }
}

/** Défauts d'un écran mesuré (commun aux écrans et aux parcours). */
const problemes = (m, { grand = false } = {}) => {
  const pb = [];
  if (m.large > m.W + 1) pb.push(`défilement horizontal (${m.large} px pour ${m.W})`);
  if (m.sort.length) pb.push(`sort de l'écran : ${m.sort.join(', ')}`);
  if (m.petits && !grand) pb.push(`${m.petits} champ(s) en moins de 16 px`);
  if (m.entete > 1) pb.push(`en-tête trop large de ${m.entete} px`);
  if (m.volet > 1) pb.push(`volet trop large de ${m.volet} px`);
  if (m.bulles) pb.push(`${m.bulles} message(s) plus large(s) que leur bulle`);
  if (m.images.length) pb.push(`image(s) qui ne s'affiche(nt) pas : ${m.images.join(', ')}`);
  return pb;
};

const navigateurs = {};
const lancer = async (m) => {
  navigateurs[m] = navigateurs[m] || await (m === 'webkit' ? webkit.launch()
    : chromium.launch(process.env.MOBILE_CHROMIUM ? { executablePath: process.env.MOBILE_CHROMIUM } : {}));
  return navigateurs[m];
};
/** Sessions par compte, reprises d'un moteur à l'autre : une seule connexion par compte (limite de 15 par quart d'heure). */
const sessions = new Map();
async function connecter(navigateur, appareil, user, password) {
  const ctx = await navigateur.newContext({ ...appareil, ignoreHTTPSErrors: true, ...(sessions.has(user) ? { storageState: sessions.get(user) } : {}) });
  // 0.18.0 (point 4) : pas de visite guidée automatique (elle couvrirait les écrans) ; l'écran #visite l'ouvre à la demande.
  await ctx.addInitScript(() => window.localStorage.setItem('gmao.visite.auto', '0'));
  // 0.24.0 : une page tenue par le service worker de l'application échappe à page.route dans WebKit ; la fenêtre
  // « Nouveautés » est donc aussi retirée dans la page même (réponse de /api/auth/me relue par fetch), dès que le
  // drapeau de l'onglet est posé (même règle que la route ci-dessous : rien n'est marqué lu).
  await ctx.addInitScript(() => {
    const f = window.fetch.bind(window);
    window.fetch = async (entree, init) => {
      const r = await f(entree, init);
      const url = typeof entree === 'string' ? entree : entree?.url || '';
      if (!/\/api\/auth\/me(\?|$)/.test(url) || window.sessionStorage.getItem('mc.sansNouveautes') !== '1') return r;
      const j = await r.clone().json().catch(() => null);
      if (!j?.data) return r;
      j.data.nouveautes = [];
      return new Response(JSON.stringify(j), { status: r.status, statusText: r.statusText, headers: r.headers });
    };
  });
  const page = await ctx.newPage();
  const erreurs = [];
  const suivi = { connecte: false, sansNouveautes: false };
  // 0.16.1 : après le premier écran, la fenêtre « Nouveautés » d'une version non encore lue est retirée des réponses,
  // dans ce navigateur seulement : rien n'est marqué lu (le contrôle 1 de la recette reste possible).
  await page.route('**/api/auth/me', async (route) => {
    const r = await route.fetch();
    if (!suivi.sansNouveautes) return route.fulfill({ response: r });
    const j = await r.json().catch(() => null);
    if (j?.data) j.data.nouveautes = [];
    return route.fulfill({ response: r, json: j });
  });
  // 0.24.0 : pendant les écrans « mode avion », les ressources refusées faute de réseau ne sont pas des erreurs.
  page.on('console', (m) => { if (suivi.connecte && m.type() === 'error' && !(page.horsLigneMesure && /ERR_INTERNET_DISCONNECTED|Failed to fetch|Failed to load resource/.test(m.text()))) erreurs.push(m.text().slice(0, 140)); });
  page.on('response', (r) => { if (suivi.connecte && r.url().includes('/api/') && r.status() >= 400) erreurs.push(`${r.status()} ${r.url().replace(B, '')}`); });
  if (sessions.has(user)) await ouvrir(page, `${B}/`);
  else {
    await page.goto(`${B}/login?local=1`);
    await page.fill('input[type=email], input#email, input[autocomplete=username]', user);
    await page.fill('input[type=password]', password);
    await page.keyboard.press('Enter');
    await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
    await charge(page); // 0.18.0 (point 0) : écran d'accueil chargé avant la suite
    sessions.set(user, await ctx.storageState());
  }
  return { ctx, page, erreurs, suivi };
}

const defauts = [];
let nbEcrans = 0;
const nonControles = COMPTES.filter((c) => !c.user).map((c) => c.nom);
// MOBILE_ECRANS=0 : parcours seuls, sans le tour des écrans (mise au point des parcours).
const ECRANS = process.env.MOBILE_ECRANS !== '0';
// 0.19.0 (point 0) : MOBILE_ROUTES=/#visite,/demandes (liste exacte, séparée par des virgules) ne joue que ces écrans,
// pour rejouer vite un contrôle ; le passage de référence se fait toujours sans ce filtre (le résumé le signale).
const FILTRE = (process.env.MOBILE_ROUTES || '').split(',').map((r) => r.trim()).filter(Boolean);
for (const compte of COMPTES.filter((c) => c.user && ECRANS)) {
  let langueInitiale = null;
  // Une seule connexion par compte, reprise par chaque appareil et chaque moteur (0.16.0, 0.16.1).
  for (const [nom, appareil, moteur, options = {}] of APPAREILS) {
    for (const lang of ['fr', 'nl']) {
      const { ctx, page, erreurs, suivi } = await connecter(await lancer(moteur), appareil, compte.user, compte.password);
      const quoi = `${compte.nom} · ${nom} · ${lang.toUpperCase()}`;
      langueInitiale = langueInitiale || await page.evaluate(async () => (await fetch('/api/auth/me').then((r) => r.json())).data.preferred_lang);
      await preferer(page, lang);
      // Fiches (volets) lues par l'API : une demande de la personne et une de l'entité, celle dont le fil est le plus
      // garni (0.15.0) ; une demande « À qualifier » (regrouper, découper) et une demande à valider (0.16.0).
      const fiches = await page.evaluate(async () => {
        const score = async (id) => {
          const r = await fetch(`/api/demandes/${id}/messages`); if (!r.ok) return 0;
          const m = (await r.json()).data || [];
          return m.length + 5 * m.some((x) => x.mentions && x.mentions.length) + 3 * m.some((x) => x.pieces && x.pieces.length) + 2 * m.some((x) => x.interne);
        };
        const ids = async (u) => { const r = await fetch(u); return r.ok ? ((await r.json()).data || []).map((d) => d.id) : []; };
        const meilleure = async (u) => {
          let best = null; let max = -1;
          for (const id of await ids(u)) { const s = await score(id); if (s > max) { max = s; best = id; } }
          return best;
        };
        return { mienne: await meilleure('/api/demandes?limit=20'), entite: await meilleure('/api/demandes?perimetre=entite&limit=20'),
          aQualifier: (await ids('/api/demandes?perimetre=entite&etats=a_qualifier&limit=1'))[0] ?? null,
          aValider: (await ids('/api/demandes/a-valider?limit=1'))[0] ?? null,
          // 0.20.0 (point 5) : une demande de l'entité avec une tâche ouverte ; une équipe de l'entité.
          // 0.21.3 (DV-181) : jamais une demande « À qualifier », dont les tâches ne démarrent ni ne se terminent.
          taches: await (async () => {
            const r0 = await fetch('/api/demandes?perimetre=entite&limit=50');
            // 0.25.0 : jamais une demande dont une tâche est confiée à un prestataire (« Terminer » la terminerait sans fenêtre).
            const liste = r0.ok ? ((await r0.json()).data || []).filter((d) => d.etat !== 'a_qualifier' && d.etat !== 'externe').map((d) => d.id) : [];
            for (const id of liste) {
              const r = await fetch(`/api/demandes/${id}/taches`);
              const ts = r.ok ? ((await r.json()).data || []) : [];
              if (ts.some((t) => t.etat === 'a_faire' || t.etat === 'en_cours') && !ts.some((t) => t.prestataire_id)) return id;
            }
            return null;
          })(),
          equipe: (await ids('/api/equipes?limit=1'))[0] ?? null,
          // 0.36.0 (point 5) : une tâche de l'ouvrier avec une liste de contrôle.
          tacheControles: await (async () => {
            for (const vue of ['jour', 'en_retard', 'a_venir']) {
              const r = await fetch(`/api/taches?vue=${vue}&limit=20`);
              for (const x of (r.ok ? ((await r.json()).data || []) : [])) {
                const f = await fetch(`/api/taches/${x.id}/intervention`); if (!f.ok) continue;
                if ((((await f.json()).data || {}).tache?.controles?.total || 0) > 0) return { id: x.id, vue };
              }
            }
            return null;
          })(),
          // 0.25.0 (étape 21 A) : une demande « Confiée à une entreprise extérieure ».
          externe: (await ids('/api/demandes?perimetre=entite&etats=externe&limit=1'))[0] ?? null,
          // 0.22.0 (point 8) : tâche de l'ouvrier, du jour d'abord, avec le plus de choses à montrer (accès, photos, demandeur).
          tache: await (async () => {
            for (const vue of ['jour', 'en_retard', 'a_venir']) {
              const r = await fetch(`/api/taches?vue=${vue}&limit=20`);
              const liste = r.ok ? ((await r.json()).data || []) : [];
              let best = null; let max = -1;
              for (const x of liste) {
                const f = await fetch(`/api/taches/${x.id}/intervention`); if (!f.ok) continue;
                const d = (await f.json()).data || {};
                const p = await fetch(`/api/taches/${x.id}/photos`);
                const n = p.ok ? (((await p.json()).data || {}).photos || []).length : 0;
                const sc = (d.demande?.acces ? 2 : 0) + (d.demande?.demandeur?.telephone ? 1 : 0) + n + (x.etat !== 'annulee' ? 1 : 0)
                + (d.tache?.signature?.possible ? 3 : 0) + (d.tache?.attente_possible ? 3 : 0);
                if (sc > max) { max = sc; best = x.id; }
              }
              if (best) return { id: best, vue };
            }
            return null;
          })() };
      });
      // Les erreurs comptent à partir d'ici : la lecture des fiches ci-dessus essaie des listes que le compte n'a pas
      // toujours le droit de lire (le chef de service n'a pas les demandes de l'entité).
      suivi.connecte = true;
      // 0.21.5 (E-57) : « visite et menu » contrôle le menu latéral des téléphones, absent sur tablette et bureau.
      const routes = compte.routes(fiches).filter((r) => (!FILTRE.length || FILTRE.includes(r)) && !(options.grand && r === '/#visite-menu'));
      if (nom === APPAREILS[0][0] && lang === 'fr') nbEcrans += routes.length;
      for (const r of routes) {
        const [adresse, action] = r.split('#');
        if (page.horsLigneMesure) await retablirReseau(page);
        await ouvrir(page, B + adresse);
        await page.waitForTimeout(1200);
        // 0.19.0 (point 1) : un écran refusé au compte renvoie ailleurs (accueil) ; il n'est pas compté comme contrôlé.
        const voulu = new URL(B + adresse).pathname;
        const arrive = new URL(page.url()).pathname;
        if (arrive !== voulu) { defauts.push(`${quoi} · ${r} : écran non ouvert, renvoyé vers ${arrive} (compte sans le droit ?)`); continue; }
        const manque = action ? await agir(page, action) : null;
        const fige = await stable(page);
        const m = await page.evaluate(mesurer);
        const pb = [...(manque ? [manque] : []), ...(fige ? [fige] : []), ...problemes(m, options)];
        if (pb.length) defauts.push(`${quoi} · ${r} : ${pb.join(' ; ')}`);
        suivi.sansNouveautes = true;
        await page.evaluate(() => window.sessionStorage.setItem('mc.sansNouveautes', '1')).catch(() => {});
      }
      // 0.24.0 : le dernier écran peut être en mode avion ; réseau rendu avant de remettre la langue.
      if (page.horsLigneMesure) await retablirReseau(page);
      if (erreurs.length) defauts.push(`${quoi} · erreurs : ${[...new Set(erreurs)].join(' ; ')}`);
      if (nom === APPAREILS.at(-1)[0] && lang === 'nl' && langueInitiale) await preferer(page, langueInitiale);
      await ctx.close();
    }
  }
}
// 0.16.1 : parcours complets, un par moteur (WebKit en iPhone SE à 320 px, Chromium en Android à 360 px).
let nbParcours = 0;
if (PARCOURS) {
  const agent = process.env.MOBILE_AGENT_USER;
  const valideur = process.env.MOBILE_VALIDEUR_USER;
  if (!agent || !valideur) defauts.push('parcours : MOBILE_AGENT_USER et MOBILE_VALIDEUR_USER sont requis');
  else {
    const comptes = {
      agent: { user: agent, password: process.env.MOBILE_AGENT_PASSWORD || PASSWORD },
      valideur: { user: valideur, password: process.env.MOBILE_VALIDEUR_PASSWORD || PASSWORD },
      service: { user: USER, password: PASSWORD },
    };
    const controler = async (page) => { const fige = await stable(page); return [...(fige ? [fige] : []), ...problemes(await page.evaluate(mesurer))]; };
    for (const [moteur, appareil] of [['chromium', TOUS[1][1]], ['webkit', TOUS[4][1]]].filter(([m]) => MOTEURS.includes(m))) {
      defauts.push(...await parcours(await lancer(moteur), moteur, appareil, comptes, { B, connecter, controler }));
      nbParcours += 1;
    }
  }
}
for (const n of Object.values(navigateurs)) await n.close();
const moteurs = [...new Set(APPAREILS.map(([, , m]) => m))].join(' et ');
console.log(defauts.length ? defauts.join('\n')
  : `Aucun défaut : ${nbEcrans} écrans, ${APPAREILS.length} appareils (${moteurs}), FR et NL${nbParcours ? ` ; parcours complets sur ${nbParcours} moteur(s)` : ''}${FILTRE.length ? ` (filtre MOBILE_ROUTES : passage partiel)` : ''}.`);
if (nonControles.length) console.log(`Non contrôlé (compte non fourni) : ${nonControles.join(', ')}.`);
process.exit(defauts.length ? 1 : 0);
