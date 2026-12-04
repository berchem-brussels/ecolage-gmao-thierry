# Notes de livraison 0.23.0

01/12/2026 · GMAO communale · Étape 19 : compte rendu, mise en attente motivée, autre problème signalé sur place, répartition par le chef d'équipe, signature du responsable du local, ce que voit le demandeur

## Périmètre

Étape 19 du planning, en six points avec un « go » chacun (DV-214 à DV-216). Première version à la cadence accélérée (DV-215) : **livrée en archive seulement** ; GitHub et NIXUS la reçoivent avec la 0.24.0, sauf demande contraire de Thierry (écart E-60, à soumettre à Renaud).

- **Point 0** : nginx accepte 11 Mo sur le complément d'une demande, la pièce d'un message, la photo d'un lieu et la photo d'une tâche (1 Mo ailleurs) : un fichier trop lourd est refusé par l'application avec un message clair, plus par nginx. Décisions de Thierry : E-58 et E-59 acceptés (documents de référence), R5 confirmé (lignes de la cloche).
- **Compte rendu** (OUV-04, CLO-01) : l'ouvrier écrit ou dicte ce qu'il a fait et constaté, à part ou avec « Terminer » ; il le modifie jusqu'au jour de la fin ; le service le relit sous la tâche et le corrige avant la clôture. Jamais lu par le demandeur.
- **Mise en attente** (OUV-05) : motif en gros boutons, précision facultative ; la demande passe « En attente » avec le motif et le service est averti ; « Reprendre le travail » ; le service peut « Lever l'attente ».
- **Autre problème vu sur place** (OUV-08) : « Signaler un autre problème » crée une demande au nom de l'ouvrier, au lieu de l'intervention ; réglage de l'entité : « à qualifier » (livré) ou « déjà qualifiée » avec une tâche du jour pour lui.
- **Répartition par le chef d'équipe** (OUV-10) : « Répartir » sur la fiche (membres ou équipe, jour, heure) et « Déplacer » dans le planning, pour les tâches de ses équipes seulement.
- **Signature** (OUV-09) : case « Signature exigée » des catégories (non par défaut) ; « Terminer » ouvre d'abord « Faire signer » : nom du signataire, signature au doigt ; lue par le service et l'ouvrier, jamais par le demandeur.
- **Demandeur** (SUI-07, SUI-08) : ligne « Intervenant » (nom de l'équipe, ou prénom de l'ouvrier selon le réglage de l'entité) ; seulement les photos « après ».
- Migration `021_etape19` ; quatre outils MCP (198) ; deux routes de plus hors MCP (E-17, quinze) ; aucune dépendance ni permission nouvelle.
- Aide, captures (trois nouvelles, cinq refaites, FR et NL), assistant, visite guidée, `mobile:check`, documentation, note de version (cinq lignes).
- Tests : serveur 809, interface 466 (+1) ; preuves d'échec dans `docs/fr/SECURITE.md`, section 0.23.0.

## Commandes de mise à jour

À jouer quand Thierry installe la version (avec la 0.24.0 selon la cadence, ou tout de suite s'il le décide). Une commande à la fois ; on attend le résultat avant la suivante. La 0.23.0 s'installe sur la 0.22.1. **Avec une migration, sans relance de `demo.js`** : le mot de passe de démonstration du 19/11/2026 reste valable.

**Dans le cmd du PC** (invite `C:\Users\…>`, jamais dans la session SSH du NAS). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_23_0.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_23_0.tar.gz 100% …` (environ 15 Mo).

```
ssh admin@192.0.2.10
```

Attendu : demande du mot de passe, puis l'invite `admin@nas:~$`.

**Dans la session SSH du NAS** :

```
cd /volume1/docker/monapp
```

Attendu : aucune sortie.

```
sudo mv /tmp/gmao-v0_23_0.tar.gz .
```

Attendu : demande du mot de passe, puis aucune sortie.

```
ls -l gmao-v0_23_0.tar.gz
```

Attendu : le fichier listé avec la taille donnée dans le message de livraison. Sinon, s'arrêter : rien n'a été modifié.

```
sudo bash backup.sh
```

Attendu : `[gmao] … : sauvegarde terminée (photos copiées, pièces jointes copiées), N sauvegardes de la base conservées.` Cette sauvegarde est celle du retour arrière.

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_23_0.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.23.0.md frontend/src/components/demandes/SignatureTache.tsx
```

Attendu : les deux chemins affichés, sans « No such file ».

```
sudo docker compose build
```

Attendu, après une à cinq minutes : `gmao-api` et `gmao-web` construites, sans erreur (nginx change : bloc à 11 Mo).

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Started`.

```
sudo docker logs gmao-api --tail 30
```

Attendu : `[DB] Migration 021_etape19 appliquée`, puis `[APP] API 0.23.0 sur le port 3001`. Coller les lignes dans la conversation.

```
sudo docker compose ps
```

Attendu : `gmao-api` et `gmao-web` en `Up (healthy)`.

```
sudo bash recette.sh
```

Attendu : saisie visible du mot de passe commun de démonstration, « Mot de passe reçu : N caractère(s). », neuf lignes `OK` (contrôle 4 : version 0.23.0 ; contrôle 5 : `021_etape19`, 15 tables sur 15, 11 colonnes sur 11), puis `BILAN : 9 contrôle(s) OK, 0 en échec.` Coller toute la sortie dans la conversation.

```
exit
```

Attendu : retour à l'invite du cmd du PC.

**Retour arrière** : vers la 0.22.1, mêmes commandes avec `gmao-v0_22_1.tar.gz` ; la 0.22.1 démarre sur la base migrée (essayé sur une copie locale) ; pour revenir à l'état exact d'avant, restaurer la sauvegarde prise plus haut (`APRES-DEPLOIEMENT.md`, section de la restauration).

## Liste de contrôle à l'écran (recette courte)

À l'adresse `https://192.0.2.10:18443`, recharger avec Ctrl+F5. C : fait par Claude dans Chrome. Avant le contrôle 3, `responsable.ac` coche « Signature exigée » sur la catégorie « Éclairage » (Catégories et délais).

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés | C | `agent.ac` : une ligne 0.23.0 ; `ouvrier.ac` : deux ; `responsable.ac` : trois ; FR et NL |
| 2 | Compte rendu et attente | C | `ouvrier.ac`, une tâche du jour : « Écrire le compte rendu », puis « Mettre en attente » (motif) : la demande passe « En attente » ; `responsable.ac` lit le compte rendu et l'attente sous la tâche, « Lever l'attente » ; `agent.ac` ne voit ni le compte rendu ni la précision |
| 3 | Signature | C | `ouvrier.ac`, tâche d'éclairage : « Terminer » ouvre « Faire signer » ; nom fictif et trait ; terminée ; `responsable.ac` voit le nom et l'image ; `agent.ac` ne la voit pas |
| 4 | Demandeur | C | `agent.ac`, même demande : « Intervenant » donne l'équipe ; photo « après » visible, photo « avant » absente |
| 5 | Signalement et répartition | C | `ouvrier.ac` : « Signaler un autre problème » crée une demande « À qualifier » à son nom ; `chef-equipe.ac` : « Répartir » une tâche de l'équipe Bâtiment vers `ouvrier-2.ac` |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.23.0 dans les deux `package.json` et `package-lock.json` ; note de version |
| Tests | Serveur 809, interface 466 (+1) ; preuves d'échec |
| Sécurité | `docs/fr/SECURITE.md`, section 0.23.0 ; cloison des routes nouvelles testée par l'API et le MCP |
| RGPD | Registre complété (`docs/fonctionnel/interventions.md`) |
| Bilinguisme | Textes nouveaux en FR et en NL |
| Accessibilité | `npm run a11y` 0 erreur ; axe-core sur les blocs nouveaux |
| API et MCP | 198 outils ; E-17 étendu (quinze routes) |
| Déploiement | Commandes ci-dessus ; installation reportée à la 0.24.0 (E-60, à soumettre à Renaud) ; aucune valeur réelle de l'hébergement dans l'archive |

## Questions RGPD

- **Compte rendu** : texte libre de l'ouvrier ; il ne doit contenir aucune donnée sensible sur une personne (consigne de l'aide). Lu par le service et l'intervenant, jamais par le demandeur ; le journal garde sa longueur seulement.
- **Signature et nom du signataire** : donnée d'un tiers (le responsable du local). Gardée avec la demande, lue par le service et l'intervenant seulement ; ni le nom ni l'image au journal. Ce n'est pas une signature électronique au sens d'eIDAS : une attestation simple. Durée de conservation à fixer par le DPO (D-09).
- **Prénom de l'ouvrier** montré au demandeur seulement si l'entité le choisit ; par défaut, le nom de l'équipe.
- Rien de cela ne part dans un avis ni dans un courriel.

## Simulé ou incomplet

- Pas de Docker dans le bac à sable : images et nginx non reconstruits par Claude ; le bloc nginx à 11 Mo a été vérifié avec nginx dans le bac à sable, l'API remplacée par une fausse ; le refus d'un fichier de 2 Mo dans le message de l'application est à voir sur NIXUS.
- `mobile:check` ciblé (« Ma journée », fiche d'intervention, photos, heures, « Mettre en attente », « Faire signer ») : six appareils Chromium (320 à 1280 px), FR et NL, aucun défaut ; WebKit non disponible dans le bac à sable cette fois, passage complet non rejoué.
- Signature au doigt vérifiée par le test de l'écran (événements de pointeur simulés) et par la capture ; pas sur un vrai téléphone.
- Pas d'installation sur NIXUS pour cette version (E-60).
