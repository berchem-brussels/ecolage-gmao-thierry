# Notes de livraison 0.26.0

07/12/2026 · GMAO communale · Étape 21 B : escalade, clôture automatique, actions groupées, fiche fille, impact et urgence, demandes fréquentes, exports et versions imprimables des listes, tournée par bâtiment

## Périmètre

Étape 21 B du planning, seule, en quatre points avec un « go » chacun (cadence accélérée, DV-215). **Part sur NIXUS et sur GitHub avec la 0.25.0**, livrée en archive seulement le 04/12/2026.

**Dernière version installée sur NIXUS : 0.24.0.** La 0.26.0 s'installe directement dessus (règle de Renaud, DV-217) : les migrations `023_etape21a` (0.25.0) et `024_etape21b` (0.26.0) passent au même démarrage. Essai fait le 07/12/2026 en conteneurs sur une installation 0.24.0 garnie (voir plus bas). Ce qu'apporte la 0.25.0 est décrit dans `NOTES_LIVRAISON_v0.25.0.md` ; ses contrôles à l'écran sont repris dans la recette courte ci-dessous.

Ce qui arrive pour les utilisateurs avec la 0.26.0 :

- **Escalade** (PRI-04) : une demande P1 ou P2 encore « À qualifier » ou « Rouverte » après son délai de prise en charge est signalée au responsable du service technique (cloche et courriel), une fois par échéance ; l'avis d'une P1 ne se désactive pas. À l'installation, les demandes déjà en retard sont notées sans avis : pas de rafale le jour de la mise à jour.
- **Clôture automatique** (CLO-02) : réglage de l'entité « Clôture automatique des travaux terminés (jours) », livré à 0 (jamais) ; réglé, une demande « Travaux terminés » depuis ce nombre de jours se clôture seule, sans cause de panne ; le demandeur est averti et peut la rouvrir dans le délai.
- **Actions groupées** (GES-07) : dans « Demandes de l'entité », des cases à cocher ; la barre « Actions groupées » affecte, change la priorité, met en attente ou clôture les demandes cochées (50 au plus), chacune avec ses propres contrôles ; les refusées sont listées avec leur raison.
- **Fiche fille** (GES-10) : « Créer une fiche fille » sur la fiche d'une demande : un travail complémentaire devient une demande nouvelle, au nom du même demandeur, liée à la première.
- **Impact et urgence** (PRI-05, M-08) : à la qualification, « Qui est touché ? » et « Urgence » proposent la priorité selon une matrice de neuf réglages de l'entité (défauts proposés, à revoir en atelier) ; le gestionnaire peut s'en écarter avec un motif ; un danger reste P1.
- **Demandes fréquentes** (DEM-14, M-07) : dans « Nouvelle demande », les modèles préparés par le responsable (Catégories et délais, onglet « Demandes fréquentes ») et les demandes habituelles de la personne ; un clic choisit la catégorie (et le lieu, à confirmer). Aucun modèle livré.
- **Exports et impression** (IMP-03, M-16) : « Exporter » (Excel ou CSV) sur toutes les listes : patrimoine, équipes, ouvriers, prestataires, planning et absences de la période, journal, utilisateurs, catégories, services, en plus des demandes et des tickets ; mêmes droits et filtres que l'écran, 5 000 lignes au plus, chaque export au journal sans son contenu. « Imprimer » sur chaque liste : le tableau affiché, sans menu ni boutons, avec la date ; une liste découpée en pages par le serveur (demandes, journal) n'imprime que la page affichée et le dit.
- **Tournée par bâtiment** (PLA-08, M-09) : dans le planning, les tâches sans date sont regroupées par bâtiment ; « Proposer une tournée » les confie à un ouvrier, un jour, avec l'heure de chacune enchaînée par la durée estimée ; chaque tâche passe par l'affectation ordinaire ; les conflits (absent, trop chargé) sont dits sans bloquer.
- Migration `024_etape21b` ; permission nouvelle `demandes:escalade` (responsable) ; neuf outils MCP (219) ; dix routes d'export de plus hors MCP (E-17, trente) ; E-50 étendu (avis modéré nouveau sur `glob`, même chaîne `exceljs`) ; aucune dépendance nouvelle.
- Aide (six fiches et le mode d'emploi ; quatre captures nouvelles et quinze refaites, en FR et NL), assistant (six intentions, « imprimer »), `mobile:check` (quatre écrans), documentation, note de version (quatre lignes).
- Défauts trouvés au point 3 et corrigés avant livraison : une ligne cochée d'un tableau prenait un gris foncé (vu sur une capture), elle est vert clair ; à l'impression, regardée en PDF par Chromium, les numéros des demandes et les noms des ouvriers disparaissaient avec les boutons, la dernière colonne d'une liste large était coupée, la marge du menu restait et la visite guidée s'imprimait : les liens des lignes restent, le tableau tient dans la page (A4 paysage par défaut), le contenu prend toute la largeur, la visite ne s'imprime pas.

## Commandes de mise à jour

Depuis la 0.24.0, une commande à la fois ; on attend le résultat avant la suivante. **Avec deux migrations (`023_etape21a`, `024_etape21b`) et une dépendance de la 0.25.0 (`pdfkit`, installée par la construction de l'image), sans relance de `demo.js`** : le mot de passe de démonstration du 19/11/2026 reste valable. Les deux images se reconstruisent (`nginx.conf` change depuis la 0.24.0 : dépôt d'un rapport de prestataire à 11 Mo).

**Dans le cmd du PC** (invite `C:\Users\…>`, jamais dans la session SSH du NAS). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_26_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_26_0.tar.gz 100% …` (environ 18 Mo).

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
sudo mv /tmp/gmao-v0_26_0.tar.gz .
```

Attendu : demande du mot de passe, puis aucune sortie.

```
ls -l gmao-v0_26_0.tar.gz
```

Attendu : le fichier listé avec la taille donnée dans le message de livraison. Sinon, s'arrêter : rien n'a été modifié.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.24.0",`. Une autre version : s'arrêter et coller la ligne dans la conversation.

```
sudo bash backup.sh
```

Attendu : `[gmao] … : sauvegarde terminée (…), N sauvegardes de la base conservées.` Noter l'heure : c'est la sauvegarde du retour arrière.

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_26_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.26.0.md backend/src/services/actions-groupees.js
```

Attendu : les deux chemins affichés, sans « No such file ».

```
sudo docker compose build
```

Attendu, après une à cinq minutes : `gmao-api` et `gmao-web` construites, sans erreur (l'image `api` télécharge `pdfkit`).

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Started`.

```
sudo docker logs gmao-api --tail 30
```

Attendu : `[DB] Migration 023_etape21a appliquée`, `[DB] Migration 024_etape21b appliquée`, puis `[APP] API 0.26.0 sur le port 3001`. Coller les lignes dans la conversation.

```
sudo docker compose ps
```

Attendu : `gmao-api` et `gmao-web` en `Up (healthy)`. `gmao-web` en `health: starting` : attendre une minute et relancer cette commande.

```
sudo bash recette.sh
```

Attendu : saisie visible du mot de passe commun de démonstration, « Mot de passe reçu : N caractère(s). », dix lignes `OK` (contrôle 4 : version 0.26.0 ; contrôle 5 : `024_etape21b, 25 table(s) sur 25, 19 colonne(s) nouvelle(s) sur 19, 6 passage(s) par l’affectation sur 6`), puis `BILAN : 10 contrôle(s) OK, 0 en échec.` Coller tout dans la conversation.

```
exit
```

Attendu : retour à l'invite `C:\Users\…>` du cmd.

## Essai d'installation directe sur la 0.24.0 (DV-217)

Fait le 07/12/2026 dans le bac à sable de Claude, Docker 29.9.3, images du `docker-compose.yml` (nginx 1.27.5, Node 20.19.5 ; images de base prises sur un miroir et complétées du certificat du proxy du bac à sable, Dockerfile de l'archive inchangés) :

1. 0.24.0 prise sur GitHub (`v0.24.0`), `dist` construit, installée, base de démonstration à deux entités (AC, CPAS) garnie par la 0.24.0 (demandes à qualifier, en validation, qualifiées avec des tâches datées et sans date, messages et note interne, document de référence) : `recette.sh` de la 0.24.0, 10/10.
2. `backup.sh`, puis la 0.26.0 posée par les commandes ci-dessus (archive de cet essai : code de l'application identique à l'archive livrée ; ensuite, seuls les fichiers de suivi et l'outil `mobile:check` ont changé, hors des images) : `[DB] Migration 023_etape21a appliquée`, `[DB] Migration 024_etape21b appliquée`, `[APP] API 0.26.0` ; `recette.sh` 10/10.
3. Au travers de nginx en HTTPS, `admin` (responsable dans l'AC) : exports du patrimoine et des utilisateurs en Excel, du planning et du journal en CSV (200, nombre de lignes dans l'en-tête) ; tournée des trois tâches sans date du bâtiment AC-B1 (08:00, 08:45, 09:45) ; actions groupées « priorité » sur deux demandes « À qualifier » : refusées une à une (`PAS_QUALIFIEE`), comme prévu ; fiche fille d'une demande qualifiée créée (numéro suivant, liée à sa mère).
4. Retour arrière vers la 0.24.0 sur cette base, sans la restaurer : images reconstruites depuis `v0.24.0`, `[APP] API 0.24.0` sans ligne `[DB] Migration` ; `recette.sh` de la 0.24.0 : 9/10, seul le contrôle 5 en échec (dernière migration `024_etape21b`, six passages par l'affectation au lieu de deux) ; liste du service (8 demandes), tableau de bord, fiche, planning et tâches lus par l'API. Puis la 0.26.0 reposée : aucune migration, `recette.sh` 10/10.

Non essayé : l'installation sur NIXUS lui-même ; la restauration de la base après un retour arrière (procédure inchangée depuis la 0.12.0) ; l'escalade et la clôture automatique sur une installation qui tourne (jouées dans les tests avec des dates posées en base).

## Retour arrière

Vers la 0.24.0, avec la sauvegarde prise plus haut : mêmes commandes avec `gmao-v0_24_0.tar.gz`, puis restauration de la base (`docs/fr/EXPLOITATION.md`, Restauration : quatre commandes). Sans restauration, la 0.24.0 démarre sur la base passée en 0.26.0 (essai 4 ci-dessus), mais elle ignore les tâches confiées à un prestataire et les gardes de la 0.25.0, les fiches filles, l'impact et l'urgence de la 0.26.0 : retour arrière toujours avec la sauvegarde.

## Liste de contrôle à l'écran (recette courte)

À jouer après l'installation, à l'adresse `https://192.0.2.10:18443`, recharger avec Ctrl+F5. Cinq contrôles (DV-215), qui couvrent la 0.25.0 et la 0.26.0. C : fait par Claude dans Chrome ; T : fait par Thierry.

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés et demandes fréquentes | C | Bas du menu `v0.26.0` ; notes 0.25.0 et 0.26.0 : `agent.ac` trois lignes (dictée, « Mes notifications », demandes fréquentes et « Imprimer ») ; `responsable.ac` huit (quatre de chaque version) ; FR et NL. `responsable.ac`, Catégories et délais, onglet « Demandes fréquentes » : un modèle « Ampoule à remplacer » (Éclairage) ; `agent.ac`, « Nouvelle demande » : le bouton du modèle choisit Éclairage |
| 2 | Prestataire, envoi et bons (0.25.0) | C | `responsable.ac`, une demande qualifiée : « Confier à » → « Prestataire » ; la demande passe « Confiée à une entreprise extérieure » ; « Joindre un rapport » (PDF de 2 Mo accepté) ; « Envoyer au prestataire », case du demandeur décochée : envoi simulé, lisible au journal des courriels, bon sans accès ni nom du demandeur ; « Bon de travail (PDF) » d'une tâche d'ouvrier |
| 3 | Actions groupées, fiche fille, impact et urgence | C | `responsable.ac`, « Demandes de l'entité » : cocher deux demandes, « Mettre en attente » avec un motif : « 2 demande(s) sur 2 traitée(s) » (ou la raison d'un refus) ; « Qualifier » une demande avec « Tout un bâtiment » et « Forte » : priorité proposée P1 ; sur une demande qualifiée, « Créer une fiche fille » : demande nouvelle au nom du même demandeur |
| 4 | Planning : tournée, exports, impression, garde | C | `responsable.ac`, Planning : tâches sans date regroupées par bâtiment ; « Proposer une tournée » : un ouvrier, demain, 08:00 : tâches planifiées l'une après l'autre ; « Exporter » (CSV) et « Exporter les absences » : fichiers téléchargés ; « Imprimer » : aperçu sans menu ni boutons ; « Ajouter une garde » pour `ouvrier.ac` : bandeau « Vous êtes de garde jusqu'au … » dans sa « Ma journée » |
| 5 | Mes notifications et listes | C | `agent.ac`, « Mes notifications » : couper le courriel d'un avis, cocher le résumé quotidien, enregistrer, rouvrir : choix gardés ; avis de danger et de garde grisés ; `admin`, Journal d'audit, « Exporter » (Excel) : fichier avec les lignes filtrées ; Utilisateurs, « Imprimer » : toutes les lignes, sans pagination |

L'alerte de garde (hors des heures de service) et l'escalade (P1 ou P2 non prise en charge à temps) demandent une heure ou une attente réelles : à constater un soir ou le lendemain, sans fermer l'horaire de l'entité sur une base partagée.

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.26.0 dans les deux `package.json` et `package-lock.json` ; note de version (quatre lignes) |
| Tests | Serveur et interface : voir le message de livraison et `ETAT.md` ; preuves d’échec (26 retraits) dans `docs/fr/SECURITE.md`, section 0.26.0 |
| Sécurité | `docs/fr/SECURITE.md`, section 0.26.0 ; exports avec les droits des listes ; permission `demandes:escalade` |
| RGPD | Registre complété (`docs/fonctionnel/service-technique.md`, `demandes.md`, `recherche-exports-assistant.md`) ; questions RGPD-12 ci-dessous |
| Bilinguisme | Textes nouveaux, colonnes des exports, courriel d'escalade et messages d'erreur en FR et en NL (test de garde-fou des messages) |
| Accessibilité | `npm run a11y` 0 erreur ; cases des actions groupées nommées par le numéro de la demande ; matrice en boutons (standard, section 12.4) |
| Dépendances | Aucune nouvelle ; E-50 étendu (avis modéré GHSA-c6wh-w8c3-cv3g sur `glob`, même chaîne `exceljs`, sortie de l'audit `--audit-level=high` 0) |
| API et MCP | 219 outils ; E-17 étendu (trente routes) |
| Déploiement | Commandes ci-dessus, depuis la 0.24.0 ; essai d'installation directe en conteneurs ; aucune valeur réelle de l'hébergement dans l'archive |

## Questions RGPD (RGPD-12)

- **Données nouvelles** : impact et urgence d'une demande (service, jamais montrés au demandeur) ; lien entre une fiche fille et sa mère ; modèles de demandes (sans donnée personnelle) ; escalades envoyées (demande, échéance, personnes averties). Aucune donnée de santé ; aucun texte libre au journal.
- **Finalité nouvelle** : aucune. L'escalade sert le suivi des délais déjà déclaré ; la clôture automatique, la clôture déjà déclarée.
- **Destinataire nouveau** : le responsable du service technique pour l'escalade (numéro, lieu, délai). Les exports des utilisateurs (administrateur), du journal (administrateur) et des absences (service ; chef d'équipe sans le motif) font sortir des données personnelles de l'application vers un fichier sur le poste : mêmes droits que l'écran, chaque export au journal ; à mentionner au registre (supports exportés).
- **Profilage** : les demandes habituelles relisent les demandes de la personne seule, pour elle seule ; rien n'est gardé.

## Simulé ou incomplet

- Courriels (escalade, clôture, envois de la 0.25.0) : mode test, jamais envoyés (DV-190).
- Escalade et clôture automatique jouées dans les tests avec des dates posées en base, jamais sur une vraie journée.
- Impression regardée en mode impression de Chromium (PDF A4) sur trois écrans (Demandes de l'entité, Planning, Ouvriers), jamais sur une imprimante ni dans un autre navigateur ; une liste longue s'imprime sur plusieurs pages, lignes entières. Fichiers Excel relus par programme, jamais ouverts dans Excel.
- Matrice impact et urgence : valeurs par défaut proposées par Claude, à revoir en atelier (D-11).
- Vrai téléphone : non joué (émulation de Chrome et WebKit de `mobile:check`).
