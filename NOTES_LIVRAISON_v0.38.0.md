# Notes de livraison 0.38.0

30/12/2026 · GMAO communale · Importer ses listes, scanner un local ou un équipement

## Périmètre

Étape 32 du planning, seule (DV-265), en quatre points avec un « go » chacun (DV-266 à DV-269).

Ce qui change pour les utilisateurs :

- **Importer** : douze listes se remplissent depuis un fichier Excel ou CSV : lieux, équipements, salles, matériel, prestataires, compteurs, relevés, contrôles, plans préventifs, équipes ; pour l'administrateur, services et rattachement des agents. Une simulation montre d'abord ce qui sera créé et refusé. Rejouer un fichier ne crée pas de doublon.
- **Codes QR** : scanner une étiquette avec le téléphone ouvre une demande au lieu déjà rempli ; pour un ouvrier ou un gestionnaire, celle d'un équipement ouvre sa fiche.
- **Étiquettes QR** : écran d'impression, trois tailles, bilingue.
- **Utilisateurs et rôles** : l'administrateur règle le lieu de travail habituel d'une personne.
- **Temps travaillé** : le même nombre de minutes pendant la tâche et après.

Technique : **aucune migration** ; cinq outils MCP nouveaux (345), E-17 à soixante-quatre routes ; aucune dépendance nouvelle ; `nginx.conf` modifié (5 Mo pour un import) ; Dockerfile, `docker-compose.yml` et `recette.sh` inchangés.

**Dernière version installée sur NIXUS : 0.37.1** (30/12/2026). La 0.38.0 s'installe dessus ; les deux images se reconstruisent.

## Commandes de mise à jour

Une commande à la fois ; on attend le résultat avant la suivante.

**Dans le cmd du PC** (invite `C:\Users\…>`). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_38_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_38_0.tar.gz 100% …` (environ 25 Mo).

```
ssh admin@192.0.2.10
```

Attendu : l'invite `admin@nas:~$`.

**Dans la session SSH du NAS** :

```
export PATH=$PATH:/usr/local/bin:/usr/local/sbin
```

Attendu : aucune sortie (rend `docker` trouvable dans la session).

```
cd /volume1/docker/monapp
```

Attendu : aucune sortie.

```
sudo mv /tmp/gmao-v0_38_0.tar.gz .
```

Attendu : aucune sortie.

```
ls -l gmao-v0_38_0.tar.gz
```

Attendu : la taille donnée dans le message de livraison.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.37.1",`.

```
sudo bash backup.sh
```

Attendu : `sauvegarde terminée`. Noter le nom du fichier (`gmao-AAAAMMJJ-HHMM.db`).

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_38_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.38.0.md
```

Attendu : le nom du fichier.

```
sudo env PATH=$PATH docker compose build
```

Attendu : `gmao-api` et `gmao-web` construites, sans erreur.

```
sudo env PATH=$PATH docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Started`.

```
sudo env PATH=$PATH docker logs gmao-api --tail 30
```

Attendu : `[APP] API 0.38.0 sur le port 3001`.

```
sudo env PATH=$PATH docker compose ps
```

Attendu : les deux conteneurs en `Up (healthy)`. `health: starting` : attendre une minute et relancer.

```
sudo bash recette.sh
```

Attendu : mot de passe commun visible, dix lignes `OK` (contrôle 4 : version 0.38.0 ; contrôle 5 : `039_compteurs, 69 table(s) sur 69, 44 colonne(s) nouvelle(s) sur 44`), `BILAN : 10 contrôle(s) OK, 0 en échec.` Juste après `up -d`, 6/10 possible (`gmao-web` encore « starting ») : attendre une minute et relancer.

```
exit
```

Attendu : retour au cmd.

## Retour arrière

Vers la 0.37.1 : mêmes commandes avec `gmao-v0_37_1.tar.gz`, sans restaurer la base. Ce qui a été importé reste, comme si on l'avait encodé à la main ; pour l'enlever, restaurer la sauvegarde notée plus haut (`APRES-DEPLOIEMENT.md`, section 4).

## Liste de contrôle à l'écran (recette courte)

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Version | C | `gestionnaire.ac` : `v0.38.0` en bas du menu ; « Importer » et « Étiquettes QR » sous « Patrimoine et réglages » |
| 2 | Import | C | `gestionnaire.ac`, Importer, Lieux : télécharger le modèle, le choisir tel quel, « Simuler » : lignes « À créer », rien d'enregistré. Ne pas importer les exemples |
| 3 | Vrai fichier | C | Quelques lignes d'un vrai fichier de bâtiments, sans nom de personne : simuler et lire les refus |
| 4 | Étiquettes | C | `gestionnaire.ac`, Étiquettes QR : l'adresse affichée est celle de l'installation ; « Imprimer » montre une page A4 sans menu |
| 5 | Scan | C | Vrai téléphone sur le même réseau : scanner une étiquette à l'écran ; `agent.ac` arrive sur la demande remplie, `ouvrier.ac` sur la fiche de l'équipement |
| 6 | Lieu habituel | C | Administrateur, Utilisateurs et rôles, `lecteur.ac`, « Rôles » : chercher un lieu, enregistrer, rouvrir |

**Ne coller aucune étiquette imprimée depuis cette installation.**

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.38.0 dans les deux `package.json` et `package-lock.json` ; note de version (cinq lignes) |
| Tests | Voir le message de livraison et `ETAT.md`, section 2 |
| Sécurité | Premier dépôt de fichiers Excel lus par l'application, jugés avant lecture (`docs/fr/SECURITE.md`, section 0.38.0) |
| RGPD | Fichier importé jamais gardé ; code QR sans nom ni donnée |
| Bilinguisme | Écrans, aide, modèles Excel, refus et étiquettes en FR et NL |
| Accessibilité | `npm run a11y` 0 erreur |
| Dépendances | Aucune nouvelle |
| API et MCP | 345 outils ; E-17 à soixante-quatre routes |
| Déploiement | Commandes ci-dessus, depuis la 0.37.1, sans migration ; aucune valeur réelle de l'hébergement dans l'archive |

## Simulé ou incomplet

- Imports essayés sur des fichiers fictifs seulement ; aucun export réel de 3P.
- Codes QR vérifiés en décodant le PDF imprimé ; ni papier, ni vrai téléphone, ni connexion Microsoft après un scan.
- Après un import, à régler à l'écran : horaires des salles et des équipes, suppléants des valideurs, points à mesurer des plans, contrôles déjà passés.
- Les autres points de `NOTES_LIVRAISON_v0.37.0.md`, « Simulé ou incomplet », restent vrais.
