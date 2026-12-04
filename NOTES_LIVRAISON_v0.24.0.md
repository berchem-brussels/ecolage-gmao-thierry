# Notes de livraison 0.24.0

03/12/2026 · GMAO communale · Étape 20 : application installable, « Ma journée » sans réseau, actions envoyées au retour du réseau, icône de l'application

## Périmètre

Étape 20 du planning, en quatre points avec un « go » chacun. Cadence accélérée (DV-215) : la 0.24.0 part sur GitHub et sur NIXUS **avec la 0.23.0**, livrée en archive seulement le 01/12/2026.

**Dernière version installée sur NIXUS : 0.22.1.** La 0.24.0 s'installe directement dessus, sans passer par la 0.23.0 (règle de Renaud, DV-217) : les migrations `021_etape19` (0.23.0) et `022_etape20` (0.24.0) s'appliquent au même démarrage ; le changement de `nginx.conf` de la 0.23.0 (11 Mo) et celui de la 0.24.0 (service worker) sont dans l'image `gmao-web` reconstruite. Essai fait le 03/12/2026 en conteneurs, avec les images du `docker-compose.yml` (section « Essai d'installation directe » plus bas).

Ce qui arrive pour les utilisateurs (0.23.0 et 0.24.0) :

- **0.23.0** (rappel, détail dans `NOTES_LIVRAISON_v0.23.0.md`) : compte rendu de l'ouvrier, mise en attente motivée, autre problème signalé sur place, répartition par le chef d'équipe, signature du responsable du local, ce que voit le demandeur ; nginx à 11 Mo sur quatre routes de dépôt.
- **Application installable** (ERG-10) : « Installer » ou « Ajouter à l'écran d'accueil » depuis le navigateur ; nom et couleur des paramètres ; icône livrée, ou déposée par l'administrateur (Paramètres, Identité et affichage, « Icône de l'application »).
- **Sans réseau** (OUV-07) : l'application s'ouvre ; un bandeau « Pas de réseau » le dit. L'ouvrier retrouve « Ma journée » (« Aujourd'hui » et « En retard ») et les fiches de ses tâches ouvertes, telles qu'au dernier passage avec du réseau ; il démarre, met en pause, termine, prend ses photos, écrit le compte rendu, met en attente, fait signer. Chaque geste est gardé avec son heure.
- **Au retour du réseau** : les actions partent seules, une à une, dans l'ordre ; le serveur note l'heure du geste (jusqu'à 72 heures en arrière) et ne joue jamais deux fois la même action. Un bandeau dit combien attendent ; une action refusée montre la raison du serveur et se retire. Se déconnecter avec des actions non envoyées : avertissement avec leur nombre.
- **Données sur le téléphone** (SEC-06) : la journée et les fiches ouvertes seulement, pour qui réalise des interventions ; effacées à la déconnexion, à la connexion d'une autre personne, au retrait du droit et au premier lancement d'un autre jour (sauf les actions à envoyer).
- Migration `022_etape20` (table des actions reçues des téléphones, gardées 7 jours) ; un outil MCP (199, `reset_icone`) ; une route de plus hors MCP (E-17, seize) ; manifeste servi hors enveloppe (E-61) ; aucune dépendance ni permission nouvelle.
- Aide (« Ma journée » : deux procédures et deux questions ; Paramètres : « Changer l'icône de l'application », capture nouvelle), assistant (deux intentions), `mobile:check` (mode avion, bandeau « À envoyer »), `recette.sh` (contrôle 2b), documentation, note de version (cinq lignes).
- Tests : serveur 834/834, interface 532 (+1 sauté) ; preuves d'échec dans `docs/fr/SECURITE.md`, section 0.24.0.
- Défaut existant depuis la 0.21.5, trouvé par `mobile:check` et corrigé : un nom de compte long (« Démo Responsable du service technique… ») élargissait l'en-tête à 1280 px ; il est coupé, nom complet en infobulle.
- `mobile:check` complet : aucun défaut, 79 écrans, 8 appareils (Chromium et WebKit), FR et NL.

## À savoir avant la démonstration : le certificat

Chrome, Edge et Brave refusent le travail sans réseau (service worker) sur un site dont le certificat n'est pas reconnu, même après avoir accepté l'avertissement. C'est le cas de NIXUS (certificat auto-signé) : sans rien faire, tout le reste marche, mais « Ma journée » ne s'ouvre pas sans réseau et l'installation sur l'écran d'accueil reste un simple raccourci. Essayé le 03/12/2026 dans Chromium contre nginx : certificat non reconnu, refusé ; certificat reconnu, « Ma journée » rouverte en mode avion.

Pour la démonstration sur le PC de Thierry, on fait reconnaître le certificat de NIXUS par ce PC seulement (commandes ci-dessous, sections « Certificat »). Pour des téléphones, il faudra un certificat signé par une autorité reconnue (production, à voir avec Renaud). Safari sur iPhone n'a pas été essayé.

## Commandes de mise à jour

Depuis la 0.22.1. Une commande à la fois ; on attend le résultat avant la suivante. **Avec deux migrations, sans relance de `demo.js`** : le mot de passe de démonstration du 19/11/2026 reste valable.

Avant de commencer (retour arrière éventuel) : aucun ouvrier n'utilise encore le travail sans réseau, rien à faire.

**Dans le cmd du PC** (invite `C:\Users\…>`, jamais dans la session SSH du NAS). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_24_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_24_0.tar.gz 100% …` (environ 15 Mo).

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
sudo mv /tmp/gmao-v0_24_0.tar.gz .
```

Attendu : demande du mot de passe, puis aucune sortie.

```
ls -l gmao-v0_24_0.tar.gz
```

Attendu : le fichier listé avec la taille donnée dans le message de livraison. Sinon, s'arrêter : rien n'a été modifié.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.22.1",`. Une autre version : s'arrêter et coller la ligne dans la conversation.

```
sudo bash backup.sh
```

Attendu : `[gmao] … : sauvegarde terminée (…), N sauvegardes de la base conservées.` Noter l'heure : c'est la sauvegarde du retour arrière.

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_24_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.24.0.md frontend/service-worker/sw-retrait.js
```

Attendu : les deux chemins affichés, sans « No such file ».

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

Attendu : `[DB] Migration 021_etape19 appliquée`, `[DB] Migration 022_etape20 appliquée`, puis `[APP] API 0.24.0 sur le port 3001`. Coller les lignes dans la conversation.

```
sudo docker compose ps
```

Attendu : `gmao-api` et `gmao-web` en `Up (healthy)`. `gmao-web` en `health: starting` : attendre une minute et relancer cette commande.

```
sudo bash recette.sh
```

Attendu : saisie visible du mot de passe commun de démonstration, « Mot de passe reçu : N caractère(s). », dix lignes `OK` (contrôle 2b : service worker de la version 0.24.0 servi sans cache ; contrôle 4 : version 0.24.0 ; contrôle 5 : `022_etape20`, 16 tables sur 16, 11 colonnes sur 11 ; contrôle 6 : manifeste et icône servis), puis `BILAN : 10 contrôle(s) OK, 0 en échec.` Coller toute la sortie dans la conversation.

### Certificat, côté NAS (une fois)

```
sudo docker exec gmao-web openssl x509 -in /etc/nginx/ssl/app.crt -noout -subject -ext subjectAltName
```

Attendu : `subject=CN=192.0.2.10`, puis sous `X509v3 Subject Alternative Name:` la ligne `IP Address:192.0.2.10`. Une autre adresse : s'arrêter, le certificat ne vaudrait pas pour l'adresse de l'application.

```
sudo docker cp gmao-web:/etc/nginx/ssl/app.crt /tmp/nixus.crt
```

Attendu : `Successfully copied …` ou aucune sortie.

```
sudo chmod 644 /tmp/nixus.crt
```

Attendu : aucune sortie. Seul le certificat public est copié, jamais la clé (`app.key`).

```
exit
```

Attendu : retour à l'invite `C:\Users\…>` du cmd.

### Certificat, côté PC (une fois, sur le PC de démonstration seulement)

**Dans le cmd du PC** :

```
scp -O admin@192.0.2.10:/tmp/nixus.crt C:\gmao\nixus.crt
```

Attendu : demande du mot de passe, puis `nixus.crt 100% …` (environ 1 Ko).

```
certutil -user -addstore Root C:\gmao\nixus.crt
```

Attendu : une fenêtre Windows « Avertissement de sécurité » demande d'installer le certificat pour `192.0.2.10` : répondre **Oui** ; puis `CertUtil: -addstore La commande s'est terminée correctement.` Pour le compte Windows de Thierry seulement ; rien n'est changé pour les autres comptes. Pour le retirer plus tard : `certutil -user -delstore Root 192.0.2.10`.

Puis fermer **toutes** les fenêtres du navigateur et le rouvrir sur `https://192.0.2.10:18443` : plus d'avertissement de certificat, cadenas normal. Non essayé sur un poste Windows (l'effet d'un certificat reconnu a été essayé dans Chromium).

## Essai d'installation directe sur la 0.22.1 (DV-217)

Fait le 03/12/2026 dans le bac à sable de Claude, Docker 29.9.3, images du `docker-compose.yml` (nginx 1.27.5, Node 20.19.5) :

1. Archive 0.22.1 installée, base de démonstration à deux entités (AC, CPAS) : `recette.sh` de la 0.22.1, 9/9.
2. `backup.sh`, puis la 0.24.0 posée par les commandes ci-dessus : `[DB] Migration 021_etape19 appliquée`, `[DB] Migration 022_etape20 appliquée`, `[APP] API 0.24.0` ; `recette.sh` 10/10.
3. Chromium au travers de nginx en HTTPS : certificat non reconnu, service worker refusé ; certificat reconnu, « Ma journée » rouverte en mode avion avec le bandeau. Une même action envoyée deux fois au travers de nginx : jouée une fois, la seconde réponse marquée rejouée.
4. Retour arrière vers la 0.22.1 : démarre sur la base migrée (contrôle 5 de son `recette.sh` en échec, seul) ; un navigateur passé par la 0.24.0 gardait son interface en cache, ouverte sans réseau (défaut trouvé à l'essai, corrigé par `sw-retrait.js`, ci-dessous) ; avec `sw-retrait.js` : plus de service worker, ni cache, ni données sur l'appareil, rien ne s'ouvre sans réseau ; base restaurée depuis la sauvegarde de l'étape 2 : `recette.sh` de la 0.22.1, 9/9.

Les commandes de cette note ont été jouées dans cet ordre sur ce bac à sable, avec ses propres adresse, port et dossier ; `certutil` n'a pas été joué (pas de Windows).

## Retour arrière

Vers la 0.22.1, avec la sauvegarde prise plus haut :

1. Demander aux ouvriers qui ont utilisé la 0.24.0 d'ouvrir l'application avec du réseau (leurs actions en attente partent) ; celles qui restent sur un appareil seront perdues.
2. Mêmes commandes que la mise à jour avec `gmao-v0_22_1.tar.gz` jusqu'à `sudo tar xzf gmao-v0_22_1.tar.gz --strip-components=1` compris ; puis, **avant** `sudo docker compose build` :

```
sudo tar xzf gmao-v0_24_0.tar.gz --strip-components=1 gmao/frontend/service-worker/sw-retrait.js
```

Attendu : aucune sortie.

```
sudo cp frontend/service-worker/sw-retrait.js frontend/dist/sw.js
```

Attendu : aucune sortie. Ensuite `sudo docker compose build`, `sudo docker compose up -d`.

3. Base : restaurer la sauvegarde prise avant la mise à jour (`docs/fr/EXPLOITATION.md`, Restauration : quatre commandes). Sans restauration, la 0.22.1 tourne sur la base migrée mais son `recette.sh` signale le contrôle 5 ; comptes rendus, attentes, signatures restent en base, invisibles.

## Liste de contrôle à l'écran (recette courte)

À l'adresse `https://192.0.2.10:18443`, recharger avec Ctrl+F5. C : fait par Claude dans Chrome ; T : fait par Thierry sur son PC (certificat reconnu). Avant le contrôle 3, `responsable.ac` coche « Signature exigée » sur la catégorie « Éclairage » (Catégories et délais).

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés | C | Bas du menu `v0.24.0` ; `agent.ac` : notes 0.24.0 et 0.23.0, une ligne chacune ; `ouvrier.ac` : trois lignes 0.24.0 ; `admin` : la ligne de l'icône ; FR et NL |
| 2 | Compte rendu et attente (0.23.0) | C | `ouvrier.ac`, une tâche du jour : « Écrire le compte rendu », puis « Mettre en attente » (motif) : la demande passe « En attente » ; `responsable.ac` lit le compte rendu et l'attente sous la tâche, « Lever l'attente » ; `agent.ac` ne voit ni le compte rendu ni la précision |
| 3 | Signature, demandeur, répartition (0.23.0) | C | `ouvrier.ac`, tâche d'éclairage : « Terminer » ouvre « Faire signer » ; nom fictif et trait ; terminée ; `responsable.ac` voit le nom et l'image, `agent.ac` non, mais lit « Intervenant » ; `chef-equipe.ac` : « Répartir » une tâche vers `ouvrier-2.ac` ; « Signaler un autre problème » crée une demande « À qualifier » |
| 4 | Fichier trop lourd (0.23.0) | C | `agent.ac`, une demande envoyée : « Compléter ma demande », un PDF de 2 Mo : refus par l'application, dans son message (plus d'erreur brute de nginx) |
| 5 | Installable, icône | C | `https://192.0.2.10:18443/api/manifest.webmanifest` : nom, `standalone`, trois icônes ; `admin`, Paramètres, Identité et affichage : « Icône de l'application » avec l'icône livrée |
| 6 | Sans réseau | T | Certificat reconnu. `ouvrier.ac`, « Ma journée » ouverte une fois avec du réseau ; touche F12, onglet « Réseau », « Hors connexion » ; F5 : bandeau « Pas de réseau », journée « gardée sur cet appareil à HH:MM » ; ouvrir une tâche, « Démarrer » : étiquette « À envoyer », bandeau « 1 action… » ; repasser « Sans limitation » : le bandeau disparaît en moins de 30 s ; `responsable.ac` voit la tâche démarrée à l'heure du geste |

Les contrôles 1 à 5 se font sans le certificat ; le 6 en a besoin (sinon : « Ce site est inaccessible » au rechargement sans réseau).

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.24.0 dans les deux `package.json` et `package-lock.json` ; note de version (cinq lignes) |
| Tests | Serveur 834/834, interface 532 (+1 sauté) ; preuves d'échec (49 retraits) |
| Sécurité | `docs/fr/SECURITE.md`, section 0.24.0 ; réponse gardée liée à la personne ; données de l'appareil effacées à la déconnexion |
| RGPD | Registre complété (`docs/fonctionnel/interventions.md`) |
| Bilinguisme | Textes nouveaux en FR et en NL ; page « Hors connexion » en FR et en NL |
| Accessibilité | `npm run a11y` 0 erreur ; bandeau « Pas de réseau » annoncé (`role="status"`), bandeau « À envoyer » en alerte d'Ant Design |
| Smartphone (12.7) | Manifeste et service worker écrits à la main, sans dépendance ; nom et icône issus des paramètres |
| API et MCP | 199 outils ; E-17 étendu (seize routes) ; E-61 (manifeste hors enveloppe) |
| Déploiement | Commandes ci-dessus, depuis la 0.22.1 ; essai d'installation directe et de retour arrière en conteneurs ; aucune valeur réelle de l'hébergement dans l'archive |

## Questions RGPD

- **Données sur le téléphone** : la journée de l'ouvrier contient le nom des demandeurs de ses tâches, leur téléphone s'ils l'ont donné et l'accès des lieux. Gardées sur l'appareil, sous la session de l'ouvrier, effacées à la déconnexion et chaque jour. Un téléphone partagé doit être déconnecté en fin de journée (consigne de l'aide). Durée et appareils (professionnels ou personnels) : à fixer avec le DPO.
- **Actions reçues des téléphones** : réponse gardée 7 jours par le serveur, pour ne jamais jouer deux fois la même action ; rien de plus que ce que l'ouvrier a déjà reçu.
- **Heure du geste** : l'heure notée est celle du téléphone de l'ouvrier, contrôlée (72 heures au plus, jamais avant le début) ; l'heure d'arrivée reste au journal d'audit.

## Simulé ou incomplet

- Safari sur un iPhone réel : non essayé (WebKit de Playwright sous Linux seulement : « Ma journée » en mode avion et bandeau « À envoyer » sans défaut).
- `certutil` sur Windows : non joué ; l'effet d'un certificat reconnu a été essayé dans Chromium (empreinte admise).
- Signature sans réseau : tests de l'écran seulement.
- Images sans réseau (photo du lieu, pièces jointes, photos déjà envoyées) : non gardées, cassées sans réseau.
- Sans réseau, les boutons « + », loupe et cloche de l'en-tête ramènent à « Ma journée ».
- Les passages de la demande causés par une action envoyée plus tard gardent l'heure d'arrivée (historique de la demande) ; les heures de la tâche sont celles du geste.
