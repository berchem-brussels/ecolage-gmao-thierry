# Notes de livraison 0.28.0

10/12/2026 · GMAO communale · Menu, style et mode d'emploi du kit de Renaud ; mise à jour de sécurité du composant Excel

## Périmètre

Version hors planning d'étape (DV-224) : point 0, l'avis haut sur `unzipper` (E-50) ; puis la transposition du kit « menu, style et mode d'emploi » donné par Renaud Ziegler (E-62). Un seul « go » au départ ; Claude découpe, décide et enchaîne les points (DV-224, DV-225).

**Dernière version installée sur NIXUS : 0.26.0** (07/12/2026). La 0.28.0 s'installe directement dessus, **0.27.0 comprise** (règle de Renaud, DV-217) : les migrations `025_salles` (0.27.0) et `026_menu_vue` (0.28.0) passent au même démarrage. Essai fait en conteneurs sur une 0.26.0 garnie (section « Essai » plus bas). Ce que la 0.27.0 apporte (salles, réservations, séries) est décrit dans `NOTES_LIVRAISON_v0.27.0.md`.

Ce qui arrive pour les utilisateurs :

- **Style clair** : barre de menu claire, écran choisi teinté de la couleur de l'institution (contraste du texte d'au moins 4,5:1), en-têtes des tableaux et des onglets en gras ; le thème sombre reste.
- **Menu** : groupes repliables, un seul ouvert à la fois (celui de l'écran affiché) ; « Accueil » toujours en tête. En haut du menu, **« Trouver un écran »** : un mot (« planning », « salle », « congé », en français ou en néerlandais) donne les écrans permis ; Entrée ouvre le premier. Sous le champ, **« Par thèmes »** (groupes d'aujourd'hui, renommés) ou **« Par parcours »** (Demander, Réserver, Valider et qualifier, Planifier et intervenir, Référentiel et réglages, Administration ; rangement validé, DV-224) : le choix est gardé pour la personne, d'un poste à l'autre. Sur téléphone, le menu reste dans le tiroir du bouton en haut à gauche.
- **Mode d'emploi** : deux colonnes, sommaire à gauche (recherche, **parcours pas à pas**, fiches rangées comme le menu « Par thèmes », **questions générales**, groupe **« Informations »** : documents de référence, nouveautés, contact, RGPD, délais), contenu à droite. Six parcours (signaler, valider, traiter, intervenir, réserver, préparer une entité) renvoient chacun aux procédures détaillées. Chaque fiche dit **où trouver l'écran** dans les deux menus et a un bouton « Ouvrir l'écran ». Les 24 fiches, la FAQ locale et l'impression sont gardées. Sur téléphone, la fiche choisie remonte sous l'en-tête.
- **Sécurité** : `unzipper`, sous `exceljs`, forcé en 0.12.4 ou au-delà (installé : 0.12.5) ; `npm audit --audit-level=high` revient à 0. Exports et lectures de classeurs inchangés à l'écran.
- Migration `026_menu_vue` (une colonne) ; un outil MCP (`set_preferences_affichage`, 235) ; aucune route hors MCP de plus (trente et une, E-17) ; aucune dépendance nouvelle ; `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés.
- Aide : une procédure nouvelle (« Trouver un écran et ranger le menu ») et une sur les parcours ; **toutes les captures refaites**, FR et NL, avec le nouveau menu (69 par langue, trois nouvelles) ; textes qui parlaient des onglets de l'aide ou de l'ancien groupe « Réglages du service » mis à jour (assistant compris).
- Défauts trouvés et corrigés avant livraison : l'écran d'aide défilait à l'arrivée et cachait son titre ; l'élément choisi du sommaire pouvait rester hors de vue (documents, en bas) ; sur téléphone, la fiche choisie restait sous le sommaire ; la recherche dans les documents de référence était perdue ; Échap dans « Trouver un écran » fermait le tiroir du menu sur téléphone ; le panneau de la visite guidée sur le menu sortait de l'écran à 768 et 1280 px ; un repère de capture collé au bord gauche perdait sa pastille ; une capture cliquait le bouton « Affecter » des actions groupées au lieu de celui du volet ; alerte CodeQL de la demande de fusion (heure ou date reçue sous forme de tableau dans les salles et les réservations) : contrôle ajouté dans les services, en plus du schéma des routes.

## Commandes de mise à jour

Depuis la 0.26.0, une commande à la fois ; on attend le résultat avant la suivante. **Avec deux migrations (`025_salles`, `026_menu_vue`), la dépendance forcée (`unzipper`, installée par la construction de l'image) et la relance de `demo.js`.**

**Dans le cmd du PC** (invite `C:\Users\…>`, jamais dans la session SSH du NAS). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_28_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_28_0.tar.gz 100% …` (environ 20 Mo).

```
ssh admin@192.0.2.10
```

Attendu : demande du mot de passe, puis l'invite `admin@nas:~$`.

**Dans la session SSH du NAS** :

```
cd /volume1/docker/monapp
```

Attendu : aucune sortie.

```
sudo mv /tmp/gmao-v0_28_0.tar.gz .
```

Attendu : demande du mot de passe, puis aucune sortie.

```
ls -l gmao-v0_28_0.tar.gz
```

Attendu : le fichier listé avec la taille donnée dans le message de livraison. Sinon, s'arrêter : rien n'a été modifié.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.26.0",`. Une autre version : s'arrêter et coller la ligne dans la conversation.

```
sudo bash backup.sh
```

Attendu : `[gmao] … : sauvegarde terminée (…), N sauvegardes de la base conservées.` Noter l'heure : c'est la sauvegarde du retour arrière.

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_28_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.28.0.md frontend/src/kit/SideMenu.tsx backend/src/services/reservations.js
```

Attendu : les trois chemins affichés, sans « No such file ».

```
sudo docker compose build
```

Attendu, après une à cinq minutes : `gmao-api` et `gmao-web` construites, sans erreur.

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Started`.

```
sudo docker logs gmao-api --tail 30
```

Attendu : `[DB] Migration 025_salles appliquée`, `[DB] Migration 026_menu_vue appliquée`, puis `[APP] API 0.28.0 sur le port 3001`. Coller les lignes dans la conversation.

```
sudo docker compose stop api
```

Attendu : `Container gmao-api Stopped`.

```
sudo docker compose run --rm api node src/demo.js
```

Attendu : `[DEMO] 25 comptes de démonstration prêts.`, la liste des adresses, `[DEMO] 4 salle(s) de démonstration créée(s) (la première confirmée tout de suite, les autres à valider).` (le nombre dépend des locaux de démonstration), puis le mot de passe commun, affiché une seule fois : le noter pour `recette.sh` et la recette.

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Running`.

```
sudo docker compose ps
```

Attendu : `gmao-api` et `gmao-web` en `Up (healthy)`. `health: starting` : attendre une minute et relancer cette commande.

```
sudo bash recette.sh
```

Attendu : saisie visible du nouveau mot de passe commun, « Mot de passe reçu : 16 caractère(s). », dix lignes `OK` (contrôle 4 : version 0.28.0 ; contrôle 5 : `026_menu_vue, 32 table(s) sur 32, 20 colonne(s) nouvelle(s) sur 20, 6 passage(s) par l’affectation sur 6, 0 entité(s) sans corps de métier, 2 passage(s) du valideur sur 2`), puis `BILAN : 10 contrôle(s) OK, 0 en échec.` Coller toute la sortie dans la conversation.

```
exit
```

Attendu : retour à l'invite `C:\Users\…>` du cmd.

## Essai d'installation directe sur la 0.26.0 (DV-217)

Fait le 10/12/2026 dans le bac à sable de Claude, Docker 29.10.1, images du `docker-compose.yml` (images de base prises sur un miroir et complétées du certificat du proxy du bac à sable, construction par le réseau de l'hôte ; Dockerfile de l'archive inchangés) :

1. 0.26.0 (code publié sur GitHub, `v0.26.0`) installée, base à deux entités, `demo.js`, puis garnie par l'API de la 0.26.0 : demandes à tous les états (à qualifier, en validation, qualifiée, planifiée, en cours, en attente d'une entreprise extérieure, terminée, clôturée), tâches du jour, en retard, à venir et sans date, photos avant et après, fil de messages et note interne, document de référence FR et NL, ticket, garde, absence.
2. 0.28.0 posée sur la même base : `[DB] Migration 025_salles appliquée`, `[DB] Migration 026_menu_vue appliquée`, `[APP] API 0.28.0` ; `demo.js` relancé : quatre salles ; `recette.sh` 10/10, deux passages à la suite ; réservations faites ensuite.
3. Retour arrière vers la 0.26.0 (images 0.26.0 reconstruites, base migrée gardée, sans restaurer) : l'API 0.26.0 démarre ; son `recette.sh` 9/10, le contrôle 5 seul en échec (il voit `026_menu_vue`) ; listes, tâches du jour et en retard, documents, équipes lus ; une demande se dépose et prend son numéro.
4. La 0.28.0 reposée sans nouvelle migration : `recette.sh` 10/10 ; salles, réservations et la demande déposée sous la 0.26.0 retrouvées.

Non essayé : l'installation sur NIXUS lui-même ; `recette.sh` de la 0.26.0 avant la mise à jour ; `backup.sh` et la restauration de la base après un retour arrière (procédure inchangée depuis la 0.12.0).

## Retour arrière

Vers la 0.26.0, avec la sauvegarde prise plus haut : mêmes commandes avec `gmao-v0_26_0.tar.gz`, puis restauration de la base (`docs/fr/EXPLOITATION.md`, Restauration : quatre commandes). Sans restauration, la 0.26.0 tourne sur la base migrée (essayé en conteneurs) et ignore les salles, les réservations et la vue du menu.

## Liste de contrôle à l'écran (recette courte)

À l'adresse `https://192.0.2.10:18443`, recharger avec Ctrl+F5. Cinq contrôles (DV-215), 0.27.0 comprise. C : fait par Claude dans Chrome, Thierry se connectant lui-même à chaque compte ; T : fait par Thierry.

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés, style et menu | C | Bas du menu `v0.28.0` ; note de version : 0.27.0 et 0.28.0 (`agent.ac` : nouveau style et menu, mode d'emploi, menu « Salles ») ; barre de menu claire, écran choisi teinté ; `responsable.ac` : « Trouver un écran », taper « planning » puis Entrée : le Planning s'ouvre ; « Par parcours » : « Planifier et intervenir » ouvert sur Planning ; recharger, puis se reconnecter : « Par parcours » gardé ; revenir à « Par thèmes » |
| 2 | Mode d'emploi | C | Aide, « Mode d'emploi et FAQ » : sommaire à gauche ; « Traiter une demande, de son arrivée à sa clôture » : étapes et liens vers les procédures ; fiche « Planning » : « Où le trouver » dans les deux menus, « Ouvrir l'écran » ; groupe « Informations » : documents de référence, nouveautés, contact ; recherche « congé » : résultats ; « Imprimer le mode d'emploi » |
| 3 | Salle, réservation et série (0.27.0) | C | `agent.ac`, Salles : chercher un mercredi 10:00–12:00 pour 6 personnes ; « Réserver » la salle confirmée tout de suite : numéro `AC-RS-…` ; même créneau par un autre compte : refusé ; dans une salle à valider, « Répéter » chaque semaine sur quatre semaines : dates libres en vert, date occupée en rouge ; `gestionnaire-reservations.ac`, « À valider » : confirmer une date, refuser une autre avec un motif |
| 4 | Annulation, export, R2 et R3 (0.27.0) | C | `agent.ac` : « Annuler la suite de la série » ; `gestionnaire-reservations.ac`, Réservations, « Toutes » : export CSV sans contact d'un tiers ; `responsable.ac`, Demandes de l'entité : barre « Aucune demande cochée » au-dessus du tableau ; une demande confiée à un prestataire : « Confiée à une entreprise extérieure » |
| 5 | Téléphone | T | iPhone (Edge) et Android : bouton en haut à gauche, menu en tiroir ; « Trouver un écran » sans zoom de la page ; Aide : choisir une fiche dans le sommaire, la fiche remonte sous l'en-tête ; `ouvrier.ac` : « Ma journée » inchangée |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.28.0 dans les deux `package.json` et `package-lock.json` ; note de version (deux lignes pour tous, une pour l'administrateur) |
| Tests | Serveur et interface : voir le message de livraison et `ETAT.md` ; preuves d'échec (11 retraits) dans `docs/fr/SECURITE.md`, section 0.28.0 |
| Sécurité | `docs/fr/SECURITE.md`, section 0.28.0 ; préférence d'affichage par liste blanche, schéma fermé et `CHECK` en base ; menu limité aux écrans permis, routes toujours contrôlées par le serveur |
| RGPD | Aucune donnée personnelle nouvelle (préférence d'affichage) |
| Bilinguisme | Menu, mots voisins de la recherche, parcours, « Où le trouver » et captures en FR et en NL |
| Accessibilité | `npm run a11y` 0 erreur ; contraste de l'élément choisi d'au moins 4,5:1 en clair et en sombre (test) ; sommaire de l'aide en `nav` nommée ; recherche d'écran en liste d'options |
| Dépendances | Aucune nouvelle ; `unzipper` forcé par `overrides` (E-50 fermé) ; `npm audit --audit-level=high` : sortie 0 |
| API et MCP | 235 outils ; E-17 inchangé (trente et une routes) |
| Déploiement | Commandes ci-dessus, depuis la 0.26.0 ; essai d'installation directe et de retour arrière en conteneurs ; aucune valeur réelle de l'hébergement dans l'archive |

## Questions RGPD (RGPD-12)

- **Données nouvelles** : la vue du menu choisie par la personne (`themes` ou `journey`), sur sa fiche. Aucune donnée sur d'autres personnes.
- **Finalité nouvelle** : aucune (confort d'affichage). **Destinataire nouveau** : aucun. Pas de ligne au journal d'audit pour cette préférence.

## Simulé ou incomplet

- Contrôle des téléphones par émulation (Chromium et WebKit de Playwright), jamais sur un vrai iPhone ou Android (contrôle 5 ci-dessus).
- Travail sans réseau (service worker) non vérifié dans l'essai : le certificat auto-signé du conteneur le refuse ; code du service worker inchangé hors numéro de version, vérifié en 0.27.0.
- Recherche d'un écran : sur les noms et une liste de mots voisins, pas sur le contenu des écrans.
- Parcours pas à pas : textes fixes du mode d'emploi, sans visite guidée animée.
