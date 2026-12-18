# Plan pluriannuel d'entretien des bâtiments

Version 0.35.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Étape 27 du planning, point 6 (PAT-07, exigence PEUT ; manque M-11 de l'audit ; DV-244).

## Objet

Tenir, bâtiment par bâtiment, les gros travaux prévus dans les années qui viennent (toiture, chaudière, mise en conformité, rénovation, étude), avec leur coût estimé, leur priorité et leur état, et en tirer chaque année la synthèse et l'export pour le budget (cahier des charges PAT-07). Chaque entité a son plan et sa numérotation : rien n'est partagé entre l'administration communale et le CPAS.

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Gestionnaire technique, responsable du service technique | Consulte le plan sous la fiche d'un bâtiment et sur l'écran « Plan pluriannuel » ; ajoute, modifie, reporte, abandonne et remet en route une action ; exporte pour le budget |
| Responsable du service technique | Règle les natures dans Listes de valeurs |
| Ouvrier, chef d'équipe, demandeur, valideur, lecteur | Ne voit pas le plan (montants budgétaires) |

## Règles

| N° | Règle | Source |
| --- | --- | --- |
| 1 | Une action vise un bâtiment de l'entité active (un site, un niveau ou un local : « PLAN_PAS_BATIMENT ») et, au besoin, un équipement actif de ce bâtiment ou de ce qu'il contient (« EQUIPEMENT_HORS_BATIMENT ») ; le bâtiment ne change pas, l'équipement se change ou se retire | PAT-07, REF-05 |
| 2 | Référence propre à l'entité, donnée par l'application : PPE-0001, PPE-0002… | REF-02 |
| 3 | Année de l'année en cours (Bruxelles) à neuf ans plus tard, à la création et à chaque changement d'année (« ANNEE_PLAN ») ; une action d'une année passée reste lisible et garde son année | PAT-07 |
| 4 | Titre obligatoire (200 caractères), description (2 000) ; nature de la liste « Natures des actions du plan pluriannuel d'entretien » (6 livrées : gros entretien, remplacement d'un équipement, mise en conformité, rénovation, étude, autre) ; coût estimé en euros entiers TVAC, de 0 à 99 999 999, facultatif (« à chiffrer ») ; priorité obligatoire, nécessaire (défaut) ou souhaitable | PAT-07, REF-08 |
| 5 | États : prévue (à la création), budgétée, en cours, réalisée, reportée, abandonnée. Une année plus tardive donnée à une action prévue ou budgétée la fait passer « reportée », sauf si un état est donné en même temps ; l'année initiale reste et se lit (« Reportée (prévue en 2028) ») ; avancer une action ne change pas son état | PAT-07 |
| 6 | Abandon avec un motif, jamais d'effacement ; une action abandonnée ne se modifie plus, sauf pour lui rendre un état, ce qui la remet en route et efface le motif | STD |
| 7 | Synthèse : par bâtiment, montants par année de l'année en cours à neuf ans plus tard, total du bâtiment, nombre d'actions « à chiffrer » ; totaux par année et total général ; sans les actions abandonnées ; mêmes filtres que la liste | PAT-07 |
| 8 | Liste : sans les actions abandonnées, sauf filtre « Abandonnée » ; ordre année, priorité (obligatoire d'abord), code du bâtiment, référence | PAT-07 |
| 9 | Lecture : gestionnaire et responsable (« lieux:gerer » ou « demandes:traiter ») ; écriture : « lieux:gerer » et module Patrimoine actif ; la lecture reste quand le module est éteint. Cloison : une action de l'autre entité répond 403 | SEC-01, API-04 |

## Écrans

| Écran | Contenu | Actions |
| --- | --- | --- |
| Patrimoine, bâtiment choisi : « Plan pluriannuel d'entretien » (sous les documents) | Actions groupées par année ; en tête de chaque année, le total et le nombre d'actions « à chiffrer » ; par action : référence et titre, priorité, état (avec l'année initiale après un report), coût ou « À chiffrer », nature, équipement, description | « Voir tout le plan » ; pour qui gère : « Ajouter une action », « Modifier », « Abandonner » |
| Plan pluriannuel (menu Référentiel, pour qui gère les lieux) | Filtres bâtiment, priorité, état, nature ; tableau de synthèse bâtiments × années avec les totaux ; liste des actions (année, référence, bâtiment, titre et équipement, nature, priorité, état, coût ; motif d'une action abandonnée) | « Exporter » (Excel, CSV), « Imprimer », « Ajouter une action » ; par action : « Modifier », « Abandonner » ou « Remettre en route » |
| Ajouter une action, Modifier | Bâtiment (à l'ajout depuis l'écran du plan), année, titre, description, nature, coût estimé TVAC, priorité, état (en modification), équipement du bâtiment | Enregistrer |
| Abandonner | Motif | Abandonner |

Sur téléphone, le tableau de synthèse et la liste défilent de côté.

## Données et conservation

Aucune donnée personnelle dans une action. Le journal d'audit garde la création (référence, bâtiment, équipement, année, titre, nature, coût, priorité), les champs changés (avant, après), l'abandon (état quitté, motif) et la remise en route. L'export s'inscrit au journal (liste, format, nombre de lignes ; jamais le contenu). Conservation : tant que le bâtiment existe (à confirmer avec le DPO, D-09).

## Échanges

Routes `/api/plan-pluriannuel` (liste avec filtres bâtiment, équipement, année, priorité, état, nature ; synthèse `/synthese` ; export `/export` ; fiche ; création ; modification ; abandon). Outils MCP `list_actions_pluriannuelles`, `get_synthese_plan_pluriannuel`, `get_action_pluriannuelle`, `create_action_pluriannuelle`, `update_action_pluriannuelle`, `deactivate_action_pluriannuelle` (deux appels). Hors MCP (écart E-17) : l'export, dont les lignes et les totaux sont donnés par la liste et la synthèse. Module « patrimoine ».

Export (Excel et CSV) : année, référence, bâtiment, équipement, titre, nature, priorité, état, coût estimé TVAC (nombre dans Excel ; vide si à chiffrer), année initiale. En CSV, le coût est écrit sans séparateur de milliers ni décimale.

## Démonstration

`node src/demo.js --equipements` (et la commande complète) ajoute une douzaine d'actions sur les cinq bâtiments de démonstration, de l'année en cours à quatre ans plus tard, dont une « à chiffrer » ; une action déjà présente (même bâtiment, même titre) n'est jamais réécrite ; `--retirer` les abandonne avec le motif du retrait, la commande suivante les remet « prévues ».

## Limites

Pas de lien entre une action et les demandes ou tâches qui la réalisent ; pas de coût réel rapproché du coût estimé (étape 34) ; pas de proposition automatique d'une action de remplacement (PAT-06, M-10) ; pas d'action sur un site entier (une action par bâtiment) ; montants en euros entiers seulement.

## Note de version

FR : Nouveau : le plan pluriannuel d'entretien — les gros travaux prévus par bâtiment et par année, leur coût estimé et leur priorité, avec la synthèse et l'export Excel pour le budget.

NL : Nieuw: het meerjarig onderhoudsplan — de grote werken gepland per gebouw en per jaar, hun geraamde kost en hun prioriteit, met de samenvatting en de Excel-export voor de begroting.
