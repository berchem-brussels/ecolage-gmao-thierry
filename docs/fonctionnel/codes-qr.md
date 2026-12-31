# Codes QR des lieux et des équipements

Version 0.38.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Étape 32 du planning, point 3 (DEM-13, OUV-11, D-03 ; DV-268).

## Objet

Coller une étiquette sur un local ou un équipement ; la scanner avec l'appareil photo du téléphone pour arriver au bon endroit de l'application.

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Tout agent | Scanne : la demande s'ouvre avec le lieu, et l'équipement s'il y en a un, déjà remplis |
| Ouvrier, chef d'équipe, gestionnaire, responsable | Scannent un équipement : sa fiche s'ouvre, avec « Signaler un problème ici » ; un lieu ouvre la demande |
| Gestionnaire et responsable (`lieux:gerer`) | Impriment les étiquettes dans « Étiquettes QR » ou depuis une fiche |

## Règles

| N° | Règle | Source |
| --- | --- | --- |
| 1 | Le code contient l'adresse de l'application et un numéro (`/qr/l/12` pour un lieu, `/qr/e/34` pour un équipement) ; aucun nom, aucune donnée | RGPD |
| 2 | Le code ne donne aucun droit : connexion obligatoire, puis retour à l'endroit scanné | SEC |
| 3 | Un numéro inconnu et un élément d'une entité où la personne n'a pas de rôle donnent la même réponse | SEC |
| 4 | Une étiquette de l'autre entité, pour qui a un rôle dans les deux : l'application s'y place et le dit | STD |
| 5 | Élément retiré : l'écran le dit et propose une demande pour le lieu | DEM-13 |
| 6 | Le code est dessiné dans le navigateur par Ant Design, déjà dans le stack ; aucun service extérieur | D-03 |
| 7 | Étiquette bilingue, noire sur blanc, en trois tailles : 70 × 32, 90 × 42 et 90 × 110 mm, sur A4 | LNG |

## Avant de coller

L'adresse imprimée est celle où l'application est ouverte. L'écran l'affiche : si elle change ensuite, toutes les étiquettes sont à refaire. Ne rien coller depuis une installation d'essai. Imprimer à l'échelle 100 % et scanner une étiquette avant de coller les autres.

## Limites

- La lecture se fait par l'appareil photo du téléphone, qui ouvre le navigateur : une application installée sur l'écran d'accueil n'est pas utilisée, et la personne se connecte la première fois.
- Pas de scan sans réseau.
- Codes vérifiés par décodage du PDF ; ni papier, ni vrai téléphone.
