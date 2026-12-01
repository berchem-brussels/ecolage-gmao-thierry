# GMAO communale

Application de gestion technique de l'Administration communale et du CPAS : demandes d'intervention, réservations de salles et de matériel, suivi des interventions, patrimoine, maintenance préventive, stock et véhicules. Elle remplace la partie technique de l'outil utilisé jusqu'ici. Elle suit le « Standard des applications communales v3.3 » (`STANDARD.md`) ; elle part du gabarit v3 1.1.0 et reprend du gabarit 1.3.0 les modules du standard v3.3 (étape 8 bis). Licence EUPL-1.2.

Version 0.22.0 : « Ma journée » pour l'ouvrier et le chef d'équipe, sur téléphone ou ordinateur (démarrer, pause, terminer, photos avant et après, accès et clé, numéro du demandeur) ; avis à l'ouvrier ; documents de référence dans l'aide ; moins d'avis de suivi. Version 0.21.5 : le lieu proposé d'office pour une nouvelle demande se confirme d'un clic, les demandes déjà ouvertes au même endroit ou pour le même problème s'affichent d'abord, « Mes demandes » montre la dernière activité, et l'en-tête tient sur tablette. Version 0.21.4 : une date ou une heure tapée et refusée par le champ est signalée dès qu'on quitte le champ, et rien n'est enregistré tant qu'elle n'est pas corrigée. Version 0.21.3 : le service technique est prévenu de chaque demande qui arrive (danger en priorité absolue) ; une demande rouverte ou en attente passe « Travaux terminés » avec sa dernière tâche ; une date ou une heure tapée non retenue bloque l'enregistrement ; icône du calendrier à gauche du champ. Version 0.21.2 : sur ordinateur, une date se tape dans le champ et le calendrier s'ouvre par l'icône (correctif de « Terminer la tâche »). Version 0.21.1 : une date ou une heure tapée est toujours celle enregistrée (correctif de « Terminer la tâche »). Version 0.21.0 : planning du service technique ; la semaine ou le jour des ouvriers et des équipes, les tâches encore sans date, les conflits (absent, jour non travaillé, trop chargé) et le déplacement d'une tâche par glisser-déposer ; les absences des ouvriers (congé, formation, autre, sans la cause) ; les heures de début et de fin réelles d'une tâche ; le demandeur voit quand la date de son intervention change. Depuis la 0.20.0, une demande se découpe en tâches confiées à des ouvriers ou à une équipe. Le protocole de la recette d'usage chronométrée avec cinq agents par entité est dans `docs/fr/RECETTE-USAGE.md`.

## Structure

| Dossier | Contenu |
| --- | --- |
| `backend/` | Express 4 en JavaScript CommonJS, `sql.js` derrière la couche `prepare()`, API REST, serveur MCP dans le processus |
| `backend/config/` | Défauts de l'instance (`instance.defaut.json`), catalogue des rôles pour l'application Droits (`roles.json`), listes de valeurs et valeurs livrées (`listes-valeurs.json`) |
| `frontend/` | React 18, TypeScript, Vite 5, Ant Design 5 ; `dist/` construit avant livraison et copié par l'image nginx |
| `docs/fr`, `docs/nl`, `docs/en` | Documentation technique (le français fait foi) |
| `docs/fonctionnel/` | Fiches fonctionnelles |

## Développement

```bash
cd backend && npm ci && npm run dev
```

```bash
cd frontend && npm ci && npm run dev
```

L'interface répond sur `http://localhost:5173` et relaie `/api` vers le port 3001. Au premier lancement, l'assistant d'installation demande le nom du pouvoir local, la première entité et le premier administrateur.

## Tests

| Commande | Contenu |
| --- | --- |
| `cd backend && npm test` | API, cloison entre entités, sécurité, MCP, lieux, listes de valeurs et photos, réception des fichiers et pièces jointes, commande de démonstration, portabilité, version |
| `cd frontend && npm test` | Écrans en FR et NL avec audit `axe-core`, traductions, chatbot |
| `cd frontend && npm run build` | Typage puis construction de `dist/` |
| `cd frontend && npm run a11y` | Accessibilité statique |

Les décomptes de chaque version sont dans `MANIFESTE.md`. Sur GitHub, `.github/workflows/ci.yml` (travail `tests`, Node 20) rejoue ces quatre commandes et `npm audit --omit=dev --audit-level=high` du serveur à chaque demande de fusion et à chaque envoi sur `main`.

## Installation et mise à jour

`docs/fr/INSTALLATION.md` pour une première installation, `docs/fr/APRES-DEPLOIEMENT.md` pour chaque version. Les notes de livraison de chaque version donnent les commandes de l'hôte d'acceptance. Dans ce dépôt public, l'adresse, les ports et les dossiers de l'hôte sont des valeurs d'exemple (`192.0.2.10`, ports 18443 et 18080, `/volume1/docker/monapp`) : les valeurs réelles restent hors du dépôt.

## Documentation

`docs/fr/ARCHITECTURE.md`, `EXPLOITATION.md`, `MCP.md`, `SECURITE.md`, `ACCESSIBILITE.md`. Versions néerlandaise et anglaise dans `docs/nl` et `docs/en`.
