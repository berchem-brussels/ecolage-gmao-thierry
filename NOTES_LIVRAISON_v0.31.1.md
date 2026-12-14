# Notes de livraison 0.31.1

14/12/2026 · GMAO communale · Correctif de la recette de la 0.31.0 (remarques R1 à R4)

## Périmètre

Recette de la 0.31.0 jouée le 14/12/2026 sur NIXUS (Claude dans Chrome, Thierry se connectant à chaque compte ; téléphone en simulation iPhone SE dans Chrome) : contrôles conformes, quatre remarques (DV-230) :

- **R1 (défaut)** : les tâches de logistique d'un prêt tombaient hors des heures de travail (préparation de 05:00 à 09:00, rangement de 18:00 à 22:00). Elles tombent maintenant dans l'horaire de l'entité : la préparation dans la dernière plage ouvrée qui la finit avant la livraison ou le début du prêt, la veille s'il le faut ; le rangement dans la première plage ouvrée après la fin ou la reprise, le jour ouvré suivant s'il le faut. Week-ends, jours fériés, congés et fermetures de l'administration sont sautés ; une tâche n'est jamais coupée en deux. Livraison et reprise restent à l'heure du prêt. Les tâches déjà créées gardent leur heure.
- **R2** : le récapitulatif de la réservation d'une salle, avant « Confirmer », reprend les services cochés (installation, nettoyage, matériel, clés) et la remarque pour le service.
- **R3** : la fenêtre « Annuler la réservation » dit si le prêt de matériel joint et la demande au service technique (services liés) sont annulés avec elle.
- **R4** : la liste « Hors service » du matériel et la fiche d'un article disent de quel prêt vient le matériel manquant ou abîmé (« retour du prêt AC-PR-… »).

Non repris : le « premier clic sans effet » relevé pendant la recette n'est pas confirmé à la souris ; il vient peut-être de l'outil de clic de Claude. À signaler s'il se voit à la main.

**Dernière version installée sur NIXUS : 0.31.0** (14/12/2026). La 0.31.1 s'installe dessus, **sans migration, sans dépendance nouvelle, sans relance de `demo.js`** ; les deux images se reconstruisent ; `nginx.conf` inchangé.

## Commandes de mise à jour

Depuis la 0.31.0, une commande à la fois ; on attend le résultat avant la suivante.

**Dans le cmd du PC** (invite `C:\Users\…>`). Enregistrer d'abord l'archive dans `C:\gmao`.

```
scp -O C:\gmao\gmao-v0_31_1.tar.gz admin@192.0.2.10:/tmp/
```

Attendu : demande du mot de passe, puis `gmao-v0_31_1.tar.gz 100% …` (environ 22 Mo).

```
ssh admin@192.0.2.10
```

Attendu : l'invite `admin@nas:~$`.

**Dans la session SSH du NAS** :

```
cd /volume1/docker/monapp
```

Attendu : aucune sortie.

```
sudo mv /tmp/gmao-v0_31_1.tar.gz .
```

Attendu : aucune sortie.

```
ls -l gmao-v0_31_1.tar.gz
```

Attendu : la taille donnée dans le message de livraison.

```
grep '"version"' backend/package.json
```

Attendu : `"version": "0.31.0",`.

```
sudo bash backup.sh
```

Attendu : `sauvegarde terminée`.

```
sudo rm -rf backend frontend docs
```

Attendu : aucune sortie.

```
sudo tar xzf gmao-v0_31_1.tar.gz --strip-components=1
```

Attendu : aucune sortie.

```
ls NOTES_LIVRAISON_v0.31.1.md
```

Attendu : le nom du fichier.

```
sudo docker compose build
```

Attendu : `gmao-api` et `gmao-web` construites, sans erreur.

```
sudo docker compose up -d
```

Attendu : `Container gmao-api Healthy` puis `Container gmao-web Started`.

```
sudo docker logs gmao-api --tail 30
```

Attendu : `[APP] API 0.31.1 sur le port 3001`, sans ligne `[DB] Migration`.

```
sudo docker compose ps
```

Attendu : les deux conteneurs en `Up (healthy)`.

```
sudo bash recette.sh
```

Attendu : mot de passe commun visible, dix lignes `OK` (contrôle 4 : version 0.31.1 ; contrôle 5 : `029_etape26`, inchangé), `BILAN : 10 contrôle(s) OK, 0 en échec.`

```
exit
```

Attendu : retour au cmd.

## Retour arrière

Vers la 0.31.0 : mêmes commandes avec `gmao-v0_31_0.tar.gz`, sans restaurer la base (aucune migration).

## Liste de contrôle à l'écran (recette courte)

| N° | Contrôle | Qui | Attendu |
| --- | --- | --- | --- |
| 1 | Nouveautés | C | Bas du menu `v0.31.1` ; note de version : `agent.ac` une ligne, `gestionnaire-reservations.ac` deux, `responsable.ac` trois |
| 2 | R1 | C | `agent.ac` : demander un prêt de chaises pour un jour ouvré à 09:00 ; `gestionnaire-reservations.ac` : l'accorder ; `responsable.ac`, la demande de logistique : préparation la veille dans les heures de travail (par exemple de 12:15 à 16:15), rangement le jour ouvré suivant au début de l'horaire |
| 3 | R2 et R3 | C | `agent.ac` : réserver la salle du conseil avec « Installation de la salle », une remarque et des chaises : le récapitulatif montre les services et la remarque ; annuler la réservation : la fenêtre annonce le prêt joint et la demande de logistique |
| 4 | R4 | C | `gestionnaire-reservations.ac`, Matériel, « Hors service » : les lignes du retour d'AC-PR-2026-00001 portent « retour du prêt AC-PR-2026-00001 » |

## Liste de contrôle du standard

| Section | État |
| --- | --- |
| Versioning | 0.31.1 dans les deux `package.json` et `package-lock.json` ; note de version (trois lignes, cachées si le module est éteint) |
| Tests | Voir le message de livraison et `ETAT.md` ; preuves d'échec (7 retraits) dans `docs/fr/SECURITE.md`, section 0.31.1 |
| Sécurité | `docs/fr/SECURITE.md`, section 0.31.1 ; aucune route nouvelle |
| RGPD | Aucune donnée nouvelle ; le numéro du prêt d'une mise hors service est vu par qui gère le matériel, qui voit déjà le prêt |
| Bilinguisme | Textes nouveaux en FR et NL |
| Accessibilité | `npm run a11y` 0 erreur ; axe-core sans violation sur l'assistant de réservation |
| Dépendances | Aucune nouvelle |
| API et MCP | 276 outils ; `pret_id` et `pret_numero` dans les mises hors service |
| Déploiement | Commandes ci-dessus, depuis la 0.31.0 ; aucune valeur réelle de l'hébergement dans l'archive |

## Simulé ou incomplet

- Les tâches de logistique déjà créées (AC-DI-2026-00030 sur NIXUS) gardent leur heure ; seule une demande nouvelle suit l'horaire.
- L'horaire suivi est celui du calcul des délais (horaire des ouvriers du service technique) ; les horaires propres des équipes ne sont pas lus.
