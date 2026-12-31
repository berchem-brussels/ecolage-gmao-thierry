# Équipements : installations techniques en arbre

Version 0.35.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Étape 27 du planning, point 1 (REF-05, M-15 ; DV-239) et point 2 (DEM-04, GES-04, M-14, PAT-02 ; DV-240).

## Objet

Décrire les installations techniques de chaque entité (chaudières, ascenseurs, groupes de ventilation, tableaux électriques, alarmes…) et les ranger sur le patrimoine, pour qu'une demande, une intervention, un plan préventif ou un contrôle des versions suivantes désigne un équipement précis et que son historique se lise au même endroit (cahier des charges, section 6.1 et REF-05). Chaque entité a ses propres équipements : rien n'est partagé entre l'administration communale et le CPAS.

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Tout rôle de l'entité active (demandeur, ouvrier, lecteur…) | Consulte la liste et les fiches des équipements actifs, cherche un équipement |
| Gestionnaire technique et responsable du service technique | Ajoute, modifie, déplace, désactive et réactive les équipements ; dépose, remplace et supprime leur photo |
| Responsable du service technique | Règle les catégories d'équipements dans Listes de valeurs |

## Règles

| N° | Règle | Source |
| --- | --- | --- |
| 1 | Un équipement se range sur un bâtiment, un niveau ou un local actif de son entité, jamais directement sur un site | REF-05 ; cahier des charges, section 6.1 |
| 2 | Un sous-équipement (le brûleur d'une chaudière) a un équipement principal actif de la même entité et prend son lieu ; déplacer un équipement déplace ses sous-équipements | Section 6.1 |
| 3 | Trois niveaux au plus : équipement, sous-équipement, pièce ; un équipement ne se range jamais sous lui-même ni sous un de ses sous-équipements | DV-239 |
| 4 | Le code court est unique dans l'entité ; le même code peut exister dans l'autre entité | REF-02 |
| 5 | Catégorie : liste « Catégories des équipements » de l'entité (chauffage, ventilation, sanitaire, électricité, ascenseur, incendie, sécurité, menuiseries motorisées, autre) | REF-05, REF-08 |
| 6 | Criticité : basse, moyenne (par défaut) ou haute ; statut : en service, hors service ou réformé | DV-239 |
| 7 | Fournisseur : un prestataire de l'entité ou un nom libre, jamais les deux ; la fin de garantie ne précède pas la mise en service ; « Sous garantie » tant que la date de fin n'est pas passée | REF-05, REF-07 |
| 8 | Rien ne se supprime : un équipement se désactive avec un motif, s'il n'a plus de sous-équipement actif, et se réactive si son équipement principal et son lieu sont actifs | Standard, section 7.1 |
| 9 | Un lieu qui porte encore un équipement actif ne se désactive pas | DV-239 |
| 10 | Une photo par équipement ; une photo remplacée ou supprimée est effacée définitivement | Standard, section 9.1 |
| 11 | Une demande peut désigner un équipement actif du même bâtiment que son lieu, au dépôt ou à la qualification ; si la qualification change le lieu pour un autre bâtiment, l'équipement noté est retiré | DEM-04, GES-04, M-14 |
| 12 | « Moi aussi » met en tête les demandes ouvertes sur le même équipement (« Même équipement ») | DEM-04, M-14 |
| 13 | Historique d'un équipement (avec ses sous-équipements) et d'un lieu (avec ce qu'il contient) : demandes et tâches, du plus récent au plus ancien, filtrables par sorte et par année, exportables ; réservé au service technique ; aucun nom de personne | PAT-02 |

## Écrans

| Écran | Contenu | Actions |
| --- | --- | --- |
| Équipements (menu Réglages du service, après Patrimoine) | Recherche (code, noms, marque, modèle, numéro de série, catégorie, lieu, sans accents) ; filtres bâtiment (gardé dans l'adresse, `?lieu=`), catégorie, statut ; liste en arbre : équipement, puis ses sous-équipements. Colonnes : équipement, catégorie, lieu, marque et modèle, fin de garantie. Sur téléphone, une colonne avec le lieu dessous | « Ajouter un équipement » ; un clic sur un nom ouvre la fiche (`?equipement=`) ; export Excel et CSV, impression |
| Fiche d'un équipement (volet) | Catégorie, criticité, statut, garantie ; photo ; lieu ; équipement principal ; marque et modèle ; numéro de série ; mise en service ; fin de garantie ; fournisseur ; sous-équipements | « Modifier », « Ajouter un sous-équipement », photo ; en mode Complet : désactivation avec motif, réactivation |
| Formulaire | Code, noms FR et NL, lieu (ou « Le lieu est celui de l'équipement principal »), catégorie, criticité ; sous « + Plus d'options » en mode Simple : marque, modèle, numéro de série, dates, fournisseur ou nom libre, statut | Enregistrer |
| Patrimoine, fiche d'un bâtiment, d'un niveau ou d'un local | « Équipements : Voir les équipements (n) » | Ouvre l'écran Équipements filtré sur ce lieu |
| Recherche de l'en-tête | Groupe « Équipements » : cinq résultats, avec leur lieu | Ouvre la fiche |
| Nouvelle demande, qualification | « Équipement concerné » (facultatif), sous le lieu, si le bâtiment a des équipements | Choisir ou laisser vide |
| Fiche d'un équipement, « Historique » ; Patrimoine, « Voir l'historique » | Date, ligne (demande ou tâche), numéro (ouvre la demande), quoi, état, sur, détail (extrait, clôture, cause, coût réel) | Filtrer, exporter, imprimer |

## Données et conservation

Aucune donnée personnelle dans la fiche d'un équipement. Le journal d'audit garde les créations, modifications (champs avant et après), déplacements avec le nombre de sous-équipements emmenés, désactivations et réactivations, dépôts et suppressions de photo (type et taille, jamais le fichier). La photo peut montrer une personne si l'on n'y prend pas garde : métadonnées retirées, rappel à l'écran.

## Échanges

Routes `/api/equipements` (liste, export, fiche, création, modification, désactivation, photo) ; outils MCP `list_equipements`, `get_equipement`, `create_equipement`, `update_equipement`, `deactivate_equipement` et `delete_equipement_photo` (deux appels). Hors MCP (écart E-17) : l'export et le dépôt et la lecture du fichier de photo. Module « patrimoine » : éteint, il ferme les écritures ; la lecture reste ouverte, les demandes en ont besoin.

## Limites

L'historique ne montre encore ni contrôles, ni relevés, ni coûts complets (étapes 30, 31 et 34) ; plan pluriannuel : voir `plan-pluriannuel.md` (point 6) ; documents versionnés : voir `documents-patrimoine.md` (point 4) ; code QR et import depuis un fichier depuis la 0.38.0 : voir `codes-qr.md` et `imports.md`.

## Note de version

FR : Nouveau : l'écran Équipements décrit les installations techniques (chaudières, ascenseurs, ventilation…) rangées sur les bâtiments et les locaux, avec leurs sous-équipements, leur garantie et leur fournisseur.

NL : Nieuw: het scherm Uitrustingen beschrijft de technische installaties (ketels, liften, ventilatie…) op de gebouwen en de lokalen, met hun onderdelen, hun waarborg en hun leverancier.
