# Préventif : plans, génération des fiches, calendrier, listes de contrôle

Version 0.37.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Étapes 28 et 29 du planning (PRE-01 à PRE-06, TEC-04, GES-01 ; écart E-35 fermé ; DV-247 à DV-253).

## Objet

Planifier les entretiens qui reviennent (chaudière, éclairage de secours, extincteurs, ascenseur, toiture…) : un plan préventif dit quoi faire, où, par qui et à quelle fréquence ; l'application crée seule la fiche quelques jours avant chaque échéance, la qualifie et prépare sa tâche, avec la liste de contrôle que l'ouvrier coche sur son téléphone. Un point non conforme devient, en un geste, une fiche corrective. Chaque entité a ses plans et sa numérotation : rien n'est partagé entre l'administration communale et le CPAS.

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Gestionnaire technique, responsable du service technique | Crée, modifie, suspend, annule et remet en route un plan ; lance la génération ; crée une fiche en avance ; lit le calendrier annuel ; voit le compteur du tableau de bord |
| Ouvrier, chef d'équipe, prestataire encodé par le service | Coche la liste de contrôle de sa tâche (case, mesure, conforme ou non) ; demande la réparation d'un point non conforme |
| Demandeur, valideur, lecteur | Ne voient pas les plans ; une fiche préventive suit le cycle ordinaire des demandes |

## Règles

| N° | Règle | Source |
| --- | --- | --- |
| 1 | Cible : un bâtiment, un niveau ou un local actif de l'entité (« PREVENTIF_CIBLE »), ou un équipement actif dont le lieu devient celui du plan (« PREVENTIF_EQUIPEMENT_LIEU » si un autre lieu est donné) ; la cible ne change plus | PRE-01, REF-05 |
| 2 | Référence propre à l'entité, donnée par l'application : PP-0001, PP-0002… | REF-02 |
| 3 | Titre (3 à 200 caractères), consignes (2 000), catégorie précise et active, durée estimée (15 minutes à une semaine), priorité de la fiche (P3 par défaut) | PRE-01 |
| 4 | Fait par : un corps de métier ou un prestataire actif de l'entité, l'un des deux, jamais les deux ni aucun (« PREVENTIF_QUI ») | PRE-01, EXT-01 |
| 5 | Fréquence : 1 à 999 jours, semaines, mois ou années ; mois et années au même quantième, ramené au dernier jour du mois (31 janvier + 1 mois = 28 ou 29 février) ; prochaine échéance aujourd'hui ou plus tard ; fiche créée 0 à 365 jours avant (14 par défaut) ; échéance suivante depuis la date prévue (défaut) ou depuis la réalisation | PRE-01, PRE-03 |
| 6 | Déclenchement par un compteur d'heures (0.37.0) : compteur en service de l'entité (« PREVENTIF_COMPTEUR »), nombre d'heures entre deux entretiens, prochain seuil au-dessus du dernier index (« PREVENTIF_SEUIL »). La fréquence reste un maximum : la fiche se crée au premier des deux termes. Seuil atteint par un relevé : fiche tout de suite, pour aujourd'hui, une seule par seuil. Ensuite, base « prévue » : le seuil avance d'autant d'heures ; base « réalisation », ou fiche née du calendrier : les heures repartent du dernier index. Relevé annulé : le seuil qu'il avait fait avancer revient ; la fiche déjà créée reste, et compte encore pour ce seuil sauf si elle est annulée. Module Compteurs éteint : le calendrier seul | PRE-01, CPT-04 |
| 7 | Liste de contrôle : 0 à 50 points ordonnés ; case (fait, pas fait), mesure (unité, bornes facultatives, la plus petite d'abord) ou conforme / non conforme | PRE-04 |
| 8 | États : actif, suspendu (aucune fiche créée), annulé avec un motif ; rien ne s'efface ; un plan annulé ne se modifie plus, sauf pour le remettre actif ou suspendu | STD |
| 9 | Génération : au passage du contrôle des alertes (toutes les 15 minutes et au démarrage, sans minuteur de plus), chaque plan actif dont le jour de génération est atteint reçoit une fiche pour son échéance, une seule ; module Préventif ou Demandes éteint : rien ; un plan en échec est passé, les autres continuent | PRE-02, TEC-04 |
| 10 | Fiche créée : canal « préventif », registre de l'entité, lieu et équipement du plan, catégorie, priorité ; au nom de l'auteur du plan (à défaut le dernier qui l'a modifié, puis une personne qui gère le préventif) ; aussitôt « Qualifiée », échéance à la fin du jour d'échéance, avec une tâche (titre, consignes, corps de métier, durée) ; avec un prestataire, la fiche passe « Confiée à une entreprise extérieure » (le bon n'est pas envoyé). La liste de contrôle est copiée sur la tâche : un plan modifié ensuite ne change pas les fiches déjà créées | PRE-02 |
| 11 | Échéance suivante : base « prévue », à la création de la fiche ; base « réalisation », quand la fiche passe « Travaux terminés » (ou « Clôturée »), depuis ce jour ; fiche annulée, refusée ou regroupée : le plan repart de l'échéance. Échéances manquées (serveur arrêté) : une seule fiche, le plan saute à la première échéance à venir ; le nombre de sauts est au journal | PRE-03 |
| 12 | « Créer la fiche maintenant » : la fiche de la prochaine échéance, même avant le jour de génération (« PREVENTIF_SUSPENDU », « PREVENTIF_DEJA_GENERE ») ; « Lancer la génération » : le passage de la règle 9 pour l'entité active | PRE-02 |
| 13 | Calendrier annuel : par bâtiment, une ligne par plan, douze mois ; fiches créées (numéro, état) et échéances prévues (estimées en base « réalisation ») ; charge par mois (somme des durées, nombre d'entrées sans durée) ; filtres bâtiment et corps de métier | PRE-05 |
| 14 | Tableau de bord : « Prochaines échéances préventives », plans actifs dont l'échéance tombe d'ici 30 jours (échéances passées comprises) ; le chiffre ouvre la liste filtrée | GES-01 |
| 15 | Liste de contrôle sur la tâche : l'intervenant ou le service répond, par lots partiels, tant que la tâche est à faire ou en cours ; un point est non conforme si la case dit « pas fait », la réponse « non conforme » ou la mesure sort des bornes ; une réponse renvoyée par le téléphone hors réseau n'est jamais appliquée deux fois | PRE-04, TEC-04 |
| 16 | « Terminée » refusée tant qu'un point n'a pas de réponse (« CONTROLES_INCOMPLETS », avec les points manquants), pour l'ouvrier comme pour le service | PRE-04 |
| 17 | Fiche corrective : depuis un point non conforme seulement, une par point ; signalement depuis la tâche (mêmes règles : demandeur, droits, qualification d'office selon le paramètre de l'entité), au lieu et dans la catégorie de la fiche préventive ; sa description cite le point, la mesure, le commentaire, le plan et la fiche | PRE-06 |
| 18 | Lecture des plans : « preventif:gerer » ou « demandes:traiter » ; écriture : « preventif:gerer » (gestionnaire et responsable) et module Préventif actif. Cloison : un plan ou une tâche de l'autre entité répond 403 | SEC-01, API-04 |

## Écrans

| Écran | Contenu | Actions |
| --- | --- | --- |
| Préventif (menu Service technique) | Filtres bâtiment, état, échéance (depuis le tableau de bord) ; liste : échéance, référence, titre, lieu et équipement, fait par, fréquence, état | « Nouveau plan », « Lancer la génération », « Exporter » (Excel, CSV), « Imprimer » ; « Retirer le filtre » |
| Fiche d'un plan (volet) | Cible, catégorie, fait par, fréquence et base, prochaine échéance et jour de génération, consignes, points de contrôle, dernière fiche créée (lien) | « Modifier », « Suspendre » ou « Reprendre », « Annuler » (motif) ou « Remettre en route », « Créer la fiche maintenant » |
| Nouveau plan (assistant en quatre étapes) | 1 Où (bâtiment, niveau, local ou équipement) ; 2 Quoi (titre, catégorie, consignes, durée, priorité) ; 3 Qui et quand (corps de métier ou prestataire, fréquence, première échéance, délai, base) ; 4 Liste de contrôle | « Suivant », « Précédent », « Créer le plan » ; aussi depuis la fiche d'un équipement (« Plan préventif ») |
| Calendrier préventif (menu Service technique) | Année, filtres bâtiment et corps de métier ; grille plans × mois avec fiches et échéances prévues ; charge par mois | Année précédente, suivante ; « Imprimer » ; un plan ouvre sa fiche |
| Ma journée (ouvrier), fiche d'une demande (service) | Liste de contrôle de la tâche : un point par ligne, réponse, commentaire, état (non conforme en rouge), compteur « n sur N » | Répondre ; « Créer une fiche corrective » d'un point non conforme ; « Terminée » bloqué tant que la liste n'est pas complète |
| Tableau de bord | Carte « Prochaines échéances préventives » | Ouvre la liste filtrée sur 30 jours |

Sur téléphone, la liste, le calendrier et la liste de contrôle défilent de côté ou passent en colonne ; les réponses se gardent hors réseau et partent au retour du réseau.

## Données et conservation

Aucune donnée personnelle dans un plan, hormis l'auteur et le dernier modificateur (personnes du service). Les réponses à une liste de contrôle gardent qui a répondu et quand. Le journal d'audit garde la création d'un plan, les champs changés (avant, après), l'annulation (motif), la remise en route, chaque génération (référence, échéance, numéro, sauts, anticipée), chaque avance d'échéance (avant, après, cause), et pour une liste de contrôle les points touchés et le nombre de non-conformités, jamais le contenu des commentaires. L'export s'inscrit au journal (liste, format, nombre de lignes). Conservation : celle des demandes et des tâches pour les fiches et les réponses ; tant que la cible existe pour un plan (à confirmer avec le DPO, D-09).

## Échanges

Routes `/api/plans-preventifs` (liste avec filtres, `/calendrier`, `/export`, `/generation`, `/:id/generer`, fiche, création, modification, annulation) ; `/api/taches/:id/controles` (lecture, réponses) et `/api/taches/:id/controles/:ordre/corrective`. Outils MCP (onze) : `list_plans_preventifs`, `get_plan_preventif`, `create_plan_preventif`, `update_plan_preventif`, `deactivate_plan_preventif` (deux appels), `lancer_generation_preventive`, `generer_fiche_preventive`, `get_calendrier_preventif`, `get_controles_tache`, `repondre_controles_tache`, `creer_fiche_corrective`. Hors MCP (écart E-17) : l'export, dont les lignes sont données par la liste. Module « preventif ».

Export (Excel et CSV) : prochaine échéance, jour de génération, référence, titre, lieu, équipement, catégorie, fait par, fréquence, compteur, prochain seuil, priorité, état.

## Démonstration

`node src/demo.js --equipements` (et la commande complète) ajoute huit plans (six à l'AC : chaudière, éclairage de secours, filtres de la ventilation, thermographie du tableau électrique, extincteurs, révision de la ventilation toutes les 500 heures de marche ; deux au CPAS : chaudière, éclairage de secours) avec leurs listes de contrôle ; un plan déjà présent (même cible, même titre) n'est jamais réécrit ; `--retirer` les annule avec le motif du retrait, la commande suivante les remet actifs. Au démarrage suivant, les plans dont le jour de génération est atteint créent leur fiche.

## Limites

Pas de déclenchement au kilomètre (véhicules, étape 35, E-63) ; pas de photo exigée par point ; pas de modèle de liste de contrôle réutilisable entre plans ; pas de bon de commande envoyé au prestataire à la création de la fiche ; les démonstrations n'ont pas de catégorie « Entretien » (les plans chaudière utilisent « Radiateur », à revoir en atelier) ; pas de vue « semaine » du calendrier.

## Note de version

FR : Préventif : les entretiens qui reviennent créent tout seuls leur fiche quelques jours avant l'échéance ; « Nouveau plan » vous guide en quatre étapes, avec la liste de contrôle à cocher ; « Calendrier préventif » montre l'année bâtiment par bâtiment ; sur la fiche d'un entretien, l'ouvrier coche la liste et demande la réparation d'un point non conforme en un geste.

NL : Preventief: terugkerende onderhoudsbeurten maken vanzelf hun fiche aan enkele dagen voor de vervaldag; « Nieuw plan » begeleidt u in vier stappen, met de af te vinken controlelijst; « Preventieve kalender » toont het jaar gebouw per gebouw; op de fiche van een onderhoud vinkt de arbeider de lijst af en vraagt hij met één handeling het herstel aan van een niet-conform punt.
