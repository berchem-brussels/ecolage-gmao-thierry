# Compteurs : relevés, consommations, entretien à seuil d'heures

Version 0.37.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Étape 31 du planning, point 4 de la 0.37.0 (CPT-01 à CPT-04 ; DV-261). L'import de relevés (CPT-05) est fait en 0.38.0 : voir `imports.md`.

## Objet

Noter les index des compteurs d'énergie, d'eau et d'heures de fonctionnement, sur ordinateur ou sur téléphone ; refuser un index impossible et faire relire un index surprenant ; montrer ce que consomment les bâtiments ; déclencher un entretien quand une machine a assez tourné.

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Ouvrier, chef d'équipe | Cherchent un compteur, lisent ses relevés, enregistrent un relevé (« compteurs:relever ») |
| Gestionnaire technique et responsable | En plus : créent, modifient, mettent hors service un compteur, notent un remplacement, annulent un relevé, lisent et exportent les consommations (« compteurs:gerer ») |
| Responsable | Règle le seuil d'un relevé anormal (réglages de l'entité) |
| Autres rôles | N'ont pas l'écran |

## Règles

| N° | Règle | Source |
| --- | --- | --- |
| 1 | Types et unités : électricité (kWh, MWh), gaz (m³, kWh), mazout (L), eau (m³, L), heures (h) (« COMPTEUR_UNITE ») ; sur un lieu ou un équipement ; un équipement déplacé emmène ses compteurs ; référence CP-0001 par entité | CPT-01 |
| 2 | Code EAN de 18 chiffres pour l'électricité et le gaz, clé de contrôle vérifiée (« COMPTEUR_EAN »), unique parmi les compteurs en service de l'entité (« COMPTEUR_DUPLICATE ») | CPT-01 |
| 3 | Type et unité figés dès le premier relevé (« COMPTEUR_RELEVES ») ; le lieu et l'équipement ne changent pas | CPT-01 |
| 4 | Relevé : jamais à venir (« RELEVE_JOUR_FUTUR »), un par jour (« RELEVE_DEJA »), ni sous le précédent (« RELEVE_INFERIEUR ») ni au-dessus du suivant (« RELEVE_SUPERIEUR ») ; un relevé oublié s'ajoute à sa date | CPT-02 |
| 5 | Compteur d'heures : jamais plus de 24 heures par jour, un jour de marge pour l'heure de lecture (« RELEVE_HEURES ») | CPT-02 |
| 6 | Saut anormal : consommation par jour au-dessus de 3 fois la moyenne de l'année écoulée (réglage de l'entité, 0 : pas de contrôle), dès deux intervalles et 30 jours de recul ; accepté si la personne confirme avoir relu le compteur, et noté sur le relevé (« RELEVE_A_CONFIRMER ») | CPT-02 |
| 7 | Compteur remplacé ou remis à zéro : dernier index de l'ancien et premier du nouveau, le jour du dernier relevé ou après (« RELEVE_REMPLACEMENT ») ; la consommation et les seuils d'entretien continuent | CPT-02 |
| 8 | Un relevé ne se modifie pas : il s'annule avec un motif et se refait ; un remplacement ne s'annule que s'il est le dernier (« RELEVE_DERNIER ») | STD |
| 9 | Consommation par mois : entre deux relevés, répartie à parts égales par jour. Un mois est « incomplet » si un de ses jours n'est pas entre deux relevés de chaque compteur | CPT-03 |
| 10 | Écart avec l'année précédente : seulement sur les mois complets des deux années | CPT-03 |
| 11 | Total d'un bâtiment ou de l'entité : les compteurs « principaux » ; un sous-compteur n'y est pas. MWh additionnés en kWh, litres d'eau en m³ ; le gaz en m³ et en kWh reste séparé | CPT-03 |
| 12 | Un compteur d'heures déclenche un plan préventif : fiche « préventif », règle 6 | CPT-04 |
| 13 | Hors service avec un motif, remise en service ; refusé tant qu'un plan s'en sert (« COMPTEUR_PLANS ») ; rien ne s'efface | STD |
| 14 | Module Compteurs éteint : lecture seule ; les plans liés à un compteur suivent leur calendrier seul, et les seuils dus se rattrapent au retour | API-04 |
| 15 | Un compteur ou un relevé de l'autre entité répond 403 | SEC-01 |

## Écrans

« Compteurs » (`/compteurs`, groupe « Service technique ») : liste avec le dernier index et « Relever » ; onglet « Consommations » (graphique par énergie, tableau des mois, tableau par compteur) ; fiche d'un compteur (`?compteur=`) avec ses relevés, les entretiens qu'il déclenche et sa consommation. Sur téléphone, l'index et « Relever » sont sous le nom du compteur. Chaque nombre du graphique est aussi dans le tableau.

## Données et conservation

Aucune donnée personnelle hormis qui a relevé, créé ou annulé. La remarque d'un relevé est un texte libre : l'aide demande de n'y nommer personne ; elle n'est pas au journal. Conservation : tant que le compteur existe (à confirmer avec le DPO, D-09).

## Échanges

Routes `/api/compteurs` (liste, fiche, `/export`, `/consommation`, `/consommation/export`, `/:id/releves`, `/:id/remplacement`, `/releves/:id/annuler`). Outils MCP (dix) : `list_compteurs`, `get_compteur`, `create_compteur`, `update_compteur`, `deactivate_compteur` (deux appels), `list_releves_compteur`, `enregistrer_releve_compteur`, `remplacer_compteur`, `annuler_releve_compteur` (deux appels), `get_consommation`. Hors MCP (écart E-17) : les deux exports.

## Démonstration

`node src/demo.js --equipements` (et la commande complète) ajoute sept compteurs fictifs avec un relevé le premier de chaque mois depuis janvier de l'année précédente ; « Heures de la ventilation » s'arrête juste sous le seuil de 4 500 heures du plan « Révision de la ventilation » : le relevé suivant peut créer la fiche. `--retirer` met ces compteurs hors service.

## Limites

Un relevé demande le réseau : il ne se garde pas sur le téléphone hors connexion. Pas d'import de relevés (étape 32) ni de lecture à distance. Pas de coût ni de tarif. Pas de correction selon le climat (degrés-jours). Pas de compteur de kilomètres : il vient avec les véhicules (étape 35).
