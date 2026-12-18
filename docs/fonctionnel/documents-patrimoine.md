# Documents des bâtiments et des équipements : versions, validité et plans d'étage

Version 0.35.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Étape 27 du planning, point 4 (PAT-03, PAT-01, REF-05 ; DV-242) et point 5 (plans d'étage, PAT-04 ; DV-243).

## Objet

Ranger les documents techniques d'un bâtiment (plans, attestations, certificats, dossier d'intervention ultérieure) et d'un équipement (notices, rapports d'entretien, attestations), garder chaque version déposée et prévenir le service avant la fin de validité d'une attestation ou d'un certificat (cahier des charges PAT-03). Le plan d'un niveau, déposé en image ou en PDF, se consulte depuis la fiche de chaque local de ce niveau (PAT-04). Chaque entité a ses documents et sa numérotation : rien n'est partagé entre l'administration communale et le CPAS. Ces documents sont distincts des documents de référence de l'aide (AID-01), qui s'adressent à tous les agents.

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Ouvrier, chef d'équipe | Consulte les documents d'un bâtiment, d'un niveau ou d'un équipement et télécharge la version en cours ou une version précédente ; voit le plan de l'étage sur la fiche d'un local |
| Gestionnaire technique, responsable du service technique | Ajoute un document, dépose une nouvelle version avec sa date de validité, corrige le titre, la catégorie, le délai d'alerte ou la date de la version en cours, retire et remet en ligne ; reçoit les alertes de validité |
| Responsable du service technique | Règle les catégories dans Listes de valeurs |
| Demandeur, valideur, lecteur | Ne voit pas ces documents |

## Règles

| N° | Règle | Source |
| --- | --- | --- |
| 1 | Un document vise un bâtiment, un niveau ou un équipement de l'entité active, jamais deux cibles ; un site ou un local est refusé (« DOCUMENT_LIEU ») ; la cible ne change pas. Les documents d'un niveau sont ses plans d'étage | PAT-01, PAT-04, REF-05 |
| 2 | Référence propre à l'entité, donnée par l'application : DOC-0001, DOC-0002… | REF-02 |
| 3 | Titre obligatoire (200 caractères) ; catégorie de la liste « Catégories des documents des bâtiments et des équipements » (7 livrées : plans, attestation, certificat, dossier d'intervention ultérieure, rapport, notice, autre) ; délai d'alerte de 0 à 365 jours, 30 par défaut ; sur un niveau, catégorie « Plans » et délai 0 par défaut (un plan n'a pas d'échéance) | PAT-03, PAT-04, REF-08 |
| 4 | Chaque dépôt (PDF, JPEG ou PNG, contrôlé, 10 Mo au plus) crée la version suivante, avec sa date de validité facultative ; la dernière fait foi ; les précédentes restent consultables | PAT-03 |
| 5 | Validité au jour de Bruxelles : « valable jusqu'au… », « à renouveler » dans le délai d'alerte (date comprise ; jamais avec un délai 0), « échu » le lendemain de la date | PAT-03 |
| 6 | Alertes « validité bientôt échue » puis « validité échue », cloche et courriel, aux personnes qui gèrent les lieux de l'entité ; une fois par document, type et date ; une date corrigée ou une nouvelle version en refait. Contrôle toutes les 15 minutes dans l'API. Rien pour un document retiré, une cible désactivée ou le module Patrimoine éteint | PAT-03, NOT-01 |
| 7 | Avis sans texte libre : référence, bâtiment ou équipement (code et nom), date ; jamais le titre | NOT-06 |
| 8 | Aucune suppression : retrait avec motif, remise en ligne possible ; versions et fichiers gardés | STD |
| 9 | Écriture : gestionnaire ou responsable, module Patrimoine actif, cible active pour créer ou déposer. Cloison : un document de l'autre entité répond 403 | SEC-01, API-04 |
| 10 | Plan de l'étage d'un local : les documents en ligne qui ont une version du niveau qui contient le local, triés par titre (ordre alphabétique français) ; une image s'affiche et s'agrandit, un PDF s'ouvre dans un nouvel onglet ; un local hors niveau n'a pas de plan d'étage ; un site ou un bâtiment répond « LIEU_PAS_LOCAL » | PAT-04 |

## Écrans

| Écran | Contenu | Actions |
| --- | --- | --- |
| Patrimoine, bâtiment choisi : « Documents du bâtiment » (sous la fiche du bâtiment) | Par document : référence et titre, catégorie, validité en couleur, lien de la version en cours (taille), « Versions précédentes (n) » avec la date de dépôt et de validité de chacune ; un document retiré grisé avec son motif (pour qui gère) | « Ajouter un document » ; par document : « Nouvelle version », « Modifier », « Retirer » ou « Remettre en ligne » |
| Fiche d'un équipement (volet) : « Documents de l'équipement » | Même contenu | Mêmes actions |
| Patrimoine, niveau choisi : « Plans de l'étage » | Même contenu, pour les plans du niveau | « Ajouter un plan » (catégorie « Plans » proposée, alerte 0) ; mêmes actions par plan |
| Patrimoine, local choisi : « Plan de l'étage · code et nom du niveau » | Chaque plan : titre, image (agrandie d'un clic) ou lien « Ouvrir le plan (PDF) » ; sinon « Aucun plan pour ce niveau. » ou « Ce local n'est sur aucun niveau » | Pour qui gère : « Ajouter un plan sur le niveau … » ouvre le niveau |
| Ajouter un document | Titre, catégorie, alerte avant la fin de validité (jours), fichier, valable jusqu'au (avec un fichier) | Enregistrer |
| Nouvelle version | Fichier, valable jusqu'au | Déposer |
| Cloche et courriel | « Document DOC-0001 : validité bientôt échue. » ; « … validité échue, à renouveler. » | Ouvre le bâtiment ou l'équipement |

## Données et conservation

Aucune donnée personnelle dans un document ni dans ses métadonnées affichées ; un scan peut en contenir (attestation signée) : il n'est lu que par le service technique et les ouvriers. Le journal d'audit garde la création (référence, titre, cible, catégorie, délai), les champs changés (avant, après), chaque version (numéro, type, taille, date de validité ; jamais le nom du fichier), le retrait (motif) et la remise en ligne. Un PDF ne se réécrit pas : ses métadonnées de document restent (limite connue de `fichiers.js`). Conservation des fichiers : tant que le document existe, versions comprises (à confirmer avec le DPO, D-09).

## Échanges

Routes `/api/documents-patrimoine` (liste avec filtres bâtiment ou niveau, équipement, catégorie et validité ; fiche ; création ; modification ; retrait ; dépôt d'une version ; fichier d'une version) et `GET /api/lieux/:id/plans-etage` (plan de l'étage d'un local ou d'un niveau). Outils MCP `list_documents_patrimoine`, `get_document_patrimoine`, `create_document_patrimoine`, `update_document_patrimoine`, `deactivate_document_patrimoine` (deux appels), `get_plans_etage`. Hors MCP (écart E-17) : le dépôt d'une version et la lecture de son fichier. Module « patrimoine » : éteint, il ferme les écritures et les alertes ; la lecture reste ouverte.

## Limites

Les contrôles réglementaires (étape 30) auront leur propre échéancier et leur rapport joint ; un document ne s'y rattache pas encore. Pas de document sur un local ni sur un site ; pas de repère du local dessiné sur le plan (le plan s'affiche tel qu'il a été déposé) ; pas d'aperçu intégré d'un PDF (il s'ouvre dans le lecteur du navigateur ou du téléphone). Pas de tableau des documents à renouveler de toute l'entité à l'écran (la liste et le MCP le donnent par le filtre « validite »). Aucune donnée de démonstration.

## Note de version

FR : Nouveau : chaque bâtiment et chaque équipement a ses documents (plans, attestations, certificats), avec toutes leurs versions et une alerte avant la fin de validité.

NL : Nieuw: elk gebouw en elke uitrusting heeft zijn documenten (plannen, attesten, certificaten), met al hun versies en een waarschuwing vóór het einde van de geldigheid.

FR (point 5) : Nouveau : le plan d'un étage, déposé en image ou en PDF sur le niveau, se voit depuis la fiche de chaque local.

NL (punt 5) : Nieuw: het plan van een verdieping, als afbeelding of PDF toegevoegd bij de verdieping, is zichtbaar vanuit de fiche van elk lokaal.
