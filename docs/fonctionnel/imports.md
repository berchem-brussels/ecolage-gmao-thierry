# Importer une liste depuis Excel ou CSV

Version 0.38.1 · Fiche fonctionnelle (modèle du standard, section 17.8). Étape 32 du planning, points 1 et 2 (IMP-01, IMP-02, CPT-05, REF-04 ; DV-266, DV-267).

## Objet

Remplir une liste d'un coup depuis un fichier, voir d'abord ce qui sera créé et ce qui sera refusé, corriger, recommencer sans créer de doublon.

## Pour qui

| Rôle | Listes |
| --- | --- |
| Gestionnaire technique | Lieux, équipements, compteurs, relevés, contrôles, plans préventifs |
| Responsable | Les mêmes, plus salles, matériel, prestataires, équipes |
| Gestionnaire des réservations | Salles, matériel |
| Administrateur | Services, rattachement des agents (même sans rôle dans une entité) |
| Autres rôles | N'ont pas l'écran |

Le droit `imports:utiliser` ouvre l'écran ; chaque liste demande en plus le droit de son propre écran. Un module éteint retire ses listes.

## Règles

| N° | Règle | Source |
| --- | --- | --- |
| 1 | Trois étapes : fichier, colonnes, résultat. La simulation joue le vrai import puis l'annule : elle dit exactement ce que fera l'import | IMP-01 |
| 2 | Un import crée ; il ne modifie, ne réactive et ne désactive jamais rien. Une ligne déjà connue est « Déjà présente » | IMP-02 |
| 3 | Une ligne fausse est refusée avec sa raison ; les autres passent ; une ligne rangée sous une ligne refusée donne le numéro de celle à corriger d'abord (0.38.1) | IMP-02 |
| 4 | Un nom porté par plusieurs éléments est refusé, jamais deviné | STD |
| 5 | Chaque ligne passe par le service de l'écran : mêmes contrôles, même journal | STD |
| 6 | Fichier `.xlsx` ou `.csv` : 2 Mo, 16 Mo une fois déplié, 2 000 lignes, 60 colonnes ; macros, `.xls` et mot de passe refusés ; jamais gardé | SEC |
| 7 | Rattachement des agents : aucun compte créé ; un agent qui a déjà un service ou un lieu les garde | REF-04 |
| 8 | Un relevé annulé dans l'application n'est jamais remis ; un autre index le même jour est refusé | CPT-05 |
| 9 | Un relevé qui atteint le seuil d'un plan préventif crée la fiche, comme à l'écran ; la simulation l'annonce | CPT-04 |

## Ce qui reconnaît une ligne déjà présente

| Liste | Clé |
| --- | --- |
| Lieux | Code ; sans code, nom au même endroit |
| Équipements, matériel, équipes, services | Code |
| Salles | Local |
| Prestataires | Numéro d'entreprise ; sinon nom |
| Compteurs | Code EAN ; sinon lieu ou équipement, type et nom |
| Relevés | Compteur et jour |
| Contrôles | Type et lieu ou équipement |
| Plans préventifs | Titre et lieu ou équipement |
| Agents | Courriel |

## Ordre conseillé

Lieux ; équipements et prestataires ; salles, compteurs, contrôles, plans préventifs ; relevés après les compteurs ; agents après les services. D'anciens relevés s'importent avant de créer un plan à seuil d'heures, sinon chaque seuil franchi crée une fiche.

## Données personnelles

Le rapport montre le courriel des agents du fichier à l'administrateur seulement. Le fichier est lu en mémoire, jamais enregistré. Le journal garde la liste, le nombre de lignes et le résultat, pas le contenu.

## Limites

- À régler à l'écran ensuite : horaires, tampons et durées d'une salle ; horaire d'une équipe ; suppléant d'un valideur ; points à mesurer d'un plan ; passages et rapports déjà faits d'un contrôle.
- Un code EAN dans une colonne Excel au format Nombre perd ses derniers chiffres : la ligne est refusée. Mettre la colonne au format Texte.
- Essayé sur des fichiers fictifs seulement ; un export réel de 3P reste à essayer.
