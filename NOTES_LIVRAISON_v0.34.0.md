# Notes de livraison 0.34.0

16/12/2026 · GMAO communale · « Voir comme »

## Périmètre

Fonction demandée par Thierry à la recette de la 0.33.0 (DV-234) : selon la hiérarchie Responsable → Gestionnaire technique → Chef d'équipe → Ouvrier, chaque rôle voit l'écran d'une personne du rôle juste en dessous, en lecture seule. Fonction nouvelle, donc 0.34.0 au lieu de 0.33.2 ; l'étape 27 passe en 0.35.0 (DV-235). Trois points, un « go » chacun (DV-236).

Ce qui change pour les utilisateurs :

- **« Voir comme… »** dans le menu du compte (clic sur son nom), pour le responsable, le gestionnaire technique et le chef d'équipe : on choisit une personne du rôle juste en dessous, dans l'entité active (le chef : un ouvrier de ses équipes), puis « Voir son écran ».
- **Pendant la vue** : bande jaune « Vous voyez l'écran de … (rôle), en lecture seule. » avec « Revenir » ; les écrans de la personne tels qu'elle les voit, avec ses seuls droits de ce rôle ; rien ne peut être modifié (le message le dit) ; ni nouvelle demande dans l'en-tête, ni « Signaler », ni cloche, ni nouveautés ; le menu du compte ne garde que « Revenir à mon écran » et « Se déconnecter ».
- **Journal** : début, fin, arrêt d'office et écrans consultés, au nom de la personne qui regarde.
- **Notes de version** : un guillemet ne reste plus seul en bout de ligne (défaut mineur de la recette de la 0.33.1).

Technique : **migration `032_voir_comme`** (trois colonnes de la table des sessions) ; aucun outil MCP nouveau (277), E-17 à quarante-six routes ; aucune dépendance nouvelle ; `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés.

**Dernière version installée sur NIXUS : 0.33.1** (16/12/2026). La 0.34.0 s'installe dessus ; les deux images se reconstruisent ; pas de `demo.js` à rejouer.

## Commandes de mise à jour

Une commande à la fois ; on attend le résultat avant la suivante.

**Dans le cmd du PC** (invite `C:\Users\…>`). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_34_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_34_0.tar.gz 100% …` (environ 22 Mo).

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
sudo mv /tmp/gmao-v0_34_0.tar.gz .
```

Attendu : aucune sortie.

```
ls -l gmao-v0_34_0.tar.gz
```

Attendu : la taille donnée dans le message de livraison.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.33.1",`.

```
sudo bash backup.sh
```

Attendu : `sauvegarde terminée`. Noter le nom du fichier (`gmao-AAAAMMJJ-HHMM.db`).

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_34_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.34.0.md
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

Attendu : `[DB] Migration 032_voir_comme appliquée`, puis `[APP] API 0.34.0 sur le port 3001`.

```
sudo docker compose ps
```

Attendu : les deux conteneurs en `Up (healthy)`. `health: starting` : attendre une minute et relancer.

```
sudo bash recette.sh
```

Attendu : mot de passe commun visible, dix lignes `OK` (contrôle 4 : version 0.34.0 ; contrôle 5 : `032_voir_comme, 48 table(s) sur 48, 43 colonne(s) nouvelle(s) sur 43`), `BILAN : 10 contrôle(s) OK, 0 en échec.`

```
exit
```

Attendu : retour au cmd.

## Retour arrière

Vers la 0.33.1 : mêmes commandes avec `gmao-v0_33_1.tar.gz`. Les trois colonnes ajoutées ne gênent pas la 0.33.1 ; sans restaurer la base, `recette.sh` de la 0.33.1 donne 9 `OK` sur 10 (contrôle 5 : dernière migration `032_voir_comme` au lieu de `031_demo`) ; pour 10 sur 10, restaurer la sauvegarde notée plus haut (`APRES-DEPLOIEMENT.md`, section 4). Une vue en cours se termine avec la session.

## Liste de contrôle à l'écran (recette courte)

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés | C | Bas du menu `v0.34.0` ; `responsable.ac` et `chef-equipe.ac` : une ligne « Voir comme… » chacun ; Aide, Nouveautés, ligne de la 0.33.1 : « Installation de la salle » jamais coupé après le guillemet |
| 2 | Responsable → gestionnaire | C | `responsable.ac`, menu du compte, « Voir comme… » : seuls les gestionnaires techniques de l'AC ; « Voir son écran » : bande jaune avec le nom et « Gestionnaire technique », ses demandes et le tableau de bord du service ; menu du compte réduit à deux lignes ; pas de cloche ni de « Signaler » |
| 3 | Lecture seule | C | Pendant la vue du contrôle 2 : ouvrir une demande et tenter une action (par exemple « Qualifier ») : message « rien ne peut être modifié », rien de changé ; « Revenir » : retour à l'écran du responsable |
| 4 | Chef → ouvrier ; journal | C | `chef-equipe.ac` : seuls les ouvriers de l'équipe « Bâtiment » ; « Ma journée » de l'ouvrier ; « Revenir ». Puis, administrateur, Journal, famille « Vues « Voir comme » » : début, fin et écrans consultés au nom du chef |
| 5 | Téléphone | C | Onglet préparé par Thierry (F12, Ctrl+Maj+M, iPhone SE) : bande et « Revenir » lisibles à 375 px, sans débordement ; fenêtre « Voir comme… » sans débordement |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.34.0 dans les deux `package.json` et `package-lock.json` ; note de version (trois lignes : service technique, chef d'équipe, administrateur) |
| Tests | Voir le message de livraison et `ETAT.md` ; preuves d'échec : 18 retraits (`docs/fr/SECURITE.md`, section 0.34.0) |
| Sécurité | Décision côté serveur ; lecture seule à deux barrières (contrôle d'accès, couche d'accès aux données) ; arrêt d'office ; cloison entre entités testée |
| RGPD | Journal des consultations au nom de qui regarde ; téléphone de la personne vue non rendu ; rien gardé sur l'appareil (`docs/fonctionnel/socle.md`, section 0.34.0) |
| Bilinguisme | Textes nouveaux en FR et NL (fenêtre, bande, menu, messages, journal, aide, note) |
| Accessibilité | `npm run a11y` 0 erreur ; axe-core sans violation sur la fenêtre « Voir comme… » et la bande |
| Dépendances | Aucune nouvelle |
| API et MCP | 277 outils ; E-17 à quarante-six routes ; `get_profile` rend `voir_comme` et `vue` |
| Déploiement | Commandes ci-dessus, depuis la 0.33.1, migration `032_voir_comme` ; aucune valeur réelle de l'hébergement dans l'archive |

## Simulé ou incomplet

- Pendant la vue, les écrans de la personne gardent leurs boutons (par exemple « Nouvelle demande » sur l'accueil) : le refus vient à l'enregistrement, avec un message. Choix de Claude (DV-236), à revoir en recette si gênant.
- Essai réel fait dans le bac à sable (Chromium, 1280 et 375 px) ; WebKit (iPhone) par `mobile:check` seulement ; vrai téléphone non fait.
- Une vue ne survit pas à la fin de la session (8 heures) ; une seule vue à la fois, jamais de vue dans une vue.
