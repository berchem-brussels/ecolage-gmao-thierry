# Notes de livraison 0.33.0

15/12/2026 · GMAO communale · Version « démo » : préparer la démonstration au métier

## Périmètre

Version voulue pour convaincre le métier (chefs de service et responsables) d'utiliser la GMAO : chacun doit reconnaître sa journée. Plan validé par Thierry le 15/12/2026, en quatre points (DV-233).

Ce qui arrive pour les utilisateurs :

- **Service technique, bon de travail** : un bon par demande, avec les rubriques du bon 3P dans le même ordre (« BON DE TRAVAIL – catégorie mère – catégorie », demande, objet et commentaire, demandeur et son service, déroulement du dossier, personnel et équipe avec une ligne par ouvrier pour les heures prestées et les remarques, instructions, feedback, signature). Il apporte en plus la disposition et son plan, le lieu d'enlèvement du matériel, l'échéance et le nombre d'ouvriers prévus. Bouton « Bon de travail (PDF) » en tête des tâches d'une demande ; « Tous les bons du jour (PDF) » dans le planning, vue jour : la pile de 7 h 45.
- **Chef de service, planning** : l'installation d'une salle arrive dans les tâches non planifiées avec « Prête pour … » et « 2 ouvriers prévus » ; « Planifier » propose le second ouvrier et prévient si le jour choisi tombe après l'échéance. Une installation encore confiée à personne est signalée au service au début de la veille.
- **Toute personne qui réserve** : sous le plan de la disposition, « Ajuster la disposition (facultatif) » : tables, chaises, public au fond, position de l'écran ; le mariage est une disposition fixe. « Écran et ordinateur (service informatique) » : un avis rappelle de faire aussi la demande au service informatique.
- **Gestionnaire des réservations** : par configuration, durée d'installation et case « Disposition fixe ».
- **Données de démonstration** : vraies salles de l'AC avec des plans fictifs (salle du conseil, aussi appelée salle du Collège ; salle des fêtes côté théâtre, côté bar, salle entière ; salle Opposition ; petite salle de l'accueil du 33).

Technique : migration `031_demo` ; aucun outil MCP nouveau (277), outils des tâches et des réservations enrichis ; une route binaire hors MCP de plus (bon d'une demande, E-17 à quarante-trois) ; aucune dépendance nouvelle ; `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés.

Corrigés en route : R1 et R2 de la recette de la 0.32.0 ; un test des réservations qui échouait le 15/12/2026 après 10 h (date figée) ; `aria-required` de la liste « Configuration » de l'assistant de réservation ; `--mise-en-place` qui aurait ajouté des éléments aux salles de la démo.

**Dernière version installée sur NIXUS : 0.32.0** (15/12/2026). La 0.33.0 s'installe dessus, **avec la migration `031_demo`**, sans dépendance nouvelle ; les deux images se reconstruisent.

## Commandes de mise à jour

Une commande à la fois ; on attend le résultat avant la suivante.

**Dans le cmd du PC** (invite `C:\Users\…>`). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_33_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_33_0.tar.gz 100% …` (environ 22 Mo).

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
sudo mv /tmp/gmao-v0_33_0.tar.gz .
```

Attendu : aucune sortie.

```
ls -l gmao-v0_33_0.tar.gz
```

Attendu : la taille donnée dans le message de livraison.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.32.0",`.

```
sudo bash backup.sh
```

Attendu : `sauvegarde terminée`. Noter le nom du fichier (`gmao-AAAAMMJJ-HHMM.db`) : il sert au retour arrière.

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_33_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.33.0.md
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

Attendu : `[DB] Migration 031_demo appliquée`, puis `[APP] API 0.33.0 sur le port 3001`.

Salles de la démo, sans toucher aux comptes ni aux mots de passe ; le serveur garde la base en mémoire, on l'arrête d'abord :

```
sudo docker compose stop api
```

Attendu : `Container gmao-api Stopped`.

```
sudo docker compose run --rm api node src/demo.js --salles
```

Attendu : `[DEMO] 2 lieu(x) créé(s) ; 4 salle(s) de la démo mise(s) en place (conseil, fêtes, Opposition, accueil du 33) ; N écran(s) ou projecteur(s) retiré(s) des éléments à installer ; les comptes et les mots de passe ne changent pas.`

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

Attendu : mot de passe commun visible, dix lignes `OK` (contrôle 4 : version 0.33.0 ; contrôle 5 : `031_demo, 48 table(s) sur 48, 40 colonne(s) nouvelle(s) sur 40`), `BILAN : 10 contrôle(s) OK, 0 en échec.`

```
exit
```

Attendu : retour au cmd.

## Retour arrière

Vers la 0.32.0 : mêmes commandes avec `gmao-v0_32_0.tar.gz`, puis restaurer la sauvegarde du jour (`APRES-DEPLOIEMENT.md`, section 4).

## Liste de contrôle à l'écran (recette courte)

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés et salles | C | Bas du menu `v0.33.0` ; `responsable.ac` : quatre lignes de note ; Salles : salle du conseil (salle du Collège), salle des fêtes, salle Opposition, petite salle de l'accueil du 33, chacune avec ses plans |
| 2 | Réservation ajustée | C | `agent.ac` : salle du conseil, mardi en huit, « U de 24 » : plan, « Ajuster la disposition » (20 chaises, public au fond, écran devant), « Écran et ordinateur » : l'avis ; « Mariage » : « Disposition fixe » ; récapitulatif avec « Ajusté » |
| 3 | Planning du chef | C | `gestionnaire-reservations.ac` confirme ; `responsable.ac` : la demande de logistique ; planning, vue jour : l'installation dans les tâches non planifiées avec « Prête pour » et « 2 ouvriers prévus » ; « Planifier » avec un second ouvrier |
| 4 | Bons | C | Bon de la demande : rubriques du bon 3P sur une page, plan, ajustement, « installés par le service informatique », deux lignes d'ouvriers ; « Tous les bons du jour » : un bon par demande |
| 5 | Téléphone | C | Simulation iPhone SE dans Chrome : l'assistant (ajustement) et la fiche de la réservation en une colonne, plan sur toute la largeur, sans débordement |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.33.0 dans les deux `package.json` et `package-lock.json` ; note de version (quatre lignes, celles des salles cachées si le module est éteint) |
| Tests | Voir le message de livraison et `ETAT.md` ; preuves d'échec : 14 retraits |
| Sécurité | Cloison du bon d'une demande testée (autre entité, demande sans tâche) ; l'ouvrier ne voit que ses tâches sur le bon ; textes libres jamais au journal |
| RGPD | Bon : données du demandeur déjà sur la fiche d'intervention (nom, service, téléphone, courriel) ; lieu d'enlèvement hors journal ; aucune donnée personnelle dans les plans |
| Bilinguisme | Textes nouveaux en FR et NL ; plans bilingues |
| Accessibilité | `npm run a11y` 0 erreur ; axe-core sans violation sur l'assistant (ajustement, écran et ordinateur) et la fiche de gestion |
| Dépendances | Aucune nouvelle |
| API et MCP | 277 outils ; E-17 à quarante-trois routes |
| Déploiement | Commandes ci-dessus, depuis la 0.32.0 ; aucune valeur réelle de l'hébergement dans l'archive |

## Simulé ou incomplet

- Plans : dispositions dessinées pour la démonstration, fictives ; durées d'installation fictives, à confirmer en atelier.
- Mariages et cas réels de la démo (mise en place pour 9 h avec écran et PC, 30 chaises et une table vers une crèche, prêt d'une table à tréteaux) : pas encore créés ; ils viendront avec le scénario, datés par rapport au jour de la répétition.
- Alerte de l'installation : au début de la veille ouvrée (décision de Claude, à confirmer par le chef de service).
- Le plan ne s'affiche pas sans réseau dans « Ma journée » ; le bon imprimé le porte.
