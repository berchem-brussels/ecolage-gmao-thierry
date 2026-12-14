# Notes de livraison 0.30.0

11/12/2026 · GMAO communale · Étape 25 : matériel prêtable, disponibilité, demande de prêt et arbitrage, hors service, matériel avec une salle

## Périmètre

Étape 25 du planning (MAT-01 à MAT-03, MAT-08, MAT-09, ERG-04, M-15), précédée des remarques R1 à R3 de la recette de la 0.29.0 (DV-228). Un seul « go » au départ ; Claude découpe, décide et enchaîne les points (DV-224) : (0) R1 à R3 ; (1) catalogue ; (2) disponibilité et hors service ; (3) prêt et arbitrage ; (4) matériel avec une salle, aide, captures, contrôle des téléphones, documentation et livraison.

**Livrée en archive seulement** (cadence d'une version sur deux, E-60, DV-215) : rien à envoyer sur GitHub ni à installer sur NIXUS maintenant. **Dernière version installée sur NIXUS : 0.29.0.** La 0.31.0 s'installera directement sur la 0.29.0 (DV-217), avec la migration `028_etape25` de cette version ; ses notes de livraison porteront les commandes, l'essai d'installation en conteneurs et la recette des deux versions.

Ce qui arrive pour les utilisateurs :

- **Remarques de la recette de la 0.29.0** : une réservation annulée par une fermeture ou par la désactivation de la salle envoie aussi au demandeur le fichier qui retire le rendez-vous de son agenda, et le courriel dit pourquoi (« la salle est fermée », « la salle n'est plus réservable ») ; « Ajouter une fermeture » depuis la liste des salles propose « Une salle ».
- **Matériel** (menu Réservations) : catalogue des chaises, tables, tonnelles, barrières, podium, sono, avec photo, quantité et lieu de stockage ; une période « du … au … » montre ce qui reste libre ; la fiche d'un article donne la disponibilité des 14 prochains jours. Qui gère (gestionnaire des réservations, responsable) ajoute les articles, en quantité ou pièce par pièce, et leurs temps de préparation et de retour.
- **Demander un prêt** : trois étapes (période, quantités dans la limite du disponible, pour quoi et retrait ou livraison) ; numéro par entité (AC-PR-2026-00001) ; on suit ses prêts dans « Prêts » et on les annule avant leur début.
- **Arbitrage** : tout prêt attend l'accord du gestionnaire des réservations, averti ; il accorde chaque article en tout ou en partie, refuse ou annule avec un motif ; le demandeur est prévenu (« accordé en partie » si une quantité est réduite).
- **Hors service** : qui gère retire du prêt une quantité ou une pièce, liée ou non à une demande de réparation ; le matériel revient quand la demande est « Travaux terminés » ou « Clôturée », ou à la main ; refusé si un prêt accordé en manquerait.
- **Avec une salle** : à la dernière étape d'une réservation d'un seul jour, on ajoute du matériel ; il part en demande de prêt livrée à la salle et s'annule avec la réservation.
- Recherche globale : groupe « Matériel » ; l'assistant répond sur le matériel et les prêts ; aide : deux fiches nouvelles, cinq captures FR et NL.
- Migration `028_etape25` (cinq tables ; deux tables refaites avec leurs données) ; 21 outils MCP (273) ; deux routes hors MCP de plus (trente-cinq, E-17) ; aucune dépendance nouvelle ; `nginx.conf`, Dockerfile et `docker-compose.yml` inchangés.
- Matériel de démonstration : six articles par entité. Sur une installation déjà garnie : `node src/demo.js --materiel`, serveur arrêté, sans toucher aux comptes ni aux mots de passe (procédure dans `docs/fr/APRES-DEPLOIEMENT.md`, à jouer avec la 0.31.0).

## Liste de contrôle à l'écran (à jouer avec la 0.31.0)

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | R1 à R3 | C | `gestionnaire-reservations.ac` : « Ajouter une fermeture » depuis Salles propose « Une salle » ; fermer une salle qui a une réservation confirmée : dans Paramètres, Courriel, le courriel au demandeur dit « la salle est fermée », avec le fichier `.ics` |
| 2 | Catalogue et disponibilité | C | `agent.ac`, Matériel : six articles (sans photo : case grise) ; période d'un week-end : quantité disponible de chacun ; fiche « Chaise pliante (démo) » : 14 jours |
| 3 | Prêt et arbitrage | C | `agent.ac` : demander 50 chaises et 2 tonnelles ; `gestionnaire-reservations.ac`, Prêts, « À valider » : accorder 40 chaises et 2 tonnelles ; `agent.ac` : prêt « Accordé », 40 sur 50 ; courriel « accordé en partie » |
| 4 | Hors service et salle | C | `gestionnaire-reservations.ac` : mettre une tonnelle hors service ; la disponibilité baisse d'une ; `agent.ac` : réserver une salle avec 10 chaises ; la fiche de la réservation montre le prêt ; annuler la réservation : le prêt est annulé |
| 5 | Téléphone | T | iPhone (Edge) et Android : Matériel, Demander un prêt et Prêts lisibles sans défiler de côté |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.30.0 dans les deux `package.json` et `package-lock.json` ; note de version (quatre lignes, cachées si le module est éteint) |
| Tests | Voir le message de livraison et `ETAT.md` ; preuves d'échec (16 retraits) dans `docs/fr/SECURITE.md`, section 0.30.0 |
| Sécurité | `docs/fr/SECURITE.md`, section 0.30.0 ; cloison testée sur toutes les routes nouvelles ; disponible contrôlé avant et dans la transaction ; objet, bénéficiaire et remarque hors du journal |
| RGPD | Registre complété (`docs/fonctionnel/materiel-prets.md`) : demande de prêt, mise hors service |
| Bilinguisme | Écrans, messages, courriels, avis, aide et captures en FR et NL ; nom, description et conditions d'un article dans les deux langues |
| Accessibilité | `npm run a11y` 0 erreur ; axe-core sans violation sur les écrans nouveaux ; disponibilité et état écrits, jamais par la couleur seule |
| Dépendances | Aucune nouvelle ; `npm audit --omit=dev --audit-level=high` : sortie 0 |
| API et MCP | 273 outils ; E-17 à trente-cinq routes |
| Déploiement | Archive seulement ; installation avec la 0.31.0, directement sur la 0.29.0 ; aucune valeur réelle de l'hébergement dans l'archive |

## Questions RGPD (RGPD-12)

- **Données nouvelles** : demande de prêt (demandeur, période, objet, retrait ou lieu de livraison, bénéficiaire, contact facultatif d'une association, remarque, quantités) ; mise hors service (motif, qui et quand). Les articles ne portent aucune donnée personnelle.
- **Finalités nouvelles** : prêter le matériel du service et le préparer ; savoir ce qui est en réparation. **Destinataires nouveaux** : le gestionnaire des réservations de l'entité ; courriels en mode test.
- **Conservation** : avec le prêt, règle à fixer avec celle des réservations (DPO, formalisme mené en parallèle).

## Simulé ou incomplet

- Pas installée : essai d'installation directe sur une 0.29.0 garnie et de retour arrière **non joué**, reporté à la 0.31.0 ; la migration `028_etape25` est passée par les tests de migration seulement.
- Courriels en mode test (DV-190) : rien ne part ; lus dans le journal des courriels.
- Contrôle des téléphones par émulation Chromium seulement (WebKit non installé dans le bac à sable) ; jamais sur un vrai iPhone ou Android.
- Sortie, retour et état du matériel rendu (MAT-04 à MAT-07) : étape 26 (0.31.0) ; jusque-là, un prêt accordé reste « Accordé » après sa fin.
- Matériel avec une série de réservations : refusé (une demande de prêt par date à faire à part).
