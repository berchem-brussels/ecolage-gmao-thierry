# Notes de livraison 0.32.0

14/12/2026 · GMAO communale · Étape 26 bis : mise en place des salles

## Périmètre

Demandée par Thierry le 14/12/2026 : pour la salle du conseil, une mise en place précise (position des chaises et des tables, parfois l'écran de présentation) ; pour la salle des fêtes, des chaises seules, avec ou sans projecteur. La démonstration « cœur 3P » étant repoussée d'environ 20 jours, cette étape est faite avant elle (DV-231). Elle s'intercale avant l'étape 27, qui passe en 0.33.0.

Ce qui arrive pour les utilisateurs :

- **Gestionnaire des réservations, fiche d'une salle** : nouvelle section « Mise en place ». Chaque configuration (réunion, théâtre, banquet…) reçoit une consigne de mise en place en français et en néerlandais (« Modifier ») et un plan (« Ajouter un plan » : une photo d'un schéma sur papier, ou un dessin enregistré en image). La salle dit aussi ce qu'elle peut faire installer (écran de présentation, projecteur, micro, pupitre, sonorisation ; liste réglée dans Listes de valeurs).
- **Toute personne qui réserve** : à l'étape « Détails », la configuration choisie montre sa consigne et son plan (un clic l'agrandit) ; à la dernière étape, « À installer » propose les éléments de la salle ; en cocher un coche aussi « Installation de la salle ». Le récapitulatif et la fiche de la réservation les reprennent.
- **Service technique** : la demande de logistique de la réservation dit la disposition et les éléments à installer ; la tâche « Installation de la salle » reçoit en consigne la consigne de la disposition, la liste et la remarque.
- **Ouvrier** : la fiche de la tâche dans « Ma journée » montre la mise en place (disposition, nombre de personnes, éléments, consigne, plan) ; le bon de travail imprimé la porte aussi, plan compris, pour l'ouvrier sans smartphone. Sans réseau, le plan ne s'affiche pas dans « Ma journée » : imprimer le bon.

Technique : migration `030_etape26bis` ; un outil MCP (`delete_plan_salle`, 277) ; deux routes binaires hors MCP (dépôt et lecture du plan, E-17 à quarante-deux) ; aucune dépendance nouvelle ; `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés. Démonstration : une « Salle des fêtes (démo) » de plus dans l'AC, consignes, plans fictifs dessinés pour la démonstration, éléments à installer (`demo.js --mise-en-place`, sans toucher aux comptes ni aux mots de passe).

Corrigés en route : `aria-required` posé sur le cadre de la liste « Configuration » de la fiche d'une salle (ancien, signalé par axe-core) ; à 320 px, l'image du plan élargissait la fiche d'une réservation, et « Confirmer la réservation » sortait de l'écran (ancien) ; le bon de travail répétait la consigne et passait sur deux pages.

**Dernière version installée sur NIXUS : 0.31.1** (14/12/2026). La 0.32.0 s'installe dessus, **avec la migration `030_etape26bis`**, sans dépendance nouvelle ; les deux images se reconstruisent.

## Commandes de mise à jour

Une commande à la fois ; on attend le résultat avant la suivante.

**Dans le cmd du PC** (invite `C:\Users\…>`). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_32_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_32_0.tar.gz 100% …` (environ 22 Mo).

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
sudo mv /tmp/gmao-v0_32_0.tar.gz .
```

Attendu : aucune sortie.

```
ls -l gmao-v0_32_0.tar.gz
```

Attendu : la taille donnée dans le message de livraison.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.31.1",`.

```
sudo bash backup.sh
```

Attendu : `sauvegarde terminée`. Noter le nom du fichier (`gmao-AAAAMMJJ-HHMM.db`) : il sert au retour arrière.

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_32_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.32.0.md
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

Attendu : `[DB] Migration 030_etape26bis appliquée`, puis `[APP] API 0.32.0 sur le port 3001`.

Mise en place de démonstration, sans toucher aux comptes ni aux mots de passe ; le serveur garde la base en mémoire, on l'arrête d'abord :

```
sudo docker compose stop api
```

Attendu : `Container gmao-api Stopped`.

```
sudo docker compose run --rm api node src/demo.js --mise-en-place
```

Attendu : `[DEMO] 1 lieu(x) et 1 salle(s) de démonstration créé(s) ; mise en place ajoutée à N salle(s) ; les comptes et les mots de passe ne changent pas.` (N : les salles de démonstration de l'AC et du CPAS, salle des fêtes comprise).

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Running` (ou `Started`).

```
sudo docker compose ps
```

Attendu : les deux conteneurs en `Up (healthy)`. `health: starting` : attendre une minute et relancer.

```
sudo bash recette.sh
```

Attendu : mot de passe commun visible, dix lignes `OK` (contrôle 4 : version 0.32.0 ; contrôle 5 : `030_etape26bis`, 48 tables, 30 colonnes), `BILAN : 10 contrôle(s) OK, 0 en échec.`

```
exit
```

Attendu : retour au cmd.

## Retour arrière

Vers la 0.31.1 : mêmes commandes avec `gmao-v0_31_1.tar.gz`, puis restaurer la sauvegarde du jour (`APRES-DEPLOIEMENT.md`, section 4). Les plans déposés depuis restent dans le dossier des photos, sans lien.

## Liste de contrôle à l'écran (recette courte)

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés | C | Bas du menu `v0.32.0` ; note de version : `agent.ac` une ligne, `gestionnaire-reservations.ac` deux, `ouvrier.ac` deux, `responsable.ac` trois |
| 2 | Fiche de la salle | C | `gestionnaire-reservations.ac`, Salles, salle du conseil : « Mise en place » montre les éléments proposés et, par configuration, la consigne et le plan ; « Modifier » : les consignes FR et NL ; une consigne dans une seule langue est refusée ; la salle des fêtes (démo) existe, avec ses plans « Théâtre » et « Banquet » |
| 3 | Réservation | C | `agent.ac` : réserver la salle du conseil dans moins de 14 jours, configuration « Réunion » : consigne et plan à l'étape 2 ; cocher « Écran de présentation » coche « Installation de la salle » ; le récapitulatif montre « À installer » |
| 4 | Service technique et ouvrier | C | `responsable.ac` : la demande de logistique dit la disposition et l'écran ; la tâche « Installation » a la consigne ; son bon de travail PDF montre le plan sur une page ; « Ma journée » d'un ouvrier affecté (ou la fiche d'intervention) montre la mise en place |
| 5 | Téléphone | C | Simulation iPhone SE dans Chrome : l'assistant à l'étape 2 et la fiche de la réservation, sans débordement |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.32.0 dans les deux `package.json` et `package-lock.json` ; note de version (quatre lignes, cachées si le module des salles est éteint) |
| Tests | Voir le message de livraison et `ETAT.md` ; preuves d'échec (17 retraits) dans `docs/fr/SECURITE.md`, section 0.32.0 |
| Sécurité | `docs/fr/SECURITE.md`, section 0.32.0 ; plan contrôlé comme une photo ; cloison testée |
| RGPD | Consignes et plans sans donnée personnelle (l'aide demande de ne photographier personne) ; journal sans l'image ; registre complété dans `docs/fonctionnel/salles-reservations.md` |
| Bilinguisme | Consignes FR et NL exigées ensemble ; textes nouveaux en FR et NL |
| Accessibilité | `npm run a11y` 0 erreur ; axe-core sans violation sur l'assistant et la fiche de gestion |
| Dépendances | Aucune nouvelle |
| API et MCP | 277 outils ; E-17 à quarante-deux routes |
| Déploiement | Commandes ci-dessus, depuis la 0.31.1 ; aucune valeur réelle de l'hébergement dans l'archive |

## Simulé ou incomplet

- Plans de démonstration : schémas dessinés pour la démonstration (fictifs) ; les vrais plans des salles sont à déposer par le service.
- Durée de la tâche « Installation » : règle de la 0.29.0 inchangée (le temps de préparation de la salle, 30 minutes au moins) ; une mise en place longue demande d'allonger ce temps sur la fiche de la salle (à revoir en atelier).
- Le plan ne s'affiche pas sans réseau dans « Ma journée ».
