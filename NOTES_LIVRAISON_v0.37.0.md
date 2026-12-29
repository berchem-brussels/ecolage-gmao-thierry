# Notes de livraison 0.37.0

28/12/2026 · GMAO communale · Étapes 30 et 31 : contrôles réglementaires et compteurs

## Périmètre

Étapes 30 et 31 ensemble (DV-255), en six points avec un « go » chacun, avec au point 0 les défauts D1 à D5 de la recette de la 0.36.0 (DV-254 à DV-262). Exigences CTL-01 à CTL-05, CPT-01 à CPT-04, REC-05, M-22 (écart E-63 fermé pour les compteurs d'heures).

Ce qui change pour les utilisateurs :

- **Contrôles réglementaires** (Service technique) : ascenseur, électricité, extincteurs… Un contrôle suivi par lieu ou équipement, une alerte 90, 30 et 7 jours avant l'échéance puis le lendemain, le résultat et le rapport de chaque passage, et chaque remarque suivie jusqu'à ce qu'elle soit réglée, avec une fiche d'intervention en un geste.
- **« Par bâtiment »** : où en est chaque bâtiment ; l'export Excel (trois feuilles) est prêt à envoyer au conseiller en prévention.
- **Types de contrôle** (Patrimoine et réglages) : texte légal, article et fréquence de seize contrôles ; tout changement crée une version datée. **Aucune référence n'est encore validée par un conseiller en prévention : un bandeau le rappelle.**
- **Compteurs** (Service technique) : l'ouvrier cherche le compteur, touche « Relever » et tape l'index, aussi sur le téléphone ; un index impossible est refusé, un index surprenant se confirme. « Consommations » compare l'énergie et l'eau avec l'année précédente.
- **Préventif** : un entretien peut partir après un nombre d'heures de fonctionnement, la fréquence au calendrier restant un maximum.
- **Listes longues** : elles s'affichent en entier ; elles s'arrêtaient à 200 lignes sans le dire.
- **Corrigé** : « Créer une fiche corrective » part au premier clic, avec le commentaire en cours ; un équipement déplacé emmène son plan préventif.

Technique : **migrations `038_controles` et `039_compteurs`** ; vingt-neuf outils MCP (340) ; E-17 à soixante-deux routes ; `recharts` ^2.13.0 ajouté à l'interface (standard, section 4.3) ; `nginx.conf` modifié (dépôt d'un rapport de contrôle, 11 Mo) ; Dockerfile et `docker-compose.yml` inchangés.

**Dernière version installée sur NIXUS : 0.36.0** (23/12/2026). La 0.37.0 s'installe dessus ; les deux images se reconstruisent ; `demo.js --equipements` ajoute les compteurs, les contrôles et un plan de démonstration sans changer les comptes ni les mots de passe. **D'ici là, ne pas déplacer d'équipement dans la 0.36.0** : son plan préventif resterait à l'ancien lieu jusqu'à la mise à jour, qui le remet en place.

## Commandes de mise à jour

Une commande à la fois ; on attend le résultat avant la suivante.

**Dans le cmd du PC** (invite `C:\Users\…>`). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_37_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_37_0.tar.gz 100% …` (environ 25 Mo).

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
sudo mv /tmp/gmao-v0_37_0.tar.gz .
```

Attendu : aucune sortie.

```
ls -l gmao-v0_37_0.tar.gz
```

Attendu : la taille donnée dans le message de livraison.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.36.0",`.

```
sudo bash backup.sh
```

Attendu : `sauvegarde terminée`. Noter le nom du fichier (`gmao-AAAAMMJJ-HHMM.db`).

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_37_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.37.0.md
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

Attendu : `[DB] Migration 038_controles appliquée`, `[DB] Migration 039_compteurs appliquée`, puis `[APP] API 0.37.0 sur le port 3001`.

```
sudo env PATH=$PATH docker compose stop api
```

Attendu : `Container gmao-api Stopped`.

```
sudo env PATH=$PATH docker compose run --rm api node src/demo.js --equipements
```

Attendu : `[DEMO] 0 lieu(x), 0 équipement(s), 0 fiche(s) de bâtiment, 0 action(s) du plan pluriannuel, 1 plan(s) préventif(s), 7 compteur(s) et 7 contrôle(s) réglementaire(s) de démonstration créé(s) ; les comptes et les mots de passe ne changent pas.`

```
sudo env PATH=$PATH docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Running`.

```
sudo env PATH=$PATH docker logs gmao-api --tail 5
```

Attendu : `[APP] API 0.37.0 sur le port 3001` et `[CONTROLES] N alerte(s) d'échéance de contrôle` (6 dans le bac à sable le 28/12/2026 ; le nombre dépend du jour), parfois `[PREVENTIF] N fiche(s) préventive(s) générée(s)`.

```
sudo env PATH=$PATH docker compose ps
```

Attendu : les deux conteneurs en `Up (healthy)`. `health: starting` : attendre une minute et relancer.

```
sudo bash recette.sh
```

Attendu : mot de passe commun visible, dix lignes `OK` (contrôle 4 : version 0.37.0 ; contrôle 5 : `039_compteurs, 69 table(s) sur 69, 44 colonne(s) nouvelle(s) sur 44`), `BILAN : 10 contrôle(s) OK, 0 en échec.` Juste après `up -d`, 6/10 possible (`gmao-web` encore « starting ») : attendre une minute et relancer.

```
exit
```

Attendu : retour au cmd.

## Retour arrière

Vers la 0.36.0 : mêmes commandes avec `gmao-v0_36_0.tar.gz`. Les tables et les colonnes ajoutées ne gênent pas la 0.36.0 (essayé dans le bac à sable sur une base montée depuis la 0.36.0 : connexion, demandes, lieux, équipements, tâches, planning, préventif ; puis remontée en 0.37.0 sans perte) ; contrôles et compteurs restent en base, invisibles ; un plan à seuil d'heures n'y crée plus de fiche. Sans restaurer la base, `recette.sh` de la 0.36.0 donne 9 `OK` sur 10 (contrôle 5 : dernière migration `039_compteurs` au lieu de `037_preventif`) ; pour 10 sur 10, restaurer la sauvegarde notée plus haut (`APRES-DEPLOIEMENT.md`, section 4).

## Liste de contrôle à l'écran (recette courte)

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés | C | Bas du menu `v0.37.0` ; `responsable.ac` : cinq lignes ; `ouvrier.ac` : deux lignes (compteurs, listes) ; `agent.ac` : une ligne |
| 2 | Contrôles réglementaires | C | `responsable.ac`, Service technique › Contrôles réglementaires : contrôles de démonstration avec leur échéance ; onglet « Par bâtiment », export Excel ; « Remarques à lever » : lever une remarque avec une explication ; cloche : alertes d'échéance |
| 3 | Passage et rapport | C | Sur un contrôle : enregistrer un passage « Avec remarques » avec une remarque et un rapport PDF de plus de 1 Mo (vérifie nginx) ; l'échéance suivante se calcule ; créer la fiche d'intervention de la remarque |
| 4 | Compteur et seuil | C | `ouvrier.ac`, Compteurs, « Heures de la ventilation » : un index sous le précédent est refusé ; 4505 est enregistré (à confirmer s'il le demande) et crée la fiche de la « Révision de la ventilation » ; `responsable.ac`, « Consommations » : graphique et tableau |
| 5 | Téléphone ; fiche corrective | C | Onglet préparé par Thierry (F12, Ctrl+Maj+M, iPhone SE) : Contrôles, Compteurs et « Relever » sans débordement ; « Ma journée » : « Créer une fiche corrective » au premier clic, curseur encore dans le commentaire |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.37.0 dans les deux `package.json` et `package-lock.json` ; note de version (cinq lignes ; celles des contrôles et des compteurs cachées si le module est éteint) |
| Tests | Voir le message de livraison et `ETAT.md` ; preuves d'échec dans `docs/fr/SECURITE.md`, section 0.37.0 |
| Sécurité | Droits et cloison contrôlés par le serveur et testés pour chaque route nouvelle ; `safeNext` resserré ; `react-router` : quatre avis restants, dont un élevé, corrigés seulement en version 7 (E-09) |
| RGPD | Aucune personne dans un contrôle ni un compteur, hors auteur ; textes libres hors du journal ; registre dans `docs/fonctionnel/controles.md` et `compteurs.md` |
| Bilinguisme | Écrans, messages, aide, textes légaux et note en FR et NL |
| Accessibilité | `npm run a11y` 0 erreur ; axe-core sans violation sur les écrans nouveaux ; chaque nombre du graphique aussi dans un tableau |
| Dépendances | `recharts` ^2.13.0 à l'interface, prévu par le standard ; aucune au serveur |
| API et MCP | 340 outils ; E-17 à soixante-deux routes |
| Déploiement | Commandes ci-dessus, depuis la 0.36.0, deux migrations ; aucune valeur réelle de l'hébergement dans l'archive |

## Simulé ou incomplet

- **Références légales : neuf lues à la source par Claude avec un outil qui résume les pages, sept « à relire » (électricité, ascenseurs, éclairage de sécurité, légionelle), aucune validée par un conseiller en prévention (D-12).** L'application n'atteste pas la conformité.
- Contrôles et compteurs de démonstration fictifs ; les vrais se créent un par un, l'import vient à l'étape 32.
- Un relevé de compteur demande le réseau : il ne se garde pas sur le téléphone.
- Kilomètres : avec les véhicules (étape 35, E-63) ; ni coût, ni tarif, ni correction selon le climat.
- Courriels d'alerte en mode test (DV-190).
- Configuration nginx livrée essayée avec un vrai nginx 1.24, sans conteneurs (rapport de 2 et 9 Mo, `recette.sh` 10/10). Non joués : installation en conteneurs, WebKit et vrai téléphone, ouverture du fichier dans Excel.
