# Notes de livraison 0.31.0

14/12/2026 · GMAO communale · Étape 26 : logistique des prêts, remise signée, retour article par article, bon de prêt

## Périmètre

Étape 26 du planning (MAT-04 à MAT-06, LNG-06). Un seul « go » au départ ; Claude découpe, décide et enchaîne les points (DV-224, DV-229) : (1) logistique en tâches ; (2) remise signée et bon de prêt PDF ; (3) retour article par article, barème, hors service, réparation, bon de retour ; (4) aide, captures, assistant, contrôle des téléphones, documentation, essai d'installation et livraison. MAT-07 (facturation d'un manque ou d'un dégât à un tiers, caution) reste à l'étape 45, avec l'accord de Thierry : le montant est calculé et imprimé, rien n'est facturé.

**Dernière version installée sur NIXUS : 0.29.0.** La 0.31.0 s'installe directement dessus, **0.30.0 comprise** (DV-217) : deux migrations, `028_etape25` (0.30.0) puis `029_etape26`, au même démarrage. Essai fait en conteneurs sur une 0.29.0 garnie (section « Essai » plus bas). La recette porte sur les deux versions : contrôles 1 à 5 de la 0.30.0 (matériel, prêts, arbitrage), puis contrôles 6 à 9 de la 0.31.0.

Ce qui arrive pour les utilisateurs (0.31.0) :

- **Logistique** : quand un prêt est accordé et commence dans les 14 jours (sinon dès qu'il y entre), le service technique reçoit une demande « À qualifier » au nom du demandeur, avec ses tâches datées : préparation du matériel, livraison et reprise (si le prêt est livré), contrôle et rangement. Le prêt annulé, la demande l'est aussi. La fiche du prêt montre son numéro.
- **Remise** (qui gère le matériel) : « Remettre le matériel » sur un prêt accordé, au plus tôt sept jours avant le début : on compte ce qui sort (la quantité accordée est proposée), on choisit les numéros des pièces numérotées (la sono), on écrit le nom de la personne qui reçoit, puis elle signe sur l'écran (ou « Sans signature »). Le prêt est « Remis » et ne s'annule plus.
- **Bon de prêt** : « Bon de prêt (PDF) » sur la fiche du prêt, pour le demandeur et qui gère, en français ou en néerlandais (langue du demandeur par défaut) : matériel, conditions, remise et signature ; après le retour, « Bon de prêt et de retour » avec ce qui manque et le montant.
- **Rappel et retard** : le demandeur reçoit un rappel la veille de la fin ; si le matériel n'est pas rendu à la fin, le demandeur et qui gère reçoivent un avis « pas encore rendu », une fois. Vue « Sortis » et étiquette « En retard » dans Prêts.
- **Retour** (qui gère) : « Enregistrer le retour » : article par article, ce qui manque et ce qui est abîmé (le reste revient complet), ou l'état de chaque pièce numérotée ; le montant suit le barème de l'article (manque, dégât) ; le matériel manquant ou abîmé passe hors service ; une demande de réparation part si on la laisse cochée ; remarque, signature, photos (dix au plus). Le demandeur est averti.
- **Barème** : chaque article du catalogue reçoit un barème facultatif (manque et dégât, en euros).
- Migration `029_etape26` ; 3 outils MCP (276) ; cinq routes hors MCP de plus (quarante, E-17) ; aucune dépendance nouvelle ; `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés.
- Aide « Prêts » : trois procédures (remettre, enregistrer le retour, logistique), deux questions, trois captures nouvelles FR et NL ; l'assistant répond sur le bon, la remise et le retour.
- Corrigé en route : libellé de la signature repris des interventions (« responsable du local ») ; colonne « État » cachée sous les actions dans Prêts (l'état est maintenant à côté du numéro) ; boutons de remise et de retour absents de la liste sur téléphone ; valeurs du retour qui sortaient du volet à 320 px.

## Commandes de mise à jour

Depuis la 0.29.0, une commande à la fois ; on attend le résultat avant la suivante. **Avec deux migrations (`028_etape25`, `029_etape26`), sans dépendance nouvelle, avec le seul matériel de démonstration (`demo.js --materiel`), sans relance complète de `demo.js`.**

**Dans le cmd du PC** (invite `C:\Users\…>`, jamais dans la session SSH du NAS). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_31_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_31_0.tar.gz 100% …` (environ 23 Mo).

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
sudo mv /tmp/gmao-v0_31_0.tar.gz .
```

Attendu : demande du mot de passe, puis aucune sortie.

```
ls -l gmao-v0_31_0.tar.gz
```

Attendu : le fichier listé avec la taille donnée dans le message de livraison. Sinon, s'arrêter : rien n'a été modifié.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.29.0",`. Une autre version : s'arrêter et coller la ligne dans la conversation.

```
sudo bash backup.sh
```

Attendu : `[gmao] … : sauvegarde terminée (…), N sauvegardes de la base conservées.` Noter l'heure : c'est la sauvegarde du retour arrière.

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_31_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.31.0.md backend/src/services/bon-pret.js frontend/src/components/materiel/SortieRetourPret.tsx
```

Attendu : les trois chemins affichés, sans « No such file ».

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

Attendu : `[DB] Migration 028_etape25 appliquée`, `[DB] Migration 029_etape26 appliquée`, puis `[APP] API 0.31.0 sur le port 3001`. Coller les lignes dans la conversation.

Matériel de démonstration (six articles par entité, avec leur barème), sans toucher aux comptes ni aux mots de passe ; le serveur garde la base en mémoire, on l'arrête d'abord :

```
sudo docker compose stop api
```

Attendu : `Container gmao-api Stopped`.

```
sudo docker compose run --rm api node src/demo.js --materiel
```

Attendu : `[DEMO] 12 article(s) de matériel de démonstration créé(s) ; les comptes et les mots de passe ne changent pas.`

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Running` (ou `Started`).

```
sudo docker compose ps
```

Attendu : `gmao-api` et `gmao-web` en `Up (healthy)`. `health: starting` : attendre une minute et relancer cette commande.

```
sudo bash recette.sh
```

Attendu : saisie visible du mot de passe commun des comptes de démonstration (celui noté à la 0.28.0), « Mot de passe reçu : 16 caractère(s). », dix lignes `OK` (contrôle 4 : version 0.31.0 ; contrôle 5 : `029_etape26, 45 table(s) sur 45, 28 colonne(s) nouvelle(s) sur 28, 6 passage(s) par l’affectation sur 6, 0 entité(s) sans corps de métier, 2 passage(s) du valideur sur 2` ; contrôle 6 : matériel et prêts refusés sans session), puis `BILAN : 10 contrôle(s) OK, 0 en échec.` Coller toute la sortie dans la conversation.

```
exit
```

Attendu : retour à l'invite `C:\Users\…>` du cmd.

## Essai d'installation directe sur la 0.29.0 (DV-217)

Fait le 14/12/2026 dans le bac à sable de Claude, Docker 29.10.1, images du `docker-compose.yml` (images de base prises sur un miroir et complétées du certificat du proxy du bac à sable, construction par le réseau de l'hôte ; Dockerfile de l'archive inchangés) :

1. 0.29.0 (étiquette `v0.29.0` du dépôt, `dist` construit avec les dépendances verrouillées) installée, deux entités, `demo.js` (25 comptes, quatre salles), une demande et une réservation confirmée ; `recette.sh` 10/10 ; `backup.sh`.
2. 0.31.0 posée sur la même base : `[DB] Migration 028_etape25 appliquée`, `[DB] Migration 029_etape26 appliquée`, `[APP] API 0.31.0` ; `demo.js --materiel` : 12 articles ; `recette.sh` 10/10 (`029_etape26`, 45 tables, 28 colonnes) ; demande et réservation de la 0.29.0 relues ; puis par l'API, au travers de nginx en HTTPS : prêt de 20 chaises et 4 tables accordé, demande de logistique « À qualifier » avec ses tâches, remise, retour avec une chaise manquante et une abîmée (33,00 € au barème de démonstration), demande de réparation créée, deux mises hors service, bon de prêt PDF lu par le demandeur.
3. Retour arrière vers la 0.29.0 sans restaurer la base : l'API 0.29.0 démarre ; son `recette.sh` 9/10, le contrôle 5 seul en échec (il voit les migrations nouvelles) ; une demande se dépose et prend son numéro ; la réservation est toujours là.
4. Base restaurée par la sauvegarde de l'étape 1 (quatre commandes de `docs/fr/EXPLOITATION.md`) : `recette.sh` 10/10.
5. Remontée en 0.31.0 sur la base restaurée : les deux migrations passent à nouveau ; `demo.js --materiel` ; `recette.sh` 10/10 ; parcours du prêt de l'étape 2 rejoué, identique.

Non essayé : l'installation sur NIXUS lui-même ; le travail sans réseau (certificat auto-signé), inchangé hors numéro de version.

## Retour arrière

Vers la 0.29.0, avec la sauvegarde prise plus haut : mêmes commandes avec `gmao-v0_29_0.tar.gz`, puis restauration de la base (`docs/fr/EXPLOITATION.md`, Restauration : quatre commandes) et des pièces (signatures et photos du retour). Sans restauration, la 0.29.0 tourne sur la base migrée (essayé en conteneurs) et ignore matériel et prêts ; retour toujours avec la sauvegarde du jour.

## Liste de contrôle à l'écran (recette courte des deux versions)

À l'adresse `https://192.0.2.10:18443`, recharger avec Ctrl+F5. Contrôles 1 à 5 : ceux de `NOTES_LIVRAISON_v0.30.0.md` (R1 à R3, catalogue et disponibilité, prêt et arbitrage, hors service et salle, téléphone). Puis ceux de la 0.31.0. C : fait par Claude dans Chrome, Thierry se connectant lui-même à chaque compte ; T : fait par Thierry.

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 6 | Nouveautés, barème, logistique | C | Bas du menu `v0.31.0` ; note de version : `agent.ac` une ligne de la 0.31.0, `gestionnaire-reservations.ac` trois, `responsable.ac` quatre ; Matériel, fiche « Chaise pliante (démo) » : « Barème » (manque 25,00 €, dégât 8,00 €) ; le prêt accordé au contrôle 3 (s'il commence dans les 14 jours) : fiche « Logistique : AC-DI-… » ; `responsable.ac`, Demandes de l'entité : cette demande « À qualifier » avec ses tâches datées |
| 7 | Remise et bon | C | `gestionnaire-reservations.ac`, Prêts, « Tous » : « Remettre le matériel » sur le prêt accordé ; quantités proposées ; « Remis à » : un nom ; « Remettre le matériel » ; signer sur l'écran, « Enregistrer » ; le prêt passe « Remis » et apparaît dans « Sortis » ; « Bon de prêt (PDF) » : signature imprimée ; `agent.ac` ouvre le même bon, sans les boutons de remise ni de retour |
| 8 | Retour et réparation | C | `gestionnaire-reservations.ac`, « Sortis », « Enregistrer le retour » : 2 chaises manquantes, 1 abîmée ; le total suit le barème (58,00 €) ; demande de réparation cochée ; « Enregistrer le retour » ; prêt « Rendu » ; Matériel, « Hors service » : deux lignes liées au prêt ; Demandes de l'entité : la demande de réparation ; Paramètres, Courriel : le courriel au demandeur « Retour du prêt … : matériel manquant ou abîmé » ; bon « de prêt et de retour » avec le montant |
| 9 | Téléphone | T | iPhone (Edge) et Android : Prêts, fenêtres « Remettre le matériel » et « Enregistrer le retour », fiche d'un prêt rendu lisibles sans défiler de côté ; signer au doigt |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.31.0 dans les deux `package.json` et `package-lock.json` ; note de version (une ligne pour tous, deux pour qui gère le matériel, une pour le service technique ; cachées si le module est éteint) |
| Tests | Voir le message de livraison et `ETAT.md` ; preuves d'échec (27 retraits) dans `docs/fr/SECURITE.md`, section 0.31.0 |
| Sécurité | `docs/fr/SECURITE.md`, section 0.31.0 ; cloison testée sur toutes les routes nouvelles ; quantités et montants contrôlés par le serveur ; nom de la personne qui reçoit, remarque du retour et images hors du journal |
| RGPD | Registre complété (`docs/fonctionnel/materiel-prets.md`) : remise et retour, signatures, photos du retour, demandes de logistique et de réparation |
| Bilinguisme | Écrans, messages, courriels, avis, bon de prêt (FR ou NL), aide et captures |
| Accessibilité | `npm run a11y` 0 erreur ; axe-core sans violation sur les fenêtres de remise et de retour et la fiche ; état et retard écrits, jamais par la couleur seule ; groupes de boutons radio nommés |
| Dépendances | Aucune nouvelle ; `npm audit --omit=dev --audit-level=high` : voir le message de livraison |
| API et MCP | 276 outils ; E-17 à quarante routes |
| Déploiement | Commandes ci-dessus, depuis la 0.29.0 ; essai d'installation directe, de retour arrière et de remontée en conteneurs ; aucune valeur réelle de l'hébergement dans l'archive |

## Questions RGPD (RGPD-12)

- **Données nouvelles** : nom de la personne qui reçoit le matériel ; qui a remis et repris, et quand ; quantités sorties, manquantes et abîmées, montants au barème ; remarque du retour ; signature (nom du signataire, image) à la remise et au retour ; photos du retour.
- **Finalités nouvelles** : savoir qui a emporté le matériel, prouver la remise et le retour, chiffrer un manque ou un dégât, faire réparer. **Destinataires nouveaux** : le demandeur (bon, photos, avis) ; le service technique (demandes de logistique et de réparation, sans l'objet ni le bénéficiaire du prêt) ; courriels en mode test.
- **Conservation** : avec le prêt, règle à fixer avec celle des réservations (DPO, formalisme mené en parallèle) ; photos supprimées réellement par qui gère.

## Simulé ou incomplet

- Facturation d'un manque ou d'un dégât (MAT-07) : étape 45 ; le montant est seulement calculé et imprimé.
- Courriels en mode test (DV-190) : rappels, retards et avis de retour lus dans le journal des courriels.
- Contrôle des téléphones par émulation (Chromium et WebKit de Playwright), jamais sur un vrai iPhone ou Android (contrôle 9 ci-dessus) ; signature au doigt jouée par test, pas sur un vrai écran tactile.
- Un prêt joint à une réservation a sa propre demande de logistique, séparée de celle des services de la salle.
