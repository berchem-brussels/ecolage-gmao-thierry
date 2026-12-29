# Notes de livraison 0.36.0

21/12/2026 · GMAO communale · Étapes 28 et 29 : préventif et listes de contrôle

## Périmètre

Étapes 28 et 29 ensemble (DV-245), en sept points avec un « go » chacun, avec au point 0 les remarques de la recette de la 0.35.0 (DV-246, DV-247 à DV-253). Exigences PRE-01 à PRE-06, TEC-04, GES-01 (écart E-35 fermé).

Ce qui change pour les utilisateurs :

- **Préventif** (Service technique › Préventif) : les entretiens qui reviennent (chaudière, éclairage de secours, extincteurs…) en plans : où, quoi, qui (corps de métier ou prestataire), tous les combien, et la liste de contrôle à cocher. « Nouveau plan » guide en quatre étapes ; « Plan préventif » aussi depuis la fiche d'un équipement.
- **Fiches créées toutes seules** quelques jours avant l'échéance, déjà qualifiées, avec leur tâche ; « Créer la fiche maintenant » et « Lancer la génération » pour ne pas attendre.
- **Calendrier préventif** : l'année bâtiment par bâtiment, les fiches créées et les échéances prévues, la charge par mois ; **tableau de bord** : « Échéances préventives d'ici 30 jours ».
- **Liste de contrôle** sur la fiche d'un entretien (« Ma journée » et fiche du service) : case, mesure ou conforme / non conforme, commentaire ; « Terminée » attend une réponse à chaque point ; « Créer une fiche corrective » d'un point non conforme crée la fiche corrective en un geste.
- **Mon bâtiment** : les interventions dont la date est passée sont à part (« En retard ») ; libellés « du chef de service » (remarques de la recette de la 0.35.0). **Plan pluriannuel** : titre en premier sur téléphone.

Technique : **migration `037_preventif`** ; onze outils MCP (311) ; E-17 à cinquante-cinq routes ; E-63 ouvert (déclenchement par compteur, étape 31) ; aucune dépendance nouvelle ; `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés.

**Dernière version installée sur NIXUS : 0.35.0** (18/12/2026). La 0.36.0 s'installe dessus ; les deux images se reconstruisent ; `demo.js --equipements` ajoute les sept plans préventifs de démonstration sans changer les comptes ni les mots de passe.

## Commandes de mise à jour

Une commande à la fois ; on attend le résultat avant la suivante.

**Dans le cmd du PC** (invite `C:\Users\…>`). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_36_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_36_0.tar.gz 100% …` (environ 24 Mo).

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
sudo mv /tmp/gmao-v0_36_0.tar.gz .
```

Attendu : aucune sortie.

```
ls -l gmao-v0_36_0.tar.gz
```

Attendu : la taille donnée dans le message de livraison.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.35.0",`.

```
sudo bash backup.sh
```

Attendu : `sauvegarde terminée`. Noter le nom du fichier (`gmao-AAAAMMJJ-HHMM.db`).

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_36_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.36.0.md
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

Attendu : `[DB] Migration 037_preventif appliquée`, puis `[APP] API 0.36.0 sur le port 3001`.

```
sudo env PATH=$PATH docker compose stop api
```

Attendu : `Container gmao-api Stopped`.

```
sudo env PATH=$PATH docker compose run --rm api node src/demo.js --equipements
```

Attendu : `[DEMO] 0 lieu(x), 0 équipement(s), 0 fiche(s) de bâtiment, 0 action(s) du plan pluriannuel et 7 plan(s) préventif(s) de démonstration créé(s) ; les comptes et les mots de passe ne changent pas.`

```
sudo env PATH=$PATH docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Running`.

```
sudo env PATH=$PATH docker logs gmao-api --tail 5
```

Attendu : `[APP] API 0.36.0 sur le port 3001` puis `[PREVENTIF] 3 fiche(s) préventive(s) générée(s)` (le nombre dépend du jour : les plans dont le jour de création est atteint).

```
sudo env PATH=$PATH docker compose ps
```

Attendu : les deux conteneurs en `Up (healthy)`. `health: starting` : attendre une minute et relancer.

```
sudo bash recette.sh
```

Attendu : mot de passe commun visible, dix lignes `OK` (contrôle 4 : version 0.36.0 ; contrôle 5 : `037_preventif, 60 table(s) sur 60, 44 colonne(s) nouvelle(s) sur 44`), `BILAN : 10 contrôle(s) OK, 0 en échec.` Juste après `up -d`, 6/10 possible (`gmao-web` encore « starting ») : attendre une minute et relancer.

```
exit
```

Attendu : retour au cmd.

## Retour arrière

Vers la 0.35.0 : mêmes commandes avec `gmao-v0_35_0.tar.gz`. Les quatre tables ajoutées ne gênent pas la 0.35.0 (essayé dans le bac à sable sur une base montée depuis la 0.35.0 : connexion, demandes, fiches préventives lues comme des demandes ordinaires, lieux, tâches) ; sans restaurer la base, `recette.sh` de la 0.35.0 donne 9 `OK` sur 10 (contrôle 5 : dernière migration `037_preventif` au lieu de `036_plan_pluriannuel`) ; pour 10 sur 10, restaurer la sauvegarde notée plus haut (`APRES-DEPLOIEMENT.md`, section 4).

## Liste de contrôle à l'écran (recette courte)

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés | C | Bas du menu `v0.36.0` ; `responsable.ac` : trois lignes ; `ouvrier.ac` : deux lignes (dont la liste de contrôle) ; `agent.ac` : une ligne (« Mon bâtiment ») |
| 2 | Préventif et calendrier | C | `responsable.ac`, Service technique › Préventif : cinq plans de démonstration, prochaine échéance et « Fiche le … » ; ouvrir PP-0002 (éclairage de secours) : liste de contrôle, « Dernière fiche » ; Calendrier préventif : fiches de décembre, charge par mois ; tableau de bord : « Échéances préventives d'ici 30 jours », le chiffre ouvre la liste filtrée |
| 3 | Nouveau plan | C | « Nouveau plan » sur un local de la Maison communale, catégorie précise, électricité, tous les 3 mois, deux points (une case, une mesure avec bornes) : créé, puis « Créer la fiche maintenant » donne un numéro ; la fiche est « Qualifiée » avec sa tâche |
| 4 | Liste de contrôle et fiche corrective | C | Affecter la tâche de la fiche de PP-0002 à `ouvrier.ac` pour aujourd'hui ; `ouvrier.ac`, « Ma journée » : « Terminer » renvoie à la liste ; répondre « Non conforme » à un point avec un commentaire, « Créer une fiche corrective » : numéro de la fiche corrective ; répondre aux autres points, « Terminer » passe |
| 5 | Mon bâtiment ; téléphone | C | `valideur.ac`, « Mon bâtiment » : interventions à venir, et « En retard » s'il y en a ; onglet préparé par Thierry (F12, Ctrl+Maj+M, iPhone SE) : Préventif, Calendrier préventif et la liste de contrôle de « Ma journée » sans débordement de la page |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.36.0 dans les deux `package.json` et `package-lock.json` ; note de version (quatre lignes : une pour tous, deux pour le service technique, une pour l'ouvrier ; lignes du préventif cachées si le module est éteint) |
| Tests | Voir le message de livraison et `ETAT.md` ; tests écrits avant le code, preuves d'échec dans `docs/fr/SECURITE.md`, section 0.36.0 |
| Sécurité | Droits et cloison contrôlés par le serveur et testés pour chaque route nouvelle ; une fiche par plan et par échéance ; réponse hors réseau jouée une seule fois |
| RGPD | Plan sans donnée personnelle hors auteur ; journal des listes sans le contenu des commentaires ; registre dans `docs/fonctionnel/preventif.md` |
| Bilinguisme | Écrans, messages, aide et note en FR et NL ; titre, consignes et points d'un plan en une seule langue (texte de la personne, comme une description de demande) |
| Accessibilité | `npm run a11y` 0 erreur ; axe-core sans violation sur les écrans nouveaux |
| Dépendances | Aucune nouvelle |
| API et MCP | 311 outils ; E-17 à cinquante-cinq routes |
| Déploiement | Commandes ci-dessus, depuis la 0.35.0, une migration ; aucune valeur réelle de l'hébergement dans l'archive |

## Simulé ou incomplet

- Déclenchement d'un plan par compteur refusé jusqu'aux compteurs de l'étape 31 (E-63).
- Aucune catégorie « Entretien » dans le référentiel livré : les plans de la chaudière de démonstration sont en « Radiateur » ; à revoir en atelier (D-11).
- Le bon de commande n'est pas envoyé au prestataire quand la fiche d'un plan confié à un prestataire est créée (geste manuel, comme pour une tâche).
- Génération essayée dans le bac à sable au démarrage et par « Lancer la génération », jamais un vrai matin sur NIXUS ; courriels en mode test (DV-190).
- Montée depuis une 0.35.0 garnie et retour arrière essayés dans le bac à sable, sans conteneurs ; vrai téléphone non fait.
