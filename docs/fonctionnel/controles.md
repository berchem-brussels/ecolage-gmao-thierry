# Contrôles réglementaires : types, échéancier, passages, remarques

Version 0.37.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Étape 30 du planning, points 1 à 3 (CTL-01 à CTL-05, REC-05, M-22 ; DV-257 à DV-259).

## Objet

Tenir la liste des contrôles que la loi impose à l'entité : texte, article, fréquence, agrément demandé, et la trace de leur relecture. Suivre leur échéance par lieu et par équipement, garder le résultat et le rapport de chaque passage, et suivre chaque remarque jusqu'à sa levée. Donner au conseiller en prévention la situation de chaque bâtiment.

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Responsable du service technique | Crée un type, ajoute une version, note la relecture à la source et la validation du conseiller en prévention, désactive et remet en route |
| Gestionnaire technique et responsable | Suivent un contrôle, enregistrent un passage et son rapport, lèvent ou rouvrent une remarque, en font une fiche d'intervention, corrigent une échéance, annulent le dernier passage, retirent un contrôle ; reçoivent les alertes |
| Gestionnaire technique | Lit, exporte et imprime les types de contrôle |
| Autres rôles | N'ont pas l'écran |

## Règles

| N° | Règle | Source |
| --- | --- | --- |
| 1 | Aucune règle légale dans le code : seize types livrés par `backend/config/types-controle.json`, posés une fois dans chaque entité, puis réglés par elle | CTL-01, standard 16.3 |
| 2 | Code unique dans l'entité (« TYPE_CONTROLE_DUPLICATE »), jamais changé ensuite ; neuf familles | CTL-01 |
| 3 | Texte légal dans les deux langues ; précision dans les deux langues ou dans aucune ; page officielle en https seulement | CTL-01 |
| 4 | Fréquence : un nombre et une unité, ou aucun des deux quand le texte n'en fixe pas (« TYPE_CONTROLE_FREQUENCE ») | CTL-01 |
| 5 | Tout changement légal crée une version ; une version ne se modifie ni ne s'efface ; sa date d'effet ne recule pas (« TYPE_CONTROLE_DATE ») et peut être à venir ; une version sans changement est refusée (« TYPE_CONTROLE_IDENTIQUE ») | Standard 16.3 |
| 6 | À une date donnée s'applique la dernière version dont la date d'effet est atteinte ; une date passée rend la version de l'époque | Standard 16.3 |
| 7 | « Lue à la source le » et « validée par le conseiller en prévention le » se notent par version, jamais dans le futur (« TYPE_CONTROLE_JOUR_FUTUR »), et ne passent pas à la version suivante ; aucun type n'est livré validé | CTL-05, D-12 |
| 8 | Un bandeau compte les références non validées | CTL-05 |
| 9 | Désactivation avec un motif, remise en route ; rien ne s'efface | STD |
| 10 | Lecture : « controles:regler » ou « demandes:traiter » ; écriture : « controles:regler » et module Contrôles actif. Un type de l'autre entité répond 403 | SEC-01, API-04 |

### Échéancier, passages, remarques (point 2)

| N° | Règle | Source |
| --- | --- | --- |
| 11 | Un contrôle lie un type actif à un lieu (site compris) ou à un équipement ; un seul actif par type et par cible (« CTL_DUPLICATE ») ; référence CR-0001 par entité ; échéance passée admise à la création ; un équipement déplacé emmène son contrôle | CTL-02 |
| 12 | État de l'échéance : échu, bientôt échu (dans le plus grand délai d'alerte), à jour. Il ne dit rien du résultat ni des remarques, montrés à part | CTL-02 |
| 13 | Alertes à 90, 30 et 7 jours (réglages de l'entité, 0 : aucune), puis le lendemain de l'échéance ; une fois par délai et par échéance ; cloche et courriel au gestionnaire et au responsable ; rien pour un contrôle retiré, une cible désactivée ou le module éteint | CTL-02 |
| 14 | Passage : date passée ou du jour, après le précédent, une seule fois par jour ; un organisme (liste ou nom) ; conforme sans remarque, les deux autres résultats avec une remarque au moins | CTL-03 |
| 15 | Échéance suivante par la fréquence de la version légale en vigueur le jour du passage ; plus tard : raison obligatoire ; sans fréquence légale ou après « non conforme » : date obligatoire | CTL-03, standard 16.3 |
| 16 | Rapport PDF, JPEG ou PNG, 10 Mo, au moment du passage ou après ; chaque dépôt est une version, les précédentes restent | CTL-03 |
| 17 | Remarque ouverte jusqu'à sa levée expliquée, même après le passage suivant ; rouverte avec une explication ; une fiche d'intervention au plus, qui ne lève pas la remarque d'office | CTL-03 |
| 18 | Le dernier passage s'annule avec un motif : gardé lisible, l'échéance d'avant revient ; une échéance corrigée à la main demande une raison, au journal | STD |
| 19 | Lecture : service technique ; écriture : « controles:gerer » et module actif. Le journal ne porte ni le texte d'une remarque ni un nom de fichier | SEC-01, RGPD |

### Tableau de conformité (point 3)

| N° | Règle | Source |
| --- | --- | --- |
| 20 | Une ligne par bâtiment actif, même sans contrôle suivi ; un bâtiment désactivé reste s'il a encore un contrôle ; une ligne « Hors bâtiment » pour les contrôles d'un site | CTL-04 |
| 21 | Comptes : suivis, à jour, bientôt échus, échus, non conformes au dernier contrôle, sans résultat enregistré, remarques ouvertes et en retard, références légales à valider ; totaux des lignes affichées | CTL-04 |
| 22 | « À traiter » : aucun contrôle suivi, un échu, un non conforme ou une remarque ouverte. Avec une famille choisie, « aucun » vaut pour cette famille | CTL-04 |
| 23 | Export Excel en trois feuilles (bâtiments, contrôles, remarques à lever), selon les filtres ; CSV : la première seulement | CTL-04 |
| 24 | Le tableau montre ce qui est encodé et le dit : il n'atteste pas la conformité | Standard 16.3 |

## Écrans

« Contrôles réglementaires » (`/controles`, groupe « Service technique ») : onglets « Échéancier », « Par bâtiment » et « Remarques à lever », fiche avec les passages, export de l'échéancier, impression.


« Types de contrôle » (`/types-controle`, groupe « Patrimoine et réglages ») : liste, filtres (famille, relecture, désactivés), recherche, export Excel ou CSV, impression ; fiche avec toutes ses versions.

## Technique

- Point 3 : `GET /api/controles/conformite` et `/conformite/export`, outil MCP `get_conformite_batiments` ; `components/controles/TableauConformite.tsx`.
- Point 2 : tables `controles`, `controle_passages`, `controle_remarques`, `controle_rapports`, `controle_alertes` (même migration) ; `services/controles.js`, `services/avertir.js` (partagé avec les documents) ; routes `/api/controles` ; onze outils MCP ; dépôt et lecture d'un rapport et export hors MCP (E-17). Tests : `controles` (serveur et interface).
- Tables `types_controle` et `types_controle_versions` (migration `038_controles`) ; service `services/types-controle.js`.
- Routes `/api/types-controle` (liste, `/export`, fiche avec `?le=`, création, modification, `/:id/versions`, `/:id/relecture`, désactivation) ; mêmes opérations par le MCP, sauf l'export (E-17).
- Journal : `type_controle.create`, `.update`, `.version`, `.relecture`, `.deactivate`, `.reactivate`.
- Tests : `types-controle`, `conformite` (un test par type livré), `cloison`, `mcp` ; interface `types-controle`.

## Démonstration

`node src/demo.js --equipements` (et la commande complète) ajoute sept contrôles suivis, avec leur dernier passage par un organisme fictif et trois remarques ouvertes. `--retirer` les retire.

## Limites

L'application ne se déclare pas conforme. La liste ne couvre pas tout : voir `docs/fr/CONFORMITE.md`, sections 2 et 4.
