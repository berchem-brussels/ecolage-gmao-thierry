# Matériel et prêts

Version 0.31.1 · Fiche fonctionnelle (modèle du standard, section 17.8). Étape 25 du planning (MAT-01 à MAT-03, MAT-08, MAT-09, ERG-04, M-15) ; étape 26, 0.31.0 (MAT-04 à MAT-06, LNG-06). Facturation d'un manque ou d'un dégât à un tiers (MAT-07, D-02) : étape 45.

## Objet

Permettre à tout agent de l'AC et du CPAS de voir le matériel que le service prête (chaises, tables, tonnelles, barrières, podium, sono), de savoir ce qui est libre sur une période et d'en demander le prêt, seul ou avec une salle ; au gestionnaire des réservations de tenir le catalogue, d'accorder les quantités, de remettre le matériel contre signature, d'en enregistrer le retour article par article et de retirer du prêt le matériel manquant ou à réparer ; au service technique de recevoir la logistique (préparation, livraison, reprise, rangement) en tâches datées.

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Toute personne qui a un rôle dans l'entité active | Voit le catalogue et la disponibilité, demande un prêt (seul ou avec une réservation de salle), suit et annule ses prêts avant leur début, télécharge le bon de prêt, voit les photos du retour de ses prêts |
| Gestionnaire des réservations et responsable du service technique (`materiel:gerer`) | Ajoute, modifie, désactive les articles, leur photo, leurs unités et leur barème ; met hors service et remet en service ; accorde (en tout ou en partie), refuse ou annule toute demande de prêt de l'entité ; remet le matériel, fait signer, enregistre le retour, ajoute et supprime les photos du retour |
| Service technique (`demandes:traiter`) | Traite la demande de logistique d'un prêt et ses tâches comme toute demande |
| Administrateur de l'application | Allume ou éteint le module « Prêt de matériel » ; aucun accès métier d'office |

## Règles

| N° | Règle | Source |
| --- | --- | --- |
| 1 | Un article a un code unique dans l'entité, un nom FR et NL, une description et des conditions dans les deux langues ou dans aucune, un lieu de stockage, une photo, un temps de préparation et un temps de retour (heures), un barème facultatif (manque et dégât, en euros, gardés en centimes) | MAT-01 ; MAT-05 |
| 2 | Un article est suivi en quantité (on compte) ou à l'unité (chaque pièce numérotée) ; le suivi ne change plus après la création | MAT-01 ; choix de Claude (DV-228) |
| 3 | La disponibilité sur une période est calculée par le serveur : quantité, moins ce qui est hors service, moins le plus grand nombre prêté en même temps ; un prêt en attente retient la quantité demandée, un prêt accordé la quantité accordée, un prêt remis la quantité sortie ; chaque prêt occupe le matériel du temps de préparation avant son début (ou de sa remise si elle est plus tôt) jusqu'au temps de retour après sa fin ; un prêt en retard occupe jusqu'à maintenant plus le temps de retour | MAT-02 ; choix de Claude (DV-228, DV-229) |
| 4 | Une demande de prêt ne peut pas dépasser la quantité disponible ; le contrôle se refait au moment d'enregistrer | MAT-02, MAT-03 |
| 5 | Tout prêt attend l'accord du gestionnaire des réservations ; il accorde chaque article de zéro à la quantité demandée (au moins un article), dans la limite du disponible ; le demandeur est averti, avec « accordé en partie » si une quantité est réduite | MAT-03 |
| 6 | Un prêt dure 60 jours au plus et commence dans l'année ; retrait au lieu de stockage, ou livraison à un lieu de l'entité | Choix de Claude (DV-228) |
| 7 | Le demandeur annule son prêt tant qu'il n'a pas commencé ; le gestionnaire annule avant la fin, avec un motif lu par le demandeur ; un prêt remis ne s'annule plus | Choix de Claude, comme les réservations |
| 8 | Matériel hors service : exclu de la disponibilité jusqu'à ce que la demande de réparation liée soit « Travaux terminés » ou « Clôturée », ou jusqu'à la remise en service à la main ; refusé s'il ferait manquer un prêt déjà accordé (sauf au retour, règle 14) | MAT-08 |
| 9 | Une quantité réduite, une unité ou un article désactivé : refusés s'ils feraient manquer un prêt à venir ou sorti | Choix de Claude (DV-228) |
| 10 | Avec une salle : à la dernière étape d'une réservation d'un seul jour, le matériel choisi part en demande de prêt jointe, livrée à la salle sur le créneau ; la réservation annulée ou refusée annule ce prêt | MAT-09 |
| 11 | Logistique : un prêt accordé reçoit une demande d'intervention de logistique (une seule par prêt), à l'accord si le prêt commence dans les 14 jours, sinon quand il y entre (contrôle des alertes de 15 minutes) ; catégorie « Aménagement de local » (à défaut « Déménagement »), au lieu de livraison ou au lieu de stockage du premier article, corps de métier « manutention » ; tâches datées : préparation (finie avant la livraison ou le début), livraison et reprise (en livraison seulement, à l'heure du prêt), contrôle et rangement après la fin ; depuis la 0.31.1, préparation et rangement tombent dans l'horaire de l'entité (jours ouvrés, sans férié, congé ni fermeture) : la préparation dans la dernière plage ouvrée avant la remise, la veille s'il le faut, le rangement dans la première après la fin, le jour ouvré suivant s'il le faut ; un prêt annulé annule sa demande encore ouverte ; un prêt joint à une réservation a sa propre logistique | MAT-04 ; choix de Claude (DV-229) |
| 12 | Remise : de sept jours avant le début jusqu'à la fin d'un prêt accordé ; quantité sortie de chaque article (0 à l'accordée, au moins un article), numéros des unités sorties pour un article suivi à l'unité (actives, ni hors service, ni sorties avec un autre prêt), nom de la personne qui reçoit (2 à 120 caractères) ; le prêt passe « Remis » | MAT-06 ; choix de Claude (DV-229) |
| 13 | Signature de la personne qui reçoit (à la remise) ou qui rend (au retour), dessinée sur l'écran, facultative ; une par moment, refaite tant que le prêt est dans l'état du moment ; lue par qui gère et imprimée sur le bon | MAT-06 ; choix de Claude (DV-229) |
| 14 | Retour d'un prêt remis, article par article : quantités manquantes et abîmées (le reste revient complet), ou l'état de chaque unité ; chiffrage par le serveur au barème de l'article (sans barème : 0, et la ligne le dit), total gardé sur le prêt ; le manquant et l'abîmé passent hors service, liés au prêt, sans le contrôle des prêts accordés (le matériel n'est plus là ; les prêts touchés sont rendus et notés au journal) ; demande de réparation de l'abîmé sur choix (catégorie « Mobilier › Réparation »), dont la fin remet le matériel en service ; le prêt passe « Rendu » ; le demandeur est averti, avec la variante « manques » | MAT-05 ; choix de Claude (DV-229) |
| 15 | Photos du retour : dix au plus par prêt, JPEG ou PNG, plafond de taille de l'entité ; ajoutées et supprimées réellement par qui gère, sur un prêt remis ou rendu ; lues par qui gère et le demandeur | MAT-05 ; choix de Claude (DV-229) |
| 16 | Rappel de retour au demandeur 24 heures avant la fin d'un prêt remis, une fois ; en retard (fin passée, pas rendu), avis au demandeur et à qui gère, une fois ; vue « Sortis » et étiquette « En retard » | MAT-06 ; choix de Claude (DV-229) |
| 17 | Bon de prêt en PDF, FR ou NL (par défaut la langue du demandeur) : prêt, lignes, conditions, remise et signature (ou une zone à signer), puis retour, montants et signature ; lu par le demandeur et par qui gère | MAT-06, LNG-06 |
| 18 | L'objet, le bénéficiaire, la remarque, le nom de la personne qui reçoit ou signe, la remarque du retour, les signatures et les photos d'un prêt ne sont lus que par le demandeur et qui gère (fichier image d'une signature : qui gère, et sur le bon) ; jamais au journal | RGPD, minimisation |
| 19 | Le montant d'un manque ou d'un dégât est calculé et imprimé ; sa facturation (caution, facture d'un tiers) n'est pas faite par l'application avant l'étape 45 | MAT-07 reporté (D-02, accord de Thierry le 14/12/2026) |

## Écrans

| Écran | Contenu | Actions |
| --- | --- | --- |
| Matériel (menu Réservations) | Catalogue : photo, nom et code, quantité (en service sur le total), lieu de stockage ; recherche ; période « du … au … » qui ajoute la quantité disponible ; qui gère : vue « Hors service » (depuis la 0.31.1, avec le prêt d'où vient le matériel manquant ou abîmé) | Demander un prêt, ouvrir un article ; qui gère : Ajouter un article, Remettre en service |
| Fiche d'un article (volet) | Photo, code, suivi, quantité, lieu de stockage, préparation et retour, barème, description, conditions, disponibilité des 14 prochains jours, unités, hors service en cours (qui gère) | Demander un prêt ; qui gère : Modifier, Mettre hors service, Désactiver ou Réactiver, photo, unités |
| Demander un prêt (assistant en trois étapes) | 1. du, à partir de, au, jusqu'à ; 2. chaque article avec sa quantité disponible ; 3. pour quoi, retrait ou livraison (lieu), pour qui, remarque, récapitulatif | Envoyer la demande |
| Prêts (menu Réservations) | Les siens (à venir ou tous) ; qui gère : « À valider (n) », « Sortis » et « Tous » ; numéro et objet, période, matériel, demandeur, état écrit, « En retard » | Ouvrir ; qui gère : Accorder, Refuser, Remettre le matériel, Enregistrer le retour ; Annuler le prêt |
| Fiche d'un prêt (volet) | État, période, matériel (accordé sur demandé, puis sorti et unités, puis manquant, abîmé et montant), pour quoi, remise, pour qui, demandeur, réservation de salle jointe, remarque, motif ; remise et retour (qui, quand, signature), demande de logistique (numéro), photos du retour | Bon de prêt (PDF) ; Accorder, Refuser, Remettre le matériel, Enregistrer le retour, Signer, Ajouter une photo, Annuler le prêt selon les droits |
| Accorder (fenêtre) | Chaque article : demandé, disponible sans ce prêt, quantité accordée proposée au disponible | Accorder |
| Remettre le matériel (fenêtre) | Chaque article : accordé, quantité sortie, numéros des unités ; personne qui reçoit | Remettre ; puis la fenêtre de signature (Enregistrer ou Sans signature) |
| Enregistrer le retour (fenêtre) | Chaque article : sorti, manquant, abîmé (ou l'état de chaque unité), montant au barème ; total ; demande de réparation (cochée s'il y a un dégât) ; remarque | Enregistrer le retour ; puis la fenêtre de signature |
| Réserver une salle, étape 3 | Matériel du catalogue avec sa quantité disponible sur le créneau | Quantités ; Confirmer la réservation |

Messages d'erreur : période inversée ou passée, plus de 60 jours ; pas assez de matériel (avec le disponible de chaque article) ; lieu de livraison hors de l'entité ; nom du tiers manquant ; article demandé deux fois ou aucun ; quantité accordée hors des bornes ; motif manquant ; prêt commencé ; code déjà pris, textes dans une seule langue, quantité absente, suivi changé ; matériel retenu par un prêt à venir ; unité déjà hors service, quantité en service dépassée, demande de réparation d'une autre entité, prêt accordé qui manquerait ; matériel avec une série de réservations ; remise trop tôt, prêt fini, quantités sorties hors des bornes, unités en nombre faux ou indisponibles ; quantités du retour hors des bornes ; signature figée ; article absent du prêt ; dix photos atteintes.

## Paramètres

Réglage de l'entité « Code des prêts de matériel dans le numéro » (`numerotation.pret_type`, « PR » : AC-PR-2026-00001), même règle de rang que les demandes. Module « Prêt de matériel » (Paramètres, Modules), allumé par défaut. Avis `materiel.rappel_retour` et `pret.rendu` réglables par chacun (Mes notifications). Matériel de démonstration : six articles par entité avec un barème fictif (`demo.js`, ou `demo.js --materiel` sur une installation garnie, qui donne aussi le barème aux articles de démonstration qui n'en ont pas).

## Données et conservation

Articles et unités (aucune donnée personnelle) ; mises hors service (article, unité, quantité, demande liée, prêt lié, motif, qui et quand) ; prêts : période, objet, remise et lieu, bénéficiaire (son service, ou nom et contact d'une association), remarque, lignes (demandé, accordé, sorti, manquant, abîmé, montant), unités sorties et leur état au retour, état, motif, demandeur, qui a décidé ou annulé et quand, réservation jointe, demande de logistique ; remise (qui, quand, nom de la personne qui reçoit) ; retour (qui, quand, remarque, total) ; signatures (moment, nom du signataire, image PNG) ; photos du retour.

Registre RGPD, ajouts de la 0.30.0 et de la 0.31.0 (à reprendre par le DPO dans le formalisme mené en parallèle) :

| Traitement | Données | Qui les voit | Conservation |
| --- | --- | --- | --- |
| Demande de prêt de matériel | Demandeur, période, objet, retrait ou lieu de livraison, bénéficiaire (son service, ou nom et contact facultatif d'une association), remarque, quantités | Le demandeur ; qui gère le matériel de l'entité | Avec le prêt (règle de conservation à fixer avec les réservations, D-09) |
| Mise hors service | Article, unité ou quantité, demande de réparation ou prêt liés, motif, qui et quand | Qui gère le matériel | Gardée remise ou réparée, pour l'historique de l'article |
| Remise et retour du matériel (0.31.0) | Nom de la personne qui reçoit, qui a remis et quand, qui a enregistré le retour et quand, manquant, abîmé, montants au barème, remarque du retour | Le demandeur ; qui gère le matériel | Avec le prêt (D-09) |
| Signature à la remise ou au retour (0.31.0) | Nom du signataire, image de la signature | Nom : le demandeur et qui gère ; image : qui gère, et imprimée sur le bon que lit le demandeur | Avec le prêt (D-09) |
| Photos du retour (0.31.0) | Images du matériel rendu (peuvent montrer une personne ou un lieu : à prendre sur le matériel seul) | Le demandeur ; qui gère le matériel | Avec le prêt (D-09) ; supprimées réellement par qui gère |
| Demande de logistique et de réparation (0.31.0) | Demande d'intervention ordinaire, sans l'objet ni le bénéficiaire du prêt | Comme toute demande (service technique) | Comme les demandes |

Le journal note les articles (code, suivi, quantité, lieu de stockage, barème, champs changés ; présence seulement d'une description ou de conditions), les unités (numéro), la photo de l'article (type, taille), les mises hors service (article, quantité, unité, demande, prêt), les prêts (numéro, période, mode, tiers oui ou non, lignes, quantités accordées, réservation, « motif donné »), la remise (quantités sorties, unités, « nom donné »), le retour (manquant, abîmé, montant, mises hors service, demande de réparation, prêts touchés), les signatures (moment, taille, remplacée), les photos du retour (ajout, suppression), le bon (langue) et la logistique (auto « prêt ») ; jamais l'objet, le bénéficiaire, la remarque, le texte d'un motif, le nom de la personne qui reçoit ou signe, ni les images.

## Échanges

Aucun échange extérieur. Avis : `pret.a_valider` (qui gère), `pret.confirmee` (variante « accordé en partie »), `pret.refusee`, `pret.annulee` (variante « avec la réservation »), `materiel.rappel_retour` (variante « retard », au demandeur et à qui gère), `pret.rendu` (variante « manques ») ; courriels en mode test (DV-190). MCP : 24 outils (`docs/fr/MCP.md`) ; le bon, les fichiers de signature et de photo, la signature et l'ajout de photo restent hors MCP (E-17).
