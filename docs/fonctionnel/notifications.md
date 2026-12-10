# Notifications : la cloche et le courriel

Version 0.27.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Créée en 0.17.0 ; avis d'une demande nouvelle au service technique en 0.21.3 ; moins d'avis en 0.22.0 (R4, R5 du test orienté utilisateur, DV-208) ; avis à l'ouvrier en 0.22.0 (OUV-13). Préférences de chaque personne, résumé quotidien et alerte de garde en 0.25.0 (NOT-03, NOT-05, PLA-09).

## Objet

Prévenir chaque personne de ce qui la concerne, au bon moment, sans qu'elle ait à ouvrir l'application pour vérifier : sa demande reçue, validée ou planifiée, une demande à valider, un nouveau message, une échéance proche, la réponse à un signalement (cahier des charges NOT-01, NOT-02 sans Teams, NOT-04, NOT-06, DEM-04, DEM-07, DEM-12, LNG-05, PRI-03 ; écart E-35 ; décisions de Thierry des 16 et 17/11/2026).

## Pour qui

| Rôle | Ce qu'il reçoit |
| --- | --- |
| Tout agent (demandeur, bénéficiaire, personne qui suit) | Accusé de réception, accord ou refus du chef de service, changements d'état de ses demandes et de celles qu'il suit, réponses du service, accusé et réponse de ses signalements |
| Chef de service et suppléant en période | Demande à valider ; demande partie sans son accord pour danger |
| Ouvrier, chef d'équipe (0.22.0) | Tâche confiée (à lui ou à son équipe), modifiée (date ou heure), retirée, annulée |
| Service technique (gestionnaire, responsable) | Demande nouvelle arrivée au service (depuis la 0.21.3 ; danger en priorité absolue), message d'un demandeur, mention dans une note interne, échéance proche, demande en retard, signalement à traiter |
| Personne de garde (0.25.0) | Demande en priorité absolue arrivée hors des heures de service (danger ou qualification P1), toujours, cloche et courriel |
| Toute personne (0.25.0) | Choisit dans « Mes notifications » (menu de son nom) la cloche et le courriel de chaque avis, ou le résumé quotidien |
| Administrateur | Règle le courriel et ses modèles dans Paramètres, onglet « Courriel » ; lit le journal des courriels |

## Parcours

1. Une action a lieu (dépôt, décision, changement d'état, message, signalement) ; dans la même opération, l'application crée l'avis de chaque personne concernée et met son courriel en file.
2. La cloche de l'en-tête affiche le nombre d'avis non lus de l'entité active ; la personne la touche, puis touche un avis : l'écran de la demande ou du signalement s'ouvre et l'avis est lu.
3. Le courriel part dans la langue de la personne qui le reçoit ; en mode test, il est retenu et l'administrateur le lit dans « Journal des courriels ».
4. Lire le fil d'une demande marque lus ses avis de message et de mention ; la décision du chef marque lue « Demande à valider » chez le chef et le suppléant.

## Règles

| N° | Règle | Origine |
| --- | --- | --- |
| 1 | Événements en données (`config/notifications.json`) ; seuls les événements des modules actifs sont émis et montrés | NOT-01, standard section 18 |
| 2 | Personne n'est averti de sa propre action ; seule exception, l'accusé de réception par courriel de qui envoie sa propre demande | DEM-12 |
| 3 | Un avis ne porte que le numéro, le lieu, l'état, le délai et le lien ; jamais la description, un message, un motif ni un nom | NOT-06 |
| 4 | Un courriel est écrit dans la langue de la personne qui le reçoit, depuis un modèle FR et NL réglable ; variables contrôlées | NOT-04, LNG-05 |
| 5 | Mode test livré : rien ne part, tout est retenu et lisible par l'administrateur | Décision du 16/11/2026 |
| 6 | Qui suit une demande reçoit ses changements d'état, pas ses messages (il ne lit pas le fil) | DEM-04, 0.15.0 |
| 7 | Échéance « proche » à moins de deux jours ouvrés, « en retard » dépassée ; une demande « À qualifier », déjà annoncée « nouvelle », n'a son « échéance proche » qu'une fois passée la moitié du délai de prise en charge, comptée comme la priorité compte (0.22.0, R4) ; une alerte par échéance, à la personne qui a qualifié la demande, sinon au service technique de l'entité ; les retards déjà là à la mise à jour ne font pas d'alerte | PRI-03, décision du 17/11/2026 |
| 8 | Une notification de l'autre entité ou d'une autre personne n'est jamais rendue (API et MCP) | SEC-01 |
| 9 | Avis gardés 90 jours une fois lus, 365 jours non lus ; journal des courriels 90 jours (à confirmer avec le DPO) | RGPD-04, D-09 |
| 10 | Demande nouvelle (0.21.3) : dès qu'une demande arrive « À qualifier » (dépôt direct, danger, encodage par le service) ou qu'elle est validée par le chef de service, le gestionnaire et le responsable de l'entité sont avertis, sauf l'auteur de l'action ; un danger porte la mention « priorité absolue » et ne pourra pas être désactivé quand les préférences viendront ; une demande découpée par le service n'en fait pas | DEM-06, NOT-01, DV-180 |
| 11 | Suivi d'une demande (0.22.0) : plus d'avis pour « Qualifiée » (l'état se lit sur la fiche) ; un avis non lu du suivi (reçue, validée, refusée, changement d'état, date prévue) est remplacé par le suivant : une demande, une ligne dans la cloche, au dernier état ; un avis déjà lu reste dans l'historique ; messages, mentions et alertes gardent leur ligne. Courriel à la même règle, sauf l'accusé de réception, qui part toujours : en envoi réel, un courriel du suivi attend cinq minutes dans la file et le suivant le remplace ; en mode test, un courriel retenu depuis moins de cinq minutes est remplacé | R5, DV-208, DEM-12 |
| 12 | Avis à l'ouvrier (0.22.0) : événement `tache.affectation` ; à l'affectation, les nouvelles personnes de la tâche (ouvriers, membres et chef de l'équipe) reçoivent « confiée », les personnes retirées « retirée », les personnes gardées « modifiée » si la date ou l'heure change (pas la durée seule) ; une tâche annulée, à la main ou par la fermeture de la demande, prévient ses personnes ; jamais l'auteur ; date et heure dans le courriel, jamais la description, les consignes ni le motif ; lien vers la fiche d'intervention ; un avis de tâche non lu est remplacé par le suivant sur la même demande, chaque courriel part | OUV-13, M-05 |

| 13 | Préférences (0.25.0, NOT-03) : pour chaque avis, cloche et courriel, par personne ; sans choix, tout est reçu ; trois avis ne se désactivent pas (fixés dans `config/notifications.json`) : danger parti sans validation, danger d'une demande nouvelle, alerte de garde ; refus 409 « Cet avis ne se désactive pas (danger, garde). » | NOT-03, DV-180 |
| 14 | Résumé quotidien (0.25.0, NOT-05) : au lieu d'un courriel par avis, les courriels sont gardés et partent en un seul, au premier passage du contrôle des alertes (toutes les 15 minutes) après 07:00, heure de Bruxelles ; dans la langue de la personne ; numéro, nature et lien seulement ; les avis verrouillés partent toujours tout de suite ; la cloche n'attend pas | NOT-05, NOT-06 |
| 15 | Alerte de garde (0.25.0, PLA-09) : danger arrivé au service ou demande qualifiée P1, hors des heures de service de l'entité, aux personnes de garde à cet instant ; une seule fois par demande ; lien vers la fiche pour qui lit les demandes, vers « Ma journée » pour un ouvrier | PLA-09, PRI-03 |
| 16 | Escalade (0.26.0, PRI-04) : demande P1 ou P2 non prise en charge dans son délai, au responsable (permission `demandes:escalade`), à défaut au service ; cloche et courriel, une fois par échéance ; la variante P1 ne se désactive pas | PRI-04 |
| 17 | Clôture automatique (0.26.0, CLO-02) : le demandeur reçoit l'avis de clôture habituel | CLO-02 |
| 18 | Pour qui (0.27.0, recette de la 0.26.0, R1) : « Mes notifications », l'API et le MCP ne proposent que les avis que les rôles de la personne peuvent recevoir, toutes ses entités réunies (champ `pour` du catalogue) ; un autre avis se refuse (`NOTIFICATION_INCONNUE`) ; les choix déjà enregistrés sont gardés | NOT-03 |
| 19 | Réservations de salles (0.27.0, SAL-12, SAL-13) : « réservation à valider » à qui gère les salles (une seule pour une série) ; « confirmée », « refusée », « annulée » au demandeur (une seule pour la confirmation ou l'annulation d'une série) ; jamais d'avis de sa propre action ; texte : numéro, salle, créneau (`{creneau}`) | NOT-01, NOT-06 |

## Données personnelles

| Donnée | Personnes | Finalité | Accès | Conservation |
| --- | --- | --- | --- | --- |
| Choix de la cloche et du courriel par avis, résumé quotidien (0.25.0) | Toute personne | Recevoir moins d'avis (NOT-03, NOT-05) | La personne ; journal : changement noté sans le détail | Tant que le compte existe |
| Avis en attente du résumé (0.25.0) | Destinataire | Envoyer un seul courriel par jour | Personne à l'écran ; le serveur | Jusqu'à l'envoi du résumé |
| Alerte de garde envoyée (0.25.0) | Demande (numéro), personnes de garde | Une seule alerte par demande | Serveur ; avis et courriel : la personne de garde | Avec la demande |

## Hors périmètre de la version

Écran d'administration des avis verrouillés et heure du résumé réglable (atelier) ; message Teams et notification sur l'écran du téléphone (NOT-02, D-04, D-05) ; webhooks vers la GRC (étape 38).
