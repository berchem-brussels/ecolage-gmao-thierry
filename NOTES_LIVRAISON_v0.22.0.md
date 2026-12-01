# Notes de livraison 0.22.0

30/11/2026 · GMAO communale · Étape 18 : interface des ouvriers (« Ma journée »), avec R4 et R5 du test orienté utilisateur, le rôle Lecteur, les avis à l'ouvrier et les documents de référence de l'aide

## Périmètre

Version de l'étape 18 (DV-206), découpée en dix points avec un « go » chacun (DV-208 à DV-212). Deux migrations, une permission nouvelle, un réglage nouveau, quatorze outils MCP nouveaux (194), aucune dépendance nouvelle.

- **R4 (DV-208)** : une demande « À qualifier », déjà annoncée « nouvelle » au service technique, ne donne plus l'alerte « échéance proche » tout de suite ; l'alerte part seulement si elle n'est toujours pas qualifiée à mi-délai de prise en charge.
- **R5 (DV-208)** : plus d'avis « Qualifiée » pour l'agent ; un avis de suivi pas encore lu est remplacé par le suivant sur la même demande (une ligne par demande dans la cloche) ; même règle pour les courriels du suivi, l'accusé de réception part toujours.
- **Lecteur (M-17)** : le rôle « Lecteur » lit les demandes de l'entité, leurs tâches, leur fil et leur historique, sans rien modifier.
- **« Ma journée » (OUV-01, OUV-14, DV-209)** : écran de l'ouvrier et du chef d'équipe, sur téléphone ou ordinateur : onglets « Aujourd'hui », « À venir », « En retard », une carte par tâche ; le chef d'équipe voit aussi son équipe et agit pour elle (« pour » au journal). Premier gros bouton de l'accueil de l'ouvrier.
- **Fiche d'intervention (OUV-02, OUV-03, DV-210)** : lieu, accès et clé, ce qui est demandé, consignes, numéro du demandeur s'il l'a donné, pièces de la demande (jamais le fil ni les notes internes) ; gros boutons « Démarrer », « Pause », « Reprendre », « Terminer » (confirmé), « Je l'ai déjà faite » ; « Corriger les heures » le jour même ; temps travaillé sans les pauses.
- **Photos avant et après (OUV-04, DV-211)** : cinq par tâche (réglable dans Réglages de l'entité), réduites et sans métadonnées, visibles par le service technique et, si la qualification le permet, par le demandeur.
- **Accès et clé, téléphone (DV-210)** : champ « Accès et clé » d'un lieu dans Patrimoine (jamais un code) ; « Mon téléphone » dans le menu du compte, facultatif.
- **Avis à l'ouvrier (OUV-13)** : tâche confiée, modifiée, retirée ou annulée, par la cloche et le courriel (mode test).
- **Documents de référence (AID-01)** : onglet de l'aide, documents par entité, visibles selon les rôles choisis, fichiers PDF, JPEG ou PNG en français, en néerlandais ou bilingues, retrait avec motif ; gérés par le responsable (écarts E-58 et E-59, à trancher).
- **Vie privée (RGPD-05, RGPD-06)** : aucune géolocalisation (le navigateur la refuse), aucun classement ni total des heures par ouvrier.
- Aide (fiches « Ma journée », Accueil, Patrimoine, Mode d'emploi ; cinq captures nouvelles et une refaite par langue), visite guidée (étapes de l'ouvrier et du lecteur), assistant, `mobile:check` (compte ouvrier), `recette.sh` (contrôles 3, 5, 6).
- Quatre défauts trouvés avant la livraison et corrigés : « 0 » affiché sous « Pause » ; onglet néerlandais « En retard » et son compteur coupés à 320 px (« Te laat ») ; photo de l'endroit absente de la fiche d'intervention (le serveur la rendait, l'écran ne la montrait pas) ; rouge du bord d'une tâche en danger codé en dur au lieu du rouge du thème.
- Notes de la 0.21.5 (recette du 26/11/2026, DV-204) : l'écran dit « Voir les autres (N) » et non « Autres demandes du bâtiment (N) » ; « Revoir la visite guidée » est dans la page « Mode d'emploi et FAQ », pas dans le panneau « Aide » de l'en-tête.
- Note de version : cinq lignes (deux pour tous, une pour l'ouvrier, une pour le service technique, une pour le responsable).
- Tests : serveur 776 (705 en 0.21.5), interface 449 (421 en 0.21.5) ; preuves d'échec dans `docs/fr/SECURITE.md`, section 0.22.0.

## Commandes de mise à jour

Une commande à la fois ; on attend le résultat avant la suivante. La 0.22.0 s'installe sur la 0.21.5. **Avec migrations, sans relance de `demo.js`** : le mot de passe de démonstration du 19/11/2026 reste valable.

**Dans le cmd du PC** (invite `C:\Users\…>`, jamais dans la session SSH du NAS). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_22_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_22_0.tar.gz 100% …` (environ 15 Mo). Si « Connection timed out » sur le port 22, relancer la même commande.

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
sudo mv /tmp/gmao-v0_22_0.tar.gz .
```

Attendu : demande du mot de passe, puis aucune sortie.

```
ls -l gmao-v0_22_0.tar.gz
```

Attendu : le fichier listé avec la taille donnée dans le message de livraison. Sinon, s'arrêter : rien n'a été modifié.

```
sudo bash backup.sh
```

Attendu : `[gmao] … : sauvegarde terminée (photos copiées, pièces jointes copiées), N sauvegardes de la base conservées.` **Noter le nom de la sauvegarde du jour** : un retour arrière la restaure.

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_22_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.22.0.md frontend/src/pages/MaJourneePage.tsx
```

Attendu : les deux chemins affichés, sans « No such file ».

```
sudo docker compose build
```

Attendu, après une à cinq minutes : `naming to docker.io/library/gmao-api` et `naming to docker.io/library/gmao-web` (ou `Image … Built`), sans erreur.

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Started`.

```
sudo docker logs gmao-api --tail 30
```

Attendu : `[DB] Migration 019_interventions appliquée`, `[DB] Migration 020_documents appliquée`, puis `[APP] API 0.22.0 sur le port 3001`. Coller les lignes dans la conversation.

```
sudo docker compose ps
```

Attendu : `gmao-api` et `gmao-web` en `Up (healthy)`.

```
sudo bash recette.sh
```

Attendu : saisie visible du mot de passe commun de démonstration (celui du 19/11/2026, inchangé), « Mot de passe reçu : N caractère(s). », neuf lignes `OK` (contrôle 3 : capture « Ma journée » ; contrôle 5 : `020_documents`, 14 tables, 7 colonnes ; contrôle 6 : interventions et documents refusés sans session), puis `BILAN : 9 contrôle(s) OK, 0 en échec.` Coller toute la sortie dans la conversation.

```
exit
```

Attendu : retour à l'invite du cmd du PC.

**Retour arrière** : la 0.21.5 redémarre sur la base migrée (essayé sur une copie locale : connexion, listes, fiches, tâches, planning) mais ignore les photos des tâches, les documents et les pauses, et le lecteur n'y lit plus les demandes. Recommandé : mêmes commandes avec `gmao-v0_21_5.tar.gz`, puis restauration de la sauvegarde du jour (`APRES-DEPLOIEMENT.md`, section 4).

## Liste de contrôle à l'écran

À l'adresse `https://192.0.2.10:18443`, recharger avec Ctrl+F5. C : fait par Claude dans Chrome (écritures après l'accord de Thierry) ; T : Thierry.

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés | C | `agent.ac` : deux lignes 0.22.0 ; `ouvrier.ac` : trois ; `responsable.ac` : quatre ; FR et NL |
| 2 | Affectation et avis | C | `responsable.ac` : une tâche d'une demande qualifiée confiée à `ouvrier.ac` pour aujourd'hui ; `ouvrier.ac` : cloche « tâche confiée », lien vers la fiche d'intervention |
| 3 | « Ma journée » | C | `ouvrier.ac` : accueil avec « Ma journée (n) » en premier ; onglets « Aujourd'hui », « À venir », « En retard » ; la tâche du contrôle 2 sur une carte |
| 4 | Fiche d'intervention | C | Lieu et sa photo (si le lieu ou son bâtiment en a une), « Accès et clé » (après l'avoir noté sur le bâtiment dans Patrimoine avec `responsable.ac`), demande, consignes ; ni fil ni note interne |
| 5 | Boutons et heures | C | « Démarrer », « Pause », « Reprendre », « Terminer » confirmé : la demande passe « Travaux terminés » si c'était la dernière tâche ; « Corriger les heures » ; temps travaillé sans la pause |
| 6 | Photos | T | Sur la fiche d'intervention, une photo avant et une après, déposées depuis le PC (photos de démonstration, jamais dans l'archive) ; vignettes ; « Photos de l'intervention » sur la fiche de la demande chez `responsable.ac` |
| 7 | Téléphone | C | `agent.ac` : « Mon téléphone » (numéro fictif) ; le numéro apparaît sur la fiche d'intervention de sa demande |
| 8 | Documents de référence | T puis C | `responsable.ac` : Aide, « Documents de référence », « Ajouter un document » (rôle Ouvrier coché), dépôt d'un PDF de démonstration ; `ouvrier.ac` le voit et le télécharge ; `agent.ac` ne le voit pas |
| 9 | Lecteur | C | `lecteur.ac` : « Demandes de l'entité » en lecture seule, aucun bouton d'action ; visite guidée : étape « Lecture des demandes » |
| 10 | Cloche moins remplie (R4, R5) | C | Demande déposée par `agent.ac` : chez `responsable.ac`, avis « nouvelle » sans « échéance proche » ; chez `agent.ac`, pas d'avis « Qualifiée » après la qualification |
| 11 | Cloison | C | `gestionnaire.cpas` : la tâche et la fiche d'intervention de l'AC refusées |
| 12 | Téléphone (émulation) | T | Chrome F12 puis Ctrl+Maj+M, iPhone et Android : « Ma journée », fiche, boutons, bouton de langue |

## Liste de contrôle du standard

| Point | État |
| --- | --- |
| Cloison AC et CPAS | Tâches, interventions, pauses, heures, photos et documents contrôlés côté serveur ; `cloison.test.js`, `interventions.test.js`, `photos-taches.test.js`, `documents.test.js` |
| Bilinguisme | Écrans, aide, note, avis, courriels, documents en FR et en NL (`help:check`, `i18n.test.ts`, `notes-version.test.js`) |
| Accessibilité | Cibles de 48 px, boutons nommés, axe-core FR et NL ; `npm run a11y` 0 |
| API et MCP | Quatorze outils (194), parité testée ; dépôt et fichier d'une photo de tâche et d'un document hors MCP (E-17, treize routes) |
| Journal d'audit | Pauses, heures, photos, téléphone, accès, documents : jamais de texte libre, de numéro ni de nom de fichier |
| Aide | Quatre fiches et six captures FR et NL ; `help:check` 11/11 |
| Téléphones, tablette, bureau | `mobile:check` avec le compte ouvrier : voir `ETAT.md`, section 2 |
| Tests | Serveur 776, interface 449 (+1) ; preuves d'échec dans `docs/fr/SECURITE.md` |
| Dépendances | Aucune nouvelle ; E-50 et E-09 acceptés pour l'écolage |

## Questions RGPD

- Données nouvelles : téléphone professionnel facultatif, pauses et heures corrigées des tâches, photos avant et après, texte « Accès et clé » d'un lieu ; registre dans `docs/fonctionnel/interventions.md`, à porter au registre et à l'analyse d'impact par le DPO.
- Aucune position, aucun classement ni total des heures par ouvrier (RGPD-05, RGPD-06) ; le navigateur refuse la géolocalisation.
- Photos : consigne à l'écran (ni personne, ni plaque lisible) ; suppression réelle ; photos de démonstration jamais dans l'archive ni le dépôt.

## Simulé ou incomplet

- Pas de vrai téléphone (DV-206) : émulation de Chrome et `mobile:check` (Chromium et WebKit) ; la prise de photo réelle par l'appareil photo d'un téléphone n'est pas jouée.
- nginx, l'en-tête `Permissions-Policy` et la limite de 11 Mo sur le dépôt d'un document ne sont pas contrôlés dans le bac à sable (pas de Docker) : à voir sur NIXUS (contrôles 6 et 8).
- Courriels en mode test : les avis à l'ouvrier se lisent dans le journal des courriels.
- Écarts E-58 (documents gérés par le responsable de l'entité, pas par l'administrateur) et E-59 (pas de fichier Word) ouverts, décision de Thierry.
