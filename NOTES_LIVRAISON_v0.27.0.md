# Notes de livraison 0.27.0

08/12/2026 · GMAO communale · Étapes 22 et 23 : salles et réservations, séries, remarques de la recette de la 0.26.0

## Périmètre

Étapes 22 et 23 du planning, groupées (DV-215), en quatre points avec un « go » chacun (DV-223). Cadence accélérée : **livrée en archive seulement**. GitHub et NIXUS la reçoivent avec la 0.28.0 (étape 24).

**Dernière version installée sur NIXUS : 0.26.0** (07/12/2026). La 0.27.0, puis la 0.28.0, s'installent directement dessus (règle de Renaud, DV-217) : la migration `025_salles` passe au premier démarrage, avec celle de la 0.28.0 s'il y en a une. Essai fait le 08/12/2026 en conteneurs sur une installation 0.26.0 garnie (voir plus bas).

Ce qui arrive pour les utilisateurs :

- **Point 0, remarques de la recette de la 0.26.0** (DV-222) : « Mes notifications » ne propose plus que les avis que la personne peut recevoir avec ses rôles (R1) ; la barre des actions groupées reste en place au-dessus du tableau, « Aucune demande cochée » et boutons grisés tant que rien n'est coché, plus rien ne se décale (R2) ; un seul nom pour l'état « externe » : « Confiée à une entreprise extérieure » (R3). Rejoués à cette occasion : le bon joint au courriel du prestataire (heure d'impression corrigée : `07/12/2026 à 18:53`), l'impression des listes (barre, filtres et trait gris qui s'imprimaient, corrigés), l'alerte de garde hors des heures.
- **Salles** (étape 22 ; SAL-01, SAL-02, M-15) : menu « Salles » pour toute personne de l'entité : catalogue, recherche d'un créneau (date, heures, nombre de personnes, configuration, équipements, accès PMR), fiche de la salle avec sa photo, ses règles, ses horaires et la grille de la semaine (sur téléphone, une ligne par jour) ; groupe « Salles » dans la recherche globale. Une salle est un local du Patrimoine. Le responsable et le gestionnaire des réservations (permission nouvelle `salles:gerer`) créent et règlent les salles : capacités par configuration, équipements, PMR, règles FR et NL, tampons, durées, prévenance, délai d'annulation, horaires, confirmation immédiate ou après validation.
- **Réservations** (étape 23 ; SAL-03, SAL-05, SAL-06, SAL-12, SAL-13) : « Réserver » depuis un résultat ou la fiche : trois étapes (créneau, détails, services et récapitulatif) ; jamais deux réservations sur le même créneau, tampons compris (une réservation en attente bloque aussi) ; un refus dit les heures occupées, jamais par qui ; numéro `AC-RS-2026-00001` ; bénéficiaire interne ou tiers (nom exigé) ; validation avec motif de refus ; annulation par le demandeur jusqu'au délai de la salle. Menu « Mes réservations » ; « À valider (n) » et « Toutes » pour qui gère, avec export et impression. Quatre avis : « à valider », « confirmée », « refusée », « annulée ».
- **Séries** (point 3 ; SAL-04) : « Répéter » chaque semaine ou chaque mois jusqu'à une date (52 dates au plus) ; avant de confirmer, la liste des dates : « Libre » en vert ou la raison en rouge (occupée, fermée, hors des règles) ; « Réserver ces N dates » n'enregistre que les dates possibles ; un seul avis à qui gère ; « Confirmer la série » et « Annuler la suite de la série » en une fois.
- Données de démonstration : les locaux « salle de réunion » et « classe » de démonstration deviennent des salles (la première de chaque entité confirmée tout de suite, les autres à valider) à la relance de `demo.js`.
- Migration `025_salles` ; permission `salles:gerer` ; module « Salles » rendu disponible et actif ; quinze outils MCP (234) ; une route de plus hors MCP (E-17, trente et une : export des réservations) ; aucune dépendance nouvelle ; `nginx.conf` inchangé.
- Aide (« Salles » : cinq procédures ; « Réservations » : quatre ; huit captures nouvelles et deux refaites, FR et NL), assistant (trois intentions), `mobile:check` (huit écrans), `recette-api.js` (contrôles 5, 6 et 9), documentation FR, NL, EN, fiche fonctionnelle `docs/fonctionnel/salles-reservations.md`, note de version (trois lignes).
- Défauts trouvés et corrigés avant livraison : volets d'une réservation et d'une salle à 320 px (titre écrasé, boutons hors de l'écran) ; choix « Mes réservations / À valider / Toutes » plus large que l'écran en NL dans WebKit ; liste des réservations plus large qu'une tablette (768 px) ; prochaines réservations dans l'ordre inverse ; contrôle 9 de `recette.sh` qui pouvait compter la connexion d'un passage précédent (probable au second passage du 07/12/2026 sur NIXUS) ; une seule salle de démonstration dans l'AC.

**Avis de sécurité, à décider (E-50, DV-72)** : depuis le 07/12/2026, `npm audit` signale un avis **haut** sur `unzipper` 0.10.14 (GHSA-2756-j7rr-9464, écriture hors du dossier à la lecture d'une archive ZIP), apporté par `exceljs`. La GMAO n'en lit jamais (elle écrit ses fichiers Excel) : chemin non emprunté. Le correctif (0.12.4) est hors de la plage d'`exceljs` : il faudrait forcer la version (`overrides`), ce qui demande l'accord de Renaud. Sans décision, le travail `tests` de GitHub sera rouge à l'étape d'audit au prochain envoi (0.27.0 et 0.28.0), sans changement du code.

## Commandes de mise à jour

À jouer avec la 0.28.0, dont la note reprendra ces commandes avec son archive. Si Thierry décide d'installer la 0.27.0 seule : depuis la 0.26.0, une commande à la fois ; on attend le résultat avant la suivante. **Avec une migration (`025_salles`), sans dépendance nouvelle, avec relance de `demo.js`** (salles de démonstration, nouveau mot de passe commun). Les deux images se reconstruisent ; `nginx.conf` inchangé.

**Dans le cmd du PC** (invite `C:\Users\…>`, jamais dans la session SSH du NAS). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_27_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_27_0.tar.gz 100% …` (environ 19 Mo).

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
sudo mv /tmp/gmao-v0_27_0.tar.gz .
```

Attendu : demande du mot de passe, puis aucune sortie.

```
ls -l gmao-v0_27_0.tar.gz
```

Attendu : le fichier listé avec la taille donnée dans le message de livraison. Sinon, s'arrêter : rien n'a été modifié.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.26.0",`. Une autre version : s'arrêter et coller la ligne dans la conversation.

```
sudo bash backup.sh
```

Attendu : `[gmao] … : sauvegarde terminée (…), N sauvegardes de la base conservées.` Noter l'heure : c'est la sauvegarde du retour arrière.

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_27_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.27.0.md backend/src/services/reservations.js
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

Attendu : `[DB] Migration 025_salles appliquée`, puis `[APP] API 0.27.0 sur le port 3001`. Coller les lignes dans la conversation.

```
sudo docker compose stop api
```

Attendu : `Container gmao-api Stopped`.

```
sudo docker compose run --rm api node src/demo.js
```

Attendu : `[DEMO] 25 comptes de démonstration prêts.`, la liste des adresses, `[DEMO] 4 salle(s) de démonstration créée(s) (la première confirmée tout de suite, les autres à valider).` (le nombre dépend des locaux de démonstration), puis le mot de passe commun, affiché une seule fois : le noter, il sert à `recette.sh` et à la recette.

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Running`.

```
sudo docker compose ps
```

Attendu : `gmao-api` et `gmao-web` en `Up (healthy)`. `gmao-web` en `health: starting` : attendre une minute et relancer cette commande.

```
sudo bash recette.sh
```

Attendu : saisie visible du nouveau mot de passe commun, « Mot de passe reçu : 16 caractère(s). », dix lignes `OK` (contrôle 4 : version 0.27.0 ; contrôle 5 : `025_salles, 32 table(s) sur 32, 19 colonne(s) nouvelle(s) sur 19, 6 passage(s) par l’affectation sur 6, 0 entité(s) sans corps de métier, 2 passage(s) du valideur sur 2` ; contrôle 9 : la connexion du contrôle 7, avec son heure), puis `BILAN : 10 contrôle(s) OK, 0 en échec.` Coller tout dans la conversation.

```
exit
```

Attendu : retour à l'invite `C:\Users\…>` du cmd.

## Essai d'installation directe sur la 0.26.0 (DV-217)

Fait le 08/12/2026 dans le bac à sable de Claude, Docker 29.9.3, images du `docker-compose.yml` (images de base prises sur un miroir et complétées du certificat du proxy du bac à sable, Dockerfile de l'archive inchangés) :

1. Archive 0.26.0 installée, base de démonstration à deux entités (AC, CPAS) garnie par la 0.26.0 : `recette.sh` de la 0.26.0, 10/10.
2. `backup.sh`, puis la 0.27.0 posée par les commandes ci-dessus : `[DB] Migration 025_salles appliquée`, `[APP] API 0.27.0` ; `demo.js` relancé : quatre salles ; `recette.sh` 10/10.
3. Au travers de nginx en HTTPS : réservation confirmée tout de suite dans une salle de l'AC ; même salle sur un créneau qui chevauche : refusée (`RESERVATION_CONFLIT`) ; série hebdomadaire de quatre dates dans une salle à valider, aperçu puis réservation ; « Confirmer la série » par le gestionnaire des réservations ; export CSV de « Toutes » ; salle de l'AC lue depuis le CPAS : refusée (403) ; « Annuler la suite de la série ».
4. Retour arrière vers la 0.26.0 (images 0.26.0 reconstruites, base migrée gardée, sans restaurer) : l'API 0.26.0 démarre ; son `recette.sh` 9/10, le contrôle 5 seul en échec (il voit `025_salles`) ; une demande se dépose et prend son numéro (`AC-DI-2026-00004`) : la table des numéros refaite par la migration convient à la 0.26.0 ; salles et réservations restent en base, invisibles.
5. La 0.27.0 reposée sans migration : 10/10, réservations retrouvées ; `recette.sh` rejoué deux fois à la suite : chaque passage trouve sa propre connexion au contrôle 9.

Non essayé : l'installation sur NIXUS lui-même ; la restauration de la base après un retour arrière (procédure inchangée depuis la 0.12.0).

## Retour arrière

Vers la 0.26.0, avec la sauvegarde prise plus haut : mêmes commandes avec `gmao-v0_26_0.tar.gz`, puis restauration de la base (`docs/fr/EXPLOITATION.md`, Restauration : quatre commandes). Sans restauration, la 0.26.0 tourne sur la base migrée (essayé en conteneurs) : son contrôle 5 est en échec, seul ; salles et réservations restent en base, invisibles.

## Liste de contrôle à l'écran (recette courte)

À jouer après l'installation de la 0.28.0, à l'adresse `https://192.0.2.10:18443`, recharger avec Ctrl+F5. Cinq contrôles au plus (DV-215). C : fait par Claude dans Chrome, Thierry se connectant lui-même à chaque compte ; T : fait par Thierry.

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés et R1 | C | Bas du menu à la nouvelle version ; note 0.27.0 : `agent.ac` deux lignes (menu « Salles », préférences et impression), `gestionnaire-reservations.ac` trois lignes ; menu « Salles » et « Mes réservations » ; `agent.ac`, « Mes notifications » : seulement les avis d'un demandeur (dépôt, suivi, réservations), aucun avis du service technique |
| 2 | Salle et réservation | C | `agent.ac`, Salles : chercher un mercredi 10:00–12:00 pour 6 personnes ; ouvrir la salle confirmée tout de suite (fiche, règles, semaine) ; « Réserver » : trois étapes, « Confirmer la réservation » : numéro `AC-RS-2026-…`, « Confirmée » ; refaire 10:30–11:30 le même jour : refus qui donne les heures occupées, la saisie reste |
| 3 | Série et validation | C | `agent.ac`, salle à valider : « Répéter » chaque semaine, jusqu'à quatre semaines plus tard, après avoir réservé l'une de ces dates par un autre compte : la liste montre cette date en rouge (« occupée ») et les autres « Libre » ; « Réserver ces N dates » ; `gestionnaire-reservations.ac` : un seul avis dans la cloche, « À valider (n) », « Confirmer la série » ; `agent.ac` : un avis « confirmée » |
| 4 | Annulation, export, impression | C | `agent.ac` : « Annuler la suite de la série » sur la deuxième date ; `gestionnaire-reservations.ac`, Réservations, « Toutes » : export CSV (numéro, salle, créneau, état ; pas de contact d'un tiers) et « Imprimer » (aperçu du navigateur, sans barre ni filtres) |
| 5 | R2, R3 et téléphone | C | `responsable.ac`, Demandes de l'entité : barre « Aucune demande cochée » au-dessus du tableau, boutons grisés, rien ne bouge en cochant une ligne ; fiche de `AC-DI-2026-00028` (tâche confiée au prestataire) : « Confiée à une entreprise extérieure » ; émulation iPhone (F12, Ctrl+Maj+M) : Salles, fiche et « Mes réservations » tiennent dans l'écran |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.27.0 dans les deux `package.json` et `package-lock.json` ; note de version (trois lignes, dont deux liées au module « Salles ») |
| Tests | Serveur et interface : voir le message de livraison et `ETAT.md` ; preuves d'échec (17 retraits) dans `docs/fr/SECURITE.md`, section 0.27.0 |
| Sécurité | `docs/fr/SECURITE.md`, section 0.27.0 ; salles et réservations aux contrôles de cloison (exhaustivité comprise) ; aucune double réservation contrôlée dans la transaction |
| RGPD | Registre dans `docs/fonctionnel/salles-reservations.md` ; objet d'une occupation et contact d'un tiers minimisés |
| Bilinguisme | Textes, avis, courriels, règles des salles et messages d'erreur en FR et en NL (test de garde-fou des messages) |
| Accessibilité | `npm run a11y` 0 erreur ; dates d'une série en liste, raison écrite en plus de la couleur |
| Dépendances | Aucune nouvelle ; avis haut sur `unzipper` sous `exceljs` (E-50), forçage soumis à Renaud |
| API et MCP | 234 outils ; E-17 étendu (trente et une routes) ; séries en deux outils (aperçu, réservation) |
| Déploiement | Commandes ci-dessus, depuis la 0.26.0 ; essai d'installation directe et de retour arrière en conteneurs ; aucune valeur réelle de l'hébergement dans l'archive |

## Questions RGPD (RGPD-12)

- **Données nouvelles** : salles (sans donnée personnelle) ; réservations : demandeur, bénéficiaire interne ou nom et contact d'un tiers, objet, nombre de personnes, remarque, services demandés, décision et motif de refus, annulation ; séries. Aucune donnée de santé ; ni objet, ni bénéficiaire, ni motif au journal.
- **Finalité nouvelle** : gérer l'occupation des salles de l'entité (SAL-01 à SAL-13). Les autres personnes de l'entité ne voient que les heures occupées ; l'objet, le demandeur et l'état ne sont lus que par le demandeur et par qui gère les salles.
- **Destinataire nouveau** : aucun hors de l'entité. Le contact d'un tiers est lu sur la fiche par qui gère, jamais exporté. Conservation à fixer avec les autres données (D-09, étape 41). À porter au registre et à l'analyse d'impact (DPO).

## Simulé ou incomplet

- Participants d'une réunion (SAL-03), invitations et flux iCalendar (SAL-08), fermetures d'une salle (SAL-11) : étape 24 ; services demandés cochés et gardés, sans tâche avant l'étape 24 (SAL-07) ; tarif et caution en L7 (SAL-14).
- Grille de la semaine : ni jours fériés, ni fermetures, ni tampons montrés ; un créneau un jour férié se réserve si la salle est ouverte ce jour-là.
- Pas de modification d'une réservation : annuler et refaire.
- Courriels des avis : mode test, jamais envoyés (DV-190).
- Passage à l'heure d'été et retour à l'heure d'hiver d'une série : joués dans les tests, jamais un vrai week-end de changement d'heure.
- Vrai téléphone : non joué (émulation de Chrome et WebKit de `mobile:check`).
