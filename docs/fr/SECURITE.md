# Sécurité

Le français fait foi. Grille de la section 10.2 du standard, rejouée à chaque version. « Non joué » veut dire que le contrôle n'a pas tourné.

## 0.38.1 (31/12/2026)

Correctif de la recette de la 0.38.0 (DV-270). Aucune route, aucun droit, aucune migration, aucune dépendance de plus.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Serveur frontal | `location /api/imports` au lieu de `/api/imports/` : mêmes en-têtes, même limite de 5 Mo, qui vaut désormais aussi pour l'adresse nue ; ailleurs 1 Mo | Conforme (vrai nginx, port publié différent du port d'écoute : 301 avant, 401 après sans session) |
| Exposition | Contrôle 3b de `recette.sh` : adresses appelées sans session, en lecture ; rien n'est écrit | Conforme (52 adresses) |
| Fuite d'information | Le refus « est à la ligne N » ne cite que le fichier envoyé par la personne | Conforme (`imports.test.js`) |

Preuve d'échec : code de la 0.38.0 remis, les cinq tests nouveaux échouent, et `recette.sh` donne `3b` en `ECHEC` (`/api/imports:301`).

Non joué : conteneurs ; CodeQL.

## 0.38.0 (30/12/2026)

Étape 32, imports et codes QR (DV-265 à DV-269). Aucune migration, aucune dépendance ; cinq outils MCP ; deux routes de plus hors MCP (E-17, soixante-quatre) ; `nginx.conf` modifié.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Fichiers reçus | Première lecture de fichiers Excel : jugés avant `exceljs` sur leurs octets (ZIP ou texte), 2 Mo, 16 Mo dépliés mesurés pendant la décompression, 2 000 lignes, 60 colonnes, 2 000 caractères par cellule ; macros, `.xls`, mot de passe, DOCTYPE refusés ; formules : seule la valeur gardée ; fichier jamais écrit sur le disque ni en base | Conforme (`imports.test.js`, octets dépliés mesurés) |
| Dépendances | `exceljs` lit désormais des fichiers reçus (E-50) : lecture complète (`xlsx.load`, par `jszip`), pas le lecteur en flux qui appelle `unzipper` ; `unzipper` forcé en ^0.12.4 depuis la 0.28.0 | Conforme ; `npm audit --omit=dev --audit-level=high` : sortie 0 |
| Autorisation | Import : `imports:utiliser` et le droit de la liste, contrôlés avant la lecture du fichier ; services et agents à l'administrateur seul ; module éteint : refus. Lieux d'une personne pour l'administrateur : contrôlé à la route et dans le service | Conforme (`imports-listes.test.js`) |
| Cloison | Tout se cherche dans l'entité active ; un élément ou un agent de l'autre entité est « introuvable », sans confirmer son existence ; code QR d'une entité sans rôle : même 404 qu'un numéro inconnu | Conforme (`imports-listes.test.js`, `qr.test.js`) |
| Intégrité | Simulation annulée par la base ; une ligne refusée n'écrit rien ; un import ne modifie, ne réactive et ne désactive rien | Conforme (décomptes et journal avant et après, dix listes) |
| Injection dans un tableur | Rapport CSV : cellule commençant par `=`, `+`, `-` ou `@` neutralisée | Conforme (`imports.test.tsx`) |
| Codes QR | Adresse et numéro seulement ; aucun droit porté ; aucun service extérieur (règle du standard née de SAGA) ; retour après connexion par `safeNext` | Conforme (`qr.test.js`, `qr.test.tsx`) |
| Requêtes SQL | Aucune requête composée par morceaux | Conforme (`securite.test.js`, qui a arrêté une première version) |

Preuve d'échec : 53 ruptures volontaires (14 au point 1, 24 au point 2, 15 au point 3) ; 52 vues. La dernière, `imports:utiliser` retiré du contrôle, ne se voit pas : tous les rôles qui ont le droit d'une liste ont aussi celui-là aujourd'hui.

Non joué : conteneurs ; vrai téléphone ; fichier réel ; CodeQL.

## 0.37.1 (29/12/2026)

Correctif avant la démonstration (DV-264). Aucune route, aucun droit, aucune migration, aucune dépendance de plus.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Limite de 15 connexions par quart d'heure et par adresse inchangée (standard, section 10.2), réussies comprises ; seul le message change (minutes à attendre). Ne compter que les échecs a été écarté : écart au standard, à soumettre à Renaud s'il est voulu | Conforme (`scenario.test.js`, serveur hors mode test : 15 réponses 401, puis 429) |
| Autorisation | Filtres masqués pour le Lecteur : confort d'affichage ; le serveur refuse toujours `/api/equipes` et `/api/ouvriers` (403) | Conforme (`gestion-lecteur.test.tsx`, `lecteur.test.js`) |
| Commande destructive | `demo.js --scenario` : refusée sans `DEMO_ALLOWED=1`, sans comptes de démonstration, avec une table non prévue, ou sur une base garnie sans `--remplacer` ; aucune route ni outil MCP ne la lance ; journal d'audit jamais vidé, chargement et décomptes inscrits au journal ; fichiers effacés dans le dossier des pièces seulement, après l'enregistrement de la base | Conforme (`scenario.test.js`) |
| Journal | Les gestes simulés s'inscrivent au journal au nom de comptes de démonstration (`is_demo = 1`) et à leur heure simulée ; la ligne `demo.chargement` porte l'heure réelle | Accepté pour une installation d'acceptance ; jamais en production |
| Requêtes SQL | Aucun nom de table inséré dans une requête : vidage écrit en toutes lettres | Conforme (`securite.test.js`) |

Non joué : `demo.js --scenario` en conteneur ; CodeQL.

## 0.37.0 (28/12/2026)

Étapes 30 et 31, contrôles réglementaires et compteurs (DV-255 à DV-262). Migrations `038_controles` et `039_compteurs` ; vingt-neuf outils MCP ; sept routes de plus hors MCP (E-17, soixante-deux) ; `recharts` ajouté à l'interface ; `nginx.conf` modifié.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Types de contrôle : écriture au responsable (`controles:regler`), lecture au service technique ; contrôles : écriture au gestionnaire et au responsable (`controles:gerer`) ; compteurs : relevé à l'ouvrier, au chef d'équipe, au gestionnaire et au responsable (`compteurs:relever`), gestion et consommations au gestionnaire et au responsable (`compteurs:gerer`) ; module éteint : écritures refusées | Conforme (`types-controle.test.js`, `controles.test.js`, `compteurs.test.js`, `modules.test.js`) |
| Cloison | Types, contrôles, passages, remarques, rapports, tableau de conformité, compteurs, relevés et consommations de l'autre entité refusés (403), en lecture et en écriture | Conforme (`cloison.test.js`, liste des routes complète) |
| Fichiers | Rapport de contrôle PDF, JPEG ou PNG, 10 Mo, type lu sur les premiers octets, photo nettoyée de ses métadonnées, PDF à contenu actif refusé, toujours servi en pièce jointe ; `nginx.conf` : route de dépôt ajoutée au bloc à 11 Mo | Conforme (`controles.test.js`, `pieces.test.js`) ; dépôt joué à travers un vrai nginx (1.24, sans conteneur) avec la configuration livrée : PDF de 2 et 9 Mo acceptés, 12 Mo refusé ; avec la configuration de la 0.36.0, les deux premiers étaient refusés |
| Intégrité | Une version légale ne se modifie ni ne s'efface ; un passage ou un relevé s'annule avec un motif et reste lisible ; un même contrôle ou relevé refusé deux fois le même jour ; une fiche par seuil d'un compteur ; un relevé faux et sa fiche annulés rendent le seuil et l'échéance d'avant | Conforme (`controles.test.js`, `compteurs.test.js`) |
| Données (minimisation) | Aucune personne dans un contrôle ni dans un compteur, hors auteur ; journal sans le texte d'une remarque ni le nom d'un fichier ; alerte sans texte libre | Conforme (tests ci-dessus) ; registre dans `docs/fonctionnel/controles.md` et `compteurs.md` |
| Redirection après connexion | `safeNext` refuse aussi un chemin qui porte « // » en son milieu, à l'écran et au serveur | Conforme (`sso.test.js`, `pages.test.tsx`) |
| Requêtes SQL | Contrôle statique des interpolations | Conforme (`securite.test.js`) |
| Dépendances | `react-router` 6.30.6 (verrou seul) : trois avis de moins ; quatre restent, dont un élevé, corrigés seulement en version 7 (E-09). `recharts` ^2.13.0 (verrou 2.15.4), sans avis nouveau, chargé seulement avec le graphique. Serveur : aucune dépendance nouvelle, `npm audit --omit=dev --audit-level=high` en sortie 0 | Conforme pour le serveur ; interface : écart E-09, à soumettre à Renaud |
| Exploitation | `recette.sh` : contrôle 5 (`039_compteurs`, 69 tables), contrôle 6 (contrôles et compteurs refusés sans session) ; montée d'une base 0.36.0 et retour à la 0.36.0 | Conforme, joué sans conteneurs |

Preuves d'échec : protection retirée une à une, le test doit échouer. Serveur : cinq au point 1, six au point 2, quatre au point 3 ; au point 4, vingt-sept vues sur vingt-huit au serveur et cinq sur six à l'interface (les deux autres visent une protection doublée ailleurs). Point 0 : huit à l'interface pour D1 à D5, une pour le verrou de `react-router`, une pour `safeNext`. Non jouées : preuves d'échec des tests d'interface des points 1 à 3.

## 0.36.0 (21/12/2026)

Étapes 28 et 29, préventif et listes de contrôle (DV-247 à DV-253) : plans préventifs, génération des fiches, calendrier annuel, compteur du tableau de bord, création guidée, listes de contrôle et fiche corrective. Migration `037_preventif` ; onze outils MCP ; une route hors MCP (E-17, cinquante-cinq) ; aucune dépendance nouvelle.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Écriture des plans, génération et fiche anticipée : `preventif:gerer` (gestionnaire, responsable) puis module Préventif actif ; lecture des plans et du calendrier : `preventif:gerer` ou `demandes:traiter` ; liste de contrôle : l'intervenant de la tâche et le service technique ; un ouvrier qui n'intervient pas sur la tâche : 404 | Conforme (`preventif.test.js`, `controles-taches.test.js`) |
| Cloison | Plans, calendrier, génération, listes de contrôle et fiche corrective refusés depuis l'autre entité (403) ; génération par entité ; fiche créée dans le registre de l'entité du plan | Conforme (`cloison.test.js` : lectures et écritures nouvelles, `:ordre` compris) |
| Intégrité | Une seule fiche par plan et par échéance (`UNIQUE(plan_id, echeance)`) ; réponse renvoyée par le téléphone jamais jouée deux fois (`X-Action-Id`) ; « Terminée » refusée tant que la liste n'est pas complète (`CONTROLES_INCOMPLETS`), pour l'intervenant comme pour le service ; une fiche corrective par point | Conforme (`preventif-generation.test.js`, `controles-taches.test.js`) |
| Données (minimisation) | Plan sans donnée personnelle hors auteur et dernier modificateur ; journal des réponses sans le contenu des commentaires (points touchés, nombre de non-conformités) ; fiche générée au nom de l'auteur du plan, jamais d'un tiers | Conforme (tests ci-dessus) |
| Requêtes SQL | Contrôle statique : interpolations `${table}`, liste des rôles et `${where}` refusées en route, remplacées par une liste fermée, `json_each(?)` et des filtres paramétrés | Conforme (`securite.test.js`) |
| Traitement planifié | Génération dans le contrôle des alertes (15 minutes, démarrage), sans minuteur de plus (E-53) ; un plan en échec est passé sans arrêter les autres, l'erreur au journal du conteneur | Conforme (`preventif-generation.test.js`) |
| Exploitation | `recette.sh`, contrôle 5 : `037_preventif`, 60 tables ; `nginx.conf` relu : aucun dépôt de fichier nouveau, inchangé | Conforme (`recette.test.js`, rejoué sur une base montée depuis la 0.35.0) |
| Dépendances, infrastructure | Aucune dépendance nouvelle ; Dockerfile, `docker-compose.yml` et `nginx.conf` inchangés | Conforme |

Preuves d'échec : chaque test nouveau a d'abord été joué sur l'état d'avant son code et a échoué :

| Point | Échec constaté avant le code |
| --- | --- |
| 0, remarques de la recette de la 0.35.0 | `fiche-batiment.test.js` (R1, « En retard »), `fiche-batiment.test.tsx`, `plan-pluriannuel.test.tsx` (titre en premier) : en échec au contrôle de départ, chargés pendant le passage |
| 1, plans préventifs | `preventif.test.js` (module absent) ; `preventif.test.tsx` (écran absent) |
| 2, génération | `preventif-generation.test.js` (0/8) ; `preventif.test.tsx`, bouton « Lancer la génération » |
| 3, calendrier et compteur | `preventif-calendrier.test.js` (0/4) ; `calendrier-preventif.test.tsx` (import absent) |
| 4, création guidée | `assistant-preventif.test.tsx` (import absent) |
| 5, listes de contrôle | `controles-taches.test.js` (0/5) ; `liste-controle.test.tsx` (import absent) |
| Livraison, note de version | `notes-version.test.js` sans la note 0.36.0 |

Non couvert par un test : le titre de la liste « Préventif » coupé à 1280 px (vu sur la capture de l'aide, contrôlé par la capture refaite) ; la génération un vrai matin sur NIXUS (serveur arrêté, puis démarré) ; vrai téléphone.

## 0.35.0 (17/12/2026)

Étape 27, patrimoine (DV-238 à DV-245) : équipements, équipement d'une demande, historique, fiche de bâtiment, « Mon bâtiment », documents versionnés et alertes, plans d'étage, plan pluriannuel d'entretien. Migrations `033_equipements` à `036_plan_pluriannuel` ; vingt-trois outils MCP ; huit routes hors MCP (E-17, cinquante-quatre) ; aucune dépendance nouvelle.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Écriture des équipements, de la fiche de bâtiment, des documents et du plan pluriannuel : `lieux:gerer` et module Patrimoine ; lecture des documents : `lieux:gerer`, `demandes:traiter`, `interventions:realiser` ; plan pluriannuel (montants budgétaires) : `lieux:gerer` ou `demandes:traiter` seulement ; historique d'un équipement ou d'un lieu : service technique seulement ; « Mon bâtiment » : bâtiments dont la personne est désignée responsable, sans accès à la fiche d'une demande | Conforme (`equipements.test.js`, `historique-equipements.test.js`, `fiche-batiment.test.js`, `documents-patrimoine.test.js`, `plans-etage.test.js`, `plan-pluriannuel.test.js`) |
| Cloison | Lectures et écritures de chaque ressource nouvelle refusées depuis l'autre entité ; équipement d'une demande du même bâtiment que son lieu (`EQUIPEMENT_HORS_BATIMENT`) ; responsable d'un bâtiment avec un rôle dans l'entité (`RESPONSABLE_SANS_ROLE`) | Conforme (`cloison.test.js` : 22 contrôles de plus, lectures et écritures) |
| Données (minimisation) | Historique et « Mon bâtiment » sans aucun nom de demandeur ni d'ouvrier ; contacts d'un bâtiment rendus seulement à `lieux:gerer` ou `demandes:entite` ; téléphone de la conciergerie jamais au journal ; avis de validité d'un document sans son titre ; nom du fichier d'une version jamais au journal | Conforme (tests ci-dessus, `pages.test.tsx`) |
| Fichiers | Photo d'un équipement : images seulement, nettoyée comme celle d'un lieu (`fichiers.js`, `images.js`) ; version d'un document : PDF, JPEG ou PNG contrôlés sur leur contenu, plafond de l'entité ; fichier servi aux seuls lecteurs du document | Conforme (`equipements.test.js`, `documents-patrimoine.test.js`) |
| Requêtes SQL | Contrôle statique des requêtes : trois interpolations refusées en route (dont `${ORDRE}`), remplacées par des requêtes paramétrées ou des listes fermées | Conforme (contrôle statique des suites) |
| Exploitation | `recette.sh`, contrôle 5 : dernière migration et tables nouvelles attendues (défaut trouvé à la livraison : il attendait encore `032_voir_comme`) ; `nginx.conf` : 11 Mo sur le dépôt de la photo d'un équipement et d'une version de document (défaut trouvé à la relecture : 1 Mo, un PDF de plus de 1 Mo aurait été refusé par nginx hors de l'enveloppe) | Conforme (`recette.test.js`, `pieces.test.js`) ; nginx non joué en conteneurs |
| Dépendances, infrastructure | Aucune dépendance nouvelle ; Dockerfile et `docker-compose.yml` inchangés | Conforme |

Preuves d'échec : chaque test nouveau a d'abord été joué sur l'état d'avant son code et a échoué :

| Point | Échec constaté avant le code |
| --- | --- |
| 0, personne vue nommée au journal | `journal-noms.test.js` sur le code de la 0.34.0 (« « Voir comme » : début, consultation, fin et abandon nomment la personne vue », rejoué à la livraison) |
| 1, équipements | `equipements.test.js`, `equipements.test.tsx` sur la 0.34.0 |
| 2, équipement d'une demande et historique | `historique-equipements.test.js` et tests de la demande sur l'état du point 1 |
| 3, fiche de bâtiment et « Mon bâtiment » | `fiche-batiment.test.js`, `fiche-batiment.test.tsx` sur l'état du point 2 ; garde contre une réponse inattendue du serveur |
| 4, documents versionnés | `documents-patrimoine.test.js` (11/11 en échec sur l'état du point 3) ; interface : import absent, puis garde contre une réponse inattendue |
| 5, plans d'étage | `plans-etage.test.js` (9 en échec, dont 2 refus adaptés) ; `plans-etage.test.tsx` (composant vide : 7/7 en échec) |
| 6, plan pluriannuel | `plan-pluriannuel.test.js` (10/10 en échec ; démonstration en échec sur l'ancien `demo.js`) ; `plan-pluriannuel.test.tsx` (composants vides : 11/13 en échec) |
| Messages antd sans minuterie en test | `avis-fin-de-test.test.tsx` : 0 avis ouvert sur 4 après 10 s avant la correction de `setup.ts` |
| Livraison, contrôle 5 de `recette.sh` | `recette.test.js` : « contrôle 5 : 036_plan_pluriannuel attendue » sur l'ancien `recette-api.js` |
| Livraison, note de version | `notes-version.test.js` sans la note 0.35.0 |
| Livraison, limite nginx | `pieces.test.js` : « bloc des quatre dépôts de fichiers » sur l'ancien `nginx.conf` |

Non couvert par un test : le délai de 2 minutes des sous-processus des tests (`SOUS_PROCESSUS_MAX_MS`) n'a pas pu être vu en action (blocage de `demo.js` non reproduit sur demande) ; la limite nginx n'a pas tourné dans un nginx réel (bac à sable sans conteneurs).

## 0.34.0 (16/12/2026)

« Voir comme » (DV-236) : un rôle voit l'écran d'une personne du rôle juste en dessous, en lecture seule. Migration `032_voir_comme` (trois colonnes de la table des sessions) ; trois routes hors MCP (E-17) ; aucune dépendance nouvelle.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Personnes proposées et vue permise décidées par le serveur seul : rôle juste en dessous (`voit_comme` de `config/roles.json`), même entité active, jamais soi-même ; chef d'équipe : ouvriers des équipes actives dont il est le chef. Pendant la vue : identité de la personne vue et ce seul rôle, sans « demandeur » ni rôle d'instance | Conforme (`voir-comme.test.js`) |
| Intégrité | Toute écriture refusée pendant la vue (403 `VUE_LECTURE_SEULE`), par cookie comme par jeton, MCP compris, sauf la fin de la vue et la déconnexion ; seconde barrière dans la couche d'accès aux données (`lecture-seule.js`) : aucune écriture en base pendant une requête de vue, hors journal et session ; chaque route de lecture parcourue pendant la vue pour les trois rôles vus, aucune n'écrit (le ménage des brouillons, qui écrivait en lisant, est sauté pendant une vue) | Conforme (`voir-comme.test.js`) |
| Cloison | Changement d'entité refusé pendant la vue ; vue limitée à l'entité active ; une personne de l'autre entité jamais proposée ni permise | Conforme (`voir-comme.test.js`) |
| Révocation | Vue arrêtée d'office dès qu'elle n'est plus permise (rôle retiré, compte désactivé, ouvrier sorti de l'équipe, acteur sans le rôle du dessus), contrôlée à chaque requête | Conforme (`voir-comme.test.js`) |
| Journal | Début, fin, arrêt d'office et écrans consultés (chemin sans paramètres, une fois par minute) au nom de l'acteur réel ; déconnexion pendant la vue au nom de l'acteur | Conforme (`voir-comme.test.js`, libellés FR et NL : `i18n.test.ts`) |
| Données (minimisation) | Téléphone de la personne vue non rendu ; nouveautés, changement de mot de passe imposé et préférences d'affichage de la personne vue jamais appliqués ; rien de la personne vue gardé sur l'appareil, rien de l'acteur effacé, aucune action gardée envoyée | Conforme (`voir-comme.test.js`, `voir-comme.test.tsx`) |
| Dépendances, infrastructure | Aucune nouvelle ; `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés | Conforme |

Preuves d'échec : 18 retraits (11 serveur, 7 interface), chacun a fait échouer au moins un test :

| Protection retirée | Échec constaté |
| --- | --- |
| Refus des écritures HTTP pendant la vue | `voir-comme.test.js` (4 tests) |
| Seconde barrière de la base | `voir-comme.test.js` (lecture seule en base) |
| Restriction du chef à ses équipes | `voir-comme.test.js` (5 tests) |
| Exclusion de soi-même | `voir-comme.test.js` (rôle double) |
| Arrêt d'office | `voir-comme.test.js` (vue abandonnée) |
| Consultation au nom de l'acteur | `voir-comme.test.js` (3 tests) |
| Ménage des brouillons sauté pendant la vue | `voir-comme.test.js` (parcours des lectures) |
| Seul rôle vu (au lieu de tous les rôles de la personne) | `voir-comme.test.js` (droits pendant la vue) |
| Déconnexion au nom de l'acteur | `voir-comme.test.js` (déconnexion) |
| Même entité | `voir-comme.test.js` (8 tests) |
| Préférences, téléphone et mot de passe de la personne vue | `voir-comme.test.js` (3 tests) |
| Bandeau de la vue | `voir-comme.test.tsx` (2 tests) |
| « Nouvelle demande » cachée pendant la vue | `voir-comme.test.tsx` |
| Cloche cachée pendant la vue | `voir-comme.test.tsx` |
| Données de l'acteur gardées sur l'appareil | `voir-comme.test.tsx` |
| Préférences sans écriture pendant la vue | `voir-comme.test.tsx` |
| « Voir comme… » réservé à qui peut voir | `voir-comme.test.tsx` |
| Menu du compte réduit pendant la vue | `voir-comme.test.tsx` |

Non couvert par un test : `MaJourneePage` ne garde rien de la personne vue sur l'appareil (relu dans le code ; l'essai dans Chromium n'a rien laissé dans le stockage de l'appareil). Le garde de `SynchroFile` pendant la vue est redondant (les actions gardées sont rangées par personne) : son retrait ne fait échouer aucun test.

## 0.33.1 (15/12/2026)

Correctif de la recette de la 0.33.0 (DV-234) : bon de travail sur une page, configuration obligatoire, ajustement qui demande l'installation, échéance gardée au planning. Sans migration ; aucune route ni aucun outil nouveau ; aucune dépendance nouvelle.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Inchangée : bon d'une demande (cloison et droits de la 0.33.0), planning (`equipes:lire` ou `demandes:traiter`), réservation (règles 1 et 13 à 15) | Conforme (`cloison.test.js`, `installations.test.js`) |
| Intégrité | Un ajustement ajoute le service `installation` actif de l'entité, contrôlé côté serveur et non seulement dans l'interface ; une disposition fixe refuse toujours l'ajustement (409) | Conforme (`installations.test.js`) |
| Données (minimisation) | Planning : échéance et nombre d'ouvriers prévus, aucune donnée personnelle de plus ; bon : mêmes rubriques qu'en 0.33.0 | Conforme |
| Interface | Configuration obligatoire sans violation axe-core (l'`aria-required` posé par antd sur le cadre du Select est retiré, le message « Ce champ est obligatoire » reste) | Conforme (`mise-en-place.test.tsx`) |
| Dépendances, infrastructure | Aucune nouvelle ; `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés | Conforme |

Preuves d'échec : 8 retraits, chacun a fait échouer au moins un test :

| Protection retirée | Échec constaté |
| --- | --- |
| Lignes à la main et cadre du feedback ajustés à la place restante (code de la 0.33.0) | `installations.test.js` (1 : bon sur deux pages) |
| Consigne de la tâche reconnue dans les deux langues (langue du bon seulement) | `installations.test.js` (1 : consigne française répétée sur le bon néerlandais) |
| Ajustement dans la condition qui ajoute le service `installation` | `installations.test.js` (1) |
| Échéance et ouvriers prévus des tâches datées du planning | `installations.test.js` (1) |
| Règle `required` de la configuration (ancienne règle `validator`) | `mise-en-place.test.tsx` (1 : « (optionnel) ») |
| Ajustement dans l'effet qui coche « Installation de la salle » | `mise-en-place.test.tsx` (1) |
| Étiquette « Prête pour » hors des tâches non planifiées | `pages.test.tsx` (1) |
| Jour de l'échéance proposé par « Planifier » | `pages.test.tsx` (1) |

## 0.32.0 (14/12/2026)

Étape 26 bis : mise en place des salles (consignes, plans, éléments à installer), demandée par Thierry le 14/12/2026 (DV-231). Migration `030_etape26bis` ; un outil MCP ; deux routes binaires hors MCP (E-17 à quarante-deux).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Dépôt et retrait d'un plan : `salles:gerer` (403 au demandeur), contrôlé avant la lecture du corps ; lecture : toute personne qui a un rôle dans l'entité (demandeur, ouvrier, service) ; consignes et éléments proposés : `salles:gerer` | Conforme (`mise-en-place.test.js`) |
| Autorisation (cloison) | Lecture, dépôt et retrait du plan d'une salle de l'autre entité : 403 par l'API et le MCP ; `cloison.test.js` étendu (lecture ; dépôt et retrait) | Conforme (`cloison.test.js`, `mise-en-place.test.js`) |
| Fichiers | Plan contrôlé comme une photo (`fichiers.controler` : type réel JPEG ou PNG, taille plafonnée) ; un fichier qui n'est pas une image : 400 ; nom aléatoire, chemin contrôlé ; ancien fichier effacé au remplacement, au retrait et quand la configuration est retirée ; servi `private, no-store`, `inline` | Conforme |
| Données (minimisation) | Consignes et plans : schémas et textes sans donnée personnelle (FAQ : ne photographier personne) ; journal : configuration, type et taille d'un plan, jamais l'image ; plans de démonstration dessinés (aucune photo) | Conforme (`lieux.test.js` : seuls les trois plans fictifs) |
| Intégrité | Consigne dans les deux langues ou aucune (serveur et formulaire) ; éléments à installer : ceux de la salle, encore actifs ; service « installation » ajouté ; un plan par configuration de la salle | Conforme |
| Validation | Schémas fermés (`sallePlanParams`, consignes de 1000 caractères, `installations` de 30 au plus) ; messages FR et NL de deux codes nouveaux | Conforme (`messages-erreurs.test.js`) |
| Interface | Sans violation axe-core (assistant, fiche de gestion) ; défaut ancien corrigé : `aria-required` posé par la règle « required » sur le cadre du Select « Configuration » (aria-allowed-attr) ; à 320 px, image du plan qui élargissait la fiche de la réservation et bouton « Confirmer la réservation » qui sortait de l'écran (mobile:check, vu et corrigé) | Conforme (`mise-en-place.test.tsx`) |
| Dépendances | Aucune nouvelle ; voir `ETAT.md` | Conforme |
| Infrastructure | `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés ; les plans de démonstration sont dans `src/` (copiés dans l'image) | Conforme |

Preuves d'échec : 17 retraits, chacun a fait échouer au moins un test :

| Protection retirée | Échec constaté |
| --- | --- |
| Consigne dans les deux langues (serveur) | `mise-en-place.test.js` (3) |
| Consigne gardée sans consigne reçue | `mise-en-place.test.js` (3) |
| Droit de déposer un plan | `mise-en-place.test.js` (1) |
| Ancien fichier effacé au remplacement | `mise-en-place.test.js` (1) |
| Plan d'une configuration retirée effacé | `mise-en-place.test.js` (1) |
| Élément proposé par la salle | `mise-en-place.test.js` (1) |
| Service « installation » ajouté | `mise-en-place.test.js` (1) |
| Cloison de la salle à la lecture du plan | `mise-en-place.test.js` (1) |
| Consigne de la tâche « installation » | `mise-en-place.test.js` (1) |
| Disposition dans la description | `mise-en-place.test.js` (1) |
| Plan sur le bon de travail | `mise-en-place.test.js` (1) |
| Mise en place sur la fiche d'intervention | `mise-en-place.test.js` (1) |
| Service coché avec un élément (interface) | `mise-en-place.test.tsx` (1) |
| Élément retiré de la liste non proposé | `mise-en-place.test.tsx` (1) |
| Consigne dans les deux langues (formulaire) | `mise-en-place.test.tsx` (1) |
| Éléments envoyés avec la réservation | `mise-en-place.test.tsx` (1) |
| Mise en place dans « Ma journée » | `pages.test.tsx` (1) |

## 0.31.1 (14/12/2026)

Correctif des remarques R1 à R4 de la recette de la 0.31.0 (DV-230). Aucune route, aucun outil MCP, aucune migration, aucune dépendance nouvelle.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation et cloison | Inchangées : la liste « Hors service » reste à qui gère le matériel, dans l'entité active ; le numéro du prêt ajouté est celui du prêt qui a créé la mise hors service, dans la même entité (clé étrangère ; la mise hors service prend l'entité du prêt) | Conforme (`retours-prets.test.js`, `cloison.test.js`) |
| Données (minimisation) | Le numéro du prêt d'une mise hors service est montré à qui gère le matériel, qui voit déjà le prêt ; ni objet, ni bénéficiaire, ni nom | Conforme |
| Intégrité | Tâches de logistique dans l'horaire de l'entité, jours non ouvrés sautés, jamais coupées, jamais dans le passé ; livraison et reprise à l'heure du prêt | Conforme (test du plan à dates fixes) |
| Interface | Récapitulatif de la réservation avec services et remarque ; fenêtre d'annulation qui annonce le prêt joint et la demande de logistique ; sans violation axe-core (assistant de réservation) | Conforme (`materiel.test.tsx`) |
| Dépendances | Aucune nouvelle ; `npm audit --omit=dev --audit-level=high` : voir `ETAT.md` | Conforme |
| Infrastructure | `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés | Conforme |

Preuves d'échec : 7 retraits, chacun a fait échouer au moins un test :

| Protection retirée | Échec constaté |
| --- | --- |
| R1 : préparation placée dans l'horaire | `retours-prets.test.js` (2) |
| R1 : rangement placé dans l'horaire | `retours-prets.test.js` (2) |
| R1 : jour non ouvré sauté | `retours-prets.test.js` (2) |
| R4 : prêt d'une mise hors service rendu par le serveur | `retours-prets.test.js` (1) |
| R2 : services au récapitulatif | `materiel.test.tsx` (1) |
| R3 : prêt joint annoncé à l'annulation | `materiel.test.tsx` (1) |
| R4 : prêt affiché dans la liste | `materiel.test.tsx` (1) |

## 0.31.0 (14/12/2026)

Étape 26 : logistique des prêts en tâches (MAT-04), retour article par article (MAT-05), remise signée et bon de prêt (MAT-06, LNG-06). Facturation d'un manque à un tiers (MAT-07) reportée à l'étape 45. Installée avec la 0.30.0 directement sur la 0.29.0 (DV-217).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Remise, retour, signature, image d'une signature, ajout et suppression d'une photo : `materiel:gerer` (403 au demandeur) ; bon de prêt et fichier d'une photo : le demandeur et qui gère (404 à un autre agent) ; un prêt d'autrui : 404 | Conforme (`retours-prets.test.js`) |
| Autorisation (cloison) | Remise, retour, signature, photo, bon, image d'une signature d'un prêt de l'autre entité : 403 par l'API et le MCP ; `cloison.test.js` étendu (bon, image de signature ; quatre écritures) | Conforme (`cloison.test.js`, `retours-prets.test.js`) |
| Données (minimisation) | Nom de la personne qui reçoit ou signe, remarque du retour, images : jamais au journal (« nom donné », « remarque donnée », taille) ; demande de logistique et de réparation sans l'objet ni le bénéficiaire du prêt ; photos supprimées réellement | Conforme (tests du journal) |
| Intégrité | Remise de sept jours avant le début jusqu'à la fin ; quantités sorties bornées par l'accordée ; unités actives, ni hors service ni sorties ailleurs, en nombre égal à la quantité ; manquant et abîmé bornés par la sortie ; chiffrage au barème par le serveur ; une demande de logistique par prêt (contrôle et index unique partiel) ; signature figée hors de l'état du moment ; dix photos au plus ; rappel et retard une fois chacun ; contraintes `CHECK` qui lient l'état aux dates | Conforme |
| Validation | Schémas fermés (`pretRemise`, `pretRetour`, `pretSignature`, `pretPhoto`, `pretBon`, barème de 0 à 1 000 000 €) ; moment d'une signature contrôlé par expression régulière dans l'adresse ; messages FR et NL des 7 codes nouveaux | Conforme (`messages-erreurs.test.js`) |
| Validation (CodeQL, demande de fusion) | Deux alertes « Type confusion through parameter tampering » sur `debut` et `fin` (catalogue et disponibilité du matériel, code de la 0.30.0) : un paramètre répété arrive en tableau ; déjà refusé par `momentRecu` et par le calcul de l'heure, mais le contrôle était hors de la vue de CodeQL ; contrôle de type écrit en ligne dans `periodeRecue`, puis, les alertes restant ouvertes au second commit, dans `decalerH` même (le point signalé, comme le propose CodeQL) ; test d'un paramètre répété, d'un tableau d'une seule valeur et d'un décalage d'un tableau | Corrigé avant la fusion (`materiel.test.js`) |
| Fichiers | Signature : PNG en adresse de données, type et taille contrôlés, relue ; photo du retour : chemin commun des pièces (contrôle du contenu, nom généré, écriture atomique, droits contrôlés avant la lecture du corps) ; noms de fichier vérifiés avant tout accès disque | Conforme (`retours-prets.test.js`) |
| LLM et MCP | 3 outils (276) ; suppression d'une photo en deux appels ; module éteint : outils retirés et refusés ; E-17 à quarante routes (bon, signature et image, dépôt et lecture d'une photo) | Conforme (`mcp.test.js`) |
| Interface | Remise impossible sans nom ni avec un nombre d'unités faux ; retour bloqué si le manquant et l'abîmé dépassent la sortie ; boutons de remise, de retour, de photo et de suppression absents pour le demandeur ; sans violation axe-core (fenêtres de remise et de retour, fiche) | Conforme (`sortie-retour.test.tsx`) |
| Secrets commités | Aucun secret ni valeur de NIXUS ; captures sur une base de démonstration locale (noms fictifs, `demo.invalid`, signature et photo dessinées) | Conforme |
| Infrastructure | `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés ; essai en conteneurs le 14/12/2026 (Docker 29.10.1, images du `docker-compose.yml`) : 0.29.0 garnie 10/10, installation directe de la 0.31.0 (`028_etape25` puis `029_etape26` au même démarrage), `demo.js --materiel`, 10/10 ; prêt accordé, logistique, remise, retour, réparation et bon à travers nginx ; retour arrière sans restaurer 9/10 (contrôle 5 seul), avec la sauvegarde 10/10 ; remontée 10/10 | Conforme |
| Dépendances | Aucune nouvelle. `npm audit --omit=dev --audit-level=high` : sortie 0 (six avis modérés inchangés) | Conforme |
| Migration | `029_etape26` : `prets` refaite avec ses données (contrainte de clé étrangère gardée, contrôlée) et neuf colonnes ; trois tables ajoutées, huit colonnes dans quatre autres tables ; passée par les tests de migration et par l'installation directe sur une 0.29.0 garnie (données de la 0.29.0 relues après) | Conforme |

Preuves d'échec : 27 retraits d'une protection, un à la fois, chacun a fait échouer au moins un test (quatre tests renforcés après un premier passage où le retrait n'était pas vu : plafond des photos, rappel une fois, prêt en retard, logistique jamais recréée ; un test de l'interface renforcé : photo du demandeur) :

| Protection retirée | Échec constaté |
| --- | --- |
| Cloison d'un prêt (remise, retour, signature, photo, bon) | `retours-prets.test.js` (2) |
| Remise réservée à qui gère | `retours-prets.test.js` (4) |
| Remise au plus tôt sept jours avant le début | `retours-prets.test.js` (1) |
| Quantité sortie au plus l'accordée | `retours-prets.test.js` (4) |
| Unité sortie ailleurs ou hors service refusée | `retours-prets.test.js` (1) |
| Nombre d'unités égal à la quantité sortie | `retours-prets.test.js` (2) |
| Nom de la personne qui reçoit hors du journal | `retours-prets.test.js` (1) |
| Manquant et abîmé au plus la sortie | `retours-prets.test.js` (1) |
| Chiffrage du dégât au barème | `retours-prets.test.js` (1) |
| Manquant mis hors service | `retours-prets.test.js` (1) |
| Hors service de l'abîmé lié à la réparation | `retours-prets.test.js` (1) |
| Signature figée hors de l'état du moment | `retours-prets.test.js` (1) |
| Image d'une signature pour qui gère seulement | `retours-prets.test.js` (1) |
| Dix photos au plus (test renforcé) | `retours-prets.test.js` (1) |
| Rappel de retour une fois (test renforcé) | `retours-prets.test.js` (1) |
| Retard signalé aussi à qui gère | `retours-prets.test.js` (1) |
| Prêt en retard qui occupe jusqu'à maintenant (test renforcé) | `retours-prets.test.js` (1) |
| Une demande de logistique par prêt (test renforcé ; l'index unique reste la seconde couche) | `retours-prets.test.js` (1) |
| Logistique pas avant quatorze jours | `retours-prets.test.js` (1) |
| Logistique annulée avec le prêt | `retours-prets.test.js` (1) |
| Retour bloqué au-delà de la sortie (interface) | `sortie-retour.test.tsx` (1) |
| Remise : autant d'unités que la quantité (interface) | `sortie-retour.test.tsx` (1) |
| Demandeur sans bouton de photo (test renforcé) | `sortie-retour.test.tsx` (1) |
| Demandeur sans suppression de photo (test renforcé) | `sortie-retour.test.tsx` (1) |
| Barème saisi en euros, envoyé en centimes | `sortie-retour.test.tsx` (1) |
| Intention « bon de prêt » avant le bon de travail | `sortie-retour.test.tsx` (1) |
| Type d'une heure contrôlé dans `decalerH` (alerte CodeQL ; le contrôle de `periodeRecue` seul n'a pas de preuve : deux autres couches refusent encore) | `materiel.test.js` (1) |

## 0.30.0 (11/12/2026)

Étape 25 : matériel prêtable (MAT-01), disponibilité (MAT-02), demande de prêt et arbitrage (MAT-03), hors service (MAT-08), matériel avec une salle (MAT-09) ; remarques R1 à R3 de la recette de la 0.29.0. Livrée en archive seulement, à installer avec la 0.31.0 directement sur la 0.29.0 (DV-217).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Écriture du catalogue, des unités, de la photo, du hors service, arbitrage et refus : `materiel:gerer` (403 au demandeur et au gestionnaire technique) ; lecture du catalogue et de la disponibilité : toute personne de l'entité, articles et unités désactivés cachés ; détail des prêts qui occupent un article : qui gère seulement ; un prêt d'autrui : 404 au demandeur | Conforme (`materiel.test.js`, `prets.test.js`) |
| Autorisation (cloison) | Article, disponibilité, calendrier, photo, unité, mise hors service, prêt de l'autre entité : 403 par l'API et le MCP ; écritures dans l'autre entité refusées (12 routes, API et MCP) ; exhaustivité de `cloison.test.js` étendue à `materiel`, `materiel/unites`, `materiel/hors-service`, `prets` ; lieu de stockage, lieu de livraison et demande de réparation de l'autre entité refusés | Conforme (`cloison.test.js`, `materiel.test.js`, `prets.test.js`) |
| Données (minimisation) | Objet, bénéficiaire et remarque d'un prêt lus par le demandeur et qui gère ; jamais au journal ; textes libres d'un article au journal en présence seulement ; motif d'un refus, d'une annulation, d'une désactivation ou d'une mise hors service : « motif donné » seulement | Conforme (tests du journal) |
| Intégrité | Quantité demandée et accordée bornées par le disponible, contrôlé avant et dans la transaction ; un prêt par réservation (index unique partiel) ; prêt et réservation dans la même transaction ; quantité réduite, unité ou article désactivé, mise hors service refusés s'ils feraient manquer un prêt ; contraintes `CHECK` (suivi et quantité, textes FR et NL ensemble, livraison et lieu, quantité accordée au plus demandée) | Conforme |
| Validation | Schémas fermés (`materielCreate`, `materielUpdate`, `uniteCreate`, `horsServiceCreate`, `pretCreate`, `pretConfirmation`, lignes de 30 articles au plus) ; heures « AAAA-MM-JJ HH:MM » contrôlées aussi dans le service (jamais un tableau) ; messages FR et NL des 29 codes nouveaux | Conforme (`messages-erreurs.test.js`) |
| Injections | Requêtes à colonnes constantes (contrôle statique : deux interpolations refusées corrigées en route) ; recherche du catalogue faite en mémoire, sans `LIKE` construit | Conforme (`securite.test.js`) |
| Fichiers | Photo d'un article : même chemin que celle d'un lieu (contrôle du contenu, nom généré, écriture atomique, effacement réel, droits contrôlés avant la lecture du corps) | Conforme (`materiel.test.js`, `cloison.test.js`) |
| LLM et MCP | 21 outils (273) ; désactivation d'un article ou d'une unité, effacement de la photo et annulation d'un prêt en deux appels ; module éteint : outils retirés et refusés ; E-17 à trente-cinq routes (dépôt et lecture de la photo) | Conforme (`mcp.test.js`) |
| Interface | Quantité demandée bornée au disponible ; arbitrage proposé au disponible, « Accorder » refusé sans article ; motif exigé d'un refus et d'une annulation par qui gère ; sans violation axe-core (catalogue, demande de prêt, prêts, arbitrage, assistant de réservation) | Conforme (`materiel.test.tsx`) |
| Secrets commités | Aucun secret ni valeur de NIXUS ; captures sur une base de démonstration locale (noms fictifs, `demo.invalid`) | Conforme |
| Infrastructure | `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés ; dépôt de la photo sous la limite commune des photos | Conforme ; essai en conteneurs **non joué** (à faire avec la 0.31.0) |
| Dépendances | Aucune nouvelle. `npm audit --omit=dev --audit-level=high` : sortie 0 (six avis modérés inchangés) | Conforme |
| Migration | `028_etape25` : cinq tables ajoutées ; `sequences` et `resume_elements` refaites avec leurs données (types « pret ») ; passée par les tests de migration depuis les bases 0.3.1 à 0.22.x ; installation directe sur une 0.29.0 garnie **non jouée** | Partiel |

Preuves d'échec : 16 retraits d'une protection, un à la fois, chacun a fait échouer au moins un test (la double vérification du disponible retirée avec sa seconde couche) :

| Protection retirée | Échec constaté |
| --- | --- |
| Cloison d'un article | `materiel.test.js` (1) |
| Cloison d'un prêt | `prets.test.js` (1) |
| Disponible contrôlé avant et dans la transaction (les deux) | `prets.test.js` (2) |
| Temps de préparation dans la période | `materiel.test.js` (1) |
| Pointe des prêts plutôt que leur somme (test ajouté : deux prêts qui se suivent) | `materiel.test.js` (1) |
| Quantité accordée au plus demandée | `prets.test.js` (4) |
| Hors service refusé s'il manque à un prêt accordé | `materiel.test.js` (1) |
| Fin de la mise hors service avec la demande terminée | `materiel.test.js` (1) |
| Prêt annulé avec sa réservation | `prets.test.js` (1) |
| Motif hors du journal | `materiel.test.js` (1) |
| Module éteint pour les prêts | `prets.test.js` (1) |
| Fichier `.ics` d'annulation au demandeur (R1) | `logistique-fermetures.test.js` (2) |
| R1 et R2 ensemble : code d'avant la correction (courriel sans le fichier et sans la cause) | `logistique-fermetures.test.js` (2) |
| « Une salle » par défaut (R3) | `fermetures-logistique.test.tsx` (1) |
| Message de l'action visé, pas celui d'un test précédent (sous Node 22) | `demandes.test.tsx` (1) |
| Ligne de la note de version liée au module « materiel » | `notes-version.test.js` (1) |

## 0.29.0 (10/12/2026)

Étape 24 : services liés en demande de logistique (SAL-07), participants et invitations d'agenda (SAL-03, SAL-08, M365-06), fermetures (SAL-11), clés et badges (SAL-09), adresses d'agenda et d'écran à jeton (SAL-08, SAL-10, SEC-04) ; remarques R1 à R6 de la recette de la 0.28.0 (DV-226). S'installe directement sur la 0.28.0 (DV-217).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Fermetures, adresses d'agenda et d'écran, clés et remises : `salles:gerer` (403 au demandeur) ; lecture des fermetures : toute personne de l'entité ; participants : collègues actifs qui ont un rôle dans l'entité (`PARTICIPANT_INVALIDE`) ; clé remise à une personne active de l'entité seulement (`CLE_PERSONNE`) ; demande de logistique au nom du demandeur de la réservation, sans circuit de validation, créée par le système seulement | Conforme (`logistique-fermetures.test.js`, `invitations-jetons.test.js`, `cles-badges.test.js`) |
| Autorisation (cloison) | Fermeture, adresses, clé et remise de l'autre entité : 403 par l'API et le MCP ; levée, création et révocation d'adresse, correction, désactivation et retour d'une clé dans l'autre entité : 403 ; fichier d'agenda d'une réservation de l'autre entité : 403. La vérification d'exhaustivité de `cloison.test.js` couvre désormais `salles/fermetures`, `salles/jetons`, `salles/cles` et `salles/remises` (elle aurait laissé passer ces routes) | Conforme (`cloison.test.js`, 176 tests) |
| Accès sans session (SEC-04) | Deux routes publiques ajoutées à la liste fermée `PUBLIC_ROUTES` : `GET /api/affichage/:jeton` et `GET /api/affichage/:jeton/salle.ics`. Jeton de 192 bits (`crypto.randomBytes`), montré une seule fois ; la base garde son empreinte SHA-256 et quatre caractères ; jeton inconnu, révoqué, d'un autre type, salle désactivée ou module éteint : 404 sans raison ; une adresse donne une seule salle, en lecture ; dix actives au plus par salle et par type ; révocation immédiate ; le journal ne porte jamais le jeton | Conforme (`invitations-jetons.test.js`, `securite.test.js`) |
| Données (minimisation) | Flux et écran : heures occupées, « Réservé », fermetures ; jamais l'objet, le demandeur, le bénéficiaire, les participants ni le numéro (UID hachés) ; clé ou badge : type et numéro, rien d'autre (SAL-09) ; demande de logistique : numéro de la réservation et services, jamais l'objet ni les participants ; journal sans nom de personne, sans objet ni texte libre : **le motif d'une annulation de réservation était écrit en clair au journal depuis la 0.27.0, remplacé par `motif_donne`** ; registre RGPD complété (`docs/fonctionnel/salles-reservations.md`) | Conforme (`cles-badges.test.js`, `invitations-jetons.test.js`, libellés du journal dans `pages.test.tsx`) |
| Intégrité | Une demande de logistique par réservation (index unique partiel, création et tâches dans la même transaction) ; une remise ouverte par clé (index unique partiel et contrôle) ; créneau fermé refusé par la règle de la salle et dans la transaction ; fermeture et annulation des réservations touchées dans une transaction ; retard signalé une seule fois ; réservation annulée ou refusée : demande de logistique et tâches « Annulée » par le cycle de vie | Conforme (`logistique-fermetures.test.js`, `cles-badges.test.js`) |
| Validation | Schémas fermés (`fermetureCreate`, `jetonCreate`, `cleCreate`, `cleUpdate`, `remiseCreate` avec heure « AAAA-MM-JJ HH:MM », `participants` d'au plus 50 entiers) ; un champ en plus (titulaire d'une clé) refusé (400) ; messages FR et NL des seize codes nouveaux (`FERMETURE_*`, `PARTICIPANT*`, `JETON*`, `CLE_*`) | Conforme (`messages-erreurs.test.js`, `cles-badges.test.js`) |
| Injections | Requêtes à colonnes constantes (contrôle statique de `securite.test.js`, deux interpolations refusées corrigées en route) ; fichier iCalendar : textes échappés (`;`, `,`, retour à la ligne), lignes repliées ; cellule CSV neutralisée dans l'export des remises | Conforme (`securite.test.js`, `invitations-jetons.test.js`) |
| LLM et MCP | Dix-sept outils (252) ; levée d'une fermeture, révocation d'une adresse et désactivation d'une clé en deux appels ; jeton jamais rendu par `list_jetons_salle` ni par le résumé de révocation ; module éteint : outils retirés et refusés ; E-17 à trente-trois routes | Conforme (`mcp.test.js`, `invitations-jetons.test.js`, `cles-badges.test.js`) |
| Interface | Fermeture : aperçu des réservations touchées avant « Fermer et annuler N réservations » ; adresse en lecture seule, montrée une fois ; « Rendu » et « Révoquer » confirmés ; date ou heure non retenue bloque la remise (règle R1) ; écran d'affichage : état écrit en FR et NL, jamais par la couleur seule ; axe-core sans violation sur les écrans nouveaux ; `mobile:check` (voir `ETAT.md`) | Conforme (`fermetures-logistique.test.tsx`, `invitations-affichage.test.tsx`, `cles.test.tsx`, `saisie-date.test.tsx`) |
| Secrets commités | Aucun secret ni valeur de NIXUS ; captures sur une base de démonstration (noms fictifs, `demo.invalid`) | Conforme |
| Infrastructure | `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés ; la page d'écran passe par le renvoi vers `index.html`, le flux par `/api/` | Conforme (essai en conteneurs au travers de nginx en HTTPS) |
| Dépendances | Aucune nouvelle (iCalendar écrit sans bibliothèque). `npm audit --omit=dev --audit-level=high` : **sortie 0** (six avis modérés inchangés, `glob` et `uuid`, sous le seuil ; E-50) | Conforme |
| Migration | `027_etape24` : une colonne et cinq tables ajoutées, une liste livrée ; rien de retiré. Essai en conteneurs (Docker 29.10.1, images du `docker-compose.yml`) sur une 0.28.0 garnie (demandes, réservations confirmées avec services, en attente, série) : `recette.sh` 10/10 avant ; `backup.sh` ; 0.29.0 posée dessus : `027_etape24` appliquée, deux demandes de logistique créées au premier passage, `recette.sh` 10/10 ; participants, fermeture, adresses, clés et remise par l'API ; écran et flux au travers de nginx en HTTPS (jeton inconnu : 404) ; retour arrière vers la 0.28.0 sans restaurer : démarre, son `recette.sh` 9/10 (contrôle 5 seul), une demande déposée et numérotée, réservations lues ; 0.29.0 reposée sans migration, 10/10, données gardées | Conforme |

Preuves d'échec : 20 retraits d'une protection, un à la fois, chacun a fait échouer au moins un test (une protection doublée retirée avec sa seconde couche) :

| Protection retirée | Échec constaté |
| --- | --- |
| Cloison des jetons : salle de l’autre entité refusée | `cloison.test.js` (3) |
| Jeton révoqué refusé à la lecture publique | `invitations-jetons.test.js` (1) |
| Participants : personne active de l’entité | `invitations-jetons.test.js` (4) |
| Réservations touchées annulées par la fermeture | `logistique-fermetures.test.js` (2) |
| Clé : une remise ouverte à la fois (contrôle du service ; l'index unique rend alors une erreur 500 au lieu du refus) | `cles-badges.test.js` (3) |
| Clé de la salle de la réservation seulement | `cles-badges.test.js` (5) |
| Clé remise à une personne active de l’entité | `cles-badges.test.js` (4) |
| Retard signalé une seule fois | `cles-badges.test.js` (2) |
| Aucun retard signalé module éteint | `cles-badges.test.js` (1) |
| Clés réservées à qui gère les salles | `cles-badges.test.js` (5) |
| Cloison des remises : remise de l’autre entité refusée | `cloison.test.js` (3) |
| Routes publiques des jetons déclarées (liste fermée) | `securite.test.js` (1) |
| Demande de logistique annulée avec la réservation | `logistique-fermetures.test.js` (1) |
| Créneau fermé refusé (règle de la salle et contrôle dans la transaction, les deux couches) | `logistique-fermetures.test.js` (2) |
| Remise : seules les clés libres de la salle proposées | `cles.test.tsx` (1) |
| Remise : date ou heure tapée mais pas retenue arrête l’envoi | `saisie-date.test.tsx` (1) |
| Adresse d’un jeton en lecture seule, montrée une fois | `invitations-affichage.test.tsx` (1) |
| Écran d’affichage : état écrit dans les deux langues | `invitations-affichage.test.tsx` (2) |
| Participants envoyés avec la réservation | `invitations-affichage.test.tsx` (1) |
| Libellé du journal des clés (FR et NL) | `pages.test.tsx` (1) |

## 0.28.0 (10/12/2026)

Point 0 : avis haut sur `unzipper` fermé (E-50). Kit « menu, style et mode d'emploi » de Renaud (E-62) : style clair, menu à groupes repliables, « Trouver un écran », vue « Par thèmes » ou « Par parcours » gardée par personne, mode d'emploi à deux colonnes avec parcours pas à pas. Installée avec la 0.27.0, directement sur la 0.26.0 (DV-217).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | La vue du menu est une préférence de la personne connectée : `PUT /api/auth/preferences` n'écrit que sa propre fiche, liste blanche fermée (`preferred_lang`, `ui_mode`, `theme`, `ui_menu_view`) ; un champ hors liste (`user_role`) est refusé (400). Le menu ne montre que les écrans permis (mêmes droits que les routes) ; une adresse tapée reste contrôlée par le serveur | Conforme (`api.test.js`, `kit.test.tsx`) |
| Validation | `ui_menu_view` : `themes` ou `journey` (schéma), et contrainte `CHECK` en base. Alerte CodeQL de la demande de fusion (quatre « Type confusion through parameter tampering », code de la 0.27.0) : heures et dates contrôlées aussi dans `services/salles.js` et `services/reservations.js` (texte au format `HH:MM` ou `AAAA-MM-JJ`, sinon 400 `VALIDATION`) ; par l'API, un tableau était déjà refusé par le schéma (400) | Conforme (`api.test.js`, `mcp.test.js`, `salles.test.js`) |
| Données | Aucune donnée personnelle nouvelle ; pas de ligne au journal pour une préférence d'affichage ; recherche d'écran faite dans le navigateur, rien n'est envoyé | Conforme |
| LLM et MCP | Un outil (`set_preferences_affichage`, 235) ; parité route-outil étendue à la route ; exclusions inchangées (31) | Conforme (`mcp.test.js`) |
| Interface | Contraste du texte de l'élément choisi d'au moins 4,5:1 en clair et en sombre (palette livrée et palette de secours) ; aucune fiche avec `{` ou `[[` brut ; parcours renvoyant à des procédures existantes ; un seul groupe ouvert ; champ de recherche en 16 px sur téléphone ; `mobile:check` complet (huit appareils, Chromium et WebKit, FR et NL, parcours au doigt) sur l'essai en conteneurs : deux défauts de l'application trouvés et corrigés (Échap dans « Trouver un écran » fermait le tiroir du menu ; panneau de la visite guidée hors de l'écran à 768 et 1280 px), puis rejoués sans défaut ; seules restent les lignes du service worker, refusé par le certificat auto-signé de l'essai (non vérifié ici) | Conforme (`couleurs.test.tsx`, `kit.test.tsx`, `help:check`, `mobile:check`) |
| Secrets commités | Aucun secret ni valeur de NIXUS ; captures refaites sur une base de démonstration (noms fictifs, `demo.invalid`, images dessinées, PDF fictifs) | Conforme |
| Infrastructure | `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés | Conforme |
| Dépendances | `unzipper` forcé en `^0.12.4` sous `exceljs` (`overrides` ; installé : 0.12.5) : l'avis haut GHSA-2756-j7rr-9464 est fermé. `npm audit --omit=dev --audit-level=high` : **sortie 0** (six avis modérés restent, `glob` et `uuid`, sous le seuil). Classeur Excel écrit puis relu (lecture complète et lecture en flux) avec la nouvelle version | Conforme (`dependances.test.js`) |
| Migration | `026_menu_vue` : une colonne ajoutée. Essai en conteneurs (Docker 29.10.1, images du `docker-compose.yml`) sur une 0.26.0 garnie (demandes à tous les états, tâches du jour, en retard, à venir, sans date, photos avant et après, document FR et NL, ticket, garde, absence) : mise à jour, `025_salles` puis `026_menu_vue` au même démarrage, `demo.js` relancé (quatre salles), `recette.sh` 10/10 deux fois ; retour arrière vers la 0.26.0 sans restaurer (images reconstruites) : démarre, listes, tâches et création d'une demande fonctionnent, seul le contrôle 5 de son `recette.sh` échoue ; remontée en 0.28.0 sans nouvelle migration, `recette.sh` 10/10, données gardées. Non fait dans l'essai : `recette.sh` de la 0.26.0 avant la mise à jour, `backup.sh` | Conforme |

Preuves d'échec : 11 retraits d'une protection, un à la fois, chacun a fait échouer au moins un test :

| Protection retirée | Échec constaté |
| --- | --- |
| Heure et date reçues contrôlées comme texte au bon format dans les services des salles et des réservations (alerte CodeQL « Type confusion through parameter tampering » sur la demande de fusion ; le schéma des routes refusait déjà un tableau) | `salles.test.js` |
| `unzipper` forcé en 0.12.4 ou au-delà (ancien verrou, ancien `package.json`) | `dependances.test.js` |
| Schéma fermé de `ui_menu_view` | `api.test.js` |
| Contrainte `CHECK` de la colonne | `api.test.js` |
| `ui_menu_view` dans la liste blanche des préférences | `api.test.js` |
| Outil `set_preferences_affichage` | `mcp.test.js` (2) |
| Un seul groupe ouvert | `kit.test.tsx` |
| Vue du menu envoyée à la fiche | `kit.test.tsx` |
| Renvoi d'un parcours à une procédure existante | `kit.test.tsx` |
| Balise `{…}` existante dans un parcours | `kit.test.tsx` |
| Teinte de l'élément choisi assez claire (contraste) | `couleurs.test.tsx` (2) |

## 0.27.0 (08/12/2026)

Étapes 22 et 23 : catalogue des salles, recherche et semaine (SAL-01, SAL-02, M-15), réservation en trois étapes, doubles réservations refusées, validation, annulation, bénéficiaire tiers (SAL-03, SAL-05, SAL-06, SAL-12, SAL-13), séries (SAL-04) ; remarques R1 à R3 de la recette de la 0.26.0 (DV-222). Livrée en archive ; installée avec la 0.28.0, directement sur la 0.26.0 (DV-217).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Fiche des salles, confirmation, refus, listes « Toutes » et « À valider », annulation de la réservation d'autrui : `salles:gerer` (responsable, gestionnaire des réservations ; 403 au demandeur et au gestionnaire technique) ; lecture des salles et réservation : toute personne qui a un rôle dans l'entité ; réservation d'autrui : 404 au demandeur ; « Mes notifications » limitée aux avis des rôles de la personne (R1, `NOTIFICATION_INCONNUE`) | Conforme (`salles.test.js`, `reservations.test.js`, `gardes-preferences.test.js`) |
| Autorisation (cloison) | Salle, semaine et réservation de l'autre entité : 403 par l'API et le MCP ; modification, désactivation, confirmation, refus et annulation dans l'autre entité : 403 ; recherche et listes limitées à l'entité active ; réservation ou série dans une salle de l'autre entité : 403 ; salle sur un local de l'autre entité : `SALLE_LIEU_INVALIDE` ; rien d'écrit dans l'autre entité. Les routes `salles` et `reservations` manquaient à la vérification d'exhaustivité de `cloison.test.js` : ajoutées | Conforme (`cloison.test.js`) |
| Données (minimisation) | Objet d'une occupation, numéro et état lus par le demandeur et par qui gère seulement, les autres ne voient que les heures ; conflit annoncé avec les heures, jamais qui ; contact d'un tiers jamais exporté (lu sur la fiche) ; journal sans objet ni bénéficiaire ; avis : numéro, salle, créneau (NOT-06) ; ligne d'une note de version d'un module éteint cachée | Conforme (`reservations.test.js`, `notes-version.test.js`) |
| Intégrité | Aucune double réservation, contrôlée dans la transaction sur l'occupation tampons compris (une réservation en attente bloque aussi) ; numéro pris dans la transaction ; série : dates sur le calendrier et l'heure murale de Bruxelles (passage à l'heure d'été et retour à l'heure d'hiver testés), 366 jours et 52 dates au plus, seules les dates possibles enregistrées, un seul avis ; annulation par le demandeur jusqu'au délai de la salle, dates d'une série au délai passé gardées | Conforme (`reservations.test.js`) |
| Validation | Schémas des salles et des réservations (heures `HH:MM`, dates `AAAA-MM-JJ`, `repetition` fermée, `serie` 0 ou 1) ; messages FR et NL de chaque code nouveau (`SALLE_*`, `RESERVATION_*`, `CRENEAU_*`, `SERIE_*`, `NOTIFICATION_INCONNUE`) | Conforme (`messages-erreurs.test.js`) |
| Injections | Requêtes à colonnes constantes (contrôle statique de `securite.test.js`) ; cellule CSV neutralisée dans l'export des réservations | Conforme (`securite.test.js`, `exports.test.js`) |
| LLM et MCP | Quinze outils (234) ; désactivation d'une salle et annulation d'une réservation en deux appels ; aperçu d'une série sans écriture ; module éteint : outils retirés et refusés ; export des réservations hors MCP (E-17, trente et une routes) | Conforme (`mcp.test.js`, `salles.test.js`, `reservations.test.js`) |
| Interface | Rien n'est réservé avant « Confirmer la réservation » ou « Réserver ces N dates » ; les dates impossibles d'une série s'affichent avant, avec leur raison ; un refus du serveur s'affiche en tête, la saisie reste | Conforme (`reservations.test.tsx`, `salles.test.tsx`) |
| Secrets commités | Aucun secret ni valeur de NIXUS ; captures sur une base de démonstration neuve (noms fictifs, `demo.invalid`) | Conforme |
| Infrastructure | `nginx.conf` inchangé ; aucune route de dépôt nouvelle | Conforme |
| Dépendances | Aucune nouvelle. `npm audit --omit=dev --audit-level=high` : **sortie 1** depuis le 07/12/2026 : avis haut GHSA-2756-j7rr-9464 (Zip Slip à la lecture d'une archive) sur `unzipper` 0.10.14, sous `exceljs` 4.4.0 ; correctif en 0.12.4, hors de la plage d'`exceljs` (`^0.10.11`) : il faudrait forcer la version (`overrides`). Chemin non emprunté : `unzipper` ne sert qu'au lecteur de classeur d'`exceljs` (`WorkbookReader`) ; la GMAO écrit des fichiers Excel (`writeBuffer`) et n'en lit jamais | E-50 étendu ; forçage soumis à Renaud (DV-72) ; le travail `tests` de GitHub sera rouge à l'étape d'audit d'ici là |
| Migration | `025_salles` : sept tables ajoutées, `sequences` et `resume_elements` refaites, données gardées. Essai en conteneurs (Docker 29.9.3, images du `docker-compose.yml`) sur une 0.26.0 garnie : `recette.sh` 10/10 avant ; `backup.sh`, mise à jour par les commandes de la note, `025_salles` appliquée, `demo.js` relancé (quatre salles), `recette.sh` 10/10 ; réservation, double réservation refusée, série, confirmation de la série, export et cloison au travers de nginx en HTTPS ; retour arrière vers la 0.26.0 sans restaurer : démarre, contrôle 5 seul en échec, une demande déposée et numérotée sur la table des séquences refaite ; 0.27.0 reposée sans migration, 10/10, réservations gardées | Conforme |
| Recette | Contrôle 9 de `recette.sh` borné à la connexion du contrôle 7 : avant, une connexion du compte dans les cinq dernières minutes, celle d'un passage précédent comprise, le faisait passer (vu en conteneurs ; probable au second passage du 07/12/2026 sur NIXUS) ; relecture jusqu'à 10 s (point 0) | Corrigé (`recette.test.js` ; deux passages à la suite en conteneurs, chacun avec sa connexion) |

Preuves d'échec : 17 retraits d'une protection, un à la fois, chacun a fait échouer au moins un test (1 au point 0, 16 au point 3 ; deux protections doublées retirées avec leur seconde couche) :

| Protection retirée | Échec constaté |
| --- | --- |
| Préférences d'avis limitées aux rôles de la personne (R1) | `gardes-preferences.test.js` |
| Gestion des salles réservée à `salles:gerer` | `salles.test.js` (8) |
| Cloison d'une salle | `cloison.test.js` (7) |
| Salle désactivée lue par qui gère seulement | `salles.test.js` (3) |
| Détails d'une occupation au demandeur et à qui gère seulement | `reservations.test.js` |
| Cloison d'une réservation | `cloison.test.js` (6) |
| Réservation d'un autre lue par qui gère seulement | `reservations.test.js` |
| Listes « Toutes » et « À valider » réservées à qui gère | `reservations.test.js` (2) |
| Aucune double réservation | `reservations.test.js` (4) |
| Annulation du demandeur dans le délai | `reservations.test.js` (2) |
| Série : 52 dates au plus | `reservations.test.js` |
| Contact d'un tiers hors de l'export | `reservations.test.js` |
| Module « Salles » éteint : réservations refusées | `reservations.test.js` |
| Note de version d'un module éteint cachée | `notes-version.test.js` |
| Prochaines réservations d'abord | `reservations.test.js` |
| Cloison de la salle à la réservation (doublée par `salles.get` : retirée seule, rien ne casse ; avec sa seconde couche) | `cloison.test.js` (7) |
| Annulation de la réservation d'autrui (doublée par la lecture refusée : retirée seule, rien ne casse ; avec sa seconde couche) | `reservations.test.js` |

## 0.26.0 (07/12/2026)

Étape 21 B : escalade (PRI-04), clôture automatique (CLO-02), actions groupées (GES-07), fiche fille (GES-10), matrice impact et urgence (PRI-05), modèles de demandes fréquentes (DEM-14), exports des autres listes et versions imprimables (IMP-03, M-16), tournée par bâtiment (PLA-08). Installée sur NIXUS avec la 0.25.0, directement sur la 0.24.0 (DV-217).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Actions groupées, fiche fille et tournée : `demandes:traiter` (agent et chef d'équipe 403 ; le chef d'équipe garde la répartition tâche par tâche) ; modèles de demandes : lecture `demandes:traiter` ou `parametres:gerer`, écriture `parametres:gerer` ; escalade aux seuls porteurs de `demandes:escalade` (permission nouvelle, responsable), à défaut au service ; chaque export avec les droits de sa liste (équipes, ouvriers, prestataires, absences, planning : 403 à l'agent ; utilisateurs, journal, services : administrateur, 403 au gestionnaire) | Conforme (`fermeture-masse.test.js`, `fille-matrice-modeles.test.js`, `exports-listes-tournee.test.js`) |
| Autorisation (cloison) | Actions groupées : une demande de l'autre entité est refusée sans son numéro ; fiche fille et modèle de demande de l'autre entité : 403 (ajoutés à `cloison.test.js`) ; tournée : un bâtiment ou une tâche de l'autre entité donne `TOURNEE_VIDE`, un ouvrier de l'autre entité `OUVRIER_INVALIDE`, rien n'est appris ni écrit ; exports : entité active seule (patrimoine de BB invisible depuis AA) | Conforme (`cloison.test.js`, `fermeture-masse.test.js`, `exports-listes-tournee.test.js`) |
| Données (minimisation) | Impact et urgence jamais rendus au demandeur ; motif d'une absence exporté pour `indisponibilites:gerer` seulement (colonne absente sinon) ; aucune colonne d'export de plus que la liste ; export au journal sans contenu (`export.liste` : liste, format, lignes) ; demandes habituelles lues dans les seules demandes de la personne ; escalade : numéro, lieu, délai (NOT-06) ; modèle de demande au journal sans texte | Conforme (`fille-matrice-modeles.test.js`, `exports-listes-tournee.test.js`) |
| Intégrité | Actions groupées : chaque demande dans sa transaction, contrôles de l'action seule, 50 au plus ; impact et urgence ensemble ou pas du tout (`MATRICE_INCOMPLETE`), danger toujours P1 ; clôture automatique par la table des passages (désactivé : rien), cause gardée ; escalade une fois par demande et par échéance (clé primaire), rattrapage sans avis à l'installation ; tournée : chaque tâche par `taches.affecter` (contrôles, journal, passage de la demande), date pas passée, une tâche refusée n'arrête pas les autres | Conforme (`fermeture-masse.test.js`, `fille-matrice-modeles.test.js`, `exports-listes-tournee.test.js`) |
| Validation | Schémas : 1 à 50 identifiants distincts (actions groupées, tâches d'une tournée), heure `HH:MM`, valeurs fermées d'impact et d'urgence ; schémas d'export dérivés des schémas de liste, sans pagination (400 sur `limit`) ; messages FR et NL de chaque code nouveau (`AUCUNE_TACHE_A_AFFECTER`, `PAS_QUALIFIEE`, `FILLE_IMPOSSIBLE`, `MATRICE_INCOMPLETE`, `TOURNEE_VIDE`, `TACHE_HORS_TOURNEE`) | Conforme (`messages-erreurs.test.js`, `exports-listes-tournee.test.js`) |
| Injections | Requêtes à colonnes constantes ; requête de l'escalade en constante (contrôle statique de `securite.test.js`) ; cellule CSV qui commence par = + - @ ou une tabulation neutralisée, dans les dix exports nouveaux comme dans les quatre anciens | Conforme (`securite.test.js`, `exports.test.js`) |
| LLM et MCP | Neuf outils (219) ; actions groupées, désactivation d'un modèle et tournée en deux appels (`prepare_planifier_tournee` décrit sans écrire) ; dix exports hors MCP (E-17, trente), mêmes lignes par l'outil de chaque liste | Conforme (`mcp.test.js`, `exports-listes-tournee.test.js`) |
| Interface | Impression par le navigateur, sans route ni fichier gardé ; une liste paginée par le serveur dit sur le papier qu'elle n'imprime que la page affichée ; tournée : rien ne part sans ouvrier ni avant « Planifier la tournée » ; impact et urgence envoyés seulement quand le serveur rend la matrice | Conforme (`outils-liste-tournee.test.tsx`, `fille-matrice-raccourcis.test.tsx`) |
| Secrets commités | Aucun secret ni valeur de NIXUS ; captures sur une base de démonstration neuve (noms fictifs, `demo.invalid`) | Conforme |
| Infrastructure | `nginx.conf` inchangé par la 0.26.0 (celui de la 0.25.0 part avec elle) ; aucune route de dépôt nouvelle | Conforme |
| Dépendances | Aucune nouvelle ; `npm audit --omit=dev --audit-level=high` : sortie 0, sept modérées (E-50 étendu : GHSA-c6wh-w8c3-cv3g sur `glob`, même chaîne `exceljs`) | E-50 étendu |
| Migration | `024_etape21b` : trois colonnes et deux tables ajoutées, rien de retiré. Installation directe sur la 0.24.0 essayée en conteneurs (Docker 29.9.3, images du `docker-compose.yml`) sur une base 0.24.0 garnie : `recette.sh` 10/10 avant, `backup.sh`, mise à jour par les commandes de la note, `023_etape21a` et `024_etape21b` appliquées, `recette.sh` 10/10 ; retour arrière vers la 0.24.0 sans restaurer : démarre, contrôle 5 seul en échec ; 0.26.0 reposée sans migration, 10/10 | Conforme |

Preuves d'échec : 26 retraits d'une protection, un à la fois, chacun a fait échouer au moins un test (7 au point 0, 7 au point 1, 9 au point 2, 3 au point 3) :

| Protection retirée | Échec constaté |
| --- | --- |
| Avis d'escalade d'une P1 verrouillé | `fermeture-masse.test.js` |
| Cause de panne gardée à la clôture automatique | `fermeture-masse.test.js` |
| Rattrapage des escalades sans avis à l'installation | `fermeture-masse.test.js` |
| Changement de priorité groupé réservé aux demandes qualifiées | `fermeture-masse.test.js` |
| Une demande refusée n'arrête pas la sélection | `fermeture-masse.test.js` |
| Escalade réservée à P1 et P2 | `fermeture-masse.test.js` |
| Commentaire envoyé avec la mise en attente groupée | `actions-groupees.test.tsx` |
| Fiche fille refusée pour une mère annulée | `fille-matrice-modeles.test.js` |
| Priorité proposée par la matrice | `fille-matrice-modeles.test.js` |
| Impact et urgence ensemble | `fille-matrice-modeles.test.js` |
| Demandes habituelles de la seule personne | `fille-matrice-modeles.test.js` |
| Modèle de demande au journal sans texte | `fille-matrice-modeles.test.js` |
| Fiche fille au nom du demandeur de la mère | `fille-matrice-modeles.test.js` |
| Impact sans urgence jamais envoyé | `fille-matrice-raccourcis.test.tsx` |
| Motif d'une absence exporté pour qui gère seulement | `exports-listes-tournee.test.js` |
| Export des utilisateurs réservé à l'administrateur | `exports-listes-tournee.test.js` |
| Bâtiment d'une tâche (en remontant les lieux) | `exports-listes-tournee.test.js` (2) |
| Heures de la tournée enchaînées | `exports-listes-tournee.test.js` |
| Tâche hors du bâtiment refusée | `exports-listes-tournee.test.js` |
| Une tâche refusée n'arrête pas la tournée | `exports-listes-tournee.test.js` |
| Date passée refusée avant toute affectation | `exports-listes-tournee.test.js` |
| Heures enchaînées dans l'aperçu de la tournée | `outils-liste-tournee.test.tsx` |
| « Imprimer » ouvre l'impression du navigateur | `outils-liste-tournee.test.tsx` |
| Public de chaque ligne de la note de version | `notes-version.test.js` |
| Intention « tournée » de l'assistant | `pages.test.tsx` |
| Capture de l'aide présente en FR et NL | `help.test.ts` (`help:check`) |

## 0.25.0 (04/12/2026)

Étape 21 A : tâche confiée à un prestataire et envoi par courriel (EXT-01 à EXT-03), bons de travail PDF (PLA-07), garde (PLA-09), préférences de notification et résumé quotidien (NOT-03, NOT-05), RGPD-11 ; au point 0, défaut D1 de la recette de la 0.24.0 (DV-219) et indication de dictée. Livrée en archive ; installée plus tard directement sur la 0.24.0 (DV-217).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Prestation, rapports, envoi : service technique (`demandes:traiter`) ; affectation à un prestataire jamais par le chef d'équipe (403) ; bon d'une tâche : service, chef d'équipe pour ses équipes, intervenant ; bon du jour : l'ouvrier pour lui-même, le chef d'équipe pour ses équipes, le service ; gardes : écriture `indisponibilites:gerer`, lecture de toutes par le service et le chef d'équipe, des siennes par les autres ; préférences : la personne seule ; avis verrouillés refusés (409 `NOTIFICATION_VERROUILLEE`) | Conforme (`prestations.test.js`, `gardes-preferences.test.js`) |
| Autorisation (cloison) | Dix routes ajoutées aux contrôles d'entité (sept des tâches, trois des gardes) ; le bon du jour d'une personne sans rôle dans l'entité active rend 404 (son nom ne sort pas, défaut trouvé au point 1 et corrigé) | Conforme (`cloison.test.js`) |
| Données (RGPD-11, minimisation) | Version prestataire du bon et du courriel : ni accès ni clé, ni nom ni téléphone du demandeur sauf case cochée (décochée par défaut), contact = la personne du service qui envoie ; bon : jamais le fil, les notes internes, le motif de priorité ni les coûts ; avis de garde et résumé : numéro, nature, lieu, état, lien (NOT-06) ; aucun texte libre au journal (référence, message, motif) | Conforme (`prestations.test.js`, `gardes-preferences.test.js`) |
| Intégrité | Une tâche à des ouvriers, à une équipe ou à un prestataire, jamais deux (409 `AFFECTATION_DOUBLE`) ; prestataire actif de l'entité (`PRESTATAIRE_INVALIDE`) ; changer de prestataire efface référence et coûts ; passages vers et depuis « externe » seulement par l'affectation ; garde : fin après début, 31 jours au plus, pas de chevauchement pour une même personne ; alerte de garde une fois par demande (`garde_alertes`) ; résumé une fois par jour | Conforme (`prestations.test.js`, `cycle.test.js`, `gardes-preferences.test.js`) |
| Validation | Rapports : PDF, JPEG ou PNG lus sur leurs premiers octets (`fichiers.js`), plafond de l'entité, dix par tâche ; photos de l'envoi : de la demande ou de la tâche, dix, 20 Mo ; coûts entiers en centimes ; dates de garde au format strict ; messages d'erreur FR et NL pour chaque code nouveau (test de garde-fou) | Conforme (`prestations.test.js`, `messages-erreurs.test.js`) |
| Injections | Requêtes à colonnes constantes ; PDF construit par `pdfkit` depuis des champs, caractères hors Windows-1252 remplacés ; pièces jointes lues en mémoire, accès aux fichiers de `nodemailer` toujours fermé ; nom de fichier du rapport généré, nom affiché nettoyé | Conforme (`prestations.test.js`, `courriel.test.js`) |
| LLM et MCP | Onze outils (210) ; envoi au prestataire, suppression d'un rapport et d'une garde en deux appels ; quatre routes de fichiers hors MCP (E-17, vingt) | Conforme (`mcp.test.js`) |
| Interface | Case du demandeur décochée par défaut ; seuls les choix de notification changés partent ; avis verrouillés grisés, « ne se désactive pas » ; session rouverte sans réseau relue au retour sur l'application et toutes les 30 secondes (D1) | Conforme (`prestation.test.tsx`, `notifications-garde.test.tsx`, `file-envoi.test.tsx`) |
| Secrets commités | Aucun secret ni valeur de NIXUS ; prestataires et adresses fictifs (`demo.invalid`) ; captures sur une base de démonstration | Conforme |
| Infrastructure | `nginx.conf` : dépôt d'un rapport ajouté au bloc à 11 Mo. Défaut trouvé au point 3 à la relecture, jamais vu en local (le relais de Claude ne passe pas par nginx) : à 1 Mo, un rapport de 2 Mo était refusé par nginx (413 hors enveloppe), constaté en conteneurs avant correction | Conforme (`pieces.test.js` ; conteneurs : 2 Mo accepté, 10,5 Mo refusé par l'API « Contenu trop volumineux. ») |
| Dépendances | `pdfkit` 0.21.0 (stack, standard 4.2) ; `npm audit --omit=dev --audit-level=high` : sortie 0, deux modérées inchangées (E-50) | E-50 inchangé |
| Migration | `023_etape21a` : sept tables et cinq colonnes ajoutées, rien de retiré. Installation directe sur la 0.24.0 essayée en conteneurs (Docker 29.9.3, images du `docker-compose.yml`) sur une base 0.24.0 garnie : `recette.sh` 10/10 avant, `backup.sh`, mise à jour par les commandes de la note, `023_etape21a` appliquée, `recette.sh` 10/10 ; retour arrière vers la 0.24.0 essayé : démarre sur la base migrée, contrôle 5 de son `recette-api.js` en échec, seul | Conforme |

Preuves d'échec : 15 retraits d'une protection, un à la fois, chacun a fait échouer au moins un test (3 au point 0, 4 au point 1, 6 au point 2, 2 au point 3) :

| Protection retirée | Échec constaté |
| --- | --- |
| Session rouverte sans réseau relue au `focus` et par le minuteur (AuthContext de la 0.24.0) | `file-envoi.test.tsx` (2) |
| Passage vers « externe » par l'affectation | `cycle.test.js` |
| Accès et clé absents de la version prestataire du bon | `prestations.test.js` |
| Cloison du bon du jour (personne sans rôle dans l'entité) | `prestations.test.js` |
| Verrou d'un avis (danger, garde) | `gardes-preferences.test.js` (3) |
| Contrôle « hors des heures de service » | `gardes-preferences.test.js` (2) |
| Cloche filtrée par les préférences | `gardes-preferences.test.js` |
| Un seul résumé par jour | `gardes-preferences.test.js` |
| Demandeur transmis seulement sur choix (RGPD-11) | `prestations.test.js` |
| Seuls les choix changés envoyés | `notifications-garde.test.tsx` |
| Message FR et NL du code `GARDE_DATES` | `messages-erreurs.test.js` |
| Rapport de prestataire dans le bloc nginx à 11 Mo | `pieces.test.js` ; en conteneurs : 413 de nginx sur un PDF de 2 Mo |

## 0.24.0 (03/12/2026)

Étape 20 : application installable (ERG-10), travail sans réseau de l'ouvrier (OUV-07), données gardées sur l'appareil limitées à la journée et aux fiches ouvertes, effacées à la déconnexion (SEC-06), icône de l'application. Installée directement sur la 0.22.1 (DV-217).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | File d'envoi : la réponse gardée d'une action est liée à la personne (`UNIQUE(user_id, cle)`) : le même identifiant envoyé par une autre personne fait l'action pour elle, jamais ne lui rend la réponse d'autrui ; en-têtes acceptés seulement après la session, sur `/api/taches`, en POST et PUT ; une action rejouée repasse par la session et le jeton anti-CSRF. Icône : dépôt et retrait par l'administrateur seul, droit vérifié avant la lecture du fichier | Conforme (`actions-appareil.test.js`, `icone.test.js`) |
| Autorisation (cloison) | Aucune route de données nouvelle ; les actions envoyées plus tard passent par les mêmes routes et services que l'envoi direct, donc par la même cloison | Conforme (`cloison.test.js` inchangé et vert) |
| Données (RGPD, SEC-06) | Sur l'appareil, seulement pour qui a `interventions:realiser` : session réduite (jamais le jeton anti-CSRF, les mentions, les lieux récents, le téléphone), onglets « Aujourd'hui » et « En retard », fiches des tâches ouvertes de ces onglets (30 au plus) ; jamais « À venir », les demandes, les messages ni les images ; effacé à la déconnexion (même sans réseau), à la connexion d'une autre personne, au retrait du droit, au premier lancement d'un autre jour (sauf les actions à envoyer) ; les réponses de l'API ne sont jamais gardées par le service worker. Serveur : `actions_appareil` garde la réponse de l'action (déjà rendue à la personne) 7 jours, puis l'efface. Registre complété (`docs/fonctionnel/interventions.md`) | Conforme (`hors-ligne.test.tsx`, `file-envoi.test.tsx`, `installation.test.tsx`, `actions-appareil.test.js`) |
| Intégrité | Heure du geste : 72 h en arrière et 2 min en avant au plus (400 `FAIT_LE`), jamais avant le début, la pause ou l'attente de la tâche (409 `GESTE_AVANT`) ; l'heure d'arrivée reste celle du journal d'audit et de l'historique de la demande ; une action n'est jouée qu'une fois (rejeu de la réponse gardée, 409 `ACTION_EN_COURS` pendant le premier passage, 5xx jamais gardé) | Conforme (`actions-appareil.test.js`) |
| Validation | `X-Action-Id` : UUID ; `X-Fait-Le` : date ISO ; icône : PNG lu sur ses premiers octets, carré aux dimensions exactes (180, 192, 512), 512 Ko, réencodé sans métadonnées (`cleanPhoto`) ; taille de l'adresse contrôlée (`GET /api/icone/:taille`) | Conforme (`icone.test.js`, `actions-appareil.test.js`) |
| Injections | Requêtes à colonnes constantes ; manifeste construit en JSON depuis les paramètres, servi en `application/manifest+json` ; nom court coupé à la fin d'un mot | Conforme (`icone.test.js`, `securite.test.js`) |
| LLM et MCP | Un outil nouveau (199), `reset_icone` en deux appels ; dépôt de l'icône hors MCP (E-17, seize routes) ; les en-têtes de la file d'envoi ne passent pas par le MCP | Conforme (`mcp.test.js`) |
| Interface | Service worker sans dépendance : `/api/` jamais touché ; navigation réseau d'abord ; caches des versions précédentes effacés ; enregistré seulement dans la version construite. Session rouverte depuis l'appareil sur une absence de réseau seulement, jamais sur un refus du serveur (401). Déconnexion avec des actions non envoyées : avertissement avec leur nombre. Défaut existant depuis la 0.21.5, trouvé par `mobile:check` et corrigé : un nom de compte long élargissait l'en-tête à 1280 px (nom coupé à 160 px, nom complet en infobulle) | Conforme (`installation.test.tsx`, `hors-ligne.test.tsx`, `file-envoi.test.tsx`, `mobile:check`) |
| Secrets commités | Aucun secret ni valeur de NIXUS ; icônes livrées dessinées ; captures sur une base de démonstration | Conforme |
| Infrastructure | `nginx.conf` : `/sw.js` et `/index.html` en `expires -1` (`expires` et non `add_header`, qui effacerait les en-têtes de sécurité) ; vérifié avec les images du `docker-compose.yml` (nginx 1.27.5) : `/sw.js` en `application/javascript`, `Cache-Control: no-cache` (contrôle 2b de `recette.sh`), en-têtes `X-Action-Id` et `X-Fait-Le` transmis par nginx (rejeu constaté au travers de nginx). Certificat : un service worker est refusé sur un certificat non reconnu (constaté dans Chromium contre nginx) ; voir EXPLOITATION.md. Dockerfile, compose, `backup.sh`, `.env` inchangés | Conforme |
| Dépendances | Aucune dépendance nouvelle (IndexedDB, AsyncLocalStorage et service worker sont des fonctions du navigateur et de Node) | E-50 et E-09 inchangés |
| Migration | `022_etape20` : une table ajoutée, rien de retiré. Installation directe sur la 0.22.1 essayée en conteneurs (021 puis 022 au même démarrage, `recette.sh` 10/10) ; retour arrière vers la 0.22.1 essayé : démarre sur la base migrée ; base restaurée par la sauvegarde : 9/9 ; `sw-retrait.js` retire le service worker et les données de l'appareil | Conforme |

Preuves d'échec : 49 retraits d'une protection, un à la fois, chacun a fait échouer au moins un test ou un contrôle (12 au point 0, 14 au point 1, 16 au point 2 ; au point 3 : 5 sur le retrait du service worker, 1 sur le contrôle des téléphones, et la réponse gardée liée à la personne rejouée). Les principales :

| Protection retirée | Échec constaté |
| --- | --- |
| Droit d'administrateur vérifié avant la lecture du fichier de l'icône | `icone.test.js` |
| Icône : PNG seulement (JPEG refusé même sans type annoncé), dimensions exactes, 512 Ko | `icone.test.js` |
| Service worker : `/api/` jamais intercepté ; anciens caches effacés ; navigation réseau d'abord | `installation.test.tsx` |
| Jeton anti-CSRF jamais gardé sur l'appareil | `hors-ligne.test.tsx` |
| Effacement à la déconnexion, à la connexion d'une autre personne, au changement de jour, au retrait du droit | `hors-ligne.test.tsx` |
| Session rouverte depuis l'appareil sur une absence de réseau seulement | `hors-ligne.test.tsx` |
| « À venir » jamais gardé ; 30 fiches au plus | `hors-ligne.test.tsx` |
| Réponse gardée liée à la personne | `actions-appareil.test.js` |
| 5xx jamais gardé ; 409 pendant le premier passage | `actions-appareil.test.js` |
| Fenêtre de l'heure du geste (72 h, 2 min) ; geste antérieur au début ou à la pause refusé | `actions-appareil.test.js` |
| Ordre des gestes : rien n'est envoyé devant une action plus ancienne en attente | `file-envoi.test.tsx` |
| Suite de la même tâche retenue après un refus ; arrêt de l'envoi sur 5xx, 401 ou absence de réseau | `file-envoi.test.tsx` |
| Même identifiant au renvoi d'une action | `file-envoi.test.tsx` |
| Retrait (retour arrière) : caches, base de l'appareil, `unregister`, prise immédiate, blocage de la base sans attente sans fin | `installation.test.tsx` |
| Contrôle des téléphones : service worker absent détecté (« Ma journée » sans réseau en défaut) | `mobile:check`, essai du 03/12/2026 |

Tests : serveur 834/834, interface 532 (+1 sauté) ; `tsc -b` et `a11y` à 0 ; sous Node 20.20.2. Non essayé : Safari sur un iPhone réel (WebKit de Playwright sous Linux seulement) ; signature sans réseau dans un vrai navigateur (tests unitaires seulement) ; import du certificat par `certutil` sur un poste Windows (l'effet d'un certificat reconnu est essayé dans Chromium par l'empreinte admise).

## 0.23.0 (01/12/2026)

Étape 19 : compte rendu de l'ouvrier, mise en attente motivée, demande signalée sur place, répartition par le chef d'équipe, signature du responsable du local, intervenant montré au demandeur, photos « après » seulement pour le demandeur ; limite nginx de 1 Mo corrigée sur quatre routes de dépôt.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (cloison) | Compte rendu, attente, reprise, demande signalée, signature et son image d'une tâche d'une autre entité refusés (403), par l'API et par le MCP | Conforme (`cloison.test.js`, 129 cas) |
| Autorisation | Compte rendu : l'intervenant tant que la tâche est ouverte et le jour de sa fin, le service tant que la demande n'est pas fermée ; attente : intervenant ou service, tâche ouverte, demande dans un état qui le permet ; chef d'équipe : tâches de ses équipes seulement (404 sinon), entre leurs membres, jamais la durée ; signature : intervenant ou service, tâche ouverte, hors attente pour l'intervenant ; lue par le service et l'intervenant, jamais par le demandeur (403) ; un autre ouvrier : 404 | Conforme (`compte-rendu.test.js`, `attente-tache.test.js`, `terrain-chef.test.js`, `signature-tache.test.js`) |
| Données (RGPD) | Jamais au demandeur ni dans un avis ou un courriel : compte rendu, précision d'une attente, signature et nom du signataire ; demandeur : prénom de l'ouvrier seulement si l'entité le règle, jamais son nom de famille ; photos « avant » jamais au demandeur ; journal : longueur du compte rendu, jamais son texte ; ni nom ni image de la signature ; registre complété (`docs/fonctionnel/interventions.md`) | Conforme (tests cités, `photos-taches.test.js`) |
| Validation | Schémas `tacheCompteRendu`, `tacheAttente`, `tacheSignalement`, `tacheSignature`, `signature` des catégories ; image de signature : adresse de données PNG, 150 000 octets, type lu sur les premiers octets, réencodée sans métadonnées (`fichiers.js`) | Conforme (`signature-tache.test.js`) |
| Injections | Requêtes à colonnes constantes ; portée du chef par une constante interpolée (contrôle statique de `securite.test.js`) | Conforme |
| LLM et MCP | Quatre outils nouveaux (198), mêmes fonctions de service ; deux routes de plus hors MCP (E-17, quinze) : la signature, geste fait à l'écran, et son image | Conforme (`mcp.test.js`) |
| Interface | Défaut trouvé à la relecture des captures et corrigé : compteur « 0 / 500 » posé sur le texte d'aide des fenêtres « Mettre en attente », « Terminer » et du compte rendu ; encre de la signature noire sur fond blanc quel que soit le thème (image lisible partout) | Conforme |
| Secrets commités | Aucun secret ni valeur de NIXUS ; captures sur une base de démonstration, images dessinées, noms fictifs | Conforme |
| Infrastructure | `nginx.conf` : bloc `location ~` à 11 Mo pour le complément d'une demande, la pièce d'un message, la photo d'un lieu et la photo d'une tâche (vérifié avec nginx dans le bac à sable, API factice ; refus dans l'enveloppe de l'API à vérifier sur NIXUS) ; Dockerfile, compose, `backup.sh`, `.env` inchangés | Conforme (`pieces.test.js`) |
| Dépendances | Aucune dépendance nouvelle | E-50 et E-09 inchangés |
| Migration | `021_etape19` : colonnes et table ajoutées, rien de retiré ; base de la 0.22.x migrée par le test ; la 0.22.1 redémarre sur une base migrée (essayé sur une copie locale) | Conforme (`compte-rendu.test.js`) |

Preuves d'échec (chaque protection retirée seule, au moins un test échoue) :

| Protection retirée | Échec constaté |
| --- | --- |
| Compte rendu de l'intervenant le jour de la fin seulement | `compte-rendu.test.js` |
| Tâche en attente : ni démarrage ni fin par l'intervenant | `attente-tache.test.js` |
| Demande « En attente » avec le motif de la tâche | `attente-tache.test.js` |
| Portée du chef d'équipe (tâches de ses équipes) | `terrain-chef.test.js` |
| Membre hors équipe refusé | `terrain-chef.test.js` |
| Qualification d'office réservée à l'intervenant | `terrain-chef.test.js` |
| Brouillon de la personne jamais touché | `terrain-chef.test.js` |
| Signature exigée pour terminer | `signature-tache.test.js` |
| Image de la signature refusée au demandeur | `signature-tache.test.js` |
| Signature figée après la fin | `signature-tache.test.js` |
| Image contrôlée par `fichiers.js` | `signature-tache.test.js` |
| Plafond de l'image | `signature-tache.test.js` |
| Ancienne image effacée au remplacement | `signature-tache.test.js` |
| Nom de qui a fait signer réservé au service | `signature-tache.test.js` |
| Signature reprise du domaine par une nature | `signature-tache.test.js` |
| Prénom montré au demandeur selon le réglage | `signature-tache.test.js` |
| Photos « après » seulement pour le demandeur (liste, fichier) | `photos-taches.test.js` |
| « Terminer » ouvre d'abord la signature (écran) | `pages.test.tsx` |
| Ligne « Intervenant » du demandeur (écran) | `demandes.test.tsx` |

Protection redondante, non prouvée seule : exclusion de l'auteur dans l'avis `tache.attente` (déjà faite par la règle 4 d'`avis.js`).

## 0.22.1 (01/12/2026)

Correctif de la recette de la 0.22.0 sur NIXUS (01/12/2026) : D1, les consignes écrites à la qualification, rendues par le serveur, n'étaient pas montrées sur la fiche d'intervention ; R1, texte d'aide des rôles d'un document qui se lisait comme une alerte ; visite guidée posée par-dessus une fiche ouverte par le lien d'un avis ; alerte CodeQL « Incomplete string escaping » de la demande de fusion de la 0.22.0, dans un test, corrigée avant la fusion. Aucune route, aucune donnée, aucune permission, aucune dépendance nouvelle. Environnement : bac à sable de Claude, Node 20.20.2.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Données personnelles | Fiche d'intervention : consignes de la qualification montrées à l'intervenant seulement (déjà rendues par `GET /api/taches/:id/intervention` depuis la 0.22.0, rien de nouveau côté serveur) ; jamais au demandeur | Conforme (`pages.test.tsx`) |
| Requêtes | Test `avis-taches.test.js` : expression régulière construite à partir d'une date remplacée par une comparaison de texte (CodeQL `js/incomplete-sanitization`) | Conforme (constaté sur GitHub après le second commit : à confirmer à la prochaine demande de fusion) |
| Interface | Visite guidée : ni ouverture automatique ni maintien pendant une fenêtre ou un volet ouvert | Conforme (`pages.test.tsx`) |
| Secrets, dépendances | Aucune dépendance nouvelle | Conforme |

### Preuve d'échec des nouveaux tests

- D1 : sans la ligne « Consignes du service » de `MaJourneePage.tsx`, le test nouveau échoue.
- Visite guidée : avec `VisiteGuidee.tsx` de la 0.22.0, le test nouveau échoue (la bulle s'ouvre volet ouvert).
- CodeQL : avec une heure fausse (08:31), le test réécrit échoue.

## 0.22.0 (30/11/2026)

Étape 18 : interface de l'ouvrier (« Ma journée », fiche d'intervention, démarrer, pause, terminer, heures, photos avant et après), avis à l'ouvrier, accès et clé d'un lieu, téléphone du profil, documents de référence de l'aide ; retours R4 et R5 du test orienté utilisateur ; lecture des demandes par le lecteur. Environnement : bac à sable de Claude, Node 20.20.2 ; captures et contrôle des téléphones sur une copie locale à base de démonstration.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (cloison) | Tâches, fiche d'intervention, pauses, heures, photos et documents d'une autre entité refusés (403 ; 404 inconnu), par l'API et par le MCP, y compris pour une personne habilitée dans les deux entités | Conforme (`cloison.test.js`, `interventions.test.js`, `photos-taches.test.js`, `documents.test.js`) |
| Autorisation | Portée : l'ouvrier ses tâches (à lui ou à son équipe), le chef d'équipe aussi celles de ses équipes, le service toute l'entité ; l'intervenant démarre et termine, jamais annuler, remettre à faire, rouvrir ni affecter ; pièces du fil jamais sur la fiche d'intervention ; heures corrigées le jour même par l'intervenant ; photos ajoutées ou retirées jusqu'au jour de la fin ; documents lus selon les rôles cochés (aucun : personne sauf `documents:gerer`) ; accès et clé rendus à qui gère les lieux ou lit les demandes ; lecteur sans aucune écriture | Conforme |
| Validation | Schémas `tacheListe`, `tachePause`, `tacheHeures`, `tachePhoto`, `telephone`, `documentListe/Create/Update/Deactivate/Fichier` ; photo et fichier contrôlés par leur contenu (`fichiers.js`) ; lien `https` seulement ; rôles du catalogue seulement (`ROLE_INCONNU`) | Conforme (`validation.test.js`, `documents.test.js`) |
| Injections | Requêtes à colonnes constantes ; recherche des documents avec `%` et `_` échappés | Conforme (`securite.test.js`, `documents.test.js`) |
| Données (RGPD) | Aucune géolocalisation (`Permissions-Policy: geolocation=()` sur l'API et nginx), aucun classement ni total des heures par ouvrier ; jamais au journal : numéro de téléphone, texte de l'accès, fichier d'une photo, description, lien et nom de fichier d'un document ; photos du demandeur seulement si la qualification les montre ; registre dans `docs/fonctionnel/interventions.md` | Conforme (`rgpd-ouvrier.test.js`, `pointage.test.js`, `photos-taches.test.js`, `documents.test.js`) |
| LLM et MCP | Quatorze outils nouveaux, mêmes fonctions de service ; suppression d'une photo et retrait d'un document en deux appels ; quatre routes binaires de plus hors MCP (E-17, treize) ; 194 outils | Conforme (`mcp.test.js`) |
| Interface | Deux défauts trouvés et corrigés : « 0 » affiché sous « Pause » (drapeau `en_pause` à 0 rendu par `&&` ; les données des tests de l'interface utilisaient `false` au lieu du `0` du serveur), vu sur la capture de l'aide ; onglet « Achterstallig » et son compteur coupés à 320 px en néerlandais, vu par `mobile:check` (libellé « Te laat », passage à la ligne permis sous 400 px) | Conforme (`pages.test.tsx`, `mobile:check`) |
| Secrets commités | Aucun secret ni valeur de NIXUS ; captures sur une base de démonstration, photos dessinées (aucune photo réelle) | Conforme |
| Infrastructure | `nginx.conf` : `location` à 11 Mo pour le dépôt d'un fichier de document, en-tête `Permissions-Policy` ; Dockerfile, compose, `backup.sh`, `.env` inchangés | Conforme (`pieces.test.js`, `rgpd-ouvrier.test.js`) |
| Dépendances | Aucune dépendance nouvelle | E-50 et E-09 inchangés |
| Migration | `019_interventions` et `020_documents` : tables et colonnes ajoutées, rien de retiré | Conforme (suite du serveur) ; la 0.21.5 redémarre sur une base migrée (essayé sur une copie locale) |

Preuves d'échec (chaque protection retirée seule, au moins un test échoue ; jeu rejoué au point 8, en plus des mutations de chaque point) :

| Protection retirée | Échec constaté |
| --- | --- |
| Portée de l'ouvrier (rendue comme celle du service) | `interventions.test.js` (8 échecs) |
| Tâches des équipes du chef | `interventions.test.js` |
| Pièces du fil exclues de la fiche d'intervention | `interventions.test.js` (survivait : assertion ajoutée sur la liste des pièces de la fiche) |
| Heures corrigées le jour même par l'intervenant | `pointage.test.js` |
| Photos ajoutées le jour de la fin au plus tard | `photos-taches.test.js` |
| Photos montrées au demandeur selon la qualification | `photos-taches.test.js` |
| Cloison des photos d'une demande | `cloison.test.js` |
| Lecture d'un document selon les rôles | `documents.test.js` |
| Rôles d'un document cachés à qui ne gère pas | `documents.test.js` |
| Accès et clé rendus à qui gère ou lit les demandes | `pointage.test.js` |
| Numéro de téléphone jamais au journal | `pointage.test.js` |
| En-tête `Permissions-Policy: geolocation=()` | `rgpd-ouvrier.test.js` |

Protections redondantes, non prouvées seules : exclusion de l'auteur dans `avis.tache` (déjà faite par la règle 4 d'`avis.js`) ; contrôle du moment d'une photo dans le service (déjà fait par le schéma de la route) ; filtre des documents retirés pour un lecteur (déjà écarté par la règle de lecture) ; contrôle d'entité du téléchargement d'un fichier de document (déjà fait par la lecture du document).

## 0.21.5 (26/11/2026)

Retours du test orienté utilisateur du 26/11/2026 et de la recette de la 0.21.4 (DV-200 à DV-203). R1 : le contour rouge d'une date refusée disparaissait au retour dans le champ ou dans la fenêtre (classe posée à la main, effacée par React) ; R2 : un lieu proposé d'office partait sans être vu (demande décrite « salle de gym », partie sur « Accueil ») ; R6 : demandes voisines trop nombreuses pour être lues ; E-56 : dernière activité de « Mes demandes » ; E-57 : `mobile:check` à 768 et 1280 px, qui a trouvé deux défauts du livré (en-tête plus large que l'écran de 768 à environ 1100 px ; panneau de la visite guidée hors de l'écran ou collé au bord) ; E-51 : `ci.yml` limité à la lecture du code ; E-37 : minimum de `@playwright/test` ; test instable de `heures-taches.test.js` corrigé dans le test seul.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Validation | Lieu proposé non confirmé : envoi impossible (« il manque : la confirmation du lieu ») ; lieu choisi : confirmé ; date refusée : marque gardée au retour dans le champ, retirée à la frappe ou au choix au calendrier | Conforme (tests, Chromium et WebKit sur copie locale) |
| Données personnelles | `derniere_activite` ne compte jamais une note interne (le demandeur ne la voit pas) ; `proches` et `meme_categorie` sans nom de demandeur (règle de DEM-04 inchangée) | Conforme (`messages.test.js`, `voisines.test.js`) |
| Requêtes | `derniereActivite` : identifiants en paramètres « ? » (`inQ`), règle statique de `securite.test.js` | Conforme (un premier nom de variable refusé par la règle, renommé) |
| Interface | En-tête à la largeur de l'écran de 768 à 1280 px ; visite guidée à 8 px des bords ; téléphones inchangés | Conforme (`mobile:check`, huit appareils) |
| Infrastructure | `ci.yml` : `permissions: contents: read` (alerte CodeQL n° 11) | À constater sur GitHub après l'envoi |
| Secrets, dépendances | Aucune dépendance nouvelle ; minimum de `@playwright/test` relevé (développement seulement, version installée inchangée) | Conforme |

Preuves d'échec :

| Protection retirée | Échec constaté |
| --- | --- |
| `saisieDate.ts` et `ChampDate.tsx` de la 0.21.4 (classe posée à la main) | `saisie-date.test.tsx` : marque perdue au retour dans le champ ; marque gardée après un choix au calendrier (deux tests) |
| Confirmation du lieu retirée de l'envoi (`NouvelleDemandePage.tsx`) | `demandes.test.tsx` : envoi permis avec un lieu proposé non confirmé (deux tests) |
| Note interne comptée dans la dernière activité | `messages.test.js` : « dernière activité : message public oui, note interne non » |
| Même catégorie ignorée dans les demandes proches | `voisines.test.js` : « proches : même local ou même catégorie » |

## 0.21.4 (25/11/2026)

Correctif du contrôle 7 de la recette de la 0.21.3 sur NIXUS (DV-183). Une date tapée et refusée par le champ (99/99/2026), puis quittée sans clic sur un bouton (Tab, clic ailleurs, fenêtre passée à l'arrière-plan), était remplacée en silence par l'ancienne date ; la règle de la 0.21.3 ne voyait plus rien au moment du clic sur « Enregistrer », et l'ancienne date partait (27/11 écrit sur la tâche 10 de la recette, nettoyé depuis). Second défaut trouvé en le corrigeant : une date valable retapée moins de deux secondes après un clic, puis quittée par Tab, était refusée à tort. Corrections : `saisieDate.ts` (contrôle à la sortie du champ, texte du dernier clic oublié à l'entrée) ; `ChampDate.tsx` (message dès la sortie).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Validation | Date invalide puis Tab, clic ailleurs, sortie du champ ou fenêtre à l'arrière-plan : rien n'est envoyé, champ en rouge et message dès la sortie ; heure 99:99 puis Tab : rien n'est envoyé ; « Terminer la tâche », fin 99:99 puis Tab : rien n'est envoyé ; date valable par Tab ou clic direct : envoyée ; invalide puis retapée valable : envoyée ; refus puis choix au calendrier : envoyée (vrais claviers et souris, Chromium et WebKit, 7 cas × 2 moteurs et 3 cas complémentaires, copie locale) | Conforme (`saisie-date.test.tsx`, `demandes.test.tsx`) |
| Interface | Un seul message à la fois ; marque effacée à la frappe suivante ; téléphones (6 appareils émulés, 2 moteurs) sans défaut | Conforme (`mobile:check`, émulation) |
| Secrets, infrastructure, dépendances, serveur | Inchangés (note de version seulement) | Conforme |

Preuves d'échec :

| Protection retirée | Échec constaté |
| --- | --- |
| Contrôle à la sortie du champ (`saisieDate.ts` de la 0.21.3) | `saisie-date.test.tsx` : date refusée puis quittée ni marquée ni bloquante (deux tests) |
| Oubli du texte du dernier clic à l'entrée | `saisie-date.test.tsx` : date valable retapée après un clic refusée à tort |
| `saisieDate.ts` et `ChampDate.tsx` de la 0.21.3 | `demandes.test.tsx` : affectation, 99/99/2026 puis sortie du champ, l'ancienne date part |

## 0.21.3 (25/11/2026)

Correctif issu de l'audit du cahier des charges (`claude/AUDIT-CDC-0.21.2.md`, M-01 à M-04 ; DV-176, DV-179 à DV-182). Une demande rouverte ou en attente restait dans son état quand sa dernière tâche se terminait (CYC-03) ; le service technique n'était averti d'aucune demande nouvelle, danger compris ; Alt+Flèche bas ne rouvrait pas le calendrier après Échap ; un clic sur l'icône d'un champ de date rempli effaçait la date (la croix prenait sa place au survol) ; hors de « Terminer la tâche », une date ou une heure tapée et refusée par le champ était remplacée en silence par l'ancienne valeur.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Contrôle d'accès | Le nouvel avis va au seul service technique de l'entité de la demande (`demandes:traiter`), jamais au demandeur, au chef ni à l'auteur de l'action ; pas avant l'accord du chef d'une demande à valider | Conforme (`avis.test.js`) |
| Données | Avis et courriel sans description ni nom (numéro, lieu, délai, lien) | Conforme (`avis.test.js`, NOT-06) |
| Cycle de vie | Deux passages ajoutés au catalogue, sans migration ; tâche d'une demande à qualifier refusée au démarrage et à la fin (API et MCP), rien d'écrit | Conforme (`taches.test.js`, `cycle.test.js`) |
| Validation | Une date ou une heure non retenue bloque l'envoi de tout formulaire qui en enregistre (vrais claviers, Chromium et WebKit : date, heure, fin de période invalides refusées ; valides envoyées ; rien tapé, sans délai) | Conforme (`saisie-date.test.tsx`, `demandes.test.tsx`) |
| Interface | Alt+Flèche bas rouvre après Échap (date, heure, période, trois fois de suite) ; clic sur l'icône d'un champ rempli : date gardée | Conforme (`saisie-date.test.tsx`, vrais claviers et souris) |
| Secrets, infrastructure, dépendances | Inchangés | Conforme |

Preuves d'échec :

| Protection retirée | Échec constaté |
| --- | --- |
| Catalogue des passages de la 0.21.2 | `taches.test.js` : « Rouverte » et « En attente » restent dans leur état |
| Règle 6 bis de `services/taches.js` | `taches.test.js` : la tâche d'une demande à qualifier démarre |
| `TachesDemande.tsx` de la 0.21.2 | `demandes.test.tsx` : « Démarrer » proposé sur une demande à qualifier |
| Avis au dépôt (`nouvelleAuService` dans `depot()`) | `avis.test.js` : aucun avis au service |
| Avis à la validation par le chef | `avis.test.js` : aucun avis au service après l'accord |
| Exclusion de l'auteur | `avis.test.js` : le gestionnaire qui encode est averti de sa propre demande |
| `ChampDate.tsx` de la 0.21.2 | `saisie-date.test.tsx` : Alt+Flèche bas sans effet ; icône à droite |
| Appel de `useSaisieRetenue()` dans l'affectation | `demandes.test.tsx` : la date 99/99/2026 laisse partir l'affectation |

## 0.21.2 (24/11/2026)

Correctif de la recette de la 0.21.1 sur NIXUS (DV-177). Sur un PC, le calendrier d'Ant Design s'ouvrait dès qu'on touchait un champ de date et recouvrait ce qui suit : dans « Terminer la tâche », un clic sur « Fin du travail » tombait dans les heures du calendrier du début et changeait le début sans qu'on le voie (08:00 tapé, 12:00 retenu sur la copie locale) ; la fin tapée n'allait nulle part ; un clic sur « Terminer » ne faisait rien. Cause probable de l'anomalie du 23/11/2026. Second défaut trouvé en le corrigeant : un vrai clic de souris fait perdre le focus au champ dès l'appui, avant l'événement « click » ; la règle de la 0.21.1 ne jouait donc que pour les clics pilotés, et le premier clic sur « Terminer » était refusé en silence. Corrections : `components/ChampDate.tsx` (`ChampDate`, `ChampHeure`, `ChampPeriode`) pour tous les champs de date, d'heure et de période (calendrier par l'icône ou Alt+Flèche bas sur PC, comportement d'origine sur écran tactile, Échap ferme le calendrier sans fermer la fenêtre) ; `installerSaisieDate()` écoute aussi `pointerdown` et `mousedown`.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Validation | Ce qui part est ce qui est affiché, avec de vrais clics de souris aux positions réelles : début et fin tapés sans Entrée puis clic direct sur « Terminer » (Chromium et WebKit) ; heure impossible : « Date ou heure non retenue », rien n'est envoyé ; scénarios de la 0.21.1 (Entrée, sans Entrée, Tab, clic piloté) rejoués ; affectation (date et heure) et absence (du, au) tapées sans Entrée puis clic direct | Conforme (copie locale, `saisie-date.test.tsx`) |
| Interface | Calendrier caché au toucher et à la frappe sur PC, affiché par l'icône et par Alt+Flèche bas, fermé par Échap sans fermer la fenêtre ; sur écran tactile, calendrier au toucher et champ en lecture seule ; plus aucun `DatePicker`, `TimePicker` ni `RangePicker` direct (inventaire) | Conforme |
| Secrets, infrastructure, dépendances, serveur | Inchangés | Conforme |

Preuves d'échec :

| Protection retirée | Échec constaté |
| --- | --- |
| Calendrier caché sur PC (`display: none` retiré de `ChampDate.tsx`) | `saisie-date.test.tsx` : calendrier affiché au toucher du champ |
| Écoute de l'appui (`pointerdown`, `mousedown`) retirée d'`installerSaisieDate()` | `saisie-date.test.tsx` : aucune Entrée envoyée au champ à l'appui du bouton |
| Un `DatePicker` direct dans un formulaire | `saisie-date.test.tsx` : inventaire en échec |

## 0.21.1 (24/11/2026)

Correctif de l'anomalie de la recette de la 0.21.0 (DV-173) : dans « Terminer la tâche », une heure tapée sans Entrée puis un envoi sans que le champ perde le focus enregistrait l'heure préremplie (maintenant) au lieu de l'heure affichée, sans erreur. Reproduit sur la copie locale dans Chromium et WebKit (fin affichée 09:00, envoyée 09:55). Règle pour toute l'application (`saisieDate.ts`, posée dans `main.tsx`) : avant tout clic et tout envoi venus d'ailleurs que du champ, le champ de date ou d'heure actif reçoit Entrée (texte valide retenu) puis perd le focus ; la fenêtre « Terminer la tâche » refuse l'envoi quand le texte affiché au moment du clic n'est pas la valeur retenue (« Date ou heure non retenue »). Aucune migration, aucune route, aucune dépendance, aucune permission nouvelle ; serveur inchangé hors numéro de version et note.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Validation | Ce qui part est ce qui est affiché : heure tapée retenue avant l'envoi ; texte non retenu (format faux, date future) bloqué à l'écran ; le serveur garde ses contrôles (fin après début, jamais dans le futur) | Conforme (`demandes.test.tsx`, `saisie-date.test.ts`, copie locale) |
| Données | Plus d'heure réelle enregistrée différente de celle affichée | Conforme |
| Interface | `mobile:check` complet rejoué (la règle agit sur tous les clics) | Voir `ETAT.md` |
| Secrets, infrastructure, dépendances | Inchangés | Conforme |

Preuves d'échec :

| Protection retirée | Échec constaté |
| --- | --- |
| Règle posée au démarrage (`installerSaisieDate` retirée de `setup.ts`) | `demandes.test.tsx` : fin envoyée à l'heure préremplie au lieu de 10:30 |
| Perte du focus seule, sans Entrée (premier essai) | `demandes.test.tsx` : même échec (rc-picker ne retient le texte que deux images plus tard) |
| Contrôle du texte non retenu dans « Terminer la tâche » | `demandes.test.tsx` : heure impossible envoyée avec l'heure préremplie |

## 0.21.0 (20/11/2026)

Étape 17 : remarques de la recette 0.20.0 (saisie des dates, bouton « Modifier la qualification », journal) ; heures réelles des tâches ; indisponibilités des ouvriers ; planning semaine et jour ; tâches non planifiées et conflits ; date annoncée au demandeur. Environnement : bac à sable de Claude, Node 22 ; parcours `ci.yml` rejoué sous Node 20.20.2 ; copie locale (API Node en production et relais HTTPS) partie d'une base de la 0.20.0.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (cloison) | Indisponibilités d'une autre entité : lecture, modification, suppression refusées (403 ; 404 inconnue), par l'API et par le MCP ; ouvrier d'une autre entité refusé (409) ; planning d'une autre entité : ni ouvriers, ni équipes, ni tâches ; absence d'un ouvrier des deux entités notée dans l'autre : sans effet sur le planning, les ouvriers proposés et les conflits | Conforme (`cloison.test.js`, `indisponibilites.test.js`, `planning.test.js`) |
| Autorisation | Indisponibilités : écriture `indisponibilites:gerer` (gestionnaire, responsable), lecture aussi `equipes:lire` ; motif rendu seulement à qui gère (PLA-04) ; planning `equipes:lire` ou `demandes:traiter`, demandeur et ouvrier refusés (403) ; déplacements par l'affectation existante (`demandes:traiter`) ; le demandeur ne lit que la date, jamais les ouvriers | Conforme |
| Validation | Schémas `tacheEtat` (début, fin en date-heure), `indispoCreate/Update/List`, `planningQuery` ; heures réelles : fin après début, jamais dans le futur (une minute de tolérance), refusées hors de « Terminer » ; absence : un an au plus, demi-journée sur un seul jour, chevauchement refusé ; période du planning de 1 à 14 jours | Conforme |
| Injections | Requêtes à colonnes constantes ; listes `IN` construites par des marques de paramètres | Conforme (`securite.test.js`) |
| Données (RGPD) | Motif d'une absence jamais au journal (`motif_change` 0 ou 1) ni montré au chef d'équipe, au planning ou aux ouvriers proposés ; aucun texte libre sur une absence ; heures réelles au journal du passage, sans texte ; avis de date modifiée sans nom d'ouvrier ; registre dans `docs/fonctionnel/taches-planning.md` | Conforme |
| LLM et MCP | Six outils nouveaux, mêmes fonctions de service ; suppression d'une absence en deux appels ; 180 outils | Conforme (`mcp.test.js`) |
| Interface | `mobile:check` complet : 66 écrans, six appareils, parcours sur deux moteurs, sans défaut ; défauts trouvés à la relecture des captures et corrigés : libellé « Au (facultatif) (optionnel) », bouton « Verplaatsen » hors de sa carte en NL | Conforme |
| Secrets commités | Aucun secret ni valeur de NIXUS ; captures sur une base de démonstration | Conforme |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | Aucune dépendance nouvelle | E-50 et E-09 inchangés |
| Migration | `018_planning` sur une base 0.20.0 : table et colonnes ajoutées, date annoncée reprise sans avis, pas de relance ; la 0.20.0 redémarre sur la base migrée | Conforme (`date-prevue.test.js`, copie locale) |

Preuves d'échec (chaque protection retirée seule, au moins un test échoue) :

| Protection retirée | Échec constaté |
| --- | --- |
| Cloison de `indisponibilites.get()` | `indisponibilites.test.js`, `cloison.test.js` |
| Motif retiré pour qui ne gère pas | `indisponibilites.test.js` |
| Motif absent du journal (création) | `indisponibilites.test.js` |
| Droit `indisponibilites:gerer` pour écrire | `indisponibilites.test.js` |
| Refus du chevauchement | `indisponibilites.test.js` |
| Droit de lecture du planning | `planning.test.js` |
| Cloison des absences du planning | `planning.test.js` (survivait au premier passage : test ajouté pour un ouvrier des deux entités) |
| Cloison des absences lues par la suggestion et les conflits (`duJour`) | `planning.test.js` |
| Cloison des tâches du planning | `planning.test.js` |
| Heures réelles jamais dans le futur | `heures-taches.test.js` |
| Fin après début | `heures-taches.test.js` |

## 0.20.0 (19/11/2026)

Étape 16 : correctifs de la recette 0.19.0 ; tâches d'une demande ; affectation ; « Planifiée » ; suggestion d'affectation ; filtres par équipe et par ouvrier. Environnement : bac à sable de Claude, Node 22 ; copie locale (API Node en production et relais HTTPS) partie d'une base de la 0.19.0.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (cloison) | Tâches d'une demande de l'autre entité, tâche de l'autre entité : lecture, création, modification, passage, affectation, suggestion refusés (403 ; 404 inconnue), par l'API et par le MCP ; corps de métier, ouvrier ou équipe d'une autre entité refusés (409) ; filtres `equipe_id` et `ouvrier_id` d'une autre entité : liste vide | Conforme (`cloison.test.js`, `taches.test.js`) |
| Autorisation | Lecture `demandes:entite`, écriture `demandes:traiter` ; demandeur et ouvrier refusés (403) ; le demandeur ne reçoit ni les tâches ni le nom des ouvriers (seulement `intervention_prevue_le`) ; « Planifiée » jamais par la route des passages (`TRANSITION_PAR_ROUTE`) | Conforme |
| Validation | Schémas `tacheCreate/Update/Etat/Affectation/Suggestions` ; titre 3–200, durée 15–10 080, motif d'annulation obligatoire et seulement pour annuler, dix ouvriers au plus, date réelle, heure HH:MM avec une date, date nouvelle jamais passée ; filtres entiers ≥ 1 | Conforme |
| Injections | Requêtes à colonnes constantes ; filtres par paramètres liés | Conforme (`securite.test.js`) |
| Données (RGPD) | Titre, consignes et motif d'une tâche jamais au journal (longueur ou « donné » seulement) ; ouvriers au journal par identifiant, nommés à la lecture ; demandeur sans nom d'ouvrier | Conforme |
| LLM et MCP | Sept outils nouveaux, mêmes fonctions de service ; passage d'une tâche en deux appels ; plafond de 60 appels par minute désormais testé | Conforme (`mcp.test.js`) |
| Interface | Visite guidée transparente aux touchers ; `mobile:check` : 61 écrans ; défaut trouvé et corrigé : panneau du calendrier hors de l'écran à 320 px | Conforme |
| Secrets commités | Aucun secret ni valeur de NIXUS ; captures sur une base de démonstration | Conforme |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | Aucune dépendance nouvelle | E-50 et E-09 inchangés |
| Migration | `017_taches` sur une base 0.19.0 : tables créées, demandes intactes, passage désactivé gardé désactivé, pas de relance | Conforme (`taches.test.js`, copie locale) |

Preuves d'échec (chaque protection retirée seule, au moins un test échoue) :

| Protection retirée | Échec constaté |
| --- | --- |
| Calque de la visite transparent aux touchers (`index.css`) | `mobile:check` « bouton du menu inutilisable pendant la visite » |
| Cloison de `taches.load()` et de `demandeDe()` (ensemble) | `taches.test.js`, `cloison.test.js` |
| Contrôle « Travaux terminés » avec une tâche ouverte | `taches.test.js` |
| Contrôle des ouvriers de l'entité (`porteurs`) | `taches.test.js` (`OUVRIER_INVALIDE`) |
| Plafond MCP relevé | `mcp.test.js` (61e appel accepté) |
| Filtre équipe : clause des membres ; filtre ouvrier : clause de ses équipes ; tâches annulées (équipe, ouvrier) | `taches.test.js` (quatre échecs distincts) |
| Clés `equipe_id`, `ouvrier_id` retirées du schéma, de `CLES_FILTRES`, de `NOMBRES` | `taches.test.js`, `demandes.test.tsx` |
| Panneau du calendrier centré (`index.css`) | `mobile:check` « calendrier hors de l'écran » (320 px, deux moteurs) |

Non prouvé : la borne à l'entité dans les sous-requêtes des filtres (redondante avec celle de la liste : la retirer ne change aucun résultat).

## 0.19.0 (18/11/2026)

Étape 15 : correctifs de la recette 0.18.0 ; corps de métier et compétences ; équipes, membres et horaires ; profil des ouvriers ; prestataires externes ; corps de métier des catégories et à la qualification. Environnement : bac à sable de Claude, Node 22 ; copie locale (API Node et relais HTTPS) partie d'une base de la 0.18.0.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (cloison) | Équipe, prestataire et ouvrier d'une autre entité : lecture, modification, désactivation refusées (403 ; 404 pour un ouvrier qui n'est pas de l'entité), par l'API et par le MCP ; listes séparées ; valeurs de liste (corps de métier, compétences) de l'entité seulement (409 `VALEUR_INVALIDE`) | Conforme (`equipes.test.js`, `prestataires.test.js`, `corps-categories.test.js`) |
| Autorisation | Lecture : `equipes:lire`, `prestataires:lire` ; écriture : `equipes:gerer`, `prestataires:gerer` (responsable) ; demandeur, ouvrier et chef d'équipe refusés selon le cas ; chef d'une équipe : `equipes:diriger` ; membre : `interventions:realiser` (409 sinon) ; corps de métier d'une catégorie : `categories:gerer` | Conforme |
| Validation | Schémas `equipeCreate/Update`, `ouvrierUpdate`, `prestataireCreate/Update` ; horaire : jour 1 à 7, « HH:MM », un créneau par jour, début avant la fin ; numéro d'entreprise : dix chiffres, 0 ou 1 en tête, clé modulo 97, unique dans l'entité ; courriel et téléphone au format ; nom fait d'espaces refusé | Conforme |
| Injections | Requêtes à colonnes constantes (contrôle statique de `securite.test.js`) ; aucune interpolation de valeur | Conforme |
| Données (RGPD) | Compétences des ouvriers (habilitations professionnelles) et contacts des prestataires : lus par le service technique seul ; corps de métier d'une demande retiré de la fiche du demandeur ; journal : identifiants seulement, nommés à la lecture par l'administrateur ; coordonnées du contact jamais au journal à la création ; démonstration sans numéro d'entreprise ni adresse réelle | Conforme |
| LLM et MCP | Treize outils nouveaux, mêmes fonctions de service que les routes ; parité testée ; désactivations en deux appels | Conforme (`mcp.test.js`) |
| Interface | Écran Équipes et prestataires, champ « Corps de métier » ; `mobile:check` : 57 écrans, six appareils, FR et NL, parcours sur deux moteurs ; défaut ancien corrigé (fiche d'une catégorie trop large à 320 px) | Conforme |
| Secrets commités | Aucun secret ni valeur de NIXUS ; captures sur une base de démonstration propre | Conforme |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur et interface | 2 modérées (E-50) et 3 modérées (E-09), inchangées ; aucune dépendance nouvelle |
| Migration | `016_equipes_prestataires` sur une base 0.18.0 : tables, colonnes, catégories livrées complétées, catégorie créée par le responsable intacte | Conforme (`corps-categories.test.js`, copie locale) |

Preuves d'échec (chaque protection retirée seule, au moins un test échoue ; code de la 0.19.0 : tout réussi) :

| Protection retirée | Échec constaté |
| --- | --- |
| `exports.js` : mise en forme seulement si la colonne existe (code de la 0.18.0) | `exports.test.js` (tickets en Excel : 500) |
| `exports.js` : retour à la ligne de la Description | `exports.test.js` (« passe à la ligne ») |
| `VisiteGuidee.tsx` de la 0.18.0 | `pages.test.tsx` (visite guidée : compteur absent) |
| `mobile:check` : marges et libellés courts de la visite retirés | Défauts signalés sur les six appareils |
| `mobile:check` : compte sans le droit sur `/listes` | « écran non ouvert, renvoyé vers / » |
| Catalogue des listes de la 0.18.0 | `metiers.test.js` (4 échecs) |
| `equipes.js` : cloison de `load()` | `equipes.test.js` (2) |
| `equipes.js` : contrôle des membres | `equipes.test.js` (3) |
| `equipes.js` : droit `equipes:gerer` | `equipes.test.js` (7) |
| `equipes.js` : « est un ouvrier de l'entité » | `equipes.test.js` (2) |
| `EquipesPage.tsx` : début avant la fin | `pages.test.tsx` (horaire invalide) |
| `prestataires.js` : cloison de `load()` | `prestataires.test.js` (2) |
| `prestataires.js` : droit `prestataires:gerer` | `prestataires.test.js` (6) |
| `prestataires.js` : clé modulo 97 | `prestataires.test.js` (2) |
| `prestataires.js` : unicité du numéro | `prestataires.test.js` (1) |
| `categories.js` : étape de migration `corpsLivres()` | `corps-categories.test.js` (migration) |
| `categories.js` : valeur de la liste de l'entité | `corps-categories.test.js` (réglage) |
| `qualification.js` : corps de métier de la catégorie proposé | `corps-categories.test.js` (qualification) |
| `QualificationForm.tsx` : proposition de la catégorie | `demandes.test.tsx` (qualification) |

## 0.18.0 (18/11/2026)

Étape 14 : recherche globale, exports Excel et CSV des listes (tickets compris), assistant (suivi lu par l'API, liens selon le rôle, fiches d'aide citées), visite guidée par rôle ; aide, FAQ et captures. Environnement : bac à sable de Claude, Node 22 ; copie locale servie par `vite preview` (nginx et sa CSP non exercés dans le bac à sable).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (cloison) | Exports par les fonctions de liste existantes : l'entité BB n'exporte rien de AA ; un agent sans `demandes:entite` reçoit 403 pour l'export de l'entité ; « Demandes à valider » ne rend que les demandes du chef (vide pour un autre, comme la liste) ; tickets : ceux que la personne voit | Conforme (`exports.test.js`) |
| Autorisation | Recherche globale et assistant sans route nouvelle : listes existantes, droits de la personne ; l'assistant ne propose que les écrans que la personne peut ouvrir (module, permission, administrateur) et ne cite que les fiches d'aide qu'elle voit | Conforme (`pages.test.tsx`, `i18n.test.ts`) |
| Authentification | Export sans session : 401 | Conforme (`exports.test.js`) |
| Validation | Schémas `demandeExport`, `demandeAValiderExport`, `ticketExport` : format obligatoire (`xlsx`, `csv`), pas de pagination, paramètre inconnu refusé (400) | Conforme (`exports.test.js`) |
| Injections | CSV : cellule commençant par `=`, `+`, `-`, `@`, tabulation ou retour chariot précédée d'une apostrophe ; guillemets doublés ; Excel : texte écrit comme texte (type `String`), aucune formule | Conforme (`exports.test.js`) |
| Disponibilité | Plafond de 5 000 lignes par export, total lu avant les lignes (refus `EXPORT_TROP` sans charger les lignes) | Conforme (`exports.test.js`) |
| Données (RGPD) | Exports : colonnes de la liste ; demandeur seulement là où la liste le montre (entité, à valider) ; fichier jamais gardé sur le serveur (`Cache-Control: no-store`) ; journal `export.liste` avec la liste, le format et le nombre de lignes, jamais le contenu (DV-116). Visite guidée : rien en base, une clé « déjà vue » dans le navigateur | Conforme (`exports.test.js`) |
| LLM et MCP | Assistant local sans modèle de langage ni appel sortant ; aucun outil MCP nouveau ; exports hors MCP (E-17, neuf routes ; mêmes données par `list_demandes`, `list_demandes_a_valider`, `list_tickets`) ; parité testée | Conforme (`mcp.test.js`) |
| Interface | Loupe (menu sous 360 px), bouton « Exporter », assistant, visite guidée (panneau limité à la largeur de l'écran, sans masque SVG qui écrivait des erreurs de console dans WebKit) ; `mobile:check` : 49 écrans, six appareils, FR et NL, parcours complets sur deux moteurs | Conforme |
| Secrets commités | Aucun secret ni valeur de NIXUS ; captures sur des données fictives | Conforme |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 2 modérées : `uuid` 8.3.2 sous `exceljs` 4.4.0 (contrôle de taille absent pour v3, v5, v6 avec un tampon fourni ; `exceljs` n'appelle que `v4()` sans tampon) ; écart E-50, forçage `uuid` ≥ 11.1.1 soumis à Renaud ; `exceljs` ≥ 4.4.0 gardé par `dependances.test.js` |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées ; aucune dépendance nouvelle |
| Migration | Aucune | Sans objet |

Preuves d'échec (chaque protection retirée seule, au moins un test échoue ; code de la 0.18.0 : tout réussi) :

| Protection retirée | Échec constaté |
| --- | --- |
| `exports.js` : apostrophe devant une formule (CSV) | `exports.test.js` (CSV de mes demandes ; cellule CSV) |
| `exports.js` : plafond de 5 000 lignes | `exports.test.js` (« plafond ») |
| `exports.js` : ligne `export.liste` au journal | `exports.test.js` (« journal ») |
| `exports.js` : BOM du CSV | `exports.test.js` (CSV de mes demandes) |
| Route d'export : filtres de la liste transmis | `exports.test.js` (recherche et état appliqués) |
| `BoutonExport.tsx` : pagination retirée de l'adresse | `pages.test.tsx` (« adresseExport ») |
| `BoutonExport.tsx` : nom du fichier donné par le serveur | `pages.test.tsx` (« Excel : appelle l'export ») |
| `RechercheGlobale.tsx` : liste de l'entité seulement avec `demandes:entite` | `pages.test.tsx` (« sans demandes:entite ni Patrimoine ») |
| `RechercheGlobale.tsx` : lieux seulement avec le module Patrimoine | `pages.test.tsx` (idem) |
| `RechercheGlobale.tsx` : doublons, 2 caractères, écran de destination, remise à zéro | `pages.test.tsx` (recherche globale) |
| `Chatbot.tsx` : écran proposé selon le rôle | `pages.test.tsx` (« écran proposé selon le rôle ») |
| `Chatbot.tsx` : fiches d'aide non visibles écartées | `pages.test.tsx` (« une fiche d'aide que la personne ne voit pas ») |
| `Chatbot.tsx` : demandes ouvertes seulement, numéro complet, trois fiches au plus, titre pondéré | `pages.test.tsx`, `i18n.test.ts` (chatbot) |
| `VisiteGuidee.tsx` : attente des « Nouveautés », rôle nouveau, « déjà vue », réglage automatique, profil administrateur | `pages.test.tsx` (visite guidée) |

Deux défauts de la visite guidée n'étaient visibles que dans un vrai navigateur (WebKit, 320 px) et pas dans jsdom : panneau de 520 px hors de l'écran, erreurs de console du masque SVG. Ils sont corrigés et l'écran `#visite` de `mobile:check` les garde. Deux tests de l'assistant ont été renforcés après des mutations qui ne les faisaient pas échouer (numéro complet avec une autre intention ; fiche d'aide cachée trouvée seulement dans les étapes d'une procédure, désormais cherchées).

## 0.17.0 (17/11/2026)

Étape 13 : notifications dans l'application (cloche), courriel (mode test ou SMTP, file d'envoi), modèles de courriel, avis d'une demande, du fil et des tickets, alertes d'échéance ; remarques de la recette de la 0.16.1. Environnement : bac à sable de Claude, Node 22.23.4, copie locale de la 0.17.0 sur une base de démonstration jetable passée de 0.16.1 à 0.17.0. Migration `015_notifications`. Dépendance nouvelle : `nodemailer` 10.6.0 (écart E-48).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (IDOR) | Notification d'une autre entité 403, d'une autre personne de la même entité 404 (existence non révélée), inconnue 404 ; même réponse par l'API et par le MCP ; routes `/api/notifications/:id` et `/:id/lue` dans `cloison.test.js` ; une personne de deux entités ne voit que l'entité active (le compteur donne les autres) | Conforme (`notifications.test.js`, `cloison.test.js`) |
| Autorisation | Réglages du courriel, envoi d'essai, journal des courriels et modèles de courriel réservés à l'administrateur (403), par l'API et par le MCP ; chaque personne ne lit que ses propres notifications | Conforme (`courriel.test.js`, `modeles-courriel.test.js`) |
| Logique | Pas d'avis de sa propre action, sauf l'accusé de dépôt par courriel (DEM-12) ; destinataire choisi par le serveur (demandeur, bénéficiaire, personnes qui suivent, chef et suppléant en période, personne qui a qualifié, service technique), jamais par la requête ; note interne : seuls les collègues mentionnés, jamais le demandeur ; une alerte d'échéance par échéance, rattrapage des retards déjà là sans avis au passage en 0.17.0 ; événement d'un module éteint ni émis, ni listé, ni lisible | Conforme (`avis.test.js`, `notifications.test.js`) |
| Validation | Schémas `notificationList`, `notificationLue`, `courrielSettings`, `courrielEssai`, `courrielList` ; modèles : variables admises seulement (`MODELE_VARIABLE`), `{numero}` exigé dans chaque langue (`MODELE_SANS_NUMERO`), sujet sur une ligne ; mode SMTP sans serveur ni expéditeur refusé (`SMTP_INCOMPLET`) | Conforme (`courriel.test.js`, `modeles-courriel.test.js`) |
| Injections | Requêtes paramétrées, noms seuls interpolés (règle statique de `securite.test.js`) ; `nodemailer` sans accès aux fichiers ni aux adresses web depuis un message (`disableFileAccess`, `disableUrlAccess`), certificat du serveur vérifié, délais bornés ; expéditeur et destinataire en objets ; texte du courriel en texte brut | Conforme (`securite.test.js`, `courriel.test.js`) |
| Données (RGPD) | Notification sans texte libre : événement, numéro, lien, texte composé à la lecture (NOT-06) ; courriel sans description, commentaire, motif ni nom ; conservation : notifications lues 90 jours, non lues 365 jours, courriels 90 jours (sauf en attente) ; mode test : rien ne part, courriels lisibles par l'administrateur seul ; adresse d'un domaine réservé (`.invalid`) jamais envoyée en SMTP ; destinataire nouveau : aucun (les personnes averties lisaient déjà la demande) | Conforme (`notifications.test.js`, `avis.test.js`, `courriel.test.js`) |
| Interface | Cloche dans l'en-tête, volet sur téléphone ; onglet Courriel et modèles dans Paramètres ; croix d'un formulaire de la fiche qui ramène à la fiche ; fiche du chef de service à la troisième personne ; `mobile:check` : 45 écrans, six appareils (Chromium et WebKit), FR et NL, parcours complets sur les deux moteurs (chef et agent ouvrent la demande depuis la cloche), aucun défaut | Conforme (`demandes.test.tsx`, `pages.test.tsx`, `mobile:check`) |
| Secrets commités | Mot de passe SMTP chiffré en base (`SECRETS` de `settings.js`), jamais rendu, masqué au journal ; aucune valeur de NIXUS, aucune adresse électronique réelle ; serveur SMTP des tests factice et local | Conforme |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés ; la sauvegarde existante couvre les tables nouvelles | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité (`nodemailer` 10.6.0 ; minimum 10.1.4 gardé par `dependances.test.js`) |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées ; aucune dépendance nouvelle |
| LLM et MCP | Seize outils nouveaux (six notifications, cinq courriel, cinq modèles), mêmes services que les routes (parité testée) ; réglage du courriel et retour d'un modèle au texte livré en deux appels (`prepare_*`, `confirm_*`) ; modification d'un modèle en un appel, contrôlée comme à l'écran ; contenu d'une notification rendu comme donnée | Conforme (`mcp.test.js`, `notifications.test.js`, `courriel.test.js`, `modeles-courriel.test.js`) |
| Migration | `015_notifications` sur une base 0.16.1 : quatre tables, retards déjà là notés sans avis ; la 0.16.1 démarre sur la base migrée (retour arrière sans restaurer la base) | Conforme (`recette-api.js`, essai local) |

Preuves d'échec (chaque protection retirée seule, au moins un test échoue ; code de la 0.17.0 : tout réussi) :

| Protection retirée | Échec constaté |
| --- | --- |
| `notifications.get()` : autre entité 403 | `cloison.test.js` (trois tests, API et MCP) ; `notifications.test.js` (plusieurs entités) |
| `notifications.get()` : autre personne 404 | `notifications.test.js` (« une autre personne de l'entité reçoit 404 ») |
| `notifications.get()` : module éteint | `notifications.test.js` (« module éteint ») |
| `codesActifs()` : filtre du module à la liste | `notifications.test.js` (« module éteint ») |
| `courriel.js` : réservé à l'administrateur | `courriel.test.js` (« réservé à l'administrateur ») |
| `nodemailer` : `disableFileAccess` | `courriel.test.js` (« sécurité de nodemailer ») |
| `nodemailer` : `disableUrlAccess` | `courriel.test.js` (« sécurité de nodemailer ») |
| `settings.js` : `mail.password` dans `SECRETS` | `courriel.test.js` (« mot de passe chiffré, jamais rendu ») |
| `modeles-courriel.js` : réservé à l'administrateur | `modeles-courriel.test.js` (« réservé à l'administrateur ») |
| `modeles-courriel.js` : variable inconnue refusée | `modeles-courriel.test.js` (modification, aperçu) |
| `modeles-courriel.js` : `{numero}` exigé | `modeles-courriel.test.js` (modification) |
| `avis.js` : pas d'avis de sa propre action | `avis.test.js` (changements d'état) |
| `avis.js` : `.invalid` jamais envoyé en SMTP | `avis.test.js` (« envoi réel ») |
| `avis.js` : description hors du courriel (NOT-06 ; lue et passée en variable) | `avis.test.js` (accusé, « aucun courriel ne porte une description ») |
| `avis.js` : une alerte par échéance | `avis.test.js` (quatre tests) |
| `avis.rattraper()` | `avis.test.js` (« passage en 0.17.0 ») |
| `ServicesPage.tsx` : `role="radiogroup"` du choix de l'entité (correctif de la demande #18) | `pages.test.tsx` (« choix de l'entité vide pendant le chargement ») |

Une mutation plus faible (description ajoutée à la variable du lieu sans être lue de la base) ne fait rien échouer : la description n'est pas lue par le service des avis, c'est la protection elle-même. Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

## 0.16.1 (16/11/2026)

Correctifs de la recette de la 0.16.0 (R1 à R5), danger sans validation (décision du 16/11/2026), contrôle des téléphones sur le moteur WebKit avec des parcours complets. Environnement : bac à sable de Claude, Node 22.23.4, copie locale de la 0.16.1 sur une base de démonstration jetable.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (IDOR) | Pièce jointe d'une demande à valider : lue par le chef du service de la demande et par son suppléant pendant sa période seulement ; refusée au chef d'un autre service de la même entité, au chef de l'autre entité, au suppléant hors période, à un collègue ; pièce d'une note interne refusée au chef (403) | Conforme (`validation.test.js`) |
| Autorisation | Une seule règle du valideur (`valideurDe` de `services/services.js`) pour la lecture d'une demande, ses passages et ses pièces ; les deux copies de la 0.16.0 retirées | Conforme (`validation.test.js`, `cycle.test.js`, `pieces.test.js`) |
| Logique | Demande « Danger » d'une catégorie à valider : « À qualifier » en P1, absente des demandes à valider du chef, visible du service technique, journal `validation: danger` ; sans danger, la même catégorie passe toujours par le chef | Conforme (`validation.test.js`) |
| Validation | Aucun schéma nouveau ; aucun champ nouveau | Conforme |
| Injections | Aucune requête nouvelle (colonne `service_id` lue par une requête paramétrée existante) | Conforme (`securite.test.js`) |
| Données (RGPD) | Aucune donnée nouvelle ; le chef de service lit les pièces des demandes qu'il doit déjà lire (destinataire inchangé depuis la 0.16.0) ; journal sans texte libre (`validation: danger`) | Conforme |
| Interface | Écran de confirmation d'une demande à valider sans délai ; fil vide sans invitation à écrire pour qui ne peut pas écrire ; journal du regroupement sans code brut ; `mobile:check` : 41 écrans, six appareils (Chromium et WebKit), FR et NL, et parcours complets sur les deux moteurs, aucun défaut | Conforme (`demandes.test.tsx`, `pages.test.tsx`, `mobile:check`) |
| Secrets commités | Aucune valeur de NIXUS, aucune adresse électronique réelle ; mots de passe des contrôles par l'environnement ; parcours refusés hors `localhost` | Conforme |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées ; aucune dépendance nouvelle (WebKit est un navigateur de `@playwright/test`, déjà en développement) |
| LLM et MCP | Aucun outil nouveau ; `create_demande` suit la règle du danger (même service) | Conforme (`mcp.test.js`) |
| Migration | Aucune ; une base 0.16.0 sert telle quelle | Conforme |

Preuves d'échec (chaque protection retirée seule, au moins un test échoue ; code de la 0.16.1 : tout réussi) :

| Protection retirée | Échec constaté |
| --- | --- |
| `pieces.charger()` : valideur admis (R5) | `validation.test.js` (« le chef lit la pièce » : 403) ; `mobile:check` avec le `pieces.js` de la 0.16.0 : « image(s) qui ne s'affiche(nt) pas » et « 403 /api/pieces/…/fichier » chez le chef de service, WebKit |
| `services/demandes.js` : danger sans validation | `validation.test.js` (« pas de validation pour un danger » : `en_validation`) |
| `NouvelleDemandePage.tsx` : confirmation d'une demande en validation (R1) | `demandes.test.tsx` : trois tests (FR, NL, encodage) |
| `JournalPage.tsx` : état de départ traduit et numéro en double masqué (R4) | `pages.test.tsx` (détail sans code brut, FR et NL) |
| `FilMessages.tsx` : invitation réservée à qui peut écrire (R2) | `demandes.test.tsx` : trois tests |
| `NouvelleDemandePage.tsx` : « Numéro de la demande » à l'encodage (R3) | `demandes.test.tsx` (encodage) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

## 0.16.0 (10/11/2026)

Étapes 11 et 12 : validation par le chef de service, services et valideurs, demande encodée par le service technique, regroupement, découpage, colonnes par état ; remarques R1 et R2 de la recette de la 0.15.0. Environnement : bac à sable de Claude, Node 22.23.4. Migration `014_validation`. Aucune dépendance nouvelle.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (IDOR) | Demande à valider, regroupée ou découpée d'une autre entité 403, inconnue 404, avant tout autre contrôle ; services réservés à l'administrateur, chef ou suppléant de l'autre entité refusé (`VALIDEUR_SANS_ROLE`) ; valideur de l'autre entité : ni lecture ni validation ; principale ou lieu d'une partie dans l'autre entité 403 ; agent d'une autre entité refusé à l'encodage (`DEMANDEUR_HORS_ENTITE`) ; même réponse par l'API et par le MCP | Conforme (`cloison.test.js`, `validation.test.js`, `encodage.test.js`, `fusion.test.js`, `decoupage.test.js`) |
| Autorisation | Services réglés par l'administrateur seul ; chef et suppléant avec le rôle « Valideur » dans l'entité du service (`VALIDEUR_SANS_ROLE`) ; un valideur ne lit et ne valide que les demandes de ses services (un valideur d'un autre service de la même entité : 403), le suppléant pendant sa période seulement ; le service technique ne valide pas à la place du chef (409) ; le valideur lit la demande sans champs internes ni fil ; regrouper, découper et encoder par `demandes:traiter` seulement | Conforme (`validation.test.js`, `fusion.test.js`, `decoupage.test.js`, `encodage.test.js`) |
| Logique | Circuit au dépôt selon la catégorie ; sans service ou sans chef actif : envoi direct, noté au journal ; délais comptés depuis la validation ; regroupement seulement dans une demande principale ouverte, reçue par le service, ni elle-même ni une demande regroupée ; route des passages fermée au regroupement (`TRANSITION_PAR_ROUTE`) ; découpage tout ou rien, numéros sans trou ; vue en colonnes : un déplacement n'écrit rien, le serveur refait tous les contrôles à la confirmation | Conforme (tests ci-dessus, `demandes.test.tsx`) |
| Validation | Schémas `ajv` (`additionalProperties: false`) : service (code, noms, période du suppléant), `demandeur_id` et `canal` ensemble, `principale_id`, une à cinq parties de 10 à 5 000 caractères, commentaires de 2 000 caractères | Conforme |
| Injections | Requêtes paramétrées ; listes d'identifiants en « ? » générés (`inQ`) ; le contrôle statique a refusé une première écriture interpolée, corrigée | Conforme (`securite.test.js`) |
| Données (RGPD) | Journal sans texte libre : `demande.fusion` et `demande.decoupage` avec les numéros et `commentaire_donne`, jamais le commentaire ni les descriptions ; service et personnes nommés à l'affichage ; rien n'est supprimé (CYC-05) | Conforme (`fusion.test.js`, `decoupage.test.js`, `validation.test.js`) |
| Interface | Formulaires de regroupement et de découpage, colonnes et « Déplacer » tenus dans 320 px (bouton trop large de 3 px en NL détecté par `mobile:check` et corrigé) ; états proposés par « Déplacer » limités aux passages permis à la personne ; demande « En validation » jamais proposée comme principale | Conforme (`npm run mobile:check` : 41 écrans, trois comptes, 4 largeurs, FR et NL, aucun défaut ; `npm run a11y` 0) |
| Secrets commités | Aucune valeur de NIXUS, aucune adresse électronique réelle ni photo réelle dans l'archive (captures sur une base de démonstration) | Conforme |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | Huit outils nouveaux sous les droits de la personne ; désactivation d'un service, regroupement et découpage en deux appels (`prepare_*`, `confirm_*`) ; parité route et outil | Conforme (`mcp.test.js`) |
| Migration | `014_validation` ajoute une table et quatre colonnes, refait la table des passages sans en perdre (désactivés compris) ; une base 0.15.0 passe en 0.16.0 (`validation.test.js` et essai du 10/11/2026 : base 0.15.0 garnie, montée, `demo.js`, contrôles du serveur de `recette.sh` 6/6) ; la 0.15.0 démarre sur une base passée en 0.16.0 mais laisse les demandes « En validation » sans bouton : retour arrière toujours avec la sauvegarde du jour | Conforme |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.16.0)

Chaque protection retirée seule du code de la 0.16.0, les tests nouveaux échouent ; protection remise, tout réussit.

| Protection retirée | Tests en échec |
| --- | --- |
| `cycle.js` : valideur sans contrôle de son service (tout valideur de l'entité) | 1 sur 13 (`validation.test.js` ; test ajouté à la livraison, ce trou n'était couvert par aucun test) |
| `demandes.js` : circuit de validation ignoré au dépôt | 7 sur 12 (`validation.test.js`) |
| `demandes.js` : « Demandes à valider » sans filtre du service | 1 sur 12 (`validation.test.js`) |
| `demandes.js` : agent d'une autre entité accepté à l'encodage | 1 sur 5 (`encodage.test.js`) |
| `fusion.js` : demande principale fermée acceptée | 1 sur 3 (`fusion.test.js`) |
| `fusion.js` : demande principale lue hors de l'entité active | 1 sur 3 (`fusion.test.js`) |
| `decoupage.js` : lieu d'une partie hors de l'entité | 1 sur 3 (`decoupage.test.js`) |
| `decoupage.js` : permission `demandes:traiter` retirée | 1 sur 3 (`decoupage.test.js`) |
| `VueColonnes.tsx` : « Déplacer » sans contrôle de la permission | 1 (`demandes.test.tsx` ; cas renforcé à la livraison) |
| `FusionForm.tsx` : demande « En validation » proposée comme principale | 1 (`demandes.test.tsx` ; cas ajouté à la livraison) |
| Boutons d'action sans retour à la ligne | `mobile:check` en défaut (iPhone SE, NL : « Samenvoegen… » de 3 px) |

Code de la 0.16.0 : tout réussi (serveur et interface, voir `MANIFESTE.md`).

## 0.15.0 (09/11/2026)

Étape 10 : fil de messages d'une demande, notes internes avec mention, modèles de réponse, abonnement ; remarques R1 à R3 de la recette de la 0.14.0. Environnement : bac à sable de Claude, Node 22.23.4. Migration `013_messages`. Aucune dépendance nouvelle.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (IDOR) | Fil, messages lus, pièces d'un message, personnes à mentionner, abonnement, modèles de réponse : demande ou modèle d'une autre entité 403, inconnu 404, avant tout autre contrôle ; même réponse par l'API et par le MCP | Conforme (`cloison.test.js` : dix routes de plus, `messages.test.js`, `modeles-reponse.test.js`) |
| Autorisation | Fil lu par le demandeur, le bénéficiaire et le service (`demandes:entite`) seulement ; qui suit sans être concerné ne lit pas le fil ; note interne et ses pièces réservées au service, jamais rendues au demandeur, au bénéficiaire ni par le MCP d'un demandeur ; nom de l'agent du service caché au demandeur ; écriture par le demandeur, le bénéficiaire et `demandes:traiter`, sur une demande ouverte (`DEMANDE_FERMEE`) ; modèles modifiés par `parametres:gerer` seul | Conforme (`messages.test.js`, `modeles-reponse.test.js`) |
| Logique | Mention dans une note interne seulement (`MENTION_INTERNE`), d'un membre du service de l'entité active (`MENTION_INVALIDE`) ; message vide refusé (`MESSAGE_VIDE`) ; compteurs « non lus » et « mentionné » calculés pour la personne seule ; « Ne plus suivre » d'un « Moi aussi » efface la remarque, d'une demande non suivie 409 (`PAS_SUIVIE`) ; abonnement sans remarque (`REMARQUE_ABONNEMENT`) | Conforme (`messages.test.js`) |
| Validation | Schémas `ajv` (`additionalProperties: false`) : texte de 1 à 4 000 caractères, `interne` 0 ou 1, au plus dix mentions distinctes, `jusqu_a` entier ; modèle : titres de 1 à 100 et textes de 1 à 4 000 caractères FR et NL, variables limitées à `{numero}`, `{lieu}`, `{etat}`, `{prenom}` (`MODELE_VARIABLE`, nom de la variable fautive dans le message) | Conforme (`messages.test.js`, `modeles-reponse.test.js`) |
| Injections | Requêtes paramétrées ; filtres « non lus » et « mentionné » en clauses constantes avec « ? » ; colonnes tirées de listes fermées (`COLUMNS`) ; le contrôle statique a refusé trois premières écritures interpolées, corrigées | Conforme (`securite.test.js`) |
| Données (RGPD) | Journal d'audit sans texte libre : `demande.message` avec numéro, identifiant du message, `interne`, longueur, nombre de pièces et de mentions, jamais le texte ; messages jamais modifiés ni effacés (CYC-05) ; lectures et mentions effacées avec le compte ; pièce en attente d'un message purgée après 30 jours | Conforme (`messages.test.js`) |
| Fichiers | Pièce d'un message par le lecteur commun (`multer`, type sur les premiers octets, métadonnées retirées), plafond par message ; pièce en attente lue par son auteur seul, pièce d'une note interne par le service seul ; route hors MCP (E-17, sixième route) | Conforme (`messages.test.js`, `mcp.test.js`) |
| Session | R1 : au retour sur l'onglet, le profil est relu ; une autre personne connectée entre-temps ramène à l'accueil, une session finie à la connexion | Conforme (`session.test.tsx`) |
| Interface | Bulles du fil tenues dans 320 px (étiquette de mention qui passe à la ligne ; débord de 3 px détecté par `mobile:check`, règle « bulles » ajoutée) ; choix du destinataire proposé au service seul | Conforme (`npm run mobile:check` : 28 écrans, 4 largeurs, FR et NL, aucun défaut ; `npm run a11y` 0) |
| Secrets commités | Aucune valeur de NIXUS, aucune adresse électronique réelle ni photo réelle dans l'archive (captures refaites sur une base de démonstration) | Conforme |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | Onze outils nouveaux sous les droits de la personne ; désactivation d'un modèle et « Ne plus suivre » en deux appels (`prepare_*`, `confirm_*`) ; parité route et outil | Conforme (`mcp.test.js`, `messages.test.js`) |
| Migration | `013_messages` ajoute quatre tables et trois colonnes, sans rien retirer ; une base 0.14.0 passe en 0.15.0 (`messages.test.js`) ; la 0.14.0 démarre sur une base passée en 0.15.0 (essayé le 09/11/2026) mais listerait les pièces des messages, internes comprises, avec celles de la demande : retour arrière toujours avec la sauvegarde du jour (notes de livraison) | Conforme |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.15.0)

Chaque protection retirée seule du code de la 0.15.0, les tests nouveaux échouent ; protection remise, tout réussit.

| Protection retirée | Tests en échec |
| --- | --- |
| `messages.js` : note interne rendue au demandeur | 2 sur 19 (`messages.test.js`, tests 2 et 12) |
| `pieces.js` : pièce d'une note interne lisible hors du service | 1 sur 19 (test 8) |
| `messages.js` : mention hors du service acceptée | 1 sur 19 (test 14) |
| `messages.js` : qui suit lit le fil | 2 sur 19 (tests 3 et 13) |
| `messages.js` : cloison du fil retirée | 14 (`cloison.test.js`) |
| `modeles-reponse.js` : variable inconnue acceptée | 1 sur 4 (`modeles-reponse.test.js`) |
| `AuthContext.tsx` : profil relu au retour sur l'onglet (R1) | 2 sur 2 (`session.test.tsx`) |
| `hints.ts` : numéro d'étape dans un texte montré (R2) | 1 (`help.test.ts`) |
| `index.css` : retour à la ligne des étiquettes dans les bulles | `mobile:check` en défaut (Android 360, iPhone 13, FR et NL) |

Code de la 0.15.0 : tout réussi (serveur et interface, voir `MANIFESTE.md`).

## 0.14.0 (08/11/2026)

Étape 9 : cycle de vie des demandes (passages en données, historique, complément, annulation, avis et réouverture par le demandeur, suspension du délai, libellés des états par entité) ; `recette.sh` en saisie visible (DV-117). Environnement : bac à sable de Claude, Node 22.23.4. Migration `012_cycle_de_vie`. Aucune dépendance nouvelle.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (IDOR) | Passage, historique, complément, annulation, photo ajoutée et avis : demande d'une autre entité 403, inconnue 404, avant tout autre contrôle ; libellés des états lus et modifiés dans l'entité active seulement ; même réponse par l'API et par le MCP | Conforme (`cloison.test.js` : six routes de plus, `cycle.test.js`) |
| Autorisation | Passages du service réservés à `demandes:traiter` (gestionnaire, responsable) ; demandeur et bénéficiaire limités à l'annulation et à la réouverture ; qui suit seulement (« Moi aussi ») ni complète, ni annule, ni note ; un état que le demandeur ne peut jamais viser rend 403, jamais 409 (rien n'est révélé sur l'état) ; libellés des états réservés à `parametres:gerer` | Conforme (`cycle.test.js`) |
| Logique | Tout passage absent ou désactivé refusé (`TRANSITION_INTERDITE`) avant toute écriture ; qualification seule voie vers « Qualifiée » ; annulation par le demandeur refusée dès que la demande a été « En cours » (`TRAVAUX_COMMENCES`) ; réouverture seulement d'une demande « Clôturée », dans le délai de l'entité (`DELAI_REOUVERTURE`) ; un avis par clôture (`AVIS_DEJA_DONNE`) ; rien ne se supprime (CYC-05) | Conforme (`cycle.test.js`) |
| Logique | Suspension : seul un motif coché dans les réglages de l'entité suspend ; temps suspendu ajouté à l'échéance à la sortie de l'attente (ouvrable, ou calendaire pour P1) ; date convenue inchangée ; demande suspendue jamais comptée en retard | Conforme (`suspension.test.js`) |
| Validation | Schémas `ajv` (`additionalProperties: false`) : état parmi le catalogue, motif entier, textes de 1 à 2 000 caractères, note de 1 à 5 ; motif contrôlé contre la liste du passage et l'entité ; motif, commentaire et compte rendu exigés ou refusés selon le passage ; codes de `codes_liste` contrôlés contre la liste de l'entité | Conforme (`cycle.test.js`, `parametres-entite.test.js`) |
| Injections | Requêtes paramétrées ; colonnes des états et des passages tirées de listes fermées (`COLONNES_ETAT`, `COLONNES_TRANSITION`) | Conforme (`securite.test.js`) |
| Données (RGPD) | Journal d'audit sans texte libre : `commentaire_donne`, `compte_rendu_donne` (0 ou 1), motif par son identifiant nommé à la lecture ; commentaire interne et compte rendu jamais rendus au demandeur ; complément sous la description, qui ne change pas | Conforme (`cycle.test.js`, `demandes.test.js`) |
| Fichiers | Photo ajoutée à une demande envoyée par le lecteur commun (`multer`, type sur les premiers octets, métadonnées retirées), plafonds de l'entité, droits contrôlés avant la lecture du fichier ; route hors MCP (E-17, cinquième route) | Conforme (`cycle.test.js`, `mcp.test.js`) |
| Interface | Volets des fiches tenus dans 320 px (étiquette d'état qui passe à la ligne ; défaut de la 0.13.0 détecté par `mobile:check`, 103 px) ; champ de fichier natif masqué ; groupe de cases nommé (`role="group"`) | Conforme (`npm run mobile:check` : 26 écrans, 4 largeurs, FR et NL, aucun défaut ; `npm run a11y` 0) |
| Secrets | `recette.sh` : mot de passe de démonstration saisi de façon visible (DV-117), ligne effacée à Entrée, seule sa longueur est affichée ; il ne part que vers le conteneur par l'entrée standard, jamais écrit ni gardé | Conforme (`recette.test.js`) |
| Secrets commités | Aucune valeur de NIXUS, aucune adresse électronique réelle ni photo réelle dans l'archive (captures refaites sur une base de démonstration) | Conforme |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | Huit outils nouveaux sous les droits de la personne ; passage d'état et annulation en deux appels (`prepare_*`, `confirm_*`), droits vérifiés dès `prepare_*` ; parité route et outil | Conforme (`mcp.test.js`, `cycle.test.js`) |
| Migration | `012_cycle_de_vie` ajoute cinq tables et sept colonnes, sans rien retirer ; la 0.13.0 démarre sur une base passée en 0.14.0 (essayé le 08/11/2026) ; retour recommandé avec la sauvegarde du jour (notes de livraison) | Conforme |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.14.0)

Chaque protection retirée seule du code de la 0.14.0, les tests nouveaux échouent ; protection remise, tout réussit.

| Protection retirée | Tests en échec |
| --- | --- |
| `cycle.js` : 403 au demandeur pour un état qu'il ne peut viser | 2 sur 19 (`cycle.test.js`) |
| `cycle.js` : personne étrangère à la demande refusée | 3 sur 19 |
| `cycle.js` : demande d'une autre entité refusée | 6 sur 87 (`cycle.test.js`, `cloison.test.js`) |
| `cycle.js` : annulation bloquée après « En cours » | 1 sur 19 |
| `cycle.js` : délai de réouverture | 1 sur 19 |
| `cycle.js` : motif obligatoire | 2 sur 19 |
| `cycle.js` : un avis par clôture | 1 sur 19 |
| `cycle.js` : commentaire recopié au journal | 1 sur 19 |
| `cycle.js` : suspension réservée à une attente suspensive | 1 sur 7 (`suspension.test.js`) |
| `cycle.js` : libellés des états réservés à `parametres:gerer` | 1 sur 87 |
| `recette-api.js` : motif lisible d'un refus 401 | 1 sur 2 (`recette.test.js`) |
| `recette.sh` : saisie masquée (`read -rs`) | 1 sur 2 |

Code de la 0.14.0 : tout réussi (serveur 473/473, interface 262 et un test des captures joué par `npm run help:check`).

## 0.13.0 (08/11/2026)

Étape 8 ter (DV-101) : photo de l'endroit sur la fiche d'une demande pour le service technique, filtre « Sans photo » dans Patrimoine ; défauts D1 à D10 du contrôle complet DV-113 et remarques M1 à M5 de la recette de la 0.12.0. Environnement : bac à sable de Claude, Node 22.23.4. Aucune migration, aucune dépendance nouvelle.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (IDOR) | `photo_lieu` rendu au seul service technique (`demandes:entite`), jamais au demandeur ni à qui suit la demande ; le fichier se lit par `GET /api/lieux/:id/photo` avec les droits et la cloison des lieux : service de l'autre entité 403 sur la demande et sur la photo ; même réponse par l'API et par le MCP | Conforme (`photo-lieu-demande.test.js`) |
| Autorisation | Filtre `has_photo` de `list_lieux` limité à l'entité active, par l'API et par le MCP | Conforme (`photo-lieu-demande.test.js`) |
| Validation | `has_photo` : 0 ou 1 seulement (`ajv`), 400 sinon | Conforme (`photo-lieu-demande.test.js`) |
| Injections | Lieux du chemin passés par `json_each(?)` (le contrôle statique a refusé une première écriture `IN (?, ?…)` construite par interpolation) | Conforme (`securite.test.js`) |
| Données (RGPD) | Le motif tapé au changement d'état d'un ticket n'est plus recopié au journal d'audit, gardé longtemps : `motif_donne` (0 ou 1) ; le texte reste dans le fil du ticket (D8, décision de Thierry du 08/11/2026, écart au gabarit E-46) ; lignes anciennes inchangées (journal jamais réécrit) | Conforme (`tickets.test.js`) |
| Données | Détail du journal sans clé ni code brut : tout champ écrit par le serveur a son libellé FR et NL (test d'inventaire), réglages et types de lieux nommés à la lecture, rien de nouveau enregistré | Conforme (`journal-noms.test.js`, `pages.test.tsx`) |
| Interface | En-tête tenu dans 320, 360, 375, 390 et 412 px, FR et NL ; aucun champ sous 16 px ; contraste du texte discret à 4,5:1 au moins en clair et en sombre (D10) | Conforme (`pages.test.tsx`, `couleurs.test.tsx`, `npm run mobile:check` : 23 écrans, 4 largeurs, FR et NL, aucun défaut) |
| Secrets commités | Mot de passe de `mobile:check` par l'environnement, jamais dans un fichier ; aucune valeur de NIXUS ni photo réelle dans l'archive (capture de Patrimoine refaite sur une base de démonstration, lieu sans photo à l'écran) | Conforme |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | `get_demande` et `list_lieux` enrichis sous les droits de la personne ; parité route et outil | Conforme (`photo-lieu-demande.test.js`, `mcp.test.js`) |
| Migration | Aucune ; base 0.13.0 identique à une base 0.12.0 : retour arrière sans effet sur les données | Conforme |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.13.0)

Chaque correction retirée (fichier remis dans son état de la 0.12.0), les tests nouveaux échouent ; avec le code de la 0.13.0, tout réussit.

| Correction retirée | Tests en échec |
| --- | --- |
| `AppLayout.tsx` (langue dans le menu de la personne, D1) | 2 (`pages.test.tsx`) ; `mobile:check` sur l'interface 0.12.0 : en-tête trop large de 68 px à 320 px |
| `HelpPage.tsx` (clé du Collapse, D4) | 1 |
| `JournalPage.tsx` (libellés, codes par famille, objet) | 3 |
| `services/journal.js` (`noms.cle`, type de lieu) | 2 (`journal-noms.test.js`) |
| `services/tickets.js` (`motif_donne`, D8) | 1 (`tickets.test.js`) |
| `PrioritesTab.tsx`, `UsersPage.tsx`, `HelpPage.tsx`, `i18n.ts` (D5, D7, M4) | 3 |
| `App.tsx`, `couleurs.ts` (texte discret, D10) | 2 (`couleurs.test.tsx`) |
| `HelpPage.tsx`, `TopicView.tsx`, `FaqModal.tsx` (M1, M2, M3) | 3 |
| `services/demandes.js` (`photo_lieu`) | 3 sur 4 (`photo-lieu-demande.test.js`) |
| `schemas.js`, `services/lieux.js` (`has_photo`) | 1 |

Code de la 0.13.0 : tout réussi (serveur 436/436, interface 238 et un test des captures joué par `npm run help:check`).

## 0.12.0 (06/11/2026)

Aide par écran et FAQ locale (standard, section 13.1 ; DV-100), modules du gabarit 1.3.0 repris et adaptés aux entités (E-44, E-45) ; remarques R1 à R6 de la recette de la 0.11.0 (DV-109) ; script de contrôles après installation (DV-110). Environnement : bac à sable de Claude, Node 22.23.4 ; parcours `ci.yml` rejoué sous Node 20.20.2. Migration `011_faq`. Dépendance nouvelle de développement seulement : `@playwright/test` ^1.56.1 (E-37), absente des images.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (IDOR) | Entrée de la FAQ d'une entité lue seulement dans cette entité ; modifiée, retirée ou rétablie par le gestionnaire et le responsable de l'entité active (permission `faq:gerer`) ou par l'administrateur ; autre entité 403, par l'API et par le MCP ; entrée commune écrite par l'administrateur seul | Conforme (`faq.test.js`, `cloison.test.js` : 1 lecture et 3 écritures de plus) |
| Autorisation | Question métier transformée en entrée seulement par une personne qui traite le ticket, seulement résolue ou close, une seule fois (`FAQ_SOURCE`, `FAQ_DEJA`) ; le ticket n'est pas modifié (un ticket clos n'accepte rien) | Conforme (`faq.test.js`) |
| Autorisation | Compteurs des tickets demandés par l'écran seulement à qui traite une file (R6) ; le refus du serveur reste | Conforme (`tickets.test.js`, `pages.test.tsx`) |
| Logique | Rien ne se supprime : retrait avec motif, rétablissement par `is_active` = 1 ; entrée retirée invisible d'un agent | Conforme (`faq.test.js`) |
| Validation | Schémas `ajv` (`additionalProperties: false`) : textes de 1 à 300 et 4 000 caractères, `topic_id` en forme d'identifiant, motif obligatoire ; recherche avec `%` et `_` pris à la lettre | Conforme (`faq.test.js`) |
| Validation | Refus d'un réglage nommé, en FR et en NL, sans changer le code ni le détail (R2) ; code de rôle reconnu quelle que soit la casse, enregistré tel que le catalogue l'écrit (R3) | Conforme (`tickets.test.js`, `parametres-entite.test.js`) |
| Injections | Requêtes paramétrées ; `LIKE … ESCAPE` ; colonnes de mise à jour tirées du schéma (`safeBuildUpdate`) ; table `help_faq` ajoutée à la liste fermée de `changements()` | Conforme (`securite.test.js`) |
| Données | Journal de la FAQ avec l'entité de l'entrée et les seuls champs changés ; détail du journal sans clé ni code brut à l'écran (R4) ; secret masqué dit « masqué » | Conforme (`faq.test.js`, `pages.test.tsx`) |
| Interface | Écran `/help` jamais masqué par un dossier statique (captures sous `/aide-captures`) ; aucune fiche d'un écran que la personne ne peut ouvrir ; procédures réservées masquées | Conforme (`help.test.ts`, `pages.test.tsx`, `recette.sh` contrôle 2) |
| Secrets commités | `.gitignore` complété (rapports des captures, résultats de Playwright) ; mot de passe des captures et de `recette.sh` par l'environnement ou tapé sans affichage, jamais dans un fichier ; aucune valeur de NIXUS dans l'archive | Conforme |
| Exploitation | `recette.sh` et `recette-api.js` : lecture seule pour les données (base lue en mémoire), connexion du compte de démonstration seule inscrite au journal, session fermée à la fin | Conforme (joué contre la base jetable) |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés ; la FAQ est en base et part avec la sauvegarde | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées ; `@playwright/test` hors production |
| LLM et MCP | Six outils de la FAQ sous les droits de la personne ; retrait en deux appels ; parité route et outil ; contenu de la FAQ et des tickets traité comme une donnée | Conforme (`mcp.test.js`, `faq.test.js`) |
| Migration | `011_faq` : table créée ; base 0.12.0 ouverte par le serveur 0.11.0 puis de nouveau par la 0.12.0 | Conforme (connexion, comptes, demandes et tickets en 0.11.0 ; FAQ retrouvée en 0.12.0) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.12.0)

Chaque protection retirée seule, suites concernées rejouées (script de mutation du bac à sable), puis remise en place :

- cloison de la FAQ retirée en lecture : 4 échecs (`faq.test.js`, `cloison.test.js`) ;
- liste de la FAQ sans filtre d'entité : 1 échec ;
- permission `faq:gerer` non contrôlée : 5 échecs ;
- entrée commune ouverte au service technique : 4 échecs ;
- transformation d'un ticket sans contrôle du traitant : 1 échec ;
- transformation d'un incident ou d'une question non résolue : 1 échec ;
- deuxième entrée pour le même ticket : 1 échec ;
- retrait sans motif enregistré : 1 échec ;
- journal de la FAQ sans l'entité : 1 échec ;
- R2, message propre au refus ignoré : 2 échecs (`tickets.test.js`, `parametres-entite.test.js`) ;
- R3, casse des codes gardée : 1 échec ;
- R6, files du profil toujours vides : 1 échec.

Interface (`pages.test.tsx`, `help.test.ts`) :

- R1, étiquette remise en bouton : 1 échec ;
- R2, refus non affiché sous le réglage : 1 échec ;
- R4, codes par action non traduits : 2 échecs (FR et NL) ;
- R6, compteurs demandés à tous : 1 échec ;
- procédure réservée montrée à tous : 1 échec ;
- fiche d'un écran sans droit ouverte par « Aide » : 1 échec ;
- fiche d'un écran retirée : 4 échecs ;
- « ? » retiré d'un champ : 2 échecs ;
- captures remises sous `/help` : 1 échec ;
- recherche sensible aux accents : 1 échec ;
- retrait d'une question sans motif : 1 échec.

Code de la 0.12.0 : tout réussi (serveur 427/427, interface 217/217, un test des captures joué par `npm run help:check`).

## 0.11.0 (05/11/2026)

Tickets (standard, section 13.5), modules du gabarit 1.3.0 repris et adaptés aux rôles par entité (DV-97, DV-107) ; quatre remarques de la recette de la 0.10.0 (DV-106). Environnement : bac à sable de Claude, Node 22.23.4 ; parcours `ci.yml` rejoué sous Node 20.20.2. Aucune dépendance nouvelle ; migration `010_tickets`.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation (IDOR) | Question métier lue, traitée, commentée et modifiée par le seul service technique de l'entité du ticket, et par son demandeur ; incident, bug et souhait par l'administrateur ; autre entité 403, par l'API et par le MCP ; une personne habilitée dans les deux entités ne traite que l'entité active | Conforme (`tickets.test.js`, `cloison.test.js` : 2 lectures et 3 écritures de plus) |
| Autorisation | Note interne invisible du demandeur et refusée à qui ne traite pas la file ; demandeur limité à son contenu tant que le ticket est nouveau ; affectation à une personne qui ne traite pas la file dans l'entité du ticket refusée (`ASSIGNEE_INVALIDE`) ; question sans entité active refusée (`NO_ENTITE`) | Conforme (`tickets.test.js`) |
| Autorisation | Transfert vers une file que la personne ne traite pas : confirmation sans le contenu du ticket | Conforme (`tickets.test.js`) |
| Logique | Transitions contrôlées par une table ; motif obligatoire pour l'attente, la résolution, le rejet, l'annulation, la réouverture, le changement de priorité ou de file ; ticket fermé sans modification ni message (`TICKET_CLOSED`) ; réouverture dans le délai réglé | Conforme (`tickets.test.js`, tests du gabarit) |
| Validation | Schémas `ajv` du gabarit (`additionalProperties: false`) ; paramètres des files contrôlés : rôles connus seulement, délai de 1 à 365 jours, délais P1 à P4 cohérents | Conforme (`tickets.test.js`, `parametres.test.js`) |
| Fichiers | Capture : PNG ou JPEG reconnu sur ses premiers octets, 2 Mo au plus, structure parcourue et métadonnées retirées par `cleanPhoto` (EXIF, GPS, commentaire) ; image mal formée refusée ; servie avec `Content-Security-Policy: default-src 'none'`, par le cookie de session, jamais sans session | Conforme (`tickets.test.js`) |
| API | Corps de `/api/tickets` limité à 4 Mo (capture), toutes les autres routes à 256 ko | Conforme (revue de `app.js`) |
| Injections | Requêtes paramétrées ; interpolations du service des tickets limitées à des constantes et à `handledClause` (files et alias constants, valeurs en paramètres) | Conforme (`securite.test.js`, liste élargie) |
| Données | Paramètres des tickets jamais servis sans session (`/api/settings/public` limité à l'identité et à la palette) ; journal d'audit des tickets sans le titre ni le texte, avec l'entité du ticket | Conforme (`tickets.test.js`) |
| Authentification | Secret client à la forme d'un identifiant refusé (`SECRET_IS_ID`) par l'API et dès le premier appel du MCP ; secret enregistré inchangé, valeur absente du journal | Conforme (`sso.test.js`) |
| Journaux | Code d'erreur de Microsoft gardé seul (`AADSTS` suivi de chiffres), sans le reste du message (identifiant de trace) | Conforme (`sso.test.js`) |
| Secrets commités | `.gitignore` inchangé ; aucune valeur de NIXUS ni d'Entra dans l'archive | Conforme |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés ; les captures sont en base et partent avec la sauvegarde | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité ; aucune dépendance nouvelle |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | Neuf outils des tickets sous les droits de la personne ; changement de statut en deux appels ; parité route et outil ; lecture par le navigateur de la personne sur le réseau interne (DV-108) : aucun jeton ne passe par l'assistant, contenu d'un ticket traité comme une donnée | Conforme (`mcp.test.js`, `tickets.test.js`) ; lecture par le navigateur vérifiée dans Chromium |
| Migration | `010_tickets` : tables créées ; base 0.11.0 ouverte par le serveur 0.10.0 puis de nouveau par la 0.11.0 | Conforme (connexion, comptes et tickets corrects dans les deux sens) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.11.0)

Chaque protection retirée seule, suites rejouées :

- cloison du traitant retirée (`canHandle` sans l'entité) : 10 échecs (`tickets.test.js`, `cloison.test.js`) ;
- cloison des listes retirée (`handledClause` sans l'entité) : 1 échec ;
- contrôle de l'affectation retiré : 1 échec ;
- question sans entité active permise : 1 échec ;
- groupe des tickets servi sans session : 1 échec ;
- formats des paramètres des tickets non contrôlés : 1 échec ;
- nettoyage de la capture retiré : 1 échec ;
- refus de l'ID du secret retiré de l'API : 1 échec (`sso.test.js`) ;
- refus de l'ID du secret retiré du MCP : 1 échec ;
- code `AADSTS` non gardé : 1 échec ;
- mention « Enregistré le … » retirée du serveur : 1 échec.

Interface (`pages.test.tsx`) :

- fenêtre des nouveautés fermée par un clic à côté : 1 échec ;
- choix de la langue retiré de la fenêtre : 1 échec ;
- règle du secret retirée : 1 échec ;
- mention « Enregistré le … » retirée : 1 échec ;
- bouton « Signaler » inerte : 1 échec ;
- contexte sans la dernière erreur de l'API : 1 échec ;
- actions du traitant montrées sans contrôle : 1 échec ;
- transfert hors de sa file non géré : 1 échec.

Code de la 0.11.0 : tout réussi.

## 0.10.0 (05/11/2026)

Connexion Microsoft compatible avec Portal (standard, section 8.6), modules du gabarit 1.3.0 repris (DV-99). Environnement : bac à sable de Claude, Node 22.23.4 ; parcours `ci.yml` rejoué sous Node 20.20.2. Aucune dépendance nouvelle ; migration `009_sso`.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Code d'autorisation avec PKCE S256 ; `state`, `nonce` et vérificateur aléatoires, gardés en base (`auth_pending`, 15 minutes) avec le chemin de retour ; cookie d'état `HttpOnly`, `SameSite=Lax`, `Path=/api/auth`, 10 minutes, `Secure` en HTTPS, effacé au retour ; aucun `prompt` ni `max_age` | Conforme (`sso.test.js`) |
| Authentification | Jeton d'identité : RS256 seul, clé publiée par Microsoft (cache d'une heure), émetteur du locataire, audience, expiration, `nonce` ; jeton à signature fausse, d'un autre locataire, expiré ou au `nonce` différent refusé, sans session ouverte ; état volé ou inconnu refusé | Conforme (`sso.test.js`, contre un faux Microsoft qui signe ses jetons) |
| Authentification | Rattachement par `oid`, puis par adresse si la fiche n'a pas encore d'`oid` ; compte inconnu ou désactivé refusé (`SSO_UNKNOWN_ACCOUNT`) ; domaines acceptés en paramètre ; compte désactivé : sessions fermées tout de suite | Conforme (`sso.test.js`) |
| Authentification | Mode `sso` : mot de passe refusé hors accès de secours (`LOCAL_LOGIN_DISABLED`) ; passage en `sso` et retrait du dernier accès de secours refusés sans administrateur joignable (`SSO_NO_ADMIN`) | Conforme (`sso.test.js`) |
| Session | Cookie de session inchangé (`SameSite=Strict`, `HttpOnly`, `Secure`, 8 heures) ; `appendCookie` : la session et l'effacement du cookie d'état partent ensemble | Conforme (`sso.test.js`, `securite.test.js`) |
| Redirection ouverte | `next` accepté seulement s'il commence par un seul `/` et ne contient que lettres, chiffres et `-._~/`, sinon `/` (serveur `oidc.safeNext`, interface `connexion.safeNext`) | Conforme (`sso.test.js`, `pages.test.tsx`) |
| Autorisation | `/api/settings/auth` et ses outils MCP réservés à l'administrateur ; trois routes libres ajoutées à la liste écrite ; toute autre route exige une session | Conforme (`securite.test.js`, `sso.test.js`) |
| Données | Secret client chiffré (AES-256-GCM, `CONFIG_ENC_KEY`), jamais rendu par l'API ni le MCP (`secret_set` seulement), `***` au journal ; `oid` jamais rendu (`microsoft` : 0 ou 1) ; aucun jeton Microsoft gardé | Conforme (`sso.test.js`) |
| Interface | Départ automatique vers Microsoft en mode `sso` seulement, sauf `?deconnecte=1`, `?erreur=…`, `?local=1` ; aucun lien visible vers l'accès de secours | Conforme (`pages.test.tsx`) |
| Injections | Code d'erreur de l'adresse traduit par une clé, texte inconnu remplacé par le message générique ; aucun HTML | Conforme (`pages.test.tsx`) |
| Secrets commités | `.gitignore` inchangé ; locataire, application, secret et adresse saisis à l'écran | Conforme : aucune valeur Entra ni de NIXUS dans l'archive |
| Infrastructure | Dockerfile, compose, `nginx.conf` (déjà `X-Forwarded-Proto`), `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité ; aucune dépendance nouvelle (E-36) |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | `get_auth_settings` ; `update_auth_settings` en deux appels, secret masqué dans le résumé ; parité route et outil | Conforme (`sso.test.js`, `mcp.test.js`) |
| Migration | `009_sso` sur une base 0.9.1 : accès de secours au premier administrateur réel, aucun aux comptes de démonstration ni aux autres ; pas de relance | Conforme (`sso.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués. Non joué : le vrai Entra ID (recette sur NIXUS).

### Preuve d'échec des nouveaux tests (0.10.0)

Chaque protection retirée seule, suite `sso.test.js` rejouée (13 tests) :

- `prompt=login` ajouté à l'adresse d'autorisation : 1 échec ;
- contrôle du `nonce` retiré : 1 échec ;
- contrôle de la signature retiré : 1 échec ;
- `safeNext` neutralisé : 1 échec ;
- mot de passe accepté en mode `sso` : 1 échec ;
- `openSession` sans `appendCookie` (code de la 0.9.1) : 1 échec ;
- dernier accès de secours retirable : 1 échec ;
- migration sans accès de secours : 1 échec.

Interface :

- les trois exceptions retirées de `autoSsoAllowed` : 4 échecs ;
- `ToLogin` sans `next` : 1 échec.

Code de la 0.10.0 : tout réussi.

## 0.9.1 (03/11/2026)

Correctif de la 0.9.0 (R1 et R2, DV-94), interface seulement. Environnement : bac à sable de Claude, Node 22.23.4 ; parcours `ci.yml` rejoué sous Node 20.20.2. Aucune dépendance nouvelle, aucune migration, aucune route nouvelle ; serveur changé pour le numéro de version et la note de version seulement.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification, autorisation, IDOR, cloison | Aucune route ni permission changée ; suites de la 0.9.0 rejouées en entier | Conforme (test généré sur toutes les routes, `cloison.test.js`) |
| Données | Le compteur rechargé lit `GET /api/demandes/tableau-bord`, déjà réservé à `demandes:entite` ; le journal traduit un code par une table fixe (`CODES`) et la clé de traduction, sans HTML | Conforme (`demandes.test.tsx`, `pages.test.tsx`) |
| Injections | Libellé rendu comme texte par React ; code inconnu affiché tel quel, jamais interprété | Conforme (test R2 avec un code inconnu) |
| Secrets commités | `.gitignore` inchangé | Conforme : seul `.env.example`, aucune base, aucun `dist/`, aucune valeur de NIXUS ; copie de `STANDARD.md` v3.3 avec les valeurs d'exemple |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | Aucun outil changé | Conforme (`mcp.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.9.1)

Correction R1 retirée (la page ne demande plus le rechargement du tableau de bord) : 1 test échoue (« R1 (0.9.1, DV-94) »). Correction R2 retirée (code de l'état affiché brut) : 2 tests échouent (« R2 », FR et NL). Code de la 0.9.1 : tout réussi.

## 0.9.0 (02/11/2026)

Service technique : tableau de bord, liste, qualification, vues enregistrées (étape 8 ; GES-01, GES-02, GES-04, PRI-01, PRI-03 ; DV-88 à DV-93) et correction du contrôle 7 de la 0.8.0 (DV-86). Environnement : bac à sable de Claude, Node 22.23.4 ; parcours `ci.yml` rejoué sous Node 20.20.2. Aucune dépendance nouvelle. Migration `008_qualification`. Routes nouvelles : `GET /api/demandes/tableau-bord`, `POST /api/demandes/:id/qualifier`, cinq routes `/api/vues-demandes`. Permission nouvelle `demandes:qualifier` (gestionnaire, responsable).

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Session exigée sur toutes les routes nouvelles ; 401 sans session | Conforme (test généré sur toutes les routes) |
| Autorisation | Qualification : `demandes:qualifier` seulement ; agent, ouvrier et collègue refusés (403) ; tableau de bord et vues : `demandes:entite` ; état hors `a_qualifier` et `qualifiee` refusé (409) | Conforme (`qualification.test.js`, `vues-demandes.test.js`) |
| IDOR | Vue d'une autre personne : 404 (existence non révélée), lecture, modification et suppression ; vue d'une autre entité : 403 | Conforme (`vues-demandes.test.js`) |
| Cloison AC et CPAS | `POST /api/demandes/:id/qualifier` ajouté à `ECRITURES` de `cloison.test.js` (API et MCP, la demande reste « À qualifier ») ; lieu et catégorie d'une autre entité refusés ; filtres `categorie_id` et `batiment_id` d'une autre entité : 403 ; vues de l'entité active seulement | Conforme (`cloison.test.js`, `qualification.test.js`, `vues-demandes.test.js`) |
| Validation | Schémas `ajv` à `additionalProperties: false` : champ inconnu (`etat`) refusé ; priorité hors P1 à P4, durée hors 15 à 10 080 minutes, consignes au-delà de 2 000 caractères, date mal formée refusés ; filtres `etats` et `priorites` au motif de liste, chaque valeur contrôlée contre le catalogue (400) ; filtres d'une vue contrôlés par le même schéma | Conforme (`qualification.test.js`, `vues-demandes.test.js`) |
| Injections | Requêtes constantes du module ; liste des « ? » pour les listes de valeurs ; ordre de tri pris dans une table fixe (`TRIS`), sens `ASC` ou `DESC` seulement ; aucune valeur reçue dans le texte SQL | Conforme (test statique `securite.test.js`) |
| Données | Consignes, motif, durée et auteur de la qualification retirés de la fiche pour qui n'a pas `demandes:entite` (demandeur, bénéficiaire, qui suit) ; journal sans texte libre (motif et consignes notés 1 ou 0) ; vues : nom et filtres seulement | Conforme (`qualification.test.js`) |
| CSRF | Jeton anti-CSRF exigé sur la qualification et les écritures des vues | Conforme (test généré) |
| Secrets commités | `.gitignore` inchangé | Conforme : seul `.env.example`, aucune base, aucun `dist/`, aucune valeur de NIXUS |
| Interface | Textes rendus par React ; retard dit en mots et par une icône, pas seulement en couleur ; groupe de boutons des priorités en `radiogroup` (axe-core) | Conforme (tests, `a11y`, axe-core en FR et en NL) |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | `get_tableau_bord`, `qualifier_demande`, cinq outils des vues (suppression en deux appels) sous les droits de la personne ; parité API et MCP | Conforme (`qualification.test.js`, `vues-demandes.test.js`, `mcp.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.9.0)

Chaque contrôle retiré à tour de rôle, le reste du code de la 0.9.0 en place : sans le droit de qualifier, 2 tests échouent ; sans la cloison de la qualification, 1 ; sans le motif exigé, 2 ; sans le contrôle de l'état, 1 ; champs internes rendus au demandeur, 2 ; vue d'un collègue lisible, 1 ; sans la cloison des vues, 2 ; sans le plafond des vues, 1 ; sans le contrôle des valeurs de filtre, 1 ; écran Réglages de l'entité sans le groupe `pieces`, 1 (interface) ; famille `piece` du journal sans libellé, 1 (interface). La liste blanche du tri n'est pas éprouvable par l'API : le schéma refuse d'abord une valeur inconnue (400) ; elle reste une seconde barrière. Code de la 0.9.0 : tout réussi.

## 0.8.0 (30/10/2026)

Photos et pièces jointes des demandes (étape 6 ; DEM-09, DEM-16, RGPD-01, RGPD-02 ; DV-82 à DV-85). Environnement : bac à sable de Claude, Node 22.23.4. Dépendance nouvelle : `multer` 2.5.0 (E-16, décidé par Renaud le 28/10/2026), avec `busboy`, `streamsearch` et `append-field` (`type-is` était déjà là). Migration `007_pieces_jointes`. Routes nouvelles : `GET` et `POST /api/demandes/brouillon/pieces`, `GET /api/pieces/:id`, `GET /api/pieces/:id/fichier`, `DELETE /api/pieces/:id`.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Session exigée sur toutes les routes nouvelles, fichier compris (lecture par le cookie seul, comme une balise image) ; 401 sans session | Conforme (`pieces.test.js`, test généré sur toutes les routes) |
| Autorisation | Pièce de brouillon : son auteur seul, même face au service technique ; pièce de demande : demandeur, bénéficiaire et service technique (`demandes:entite`), pas qui suit seulement (« Moi aussi ») ; suppression selon DV-84 (demandeur tant que « Reçue », gestionnaire et responsable toujours, ouvrier jamais) ; droits contrôlés **avant** la lecture du corps | Conforme (`pieces.test.js`, `fichiers.test.js`) |
| IDOR | Identifiant d'une pièce d'une autre personne ou d'une autre entité : 403, par l'API comme par le MCP ; le nom du fichier sur le disque n'est jamais rendu | Conforme (`pieces.test.js`, `cloison.test.js`) |
| Cloison AC et CPAS | `GET /api/pieces/:id`, `GET /api/pieces/:id/fichier` et `DELETE /api/pieces/:id` ajoutés à la liste de `cloison.test.js`, la pièce reste en place | Conforme (`cloison.test.js`) |
| Validation (fichiers) | `multer` 2.x en mémoire, un seul fichier au champ `fichier`, `limits.fileSize` au plafond de l'entité (10 Mo au plus), `fileFilter` sur le type annoncé ; type vérifié sur les premiers octets ; photo parcourue et nettoyée (EXIF, GPS, commentaires, blocs texte du PNG), dimensions plafonnées ; PDF : en-tête, fin de fichier, refus de `/JavaScript`, `/JS`, `/Launch`, `/EmbeddedFile(s)`, `/RichMedia`, `/XFA`, `/SubmitForm`, `/ImportData`, y compris en noms échappés (`#xx`) ; exécutable renommé, SVG, PDF déguisé en JPEG, corps binaire brut, deux fichiers, champ inconnu : refusés et codés | Conforme (`fichiers.test.js`, `pieces.test.js`, `lieux.test.js`) |
| Validation (plafonds) | Nombre de pièces contrôlé avant la lecture (409 `PIECES_PLAFOND`) ; dépôt fermé (409 `PIECES_FERMEES`) ; taille au-delà du réglage : 413 `PAYLOAD_TOO_LARGE` dans l'enveloppe ; réglages bornés (0 à 10 pièces, 1 à 10 Mo) | Conforme (`pieces.test.js`) |
| Injections | Requêtes constantes, paramètres liés ; nom affiché nettoyé (chemin, caractères de contrôle, guillemets, `<>`) et extension remise d'après le type reconnu | Conforme (test statique `securite.test.js`, `pieces.test.js`) |
| Données | Stockage hors de la racine web (`/app/data/pieces`), nom généré par le serveur (32 caractères hexadécimaux), écriture atomique ; suppression réelle : ligne supprimée et fichier effacé du disque (RGPD-02) ; pièces du brouillon effacées avec lui et après 30 jours sans brouillon ; journal sans nom de fichier ni contenu | Conforme (`pieces.test.js`) |
| Téléchargement | Toujours en pièce jointe (`Content-Disposition: attachment`, nom ASCII et UTF-8), `nosniff`, `Cache-Control: private, no-store`, `Content-Security-Policy: default-src 'none'; sandbox` | Conforme (`pieces.test.js`) |
| CSRF | Jeton anti-CSRF exigé sur le dépôt et la suppression | Conforme (`pieces.test.js`, `lieux.test.js`) |
| Secrets commités | `.gitignore` inchangé | Conforme : seul `.env.example`, aucune base, aucun `dist/`, aucune valeur de NIXUS |
| Interface | Noms rendus par React, sans HTML injecté ; vignettes avec texte de remplacement ; « Retirer » avec confirmation ; consigne de prise de vue (DV-66) | Conforme (tests, `a11y`, axe-core en FR et en NL) |
| Infrastructure | `nginx.conf` : 11 Mo sur la seule route de dépôt des pièces, 1 Mo ailleurs ; `backup.sh` copie le dossier `pieces` (30 jours) ; Dockerfile, compose, `.env`, `ci.yml` inchangés | Conforme (`nginx -t` ; mesuré : 12 Mo refusé par nginx sur la route des pièces, 5 Mo transmis à l'API, 2 Mo refusé sur la photo d'un lieu ; test statique `pieces.test.js`) |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité (`multer` 2.5.0 compris) |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | `list_pieces_brouillon`, `get_piece`, `delete_piece` (deux appels) sous les droits de la personne ; aucun fichier transporté ; dépôt et téléchargement hors MCP (E-17, liste de 4 routes) | Conforme (`pieces.test.js`, `mcp.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

Limites connues : un PDF ne se réécrit pas ; ses métadonnées de document (auteur, logiciel) restent, et un contenu actif caché dans un flux compressé n'est pas décompressé pour être cherché. Le fichier n'est jamais affiché en ligne depuis l'adresse de l'API (pièce jointe, bac à sable).

### Preuve d'échec des nouveaux tests (0.8.0)

Chaque contrôle retiré à tour de rôle, le reste du code de la 0.8.0 en place : sans le plafond de taille de `multer`, 2 tests échouent ; sans le contrôle du type admis, 1 ; sans le refus des PDF actifs, 1 ; sans le contrôle des droits avant la lecture, 1 ; sans la cloison sur les pièces, 5 ; brouillon lisible par d'autres, 7 ; sans le verrou après prise en charge, 1 ; sans l'effacement du fichier sur le disque, 1 ; sans le plafond du nombre, 1 ; pièces lues par qui suit seulement, 1. Code de la 0.8.0 : tout réussi.

## 0.7.5 (29/10/2026)

Lieux récents (DV-74), bandeau de connexion (DV-53), affichage du journal d'audit (DV-76). Environnement : bac à sable de Claude, Node 22.23.4. Aucune route, aucune migration, aucune dépendance nouvelles.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Connexion inchangée côté serveur (message, limite de 15 essais) ; le bandeau d'échec s'efface à l'écran seulement | Conforme (tests, `pages.test.tsx`) |
| Autorisation | `lieux_recents` du profil : seulement les demandes de la personne elle-même, dans l'entité active | Conforme (`lieux-recents.test.js`) |
| IDOR | Aucune route nouvelle ; le profil ne prend aucun identifiant en entrée | Conforme |
| Cloison AC et CPAS | Lieux récents de l'entité active seulement ; changement d'entité testé | Conforme (`lieux-recents.test.js`, `cloison.test.js`) |
| Injections | Une requête nouvelle, constante, paramètres liés | Conforme (test statique `securite.test.js`) |
| Données | Aucune donnée enregistrée en plus : les lieux récents sont lus dans les demandes existantes ; lieux désactivés exclus | Conforme (`lieux-recents.test.js`) |
| Secrets commités | `.gitignore` inchangé | Conforme : seul `.env.example`, aucune base, aucun `dist/`, aucune valeur de NIXUS |
| Interface | Texte rendu par React, sans HTML injecté ; liste des lieux récents nommée pour les lecteurs d'écran | Conforme (tests, `a11y`, axe-core en NL) |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | `get_profile` rend `lieux_recents` comme l'API ; instructions du client complétées ; aucun outil nouveau | Conforme (`lieux-recents.test.js`, `mcp.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.7.5)

Services `demandes.js` et `session.js` de la 0.7.4 remis en place : `lieux-recents.test.js` échoue (1 réussi, 7 échecs). Écrans `LoginPage.tsx`, `JournalPage.tsx` et `LieuPicker.tsx` de la 0.7.4 remis en place : 5 tests de l'interface échouent (bandeau de connexion, « Oui » et « Non » du journal en FR et en NL, lieux récents en FR et en NL). Code de la 0.7.5 : tout réussi.

## 0.7.4 (29/10/2026)

Noms du lieu et de la catégorie dans le détail du journal d'audit (DV-50). Environnement : bac à sable de Claude, Node 22.23.4. Aucune route, aucune migration, aucune dépendance nouvelles.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Inchangée ; test généré sur toutes les routes | Conforme (tests) |
| Autorisation | Journal toujours réservé à l'administrateur, par l'API comme par le MCP ; les noms ne sont rendus que dans le journal | Conforme (`journal.test.js`, `journal-noms.test.js`) |
| IDOR | Aucune route nouvelle ; `GET /api/audit/:id` inchangé (administrateur seul) | Conforme (`journal-noms.test.js`) |
| Validation | Inchangée ; un identifiant du détail qui n'est pas un entier positif n'est pas cherché | Conforme (`journal-noms.test.js`) |
| Injections | Deux requêtes nouvelles, constantes, identifiants passés en un seul paramètre JSON (`json_each(?)`) ; aucune interpolation | Conforme (test statique `securite.test.js`) |
| Données | Aucune donnée enregistrée en plus : les noms sont lus à l'affichage, le journal ne change pas. Le bénéficiaire d'une demande reste un identifiant | Conforme (`journal-noms.test.js` : `details_json` sans nom) |
| Secrets commités | `.gitignore` inchangé | Conforme : seul `.env.example`, aucune base, aucun `dist/`, aucune valeur de NIXUS |
| Interface | Texte rendu par React, sans HTML injecté | Conforme (tests, `a11y`) |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | `list_audit` et `get_audit` rendent `noms` comme l'API ; aucun outil nouveau | Conforme (`journal-noms.test.js`, `mcp.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.7.4)

Service du journal de la 0.7.3 remis en place : `journal-noms.test.js` échoue (1 réussi, 5 échecs ; seul le test MCP passe, faute de `noms` des deux côtés) ; code de la 0.7.4 : 6 sur 6. Écran du journal de la 0.7.3 remis en place : les deux tests nouveaux de `pages.test.tsx` échouent ; code de la 0.7.4 : réussis. Sans la note 0.7.4, le test du catalogue des notes échoue.

## 0.7.3 (29/10/2026)

Correctif de sécurité des dépendances du serveur, sans changement fonctionnel (E-24, E-30), sur accord de Renaud. Environnement : bac à sable de Claude, Node 22.23.4 ; parcours du travail `tests` rejoué sous Node 20.20.2 sur les seuls fichiers versés par Git. Aucune route, aucune migration, aucune dépendance nouvelles.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Inchangée ; test généré sur toutes les routes | Conforme (tests) |
| Autorisation | Inchangée ; cloison AC et CPAS rejouée | Conforme (`cloison.test.js`) |
| Validation | Inchangée ; lecture des corps JSON par `body-parser` 1.20.9 | Conforme (tests) |
| Injections | Aucune requête nouvelle | Conforme (test statique `securite.test.js`) |
| Données | Inchangées | Conforme |
| Secrets commités | `.gitignore` inchangé ; 221 fichiers que Git verserait | Conforme : seul `.env.example`, aucune base, aucun `dist/`, aucune valeur de NIXUS |
| Interface | Inchangée | Conforme (tests) |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env`, `ci.yml` inchangés | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | **0 vulnérabilité** : `body-parser` 1.20.8 → 1.20.9 (haute, GHSA-27r3-jxmh-p828), `fast-uri` 3.1.8 → 3.1.9 (modérée), `qs` 6.16.0 → 6.16.2 (modérée), par `npm update body-parser qs fast-uri --no-save` ; `package.json` inchangé ; Express 4.22.3 inchangé ; jamais `npm audit fix`. E-24 et E-30 corrigés |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | Aucun outil nouveau | Conforme (`mcp.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.7.3)

Verrou du serveur de la 0.7.2 remis en place : `dependances.test.js` échoue (1 réussi, 1 échec : `node_modules/body-parser 1.20.8 < 1.20.9`) ; verrou de la 0.7.3 : 2 sur 2. Sans la note 0.7.3, le test du catalogue des notes échoue ; le test nouveau de la note 0.7.3 vérifie qu'elle ne s'ouvre ni pour le demandeur ni pour le responsable.

## 0.7.2 (29/10/2026)

Version sans changement fonctionnel : code prêt pour le dépôt public GitHub (licence EUPL-1.2). Environnement : bac à sable de Claude, Node 22.23.4 ; parcours du travail `tests` rejoué aussi sous Node 20.20.2 sur une copie qui ne contient que les fichiers versés par Git. Aucune route, aucune migration, aucune dépendance nouvelles.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Inchangée ; test généré sur toutes les routes | Conforme (tests) |
| Autorisation | Inchangée ; cloison AC et CPAS rejouée | Conforme (`cloison.test.js`) |
| Validation | Inchangée | Conforme (tests) |
| Injections | Aucune requête nouvelle | Conforme (test statique `securite.test.js`) |
| Données | Adresse, ports et dossiers de l'hôte d'acceptance remplacés par des valeurs d'exemple dans tous les fichiers de l'archive (`192.0.2.10`, 18443, 18080, `/volume1/docker/monapp`) ; adresse professionnelle d'un test d'écran remplacée par `jean.dupont@exemple.test` ; test de portabilité élargi à toute adresse IPv4 privée dans le code | Conforme (recherche sur les fichiers versés par Git : aucune occurrence) ; preuve d'échec ci-dessous |
| Secrets commités | `.gitignore` complété (`.env.*` sauf `.env.example`, fichiers de base SQLite, sauvegardes, certificats, clés, journaux) ; recherche de motifs de secrets sur les 219 fichiers que Git verserait | Conforme : aucun `.env`, aucune base, aucun `dist/`, aucun secret |
| Interface | Inchangée ; axe-core sans violation, FR et NL | Conforme (tests) |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `backup.sh`, `.env` inchangés ; `.github/workflows/ci.yml` ajouté (lecture du dépôt seulement, aucun secret, aucun déploiement) | Conforme |
| Dépendances | `npm audit --omit=dev` serveur | **1 haute, 2 modérées**, inchangées (`body-parser`, `fast-uri`, `qs`) ; E-24 ouvert, décision de Renaud ; jamais `npm audit fix`. Conséquence : l'étape `npm audit --omit=dev --audit-level=high` du travail `tests` échoue tant que E-24 n'est pas tranché (E-30) |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | Aucun outil nouveau | Conforme (`mcp.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.7.2)

Ligne `// 10.1.2.3` (adresse privée) ajoutée à `backend/src/config.js` : le test de portabilité élargi échoue (1 réussi, 1 échec) ; retirée : 2 sur 2. Sans la note 0.7.2, le test du catalogue des notes échoue ; le test nouveau de la note 0.7.2 vérifie qu'elle ne s'ouvre ni pour le demandeur ni pour le responsable.

## 0.7.1 (28/10/2026)

Correctif de la recette de la 0.7.0 (DV-04). Environnement : bac à sable de Claude, Node 22.23.4, Chromium (Playwright) sur l'interface construite et l'API réelle, base jetable. Aucune route, aucune migration, aucune dépendance nouvelles.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Inchangée ; test généré sur toutes les routes | Conforme (tests) |
| Autorisation | Inchangée ; cloison AC et CPAS rejouée | Conforme (`cloison.test.js`) |
| Validation | Schéma `brouillonSave` : le lieu admet `nature` (texte de 20 caractères au plus), rendu par le profil ; tout autre champ inconnu reste refusé (`additionalProperties: false`, testé). Interface : le lieu du brouillon est réduit aux champs du schéma | Conforme (`formulaire.test.js`, `demandes.test.tsx`) ; preuve d'échec ci-dessous |
| Injections | Aucune requête nouvelle | Conforme (test statique `securite.test.js`) |
| Données | Aucune donnée nouvelle ; la nature du lieu est déjà lisible par la personne ; mention complète livrée reformulée (« Responsable du traitement : … »), sens inchangé, à faire valider par le DPO comme en 0.7.0 | Conforme |
| Interface | Message « Brouillon enregistré à … » vérifié avec le lieu proposé d'office ; axe-core sans violation, FR et NL | Conforme (tests, contrôle visuel) |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `.env` inchangés ; image non reconstruite dans le bac à sable | Non joué (rien de changé côté image) |
| Dépendances | `npm audit --omit=dev` serveur | **1 haute, 2 modérées**, inchangées (`body-parser`, `fast-uri`, `qs`) ; E-24 ouvert avant la production, décision de Renaud ; jamais `npm audit fix` |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (E-09), inchangées |
| LLM et MCP | Aucun outil nouveau ; `save_brouillon` suit le schéma ; parité vérifiée | Conforme (`mcp.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.7.1)

Schéma remis dans son état 0.7.0 (sans `nature`) : le test nouveau de `formulaire.test.js` échoue (27 réussis, 1 échec) ; rétabli : 28 sur 28. Lieu du brouillon envoyé tel quel par l'interface (état 0.7.0) : le test renforcé de `demandes.test.tsx` échoue ; rétabli : 127 sur 127. Sans la note 0.7.1, le test du catalogue des notes échoue. Le défaut n'avait pas été vu en 0.7.0 parce que le lieu proposé simulé par les tests de l'interface n'avait pas de nature, et qu'aucun test du serveur n'envoyait au brouillon le lieu tel que le profil le rend.

## 0.7.0 (28/10/2026)

Étape 7 du planning. Environnement : bac à sable de Claude, Node 22.23.4, Chromium (Playwright) sur l'interface construite et l'API réelle, base jetable. Migration `006_demandes_formulaire` (tables et colonnes ajoutées seulement) ; routes nouvelles : `GET /api/demandes/voisines`, `POST /api/demandes/:id/suivre`, `GET /api/demandes/beneficiaires`, `GET`, `PUT`, `DELETE /api/demandes/brouillon`, `GET` et `POST /api/categories/:id/questions`, `GET`, `PUT`, `DELETE /api/questions-categorie/:id`. Aucune dépendance nouvelle.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Test généré sur toutes les routes, nouvelles comprises | Conforme (tests) |
| Autorisation | Cloison AC et CPAS : les routes à identifiant nouvelles sont dans `RESSOURCES` et `ECRITURES` de `cloison.test.js` (lecture et écriture refusées depuis l'autre entité, par l'API et le MCP, objet inchangé) ; demandes voisines et « Moi aussi » limitées à l'entité active ; réponse à une question de l'autre entité refusée ; brouillon lu par la seule personne ; écriture des questions réservée à `categories:gerer`, des mentions à `parametres:gerer` | Conforme (`cloison.test.js`, `voisines.test.js`, `formulaire.test.js`) |
| Validation | Schémas `ajv` à `additionalProperties: false` sur chaque corps nouveau ; règles métier refusées avec un code (`DEMANDE_PROPRE`, `DEMANDE_FERMEE`, `BENEFICIAIRE_INVALIDE`, `BENEFICIAIRE_DOUBLE`, `DATE_SOUHAITEE_INVALIDE`, `QUESTION_REPONSES`, `QUESTIONS_MAX`, `QUESTION_INVALIDE`, `REPONSE_INVALIDE`, `REPONSE_OBLIGATOIRE`) ; variables inconnues d'une mention refusées ; aucun numéro consommé par un dépôt refusé | Conforme (tests) ; preuve d'échec ci-dessous |
| Injections | Requêtes nouvelles paramétrées ; la liste des lieux du bâtiment n'ajoute que des « ? » | Conforme (test statique `securite.test.js`) |
| Données | Données nouvelles : bénéficiaire, date et moment, remarque du « Moi aussi », brouillon, réponses aux questions ; minimisation : ni nom ni numéro dans la liste des demandes voisines, remarque lue par le seul service technique, nom du demandeur caché à qui suit seulement, heure P1 cachée au demandeur ; journal sans texte libre (nombre de réponses, `beneficiaire_texte` à 1) ; brouillons hors journal (écart E-27) ; mentions d'information et DPO par entité (RGPD-10) | Conforme ; E-27 à soumettre |
| Interface | axe-core sans violation, FR et NL (formulaire, questions, réglages, aide) ; rouge des erreurs à 4,5:1 au moins en clair et en sombre (E-26 corrigé, `couleurs.test.tsx`) ; contrôle visuel à 1280 et 360 px, gabarits iPhone 13 et Galaxy S9+, aucun défilement horizontal | Conforme (tests, contrôle visuel) |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `.env` inchangés | Non joué (rien de changé côté image) |
| Dépendances | `npm audit --omit=dev` serveur | **1 haute, 2 modérées** : `body-parser` < 1.20.9, `fast-uri` ≤ 3.1.8 et, publié depuis la 0.5.2 sans changement du verrou, `qs` 6.7.0 à 6.16.0 (GHSA-6pq8-jhm2-2vcw, déni de service de `qs.stringify` avec `arrayFormat: 'comma'`, option que l'application n'emploie pas) ; E-24 ouvert avant la production, décision de Renaud ; jamais `npm audit fix` |
| Dépendances | `npm audit --omit=dev` interface ; `npm audit` complet | 3 modérées (E-09) ; 1 basse, 7 modérées, 6 hautes, outillage (E-18) ; inchangés |
| LLM et MCP | Onze outils nouveaux, dont deux en deux appels (`prepare_` et `confirm_`) ; parité vérifiée ; désactivation d'une question et effacement du brouillon en `prepare_` et `confirm_` | Conforme (`mcp.test.js`, `formulaire.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.7.0)

Chaque contrôle nouveau retiré un à un, puis rétabli : sans le contrôle des questions obligatoires au serveur, 2 tests échouent ; sans la cloison des questions, 4 ; sans le blocage de l'envoi à l'écran, 1 ; sans le contrôle des variables d'une mention, 1 (serveur) ; sans la mention au formulaire, 2 (interface) ; sans le rouge du thème clair, 1. Rétablis : serveur 287 sur 287, interface 127 sur 127.

## 0.5.2 (27/10/2026)

Correctif de la recette du 27/10/2026 (DV-04). Environnement : bac à sable de Claude, Node 22.23.4 (après `rm -rf node_modules && npm ci`), Chromium (Playwright) sur l'interface construite et l'API réelle. Aucune route, aucune migration, aucune dépendance nouvelles ; serveur inchangé hors note de version et numéro.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Inchangée ; test généré sur toutes les routes. L'écran de connexion contrôle en plus le format de l'adresse avant l'envoi ; le serveur garde son propre contrôle et son message unique | Conforme (tests) |
| Autorisation | Inchangée ; cloison AC et CPAS rejouée | Conforme (`cloison.test.js`) |
| Validation | Interface : adresse e-mail vide ou faite d'espaces, un seul message (« Ce champ est obligatoire ») ; mal formée, « Adresse e-mail non valide » (Utilisateurs et rôles, installation, connexion, contact de l'entité). Serveur : refus inchangé, par l'API et le MCP | Conforme (`pages.test.tsx`) ; preuve d'échec ci-dessous |
| Injections | Aucune requête nouvelle | Conforme (test statique `securite.test.js`) |
| Données | Aucune donnée nouvelle ; aucune ligne de journal nouvelle | Conforme |
| Interface | Champs en 16 px jusqu'à 768 px de large ; zoom à deux doigts permis (balise `viewport` sans `maximum-scale` ni `user-scalable`, WCAG 1.4.4) ; boutons de suite d'une demande espacés de 12 px ; axe-core sans violation, FR et NL ; contrôle visuel à 1280 et 360 px, gabarits iPhone 13 et Galaxy S9+, aucun défilement horizontal. E-26 (rouge d'erreur à 3,3:1) inchangé | Conforme (tests, contrôle visuel) ; Safari réel à confirmer à la recette ; E-26 ouvert |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `.env` inchangés ; image non reconstruite dans le bac à sable | Non joué (rien de changé côté image) |
| Dépendances | `npm audit --omit=dev` serveur | **1 haute, 1 modérée**, inchangées (`body-parser` < 1.20.9, `fast-uri` ≤ 3.1.8) ; E-24 ouvert avant la production, décision de Renaud ; jamais `npm audit fix` |
| Dépendances | `npm audit --omit=dev` interface ; `npm audit` complet | 3 modérées (E-09) ; 1 basse, 7 modérées, 6 hautes, outillage (E-18) ; inchangés |
| LLM et MCP | Aucun outil nouveau ; parité vérifiée | Conforme (`mcp.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.5.2)

Les sept fichiers de l'interface corrigés (`NouvelleDemandePage.tsx`, `index.css`, `validation.ts`, `i18n.ts`, `UsersPage.tsx`, `LoginPage.tsx`, `ReglagesForm.tsx`) remis dans leur état 0.5.1 : 5 tests de l'interface échouent sur 95 (boutons espacés, champs en 16 px, adresse e-mail dans trois écrans), 90 réussissent. Le test de la balise `viewport` réussit dans les deux états : il garde le zoom à deux doigts contre un retour en arrière. Fichiers rétablis : 95 sur 95. Côté serveur, sans la note 0.5.2, 8 tests des notes de version échouent sur 238 ; note rétablie : 238 sur 238.

## 0.5.1 (26/10/2026)

Correctif de la recette du 26/10/2026 (DV-04). Environnement : bac à sable de Claude, Node 22.23.4 (après `rm -rf node_modules && npm ci`), Chromium (Playwright) sur l'interface construite et l'API réelle. Aucune route, aucune migration, aucune dépendance nouvelles ; serveur inchangé hors note de version et numéro.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Inchangée ; test généré sur toutes les routes | Conforme (tests) |
| Autorisation | Inchangée ; cloison AC et CPAS rejouée | Conforme (`cloison.test.js`) |
| Validation | Interface : champ obligatoire vide ou fait seulement d'espaces signalé sous le champ avant l'envoi, dans tous les formulaires ; mots de passe refusés seulement vides (espaces gardés, DV-37). Serveur : refus inchangé, par l'API et le MCP | Conforme (`pages.test.tsx`, `demandes.test.tsx`, `espaces.test.js`) ; preuve d'échec ci-dessous |
| Injections | Aucune requête nouvelle | Conforme (test statique `securite.test.js`) |
| Données | Aucune donnée nouvelle ; aucune ligne de journal nouvelle | Conforme |
| Interface | Liste des bâtiments refermable (`aria-expanded`, focus rendu) ; messages d'erreur reliés au champ (`aria-invalid`, `aria-describedby`, `role="alert"`) ; axe-core sans violation, FR et NL ; parcours à 1280 et 360 px, gabarits iPhone 13 (NL) et Galaxy S9+ (FR), aucun défilement horizontal. Le rouge d'erreur d'Ant Design (`#ff4d4f`) contraste à 3,3:1 sur blanc, sous 4,5:1 : écart E-26 | Conforme (tests, contrôle visuel) ; E-26 ouvert |
| Infrastructure | Dockerfile, compose, `nginx.conf`, `.env` inchangés ; image non reconstruite dans le bac à sable | Non joué (rien de changé côté image) |
| Dépendances | `npm audit --omit=dev` serveur | **1 haute, 1 modérée**, inchangées depuis la 0.5.0 (`body-parser` 1.20.8, `fast-uri` 3.1.8) ; sans accord de Renaud, correctif retiré de la 0.5.1 ; écart E-24 ouvert avant la production ; jamais `npm audit fix` |
| Dépendances | `npm audit --omit=dev` interface ; `npm audit` complet | 3 modérées (E-09) ; 1 basse, 7 modérées, 6 hautes, outillage (E-18) ; inchangés |
| LLM et MCP | Aucun outil nouveau ; parité vérifiée | Conforme (`mcp.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests (0.5.1)

Les sept fichiers d'écran corrigés (`LieuPicker.tsx`, `DemandesPage.tsx`, `NouvelleDemandePage.tsx`, `ListesValeursPage.tsx`, `EntitesPage.tsx`, `LoginPage.tsx`, `ReglagesForm.tsx`) remis dans leur état 0.5.0 : 9 tests de l'interface échouent sur 89 (les 8 tests nouveaux et le contrôle des clés de traduction), 80 réussissent. Fichiers rétablis : 89 sur 89. Côté serveur, le test de la note 0.5.1 échoue sans la note.

## 0.5.0 (26/10/2026)

Étape 5. Environnement : bac à sable de Claude, Node 22.23.4 (après `rm -rf node_modules && npm ci`), Chromium (Playwright) sur l'interface construite et l'API réelle, Docker 29.9.2 pour la mise à jour depuis la 0.4.1. Routes nouvelles : `GET`, `POST /api/demandes`, `GET /api/demandes/:id`, `PUT /api/auth/lieu-habituel` ; migration `005_demandes` ; aucune dépendance nouvelle.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Authentification | Les routes nouvelles exigent une session (test généré sur toutes les routes) ; écriture sans jeton anti-CSRF refusée | Conforme (tests) |
| Autorisation | Cloison : une demande, un lieu ou une catégorie de l'autre entité répond 403, par l'API et par le MCP, sans consommer de numéro ; liste de l'entité limitée à l'entité active | Conforme (`cloison.test.js`, `demandes.test.js`) ; preuve d'échec ci-dessous |
| Autorisation | SEC-02 : un demandeur ne lit que ses demandes ; la liste de l'entité (`perimetre=entite`) est réservée à `demandes:entite` (gestionnaire, responsable) | Conforme (tests) ; preuve d'échec ci-dessous |
| Autorisation | Lieu habituel : actif, dans une entité où le compte a un rôle ; sinon 409 | Conforme (tests) |
| Validation | Schéma `additionalProperties:false` : `etat`, `priorite`, `numero` envoyés par le client refusés (400) ; description de 10 caractères au moins comptés sans les espaces autour ; un seul lieu | Conforme (tests) |
| Validation | DV-37 : espaces de début et de fin retirés de toute chaîne reçue, routes et MCP, sauf les mots de passe ; champ obligatoire fait d'espaces refusé ; contrôle de tous les champs obligatoires de tous les schémas | Conforme (`espaces.test.js`) ; preuve d'échec ci-dessous |
| Logique | Numéro attribué dans la transaction, unique par contrainte (`numero`, et entité, année, rang) ; sans trou après un échec ; 40 attributions concurrentes et 20 dépôts simultanés par l'API : tous différents et consécutifs ; changement de mode sans réutilisation | Conforme (`numerotation.test.js`, `demandes.test.js`) |
| Injections | Requêtes paramétrées ; aucune valeur interpolée ; nettoyage de la migration par requêtes constantes, une par colonne | Conforme (test statique `securite.test.js`) |
| Données | Journal : `demande.create` sans la description (numéro, lieu, catégorie, priorité) ; `user.lieu_habituel` ; `systeme.espaces` avec les seuls champs changés ; empreintes des mots de passe jamais lues par le nettoyage | Conforme (tests) |
| Interface | Parcours de dépôt à 1280, 768 et 360 px, gabarits iPhone 13 et Galaxy S9+, FR et NL, aucun défilement horizontal ; axe-core sans violation sur les quatre écrans nouveaux, FR et NL | Conforme (contrôle visuel, tests) |
| Infrastructure | Image 0.5.0 : `id -u` 10001 ; CSP servie sur `/demandes/nouvelle` ; mise à jour depuis la 0.4.1 et retour, sans restauration | Conforme (bac à sable) |
| Dépendances | `npm audit --omit=dev` serveur | **1 haute, 1 modérée** : `body-parser` 1.20.8 (GHSA-27r3-jxmh-p828, déni de service par un corps compressé) et `fast-uri` 3.1.8 (quatre avis), publiées après la 0.4.1, verrou inchangé ; correctifs dans la même génération (`body-parser` 1.20.9, `fast-uri` 3.1.9) ; `npm audit fix` interdit : écart E-24, décision de Renaud |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées, inchangées (E-09) |
| Dépendances | `npm audit` complet de l'interface | 1 basse, 7 modérées, 6 hautes, outillage (E-18) ; base d'avis mise à jour depuis la 0.4.1, verrou inchangé |
| LLM et MCP | Outils `create_demande`, `list_demandes`, `get_demande`, `set_lieu_habituel` sous les droits de la personne, mêmes contrôles que l'API ; parité vérifiée | Conforme (`mcp.test.js`, `demandes.test.js`) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests

| Contrôle retiré | Suite | Résultat sans le contrôle |
| --- | --- | --- |
| `nettoyer()` retiré des routes et du MCP | `espaces.test.js` | 7 tests : 2 réussis, 5 échecs |
| SEC-02 : lecture d'une demande d'un autre agent | `demandes.test.js` | 13 tests : 11 réussis, 2 échecs |
| Cloison : entité de la demande lue et du lieu déposé | `cloison.test.js` | 33 tests : 30 réussis, 3 échecs |
| `perimetre=entite` ouvert à tout rôle | `demandes.test.js` | 13 tests : 11 réussis, 2 échecs |

Chaque contrôle remis, les suites repassent à 0 échec (53 tests sur les trois fichiers).

## 0.4.1 (23/10/2026)

Version de correctif (DV-04). Environnement : bac à sable de Claude, Node 22.22.0 (après `npm ci`), Chromium (Playwright) pour le contrôle visuel sur l'interface construite et l'API réelle. Aucune route nouvelle, aucune dépendance nouvelle, aucune migration. Seules les lignes touchées sont détaillées ; les autres contrôles de la grille ont été rejoués par les suites complètes et restent conformes.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Autorisation | Nom de l'auteur d'une modification rendu aux seules personnes qui ont un rôle dans l'entité de la fiche (`services/trace.js`, `voitLeNom`) ; hors de l'entité, la date seule ; la cloison refuse déjà la lecture de la fiche à une autre entité | Conforme (tests) ; preuve d'échec ci-dessous |
| Données | Les fiches ne rendent plus les identifiants internes des auteurs (`created_by`, `updated_by`) ; seuls un état, une date et un nom | Conforme (test) |
| Données | Journal d'audit : seuls les champs changés d'une catégorie, d'un congé, d'une fermeture, d'un lieu, d'une valeur de liste ou d'une entité, avec l'ancienne et la nouvelle valeur ; aucune ligne pour un enregistrement sans changement (minimisation) | Conforme (6 tests, tous en échec sur le code 0.4.0) |
| Injections | Lecture de la ligne avant modification par des requêtes constantes, une par table prévue ; aucun nom de table interpolé | Conforme (test statique `securite.test.js`) |
| Interface | Aucun défilement horizontal, 1280 et 360 px, gabarits iPhone 13 et Galaxy S9+, FR et NL ; axe-core sans violation sur le simulateur | Conforme (contrôle visuel, tests) |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées, inchangées (E-09) |
| Dépendances | `npm audit` complet de l'interface | 1 basse, 7 modérées, 12 hautes, inchangées, outillage (E-18) |
| LLM et MCP | Aucun outil nouveau ; les outils des fiches rendent la même trace que l'API, sous les droits de la personne | Conforme (parité) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests

| Contrôle retiré | Suite | Résultat sans le contrôle |
| --- | --- | --- |
| Nom réservé aux personnes de l'entité (`voitLeNom` remplacé par « toujours ») | `trace.test.js` | 6 tests : 5 réussis, 1 échec |
| Journal limité aux champs changés (code 0.4.0 des six services) | `journal-diff.test.js` | 6 tests : 0 réussi, 6 échecs |

Chaque contrôle remis, les suites repassent à 0 échec.

## 0.4.0 (22/10/2026)

Environnement : bac à sable de Claude, Node 22.22.0 pour les suites (après `npm ci`), Chromium (Playwright) pour le contrôle visuel sur l'interface construite servie avec la CSP de `nginx.conf`. Seules les lignes touchées par la version sont détaillées ; les autres contrôles de la grille ont été rejoués par les suites et restent conformes.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Secrets | Aucun secret dans les catalogues nouveaux (`categories.json`, `priorites.json`, `calendrier.json`) | Conforme |
| Authentification | Toutes les routes nouvelles exigent une session ; la liste des routes libres est inchangée | Conforme (test d'énumération) |
| Autorisation | Écriture des catégories : permission `categories:gerer` dans l'entité active ; refus au demandeur, au gestionnaire, à l'administrateur sans rôle, par l'API et le MCP | 403 (tests) ; preuve d'échec ci-dessous |
| Autorisation | Écriture des priorités, de l'horaire, des congés et fermetures : permission `delais:gerer` ; mêmes refus | 403 (tests) ; preuve d'échec ci-dessous |
| Autorisation | Cloison : catégories et jours non ouvrés de l'autre entité refusés en lecture et en écriture, par l'API et le MCP ; nature sous un domaine de l'autre entité refusée ; priorités et horaire lus et écrits dans l'entité active seulement (personne habilitée dans les deux entités) ; simulateur avec une catégorie de l'autre entité refusé | 403 ou 409 (tests) ; preuve d'échec ci-dessous |
| Injections | Aucune interpolation de valeur dans le SQL ; `COLUMNS` et `FROM` constants dans les services nouveaux | Conforme (tests statiques) |
| Validation | Icône, priorité, couleur, unité hors catalogue ; heure `HH:MM` ; jour 1 à 7 ; `MM-JJ` et dates ISO ; délais bornés selon l'unité ; champ inconnu (`is_active: 0`, `code` d'une priorité) refusé | 400 ou 409 (tests) |
| Disponibilité | Calcul d'échéance borné : sans aucun jour ouvré sur trois ans, réponse `CALENDRIER_VIDE` au lieu d'une boucle | 409 (test) |
| Données | Aucune donnée personnelle nouvelle ; chaque écriture au journal d'audit avec l'entité ; ancienne et nouvelle valeur des priorités et de l'horaire | Conforme (tests) |
| Données | Migration `004_referentiel_demandes` sur une base 0.3.1 (AC, CPAS, une entité désactivée, un lieu) : valeurs livrées aux seules entités actives, rien d'autre touché, relance sans effet | Conforme (test) |
| Interface | Aucune violation de CSP, aucun défilement horizontal, 1280 et 360 px, FR et NL ; axe-core sans violation sur chaque onglet | Conforme (contrôle visuel, tests) |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées, inchangées (E-09) |
| Dépendances | `npm audit` complet de l'interface | 1 basse, 7 modérées, 12 hautes, inchangées, outillage (E-18) |
| Dépendances | Aucune dépendance nouvelle (`dayjs/plugin/customParseFormat` fait partie de `dayjs`) | Conforme |
| LLM et MCP | Parité des routes et des outils, 25 outils exposés de plus ; désactivations et retours aux valeurs livrées en deux appels, droit contrôlé dès `prepare_*` | Conforme (tests) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests

| Contrôle retiré | Suite | Résultat sans le contrôle |
| --- | --- | --- |
| Permission `categories:gerer` (`services/categories.js`, `gestion`) | `categories.test.js` | 12 tests : 9 réussis, 3 échecs |
| Permission `delais:gerer` (`services/priorites.js`, `gestion`) | `priorites.test.js` | 8 tests : 5 réussis, 3 échecs |
| Permission `delais:gerer` (`services/calendrier.js`, `gestion`) | `calendrier.test.js` | 15 tests : 12 réussis, 3 échecs |
| Contrôle d'entité des catégories et des jours non ouvrés (`load` et `loadJour`) | `cloison.test.js` | 30 tests : 22 réussis, 8 échecs |

Chaque contrôle remis, les suites repassent à 0 échec.

## 0.3.1 (22/10/2026)

Version de contenu : texte de l'aide et de l'assistant, note de version. Aucun changement du serveur hors `config/notes-version.json`, aucune route nouvelle, aucune dépendance nouvelle, aucune migration. Grille rejouée par les suites complètes : conforme, comme en 0.3.0. `npm audit --omit=dev` : serveur 0, interface 3 modérées (E-09), inchangés. Aucun test de sécurité retiré ni affaibli. Les trois contrôles qui ne restent jamais « non joués » ont été joués par les suites (`securite.test.js`, `cloison.test.js`).

## 0.3.0 (22/10/2026)

Environnement : bac à sable de Claude, Node 22.22.0 pour les suites (après `rm -rf node_modules && npm ci`), Docker 29.9.1 pour les images (Node 20.19.5, nginx 1.27.5, prises sur `mirror.gcr.io`), Chromium pour le contrôle visuel. Images construites avec un certificat d'autorité ajouté pour le proxy du bac à sable, dans des Dockerfile de test non livrés ; les Dockerfile livrés sont inchangés depuis la 0.1.1. Seules les lignes touchées par la version sont détaillées ; les autres contrôles de la grille ont été rejoués par les suites et restent conformes.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Secrets | Aucun secret dans les catalogues de paramètres (`parametres-instance.json`, `parametres-entite.json`) ; page de connexion limitée aux paramètres marqués publics | Conforme (test : `default_ui_mode` absent de `/api/settings/public`) |
| Secrets | Archive sans `.env`, ni base, ni photo (`tar tzf`) | Conforme |
| Secrets | `/.env` par nginx | 404 (mesuré sur le compose) |
| Authentification | Toute route hors liste écrite exige une session (énumération, routes nouvelles comprises) ; la liste des routes libres est inchangée | Conforme (test) |
| Autorisation | Paramètres de l'instance et réglage des modules : administrateur seul, refus au responsable, par l'API et le MCP | 403 (tests) |
| Autorisation | Journal d'audit : administrateur seul (décision du 22/10/2026), par l'API et le MCP | 403 (tests) ; preuve d'échec ci-dessous |
| Autorisation | Réglages de l'entité : permission `parametres:gerer` dans l'entité active ; refus au gestionnaire, au demandeur, à l'administrateur sans rôle ; responsable dans une entité, simple demandeur dans l'autre : refus dans l'autre | 403 (tests) ; preuve d'échec ci-dessous |
| Autorisation | Cloison des réglages de l'entité : chaque entité lit et écrit seulement ses valeurs ; entité dans le corps refusée | Conforme (tests) |
| Autorisation | Module éteint : chaque route d'écriture des lieux, énumérée sur l'application montée, répond 403 `MODULE_DISABLED` ; outils MCP d'écriture retirés et refusés ; rôle contrôlé avant le module | Conforme (tests) ; preuve d'échec ci-dessous |
| Injections | Aucune interpolation de valeur dans le SQL ; `COLUMNS` et `FROM` du journal sont des constantes ; filtre `action` du journal en expression fermée, injection refusée (400) | Conforme (tests statiques et test) |
| Validation | Valeur d'un paramètre contrôlée selon le catalogue : choix hors liste, texte vide exigé, longueur, téléphone, adresse électronique, entier borné ; clé hors catalogue 404 | 400 ou 404 (tests) |
| Validation | Assistant d'installation : langue inconnue, module du noyau, module à venir, code inconnu refusés sans rien créer | 400 (test) |
| Validation | Dates du journal au format ISO seulement | 400 (test) |
| Données | Journal d'audit : chaque réglage, module, installation, nouveautés lues ; entité notée sur les actions d'une entité ; aucun mot de passe, empreinte ni jeton dans le détail | Conforme (tests) |
| Données | Migration `003_parametres` sur une base 0.2.0 réelle : aucune donnée perdue, photos lues ensuite ; retour à la 0.2.0 sur la base migrée | Conforme (compose du bac à sable) |
| API | Le journal n'a que deux routes de lecture ; aucune route n'écrit ni n'efface le journal | Conforme (test) |
| Ergonomie | Liens à la couleur principale de l'institution au lieu du bleu d'Ant Design (#1677ff, contraste insuffisant sur blanc) | Corrigé dans `App.tsx` |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées, inchangées (E-09) ; aucune haute ni critique |
| Dépendances | `npm audit` complet de l'interface | 1 basse, 7 modérées, 12 hautes, inchangées, toutes dans l'outillage (E-18) |
| Dépendances | Aucune dépendance nouvelle | Conforme |
| Infrastructure | `id -u` dans `gmao-api` | `10001` |
| LLM et MCP | Parité des routes et des outils, routes nouvelles comprises ; retours à la valeur livrée en deux appels | Conforme (tests) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests

| Contrôle retiré | Suite | Résultat sans le contrôle |
| --- | --- | --- |
| Contrôle du module dans la gestion des lieux (`services/lieux.js`, `assertActif('patrimoine')`) | `modules.test.js` | 8 tests : 5 réussis, 3 échecs (écritures refusées, autre entité, outils MCP) |
| Contrôle de la permission `parametres:gerer` (`services/parametres-entite.js`, `gestion`) | `parametres-entite.test.js` | 6 tests : 3 réussis, 3 échecs (droits, cloison, MCP) |
| Réserve à l'administrateur (`services/journal.js`, `admin`) | `journal.test.js` | 7 tests : 6 réussis, 1 échec (lecture réservée) |

Chaque contrôle remis, les suites repassent à 0 échec.

## 0.2.0 (21/10/2026)

Environnement : bac à sable de Claude, Node 22.22.0 pour les suites, Docker 29.9.1 pour les images (Node 20.19.5, nginx 1.27.5), Chromium pour le contrôle visuel. Les images ont été construites avec un certificat d'autorité ajouté pour le proxy du bac à sable, dans des Dockerfile de test non livrés ; les Dockerfile livrés sont inchangés depuis la 0.1.1. Seules les lignes touchées par la version sont détaillées ; les autres contrôles de la grille ont été rejoués par les suites et restent conformes.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Secrets | Motifs de secrets, valeurs de repli, `eval`, `child_process` dans `src/` (tests statiques) | Conforme |
| Secrets | Archive sans `.env`, ni base, ni photo (`tar tzf`) ; aucune photo dans `demo.js` (test) | Conforme |
| Secrets | `/.env` et `/.git/config` par nginx | 404 (mesuré sur le compose) |
| Authentification | Toute route hors liste écrite exige une session (énumération, routes des lieux et des listes comprises) | Conforme (test) |
| Authentification | Photo lue sans session | 401 (test et nginx) |
| Autorisation | Cloison : lecture et écriture d'un lieu, d'une photo et d'une valeur de liste de l'autre entité, par l'API et le MCP | 403 (`cloison.test.js`, 21 tests) ; preuve d'échec ci-dessous |
| Autorisation | Parent ou type d'une autre entité à la création d'un lieu | 409 `LIEU_PARENT`, `VALEUR_INVALIDE` (test) |
| Autorisation | Écriture au rôle le plus bas : demandeur et administrateur sans rôle métier sur les lieux ; gestionnaire sur les listes | 403 (tests) |
| Autorisation | Entité dans le corps d'une création de lieu | 400, jamais lue (test) |
| Autorisation | Jeton `prepare_*` refusé à qui n'a pas le droit d'écrire | Conforme (test) |
| Injections | Aucune interpolation de valeur dans le SQL ; `COLUMNS` et `FROM` des nouveaux services sont des constantes | Conforme (tests statiques) |
| Injections | Chemin d'une photo : nom généré par le serveur, contrôlé par expression régulière et résolu sous `PHOTOS_DIR` avant toute lecture, écriture ou effacement | Conforme (revue du code) |
| Validation | Schéma `ajv` sur tout corps, requête et paramètre ; codes, natures, statuts et listes en liste fermée ; champ inconnu 400 | Conforme (tests) |
| Validation | Téléversement : exécutable renommé, type annoncé faux, SVG, fichier tronqué, dimensions de 9 000 pixels | 400 `FILE_TYPE` ou `FILE_INVALID` (tests) |
| Validation | Téléversement trop gros | 413 `PAYLOAD_TOO_LARGE` par l'API (test) ; 413 par nginx au-delà de 1 Mo (mesuré) |
| Validation | Métadonnées : EXIF, position GPS, appareil, commentaire du JPEG ; bloc texte du PNG | Absents du fichier écrit (tests) ; photo réelle de 3 000 × 2 000 px avec EXIF et GPS déposée par l'écran : fichier de 1 600 × 1 067 px sans EXIF (contrôle visuel) |
| Validation | Stockage hors racine web, lecture authentifiée, `nosniff`, `no-store` | Conforme (tests) |
| Données | Suppression réelle d'une photo, effacement de l'ancienne au remplacement, même d'un autre format | Conforme (tests : nombre de fichiers sur le disque) |
| Données | Journal d'audit des lieux, des valeurs et des photos, sans nom de fichier | Conforme (tests) |
| Données | Sauvegarde et restauration des photos | Jouées sur le compose (bac à sable) |
| API | CSRF sur le dépôt de photo | 403 `CSRF` sans en-tête (test) |
| API | Transitions côté serveur : désactivation d'un lieu qui contient des lieux actifs, réactivation sous un parent inactif, écriture sur un lieu désactivé | 409 (tests) |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées, inchangées (E-09) ; aucune haute ni critique |
| Dépendances | `npm audit` complet de l'interface | 1 basse, 7 modérées, 12 hautes, toutes dans l'outillage de construction et de test, aucune dans `dist/` (E-18) |
| Dépendances | Aucune dépendance nouvelle ; `multer` écarté (E-16) | Conforme |
| Infrastructure | `id -u` dans `gmao-api` ; propriétaire du dossier des photos | `10001` ; `10001` |
| LLM et MCP | Parité des droits API et MCP sur les lieux et les listes ; effacement de photo en deux appels | Conforme (tests) |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des nouveaux tests

| Contrôle retiré | Suite | Résultat sans le contrôle |
| --- | --- | --- |
| Entité vérifiée au chargement d'un lieu (`services/lieux.js`, `load`) | `cloison.test.js` | 21 tests : 10 réussis, 11 échecs |
| Entité vérifiée au chargement d'une valeur (`services/listes-valeurs.js`, `load`) | `cloison.test.js` | 21 tests : 17 réussis, 4 échecs |
| Retrait des segments de métadonnées du JPEG (`images.js`) | `lieux.test.js` | 21 tests : 20 réussis, 1 échec (« photo : dépôt JPEG, métadonnées retirées sur le disque ») |
| Contrôle du type annoncé (`images.js`) | `lieux.test.js` | 21 tests : 20 réussis, 1 échec (« photo : contrôle du contenu et non de l'étiquette ») |

Chaque contrôle remis, les suites repassent à 0 échec (fichiers comparés par `diff`).

## 0.1.0 (15/10/2026)

Environnement : bac à sable de Claude, Node 22.22.0 pour les suites, Docker 29.8.2 pour les images (Node 20.19.5, nginx 1.27.5). Les images ont été construites avec un certificat d'autorité ajouté pour le proxy du bac à sable, dans un Dockerfile de test non livré ; les Dockerfile livrés sont ceux de l'archive.

| Famille | Contrôle | Résultat |
| --- | --- | --- |
| Secrets | Motifs de secrets et valeurs de repli dans `src/` (test statique) | Conforme |
| Secrets | Archive sans `.env` ni base (`tar tzf`) | Conforme |
| Secrets | `/.env`, `/.git/config`, `/backup.zip`, `/package.json` servis par nginx | Conforme : 404 ou page de l'interface, jamais le fichier (mesuré sur le compose) |
| Secrets | Erreur provoquée sans trace (`BAD_JSON`, 500 neutre) | Conforme (test) |
| Secrets | Base neuve sans compte ; démarrage refusé sans secret en production | Conforme (tests) |
| Secrets | CORS : aucun en-tête `Access-Control-Allow-Origin` | Conforme (aucun module CORS monté) |
| Secrets | Cookie `HttpOnly`, `SameSite=Strict`, `Secure` derrière HTTPS ; redirection HTTP vers HTTPS avec le port publié | Conforme (test ; 301 vers `https://…:18444` mesuré sur le compose) |
| Secrets | En-têtes sur `/` et `/api/version` | Conforme ; HSTS absent tant que le certificat est auto-signé |
| Authentification | Toute route hors liste écrite exige une session (énumération) | Conforme (test, 30 routes énumérées) |
| Authentification | Hachage `bcryptjs` 10 tours, autre format refusé | Conforme |
| Authentification | Seizième essai de connexion : 429 | Conforme (mesuré au contrôle visuel : 429 après 15 essais) |
| Authentification | Jeton inventé, expiré, rejoué après déconnexion : 401 | Conforme (tests) |
| Authentification | Réinitialisation par courriel | Non applicable : pas encore construite |
| Autorisation | IDOR et cloison d'entité : objet de l'autre entité refusé par l'API et le MCP | Conforme (`cloison.test.js`) ; preuve d'échec jointe ci-dessous |
| Autorisation | Écritures au rôle le plus bas : 403 | Conforme (tests entités, rôles, comptes) |
| Autorisation | Rôle modifiable dans la requête | Conforme : `role` refusé dans les schémas ordinaires ; rôles d'entité et rôle d'instance réservés à l'administrateur |
| Autorisation | Mass assignment : `additionalProperties: false`, champ inconnu 400 | Conforme (tests) |
| Autorisation | Dernier administrateur protégé | Conforme (test) |
| Injections | Aucune interpolation de valeur dans le SQL (test statique ; constantes `COLUMNS`, `FROM`, `PROFILE` vérifiées) | Conforme |
| Injections | `eval`, `new Function`, `child_process` dans `src/` | Conforme (test statique) |
| Injections | `dangerouslySetInnerHTML` | Conforme : absent |
| Validation | Schéma `ajv` sur tout corps, requête et paramètre d'URL | Conforme |
| Validation | Téléversement | Non applicable : pas de fichier en 0.1.0 |
| API | Limites de débit lecture et écriture, `trust proxy` | Conforme (en place) |
| API | Routes montées égales à la liste du contrat ; aucune route de test | Conforme ; la commande de démonstration n'est pas une route |
| API | Aucun hachage ni secret dans une réponse (`/me`, comptes, membres, rôles) | Conforme (test) |
| API | Transitions et règles côté serveur (rôle d'office, dernière entité, doublon de rôle) | Conforme (tests) |
| API | CSRF : écriture sans en-tête ou avec un faux : 403 | Conforme (test, changement d'entité compris) |
| Dépendances | `npm audit --omit=dev` serveur | 0 vulnérabilité |
| Dépendances | `npm audit --omit=dev` interface | 3 modérées (`react-router-dom` 6 : redirection ouverte par une URL commençant par `//`, GHSA-2j2x-hqr9-3h42) ; aucune haute ni critique. Correctif seulement en version 7, changement de génération interdit sans accord de Renaud. L'application ne construit aucune redirection à partir d'une donnée saisie. |
| Dépendances | Toutes les dépendances dans la section 4 du standard | Conforme : aucune dépendance nouvelle |
| Dépendances | `npm ci` dans le Dockerfile du serveur, verrou livré ; `npm ls` arrête la construction sur une installation incomplète | Conforme |
| Dépendances | Aucun script, style ni police chez un tiers | Conforme : Inter embarquée, aucune URL chargée par `dist/` |
| Données | Base non exposée | Conforme : `sql.js`, aucun port |
| Données | Journaux sans mot de passe ni jeton | Conforme : 0 occurrence dans `docker logs gmao-api` après installation, démonstration et connexions |
| Données | Sauvegarde | `backup.sh` joué dans le bac à sable ; tâche DSM à poser sur NIXUS |
| Infrastructure | `docker compose exec api id -u` | `10001` |
| Infrastructure | Seuls les ports de `web` publiés | Conforme |
| LLM et MCP | Droits identiques à l'API, deux appels pour désactiver ou retirer, jeton lié à la personne | Conforme (tests) |
| LLM et MCP | Aucun outil de SQL libre | Conforme |
| Facteurs humains | Revue du code par l'IT | À faire par Renaud ou l'IT avant la production |

Les trois contrôles qui ne restent jamais « non joués » (secrets commités, contrôle d'accès côté serveur, IDOR) ont été joués.

### Preuve d'échec des tests de cloison

Contrôle retiré dans `services/entites.js` (`if (!habilite) throw …`) : `cloison.test.js` passe de 6 réussites à 3 réussites et 3 échecs. Contrôle retiré dans `auth.js` (`setActiveEntite`) : `api.test.js` échoue sur « entité active : changement vers une entité où l'on a un rôle ; refus ailleurs ». Les deux contrôles remis, les suites repassent à 0 échec.
