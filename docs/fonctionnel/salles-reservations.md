# Salles et réservations

Version 0.32.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Étapes 22 à 24 et 26 bis du planning (SAL-01 à SAL-13, M-15, M365-06, SEC-04).

## Objet

Permettre à tout agent de l'AC et du CPAS de trouver une salle libre et de la réserver sans formation, une fois ou de façon répétée, et au gestionnaire des réservations de décrire les salles et de valider les réservations qui le demandent (cahier des charges, section 6.6). Chaque entité a ses salles, ses réservations et sa numérotation.

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Toute personne qui a un rôle dans l'entité active | Cherche une salle, voit sa fiche et sa semaine, réserve une fois, chaque semaine ou chaque mois, invite des collègues ; voit, annule ses réservations, les met dans son agenda ; voit la demande de logistique et les clés remises de sa réservation |
| Gestionnaire des réservations et responsable du service technique (`salles:gerer`) | Rend un local réservable, règle ses capacités, équipements, heures, délais et règles ; désactive et réactive une salle ; confirme, refuse ou annule toute réservation de l'entité, une à une ou par série ; exporte et imprime la liste ; ferme une salle ou toutes ; crée et révoque les adresses d'agenda et d'écran ; inscrit, remet et reprend les clés et badges |
| Service technique (`demandes:qualifier`) | Reçoit la demande de logistique d'une réservation (« À qualifier », tâches datées avant et après) et la traite comme toute demande |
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
| 12 | Services liés (installation, nettoyage, matériel, clés) d'une réservation confirmée : au plus tôt 14 jours avant, une demande « À qualifier » au service technique, au nom du demandeur, avec une tâche datée par service (installation et matériel avant, durée d'au moins 30 minutes ou le temps de préparation de la salle ; clés 15 minutes avant ; nettoyage après, d'au moins 30 minutes ou le temps de rangement) ; une seule par réservation ; qualifiée, elle passe « Planifiée » ; la réservation annulée ou refusée, elle passe « Annulée » avec ses tâches | SAL-07 ; choix de Claude (DV) |
| 13 | Participants : collègues actifs de l'entité, 50 au plus ; à la confirmation, chacun et le demandeur reçoivent un courriel avec l'invitation d'agenda (fichier `.ics`, heure de Bruxelles) ; une annulation envoie le fichier qui retire le rendez-vous ; « Ajouter à mon agenda » rend le fichier | SAL-03, SAL-08, M365-06 |
| 14 | Fermeture : une salle ou toutes, du jour au jour, toute la journée ou de telle heure à telle heure, avec un motif (travaux, élections, congés, événement, autre) ; aperçu des réservations touchées avant de confirmer ; elles sont annulées avec le motif « Salle fermée : … » et leurs demandeurs prévenus ; le créneau est refusé ensuite ; une fermeture levée ne rétablit rien | SAL-11 |
| 15 | Désactiver une salle annonce ses réservations à venir, puis les annule (demandeurs prévenus) | SAL-11 |
| 16 | Adresse d'agenda (abonnement) ou d'écran (tablette) d'une salle : secrète, montrée une seule fois, dix actives au plus par type ; elle ne montre que les heures occupées et les fermetures, jamais l'objet, le demandeur, le bénéficiaire ni les participants ; révoquée, elle ne sert plus tout de suite | SAL-08, SAL-10, SEC-04 |
| 17 | Clé ou badge : type et numéro seulement ; remis pour une réservation de sa salle (en attente ou confirmée) à une personne active de l'entité, avec le jour et l'heure du retour ; une remise ouverte par clé ; retour noté à l'heure ; passé le retour prévu, un avis part une seule fois à qui gère et à la personne ; une clé remise ne se désactive pas | SAL-09 |
| 18 | Mise en place (0.32.0) : chaque configuration d'une salle porte une consigne de mise en place en français et en néerlandais (les deux ou aucune) et un plan de la disposition (image JPEG ou PNG, un par configuration) ; la salle dit quels éléments elle peut faire installer (liste « Éléments à installer dans les salles » : écran de présentation, projecteur, micro, pupitre, sonorisation) | Demande de Thierry du 14/12/2026 ; SAL-01, SAL-03 (DV-231) |
| 19 | À la réservation, la configuration choisie montre sa consigne et son plan ; le demandeur coche les éléments à installer parmi ceux que la salle propose (encore actifs) ; en cocher un ajoute le service « Installation de la salle » | SAL-03, SAL-07 (DV-231) |
| 20 | La demande de logistique dit la disposition et les éléments à installer ; la tâche « Installation » reçoit la consigne, la liste et la remarque ; la fiche d'intervention (« Ma journée ») et le bon de travail de chaque tâche de cette demande montrent la disposition, sa consigne, son plan et la liste. Sans réseau, le plan ne s'affiche pas (image lue par le serveur) : le bon imprimé le porte | SAL-07 (DV-231) |
| 21 | Le plan se lit par toute personne qui a un rôle dans l'entité ; il se dépose, se remplace et s'efface par qui gère les salles ; une configuration retirée de la salle perd son plan | Choix de Claude (DV-231) |

## Écrans

| Écran | Contenu | Actions |
| --- | --- | --- |
| Salles (menu Principal) | Recherche : date, heures, personnes, configuration, équipements, PMR, nom ; salles libres pour le créneau, ou toutes les salles ; sur téléphone, une carte par salle | Chercher, ouvrir une salle, réserver |
| Fiche d'une salle (volet) | Actions sous le titre ; chemin du local, photo, capacités, équipements, PMR, confirmation, durées, délais, heures d'ouverture, règles ; grille de la semaine (ouverture, jours fermés hachurés, réservations pleines ou en pointillé si en attente, « la vôtre ») | Réserver, semaine précédente ou suivante ; qui gère : Modifier, Désactiver la salle, Réactiver |
| Réserver (assistant en trois étapes) | 1. Créneau et « Répéter » (une fois, chaque semaine, chaque mois, jusqu'au) ; 2. objet, personnes, configuration, pour qui (mon service, ou une association avec nom et contact) ; 3. services à prévoir, récapitulatif (depuis la 0.31.1 avec les services cochés et la remarque), et pour une série la liste des dates (libres en vert, impossibles en rouge avec la raison) | Suivant, Précédent, Confirmer la réservation ou « Réserver ces N dates » |
| Réservations (menu « Mes réservations ») | Les siennes, à venir dans l'ordre des dates (interrupteur « À venir seulement ») ; qui gère : « À valider (n) » et « Toutes » (sur téléphone, l'une sous l'autre) ; repère « Série » | Ouvrir, annuler ; qui gère : confirmer, refuser, Exporter, Imprimer |
| Fiche d'une réservation (volet) | État, repère de série (fréquence, jusqu'au), salle, quand, objet, personnes, pour qui, demandeur, services, participants, clés et badges remis, demande de logistique, limite d'annulation, motif d'un refus ou d'une annulation | Annuler la réservation, Annuler la suite de la série, Ajouter à mon agenda ; qui gère : Confirmer, Refuser, Confirmer la série, Remettre une clé |
| Fermetures (volet, depuis Salles, qui gère) | Fermetures en cours et à venir (ou toutes) : salle ou toutes, jours, heures, motif | Ajouter une fermeture (aperçu des réservations touchées, puis « Fermer et annuler N réservations »), Lever la fermeture |
| Agenda et affichage (fiche d'une salle, qui gère) | Adresses d'agenda et d'écran : type, quatre premiers caractères, création, dernier usage, révoquée | Nouvelle adresse d'agenda, Nouvelle adresse d'écran (montrée une fois, Copier), Révoquer |
| Écran devant la salle (page sans connexion) | Nom de la salle en FR et NL, « Libre », « Occupée jusqu'à … » ou « Fermée » en grand, heures occupées du jour ; relu chaque minute | Aucune |
| Clés et badges (menu Réservations, qui gère) | Remis, En retard, Rendus : clé, salle, réservation, personne, retour prévu, état ; inventaire : type, numéro, salle, état (disponible, remis à…, désactivé) | Rendu (confirmé), Exporter, Imprimer ; Ajouter une clé ou un badge, Corriger le numéro, Désactiver |
| Remettre une clé (fenêtre, depuis la fiche d'une réservation) | Clés et badges libres de la salle, le demandeur ou un collègue, jour et heure du retour | Remettre une clé |
| Mise en place (fiche d'une salle) | Éléments à installer proposés ; par configuration : places, consigne, plan (agrandi d'un clic) | Ajouter, remplacer, retirer le plan (qui gère) |
| Formulaire d'une salle (qui gère) | Local, capacités par configuration avec la consigne de mise en place FR et NL, éléments à installer proposés, équipements, PMR, heures par jour, confirmation, durées, délais, temps de préparation et de rangement, règles FR et NL | Enregistrer |

Messages d'erreur : créneau passé ou inversé ; salle fermée (motif « fermeture ») ; fermeture dans le passé, jours ou heures incohérents, déjà levée ; participant hors de l'entité, plus de 50 ; dix adresses actives ; numéro de clé déjà pris, clé désactivée, déjà remise, d'une autre salle, retour prévu passé, personne hors de l'entité, retour déjà noté ; créneau hors des règles de la salle (avec la raison) ; salle déjà réservée sur ce créneau ; configuration ou nombre de personnes hors capacité ; délai d'annulation passé ; série trop longue (un an, 52 dates), date de fin avant la première ; aucune date possible dans la série ; local déjà salle, ou pas un local actif de l'entité.

## Paramètres

0.32.0 : liste « Éléments à installer dans les salles » livrée dans chaque entité (écran de présentation, projecteur, micro, pupitre, sonorisation), réglée dans Listes de valeurs. Listes de valeurs livrées dans chaque entité : configurations (réunion, théâtre, classe, banquet, debout), équipements (écran ou projecteur, visioconférence, sonorisation, Wi-Fi, tableau, cuisine, vestiaire, parking), services liés (installation, nettoyage, matériel, clés ou badge). Préfixe de numérotation `RS` (Réglages de l'entité). Liste `motif_fermeture_salle` (travaux, élections, congés, événement, autre). Avis : « réservation à valider » (qui gère), « confirmée », « refusée », « annulée » (demandeur), « invitation » (participant, avec sa variante « annulation »), « clé ou badge non rendu à temps » (qui gère et la personne), dans Mes notifications. Module « Salles » dans Paramètres, Modules.

## Données et conservation

Réservations : salle, jour, heures, objet, nombre de personnes, configuration, bénéficiaire (son service, ou nom et contact d'une association), services, état, motif, demandeur. Le contact d'un tiers n'est lu que sur la fiche, jamais exporté. Le journal garde les actions sans objet ni bénéficiaire.

Registre RGPD, ajouts de la 0.29.0 (à reprendre par le DPO dans le formalisme mené en parallèle) :

| Traitement | Données | Qui les voit | Conservation |
| --- | --- | --- | --- |
| Participants d'une réservation | Identifiant de la personne (collègue de l'entité) ; nom et adresse lus dans sa fiche au moment de l'envoi | Le demandeur et qui gère, sur la fiche ; le participant reçoit l'invitation | Avec la réservation |
| Invitations d'agenda | Courriel et fichier `.ics` (salle, jour, heures, objet, numéro) au demandeur et aux participants ; mode test en écolage, rien ne part (DV-190) | Le destinataire ; le journal des courriels | Celle des courriels |
| Adresses d'agenda et d'écran | Empreinte du jeton (jamais le jeton), ses quatre premiers caractères, type, salle, création, dernier usage (au plus une fois par heure), révocation et qui | Qui gère les salles | Gardées révoquées, pour l'historique |
| Clés et badges | Type et numéro (aucune autre donnée sur la clé) ; remise : réservation, personne qui la reçoit, heures de remise, de retour prévu et de retour, retard signalé, qui a remis et repris | Qui gère les salles ; le demandeur voit les clés de sa réservation | Historique gardé ; durée à fixer avec le DPO |
| Demande de logistique | Demande au nom du demandeur de la réservation, numéro de la réservation, services ; jamais l'objet ni les participants | Le demandeur, le service technique | Celle des demandes |

Le journal note les fermetures (salle, jours, heures, motif, nombre de réservations annulées), les adresses (salle, type, quatre premiers caractères), les clés (salle, type, numéro) et les remises (clé, réservation, retour prévu, retard) ; jamais le nom d'une personne, l'objet ni un texte libre (le motif d'une annulation est noté « motif donné », correction de la 0.29.0). Durée de conservation : celle des demandes, à fixer avec le DPO (formalisme mené en parallèle).

Registre RGPD, ajouts de la 0.32.0 : consignes et plans des dispositions (textes et images de schémas, sans donnée personnelle : la FAQ demande de ne photographier personne) ; éléments à installer d'une réservation (valeurs de liste). Le journal note le dépôt, le remplacement et le retrait d'un plan (configuration, type, taille), jamais l'image.

## Échanges

Routes `/api/salles` (dont `/fermetures`, `/:id/jetons`, `/jetons/:id`, `/cles`, `/remises`) et `/api/reservations` (dont `/:id/ical`) ; routes publiques à jeton `/api/affichage/:jeton` et `/api/affichage/:jeton/salle.ics` ; trente-deux outils MCP (`docs/fr/MCP.md`) ; exports Excel et CSV des réservations et des remises de clés, fichier d'agenda d'une réservation, hors MCP (écart E-17). Aucun webhook ni import.

## Limites

Pas encore : matériel (étape 25), tarif et caution (L7), modification d'une réservation (on l'annule et on la refait), invités extérieurs à l'administration (le contact du tiers reste sur la fiche), remise d'une clé sans réservation. Les invitations ne partent pas en écolage (courriel en mode test, DV-190) ; l'abonnement d'agenda demande que l'adresse de l'application soit joignable par l'agenda (Outlook en ligne ne lit pas une adresse interne). Les temps de préparation et de rangement ne sont pas dessinés dans la grille.

0.32.0 : pas de plan dessiné dans l'application (une image envoyée : photo d'un schéma ou dessin enregistré en image) ; pas de PDF comme plan ; le plan ne s'affiche pas sans réseau dans « Ma journée ».

## Mode d'emploi

Fiches d'aide « Salles » (sept procédures, dont « Fermer une salle pour quelques jours » et « Abonner un agenda ou installer un écran devant la salle »), « Réservations » (quatre procédures, deux questions nouvelles : inviter des collègues, services cochés) et « Clés et badges » (trois procédures), en français et en néerlandais, avec leurs captures ; l'assistant répond aux questions sur les clés, les fermetures, l'écran et l'agenda.

Mode d'emploi « Salles » : procédure « Préparer la mise en place d'une salle » (capture `salles-mep`), question « Comment faire le plan d'une disposition ? » ; « Ma journée » : question « Comment savoir comment installer une salle réservée ? ».

## Note de version

0.27.0 : nouveau menu « Salles » et écran « Réservations » pour tous ; gestion des salles et validation pour qui les gère (lignes montrées seulement si le module est actif).

0.29.0 : invitations et « Ajouter à mon agenda », services liés transmis au service technique (tous) ; fermetures, adresses d'agenda et d'écran, « Clés et badges » (qui gère les salles) ; lignes montrées seulement si le module est actif.

0.32.0 : disposition, consigne et plan à la réservation, éléments à installer (tous) ; consignes, plans et éléments proposés (qui gère les salles) ; « Ma journée » et bon de travail (ouvriers) ; logistique (service technique) ; lignes montrées seulement si le module est actif.
