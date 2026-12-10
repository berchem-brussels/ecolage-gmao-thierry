# Salles et réservations

Version 0.27.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Étapes 22 et 23 du planning (SAL-01 à SAL-06, SAL-12, SAL-13, M-15).

## Objet

Permettre à tout agent de l'AC et du CPAS de trouver une salle libre et de la réserver sans formation, une fois ou de façon répétée, et au gestionnaire des réservations de décrire les salles et de valider les réservations qui le demandent (cahier des charges, section 6.6). Chaque entité a ses salles, ses réservations et sa numérotation.

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Toute personne qui a un rôle dans l'entité active | Cherche une salle, voit sa fiche et sa semaine, réserve une fois, chaque semaine ou chaque mois ; voit, annule ses réservations |
| Gestionnaire des réservations et responsable du service technique (`salles:gerer`) | Rend un local réservable, règle ses capacités, équipements, heures, délais et règles ; désactive et réactive une salle ; confirme, refuse ou annule toute réservation de l'entité, une à une ou par série ; exporte et imprime la liste |
| Responsable du service technique | Règle les configurations, équipements et services liés dans Listes de valeurs |
| Administrateur de l'application | Allume ou éteint le module « Salles » ; aucun accès métier d'office |

## Règles

| N° | Règle | Source |
| --- | --- | --- |
| 1 | Une salle est un local actif du Patrimoine de l'entité, une seule par local ; son nom et sa photo restent ceux du local | Choix de Claude, à valider (DV) |
| 2 | Une salle a au moins une capacité par configuration (réunion, théâtre, classe, banquet, debout), des équipements, l'accès PMR, un créneau d'ouverture par jour (celui de l'entité recopié à la création) | SAL-01 |
| 3 | Un créneau est accepté s'il est dans l'ouverture du jour, entre la durée minimale et maximale, au moins N heures et au plus N jours à l'avance, et si l'occupation (temps de préparation et de rangement compris) ne touche aucune réservation en attente ou confirmée de la salle | SAL-02, SAL-05 |
| 4 | Aucune double réservation : le contrôle se fait au moment d'enregistrer ; le refus donne les heures occupées, jamais qui les occupe | SAL-05 |
| 5 | Selon la salle, la réservation est confirmée tout de suite, ou attend l'accord de qui gère les salles ; le créneau est gardé en attendant | SAL-12 |
| 6 | Le demandeur annule jusqu'au délai d'annulation de la salle ; qui gère annule à tout moment avant la fin, avec un motif lu par le demandeur | SAL-13 |
| 7 | Répéter : chaque semaine le même jour, ou chaque mois à la même date (un mois sans ce jour est sauté), jusqu'à une date ; un an et 52 dates au plus ; l'heure ne bouge pas au changement d'heure | SAL-04 |
| 8 | Avant de confirmer une série, chaque date s'affiche avec la raison qui l'empêche ; seules les dates possibles sont réservées, chacune avec son numéro ; un seul avis part pour la série | SAL-04 |
| 9 | « Confirmer la série » et « Annuler la suite de la série » traitent la date ouverte et les suivantes, chacune selon ses droits (une date dont le délai d'annulation est passé reste) | SAL-04, SAL-13 |
| 10 | L'objet d'une réservation n'est lu que par le demandeur et qui gère ; les autres voient la salle occupée, avec les heures | RGPD, minimisation |
| 11 | Numéro propre à chaque entité : `AC-RS-2026-00001` (préfixe réglable) | SAL-03 |

## Écrans

| Écran | Contenu | Actions |
| --- | --- | --- |
| Salles (menu Principal) | Recherche : date, heures, personnes, configuration, équipements, PMR, nom ; salles libres pour le créneau, ou toutes les salles ; sur téléphone, une carte par salle | Chercher, ouvrir une salle, réserver |
| Fiche d'une salle (volet) | Actions sous le titre ; chemin du local, photo, capacités, équipements, PMR, confirmation, durées, délais, heures d'ouverture, règles ; grille de la semaine (ouverture, jours fermés hachurés, réservations pleines ou en pointillé si en attente, « la vôtre ») | Réserver, semaine précédente ou suivante ; qui gère : Modifier, Désactiver la salle, Réactiver |
| Réserver (assistant en trois étapes) | 1. Créneau et « Répéter » (une fois, chaque semaine, chaque mois, jusqu'au) ; 2. objet, personnes, configuration, pour qui (mon service, ou une association avec nom et contact) ; 3. services à prévoir, récapitulatif, et pour une série la liste des dates (libres en vert, impossibles en rouge avec la raison) | Suivant, Précédent, Confirmer la réservation ou « Réserver ces N dates » |
| Réservations (menu « Mes réservations ») | Les siennes, à venir dans l'ordre des dates (interrupteur « À venir seulement ») ; qui gère : « À valider (n) » et « Toutes » (sur téléphone, l'une sous l'autre) ; repère « Série » | Ouvrir, annuler ; qui gère : confirmer, refuser, Exporter, Imprimer |
| Fiche d'une réservation (volet) | État, repère de série (fréquence, jusqu'au), salle, quand, objet, personnes, pour qui, demandeur, services, limite d'annulation, motif d'un refus ou d'une annulation | Annuler la réservation, Annuler la suite de la série ; qui gère : Confirmer, Refuser, Confirmer la série |
| Formulaire d'une salle (qui gère) | Local, capacités par configuration, équipements, PMR, heures par jour, confirmation, durées, délais, temps de préparation et de rangement, règles FR et NL | Enregistrer |

Messages d'erreur : créneau passé ou inversé ; créneau hors des règles de la salle (avec la raison) ; salle déjà réservée sur ce créneau ; configuration ou nombre de personnes hors capacité ; délai d'annulation passé ; série trop longue (un an, 52 dates), date de fin avant la première ; aucune date possible dans la série ; local déjà salle, ou pas un local actif de l'entité.

## Paramètres

Listes de valeurs livrées dans chaque entité : configurations (réunion, théâtre, classe, banquet, debout), équipements (écran ou projecteur, visioconférence, sonorisation, Wi-Fi, tableau, cuisine, vestiaire, parking), services liés (installation, nettoyage, matériel, clés ou badge). Préfixe de numérotation `RS` (Réglages de l'entité). Avis : « réservation à valider » (qui gère), « confirmée », « refusée », « annulée » (demandeur), dans Mes notifications. Module « Salles » dans Paramètres, Modules.

## Données et conservation

Réservations : salle, jour, heures, objet, nombre de personnes, configuration, bénéficiaire (son service, ou nom et contact d'une association), services, état, motif, demandeur. Le contact d'un tiers n'est lu que sur la fiche, jamais exporté. Le journal garde les actions sans objet ni bénéficiaire. Durée de conservation : celle des demandes, à fixer avec le DPO (formalisme mené en parallèle).

## Échanges

Routes `/api/salles` et `/api/reservations` ; quinze outils MCP (`docs/fr/MCP.md`) ; export Excel et CSV de la liste des réservations hors MCP (écart E-17). Aucun webhook ni import.

## Limites

Pas encore : participants et invitations (SAL-08), tâches au service technique pour les services liés (SAL-07), fermetures exceptionnelles et jours fériés dans la grille, réservations à venir d'une salle désactivée (SAL-11), matériel (étape 25), tarif et caution (L7), modification d'une réservation (on l'annule et on la refait). Les temps de préparation et de rangement ne sont pas dessinés dans la grille.

## Mode d'emploi

Fiches d'aide « Salles » (cinq procédures, dont « Réserver une salle » et « Réserver chaque semaine ou chaque mois ») et « Réservations » (quatre procédures), cinq captures et trois captures, en français et en néerlandais.

## Note de version

0.27.0 : nouveau menu « Salles » et écran « Réservations » pour tous ; gestion des salles et validation pour qui les gère (lignes montrées seulement si le module est actif).
