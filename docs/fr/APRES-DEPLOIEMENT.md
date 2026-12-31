# Après déploiement : installer et mettre à jour la GMAO sur NIXUS

Version de l'application : **0.38.1** · Mis à jour le 31/12/2026 · Le français fait foi.

Procédure pas à pas depuis un PC Windows, sans passer par DSM. Une commande à la fois ; on attend son résultat avant la suivante. Si un résultat diffère de l'attendu, on s'arrête et on colle la sortie dans la conversation.

## 1. Repères

| Élément | Valeur |
| --- | --- |
| NAS | NIXUS, adresse `192.0.2.10` |
| Compte | `admin` (mot de passe du NAS, demandé à chaque connexion et à chaque `sudo`) |
| SSH | port 22 |
| Dossier de l'application | `/volume1/docker/monapp` |
| Adresse de l'application | `https://192.0.2.10:18443` (HTTP 18080 redirigé) |
| Dossier sur le PC | `C:\gmao` : on y enregistre chaque archive reçue |
| Archive | `gmao-vX_Y_Z.tar.gz` ; dans les commandes, remplacer `X_Y_Z` par le numéro réel (par exemple `0_2_0`) |

## 2. Deux fenêtres, à ne pas confondre

| Fenêtre | Comment l'ouvrir | Invite affichée | Ce qu'on y tape |
| --- | --- | --- | --- |
| **cmd du PC** | Touche Windows, taper `cmd`, Entrée | `C:\Users\…>` | `scp` (copie vers le NAS) et `ssh` (connexion au NAS) |
| **SSH du NAS** | Depuis le cmd du PC, par `ssh` | `admin@nas:~$` | Toutes les commandes `sudo`, `cd`, `ls`, `docker`, `curl` |

Pièges déjà rencontrés :

- Ne pas utiliser PowerShell ISE : la connexion SSH y reste bloquée. Utiliser `cmd`.
- Ne jamais taper `sudo` dans le cmd du PC : `sudo` n'existe que sur le NAS.
- `scp` se lance depuis le cmd du PC, jamais depuis la session SSH du NAS.
- Copier seulement la commande, sans les trois accents graves (```` ``` ````) qui l'entourent dans ce document, et sans l'invite (`admin@nas:~$`).
- Ne pas taper les chevrons d'un exemple (`<port>`) : ils marquent une valeur à remplacer.
- Ne sauter aucune commande, en particulier `sudo rm -rf backend frontend docs` avant l'extraction.
- Si le navigateur enregistre l'archive sous `gmao-vX_Y_Z.tar.gz.gz`, la renommer dans le cmd : `ren C:\gmao\gmao-vX_Y_Z.tar.gz.gz gmao-vX_Y_Z.tar.gz` (vu le 22/10/2026).
- Si `docker` est introuvable ou si `curl` ne répond rien, vérifier Container Manager : `sudo /usr/syno/bin/synopkg status ContainerManager` ; s'il est arrêté (`"status":"stop"`), `sudo /usr/syno/bin/synopkg start ContainerManager`, attendre l'invite sans toucher au clavier (deux à trois minutes), puis vérifier `/api/version` (vu le 22/10/2026).
- Un caractère `~` peut se coller en fin de ligne lors d'un collage : l'effacer avant Entrée.

## 3. Mise à jour (cas courant)

### 3.1 Dans le cmd du PC : copier l'archive sur le NAS

Enregistrer d'abord l'archive reçue dans `C:\gmao`. Ouvrir `cmd`, puis :

```
scp -O C:\gmao\gmao-vX_Y_Z.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-vX_Y_Z.tar.gz 100% …`. À la toute première connexion, répondre `yes` à la question sur l'empreinte du NAS.

### 3.2 Dans le cmd du PC : se connecter au NAS

```
ssh admin@192.0.2.10
```

Attendu : demande du mot de passe, puis l'invite `admin@nas:~$`. Toutes les commandes suivantes se tapent dans cette session.

### 3.3 Dans la session SSH du NAS

```
cd /volume1/docker/monapp
```

Attendu : aucune sortie ; l'invite devient `admin@nas:/volume1/docker/monapp$`.

```
sudo mv /tmp/gmao-vX_Y_Z.tar.gz .
```

Attendu : demande du mot de passe (la première fois), puis aucune sortie.

```
ls -l gmao-vX_Y_Z.tar.gz
```

Attendu : une ligne avec la taille de l'archive. Sinon, s'arrêter : rien n'a été modifié.

```
sudo bash backup.sh
```

Attendu : `[gmao] … : sauvegarde terminée, N sauvegardes conservées.` Depuis la 0.2.0, le message dit aussi `photos copiées` ou `aucune photo à copier` ; depuis la 0.8.0, `pièces jointes copiées` ou `aucune pièce jointe à copier`.

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie. Le `.env`, la base, les photos, les pièces jointes et les certificats ne sont pas touchés (ils sont dans le `.env` et dans des volumes Docker).

```
sudo tar xzf gmao-vX_Y_Z.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls backend frontend
```

Attendu : le contenu des deux dossiers (`Dockerfile`, `package.json`, `src`… et `dist` dans `frontend`).

```
sudo docker compose build
```

Attendu, après une à deux minutes : `naming to docker.io/library/gmao-api` et `naming to docker.io/library/gmao-web` (ou `Image … Built`), sans erreur.

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Started`.

```
sudo docker compose ps
```

Attendu, après une minute : `gmao-api` et `gmao-web` en `Up (healthy)`.

```
curl -sk https://localhost:18443/api/version
```

Attendu : `{"data":{"version":"X.Y.Z"},"meta":{"envelope":1,"version":"X.Y.Z"}}` avec le nouveau numéro.

Si la version contient une migration de base, les notes de livraison le disent et ajoutent leurs commandes à cet endroit.

### 3.3 bis Dans la session SSH du NAS : contrôles automatiques (depuis la 0.12.0)

Toujours dans `/volume1/docker/monapp`, après `sudo docker compose ps` :

```
sudo bash recette.sh
```

Attendu (depuis la 0.14.0, DV-117) : « Compte de démonstration : multi-entites@demo.invalid (le mot de passe reste visible pendant la saisie, la ligne s'efface à Entrée) », puis « Mot de passe : » ; taper le mot de passe commun des comptes de démonstration (il s'affiche pendant la frappe, c'est voulu), puis Entrée ; la ligne s'efface et « Mot de passe reçu : N caractère(s). » s'affiche. Jusqu'à la 0.13.0, la saisie était masquée et a échoué le 08/11/2026. Ensuite neuf lignes `OK` (conteneurs, écran `/help`, captures de l'aide, version, migration, refus sans session, connexion, cloison entre les entités, journal) et `BILAN : 9 contrôle(s) OK, 0 en échec.` Depuis la 0.24.0, dix lignes : `2b` vérifie que le service worker (travail sans réseau) est servi sans cache avec le numéro de la version ; `BILAN : 10 contrôle(s) OK, 0 en échec.` Depuis la 0.38.1, onze lignes : `3b` vérifie que chaque adresse de l'API répond à travers nginx sans redirection ; `BILAN : 11 contrôle(s) OK, 0 en échec.` Juste après `docker compose up -d`, le contrôle 1 peut trouver `gmao-web` encore « starting » : attendre une minute et relancer. Une ligne `ECHEC` : s'arrêter et coller toute la sortie dans la conversation. Le script ne crée, ne modifie ni ne supprime aucune donnée ; seule la connexion du compte de démonstration s'inscrit au journal d'audit. Le mot de passe n'est ni écrit, ni gardé ; seule sa longueur reste à l'écran. Si le contrôle 7 dit « mot de passe refusé, vérifiez la saisie (N caractère(s) reçu(s)) », comparer N à la longueur attendue et relancer.

### 3.4 Dans le navigateur

Ouvrir `https://192.0.2.10:18443`, recharger avec Ctrl+F5, vérifier le numéro de version en bas du menu, puis dérouler la liste de contrôle des notes de livraison. Envoyer une capture dans la conversation.

### 3.5 Quitter le NAS

```
exit
```

Attendu : retour à l'invite `C:\Users\…>` du cmd.

## 4. Retour arrière

Mêmes commandes que la section 3.3 avec l'archive précédente, toujours présente dans `/volume1/docker/monapp`. Si la version annulée contenait une migration, restaurer aussi la base par la procédure de `docs/fr/EXPLOITATION.md` (copie de la sauvegarde dans le volume, `chown 10001`). La migration `002_lieux` de la 0.2.0 ajoute des tables sans rien changer aux anciennes : la 0.1.1 démarre encore sur une base passée en 0.2.0 et ignore simplement les lieux. De même, la 0.2.0 démarre sur une base passée en 0.3.0 (`003_parametres` ajoute une table et des colonnes). La 0.3.1 démarre sur une base passée en 0.4.0 (`004_referentiel_demandes` ajoute quatre tables) ; essayé dans le bac à sable le 22/10/2026. La 0.4.1 n'a pas de migration : retour à la 0.4.0 sans restaurer la base, essayé dans le bac à sable le 23/10/2026. La 0.4.1 démarre sur une base passée en 0.5.0 (`005_demandes` ajoute deux tables et une colonne, et retire des espaces en trop dans des libellés) : retour sans restaurer la base, essayé dans le bac à sable le 26/10/2026 ; les demandes déposées restent en base et réapparaissent au retour à la 0.5.0. La 0.5.1 et la 0.5.2 n'ont pas de migration : retour à la version précédente sans restaurer la base. La 0.7.5 démarre sur une base passée en 0.8.0 (`007_pieces_jointes` ajoute une table) et ignore les pièces jointes : retour sans restaurer la base, essayé dans le bac à sable le 30/10/2026 ; les pièces restent en base et sur le disque, et réapparaissent au retour à la 0.8.0. La 0.9.1 démarre sur une base passée en 0.10.0 (`009_sso` ajoute deux colonnes et une table) et ignore la connexion Microsoft : retour sans restaurer la base, essayé dans le bac à sable le 05/11/2026 (connexion, comptes, retour en 0.10.0). La 0.10.0 démarre sur une base passée en 0.11.0 (`010_tickets` ajoute deux tables) et ignore les tickets : retour sans restaurer la base, essayé dans le bac à sable le 05/11/2026 (connexion, comptes, tickets retrouvés au retour en 0.11.0). La 0.11.0 démarre sur une base passée en 0.12.0 (`011_faq` ajoute une table) et ignore la FAQ locale : retour sans restaurer la base, essayé dans le bac à sable le 06/11/2026 (connexion, comptes, demandes et tickets en 0.11.0, questions de la FAQ retrouvées au retour en 0.12.0). La 0.13.0 n'a pas de migration : retour à la 0.12.0 sans restaurer la base. La 0.13.0 démarre sur une base passée en 0.14.0 (`012_cycle_de_vie` ajoute cinq tables et sept colonnes) et lit les demandes, essayé dans le bac à sable le 08/11/2026 ; mais les demandes passées dans un état nouveau (« En cours », « En attente », « Terminée », « Refusée », « Annulée », « Rouverte ») ne s'y traitent plus : retour recommandé avec la sauvegarde de la base prise juste avant la mise à jour. La 0.14.0 démarre sur une base passée en 0.15.0, mais montrerait les pièces des notes internes : retour toujours avec la sauvegarde. La 0.15.0 démarre sur une base passée en 0.16.0 (`014_validation` ajoute une table et quatre colonnes, refait la table des passages) et lit les demandes, essayé dans le bac à sable le 10/11/2026 ; mais une demande « En validation » n'y a plus aucun bouton : retour toujours avec la sauvegarde du jour. La 0.16.1 démarre sur une base passée en 0.17.0 (`015_notifications` ajoute quatre tables) et lit les demandes, essayé dans le bac à sable le 17/11/2026 : retour sans restaurer la base ; la cloche et les courriels reviennent au retour en 0.17.0. La 0.18.0 n'a pas de migration : retour à la 0.17.0 sans restaurer la base, essayé dans le bac à sable le 18/11/2026 (connexion, liste, fiche et journal lus ; les lignes « export » du journal restent, nommées par leur code). La 0.18.0 démarre sur une base passée en 0.19.0 (`016_equipes_prestataires` ajoute sept tables et deux colonnes) et l'ignore, essayé dans le bac à sable le 18/11/2026 (connexion, liste, fiche, catégories, qualification ; écran des équipes absent) ; remontée en 0.19.0 sans nouvelle migration : retour recommandé avec la sauvegarde du jour, sinon les équipes, les prestataires et les corps de métier restent en base, invisibles. La 0.19.0 démarre sur une base passée en 0.20.0 (`017_taches` ajoute deux tables et refait la table des passages) et lit les demandes, essayé dans le bac à sable le 19/11/2026 (connexion, liste, fiche) ; mais elle montrerait « Planifiée » et « Qualifiée » comme boutons manuels (passages par l'affectation inconnus d'elle) : retour toujours avec la sauvegarde du jour. La 0.20.0 démarre sur une base passée en 0.21.0 (`018_planning` ajoute une table et cinq colonnes) et l'ignore, essayé dans le bac à sable le 20/11/2026 (liste, fiche, tableau de bord, ouvriers proposés, création, affectation, démarrage et fin d'une tâche, équipes, journal) ; remontée en 0.21.0 sans nouvelle migration : retour recommandé avec la sauvegarde du jour, sinon les absences restent en base, invisibles, les tâches terminées sous la 0.20.0 n'ont pas d'heures et un changement de date fait sous la 0.20.0 n'est pas annoncé. La 0.22.1 n'a pas de migration : retour à la 0.22.0 sans restaurer la base. La 0.22.1 démarre sur une base passée en 0.23.0 (`021_etape19` ajoute une table et neuf colonnes) et l'ignore, essayé dans le bac à sable le 01/12/2026 (connexion, listes, fiche, catégories, planning, « Ma journée », fiche d'intervention, démarrer une tâche) : retour recommandé avec la sauvegarde du jour, sinon comptes rendus, attentes, signatures et origines restent en base, invisibles. La 0.26.0 démarre sur une base passée en 0.27.0 (`025_salles` ajoute sept tables et refait les tables des numéros et du résumé quotidien), essayé en conteneurs le 08/12/2026 : son `recette.sh` 9/10, le contrôle 5 seul en échec ; une demande se dépose et prend son numéro ; salles et réservations restent en base, invisibles, et reviennent avec la 0.27.0 : retour recommandé avec la sauvegarde du jour. La 0.28.0 démarre sur une base passée en 0.29.0 (`027_etape24` ajoute une colonne et cinq tables), essayé en conteneurs le 10/12/2026 : son `recette.sh` 9/10, le contrôle 5 seul en échec ; une demande se dépose et prend son numéro ; participants, fermetures, adresses et clés restent en base, invisibles ; mais elle accepterait une réservation sur un créneau fermé et n'annulerait pas la demande de logistique d'une réservation annulée : retour toujours avec la sauvegarde du jour. La 0.29.0 démarre sur une base passée en 0.31.0 (`028_etape25` et `029_etape26` : six tables ajoutées, deux refaites, des colonnes ajoutées), essayé en conteneurs le 14/12/2026 : son `recette.sh` 9/10, le contrôle 5 seul en échec ; une demande se dépose et prend son numéro ; matériel, prêts, remises et retours restent en base, invisibles ; avec la sauvegarde prise juste avant la mise à jour : 10/10 ; remontée en 0.31.0 ensuite : 10/10 : retour toujours avec la sauvegarde du jour.

**Retour arrière depuis la 0.24.0 (ou plus récente) vers une version sans travail hors connexion (0.23.0 ou plus ancienne)** : une étape de plus, sinon les téléphones qui ont ouvert la 0.24.0 gardent son interface en cache, l'ouvrent sans réseau et y gardent des actions que l'ancienne version ne rejoue pas une seule fois. D'abord, demander aux ouvriers d'ouvrir l'application avec du réseau (les actions en attente partent) ; puis, après `sudo tar xzf` de l'ancienne archive et avant `sudo docker compose build` :

```
sudo tar xzf gmao-v0_24_0.tar.gz --strip-components=1 gmao/frontend/service-worker/sw-retrait.js
```

Attendu : aucune sortie.

```
sudo cp frontend/service-worker/sw-retrait.js frontend/dist/sw.js
```

Attendu : aucune sortie. Au premier passage d'un appareil avec du réseau, ce fichier efface les caches et les données gardées sur l'appareil, se retire et recharge la page ; les actions encore en attente sur l'appareil sont perdues. Essayé le 03/12/2026 en conteneurs (0.24.0 puis 0.22.1 ; plus de service worker, ni cache, ni données, rien ne s'ouvre sans réseau). La 0.22.1 démarre sur une base passée en 0.24.0 (contrôle 5 de son `recette.sh` en échec, seul) ; avec la sauvegarde du jour restaurée : 9/9.

## 5. Données de démonstration (acceptance seulement)

Dans la session SSH du NAS, dans `/volume1/docker/monapp`, une commande à la fois :

```
sudo docker compose stop api
```

Attendu : `Container gmao-api Stopped`.

```
sudo docker compose run --rm api node src/demo.js
```

Attendu : `[DEMO] 21 comptes de démonstration prêts.`, la liste des adresses en `@demo.invalid`, depuis la 0.2.0 la ligne `[DEMO] N lieu(x) de démonstration créé(s)`, puis le mot de passe commun, affiché une seule fois. Relancer la commande donne un nouveau mot de passe et garde les lieux déjà présents, avec leurs photos. Depuis la 0.16.0, la ligne `[DEMO] N service(s) de démonstration créé(s) (valideur : valideur.<entité>, membre : agent.<entité>).` suit : un service « <ENTITÉ>-DEMO » par entité, créé une seule fois. Depuis la 0.19.0, 25 comptes (deux ouvriers de plus par entité) et deux lignes de plus : `[DEMO] N équipe(s) de démonstration créée(s) …` (Bâtiment ; Propreté du week-end, samedi et dimanche) et `[DEMO] N prestataire(s) de démonstration créé(s), sans numéro d'entreprise.`, créés une seule fois. Depuis la 0.27.0, la ligne `[DEMO] N salle(s) de démonstration créée(s) (la première confirmée tout de suite, les autres à valider).` suit : les locaux de démonstration « salle de réunion » et « classe » deviennent des salles, une seule fois. Depuis la 0.3.0, un compte de démonstration créé par la commande ne voit pas la note de la version en cours ; un compte qui existait déjà la voit à sa prochaine connexion. Avec `--retirer` à la fin, la commande désactive ces comptes et ces lieux.

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy`.

## 6. Sauvegarde planifiée (faite le 26/11/2026)

Tâche « Sauvegarde GMAO » du Planificateur de tâches de DSM, ID 9, créée en ligne de commande le 26/11/2026 (DV-188) : utilisateur `root`, chaque jour à 01:45 (le courrier tourne à 02:00, la mise à jour de DSM le jeudi à 02:30), commande `bash /volume1/docker/monapp/backup.sh`, courriel à `helpdesk@exemple.invalid` seulement en cas d'erreur. Une ligne ajoutée à la main dans `/etc/crontab` n'est pas sûre : DSM réécrit ce fichier. `synoschedtask --run` ne lance pas la tâche sur DSM 7.4.1 ; passer par l'API de DSM.

Contrôle, dans la session SSH du NAS :

```
sudo synoschedtask --get id=9
```

Attendu : `State: [enabled]`, `Run time: [1]:[45]`, `Last Run Time` de la nuit, `Status: [Success]`.

```
sudo ls -lt /volume1/backups/gmao | head -4
```

Attendu : trois fichiers de la nuit (`gmao-AAAAMMJJ-0145.db`, photos, pièces). La date du fichier `.db` est celle de la dernière écriture de la base, pas celle de la copie.

Lancer la tâche à la main (test) :

```
sudo /usr/syno/bin/synowebapi --exec api=SYNO.Core.TaskScheduler method=run version=2 tasks='[{"id":9,"real_owner":"root"}]'
```

Attendu : `"success" : true`, puis, 30 secondes plus tard, `Status: [Success]` et trois fichiers nouveaux.

Recréer la tâche si elle a disparu (même méthode que le 26/11/2026) :

```
sudo /usr/syno/bin/synowebapi --exec api=SYNO.Core.TaskScheduler.Root method=create version=4 name='"Sauvegarde GMAO"' owner='"root"' enable=true type='"script"' schedule='{"date":"2026/11/26","date_type":0,"hour":1,"minute":45,"last_work_hour":1,"repeat_date":1001,"repeat_hour":0,"repeat_min":0,"week_day":"0,1,2,3,4,5,6","monthly_week":[]}' extra='{"notify_enable":true,"notify_if_error":true,"notify_mail":"helpdesk@exemple.invalid","script":"bash /volume1/docker/monapp/backup.sh"}'
```

Attendu : `"success" : true` et l'identifiant de la tâche.

## 7. Première installation (pour mémoire, faite le 15/10/2026)

Suivie une seule fois, avec la 0.1.0. Elle reste décrite dans `docs/fr/INSTALLATION.md` et `NOTES_LIVRAISON_v0.1.0.md` de l'archive. Ordre : dossier `/volume1/docker/monapp` créé, archive copiée, extraction, `sudo sh verifier-ports.sh 18443 18080` (attendu : deux fois `LIBRE` ; le 18444 est occupé par la GRC), création du `.env` (une seule fois, `DEMO_ALLOWED=1` en acceptance, `chmod 600`), `build`, `up -d`, assistant d'installation dans le navigateur (nom du pouvoir local, entité AC, premier administrateur), création de l'entité CPAS dans Administration, Entités, comptes de démonstration.

## 8. Notes par version

### 0.38.1 (31/12/2026)

Correctif de la recette de la 0.38.0 (DV-270) : écran « Importer » vide sur le serveur, et quatre défauts mineurs. **S'installe sur la 0.38.0.** Mise à jour par la section 3, **sans migration, sans dépendance nouvelle, sans `demo.js`** ; `sudo docker logs gmao-api --tail 30` : `[APP] API 0.38.1 sur le port 3001` ; les deux images se reconstruisent (`nginx.conf` est dans l'image).

- `recette.sh` : **onze** lignes `OK` (nouveau contrôle 3b : adresses de l'API servies sans redirection ; contrôle 4 : `0.38.1` ; contrôle 5 inchangé : `039_compteurs, 69 table(s) sur 69`).
- Retour arrière vers la 0.38.0 : section 4, sans restaurer la base ; l'écran « Importer » y redevient vide.
- Contrôle à l'écran : `NOTES_LIVRAISON_v0.38.1.md`.

### 0.38.0 (30/12/2026)

Étape 32 : imports Excel et CSV, codes QR, lieu habituel (DV-265 à DV-269). **S'installe sur la 0.37.1.** Mise à jour par la section 3, **sans migration, sans dépendance nouvelle** ; `sudo docker logs gmao-api --tail 30` : `[APP] API 0.38.0 sur le port 3001` ; les deux images se reconstruisent ; `nginx.conf` change (5 Mo sur `/api/imports/`), il est dans l'image.

- Aucune commande `demo.js` obligatoire. Pour repartir d'un jeu neuf après la recette : `--scenario --remplacer`, comme pour la 0.37.1.
- `recette.sh` : dix lignes `OK` (contrôle 4 : `0.38.0` ; contrôle 5 inchangé : `039_compteurs, 69 table(s) sur 69`).
- **Ne coller aucune étiquette QR imprimée depuis cette installation** : le code contient son adresse.
- Retour arrière vers la 0.37.1 : section 4, sans restaurer la base ; ce qui a été importé reste.
- Contrôle à l'écran : `NOTES_LIVRAISON_v0.38.0.md`.

### 0.37.1 (29/12/2026)

Correctif avant la démonstration et jeu de données prêt à montrer (DV-264). **S'installe sur la 0.37.0.** Mise à jour par la section 3, **sans migration, sans dépendance nouvelle** ; `sudo docker logs gmao-api --tail 30` : `[APP] API 0.37.1 sur le port 3001` ; les deux images se reconstruisent ; `nginx.conf` inchangé.

- Jeu de démonstration (section 5) : `sudo docker compose stop api`, puis `sudo docker compose run --rm api node src/demo.js --scenario --remplacer`, puis `sudo docker compose up -d`. **Il efface les demandes, réservations, prêts, plans préventifs, compteurs et contrôles présents** (sauvegarde d'abord) ; comptes et mots de passe inchangés. Attendu : `[DEMO] Effacé : …`, `[DEMO] Créé : 24 demande(s), 6 réservation(s) et 4 prêt(s) …`, aucune ligne `Non créé`. À relancer la veille ou le matin de la démonstration.
- `recette.sh` : dix lignes `OK` (contrôle 4 : `0.37.1` ; contrôle 5 inchangé : `039_compteurs, 69 table(s) sur 69`).
- Retour arrière vers la 0.37.0 : section 4, sans restaurer la base ; pour retrouver les données d'avant le jeu de démonstration, restaurer la sauvegarde (base et pièces jointes).
- Contrôle à l'écran : `NOTES_LIVRAISON_v0.37.1.md`.

### 0.37.0 (28/12/2026)

Étapes 30 et 31, contrôles réglementaires et compteurs (DV-255 à DV-262). **S'installe sur la 0.36.0.** Mise à jour par la section 3, **avec deux migrations** (`sudo docker logs gmao-api --tail 30` : `[DB] Migration 038_controles appliquée`, `[DB] Migration 039_compteurs appliquée`, puis `[APP] API 0.37.0 sur le port 3001`), sans dépendance nouvelle au serveur ; les deux images se reconstruisent ; `nginx.conf` change (limite de 11 Mo sur le dépôt d'un rapport de contrôle).

- Données de démonstration (section 5, avec `--equipements` ; comptes et mots de passe inchangés) : `sudo docker compose stop api`, puis `sudo docker compose run --rm api node src/demo.js --equipements` (attendu, sur une base déjà garnie en 0.36.0 : `[DEMO] 0 lieu(x), 0 équipement(s), 0 fiche(s) de bâtiment, 0 action(s) du plan pluriannuel, 1 plan(s) préventif(s), 7 compteur(s) et 7 contrôle(s) réglementaire(s) de démonstration créé(s) ; les comptes et les mots de passe ne changent pas.` ; relancée : des zéros), puis `sudo docker compose up -d` ; au démarrage, une ligne `[CONTROLES] N alerte(s) d'échéance de contrôle`.
- `sudo bash recette.sh` : dix lignes `OK` (contrôle 4 : `0.37.0` ; contrôle 5 : `039_compteurs, 69 table(s) sur 69, 44 colonne(s) nouvelle(s) sur 44`).
- Retour arrière vers la 0.36.0 : section 4. Les tables et colonnes ajoutées ne gênent pas la 0.36.0 (essayé dans le bac à sable : connexion, demandes, lieux, équipements, tâches, planning, préventif servis) ; contrôles et compteurs restent en base, invisibles ; un plan à seuil d'heures n'y crée plus aucune fiche (à lancer à la main) ; sans restaurer la base, le contrôle 5 de `recette.sh` de la 0.36.0 attend encore `037_preventif` (9 lignes `OK` sur 10) ; avec la sauvegarde, 10 sur 10.
- Contrôle à l'écran : `NOTES_LIVRAISON_v0.37.0.md`.

### 0.36.0 (21/12/2026)

Étapes 28 et 29, préventif et listes de contrôle (DV-247 à DV-253). **S'installe sur la 0.35.0.** Mise à jour par la section 3, **avec la migration `037_preventif`** (`sudo docker logs gmao-api --tail 30` : `[DB] Migration 037_preventif appliquée`, puis `[APP] API 0.36.0 sur le port 3001`, et parfois `[PREVENTIF] N fiche(s) préventive(s) générée(s)`), sans dépendance nouvelle ; les deux images se reconstruisent ; `nginx.conf` inchangé.

- Plans préventifs de démonstration (section 5, avec `--equipements`, comme pour la 0.35.0 ; comptes et mots de passe inchangés) : `sudo docker compose stop api`, puis `sudo docker compose run --rm api node src/demo.js --equipements` (attendu, sur la base de NIXUS déjà garnie en 0.35.0 : `[DEMO] 0 lieu(x), 0 équipement(s), 0 fiche(s) de bâtiment, 0 action(s) du plan pluriannuel et 7 plan(s) préventif(s) de démonstration créé(s) ; les comptes et les mots de passe ne changent pas.`), puis `sudo docker compose up -d` ; au démarrage, les plans dont le jour de création est atteint créent leur fiche.
- `sudo bash recette.sh` : dix lignes `OK` (contrôle 4 : `0.36.0` ; contrôle 5 : `037_preventif, 60 table(s) sur 60, 44 colonne(s) nouvelle(s) sur 44`).
- Retour arrière vers la 0.35.0 : section 4. Les quatre tables ajoutées ne gênent pas la 0.35.0 ; les fiches préventives déjà créées restent des demandes ordinaires ; sans restaurer la base, le contrôle 5 de `recette.sh` de la 0.35.0 attend encore `036_plan_pluriannuel` (9 lignes `OK` sur 10) ; avec la sauvegarde, 10 sur 10.
- Contrôle à l'écran : `NOTES_LIVRAISON_v0.36.0.md`.

### 0.35.0 (17/12/2026)

Étape 27, patrimoine (DV-238 à DV-245) : équipements en arbre, équipement d'une demande, historique, fiche de bâtiment, « Mon bâtiment », documents versionnés avec alertes, plans d'étage, plan pluriannuel d'entretien. **S'installe sur la 0.34.0.** Mise à jour par la section 3, **avec quatre migrations** (`sudo docker logs gmao-api --tail 30` : `[DB] Migration 033_equipements appliquée`, `034_fiche_batiment`, `035_documents_patrimoine`, `036_plan_pluriannuel`, puis `[APP] API 0.35.0 sur le port 3001`), sans dépendance nouvelle ; les deux images se reconstruisent ; `nginx.conf` change (limite de 11 Mo sur le dépôt de la photo d'un équipement et d'une version de document).

- Données de démonstration du patrimoine (section 5, avec `--equipements` à la place de la commande complète ; comptes et mots de passe inchangés) : `sudo docker compose stop api`, puis `sudo docker compose run --rm api node src/demo.js --equipements` (attendu, sur une base de démonstration : `[DEMO] 2 lieu(x), 9 équipement(s), 5 fiche(s) de bâtiment et 12 action(s) du plan pluriannuel de démonstration créé(s) ; les comptes et les mots de passe ne changent pas.` ; relancée : des zéros), puis `sudo docker compose up -d`.
- `sudo bash recette.sh` : dix lignes `OK` (contrôle 4 : `0.35.0` ; contrôle 5 : `036_plan_pluriannuel, 56 table(s) sur 56, 44 colonne(s) nouvelle(s) sur 44`).
- Retour arrière vers la 0.34.0 : section 4. Les tables et la colonne ajoutées ne gênent pas la 0.34.0 (essayé dans le bac à sable : connexion, demandes, lieux et notifications servis) ; sans restaurer la base, le contrôle 5 de `recette.sh` de la 0.34.0 attend encore `032_voir_comme` (9 lignes `OK` sur 10) ; avec la sauvegarde, 10 sur 10.
- Contrôle à l'écran : `NOTES_LIVRAISON_v0.35.0.md`.

### 0.34.0 (16/12/2026)

« Voir comme » (DV-235, DV-236) : un responsable, un gestionnaire technique ou un chef d'équipe voit l'écran d'une personne du rôle juste en dessous, en lecture seule. **S'installe sur la 0.33.1.** Mise à jour par la section 3, **avec la migration `032_voir_comme`** (`sudo docker logs gmao-api --tail 30` : `[DB] Migration 032_voir_comme appliquée`, puis `[APP] API 0.34.0 sur le port 3001`), sans dépendance nouvelle ; les deux images se reconstruisent ; `nginx.conf` inchangé.

- Pas de `demo.js` à rejouer.
- `sudo bash recette.sh` : dix lignes `OK` (contrôle 4 : `0.34.0` ; contrôle 5 : `032_voir_comme, 48 table(s) sur 48, 43 colonne(s) nouvelle(s) sur 43`).
- Retour arrière vers la 0.33.1 : section 4. Les trois colonnes ajoutées à la table des sessions ne gênent pas la 0.33.1 ; sans restaurer la base, le contrôle 5 de `recette.sh` de la 0.33.1 attend encore `031_demo` (9 lignes `OK` sur 10) ; avec la sauvegarde, 10 sur 10.
- Contrôle à l'écran : `NOTES_LIVRAISON_v0.34.0.md`.

### 0.33.1 (15/12/2026)

Correctif de la recette de la 0.33.0 (D1, R1 à R3 ; DV-234), **sans migration** ni dépendance nouvelle. **S'installe sur la 0.33.0.** Mise à jour par la section 3 (les deux images se reconstruisent) ; `sudo docker logs gmao-api --tail 30` montre `[APP] API 0.33.1` et aucune ligne `[DB] Migration`.

- Pas de `demo.js` à rejouer.
- `sudo bash recette.sh` : dix lignes `OK` (contrôle 4 : `0.33.1` ; contrôle 5 inchangé : `031_demo, 48 table(s) sur 48, 40 colonne(s) nouvelle(s) sur 40`).
- Retour arrière vers la 0.33.0 : section 4, sans restaurer la base (aucune migration).
- Contrôle à l'écran : `NOTES_LIVRAISON_v0.33.1.md`.

### 0.33.0 (15/12/2026)

Version « démo » (DV-232, DV-233) : bon de travail aux rubriques du bon 3P, vraies salles de démonstration, installation planifiée par le chef, ajustement de la disposition. **S'installe sur la 0.32.0.** Mise à jour par la section 3, **avec la migration `031_demo`** (`sudo docker logs gmao-api --tail 30` : `[DB] Migration 031_demo appliquée`, puis `[APP] API 0.33.0 sur le port 3001`), sans dépendance nouvelle ; les deux images se reconstruisent ; `nginx.conf` inchangé.

- Salles de la démo, sans toucher aux comptes ni aux mots de passe : `sudo docker compose stop api`, `sudo docker compose run --rm api node src/demo.js --salles`, `sudo docker compose up -d` ; attendu `[DEMO] 2 lieu(x) créé(s) ; 4 salle(s) de la démo mise(s) en place (conseil, fêtes, Opposition, accueil du 33) ; … écran(s) ou projecteur(s) retiré(s) des éléments à installer ; les comptes et les mots de passe ne changent pas.` Relancer la commande remet les quatre salles dans leur configuration (plans refaits).
- `sudo bash recette.sh` : dix lignes `OK` (contrôle 5 : `031_demo, 48 table(s) sur 48, 40 colonne(s) nouvelle(s) sur 40`).
- Le service « Écran et ordinateur (service informatique) » s'ajoute de lui-même à chaque entité au démarrage.
- Essai de montée fait le 15/12/2026 dans le bac à sable sur une base 0.32.0 garnie par `demo.js` : migration appliquée, `--salles` rejouable, contrôle 5 compté à 48 et 40. Essai en conteneurs et retour arrière non joués : retour arrière par la section 4, avec la sauvegarde du jour.
- Contrôle à l'écran : `NOTES_LIVRAISON_v0.33.0.md`.

### 0.32.0 (14/12/2026)

Mise en place des salles (étape 26 bis ; DV-231) : consigne et plan par configuration, éléments à installer, mise en place transmise au service technique. **S'installe sur la 0.31.1** (ou la 0.31.0). Mise à jour par la section 3, **avec la migration `030_etape26bis`** (`sudo docker logs gmao-api --tail 30` : `[DB] Migration 030_etape26bis appliquée`, puis `[APP] API 0.32.0 sur le port 3001`), sans dépendance nouvelle ; les deux images se reconstruisent ; `nginx.conf` inchangé. Démonstration, sans toucher aux comptes ni aux mots de passe : `sudo docker compose stop api`, `sudo docker compose run --rm api node src/demo.js --mise-en-place` (attendu : `[DEMO] 1 lieu(x) et 1 salle(s) de démonstration créé(s) ; mise en place ajoutée à N salle(s) ; les comptes et les mots de passe ne changent pas.`), `sudo docker compose up -d`. `sudo bash recette.sh` : dix lignes `OK` (contrôle 4 : 0.32.0 ; contrôle 5 : `030_etape26bis`, 48 tables, 30 colonnes). Contrôle à l'écran : `NOTES_LIVRAISON_v0.32.0.md`. Retour à la 0.31.1 avec la sauvegarde du jour.

### 0.31.1 (14/12/2026)

Correctif de la recette de la 0.31.0 (R1 à R4 ; DV-230) : tâches de logistique des prêts dans les heures de travail, récapitulatif de la réservation avec les services, fenêtre d'annulation qui annonce le prêt joint, prêt d'origine dans « Hors service ». **S'installe sur la 0.31.0.** Mise à jour par la section 3, **sans migration, sans dépendance nouvelle, sans relance de `demo.js`** ; les deux images se reconstruisent ; `nginx.conf` inchangé. `sudo docker logs gmao-api --tail 30` montre `[APP] API 0.31.1 sur le port 3001`, sans ligne `[DB] Migration`. `sudo bash recette.sh` : dix lignes `OK` (contrôle 4 : 0.31.1 ; contrôle 5 inchangé, `029_etape26`). Contrôle à l'écran : `NOTES_LIVRAISON_v0.31.1.md` (quatre contrôles). Retour à la 0.31.0 sans restaurer la base.

### 0.31.0 (14/12/2026)

Logistique des prêts en tâches, remise du matériel signée sur l'écran, retour article par article (manquant, abîmé, montant au barème, hors service, demande de réparation), bon de prêt PDF en français ou en néerlandais, rappel et retard (étape 26 ; DV-229). **S'installe directement sur la 0.29.0, avec la 0.30.0** (DV-217) : `028_etape25` et `029_etape26` passent au même démarrage. Mise à jour par la section 3, **avec migrations, sans dépendance nouvelle, sans relance complète de `demo.js`** ; les deux images se reconstruisent ; `nginx.conf` inchangé.

- `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 028_etape25 appliquée`, `[DB] Migration 029_etape26 appliquée`, puis `[APP] API 0.31.0 sur le port 3001`.
- Migration `029_etape26` : table `prets` refaite avec ses données (états « remis » et « rendu », remise, retour, montant, rappels) ; tables `pret_unites`, `pret_signatures`, `pret_photos` ; colonnes des lignes de prêt (sortie, manquant, abîmé, montant), barème des articles, prêt d'une mise hors service, prêt d'une demande (logistique, unique).
- Matériel de démonstration (avec son barème) : section 5, option `--materiel` seulement (`sudo docker compose stop api`, `sudo docker compose run --rm api node src/demo.js --materiel`, `sudo docker compose up -d`) ; attendu `[DEMO] 12 article(s) de matériel de démonstration créé(s) ; les comptes et les mots de passe ne changent pas.` Le mot de passe commun reste celui noté à la 0.28.0.
- `sudo bash recette.sh` : dix lignes `OK` (contrôle 5 : `029_etape26, 45 table(s) sur 45, 28 colonne(s) nouvelle(s) sur 28` ; contrôle 6 : matériel et prêts refusés sans session, bon de prêt et photo du retour compris).
- Signatures et photos du retour dans le dossier des pièces (`backup.sh` les copie avec les pièces jointes). Demandes de logistique et rappels de retour faits par le contrôle des alertes (toutes les 15 minutes).
- Essai d'installation directe sur une 0.29.0 garnie fait le 14/12/2026 en conteneurs : 10/10 avant et après ; prêt accordé, logistique, remise, retour, réparation et bon joués à travers nginx. Retour arrière : section 4, avec la sauvegarde du jour.
- Contrôle à l'écran : `NOTES_LIVRAISON_v0.31.0.md` (0.30.0 comprise). Courriel toujours en mode test : rappels et avis de retour se lisent dans le journal des courriels.

### 0.30.0 (11/12/2026)

Matériel prêtable : catalogue par entité (photo, lieu de stockage, temps de préparation et de retour, suivi en quantité ou à l'unité), disponibilité calculée par le serveur, mise hors service liée à la demande de réparation, demande de prêt et arbitrage des quantités, matériel commandé avec une salle ; remarques R1 à R3 de la recette de la 0.29.0 (étape 25 ; DV-228). **Livrée en archive seulement : à installer sur NIXUS avec la 0.31.0, directement sur la 0.29.0** (DV-217) ; la migration `028_etape25` passera alors avec celle de la 0.31.0. Rien à faire sur NIXUS pour la 0.30.0 seule.

- Migration `028_etape25` : cinq tables (`materiel_articles`, `materiel_unites`, `materiel_hors_service`, `prets`, `pret_lignes`) ; tables `sequences` et `resume_elements` refaites pour admettre le type « pret » (données recopiées) ; aucune donnée touchée.
- Module « Prêt de matériel » rendu disponible, allumé par défaut (Paramètres, Modules) ; permission `materiel:gerer` donnée au responsable et au gestionnaire des réservations ; réglage de l'entité `numerotation.pret_type` (« PR »).
- Matériel de démonstration : **sans relancer `demo.js` en entier** (ce qui changerait le mot de passe des comptes), après la mise à jour et comme à la section 6 (le serveur garde la base en mémoire : on l'arrête d'abord) : `sudo docker compose stop api`, puis `sudo docker compose run --rm api node src/demo.js --materiel` (attendu : `[DEMO] 12 article(s) de matériel de démonstration créé(s) ; les comptes et les mots de passe ne changent pas.`, six articles par entité), puis `sudo docker compose up -d`. À dérouler à l'installation avec la 0.31.0.
- `recette.sh`, contrôle 5 : `028_etape25, 42 table(s) sur 42` ; contrôle 6 : `/api/materiel`, `/api/materiel/1` et `/api/prets` refusés sans session.

### 0.29.0 (10/12/2026)

Étape 24 : services liés en demande au service technique, participants et invitations d'agenda, fermetures, clés et badges, adresses d'agenda et d'écran ; remarques R1 à R6 de la recette de la 0.28.0. **S'installe directement sur la 0.28.0.** Mise à jour par la section 3, **avec migration, sans dépendance nouvelle, sans relance de `demo.js`** ; les deux images se reconstruisent ; `nginx.conf` inchangé. `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 027_etape24 appliquée`, puis `[APP] API 0.29.0 sur le port 3001`, et peut-être `[LOGISTIQUE] N demande(s) de logistique de réservation`. `sudo bash recette.sh` (mot de passe commun noté à la 0.28.0) : dix lignes `OK` (contrôle 5 : `027_etape24`, 37 tables sur 37, 21 colonnes sur 21). Essai d'installation directe sur une 0.28.0 garnie fait le 10/12/2026 en conteneurs : 10/10 avant et après. Contrôle à l'écran : `NOTES_LIVRAISON_v0.29.0.md`. Courriel toujours en mode test : les invitations se lisent dans le journal des courriels. Retour arrière : section 4, avec la sauvegarde du jour.

### 0.28.0 (10/12/2026)

Menu clair à groupes repliables, « Trouver un écran », vue « Par thèmes » ou « Par parcours » gardée par personne, mode d'emploi réorganisé (kit de Renaud, E-62) ; mise à jour de sécurité du composant Excel (`unzipper`, E-50). **S'installe directement sur la 0.26.0, avec la 0.27.0** (DV-217) : `025_salles` et `026_menu_vue` passent au même démarrage. Mise à jour par la section 3, **avec migrations et la dépendance forcée (`unzipper` 0.12.5, installée par la construction de l'image)** ; les deux images se reconstruisent ; `nginx.conf` inchangé. `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 025_salles appliquée`, `[DB] Migration 026_menu_vue appliquée`, puis `[APP] API 0.28.0 sur le port 3001`. **Relancer ensuite les données de démonstration** (section 5) : salles de démonstration et nouveau mot de passe commun, pour `recette.sh` et la recette. `sudo bash recette.sh` : dix lignes `OK` (contrôle 5 : `026_menu_vue`, 32 tables sur 32, 20 colonnes sur 20). Essai d'installation directe sur une 0.26.0 garnie fait le 10/12/2026 en conteneurs : 10/10 après, deux passages. Contrôle à l'écran : `NOTES_LIVRAISON_v0.28.0.md` (0.27.0 comprise). Courriel toujours en mode test. Retour arrière : section 4, avec la sauvegarde du jour (essayé sans restaurer : la 0.26.0 démarre, seul le contrôle 5 de son `recette.sh` échoue ; salles, réservations et vue du menu restent en base, ignorées).

### 0.27.0 (08/12/2026)

Salles et réservations : catalogue, recherche, semaine, réservation en trois étapes, séries, validation, annulation ; remarques de la recette de la 0.26.0 (étapes 22 et 23 ; DV-223). Livrée en archive seulement : **installée sur NIXUS avec la 0.28.0, directement sur la 0.26.0** (DV-217) ; la migration `025_salles` passera au même démarrage que celle de la 0.28.0. Mise à jour par la section 3, **avec migration, sans dépendance nouvelle** ; les deux images se reconstruisent ; `nginx.conf` inchangé. `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 025_salles appliquée`, puis `[APP] API 0.27.0 sur le port 3001`. **Relancer ensuite les données de démonstration** (section 5) : elles créent les salles de démonstration et donnent un nouveau mot de passe commun, à utiliser pour `recette.sh` et la recette. `sudo bash recette.sh` : dix lignes `OK` (contrôle 5 : `025_salles`, 32 tables sur 32 ; contrôle 9 : la connexion du passage lui-même). Essai d'installation directe sur la 0.26.0 fait le 08/12/2026 en conteneurs : 10/10 avant et après. Contrôle à l'écran : `NOTES_LIVRAISON_v0.27.0.md`. Courriel toujours en mode test. Retour arrière : section 4, avec la sauvegarde du jour (essayé sans restaurer : la 0.26.0 démarre, seul le contrôle 5 de son `recette.sh` échoue ; salles et réservations restent en base, invisibles).

### 0.26.0 (07/12/2026)

Escalade, clôture automatique, actions groupées, fiche fille, impact et urgence, demandes fréquentes, exports et impression de toutes les listes, tournée par bâtiment (étape 21 B ; DV-215). **S'installe directement sur la 0.24.0, avec la 0.25.0** (DV-217) : les migrations `023_etape21a` (0.25.0) et `024_etape21b` (0.26.0) passent au même démarrage. Mise à jour par la section 3, **avec migrations et la dépendance de la 0.25.0 (`pdfkit`, installée par la construction de l'image), sans relance de `demo.js`** : les deux images se reconstruisent (`nginx.conf` de la 0.25.0). `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 023_etape21a appliquée`, `[DB] Migration 024_etape21b appliquée`, puis `[APP] API 0.26.0 sur le port 3001`. `sudo bash recette.sh` : dix lignes `OK` (contrôle 5 : `024_etape21b`, 25 tables sur 25, 19 colonnes sur 19, 6 passages par l'affectation sur 6). Essai d'installation directe sur la 0.24.0 fait le 07/12/2026 en conteneurs : 10/10 avant et après. Réglages nouveaux livrés sans effet (clôture automatique à 0) ; permission `demandes:escalade` donnée au rôle responsable au démarrage. Contrôle à l'écran : `NOTES_LIVRAISON_v0.26.0.md` (cinq contrôles, 0.25.0 comprise). Courriel toujours en mode test : escalade et clôture sont retenues au journal des courriels. Retour arrière : section 4, avec la sauvegarde du jour (essayé sans restaurer : la 0.24.0 démarre, seul le contrôle 5 de son `recette.sh` échoue ; elle ignore les tâches confiées, les gardes, les fiches filles, l'impact et l'urgence).

### 0.25.0 (04/12/2026)

Tâche confiée à un prestataire et envoi par courriel, bons de travail PDF, garde, « Mes notifications » et résumé quotidien, indication de dictée ; défaut D1 de la recette de la 0.24.0 corrigé (étape 21 A ; DV-219, DV-220). Livrée en archive seulement : **installée sur NIXUS avec la 0.26.0, directement sur la 0.24.0** (DV-217) ; la migration `023_etape21a` passera au même démarrage que celle de la 0.26.0. Mise à jour par la section 3, **avec migration et une dépendance nouvelle (`pdfkit`, installée par la construction de l'image), sans relance de `demo.js`** : les deux images se reconstruisent (`nginx.conf` change : dépôt d'un rapport de prestataire à 11 Mo). `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 023_etape21a appliquée`, puis `[APP] API 0.25.0 sur le port 3001`. `sudo bash recette.sh` : dix lignes `OK` (contrôle 5 : `023_etape21a`, 23 tables sur 23, 16 colonnes sur 16, 6 passages par l'affectation). Essai d'installation directe sur la 0.24.0 fait le 04/12/2026 en conteneurs : 10/10 avant et après. Contrôle à l'écran : `NOTES_LIVRAISON_v0.25.0.md`. Courriel toujours en mode test : l'envoi au prestataire, l'alerte de garde et le résumé sont retenus au journal des courriels.

### 0.24.0 (03/12/2026)

Application installable, « Ma journée » sans réseau avec ses actions envoyées au retour du réseau, icône de l'application (étape 20 ; DV-217). **S'installe directement sur la 0.22.1**, sans passer par la 0.23.0 : les migrations `021_etape19` (0.23.0) et `022_etape20` (0.24.0) s'appliquent au même démarrage. Mise à jour par la section 3, **avec migrations, sans dépendance nouvelle, sans relance de `demo.js`** : les deux images se reconstruisent (`nginx.conf` change : `/sw.js` et `/index.html` jamais gardés par le navigateur, en plus du bloc à 11 Mo de la 0.23.0). `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 021_etape19 appliquée`, `[DB] Migration 022_etape20 appliquée`, puis `[APP] API 0.24.0 sur le port 3001`. `sudo bash recette.sh` : dix lignes `OK` (contrôle 2b : service worker ; contrôle 5 : `022_etape20`, seize tables, onze colonnes suivies ; contrôle 6 : manifeste et icône servis). Travail sans réseau : seulement si le certificat est reconnu par l'appareil (voir `docs/fr/EXPLOITATION.md`, Certificat). Contrôle à l'écran : `NOTES_LIVRAISON_v0.24.0.md` (contrôles de la 0.23.0 et de la 0.24.0). Retour arrière : section 4, avec `sw-retrait.js`.


### 0.23.0 (01/12/2026)

Compte rendu, mise en attente motivée, demande signalée sur place, répartition par le chef d'équipe, signature du responsable du local, ce que voit le demandeur (étape 19 ; DV-214 à DV-216). Livrée en archive seulement (E-60) : à installer avec la 0.24.0, ou plus tôt si Thierry le décide. Mise à jour par la section 3, **avec migration, sans dépendance nouvelle, sans relance de `demo.js`** : les deux images se reconstruisent (`nginx.conf` change : bloc à 11 Mo pour le complément d'une demande, la pièce d'un message, la photo d'un lieu et la photo d'une tâche) ; `--no-cache` inutile. Noter le nom de la sauvegarde prise par `backup.sh`. `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 021_etape19 appliquée`, puis `[APP] API 0.23.0 sur le port 3001`. La migration ajoute une table (signatures) et neuf colonnes (compte rendu et attente des tâches, origine d'une demande, signature exigée des catégories) ; rien n'est retiré. Réglages de l'entité nouveaux (`demandes.terrain_qualifiee`, `demandes.intervenant_montre`) livrés, rien à régler. `sudo bash recette.sh` : neuf lignes `OK` (contrôle 5 : `021_etape19`, quinze tables, onze colonnes suivies). Contrôle à l'écran : bas du menu `v0.23.0` ; note de la 0.23.0 ; cinq contrôles de `NOTES_LIVRAISON_v0.23.0.md` (cocher d'abord « Signature exigée » sur « Éclairage »). Retour arrière vers la 0.22.1 : essayé sur une copie locale migrée ; recommandé avec la sauvegarde du jour.

### 0.22.1 (01/12/2026)

Correctif de la recette de la 0.22.0 : consignes du service sur la fiche de l'ouvrier, texte des rôles d'un document, visite guidée qui attend qu'une fiche soit refermée (DV-213). Mise à jour par la section 3, **sans migration, sans dépendance nouvelle, sans relance de `demo.js`** : seule l'image `gmao-web` change vraiment (`dist/`), l'image `gmao-api` se reconstruit pour la version (note de version). `sudo docker logs gmao-api --tail 30` montre `[APP] API 0.22.1 sur le port 3001`, sans ligne `[DB] Migration`. `sudo bash recette.sh` : neuf lignes `OK` (contrôle 4 : version 0.22.1). Contrôle à l'écran : bas du menu `v0.22.1` ; `ouvrier.ac`, fiche de la tâche de AC-DI-2026-00021 : « Consignes du service ». Retour arrière vers la 0.22.0 sans restaurer la base.

### 0.22.0 (30/11/2026)

Interface des ouvriers (« Ma journée »), photos avant et après, accès et clé, téléphone du profil, avis à l'ouvrier, documents de référence de l'aide, rôle Lecteur, R4 et R5 (étape 18 ; DV-208 à DV-212). Mise à jour par la section 3, **avec migrations, sans dépendance nouvelle, sans relance de `demo.js`** : les deux images se reconstruisent (`nginx.conf` change : en-tête `Permissions-Policy`, 11 Mo sur le dépôt d'un fichier de document) ; `--no-cache` inutile. Noter le nom de la sauvegarde prise par `backup.sh`. `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 019_interventions appliquée`, `[DB] Migration 020_documents appliquée`, puis `[APP] API 0.22.0 sur le port 3001`. Les migrations ajoutent quatre tables (pauses, photos des tâches, documents et leurs fichiers) et deux colonnes (accès et clé d'un lieu, téléphone d'une personne) ; rien n'est retiré. Permission nouvelle `documents:gerer` (responsable) ; le lecteur reçoit la lecture des demandes ; livrées, rien à régler. Le mot de passe de démonstration reste valable. `sudo bash recette.sh` : neuf lignes `OK` (contrôle 3 : capture « Ma journée » ; contrôle 5 : `020_documents`, quatorze tables, sept colonnes ; contrôle 6 : interventions et documents refusés sans session). Contrôle à l'écran : bas du menu `v0.22.0` ; note de la 0.22.0 ; `ouvrier.ac` : « Ma journée » ; `responsable.ac` : Aide, « Documents de référence ». Photos et documents de démonstration déposés à l'écran seulement (DV-12, DV-211). Retour arrière vers la 0.21.5 : essayé sur une copie locale migrée (connexion, listes, fiches, tâches, planning) ; les photos, les documents, les pauses et la lecture du lecteur n'y existent pas ; recommandé avec la sauvegarde du jour.

### 0.21.5 (26/11/2026)

Retours du test orienté utilisateur et de la recette de la 0.21.4 (DV-200 à DV-203). Mise à jour par la section 3, **sans migration, sans dépendance nouvelle, sans relance de `demo.js`** ; les deux images se reconstruisent (serveur et interface changent) ; `--no-cache` inutile. `sudo docker logs gmao-api --tail 30` : `[APP] API 0.21.5`, aucune ligne `[DB] Migration`. `sudo bash recette.sh` : 9/9, le contrôle 4 attend la version 0.21.5. Retour à la 0.21.4 sans restaurer la base. À l'écran : lieu proposé à confirmer, demandes proches d'abord, « Dernière activité » dans « Mes demandes », en-tête compact sur tablette.

### 0.21.4 (25/11/2026)

Correctif du contrôle 7 de la recette de la 0.21.3 (date ou heure refusée puis champ quitté ; DV-183) et remarque R1 (note de la 0.21.2). Mise à jour par la section 3, **sans migration, sans dépendance nouvelle, sans relance de `demo.js`** : seule l'image de l'interface change réellement, celle du serveur se reconstruit pour le numéro de version et la note ; `--no-cache` inutile. `sudo docker logs gmao-api --tail 30` : `[APP] API 0.21.4`, aucune ligne `[DB] Migration`. `sudo bash recette.sh` : 9/9, le contrôle 4 attend la version 0.21.4. Retour à la 0.21.3 sans restaurer la base. À l'écran : une date 99/99/2026 tapée puis quittée par Tab entoure le champ de rouge et affiche « Date ou heure non retenue » ; « Enregistrer » n'envoie rien.

### 0.21.3 (25/11/2026)

Correctif issu de l'audit du cahier des charges (DV-179 à DV-182, DV-176). Mise à jour par la section 3, **sans migration, sans dépendance nouvelle, sans relance de `demo.js`**. `sudo docker logs gmao-api --tail 30` : `[APP] API 0.21.3`, aucune ligne `[DB] Migration` (les deux passages nouveaux du cycle de vie sont ajoutés au démarrage, sans ligne au journal du conteneur). `sudo bash recette.sh` : 9/9, le contrôle 4 attend la version 0.21.3. Retour à la 0.21.2 sans restaurer la base. À l'écran : le service technique reçoit un avis pour chaque demande qui arrive ; une tâche d'une demande « À qualifier » ne démarre pas ; une demande rouverte ou en attente passe « Travaux terminés » avec sa dernière tâche ; icône du calendrier à gauche ; « Date ou heure non retenue » dans tous les formulaires.

### 0.21.2 (24/11/2026)

Correctif des champs de date (calendrier par l'icône sur ordinateur ; « Terminer la tâche » en un clic ; DV-177). Mise à jour par la section 3, **sans migration, sans dépendance nouvelle, sans relance de `demo.js`** : seule l'image de l'interface change réellement (`frontend/dist/`), celle du serveur se reconstruit pour le numéro de version et la note ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. `sudo docker logs gmao-api --tail 30` montre `[APP] API 0.21.2 sur le port 3001`, sans ligne `[DB] Migration`. `sudo bash recette.sh` : 9/9 avec le mot de passe de démonstration habituel. Contrôle à l'écran : bas du menu `v0.21.2` ; note de la 0.21.2 ; sur PC, un champ de date se tape sans calendrier, l'icône l'ouvre ; « Terminer la tâche » : début et fin tapés, un seul clic sur « Terminer ». Retour arrière vers la 0.21.1 sans restaurer la base.

### 0.21.1 (24/11/2026)

Correctif de la fenêtre « Terminer la tâche » (heure tapée retenue avant l'envoi ; DV-173, DV-174). Mise à jour par la section 3, **sans migration, sans dépendance nouvelle, sans relance de `demo.js`** : seule l'image de l'interface change réellement (`frontend/dist/`), celle du serveur se reconstruit pour le numéro de version et la note ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. `sudo docker logs gmao-api --tail 30` montre `[APP] API 0.21.1 sur le port 3001`, sans ligne `[DB] Migration`. `sudo bash recette.sh` : 9/9 avec le mot de passe de démonstration du 19/11/2026. Retour arrière vers la 0.21.0 sans restaurer la base (même base).

### 0.21.0 (20/11/2026)

Heures réelles des tâches, absences des ouvriers, planning semaine et jour, tâches non planifiées, conflits, date annoncée au demandeur ; remarques de la recette de la 0.20.0 (étape 17 ; DV-164 à DV-172). Mise à jour par la section 3, **avec migration, sans dépendance nouvelle** : les deux images se reconstruisent ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 018_planning appliquée` puis `[APP] API 0.21.0 sur le port 3001`. La migration ajoute la table des indisponibilités, deux colonnes aux tâches (heures réelles) et trois aux demandes (date annoncée, date d'avant, jour du changement) ; la date déjà annoncée des demandes planifiées est reprise une fois, sans avis. Permission nouvelle `indisponibilites:gerer` (gestionnaire, responsable), livrée : rien à régler. Noter le nom de la sauvegarde prise par `backup.sh` : un retour arrière la restaure. **Pas de relance de `demo.js`** : le mot de passe de démonstration reste valable pour `recette.sh`. Contrôles automatiques : `sudo bash recette.sh`, neuf lignes `OK` (contrôle 3 : capture du planning ; contrôle 5 : `018_planning`, dix tables, cinq colonnes nouvelles ; contrôle 6 : planning et indisponibilités refusés sans session). Contrôle à l'écran : bas du menu `v0.21.0` ; note de la 0.21.0 ; menu « Planning » ; section « Indisponibilités » de la fiche d'un ouvrier ; « Terminer » d'une tâche à faire avec ses heures ; « Date modifiée le … » côté demandeur ; sur iPhone, champ de date sans clavier et planning du jour. Retour arrière : section 4, recommandé avec la sauvegarde du jour.

### 0.20.0 (19/11/2026)

Tâches d'une demande, affectation, « Planifiée », ouvriers proposés, filtres par équipe et par ouvrier ; remarques de la recette de la 0.19.0 (étape 16 ; DV-159 à DV-163). Mise à jour par la section 3, **avec migration, sans dépendance nouvelle** : les deux images se reconstruisent ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 017_taches appliquée` puis `[APP] API 0.20.0 sur le port 3001`. La migration ajoute deux tables (tâches, ouvriers d'une tâche) et refait la table des passages à l'identique (un passage désactivé le reste) ; neuf passages depuis « Planifiée » sont ajoutés au démarrage. Noter le nom de la sauvegarde prise par `backup.sh` : un retour arrière la restaure. **Pas de relance de `demo.js`** : le mot de passe de démonstration reste valable pour `recette.sh`. Contrôles automatiques : `sudo bash recette.sh`, neuf lignes `OK` (contrôle 3 : capture des tâches ; contrôle 5 : `017_taches`, neuf tables, deux passages par l'affectation ; contrôle 6 : tâches refusées sans session). Contrôle à l'écran : bas du menu `v0.20.0` ; note de la 0.20.0 ; section « Tâches » d'une demande du service technique, affectation et ouvriers proposés, demande « Planifiée » ; « Intervention prévue le » côté demandeur ; filtres « Équipe » et « Ouvrier » ; sur iPhone, menu ouvert pendant la visite guidée et calendrier de l'affectation. Retour arrière : section 4, **toujours avec restauration de la base** (la 0.19.0 montrerait « Planifiée » et « Qualifiée » comme boutons manuels).

### 0.19.0 (18/11/2026)

Équipes, corps de métier, compétences, prestataires ; corrections de la recette de la 0.18.0 (étape 15 ; DV-152 à DV-157). Mise à jour par la section 3, **avec migration, sans dépendance nouvelle** : les deux images se reconstruisent ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 016_equipes_prestataires appliquée` puis `[APP] API 0.19.0 sur le port 3001`. La migration ajoute sept tables (équipes, membres, horaires, profils et compétences des ouvriers, prestataires et leurs corps de métier) et deux colonnes (corps de métier des catégories et des demandes) ; elle livre à chaque entité les listes « Corps de métier » et « Compétences » et complète le corps de métier des catégories livrées (une catégorie créée ou modifiée par le responsable n'est pas touchée). Noter le nom de la sauvegarde prise par `backup.sh` : un retour arrière la restaure. **Relancer ensuite les données de démonstration** (section 5) : deux ouvriers de plus, deux équipes et deux prestataires par entité, et un nouveau mot de passe commun, à utiliser pour `recette.sh` et pour la recette. Contrôles automatiques : `sudo bash recette.sh`, neuf lignes `OK` (contrôle 3 : capture des équipes ; contrôle 5 : `016_equipes_prestataires`, sept tables, corps de métier livrés ; contrôle 6 : équipes, ouvriers et prestataires refusés sans session). Contrôle à l'écran : bas du menu `v0.19.0` ; note de la 0.19.0 ; « Équipes et prestataires » (responsable, gestionnaire) ; corps de métier proposé à la qualification ; export Excel des tickets ; visite guidée sur iPhone. Retour arrière : section 4, avec la sauvegarde du jour. Installée sur NIXUS le 19/11/2026 (sauvegarde du jour, construction en 204 s, `demo.js` relancé : 25 comptes, 4 équipes, 4 prestataires ; `recette.sh` 9/9 en saisie visible) et recettée le même jour : contrôles conformes, iPhone compris ; quatre remarques mineures reprises dans la 0.20.0.

### 0.18.0 (18/11/2026)

Recherche globale, exports Excel et CSV, assistant, visite guidée, aide du lot, protocole de la recette d'usage (étape 14 ; DV-147 à DV-151). Mise à jour par la section 3, **sans migration, avec une dépendance nouvelle** : la construction de l'image `api` télécharge `exceljs` (une à cinq minutes), `--no-cache` inutile ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés. `sudo docker logs gmao-api --tail 30` montre `[APP] API 0.18.0 sur le port 3001`, sans ligne « Migration ». Pas de relance de `demo.js`. Contrôles automatiques : `sudo bash recette.sh`, neuf lignes `OK` (contrôle 3 : capture de la recherche ; contrôle 5 : `015_notifications` reste la dernière migration ; contrôle 6 : les trois exports refusés sans session). Contrôle à l'écran : bas du menu `v0.18.0` ; note de la 0.18.0 ; loupe dans l'en-tête ; bouton « Exporter » sur les listes ; visite guidée à la première connexion (fenêtre de navigation privée) ; sur iPhone et sur Android. Retour arrière : section 4, sans restaurer la base (aucune migration). Recette d'usage avec cinq agents par entité : `docs/fr/RECETTE-USAGE.md`.

### 0.17.0 (17/11/2026)

Notifications : cloche, courriel, modèles, avis des demandes et des tickets, alertes d'échéance (étape 13 ; DV-138 à DV-144). Mise à jour par la section 3, **avec migration et une dépendance nouvelle** : la construction de l'image `api` télécharge `nodemailer` (une à cinq minutes), `--no-cache` inutile ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés. `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 015_notifications appliquée` puis `[APP] API 0.17.0 sur le port 3001` ; quelques secondes plus tard, éventuellement `[ALERTES] N alerte(s) d'échéance` (échéances proches ; les retards déjà là au passage sont notés sans avis). Pas de relance de `demo.js` : le mot de passe de démonstration reste valable. Le courriel est livré en mode test : rien ne part, aucun réglage à faire pour la recette. Contrôles automatiques : `sudo bash recette.sh`, neuf lignes `OK`, dont le contrôle 5 qui lit `015_notifications` et ses quatre tables. Contrôle à l'écran : bas du menu `v0.17.0` ; note de la 0.17.0 ; cloche dans l'en-tête ; Paramètres, onglet « Courriel » (administrateur) ; sur iPhone et sur Android. Retour arrière : section 4, sans restaurer la base.

### 0.16.1 (16/11/2026)

Correctifs de la recette de la 0.16.0 (R1 à R5) et danger sans validation (DV-134, DV-135). Mise à jour par la section 3, sans migration : `sudo docker logs gmao-api --tail 30` montre seulement `[APP] API 0.16.1 sur le port 3001`. Pas de relance de `demo.js` : le mot de passe de démonstration du 14/11/2026 reste valable pour `recette.sh`. Contrôle : bas du menu `v0.16.1` ; `agent.ac` voit une note d'une ligne (danger), `valideur.ac` deux lignes. Retour arrière vers la 0.16.0 sans restaurer la base. `mobile:check` couvre aussi le moteur WebKit (`npx playwright install webkit` une fois) ; ses parcours complets (`MOBILE_PARCOURS=1`) écrivent dans la base et sont refusés hors d'une copie locale : jamais sur cette installation.

### 0.16.0 (10/11/2026)

Validation par le chef de service, services et valideurs, demande encodée par le service technique, regroupement, découpage, colonnes par état (étapes 11 et 12 ; DV-121, DV-128 à DV-132). Mise à jour par la section 3, **avec migration** : `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 014_validation appliquée` puis `[APP] API 0.16.0 sur le port 3001`. Aucune dépendance nouvelle ; les deux images se reconstruisent ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. La migration ajoute la table des services et quatre colonnes, et refait la table des passages (33 passages). Noter le nom de la sauvegarde prise par `backup.sh` : un retour arrière la restaure. **Relancer ensuite les données de démonstration** (section 5) : elles créent le service de démonstration de chaque entité (chef `valideur.<entité>`) et donnent un nouveau mot de passe commun, à utiliser pour `recette.sh` et pour la recette. Contrôles automatiques : `sudo bash recette.sh` (section 3.3 bis), neuf lignes `OK`, dont le contrôle 5 qui lit `014_validation`, la table des services et les passages du valideur. Contrôle à l'écran : bas du menu `v0.16.0` ; note de la 0.16.0 ; « Services et valideurs » (administrateur) ; « Demandes à valider » (`valideur.ac`) ; demande d'aménagement par `agent.ac` en attente de l'accord du chef ; « Encoder une demande reçue », « Regrouper », « Découper » et « Colonnes par état » (service technique) ; sur iPhone et sur Android. Retour arrière : section 4, **toujours avec restauration de la base** (la 0.15.0 laisserait les demandes « En validation » sans bouton).

### 0.15.0 (09/11/2026)

Fil de messages, notes internes avec mention, modèles de réponse, abonnement, remarques R1 à R3 de la recette de la 0.14.0 (étape 10 ; DV-123 à DV-126). Mise à jour par la section 3, **avec migration** : `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 013_messages appliquée` puis `[APP] API 0.15.0 sur le port 3001`. Aucune dépendance nouvelle ; les deux images se reconstruisent ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. La migration ajoute quatre tables et trois colonnes ; les quatre modèles de réponse livrés sont créés pour chaque entité au démarrage. Noter le nom de la sauvegarde prise par `backup.sh` : un retour arrière la restaure. Contrôles automatiques : `sudo bash recette.sh` (section 3.3 bis), mot de passe saisi de façon visible, neuf lignes `OK`, dont le contrôle 5 qui lit `013_messages` et les modèles. Contrôle à l'écran : bas du menu `v0.15.0` ; note de la 0.15.0 (deux lignes pour tous, une de plus pour le service technique, une de plus pour le responsable) ; fil « Messages » sur la fiche d'une demande, côté demandeur et côté service ; note interne avec mention ; « Insérer un modèle » ; onglet « Modèles de réponse » ; « Suivre cette demande » et « Ne plus suivre » ; compteurs « Messages à lire » et « Notes où vous êtes mentionné » ; sur iPhone et sur Android. Retour arrière : section 4, **toujours avec restauration de la base** (la 0.14.0 montrerait les pièces des notes internes parmi les pièces de la demande). Installée sur NIXUS le 10/11/2026 (`recette.sh` 9/9 en saisie visible) et recettée le même jour : douze contrôles sur douze conformes, iPhone et Android compris ; remarques R1 et R2 reprises dans la 0.16.0.

### 0.14.0 (08/11/2026)

Cycle de vie des demandes (étape 9 ; DV-117 à DV-120). Mise à jour par la section 3, **avec migration** : `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 012_cycle_de_vie appliquée` puis `[APP] API 0.14.0 sur le port 3001`. Aucune dépendance nouvelle ; les deux images se reconstruisent ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. La migration remplit l'historique des demandes déjà en base et copie les passages et les libellés des états pour chaque entité. Noter le nom de la sauvegarde prise par `backup.sh` : un retour arrière la restaure. Contrôles automatiques : `sudo bash recette.sh` (section 3.3 bis), mot de passe saisi de façon visible, neuf lignes `OK`, dont le contrôle 5 qui lit `012_cycle_de_vie`. Contrôle à l'écran : bas du menu `v0.14.0` ; note de la 0.14.0 (deux lignes pour tous, cinq pour le responsable) ; tableau de bord à six compteurs ; boutons d'action et historique sur la fiche d'une demande du service ; ligne du temps, « Compléter », « Annuler », avis et « Rouvrir » côté demandeur ; onglet « États des demandes » ; Réglages de l'entité (motifs suspensifs, attente longue). Retour arrière : section 4, avec restauration de la base. Installée sur NIXUS le 09/11/2026 (`recette.sh` 9/9 en saisie visible) et recettée le même jour : douze contrôles sur douze conformes, iPhone et Android compris ; remarques R1 à R3 reprises dans la 0.15.0.

### 0.13.0 (08/11/2026)

Photo de l'endroit sur la fiche d'une demande, filtre « Sans photo » dans Patrimoine, défauts D1 à D10 du contrôle complet et remarques M1 à M5 (étape 8 ter ; DV-101, DV-112 à DV-114). Mise à jour par la section 3, **sans migration** : `sudo docker logs gmao-api --tail 30` montre `[APP] API 0.13.0 sur le port 3001`, sans ligne `[DB] Migration`. Aucune dépendance nouvelle ; les deux images se reconstruisent ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. Contrôles automatiques : `sudo bash recette.sh` (section 3.3 bis), neuf lignes `OK` (le contrôle 5 lit toujours `011_faq`, dernière migration). Contrôle à l'écran : bas du menu `v0.13.0` ; note de la 0.13.0 (deux lignes pour tous, une de plus pour le service technique, une de plus pour l'administrateur) ; fiche d'une demande du service technique avec la photo de l'endroit ; Patrimoine, case « Sans photo » ; journal d'audit sans code brut ; sur téléphone, la langue dans le menu des initiales. Retour arrière vers la 0.12.0 sans restaurer la base (section 4).

### 0.12.0 (06/11/2026)

Aide par écran, FAQ locale et remarques R1 à R6 de la recette de la 0.11.0 (étape 8 bis ; DV-100, DV-109, DV-110). Mise à jour par la section 3, **avec migration** : `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 011_faq appliquée` puis `[APP] API 0.12.0 sur le port 3001`. Aucune dépendance nouvelle dans les images (`@playwright/test` sert seulement à produire les captures de l'aide, sur un poste) ; les deux images se reconstruisent ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. Les captures de l'aide sont dans `frontend/dist/aide-captures/` (3 Mo). Contrôles automatiques nouveaux : `sudo bash recette.sh` (section 3.3 bis), neuf lignes `OK`. Contrôle à l'écran : bas du menu `v0.12.0` ; note de la 0.12.0 (deux lignes pour tous, une de plus pour le service technique, deux de plus pour l'administrateur) ; bouton « Aide » dans l'en-tête de chaque écran ; Aide, « Mode d'emploi et FAQ » avec ses fiches et ses captures. Retour arrière vers la 0.11.0 sans restaurer la base (section 4) : la 0.11.0 ignore la table `help_faq` ; à la remontée en 0.12.0, les questions sont toujours là.

### 0.11.0 (05/11/2026)

Tickets et quatre remarques de la recette de la 0.10.0 (étape 8 bis ; DV-96, DV-97, DV-106 à DV-108). Mise à jour par la section 3, **avec migration** : `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 010_tickets appliquée` puis `[APP] API 0.11.0 sur le port 3001`. Aucune dépendance nouvelle ; les deux images se reconstruisent ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. Les tickets et leurs captures sont dans la base : la sauvegarde de `backup.sh` les comprend. Contrôle supplémentaire dans la session SSH : `curl -sk https://localhost:18443/api/settings/public` ne contient pas le mot `tickets`. Contrôle : bas du menu `v0.11.0` ; note de la 0.11.0 (deux lignes pour tous, une de plus pour le service technique, deux de plus pour l'administrateur) ; bouton « Signaler » dans l'en-tête ; Aide, Tickets ; Paramètres, onglet « Tickets » ; onglet « Connexion Microsoft » avec « Enregistré le … par … ». Après l'installation, une page blanche se règle par Ctrl+F5 ou une fenêtre de navigation privée. Retour arrière vers la 0.10.0 sans restaurer la base (section 4) : la 0.10.0 ignore les deux tables ; à la remontée en 0.11.0, les tickets sont toujours là. Installée sur NIXUS le 06/11/2026 (sauvegarde `gmao-20261105-1745.db`, construction en 68,5 s ; une coupure de la session SSH pendant `up -d` est restée sans conséquence) et recettée le même jour : dix contrôles conformes, dont la lecture des tickets par Claude dans Chrome (DV-109).

### 0.10.0 (05/11/2026)

Connexion Microsoft compatible avec Portal (étape 8 bis ; DV-96, DV-98, DV-99). Mise à jour par la section 3, **avec migration** : `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 009_sso appliquée` puis `[APP] API 0.10.0 sur le port 3001`. Aucune dépendance nouvelle ; les deux images se reconstruisent ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés (le secret Entra se saisit à l'écran, chiffré par la `CONFIG_ENC_KEY` déjà présente) ; `--no-cache` inutile. Contrôle supplémentaire dans la session SSH : `curl -sk https://localhost:18443/api/auth/config` rend `"mode":"local"` tant que rien n'est réglé. Ensuite, une fois : inscription de l'application dans Entra ID, puis Paramètres, onglet « Connexion Microsoft », mode « Microsoft facultatif », puis compte administrateur à l'adresse Microsoft 365 réelle (`NOTES_LIVRAISON_v0.10.0.md`, « Réglage de la connexion Microsoft »). Les identifiants Entra ne passent jamais par la conversation. Le secret client est la colonne **Valeur** d'Entra, jamais l'« ID de secret » (vu le 05/11/2026 : refus `SSO_TOKEN`, motif `OIDC_EXCHANGE` au journal d'audit). Le premier administrateur créé à l'installation reçoit l'accès de secours par mot de passe (`/login?local=1` en mode obligatoire). Contrôle : bas du menu `v0.10.0` ; note de la 0.10.0 (deux lignes pour l'administrateur) ; bouton « Se connecter avec Microsoft » ; recette des sept points de la section 8.6 du standard en navigation privée. Retour arrière vers la 0.9.1 sans restaurer la base (section 4) : la 0.9.1 ignore les colonnes, la table et les réglages nouveaux ; à la remontée en 0.10.0, les réglages de connexion sont toujours là. Installée sur NIXUS le 05/11/2026 (sauvegarde `gmao-20261105-1124.db`, construction en 74,5 s, `[DB] Migration 009_sso appliquée`) et recettée le même jour avec Entra ID : dix contrôles conformes ; NIXUS en « Microsoft facultatif ».

### 0.9.1 (03/11/2026)

Correctif de la 0.9.0 (R1 et R2, DV-94). Mise à jour par la section 3, **sans migration** : `sudo docker logs gmao-api --tail 30` montre `[APP] API 0.9.1 sur le port 3001`, sans ligne `[DB] Migration`. Aucune dépendance nouvelle ; seule l'image de l'interface change réellement (`frontend/dist/`), celle du serveur se reconstruit pour le numéro de version et la note ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. Contrôle : bas du menu `v0.9.1` ; compteurs de « Demandes de l'entité » mis à jour après une qualification ; « À qualifier » et « Qualifiée » en toutes lettres dans le détail du journal. Retour arrière vers la 0.9.0 sans restaurer la base. Installée sur NIXUS le 05/11/2026 (sauvegarde `gmao-20261105-0823.db`, construction en 216 s) et recettée le même jour : six contrôles conformes. Après l'installation, une page blanche dans le navigateur venait de l'ancienne page en cache : Ctrl+F5 ou fenêtre de navigation privée.

### 0.9.0 (02/11/2026)

Service technique : tableau de bord, liste, qualification (étape 8 ; DV-86 à DV-93). Mise à jour par la section 3, **avec migration** : `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 008_qualification appliquée` puis `[APP] API 0.9.0 sur le port 3001`. Aucune dépendance nouvelle ; les deux images se reconstruisent ; Dockerfile, compose, `nginx.conf`, `backup.sh` et `.env` inchangés ; `--no-cache` inutile. La migration calcule les échéances des demandes déjà en base. Contrôle : bas du menu `v0.9.0` ; note de la 0.9.0 (une ligne pour tous, quatre pour le responsable) ; tableau de bord à l'accueil de `gestionnaire.ac` ; « Demandes de l'entité » filtrée et triée ; « Qualifier » sur une fiche ; Réglages de l'entité avec le groupe « Pièces jointes des demandes ». Retour arrière vers la 0.8.0 sans restaurer la base : la 0.8.0 ignore les colonnes et la table nouvelles ; à la remontée en 0.9.0, les demandes déposées entre-temps reçoivent leurs échéances au démarrage (`[DB] Échéances calculées pour N demande(s)`).

### 0.8.0 (30/10/2026)

Photos et pièces jointes des demandes (étape 6 ; DV-82 à DV-85). Mise à jour par la section 3, **avec migration** : `sudo docker logs gmao-api --tail 30` montre `[DB] Migration 007_pieces_jointes appliquée` puis `[APP] API 0.8.0 sur le port 3001`. Dépendance nouvelle `multer` : `sudo docker compose build` la télécharge (quelques minutes de plus). Les deux images se reconstruisent ; `nginx.conf` (11 Mo sur la route de dépôt des pièces) et `backup.sh` (dossier `pieces`) changent dans l'archive ; Dockerfile, compose et `.env` inchangés ; `--no-cache` inutile. Contrôle : bas du menu `v0.8.0` ; note de la 0.8.0 (une ligne pour tous, deux pour le responsable) ; bloc « Photos et documents » du formulaire ; fiche de la demande avec ses pièces ; Réglages de l'entité, groupe « Pièces jointes des demandes ». Retour arrière vers la 0.7.5 sans restaurer la base (section 4).

### 0.7.5 (29/10/2026)

Lieux récents, bandeau de connexion, affichage du journal d'audit (DV-74, DV-53, DV-76). Mise à jour par la section 3, sans migration : `sudo docker logs gmao-api --tail 30` montre seulement `[APP] API 0.7.5 sur le port 3001`. Les deux images se reconstruisent ; aucune modification des Dockerfile, du compose, de `backup.sh` ni du `.env` ; `--no-cache` inutile. Contrôle : bas du menu `v0.7.5` ; note de la 0.7.5 à la connexion (deux lignes pour tous, trois pour l'administrateur) ; « Changer de lieu » montre « Vos lieux récents » pour `agent.ac` ; un mauvais mot de passe puis une adresse corrigée efface le bandeau ; journal d'audit : « Non » au lieu de `0`, plus de ligne vide. Retour arrière vers la 0.7.4 sans restaurer la base.

### 0.7.4 (29/10/2026)

Noms du lieu et de la catégorie dans le détail du journal d'audit (DV-50). Mise à jour par la section 3, sans migration : `sudo docker logs gmao-api --tail 30` montre seulement `[APP] API 0.7.4 sur le port 3001`. Les deux images se reconstruisent (code du serveur et `frontend/dist/` changés ; `docker compose build`, une à deux minutes) ; aucune modification des Dockerfile, du compose, de `backup.sh` ni du `.env` ; `--no-cache` inutile. Contrôle : bas du menu `v0.7.4` ; l'administrateur voit la note de la 0.7.4 (une ligne) ; aucune fenêtre de nouveautés pour `agent.ac` ni `responsable.ac` ; dans Administration, Journal d'audit, la ligne « Demande déposée » de `AC-DI-2026-00004` dépliée montre « Lieu » et « Catégorie » par leur code et leur nom, l'identifiant entre parenthèses. Retour arrière vers la 0.7.3 sans restaurer la base.

### 0.7.3 (29/10/2026)

Correctif de sécurité des dépendances du serveur (E-24, E-30), sans changement fonctionnel. Mise à jour par la section 3, sans migration : `sudo docker logs gmao-api --tail 30` montre seulement `[APP] API 0.7.3 sur le port 3001`. L'image du serveur se reconstruit avec le nouveau verrou (`docker compose build`, une à deux minutes) ; aucune modification des Dockerfile, du compose, de `backup.sh` ni du `.env` ; `frontend/dist/` identique à la 0.7.2 ; `--no-cache` inutile. Peut s'installer directement sur la 0.7.1 : la 0.7.2 n'apporte rien de plus à l'écran. Contrôle : bas du menu `v0.7.3` ; l'administrateur voit la note de la 0.7.3 (correctif de sécurité), et aussi celle de la 0.7.2 s'il ne l'a pas encore lue ; aucune fenêtre de nouveautés pour `agent.ac` ni `responsable.ac`. Retour arrière vers la 0.7.1 ou la 0.7.2 sans restaurer la base.

### 0.7.2 (29/10/2026)

Version sans changement fonctionnel (dépôt public GitHub). Mise à jour par la section 3, sans migration : `sudo docker logs gmao-api --tail 30` montre seulement `[APP] API 0.7.2 sur le port 3001`. Aucune modification des Dockerfile, du compose, de `backup.sh` ni du `.env` ; `frontend/dist/` identique à la 0.7.1 ; `--no-cache` inutile. Contrôle : bas du menu `v0.7.2` ; l'administrateur voit une note d'une ligne (code publié sous licence libre) ; aucune fenêtre de nouveautés pour `agent.ac` ni `responsable.ac`. Retour arrière vers la 0.7.1 sans restaurer la base. Depuis la 0.7.2, la copie de ce fichier dans l'archive et dans le dépôt GitHub utilise des valeurs d'exemple (`192.0.2.10`, 18443, 18080, `/volume1/docker/monapp`, compte `admin`) ; les valeurs réelles sont dans ce fichier du projet et dans les messages de livraison.

### 0.7.1 (28/10/2026)

Correctif de la recette de la 0.7.0 (DV-04). Mise à jour par la section 3, sans migration : `sudo docker logs gmao-api --tail 30` montre seulement `[APP] API 0.7.1 sur le port 3001`. Aucune modification des Dockerfile, du compose ni du `.env` ; `--no-cache` inutile. Contrôle : note de la 0.7.1 à la connexion (une ligne pour tous, deux pour le responsable) ; dans « Nouvelle demande », sans changer le lieu proposé, « Brouillon enregistré à … » s'affiche sous le bouton d'envoi dès qu'on tape la description ; « En savoir plus » commence par « Responsable du traitement : » et le nom de l'entité. Retour arrière vers la 0.7.0 sans restaurer la base.

### 0.7.0 (28/10/2026)

Étape 7 du planning. Mise à jour par la section 3. Migration `006_demandes_formulaire` appliquée seule au premier démarrage de `gmao-api` : tables `demande_suiveurs`, `brouillons`, `questions_categorie`, `demande_reponses` et cinq colonnes de `demandes` ; puis trois questions livrées par entité active. Contrôle par `sudo docker logs gmao-api --tail 30`, qui montre `[DB] Migration 006_demandes_formulaire appliquée` puis `[APP] API 0.7.0 sur le port 3001`. Aucune modification des Dockerfile, du compose ni du `.env` ; `--no-cache` inutile. Contrôle : note de la 0.7.0 à la connexion (trois lignes pour tous, cinq pour le responsable) ; formulaire avec la case « Danger », les demandes ouvertes du même bâtiment et « Moi aussi », les questions de la catégorie, « Pour quelqu'un d'autre ? », « Une date ou un moment à respecter ? », le brouillon repris, la mention et « En savoir plus » ; questions dans Catégories et délais ; groupe « Protection des données » dans Réglages de l'entité ; messages d'erreur dans un rouge plus foncé. À régler après la mise à jour par chaque responsable : téléphone d'urgence et contact du DPO de son entité. Retour arrière vers la 0.5.2 : réinstaller la 0.5.2 par la section 3, puis restaurer la sauvegarde de la base prise par `backup.sh` juste avant la mise à jour (`docs/fr/EXPLOITATION.md`, Restauration) ; les demandes déposées sous la 0.7.0 seraient perdues.

### 0.5.2 (27/10/2026)

Correctif de la recette du 27/10/2026 (DV-04). Mise à jour par la section 3, sans migration : `sudo docker logs gmao-api --tail 30` montre seulement `[APP] API 0.5.2 sur le port 3001`. Aucune modification des Dockerfile, du compose ni du `.env` ; `--no-cache` inutile. Contrôle : note de la 0.5.2 à la connexion (deux lignes, pour tous) ; après l'envoi d'une demande sur téléphone, un espace entre « Mes demandes » et « Faire une autre demande » ; sur un iPhone, toucher la recherche d'un lieu ou la description n'agrandit plus la page, et le zoom à deux doigts marche encore ; adresse e-mail vide : « Ce champ est obligatoire » seul ; adresse mal formée : « Adresse e-mail non valide ». Retour arrière vers la 0.5.1 sans restaurer la base.

### 0.5.1 (26/10/2026)

Correctif de la recette du 26/10/2026 (DV-04). Mise à jour par la section 3, sans migration : `sudo docker logs gmao-api --tail 30` montre seulement `[APP] API 0.5.1 sur le port 3001`. Aucune modification des Dockerfile, du compose ni du `.env` ; `--no-cache` inutile. Contrôle : note de la 0.5.1 à la connexion (deux lignes, pour tous) ; dans « Changer de lieu », la liste des bâtiments s'ouvre et se referme par « Parcourir la liste des bâtiments » et par « Masquer la liste » ; « Mes demandes » sans bouton « Nouvelle demande » dans la page ; « Ce champ est obligatoire » sous un champ obligatoire fait seulement d'espaces (valeur de liste, description d'une demande, motif de désactivation) ; contrôle 5 de la 0.5.0 sur iPhone et Samsung en néerlandais. Retour arrière vers la 0.5.0 sans restaurer la base.

### 0.5.0 (26/10/2026)

Mise à jour par la section 3. Migration `005_demandes` appliquée seule au premier démarrage de `gmao-api` : tables `sequences` (compteurs des numéros) et `demandes`, colonne `lieu_habituel_id` des comptes, puis retrait des espaces de début et de fin des libellés, noms, codes et adresses déjà en base. Contrôle par `sudo docker logs gmao-api --tail 30`, qui montre `[DB] Espaces retirés sur N fiche(s), voir le journal d'audit (systeme.espaces)` (seulement s'il y en avait), `[DB] Migration 005_demandes appliquée` puis `[APP] API 0.5.0 sur le port 3001`. Une ligne `[DB] Espaces non retirés : …` signale une valeur laissée telle quelle (code en conflit ou libellé qui deviendrait vide), à corriger à l'écran. Aucune modification des Dockerfile, du compose ni du `.env` ; `--no-cache` inutile. Contrôle : accueil de `agent.ac` avec « Nouvelle demande » et « Mes demandes » ; dépôt d'une demande en moins d'une minute, numéro `AC-DI-2026-00001` ; « Mes demandes » ; « Demandes de l'entité » de `gestionnaire.ac` (la demande y est) et de `responsable.cpas` (vide) ; bloc Numérotation des demandes dans Réglages de l'entité ; recherche d'un lieu sans accent ; journal d'audit (« Demande d'intervention déposée », « Espaces en trop retirés »). Retour arrière vers la 0.4.1 sans restaurer la base.

### 0.4.1 (23/10/2026)

Mise à jour par la section 3, sans migration : `sudo docker logs gmao-api --tail 30` montre seulement `[APP] API 0.4.1 sur le port 3001`. Aucune modification des Dockerfile, du compose ni du `.env` ; `--no-cache` inutile. Contrôle : note de la 0.4.1 à la connexion d'un compte responsable (aucune fenêtre pour un demandeur, qui n'a pas de ligne), simulateur avec le délai sous l'heure à 1280 px et sur téléphone, mention « Modifié le … par … » ou « Valeur livrée » sur une catégorie, une priorité, un jour de l'horaire, un congé et une fermeture, journal d'audit d'une modification limité aux champs changés. Les fiches modifiées sous la 0.4.0 affichent « Modifié le … par … » avec l'auteur et la date déjà en base. Retour arrière vers la 0.4.0 sans restaurer la base.

### 0.4.0 (22/10/2026)

Mise à jour par la section 3. Migration `004_referentiel_demandes` appliquée seule au premier démarrage de `gmao-api` (tables `categories`, `priorites`, `horaires`, `jours_non_ouvres`) ; contrôle par `sudo docker logs gmao-api --tail 30`, qui montre `[DB] Migration 004_referentiel_demandes appliquée` puis `[APP] API 0.4.0 sur le port 3001`. Au même démarrage, chaque entité active reçoit l'arbre des catégories, les priorités, l'horaire (choisi par le code `AC` ou `CPAS`) et les congés livrés. Aucune modification des Dockerfile, du compose ni du `.env` ; `--no-cache` inutile. Contrôle : note de la 0.4.0 à la connexion, écran Réglages du service, Catégories et délais avec un compte responsable, vendredi de l'AC jusqu'à 12:00 et du CPAS jusqu'à 16:30, simulateur, rubrique « Délais des demandes » de l'aide. Retour arrière possible vers la 0.3.1 sans restaurer la base.

### 0.3.1 (22/10/2026)

Mise à jour par la section 3, sans migration : `sudo docker logs gmao-api --tail 30` montre seulement `[APP] API 0.3.1 sur le port 3001`. Aucune modification des Dockerfile, du compose ni du `.env`. Contrôle : note de la 0.3.1 à la connexion, question de l'appareil photo (Android et iPhone) dans Aide, Questions fréquentes, réponse de l'assistant à « appareil photo Samsung ». Retour arrière vers la 0.3.0 sans restaurer la base.

### 0.3.0 (22/10/2026)

Installée et recettée le 22/10/2026. Mise à jour par la section 3. Migration `003_parametres` appliquée seule au démarrage de `gmao-api` (table `parametres_entite`, colonne `entite_id` du journal, colonne `version_vue` des comptes) ; contrôle par `sudo docker logs gmao-api --tail 30`, qui montre `[DB] Migration 003_parametres appliquée`. Aucune modification des Dockerfile, du compose ni du `.env` ; `--no-cache` inutile. Les comptes existants verront la note de la 0.3.0 à leur prochaine connexion. Contrôle : note de version à la connexion, nom du pouvoir local corrigé dans Administration, Paramètres, module Patrimoine éteint puis rallumé, journal d'audit, Réglages de l'entité et Aide, Contact, question de FAQ sur l'iPhone. Retour arrière possible vers la 0.2.0 sans restaurer la base : la 0.2.0 ignore la table et les colonnes ajoutées (essayé dans le bac à sable).

### 0.2.0 (21/10/2026)

Mise à jour par la section 3. Migration `002_lieux` appliquée seule au démarrage de `gmao-api` (tables `listes_valeurs` et `lieux`) ; contrôle par `sudo docker logs gmao-api --tail 30`, qui montre `[DB] Migration 002_lieux appliquée`. Les types de lieux livrés sont créés pour chaque entité. Ensuite, section 5 pour charger les lieux de démonstration, puis dépôt des photos à l'écran. Aucune modification des Dockerfile, du compose ni du `.env`. Contrôle : écran Patrimoine, arbre de l'AC invisible depuis le CPAS, photo d'un lieu, écran Listes de valeurs du responsable. Installée et recettée le 22/10/2026.

### 0.1.1 (15/10/2026)

Mise à jour par la section 3, sans migration. Contrôle : écran Utilisateurs et rôles sans colonne coupée, colonne Actions fixée à droite, panneau Rôles avec l'accès à l'administration, une seule colonne sur téléphone. Port HTTPS de NIXUS : 18443. Installée le 15/10/2026 ; capture de validation attendue.

### 0.1.0 (15/10/2026)

Première installation (section 7). Aucune migration de données (base neuve). Contrôle : assistant d'installation, création de la seconde entité, comptes de démonstration, changement d'entité active. Installée le 15/10/2026.
