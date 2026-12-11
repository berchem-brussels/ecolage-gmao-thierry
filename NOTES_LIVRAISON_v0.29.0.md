# Notes de livraison 0.29.0

10/12/2026 · GMAO communale · Étape 24 : services liés en demande au service technique, invitations d'agenda, fermetures, clés et badges, écran devant la salle

## Périmètre

Étape 24 du planning (SAL-07 à SAL-11, M365-06, SEC-04), précédée des remarques R1 à R6 de la recette de la 0.28.0 (DV-226). Un seul « go » au départ ; Claude découpe, décide et enchaîne les points (DV-224) : (0) R1 à R6 ; (1) logistique et fermetures ; (2) participants, invitations, adresses d'agenda et d'écran ; (3) clés et badges ; (4) aide, captures, contrôle des téléphones, documentation, essai d'installation et livraison.

**Dernière version installée sur NIXUS : 0.28.0** (10/12/2026). La 0.29.0 s'installe directement dessus (DV-217) : une migration, `027_etape24`. Essai fait en conteneurs sur une 0.28.0 garnie (section « Essai » plus bas).

Ce qui arrive pour les utilisateurs :

- **Remarques de la recette de la 0.28.0** : colonne « Actions » toujours visible à droite (Salles, Réservations) ; les personnes et la configuration de la recherche sont reprises à la réservation ; le gestionnaire lit « Annulable par le demandeur jusqu'au » ; bouton « Annuler ces dates » pour une série ; en-tête du jour du planning à la teinte claire ; aide sur téléphone ouverte par un lien : la fiche arrive au bon endroit.
- **Services liés** (installation, nettoyage, matériel, clés) : au plus tôt 14 jours avant une réservation confirmée, une demande « À qualifier » arrive au service technique, au nom du demandeur, avec une tâche datée par service (avant ou après la réunion). Qualifiée, elle passe « Planifiée ». La réservation annulée, la demande l'est aussi. La fiche de la réservation montre son numéro.
- **Participants et agenda** : à la deuxième étape de la réservation, on invite des collègues par leur nom (50 au plus) ; à la confirmation, chacun reçoit un courriel avec l'invitation pour son agenda ; une annulation envoie le fichier qui retire le rendez-vous. « Ajouter à mon agenda » sur la fiche donne le fichier. Courriel toujours en mode test : rien ne part, on le lit dans le journal des courriels.
- **Fermetures** (qui gère les salles) : « Fermetures » dans Salles ; une salle ou toutes, des jours ou des heures, avec un motif ; les réservations touchées sont montrées avant de confirmer, puis annulées et leurs demandeurs prévenus ; la semaine de la salle montre la fermeture hachurée, et aussi les jours fériés et congés. Désactiver une salle annonce puis annule ses réservations à venir.
- **Agenda et affichage** (qui gère les salles, fiche d'une salle) : une adresse secrète pour abonner un agenda à l'occupation de la salle, une autre pour une tablette devant la porte (« Libre », « Occupée jusqu'à … », « Fermée », en français et en néerlandais) ; seules les heures occupées se voient ; l'adresse se montre une fois et se révoque.
- **Clés et badges** (qui gère les salles, menu Réservations) : inventaire par salle (numéro seul) ; remise depuis la fiche d'une réservation, à la personne qui la reçoit, avec le jour et l'heure du retour ; retour noté ; retard signalé une fois, à vous et à la personne ; export et impression.
- Migration `027_etape24` (une colonne, cinq tables, liste des motifs de fermeture) ; 17 outils MCP (252) ; deux routes hors MCP de plus (trente-trois, E-17) ; deux routes publiques à jeton ; aucune dépendance nouvelle ; `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés.
- Aide : fiche nouvelle « Clés et badges » (trois procédures) ; « Salles » : « Fermer une salle pour quelques jours », « Abonner un agenda ou installer un écran devant la salle » ; « Réservations » : deux questions (inviter des collègues, services cochés) ; trois captures nouvelles FR et NL ; l'assistant répond sur les clés, les fermetures, l'écran et l'agenda.
- Corrigé en route : le motif d'une annulation de réservation était écrit en clair au journal (depuis la 0.27.0) ; il n'y est plus, seulement « motif donné ».

## Commandes de mise à jour

Depuis la 0.28.0, une commande à la fois ; on attend le résultat avant la suivante. **Avec une migration (`027_etape24`), sans dépendance nouvelle, sans relance de `demo.js`.**

**Dans le cmd du PC** (invite `C:\Users\…>`, jamais dans la session SSH du NAS). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_29_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_29_0.tar.gz 100% …` (environ 21 Mo).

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
sudo mv /tmp/gmao-v0_29_0.tar.gz .
```

Attendu : demande du mot de passe, puis aucune sortie.

```
ls -l gmao-v0_29_0.tar.gz
```

Attendu : le fichier listé avec la taille donnée dans le message de livraison. Sinon, s'arrêter : rien n'a été modifié.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.28.0",`. Une autre version : s'arrêter et coller la ligne dans la conversation.

```
sudo bash backup.sh
```

Attendu : `[gmao] … : sauvegarde terminée (…), N sauvegardes de la base conservées.` Noter l'heure : c'est la sauvegarde du retour arrière.

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_29_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.29.0.md frontend/src/pages/ClesPage.tsx backend/src/services/cles-salles.js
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

Attendu : `[DB] Migration 027_etape24 appliquée`, puis `[APP] API 0.29.0 sur le port 3001` ; quelques secondes plus tard, peut-être `[LOGISTIQUE] N demande(s) de logistique de réservation` (réservations confirmées des 14 prochains jours avec services). Coller les lignes dans la conversation.

```
sudo docker compose ps
```

Attendu : `gmao-api` et `gmao-web` en `Up (healthy)`. `health: starting` : attendre une minute et relancer cette commande.

```
sudo bash recette.sh
```

Attendu : saisie visible du mot de passe commun des comptes de démonstration (celui noté à la 0.28.0), « Mot de passe reçu : 16 caractère(s). », dix lignes `OK` (contrôle 4 : version 0.29.0 ; contrôle 5 : `027_etape24, 37 table(s) sur 37, 21 colonne(s) nouvelle(s) sur 21, 6 passage(s) par l’affectation sur 6, 0 entité(s) sans corps de métier, 2 passage(s) du valideur sur 2`), puis `BILAN : 10 contrôle(s) OK, 0 en échec.` Coller toute la sortie dans la conversation.

```
exit
```

Attendu : retour à l'invite `C:\Users\…>` du cmd.

## Essai d'installation directe sur la 0.28.0 (DV-217)

Fait le 10/12/2026 dans le bac à sable de Claude, Docker 29.10.1, images du `docker-compose.yml` (images de base prises sur un miroir et complétées du certificat du proxy du bac à sable, construction par le réseau de l'hôte ; Dockerfile de l'archive inchangés) :

1. 0.28.0 (archive `gmao-v0_28_0.tar.gz`) installée, deux entités, `demo.js` (25 comptes, quatre salles), puis garnie par son API : trois demandes, une réservation confirmée avec installation, clés et nettoyage, une avec clés, une à valider, une série de cinq dates ; `recette.sh` 10/10 ; `backup.sh`.
2. 0.29.0 posée sur la même base : `[DB] Migration 027_etape24 appliquée`, `[APP] API 0.29.0`, `[LOGISTIQUE] 2 demande(s) de logistique de réservation` ; `recette.sh` 10/10 ; puis par l'API : réservation avec trois participants, fermeture, adresses d'écran et d'agenda, trois clés, une remise ; écran et flux d'agenda lus au travers de nginx en HTTPS (adresse inconnue : 404) ; captures et contrôle des téléphones faits sur cette base.
3. Retour arrière vers la 0.28.0 (images reconstruites, base migrée gardée, sans restaurer) : l'API 0.28.0 démarre ; son `recette.sh` 9/10, le contrôle 5 seul en échec (il voit `027_etape24`) ; une demande se dépose et prend son numéro ; réservations et salles lues.
4. La 0.29.0 reposée sans nouvelle migration : `recette.sh` 10/10 ; participants, clés et la demande déposée sous la 0.28.0 retrouvés.

Non essayé : l'installation sur NIXUS lui-même ; la restauration de la base après un retour arrière (procédure inchangée depuis la 0.12.0) ; un vrai agenda Outlook abonné à l'adresse (l'essai lit le fichier servi).

## Retour arrière

Vers la 0.28.0, avec la sauvegarde prise plus haut : mêmes commandes avec `gmao-v0_28_0.tar.gz`, puis restauration de la base (`docs/fr/EXPLOITATION.md`, Restauration : quatre commandes). Sans restauration, la 0.28.0 tourne sur la base migrée (essayé en conteneurs) et ignore participants, fermetures, adresses et clés ; mais elle accepterait une réservation sur un créneau fermé et n'annulerait pas la demande de logistique d'une réservation annulée : retour toujours avec la sauvegarde du jour.

## Liste de contrôle à l'écran (recette courte)

À l'adresse `https://192.0.2.10:18443`, recharger avec Ctrl+F5. Cinq contrôles. C : fait par Claude dans Chrome, Thierry se connectant lui-même à chaque compte ; T : fait par Thierry.

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés et remarques R1 à R6 | C | Bas du menu `v0.29.0` ; note de version : `agent.ac` deux lignes (invitations et agenda, services liés), `gestionnaire-reservations.ac` trois ; Salles et Réservations : colonne « Actions » visible sans défiler ; recherche pour 6 personnes puis « Réserver » : 6 repris ; série : « Annuler ces dates » ; Planning : en-tête du jour à la teinte claire |
| 2 | Services liés et participants | C | `agent.ac` : réserver dans la salle confirmée tout de suite, dans moins de 14 jours, avec « Installation » et « Clés », et inviter deux collègues (taper « Dé ») ; fiche : participants, « Ajouter à mon agenda » (fichier téléchargé) et « Demande de logistique » avec son numéro ; `responsable.ac`, Demandes de l'entité : la demande « À qualifier » avec ses deux tâches datées ; Paramètres, Courriel : l'invitation des participants avec son fichier `.ics` |
| 3 | Fermeture | C | `gestionnaire-reservations.ac`, Salles, « Fermetures » : fermer la salle du contrôle 2 le jour de la réservation ; l'aperçu montre la réservation ; « Fermer et annuler 1 réservation » ; la réservation passe « Annulée » (« Salle fermée : … ») et sa demande de logistique aussi ; la semaine de la salle montre la fermeture ; « Lever la fermeture » |
| 4 | Clés et badges, agenda et écran | C | `gestionnaire-reservations.ac` : « Clés et badges », ajouter une clé ; depuis une réservation à venir de cette salle, « Remettre une clé » ; « Remis » la montre ; « Rendu » ; fiche d'une salle, « Agenda et affichage », « Nouvelle adresse d'écran », copier l'adresse, l'ouvrir dans un autre onglet : « Libre » ou « Occupée », en FR et NL ; « Révoquer » : l'onglet rechargé dit « Adresse inconnue ou révoquée » |
| 5 | Téléphone | T | iPhone (Edge) et Android : « Clés et badges » et la fenêtre « Remettre une clé » lisibles sans défiler de côté ; l'adresse d'écran ouverte sur le téléphone : état en grand |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.29.0 dans les deux `package.json` et `package-lock.json` ; note de version (deux lignes pour tous, une pour qui gère les salles, cachées si le module est éteint) |
| Tests | Serveur et interface : voir le message de livraison et `ETAT.md` ; preuves d'échec (20 retraits) dans `docs/fr/SECURITE.md`, section 0.29.0 |
| Sécurité | `docs/fr/SECURITE.md`, section 0.29.0 ; jetons aléatoires hachés, montrés une fois, révocables, une salle en lecture ; cloison testée sur toutes les routes nouvelles ; motif d'annulation retiré du journal |
| RGPD | Registre complété (`docs/fonctionnel/salles-reservations.md`) : participants, invitations, adresses, clés et remises, demande de logistique ; clé ou badge sans donnée au-delà du numéro |
| Bilinguisme | Écrans, messages, courriels, fichier d'agenda (FR ou NL selon la personne), écran d'affichage (FR et NL ensemble), aide et captures |
| Accessibilité | `npm run a11y` 0 erreur ; axe-core sans violation sur les écrans nouveaux ; état de l'écran d'affichage écrit, jamais par la couleur seule ; groupes de boutons radio nommés |
| Dépendances | Aucune nouvelle ; `npm audit --audit-level=high` : voir le message de livraison |
| API et MCP | 252 outils ; E-17 à trente-trois routes ; deux routes publiques à jeton dans la liste fermée |
| Déploiement | Commandes ci-dessus, depuis la 0.28.0 ; essai d'installation directe et de retour arrière en conteneurs ; aucune valeur réelle de l'hébergement dans l'archive |

## Questions RGPD (RGPD-12)

- **Données nouvelles** : participants d'une réservation (identifiant d'un collègue) ; adresses d'agenda et d'écran (empreinte, quatre caractères, dernier usage) ; clés et badges (type, numéro) et leurs remises (personne qui reçoit la clé, heures de remise, de retour prévu et de retour, retard signalé).
- **Finalités nouvelles** : inviter les participants ; montrer l'occupation d'une salle hors de l'application, sans donnée personnelle ; savoir qui a une clé et la récupérer. **Destinataires nouveaux** : les participants (courriel et fichier d'agenda, mode test en écolage) ; un agenda abonné ou une tablette (heures occupées seulement).
- **Conservation** : avec la réservation ; historique des clés gardé, durée à fixer avec le DPO (formalisme mené en parallèle).

## Simulé ou incomplet

- Courriels et invitations en mode test (DV-190) : rien ne part ; le fichier `.ics` est vérifié par test (heure de Bruxelles, échappement, lignes repliées) et lu dans le journal des courriels, pas ouvert dans un vrai Outlook.
- Abonnement d'agenda : demande que l'agenda joigne l'adresse de l'application et accepte son certificat ; un Outlook en ligne ne lit pas une adresse interne.
- Contrôle des téléphones par émulation (Chromium et WebKit de Playwright), jamais sur un vrai iPhone ou Android (contrôle 5 ci-dessus). Travail sans réseau (service worker) non vérifié dans l'essai (certificat auto-signé) ; code inchangé hors numéro de version.
- Remise d'une clé toujours liée à une réservation ; pas de clé confiée durablement à un agent.
