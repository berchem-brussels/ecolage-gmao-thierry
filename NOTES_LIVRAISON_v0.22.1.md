# Notes de livraison 0.22.1

01/12/2026 · GMAO communale · Correctif de la recette de la 0.22.0 : consignes du service sur la fiche de l'ouvrier, texte des rôles d'un document, visite guidée

## Périmètre

Version de correctif (règle du projet : un défaut constaté en recette se corrige par une version 0.Y.Z avant l'étape suivante), en trois points avec un « go » chacun (DV-213). Aucune migration, aucune dépendance, aucune permission, aucun réglage, aucun outil MCP nouveau.

- **D1 (recette de la 0.22.0, contrôle 4)** : les consignes écrites par le service à la qualification n'apparaissaient pas sur la fiche d'intervention de l'ouvrier (le serveur les rendait, l'écran ne montrait que celles de la tâche). La fiche montre « Consignes du service », puis « Consignes pour cette tâche » quand la tâche en a.
- **R1 (contrôle 8)** : dans la fenêtre d'un document de référence, le texte d'aide « Aucun rôle coché : personne ne le voit encore » restait affiché avec des rôles cochés et se lisait comme une alerte. Il devient « Si aucun rôle n'est coché, personne ne le voit encore, sauf qui gère les documents. »
- **Visite guidée (remarque du contrôle 4)** : à la première connexion, la bulle se posait par-dessus la fiche d'intervention ouverte par le lien d'un avis. Elle attend désormais qu'aucune fenêtre ni aucun volet ne soit ouvert ; si une fenêtre ou un volet s'ouvre pendant la visite, elle se ferme sans être notée vue et revient quand tout est refermé.
- **Alerte CodeQL** de la demande de fusion de la 0.22.0 (« Incomplete string escaping » dans `backend/tests/avis-taches.test.js`) : corrigée dans le test avant la fusion de la 0.22.0 ; rappelée ici pour mémoire.
- Aide : fiche « Ma journée » (consignes du service puis celles de la tâche) ; `docs/fonctionnel/interventions.md`.
- Note de version : trois lignes (tous : visite guidée ; ouvrier : consignes du service ; service technique : ses consignes vues par l'ouvrier).
- Tests : serveur 777 (776 en 0.22.0), interface 451 (449 en 0.22.0) ; preuves d'échec dans `docs/fr/SECURITE.md`, section 0.22.1.

## Commandes de mise à jour

Une commande à la fois ; on attend le résultat avant la suivante. La 0.22.1 s'installe sur la 0.22.0. **Sans migration, sans relance de `demo.js`** : le mot de passe de démonstration du 19/11/2026 reste valable.

**Dans le cmd du PC** (invite `C:\Users\…>`, jamais dans la session SSH du NAS). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_22_1.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_22_1.tar.gz 100% …` (environ 15 Mo).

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
sudo mv /tmp/gmao-v0_22_1.tar.gz .
```

Attendu : demande du mot de passe, puis aucune sortie.

```
ls -l gmao-v0_22_1.tar.gz
```

Attendu : le fichier listé avec la taille donnée dans le message de livraison. Sinon, s'arrêter : rien n'a été modifié.

```
sudo bash backup.sh
```

Attendu : `[gmao] … : sauvegarde terminée (photos copiées, pièces jointes copiées), N sauvegardes de la base conservées.`

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_22_1.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.22.1.md frontend/src/pages/MaJourneePage.tsx
```

Attendu : les deux chemins affichés, sans « No such file ».

```
sudo docker compose build
```

Attendu, après une à cinq minutes : `gmao-api` et `gmao-web` construites, sans erreur.

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Started`.

```
sudo docker logs gmao-api --tail 30
```

Attendu : `[APP] API 0.22.1 sur le port 3001`, sans ligne `[DB] Migration`. Coller les lignes dans la conversation.

```
sudo docker compose ps
```

Attendu : `gmao-api` et `gmao-web` en `Up (healthy)`.

```
sudo bash recette.sh
```

Attendu : saisie visible du mot de passe commun de démonstration, « Mot de passe reçu : N caractère(s). », neuf lignes `OK` (contrôle 4 : version 0.22.1), puis `BILAN : 9 contrôle(s) OK, 0 en échec.` Coller toute la sortie dans la conversation.

```
exit
```

Attendu : retour à l'invite du cmd du PC.

**Retour arrière** : vers la 0.22.0, mêmes commandes avec `gmao-v0_22_0.tar.gz`, sans restaurer la base (aucune migration).

## Liste de contrôle à l'écran

À l'adresse `https://192.0.2.10:18443`, recharger avec Ctrl+F5. C : fait par Claude dans Chrome ; T : Thierry.

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés | C | `agent.ac` : une ligne 0.22.1 ; `ouvrier.ac` et `responsable.ac` : deux ; FR et NL |
| 2 | Consignes du service | C | `ouvrier.ac`, fiche de la tâche de AC-DI-2026-00021 : « Consignes du service » avec le texte de la qualification |
| 3 | Documents | C | `responsable.ac`, fenêtre du document de démonstration : « Si aucun rôle n'est coché, … » |
| 4 | Visite guidée | C | Compte dont la visite n'a pas été vue, ouvert par le lien d'un avis : pas de bulle tant que la fiche est ouverte ; la bulle vient après fermeture |
| 5 | Téléphone (émulation) | T | Contrôle 12 de la 0.22.0 : Chrome F12 puis Ctrl+Maj+M, iPhone et Android : « Ma journée », fiche, boutons, bouton de langue |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.22.1 dans les deux `package.json` et `package-lock.json` ; note de version |
| Tests | Serveur 777/777, interface 451 (+1) ; preuves d'échec |
| Sécurité | `docs/fr/SECURITE.md`, section 0.22.1 ; aucune route ni donnée nouvelle |
| Bilinguisme | Textes nouveaux en FR et en NL |
| Accessibilité | `npm run a11y` 0 erreur |
| API et MCP | Inchangés (194 outils) |
| Déploiement | Commandes ci-dessus ; aucune valeur réelle de l'hébergement dans l'archive |

## Questions RGPD

Aucune donnée nouvelle. Les consignes de la qualification étaient déjà lues par l'intervenant au serveur ; elles sont maintenant affichées. Elles ne doivent contenir aucune donnée personnelle sensible (rappel à faire en atelier au service technique).

## Simulé ou incomplet

- Pas de Docker dans le bac à sable : images et nginx non reconstruits par Claude.
- Pas de vrai téléphone : émulation de Chrome et `mobile:check` seulement.
