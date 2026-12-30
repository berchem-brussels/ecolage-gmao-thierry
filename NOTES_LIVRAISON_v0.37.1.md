# Notes de livraison 0.37.1

29/12/2026 · GMAO communale · Correctif avant la démonstration et jeu de données prêt à montrer

## Périmètre

Vérification faite le 28 et le 29/12/2026 à la demande de Thierry pour éviter un défaut le jour de la démonstration : parcours complet de chaque rôle sur l'archive 0.37.0, puis écrans du gestionnaire sur l'installation d'acceptance. Aucun défaut bloquant ; quatre petits défauts et des données de recette peu présentables, traités ici (DV-264).

Ce qui change pour les utilisateurs :

- **Connexion (V1)** : après quinze connexions en un quart d'heure depuis un même poste, le message dit combien de minutes attendre. La limite, imposée par le standard, ne change pas.
- **Consommations (V2)** : en début d'année, l'écran s'ouvre sur l'année précédente tant qu'aucun mois n'est complet.
- **Demandes de l'entité (V3)** : le Lecteur ne voit plus deux filtres toujours vides.
- **Danger (V4)** : une fois la demande envoyée, le texte ne demande plus de l'envoyer.

Pour la démonstration : `demo.js --scenario --remplacer` **efface les demandes, réservations, prêts, plans préventifs, compteurs et contrôles** et les remplace par un jeu propre, daté du jour : à l'AC, vingt demandes à tous les stades, un planning garni, une demande en retard, une à valider, deux à qualifier, des salles et du matériel ; au CPAS, quatre demandes. Comptes et mots de passe ne changent pas. À relancer la veille ou le matin de la démonstration.

Technique : **aucune migration** ; aucun outil MCP nouveau (340), E-17 inchangé ; aucune dépendance nouvelle ; `nginx.conf`, Dockerfile, `docker-compose.yml` et `recette.sh` inchangés.

**Dernière version installée sur NIXUS : 0.37.0** (29/12/2026). La 0.37.1 s'installe dessus ; les deux images se reconstruisent.

## Commandes de mise à jour

Une commande à la fois ; on attend le résultat avant la suivante.

**Dans le cmd du PC** (invite `C:\Users\…>`). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_37_1.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_37_1.tar.gz 100% …` (environ 25 Mo).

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
sudo mv /tmp/gmao-v0_37_1.tar.gz .
```

Attendu : aucune sortie.

```
ls -l gmao-v0_37_1.tar.gz
```

Attendu : la taille donnée dans le message de livraison.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.37.0",`.

```
sudo bash backup.sh
```

Attendu : `sauvegarde terminée`. Noter le nom du fichier (`gmao-AAAAMMJJ-HHMM.db`).

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_37_1.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.37.1.md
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

Attendu : `[APP] API 0.37.1 sur le port 3001`.

```
sudo env PATH=$PATH docker compose stop api
```

Attendu : `Container gmao-api Stopped`.

```
sudo env PATH=$PATH docker compose run --rm api node src/demo.js --scenario --remplacer
```

Attendu : `[DEMO] Effacé : …`, puis `[DEMO] Créé : 24 demande(s), 6 réservation(s) et 4 prêt(s), datés autour d'aujourd'hui ; les comptes et les mots de passe ne changent pas.` Une ligne `Gardé, à revoir avant la démo` est une information ; une ligne `Non créé` est à signaler.

```
sudo env PATH=$PATH docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Running`.

```
sudo env PATH=$PATH docker logs gmao-api --tail 5
```

Attendu : `[APP] API 0.37.1 sur le port 3001` et `[CONTROLES] N alerte(s) d'échéance de contrôle` (6 dans le bac à sable le 28/12/2026 ; le nombre dépend du jour), parfois `[PREVENTIF] N fiche(s) préventive(s) générée(s)`.

```
sudo env PATH=$PATH docker compose ps
```

Attendu : les deux conteneurs en `Up (healthy)`. `health: starting` : attendre une minute et relancer.

```
sudo bash recette.sh
```

Attendu : mot de passe commun visible, dix lignes `OK` (contrôle 4 : version 0.37.1 ; contrôle 5 : `039_compteurs, 69 table(s) sur 69, 44 colonne(s) nouvelle(s) sur 44`), `BILAN : 10 contrôle(s) OK, 0 en échec.` Juste après `up -d`, 6/10 possible (`gmao-web` encore « starting ») : attendre une minute et relancer.

```
exit
```

Attendu : retour au cmd.

## Retour arrière

Vers la 0.37.0 : mêmes commandes avec `gmao-v0_37_0.tar.gz`, sans `demo.js` et sans restaurer la base. Pour retrouver les données d'avant le jeu de démonstration : restaurer la base et les pièces jointes de la sauvegarde notée plus haut (`APRES-DEPLOIEMENT.md`, section 4).

## Liste de contrôle à l'écran (recette courte)

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Accueil et planning | C | `gestionnaire.ac` : `v0.37.1` en bas du menu, aucune fenêtre « Nouveautés » ; 2 à qualifier, 1 en retard, 1 à clôturer ; planning garni pour les ouvriers de démonstration |
| 2 | Consommations | C | `gestionnaire.ac`, Compteurs › Consommations : un graphique rempli |
| 3 | Demande de bout en bout | C | `agent.ac` dépose avec une photo ; `gestionnaire.ac` qualifie et affecte ; `ouvrier.ac` démarre et termine ; `gestionnaire.ac` clôture ; `agent.ac` donne son avis |
| 4 | Accords | C | `valideur.ac` valide le déménagement ; `gestionnaire-reservations.ac` accorde le prêt et confirme la salle des fêtes |
| 5 | CPAS et fichiers | C | `gestionnaire.cpas` : seulement des numéros `CPAS-` ; bon de travail PDF et un export Excel ouverts |

Après la recette, relancer `demo.js --scenario --remplacer` pour repartir d'un jeu neuf.

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.37.1 dans les deux `package.json` et `package-lock.json` ; note de version (deux lignes) |
| Tests | Voir le message de livraison et `ETAT.md`, section 2 |
| Sécurité | Limite de connexions du standard gardée ; commande destructive protégée (`docs/fr/SECURITE.md`, section 0.37.1) |
| RGPD | Aucune donnée réelle dans le jeu ; courriels jamais envoyés, file vidée |
| Bilinguisme | Textes nouveaux en FR et NL ; les descriptions des demandes de démonstration sont en français seulement |
| Accessibilité | `npm run a11y` 0 erreur |
| Dépendances | Aucune nouvelle |
| API et MCP | 340 outils ; E-17 à soixante-deux routes |
| Déploiement | Commandes ci-dessus, depuis la 0.37.0, sans migration ; aucune valeur réelle de l'hébergement dans l'archive |

## Simulé ou incomplet

- Le jeu de démonstration n'a pas de photo : à déposer pendant la démonstration, ou avant, à l'écran.
- `demo.js --scenario` essayé sans conteneur seulement ; premier passage en conteneur à l'installation.
- Contrôles réglementaires fictifs et références légales non validées (DV-263) : à dire pendant la démonstration.
- Les autres points de `NOTES_LIVRAISON_v0.37.0.md`, « Simulé ou incomplet », restent vrais.
