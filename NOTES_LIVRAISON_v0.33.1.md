# Notes de livraison 0.33.1

15/12/2026 · GMAO communale · Correctif de la recette de la 0.33.0

## Périmètre

Recette courte de la 0.33.0 faite le 15/12/2026 par Claude dans le Chrome de Thierry : contrôles 1 à 3 conformes, un défaut au contrôle 4, contrôle 5 (téléphone) non fait. Le défaut et les trois remarques sont corrigés ici, avant la suite (DV-234).

Ce qui change pour les utilisateurs :

- **Bon de travail (D1)** : il tient sur une page, feedback et signature compris, même pour une installation complète (consigne, plan, ajustement, écran et ordinateur, deux ouvriers, accès et clé). Sur le bon en néerlandais, la consigne n'est plus répétée sous « Instructies ».
- **Réservation (R1)** : la liste « Configuration » n'est plus marquée « (optionnel) » ; elle reste obligatoire.
- **Réservation (R2)** : ajuster la disposition coche aussi « Installation de la salle » ; sans cela, l'ajustement n'arrivait à personne. Le serveur fait de même.
- **Planning (R3)** : « Planifier » propose le jour où la salle doit être prête ; une installation planifiée garde « Prête pour » et le nombre d'ouvriers prévus.

Technique : **aucune migration** ; aucun outil MCP nouveau (277), E-17 inchangé (quarante-trois routes) ; aucune dépendance nouvelle ; `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés.

**Dernière version installée sur NIXUS : 0.33.0** (15/12/2026). La 0.33.1 s'installe dessus ; les deux images se reconstruisent ; pas de `demo.js` à rejouer.

## Commandes de mise à jour

Une commande à la fois ; on attend le résultat avant la suivante.

**Dans le cmd du PC** (invite `C:\Users\…>`). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_33_1.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_33_1.tar.gz 100% …` (environ 22 Mo).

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
sudo mv /tmp/gmao-v0_33_1.tar.gz .
```

Attendu : aucune sortie.

```
ls -l gmao-v0_33_1.tar.gz
```

Attendu : la taille donnée dans le message de livraison.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.33.0",`.

```
sudo bash backup.sh
```

Attendu : `sauvegarde terminée`. Noter le nom du fichier (`gmao-AAAAMMJJ-HHMM.db`).

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_33_1.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.33.1.md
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

Attendu : `[APP] API 0.33.1 sur le port 3001`, sans ligne `[DB] Migration`.

```
sudo docker compose ps
```

Attendu : les deux conteneurs en `Up (healthy)`. `health: starting` : attendre une minute et relancer.

```
sudo bash recette.sh
```

Attendu : mot de passe commun visible, dix lignes `OK` (contrôle 4 : version 0.33.1 ; contrôle 5 inchangé : `031_demo, 48 table(s) sur 48, 40 colonne(s) nouvelle(s) sur 40`), `BILAN : 10 contrôle(s) OK, 0 en échec.`

```
exit
```

Attendu : retour au cmd.

## Retour arrière

Vers la 0.33.0 : mêmes commandes avec `gmao-v0_33_0.tar.gz`. Aucune migration : la base n'a pas à être restaurée (`APRES-DEPLOIEMENT.md`, section 4).

## Liste de contrôle à l'écran (recette courte)

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés | C | Bas du menu `v0.33.1` ; `responsable.ac` : trois lignes de note (bon sur une page, ajustement, planning) |
| 2 | Bon sur une page | C | Bon de la demande de logistique de la recette de la 0.33.0 (installation du 22/12, plan, ajustement, écran et ordinateur, deux ouvriers) : une page, feedback et signature compris ; en néerlandais aussi, sans la consigne française sous « Instructies » |
| 3 | Réservation ajustée | C | Assistant : « Configuration » sans « (optionnel) » ; ajuster seulement les chaises, sans cocher de service : à l'étape 3, « Installation de la salle » est cochée ; confirmée, la demande de logistique porte l'installation |
| 4 | Planning | C | Installation non planifiée : « Planifier » propose le jour de l'échéance ; planifiée, la carte garde « Prête pour » et « 2 ouvriers prévus » |
| 5 | Téléphone (reporté de la 0.33.0) | T | Dans Chrome, F12 puis l'icône des appareils, « iPhone SE » : l'assistant (ajustement) et la fiche de la réservation en une colonne, plan sur toute la largeur, sans débordement |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.33.1 dans les deux `package.json` et `package-lock.json` ; note de version (trois lignes, celles des salles cachées si le module est éteint) |
| Tests | Voir le message de livraison et `ETAT.md` ; preuves d'échec : 8 retraits (`docs/fr/SECURITE.md`, section 0.33.1) |
| Sécurité | Service `installation` ajouté par le serveur, pas seulement par l'interface ; droits et cloison inchangés |
| RGPD | Aucune donnée personnelle nouvelle (échéance et nombre d'ouvriers au planning) |
| Bilinguisme | Textes nouveaux en FR et NL ; bon néerlandais sans répétition de la consigne française |
| Accessibilité | `npm run a11y` 0 erreur ; axe-core sans violation sur l'assistant (configuration obligatoire, ajustement) |
| Dépendances | Aucune nouvelle |
| API et MCP | 277 outils ; E-17 à quarante-trois routes |
| Déploiement | Commandes ci-dessus, depuis la 0.33.0 ; aucune valeur réelle de l'hébergement dans l'archive |

## Simulé ou incomplet

- Plans, durées d'installation et alerte au début de la veille ouvrée : comme en 0.33.0 (fictifs ou à confirmer en atelier).
- Pile « Tous les bons du jour » de plusieurs demandes : vérifiée par les tests seulement (aucun jour de NIXUS n'en avait deux à la recette).
- Une demande au contenu très long (commentaire ou consignes de plusieurs paragraphes) peut encore passer sur deux pages : le bon les garde en entier plutôt que de les couper.
