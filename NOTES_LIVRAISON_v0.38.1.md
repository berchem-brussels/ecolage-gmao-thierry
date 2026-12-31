# Notes de livraison 0.38.1

31/12/2026 · GMAO communale · « Importer » réparé sur le serveur

## Périmètre

Correctif seul (DV-270) : les cinq défauts trouvés à la recette de la 0.38.0.

- **Importer** : l'écran restait vide sur le serveur, il affiche les listes (D1). Si elles ne se chargent pas, il le dit et propose « Réessayer » (D2).
- **Import** : une ligne rangée dans un lieu lui-même refusé donne le numéro de la ligne à corriger d'abord (D3).
- **Code QR** : la fenêtre des nouveautés s'affiche au-dessus de la fiche ouverte (D4).
- **Aide** : le lieu habituel renvoie à « Mon lieu de travail », le vrai nom de l'écran (D5).

Technique : aucune migration, aucune dépendance nouvelle ; MCP inchangé (345 outils) ; `nginx.conf` modifié ; `recette.sh` a un contrôle de plus (3b), **onze au lieu de dix**.

**Dernière version installée sur NIXUS : 0.38.0** (31/12/2026). La 0.38.1 s'installe dessus ; les deux images se reconstruisent.

## Commandes de mise à jour

Une commande à la fois ; on attend le résultat avant la suivante.

**Dans le cmd du PC** (invite `C:\Users\…>`). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_38_1.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_38_1.tar.gz 100% …` (environ 25 Mo).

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
sudo mv /tmp/gmao-v0_38_1.tar.gz .
```

Attendu : aucune sortie.

```
ls -l gmao-v0_38_1.tar.gz
```

Attendu : la taille donnée dans le message de livraison.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.38.0",`.

```
sudo bash backup.sh
```

Attendu : `sauvegarde terminée`. Noter le nom du fichier (`gmao-AAAAMMJJ-HHMM.db`).

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_38_1.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.38.1.md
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

Attendu : `[APP] API 0.38.1 sur le port 3001`.

```
sudo env PATH=$PATH docker compose ps
```

Attendu : les deux conteneurs en `Up (healthy)`. `health: starting` : attendre une minute et relancer.

```
sudo bash recette.sh
```

Attendu : mot de passe commun visible, onze lignes `OK` (contrôle 3b nouveau : adresses de l'API sans redirection ; contrôle 4 : version 0.38.1 ; contrôle 5 : `039_compteurs, 69 table(s) sur 69, 44 colonne(s) nouvelle(s) sur 44`), `BILAN : 11 contrôle(s) OK, 0 en échec.` Juste après `up -d`, un ou plusieurs `ECHEC` possibles (`gmao-web` encore « starting ») : attendre une minute et relancer.

```
exit
```

Attendu : retour au cmd.

## Retour arrière

Vers la 0.38.0 : mêmes commandes avec `gmao-v0_38_0.tar.gz`, sans restaurer la base. L'écran « Importer » y redevient vide.

## Liste de contrôle à l'écran (recette courte)

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Importer | `gestionnaire.ac` | Les listes s'affichent. Lieux : modèle, fichier, « Simuler » ; rien n'est créé tant qu'« Importer » n'est pas cliqué |
| 2 | Ligne sous une ligne refusée | `gestionnaire.ac` | Dans la simulation : « … est à la ligne N du fichier, mais cette ligne est refusée : corrigez-la d'abord. » |
| 3 | Nouveautés après un scan | un compte qui n'a pas lu la note 0.38.1 | Ouvrir l'adresse d'une étiquette d'équipement : la fenêtre des nouveautés est au-dessus de la fiche |
| 4 | Lieu habituel | administrateur | Utilisateurs et rôles, « Rôles » : l'aide cite « Mon lieu de travail » |

**Ne coller aucune étiquette imprimée depuis cette installation.**

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.38.1 dans les deux `package.json` et `package-lock.json` ; note de version (deux lignes) |
| Tests | Voir le message de livraison et `ETAT.md`, section 2 |
| Sécurité | `docs/fr/SECURITE.md`, section 0.38.1 |
| RGPD | Inchangé |
| Bilinguisme | Textes modifiés en FR et NL |
| Accessibilité | `npm run a11y` 0 erreur |
| Dépendances | Aucune nouvelle |
| API et MCP | Inchangés : 345 outils ; E-17 à soixante-quatre routes |
| Déploiement | Commandes ci-dessus, depuis la 0.38.0, sans migration ; aucune valeur réelle de l'hébergement dans l'archive |

## Simulé ou incomplet

- `recette.sh` joué contre un vrai nginx avec la configuration livrée et un port publié différent du port d'écoute, mais sans conteneurs.
- Les points de `NOTES_LIVRAISON_v0.38.0.md`, « Simulé ou incomplet », restent vrais (vrai fichier de 3P, vrai téléphone, papier).
