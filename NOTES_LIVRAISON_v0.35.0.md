# Notes de livraison 0.35.0

17/12/2026 · GMAO communale · Étape 27 : patrimoine

## Périmètre

Étape 27 entière (DV-245 : pas de découpage), en sept points avec un « go » chacun, avec au point 0 la remarque R1 de la recette de la 0.34.0 (DV-238 à DV-244). Exigences REF-05, PAT-01 à PAT-04, PAT-07 (PEUT), SUI-10, DEM-04, GES-04, M-11, M-14, M-15.

Ce qui change pour les utilisateurs :

- **Équipements** (Patrimoine et réglages › Équipements) : les installations de chaque bâtiment en arbre (équipement, sous-équipement, pièce), avec catégorie, criticité, statut, marque, garantie et photo ; groupe « Équipements » dans la recherche.
- **Demandes** : « Équipement concerné » facultatif au dépôt, précisé à la qualification ; « Moi aussi » met en tête les demandes ouvertes sur le même équipement.
- **Historique** d'un équipement ou d'un lieu : ses demandes et ses tâches, filtrées, exportées ou imprimées (service technique, sans aucun nom).
- **Fiche de bâtiment** (Patrimoine) : usages, année, données techniques, conciergerie, responsables ; **« Mon bâtiment »** pour le responsable désigné : demandes en cours et travaux prévus.
- **Documents** d'un bâtiment ou d'un équipement, avec leurs versions, une date de validité et une alerte avant l'échéance ; **plans d'étage** déposés sur un niveau et montrés pour chaque local.
- **Plan pluriannuel d'entretien** : travaux prévus par bâtiment sur dix ans, coût TVAC, priorité, état, synthèse par année, export et impression.
- **Journal** : une ligne « Voir comme » nomme la personne vue (R1 de la recette de la 0.34.0).

Technique : **migrations `033_equipements`, `034_fiche_batiment`, `035_documents_patrimoine`, `036_plan_pluriannuel`** ; vingt-trois outils MCP (300) ; E-17 à cinquante-quatre routes ; aucune dépendance nouvelle ; `nginx.conf` change (11 Mo pour la photo d'un équipement et une version de document) ; Dockerfile et `docker-compose.yml` inchangés.

**Dernière version installée sur NIXUS : 0.34.0** (16/12/2026). La 0.35.0 s'installe dessus ; les deux images se reconstruisent ; `demo.js --equipements` ajoute les données de démonstration du patrimoine sans changer les comptes ni les mots de passe.

## Commandes de mise à jour

Une commande à la fois ; on attend le résultat avant la suivante.

**Dans le cmd du PC** (invite `C:\Users\…>`). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_35_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_35_0.tar.gz 100% …` (environ 23 Mo).

```
ssh admin@192.0.2.10
```

Attendu : l'invite `admin@nas:~$`.

**Dans la session SSH du NAS** :

```
cd /volume1/docker/monapp
```

Attendu : aucune sortie.

```
sudo mv /tmp/gmao-v0_35_0.tar.gz .
```

Attendu : aucune sortie.

```
ls -l gmao-v0_35_0.tar.gz
```

Attendu : la taille donnée dans le message de livraison.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.34.0",`.

```
sudo bash backup.sh
```

Attendu : `sauvegarde terminée`. Noter le nom du fichier (`gmao-AAAAMMJJ-HHMM.db`).

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_35_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.35.0.md
```

Attendu : le nom du fichier.

```
sudo docker compose build
```

Attendu : `gmao-api` et `gmao-web` construites, sans erreur.

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Started`.

```
sudo docker logs gmao-api --tail 30
```

Attendu : `[DB] Migration 033_equipements appliquée`, `[DB] Migration 034_fiche_batiment appliquée`, `[DB] Migration 035_documents_patrimoine appliquée`, `[DB] Migration 036_plan_pluriannuel appliquée`, puis `[APP] API 0.35.0 sur le port 3001`.

```
sudo docker compose ps
```

Attendu : les deux conteneurs en `Up (healthy)`. `health: starting` : attendre une minute et relancer.

```
sudo docker compose stop api
```

Attendu : `Container gmao-api Stopped`.

```
sudo docker compose run --rm api node src/demo.js --equipements
```

Attendu : `[DEMO] 2 lieu(x), 9 équipement(s), 5 fiche(s) de bâtiment et 12 action(s) du plan pluriannuel de démonstration créé(s) ; les comptes et les mots de passe ne changent pas.` (les nombres peuvent être plus petits si une partie existe déjà).

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Running`.

```
sudo bash recette.sh
```

Attendu : mot de passe commun visible, dix lignes `OK` (contrôle 4 : version 0.35.0 ; contrôle 5 : `036_plan_pluriannuel, 56 table(s) sur 56, 44 colonne(s) nouvelle(s) sur 44`), `BILAN : 10 contrôle(s) OK, 0 en échec.`

```
exit
```

Attendu : retour au cmd.

## Retour arrière

Vers la 0.34.0 : mêmes commandes avec `gmao-v0_34_0.tar.gz`. Les tables et la colonne ajoutées ne gênent pas la 0.34.0 (essayé dans le bac à sable) ; sans restaurer la base, `recette.sh` de la 0.34.0 donne 9 `OK` sur 10 (contrôle 5 : dernière migration `036_plan_pluriannuel` au lieu de `032_voir_comme`) ; pour 10 sur 10, restaurer la sauvegarde notée plus haut (`APRES-DEPLOIEMENT.md`, section 4).

## Liste de contrôle à l'écran (recette courte)

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés | C | Bas du menu `v0.35.0` ; `agent.ac` : deux lignes (équipement d'une demande, « Mon bâtiment ») ; `responsable.ac` : cinq lignes |
| 2 | Équipements et historique | C | `responsable.ac`, Patrimoine et réglages › Équipements : chaudière de la chaufferie avec son brûleur et son circulateur, ascenseur, tableau électrique ; ouvrir la chaudière : fiche et historique (vide au départ) ; export de la liste |
| 3 | Équipement d'une demande | C | `agent.ac` : nouvelle demande dans la chaufferie de la Maison communale, « Équipement concerné » : la chaudière ; `responsable.ac` : équipement visible à la qualification, puis historique de la chaudière avec la demande ; une seconde demande sur la chaudière : « Même équipement » en tête de « Moi aussi » |
| 4 | Fiche, documents, plans, « Mon bâtiment » | C | Patrimoine, AC-B1 : fiche remplie (usages, conciergerie, responsable `valideur.ac`) ; ajouter un document avec un PDF de plus de 1 Mo et une date de validité ; sur un niveau, « Ajouter un plan » ; sur un local de ce niveau, « Plan de l'étage » ; `valideur.ac` : « Mon bâtiment » montre la demande du contrôle 3, sans nom |
| 5 | Plan pluriannuel ; téléphone | C | `responsable.ac`, Plan pluriannuel : synthèse par bâtiment et par année, une action « à chiffrer », export Excel ; onglet préparé par Thierry (F12, Ctrl+Maj+M, iPhone SE) : Équipements, Plan pluriannuel et « Mon bâtiment » sans débordement de la page |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.35.0 dans les deux `package.json` et `package-lock.json` ; note de version (cinq lignes : deux pour tous, qualification pour qui traite, patrimoine et plan pluriannuel pour qui gère les lieux ; rien si le module Patrimoine est éteint) |
| Tests | Voir le message de livraison et `ETAT.md` ; tests écrits avant le code, preuves d'échec dans `docs/fr/SECURITE.md`, section 0.35.0 |
| Sécurité | Droits et cloison contrôlés par le serveur et testés pour chaque ressource nouvelle ; fichiers contrôlés sur leur contenu ; montants budgétaires réservés à qui gère les lieux ou traite les demandes |
| RGPD | Historique et « Mon bâtiment » sans aucun nom ; téléphone de la conciergerie jamais au journal ; avis de validité sans titre ; registre dans `docs/fonctionnel/equipements.md`, `documents-patrimoine.md`, `plan-pluriannuel.md` |
| Bilinguisme | Textes nouveaux en FR et NL (écrans, messages, aide, modèles de courriel, note) ; titre d'un document et d'une action en une seule langue (DV-242, DV-244) |
| Accessibilité | `npm run a11y` 0 erreur ; axe-core sans violation sur les écrans nouveaux |
| Dépendances | Aucune nouvelle |
| API et MCP | 300 outils ; E-17 à cinquante-quatre routes |
| Déploiement | Commandes ci-dessus, depuis la 0.34.0, quatre migrations ; aucune valeur réelle de l'hébergement dans l'archive |

## Simulé ou incomplet

- Courriels des alertes de validité des documents en mode test (DV-190) ; modèles à relire en atelier (D-11).
- L'état « En attente de l'accord de votre chef de service » se lit mal dans « Mon bâtiment » (même libellé que pour le demandeur) : à revoir en recette.
- Sur téléphone, la synthèse et la liste du plan pluriannuel défilent de côté ; la colonne « Titre » de la liste est hors de l'écran au départ.
- Pas de plan d'étage de démonstration (à proposer pour l'atelier) ; aucun document de démonstration.
- Montée depuis une 0.34.0 garnie et retour arrière essayés dans le bac à sable, sans conteneurs ; nginx non joué ; vrai téléphone non fait.
