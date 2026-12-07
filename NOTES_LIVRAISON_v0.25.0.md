# Notes de livraison 0.25.0

04/12/2026 · GMAO communale · Étape 21 A : bons de travail PDF, tâche confiée à un prestataire et envoi par courriel, garde, préférences de notification et résumé quotidien

## Périmètre

Étape 21 A du planning, seule, en quatre points avec un « go » chacun (DV-220). Cadence accélérée (DV-215) : **livrée en archive seulement**. GitHub et NIXUS la reçoivent avec la 0.26.0 (étape 21 B).

**Dernière version installée sur NIXUS : 0.24.0.** La 0.25.0, puis la 0.26.0, s'installent directement dessus (règle de Renaud, DV-217) : la migration `023_etape21a` passe au premier démarrage, avec celle de la 0.26.0 s'il y en a une. Essai fait le 04/12/2026 en conteneurs sur une installation 0.24.0 garnie (voir plus bas).

Ce qui arrive pour les utilisateurs :

- **Point 0** : défaut D1 de la recette de la 0.24.0 corrigé sans 0.24.1 (DV-219) : ce qu'un ouvrier a fait sans réseau part aussi quand il revient sur l'application, et au plus tard 30 secondes après le retour du réseau, sans recharger la page. Sur téléphone, une ligne au-dessus des grands champs de texte rappelle qu'on peut dicter avec le micro du clavier (21 champs) ; question « Comment dicter au lieu de taper ? » dans l'aide.
- **Tâche confiée à un prestataire** (EXT-01, EXT-03) : « Confier à » propose « Prestataire » (prestataires actifs de l'entité) ; la demande passe « Confiée à une entreprise extérieure ». Sous la tâche : référence du bon de commande ou du marché, coût prévu et réel, rapports du prestataire (PDF, JPEG ou PNG, dix au plus). La tâche se termine par le service, sans heures ; elle n'apparaît ni dans le planning ni dans « Ma journée ».
- **Envoi au prestataire** (EXT-02, RGPD-11) : « Envoyer au prestataire » : courriel dans sa langue, bon de travail PDF joint (sans accès ni clé), photos cochées, message ; le nom et le téléphone du demandeur seulement si la case est cochée (décochée par défaut). Le courriel reste en mode test : il est lisible au journal des courriels, rien ne part.
- **Bons de travail** (PLA-07) : « Bon de travail (PDF) » sous chaque tâche ; « Bon du jour (PDF) » de chaque ouvrier dans le planning en vue jour et dans « Ma journée » ; FR ou NL selon l'ouvrier ou le prestataire.
- **Garde** (PLA-09) : panneau « Gardes » sous le planning (gestionnaire, responsable) ; une demande en priorité absolue qui arrive hors des heures de service (danger à l'arrivée, qualification P1) avertit les personnes de garde, par la cloche et le courriel ; bandeau « Vous êtes de garde jusqu'au … » dans « Ma journée ».
- **« Mes notifications »** (NOT-03, NOT-05), dans le menu du nom : cloche et courriel de chaque avis ; résumé quotidien (un courriel par jour, après 07:00) ; trois avis ne se désactivent pas (danger parti sans validation, danger d'une demande nouvelle, garde).
- Migration `023_etape21a` ; dépendance `pdfkit` 0.21.0 ; onze outils MCP (210) ; quatre routes de fichiers de plus hors MCP (E-17, vingt) ; catalogue du cycle de vie à 53 passages ; aucune permission nouvelle.
- Aide (trois fiches et le mode d'emploi, trois captures nouvelles en FR et NL), assistant (cinq intentions), `mobile:check`, `recette-api.js` (contrôle 5), documentation, note de version (cinq lignes).
- Défaut trouvé à la relecture et corrigé avant livraison : le dépôt d'un rapport de prestataire passait par la limite de 1 Mo de nginx ; un PDF de 2 Mo aurait été refusé par nginx sur NIXUS (constaté en conteneurs). Il passe par le bloc à 11 Mo, comme les autres dépôts.

## Commandes de mise à jour

À jouer avec la 0.26.0, dont la note reprendra ces commandes avec son archive. Si Thierry décide d'installer la 0.25.0 seule : depuis la 0.24.0, une commande à la fois ; on attend le résultat avant la suivante. **Avec une migration et une dépendance nouvelle, installée par la construction de l'image, sans relance de `demo.js`** : le mot de passe de démonstration du 19/11/2026 reste valable.

**Dans le cmd du PC** (invite `C:\Users\…>`, jamais dans la session SSH du NAS). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_25_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_25_0.tar.gz 100% …` (environ 16 Mo).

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
sudo mv /tmp/gmao-v0_25_0.tar.gz .
```

Attendu : demande du mot de passe, puis aucune sortie.

```
ls -l gmao-v0_25_0.tar.gz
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
sudo tar xzf gmao-v0_25_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.25.0.md backend/src/services/bon-travail.js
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

Attendu : `[DB] Migration 023_etape21a appliquée`, puis `[APP] API 0.25.0 sur le port 3001`. Coller les lignes dans la conversation.

```
sudo docker compose ps
```

Attendu : `gmao-api` et `gmao-web` en `Up (healthy)`. `gmao-web` en `health: starting` : attendre une minute et relancer cette commande.

```
sudo bash recette.sh
```

Attendu : saisie visible du mot de passe commun de démonstration, « Mot de passe reçu : N caractère(s). », dix lignes `OK` (contrôle 4 : version 0.25.0 ; contrôle 5 : `023_etape21a`, 23 tables sur 23, 16 colonnes sur 16, 6 passages par l'affectation sur 6), puis `BILAN : 10 contrôle(s) OK, 0 en échec.` Coller tout dans la conversation.

```
exit
```

Attendu : retour à l'invite `C:\Users\…>` du cmd.

## Essai d'installation directe sur la 0.24.0 (DV-217)

Fait le 04/12/2026 dans le bac à sable de Claude, Docker 29.9.3, images du `docker-compose.yml` (nginx 1.27.5, Node 20.19.5 ; images de base prises sur un miroir et complétées du certificat du proxy du bac à sable, Dockerfile de l'archive inchangés) :

1. Archive 0.24.0 installée, base de démonstration à deux entités (AC, CPAS) garnie par la 0.24.0 : `recette.sh` de la 0.24.0, 10/10.
2. `backup.sh`, puis la 0.25.0 posée par les commandes ci-dessus : `[DB] Migration 023_etape21a appliquée`, `[APP] API 0.25.0` ; `recette.sh` 10/10.
3. Au travers de nginx en HTTPS, `responsable.ac` : tâche de `AC-DI-2026-00005` confiée à un prestataire (demande « externe ») ; rapport PDF de 2 Mo accepté ; rapport de 10,5 Mo refusé par l'application « Contenu trop volumineux. » ; envoi au prestataire retenu en mode test ; garde inscrite ; préférences lues.
4. Même essai avec le `nginx.conf` d'avant la correction : le rapport de 2 Mo est refusé par nginx (page « 413 Request Entity Too Large », hors de l'application). Image remise ensuite, 10/10.

5. Retour arrière vers la 0.24.0 (images 0.24.0 reconstruites, base migrée gardée) : l'API 0.24.0 démarre ; son `recette-api.js` passe 5 contrôles sur 6, le contrôle 5 seul en échec (il voit `023_etape21a` et 6 passages par l'affectation au lieu de 2) ; la demande confiée à un prestataire reste « Confiée à une entreprise extérieure ». La 0.25.0 reposée ensuite : 10/10.

Non essayé : l'installation sur NIXUS lui-même ; la restauration de la base après un retour arrière (procédure inchangée depuis la 0.12.0).

## Retour arrière

Vers la 0.24.0, avec la sauvegarde prise plus haut : mêmes commandes avec `gmao-v0_24_0.tar.gz`, puis restauration de la base (`docs/fr/EXPLOITATION.md`, Restauration : quatre commandes). Sans restauration, la 0.24.0 tourne sur la base migrée (essayé en conteneurs) : son contrôle 5 est en échec, seul ; prestataires des tâches, gardes et préférences restent en base, invisibles ; une demande confiée à un prestataire reste « Confiée à une entreprise extérieure ».

## Liste de contrôle à l'écran (recette courte)

À jouer après l'installation de la 0.26.0, à l'adresse `https://192.0.2.10:18443`, recharger avec Ctrl+F5. Cinq contrôles au plus (DV-215). C : fait par Claude dans Chrome ; T : fait par Thierry.

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés | C | Bas du menu à la nouvelle version ; note 0.25.0 : `agent.ac` deux lignes (dictée, « Mes notifications ») ; `responsable.ac` quatre (plus prestataire et bons, gardes) ; `ouvrier.ac` trois (plus bon du jour et garde) ; FR et NL |
| 2 | Prestataire et envoi | C | `responsable.ac`, une demande qualifiée : « Confier à » → « Prestataire », une date : la demande passe « Confiée à une entreprise extérieure » ; référence et coût prévu ; « Joindre un rapport » (PDF de 2 Mo : accepté) ; « Envoyer au prestataire », case du demandeur décochée : envoi « simulé » ; `admin`, Journal des courriels : le courriel du prestataire avec le bon en pièce jointe ; le bon ne porte ni accès ni nom du demandeur |
| 3 | Bons de travail | C | Une tâche d'ouvrier : « Bon de travail (PDF) » s'ouvre, en FR ; Planning, vue jour : « Bon du jour (PDF) » d'un ouvrier ; `ouvrier.ac`, « Ma journée » : « Bon du jour (PDF) » ; un ouvrier réglé en NL : bon en NL |
| 4 | Garde | C | `responsable.ac`, Planning : « Ajouter une garde » pour `ouvrier.ac` couvrant maintenant ; `ouvrier.ac` voit le bandeau « Vous êtes de garde jusqu'au … » ; hors des heures de service (soir ou week-end), `agent.ac` signale un danger : `ouvrier.ac` reçoit l'alerte de garde dans la cloche, et le courriel est au journal des courriels |
| 5 | Mes notifications | C | `agent.ac`, menu du nom, « Mes notifications » : couper le courriel d'un avis, cocher le résumé quotidien, enregistrer, rouvrir : choix gardés ; les avis de danger et de garde sont grisés, « ne se désactive pas » |

Le contrôle 4 demande une heure hors service : sinon, le montrer en fermant temporairement l'horaire de l'entité, ce qui n'est pas conseillé sur une base partagée ; le soir suffit.

## Corrections de la note de la 0.24.0

Relevées à sa recette du 04/12/2026 (DV-219), à lire à la place du texte de `NOTES_LIVRAISON_v0.24.0.md` :

- Contrôle 4 : un PDF de 2 Mo est accepté (la limite de l'entité est de 10 Mo) ; c'est un fichier de 10,5 Mo qui est refusé, par l'application, avec « Contenu trop volumineux. »
- Contrôle 5 : le manifeste déclare deux icônes (192 et 512 px) ; l'icône de 180 px passe par `apple-touch-icon` dans la page.
- Contrôle 6 : dans Chrome, cocher aussi Application › Service workers › « Offline », en plus de « Hors connexion » dans l'onglet « Réseau ».

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.25.0 dans les deux `package.json` et `package-lock.json` ; note de version (cinq lignes) |
| Tests | Serveur et interface : voir le message de livraison et `ETAT.md` ; preuves d'échec (15 retraits) dans `docs/fr/SECURITE.md`, section 0.25.0 |
| Sécurité | `docs/fr/SECURITE.md`, section 0.25.0 ; dix routes de plus aux contrôles de cloison ; version prestataire minimisée |
| RGPD | Registre complété (`docs/fonctionnel/taches-planning.md`, `docs/fonctionnel/notifications.md`) ; RGPD-11 (demandeur transmis sur choix) |
| Bilinguisme | Textes nouveaux, bons PDF, courriels et messages d'erreur en FR et en NL (test de garde-fou des messages) |
| Accessibilité | `npm run a11y` 0 erreur ; interrupteurs de « Mes notifications » nommés ; indication de dictée reliée au champ (`aria-describedby`) |
| Dépendances | `pdfkit` 0.21.0, dans le stack (standard 4.2, TEC-03) ; audit inchangé (E-50) |
| API et MCP | 210 outils ; E-17 étendu (vingt routes) |
| Déploiement | Commandes ci-dessus, depuis la 0.24.0 ; essai d'installation directe en conteneurs ; aucune valeur réelle de l'hébergement dans l'archive |

## Questions RGPD (RGPD-12)

- **Données nouvelles** : choix de notification de chaque personne et avis en attente du résumé quotidien ; gardes (personne, début, fin) ; prestataire, référence, coûts et rapports d'une tâche ; envois aux prestataires (destinataire, langue, photos, message, demandeur transmis ou non). Aucune donnée de santé ; aucun texte libre au journal.
- **Finalité nouvelle** : prévenir la personne de garde d'une urgence hors des heures de service (PLA-09). Une alerte par demande, numéro, lieu, état et lien seulement.
- **Destinataire nouveau** : le prestataire, par courriel (en écolage, rien ne part : mode test). Il reçoit le travail, le lieu, la référence, les photos choisies et le contact du service ; le nom et le téléphone du demandeur seulement si le service coche la case. À porter au registre et à l'analyse d'impact (DPO).

## Simulé ou incomplet

- Courriels (envoi au prestataire, alerte de garde, résumé) : mode test, jamais envoyés (DV-190).
- Résumé quotidien : joué dans les tests avec une heure simulée, jamais un vrai matin ; alerte de garde jouée avec un horaire de l'entité fermé (tests), jamais un vrai soir.
- Bons PDF regardés en image : bon du jour FR d'une tâche sur une page ; NL, plusieurs pages et version prestataire vérifiés par le texte seulement.
- Texte du courriel au prestataire fixe (FR et NL), pas encore un modèle réglable (atelier, D-11).
- Écran d'administration des avis verrouillés et heure du résumé : non réglables (fixés au catalogue et à 07:00).
- Vrai téléphone : non joué (émulation de Chrome et WebKit de `mobile:check`).
