# Architecture

Version 0.28.0 · Le français fait foi.

## Services

| Service | Conteneur | Contenu | Port |
| --- | --- | --- | --- |
| `api` | `${APP_NAME}-api` | Express 4 : routes `/api/*`, validation `ajv`, session, droits, journal d'audit, serveur MCP dans le processus (`POST /api/mcp`) | 3001 en `expose`, jamais publié |
| `web` | `${APP_NAME}-web` | nginx 1.27.5 : redirection HTTP vers HTTPS, interface construite (`dist/`), relais `/api/` vers `api:3001`, en-têtes de sécurité | `HTTPS_PORT` et `HTTP_PORT` du `.env` |

Base `sql.js` dans le volume `db-data` (`/app/data/app.db`), écrite par le seul processus `api`. Photos des lieux dans le même volume (`/app/data/photos`, variable `PHOTOS_DIR`) et, depuis la 0.8.0, pièces jointes des demandes (`/app/data/pieces`, variable `PIECES_DIR`), hors de la racine web, lues par des routes authentifiées. Certificat dans le volume `ssl-certs`. PostgreSQL 16 arrive au lot L7 (standard, section 5).

## Tables (migrations `001_noyau` à `013_messages` ; les suivantes, par version, plus bas)

| Table | Rôle | Points clés |
| --- | --- | --- |
| `entites` | Entités juridiques de l'instance (AC, CPAS ou autres) | `code` unique de 2 à 10 caractères, `nom_fr`, `nom_nl`, `is_active`, `motif_desactivation` |
| `users` | Comptes | `user_role` (`agent` ou `admin`, rôle d'instance), `entite_id` (entité de rattachement), `is_demo`, préférences, `version_vue` (dernière note de version lue, 0.3.0), `lieu_habituel_id` (lieu de travail habituel, 0.5.0) |
| `user_roles` | Rôles métier par entité | `role` limité par `CHECK` au catalogue de `config/roles.json` ; index unique partiel sur (personne, entité, rôle) actifs ; retrait logique avec `motif_retrait` |
| `sessions` | Sessions | Empreinte du jeton seulement, jeton anti-CSRF, `entite_id` = entité active |
| `audit_log` | Journal d'audit | Action, objet, canal (`api`, `mcp`, `cli`), détails sans secret ; `entite_id` (0.3.0) pour les actions d'une entité, vide pour les actions d'instance |
| `app_settings` | Paramètres de l'instance et état des modules | Surchargent `config/instance.defaut.json` ; clé `module.<code>` ('1' ou '0') pour un module ; valeur vide = retour à la valeur livrée, la ligne garde l'auteur et la date |
| `parametres_entite` | Paramètres métier par entité (0.3.0) | (`entite_id`, `cle`) unique ; `valeur` vide = valeur livrée de `config/parametres-entite.json` ; groupe `rgpd` (0.7.0) : contact du DPO et mentions d'information FR et NL, type `texte_long` à variables `{entite}` et `{dpo}` |
| `listes_valeurs` | Listes de valeurs par entité (0.2.0) ; première liste `type_lieu` | (`entite_id`, `liste`, `code`) unique ; `libelle_fr`, `libelle_nl` obligatoires ; `ordre`, `is_active`, `motif_desactivation`. Les listes admises viennent de `config/listes-valeurs.json`, sans contrainte `CHECK` |
| `lieux` | Arbre du patrimoine par entité (0.2.0) | `nature` (`site`, `batiment`, `niveau`, `local`), `parent_id`, (`entite_id`, `code`) unique, `nom_fr`, `nom_nl`, `type_id` vers `listes_valeurs`, adresse, `surface_m2`, `statut` (`en_service`, `hors_service`, `cede`), photo (`photo_fichier` interne, `photo_type`, `photo_octets`, `photo_at`), `is_active`, `motif_desactivation`, `is_demo` |
| `categories` | Catégories d'intervention en arbre par entité (0.4.0) | `parent_id` vide pour un domaine ; (`entite_id`, `code`) unique ; `libelle_fr`, `libelle_nl`, `icone` (catalogue de `config/categories.json`), `priorite_defaut` (`P1` à `P4`), `validation` (0, 1), `delai_fin_jours` (1 à 365) : vides sur une nature qui reprend ceux du domaine ; `ordre`, `is_active`, `motif_desactivation` |
| `priorites` | Priorités P1 à P4 par entité (0.4.0) | (`entite_id`, `code`) unique ; libellés et descriptions FR et NL, `couleur`, `unite` (`heures_calendaires`, `heures_ouvrables`, `jours_ouvrables`), `prise_en_charge`, `fin` (vide : date convenue, sinon au moins la prise en charge) |
| `horaires` | Horaire pour les délais, sept jours par entité (0.4.0) | (`entite_id`, `jour`) unique, `jour` 1 (lundi) à 7 ; `debut`, `fin` en `HH:MM`, tous deux vides pour un jour non ouvré, sinon `debut < fin` |
| `sequences` | Compteurs des numéros (0.5.0) | (`entite_id`, `type`, `annee`) unique ; `type` `demande` ; `annee` 0 pour le compteur continu ; `dernier` = plus grand rang attribué |
| `demandes` | Demandes d'intervention (0.5.0) | `numero` unique (`AC-DI-2026-00001`), (`entite_id`, `annee`, `sequence`) unique ; `lieu_id`, `categorie_id`, `description` (10 à 5 000 caractères), `langue`, `etat` (liste complète du cahier des charges, section 8.1 ; `a_qualifier` à la création en 0.5.0), `priorite` proposée par la catégorie, `canal`, `demandeur_id`, `is_demo` ; aucune suppression (CYC-05) ; depuis la 0.7.0 `danger` (0, 1), `beneficiaire_id` (collègue) ou `beneficiaire_texte` (200 caractères), `date_souhaitee` (`AAAA-MM-JJ`), `creneau` (200 caractères) |
| `demande_suiveurs` | Personnes qui suivent une demande d'un autre, « Moi aussi » (0.7.0) | (`demande_id`, `user_id`) unique ; `remarque` (1 à 5 000 caractères, lue par le seul service technique), `canal` |
| `brouillons` | Brouillon du formulaire de demande (0.7.0) | (`user_id`, `entite_id`) unique ; `contenu` JSON (2 à 20 000 caractères) tel que l'écran l'affiche ; effacé à l'envoi, par « Recommencer à zéro » ou après 30 jours ; hors journal d'audit (écart E-27) |
| `questions_categorie` | Questions propres à un domaine ou une nature (0.7.0) | `entite_id`, `categorie_id` ; `question_fr`, `question_nl` (1 à 200 caractères) ; `type` (`oui_non`, `choix`) ; `reponses_json` (2 à 6 réponses FR et NL pour un choix, vide pour oui ou non) ; `obligatoire`, `ordre`, `is_active`, `motif_desactivation`, traces `created_*` et `updated_*` |
| `pieces_jointes` | Pièces jointes des demandes (0.8.0) | `entite_id`, `demande_id` (NULL tant que la pièce est dans le brouillon), `auteur_id`, `fichier` (nom généré, unique, jamais rendu), `nom` affiché nettoyé, `type` (`image/jpeg`, `image/png`, `application/pdf`), `octets`, `largeur`, `hauteur`, `canal` ; pas de `is_active` : suppression réelle |
| `demande_reponses` | Réponses d'une demande aux questions (0.7.0) | (`demande_id`, `question_id`) unique ; `valeur` (`oui`, `non`, `1` à `6`) ; copie de `question_fr`, `question_nl`, `reponse_fr`, `reponse_nl` au dépôt ; `ordre` |
| `jours_non_ouvres` | Congés et fermetures par entité (0.4.0) | `nature` `conge` (`mois_jour` `MM-JJ`, chaque année) ou `fermeture` (`date_debut`, `date_fin`) ; libellés FR et NL ; `is_active`, `motif_desactivation`. Les jours fériés légaux sont calculés, sans table |
| `vues_demandes` | Vues enregistrées de la liste du service technique (0.9.0) | (`user_id`, `entite_id`, `nom`) unique, `nom` 1 à 60 caractères ; `filtres` JSON (mêmes clés que les filtres de `GET /api/demandes`) ; vingt au plus par personne et par entité ; suppression réelle (préférence d'affichage) |
| `auth_pending` | Connexions Microsoft en cours (0.10.0) | `state`, `nonce`, vérificateur PKCE et chemin de retour, 15 minutes au plus ; `users.oid` (identifiant Microsoft, unique) et `users.is_admin_local` (accès de secours) ajoutés par `009_sso` |
| `tickets` | Tickets de l'application (0.11.0, standard 13.5) | `reference` unique `TCK-AAAA-NNNNN` ; `type` (`incident`, `bug`, `question`, `wish`), `queue` (`business`, `it`), impact, gravité et priorité P1 à P4, `status` en table des transitions ; `entite_id` : entité active du demandeur au signalement, qui cloisonne la file métier ; capture en data URL nettoyée ; échéances de prise en charge et de résolution |
| `ticket_messages` | Fil d'un ticket (0.11.0) | `kind` `message` ou `event` (événement codé, traduit à l'écran), `is_internal` (note interne invisible du demandeur) ; rien n'est supprimé |
| `help_faq` | FAQ locale (0.12.0) | `entite_id` (nul : entrée commune), `topic_id`, question et réponse FR et NL, `source_ticket_id`, `is_active`, `motif_desactivation` |
| `demande_transitions` | Passages permis d'un état à l'autre (0.14.0) | (`de_etat`, `vers_etat`, `acteur`) unique, `acteur` `service` ou `demandeur` ; `permission`, `via` (`qualifier`), `motif_liste`, `commentaire` (`interdit`, `facultatif`, `obligatoire`), `commentaire_public`, `compte_rendu`, `condition` (`jamais_en_cours`, `delai_reouverture`), `is_active` ; copiés de `config/cycle-de-vie.json`, jamais réactivés une fois désactivés |
| `demande_etats` | Libellés des états par entité (0.14.0, CYC-04) | (`entite_id`, `code`) unique ; `libelle_fr`, `libelle_nl` (demandeur), `grc_fr`, `grc_nl` (GRC), trace |
| `demande_historique` | Historique des passages (0.14.0, CYC-02) | `demande_id`, `de_etat`, `vers_etat`, `user_id`, `motif_id`, `commentaire`, `commentaire_public`, `canal` ; jamais modifié ni effacé |
| `demande_complements` | Compléments du demandeur (0.14.0, SUI-05) | `demande_id`, `user_id`, `texte` (1 à 2 000 caractères), `langue` ; la description ne change jamais |
| `demande_avis` | Avis du demandeur à la clôture (0.14.0, SUI-06) | `demande_id`, `user_id`, `note` 1 à 5, `commentaire` facultatif ; un par clôture |
| `demande_messages` | Fil de messages d'une demande (0.15.0, SUI-04) | `demande_id`, `entite_id`, `user_id`, `auteur` (`demandeur`, `beneficiaire`, `service`), `interne` (note du service ; contrainte « interne ⇒ service »), `texte` (1 à 4 000 ou nul avec des pièces), `langue`, `canal` ; jamais modifié ni effacé |
| `demande_messages_lus` | Dernier message lu, par demande et par personne (0.15.0) | (`demande_id`, `user_id`) clé ; `dernier_id`, `lu_le` ; effacé avec le compte |
| `demande_mentions` | Collègues mentionnés dans une note interne (0.15.0, GES-08) | (`message_id`, `user_id`) clé |
| `modeles_reponse` | Modèles de réponse au demandeur (0.15.0, GES-09) | `entite_id`, `code` (modèles livrés), `titre_fr`, `titre_nl`, `texte_fr`, `texte_nl`, `ordre`, `is_active`, motif, trace |
| `pieces_jointes` (0.15.0) | Colonnes `message_id` (pièce d'un message) et `attente_message` (pièce qui attend le prochain message de son auteur) | |
| `demande_suiveurs` (0.15.0) | Colonne `source` : `moi_aussi` (défaut, suivis déjà en base) ou `abonnement` | |
| `schema_migrations` | Journal des migrations | |

## Rôles

| Code | Portée | Libellé FR | Libellé NL |
| --- | --- | --- | --- |
| `agent` | entité, d'office | Demandeur | Aanvrager |
| `valideur` | entité | Valideur | Goedkeurder |
| `ouvrier` | entité | Ouvrier | Arbeider |
| `chef_equipe` | entité | Chef d'équipe | Ploegbaas |
| `gestionnaire` | entité | Gestionnaire technique | Technisch beheerder |
| `responsable` | entité | Responsable du service technique | Verantwoordelijke technische dienst |
| `gestionnaire_reservations` | entité | Gestionnaire des réservations | Beheerder reservaties |
| `magasinier` | entité | Magasinier | Magazijnier |
| `gestionnaire_flotte` | entité | Gestionnaire de flotte | Wagenparkbeheerder |
| `lecteur` | entité | Lecteur | Lezer |
| `admin` | instance | Administrateur | Beheerder |

Le catalogue (`backend/config/roles.json`) porte aussi les descriptions FR et NL et les permissions, pour l'application Droits. Un test vérifie que la contrainte `CHECK` de `user_roles` et le catalogue disent la même chose.

Permissions : depuis la 0.9.0, `demandes:qualifier` pour `gestionnaire` et `responsable` ; `lieux:lire` et `listes:lire` pour tous les rôles d'entité ; `lieux:gerer` pour `gestionnaire` et `responsable` ; `listes:gerer` et `parametres:gerer` (0.3.0) pour `responsable`. Le serveur lit ces permissions dans le catalogue (`rolesWith`), l'interface aussi pour son menu (`hasPermission`) : aucun code de rôle n'est écrit dans les services des lieux.

## Entité active et cloison

1. À la connexion, la session prend l'entité de rattachement si la personne y a un rôle, sinon la première entité où elle en a un.
2. `authMiddleware` charge les rôles de la personne dans l'entité active : `req.user.entiteId` et `req.user.roles`.
3. `PUT /api/auth/entite` change l'entité active, seulement vers une entité où la personne a un rôle actif.
4. Toute donnée d'entité se contrôle dans la fonction de service sur `req.user.entiteId` ; un objet d'une autre entité répond 403, même si la personne a un rôle dans cette autre entité.
5. `tests/cloison.test.js` tient la liste des ressources cloisonnées et vérifie qu'aucune route à identifiant d'entité n'y échappe.

L'administrateur d'instance ne reçoit aucun rôle métier d'office.

## Référentiel des lieux (0.2.0)

Règles validées le 21/10/2026, appliquées dans `services/lieux.js` :

| N° | Règle | Erreur |
| --- | --- | --- |
| 1 | Un bâtiment se range sous un site, un niveau sous un bâtiment ; un bâtiment peut exister sans niveau | `LIEU_PARENT` (409) |
| 2 | Un local se range sous un niveau, un bâtiment ou un site (lieu extérieur) ; jamais sous un local | `LIEU_PARENT` |
| 3 | Code court unique dans l'entité ; le même code peut exister dans une autre entité | `LIEU_CODE_DUPLICATE` |
| 4 | Un lieu qui a des lieux actifs en dessous ne se désactive pas ; un lieu ne se réactive que sous un parent actif | `LIEU_ENFANTS`, `PARENT_INACTIF` |
| 5 | Un bâtiment créé sans adresse reprend celle de son site | |
| 6 | Une photo par lieu ; la nouvelle efface réellement l'ancienne | |
| 7 | Type tiré de la liste `type_lieu` de l'entité, actif ; exigé pour un local ; un type désactivé reste sur les lieux qui le portent | `TYPE_REQUIS`, `VALEUR_INVALIDE` |

La nature d'un lieu ne change pas après la création. Le parent et le type se contrôlent dans l'entité active : un parent ou un type d'une autre entité est refusé.

Photo : `POST /api/lieux/:id/photo` reçoit le fichier en formulaire multipart, au champ `fichier` (`image/jpeg` ou `image/png`, 1 Mo au plus), par le lecteur commun `fichiers.js` sur `multer` 2.x (depuis la 0.8.0 ; corps binaire par `express.raw` avant). Droit, module et lieu actif sont contrôlés avant la lecture du corps. `images.js` reconnaît le type sur les premiers octets, refuse un type annoncé faux, parcourt la structure, plafonne les dimensions à 4 096 pixels et retire les métadonnées (segments APP1 à APP15 et commentaires du JPEG, blocs `tEXt`, `zTXt`, `iTXt`, `eXIf`, `tIME` du PNG). Le nom du fichier est généré par le serveur (32 caractères hexadécimaux), écrit par un fichier temporaire puis renommé ; il ne sort jamais dans une réponse ni dans le journal. Le navigateur réduit d'abord la photo à 1 600 pixels et la réencode en JPEG (`frontend/src/photo.ts`), ce qui retire déjà les métadonnées.

## Routes

| Route | Droit | Service |
| --- | --- | --- |
| `GET /api/health`, `GET /api/version`, `GET /api/settings/public`, `POST /api/install`, `POST /api/auth/login` | libres | `routes/public.js`, `routes/auth.js` |
| `GET /api/auth/me`, `PUT /api/auth/entite`, `PUT /api/auth/preferences`, `PUT /api/auth/password`, `POST /api/auth/logout` | session | `services/session.js` |
| `GET /api/entites`, `GET /api/entites/:id` | session | `services/entites.js` |
| `POST /api/entites`, `PUT /api/entites/:id`, `DELETE /api/entites/:id` (désactivation avec motif) | `admin` | `services/entites.js` |
| `GET /api/entites/:id/membres` | `admin`, ou rôle portant `entites:membres` dans l'entité active demandée | `services/entites.js` |
| `GET /api/roles`, `GET /api/roles/:code` | session | `routes/roles.js` |
| `/api/roles-utilisateurs` (cinq routes, `DELETE` = retrait avec motif) | `admin` | `services/roles-utilisateurs.js` |
| `/api/users` (cinq routes, `DELETE` = désactivation) | `admin` ; lecture de sa propre fiche | `services/users.js` |
| `GET /api/listes-valeurs`, `GET /api/listes-valeurs/:id` | rôle dans l'entité active | `services/listes-valeurs.js` |
| `POST /api/listes-valeurs`, `PUT /api/listes-valeurs/:id`, `DELETE /api/listes-valeurs/:id` (désactivation avec motif) | permission de gestion de la liste (`listes:gerer`) | `services/listes-valeurs.js` |
| `GET /api/lieux`, `GET /api/lieux/arbre`, `GET /api/lieux/:id`, `GET /api/lieux/:id/photo` | rôle dans l'entité active | `services/lieux.js` |
| `POST /api/lieux`, `PUT /api/lieux/:id`, `DELETE /api/lieux/:id` (désactivation avec motif), `POST /api/lieux/:id/photo`, `DELETE /api/lieux/:id/photo` (effacement réel) | `lieux:gerer` | `services/lieux.js` |
| `GET /api/parametres`, `GET /api/parametres/:cle`, `PUT /api/parametres/:cle`, `DELETE /api/parametres/:cle` (retour à la valeur livrée) | `admin` | `services/parametres.js` |
| `GET /api/modules`, `GET /api/modules/:code` | session | `services/modules.js` |
| `PUT /api/modules/:code` | `admin` | `services/modules.js` |
| `GET /api/parametres-entite`, `GET /api/parametres-entite/:cle` | rôle dans l'entité active | `services/parametres-entite.js` |
| `PUT /api/parametres-entite/:cle`, `DELETE /api/parametres-entite/:cle` (retour à la valeur livrée) | `parametres:gerer` | `services/parametres-entite.js` |
| `GET /api/audit`, `GET /api/audit/:id` | `admin` | `services/journal.js` |
| `GET /api/notes-version`, `GET /api/notes-version/:version`, `PUT /api/auth/nouveautes` | session | `services/notes-version.js` |
| `GET /api/categories`, `GET /api/categories/arbre`, `GET /api/categories/:id` | rôle dans l'entité active | `services/categories.js` |
| `POST /api/categories`, `PUT /api/categories/:id`, `DELETE /api/categories/:id` (désactivation avec motif) | `categories:gerer` | `services/categories.js` |
| `GET /api/priorites`, `GET /api/priorites/:code` | rôle dans l'entité active | `services/priorites.js` |
| `PUT /api/priorites/:code`, `DELETE /api/priorites/:code` (retour aux valeurs livrées) | `delais:gerer` | `services/priorites.js` |
| `GET /api/horaires`, `GET /api/horaires/:jour` | rôle dans l'entité active | `services/calendrier.js` |
| `PUT /api/horaires/:jour`, `DELETE /api/horaires/:jour` (retour à l'horaire livré) | `delais:gerer` | `services/calendrier.js` |
| `GET /api/jours-non-ouvres`, `GET /api/jours-non-ouvres/:id` | rôle dans l'entité active | `services/calendrier.js` |
| `POST /api/jours-non-ouvres`, `PUT /api/jours-non-ouvres/:id`, `DELETE /api/jours-non-ouvres/:id` (désactivation avec motif) | `delais:gerer` | `services/calendrier.js` |
| `GET /api/jours-feries` | rôle dans l'entité active | `services/calendrier.js` |
| `GET /api/echeances/simulation` | rôle dans l'entité active | `services/echeances.js` |
| `GET /api/demandes/tableau-bord` (0.9.0) | `demandes:entite` | `services/qualification.js` |
| `POST /api/demandes/:id/qualifier` (0.9.0) | `demandes:qualifier`, demande de l'entité active, état `a_qualifier` ou `qualifiee` | `services/qualification.js` |
| `/api/vues-demandes` (cinq routes, 0.9.0 ; `DELETE` = suppression réelle) | `demandes:entite` ; vues de la personne seule | `services/vues-demandes.js` |
| `GET /api/demandes/:id/historique` (0.14.0) | service technique (tout) ; demandeur et bénéficiaire (sans les notes internes) ; demande de l'entité active | `services/cycle.js` |
| `POST /api/demandes/:id/transitions` (0.14.0) | `demandes:traiter` selon la table des passages ; demandeur ou bénéficiaire pour l'annulation et la réouverture | `services/cycle.js` |
| `PUT /api/demandes/:id` (complément), `DELETE /api/demandes/:id` (annulation avec motif, jamais de suppression), `POST /api/demandes/:id/pieces`, `POST /api/demandes/:id/avis` (0.14.0) | demandeur ou bénéficiaire, demande ouverte (complément, photo), jamais « En cours » (annulation), « Clôturée » (avis) | `services/demandes.js`, `services/cycle.js`, `services/pieces.js` |
| `GET /api/etats-demande`, `GET /api/etats-demande/transitions` (0.14.0) | rôle dans l'entité active | `services/cycle.js` |
| `PUT /api/etats-demande/:code` (0.14.0) | `parametres:gerer` | `services/cycle.js` |
| `GET` et `POST /api/demandes/:id/messages`, `POST /api/demandes/:id/messages/lu` (0.15.0) | lecture : demandeur, bénéficiaire, `demandes:entite` (notes internes au service seul) ; écriture : demandeur, bénéficiaire, `demandes:traiter` (note interne : service), demande ouverte | `services/messages.js` |
| `GET` et `POST /api/demandes/:id/messages/pieces` (0.15.0) | auteur du prochain message (multipart, hors MCP, E-17) | `services/pieces.js` |
| `GET /api/demandes/:id/messages/mentionnables` (0.15.0) | `demandes:traiter` | `services/messages.js` |
| `DELETE /api/demandes/:id/suivre` (0.15.0) ; `POST /api/demandes/:id/suivre` accepte `source` | la personne qui suit | `services/demandes.js` |
| `/api/modeles-reponse` (0.15.0 : liste, fiche, création, modification, désactivation) | lecture : `demandes:traiter` ou `parametres:gerer` ; écriture : `parametres:gerer` | `services/modeles-reponse.js` |
| `POST /api/mcp` | session ou jeton porteur | `mcp.js` |
| `GET /api/openapi.json` | session | `openapi.js` |

## Paramètres

| Clé | Défaut | Où |
| --- | --- | --- |
| `app.name_fr`, `app.name_nl` | Gestion technique, Technisch beheer | `config/instance.defaut.json` |
| `app.organisation_fr`, `app.organisation_nl` | Pouvoir local, Lokaal bestuur ; saisis à l'installation | `app_settings` |
| `app.support_contact` | Service IT | `config/instance.defaut.json` |
| `app.default_lang` | `fr` ; choisi à l'installation depuis la 0.3.0 | `config/instance.defaut.json` |
| `app.default_ui_mode` | `simple` | `config/instance.defaut.json` |
| Catalogue des paramètres d'instance (libellés, descriptions, validation) | Sept clés `app.*` | `config/parametres-instance.json` |
| Modules | Voir ci-dessous | `config/modules.json` |
| Paramètres par entité | Contact du service technique vide, téléphone d'urgence vide, délai de réouverture 7 jours | `config/parametres-entite.json` |
| Notes de version | Une note par version, lignes par public | `config/notes-version.json` |
| `theme.*` | Couleurs de l'institution | `config/instance.defaut.json` |
| `DEMO_ALLOWED` | `0` | `.env`, autorise la commande de démonstration |
| Listes de valeurs et valeurs livrées | Dix types de lieux | `config/listes-valeurs.json` ; créées pour chaque entité active au démarrage et à la création d'une entité, jamais recréées une fois désactivées |
| `PHOTOS_DIR` | `photos` à côté de la base | Environnement du conteneur `api` |
| `PIECES_DIR` | `pieces` à côté de la base (0.8.0) | Environnement du conteneur `api` |
| Plafonds des pièces jointes | 5 par demande, 10 Mo par fichier, photos et PDF ; plafond absolu `PIECE_MAX_OCTETS` 10 Mo | `config/parametres-entite.json` (groupe `pieces`), `backend/src/config.js` |

## Commande de démonstration

`node src/demo.js` crée pour chaque entité active un compte fictif par rôle d'entité, plus un compte `multi-entites` gestionnaire dans toutes les entités. Adresses en `@demo.invalid`, `is_demo = 1`, mot de passe commun généré et affiché une seule fois. Depuis la 0.2.0, elle crée aussi deux sites fictifs par entité (modèle « administration » pour la première entité dans l'ordre des codes, « action sociale » pour la deuxième), soit 17 et 14 lieux, codes préfixés du code de l'entité, `is_demo = 1`, adresse fictive, sans photo. Un lieu dont le code existe est gardé tel quel. `--retirer` désactive ces comptes et ces lieux ; une relance réactive les lieux retirés par `--retirer`. Refusée sans `DEMO_ALLOWED=1`. Avec `sql.js`, le service `api` est arrêté pendant la commande.

## Paramètres, modules, journal et notes de version (0.3.0)

### Paramètres de l'instance (ADM-01)

Le catalogue `config/parametres-instance.json` dit quelles clés se règlent, avec leur libellé, leur description en FR et en NL, leur type (`texte`, `choix`), leur longueur et leurs choix. Le défaut livré est dans `config/instance.defaut.json`. `services/parametres.js` contrôle la valeur selon le catalogue, l'écrit dans `app_settings` et inscrit au journal l'ancienne et la nouvelle valeur. La page de connexion ne reçoit que les paramètres marqués publics. La langue et le niveau de détail par défaut s'appliquent aux comptes créés ensuite. Le catalogue est fermé : ni `POST` ni suppression d'une clé (écart E-19) ; `DELETE` rend la valeur livrée.

### Modules (ADM-02)

`config/modules.json` déclare onze modules : `demandes` (noyau, toujours actif), `patrimoine` (disponible), neuf modules à venir avec l'étape du planning, dont `portail_public` livré éteint. L'état vaut pour toute l'instance (décision du 22/10/2026). `src/modules.js` lit l'état (`estActif`) et refuse une opération d'un module éteint (`assertActif`, 403 `MODULE_DISABLED`). Le contrôle se place dans la fonction de service juste après le contrôle du rôle (ordre API-04), donc il vaut pour l'API comme pour le MCP. Les outils MCP d'un module éteint sont aussi retirés de `tools/list`.

Patrimoine éteint (décision du 22/10/2026) : création, modification, désactivation des lieux et photos refusées ; lecture de la liste, de l'arbre et des fiches ouverte, parce que les demandes en auront besoin ; écran Listes de valeurs ouvert. L'interface retire l'entrée du menu, la rubrique d'aide, les questions de FAQ et les intentions de l'assistant liées (`frontend/src/moduleMap.ts`), et l'adresse `/patrimoine` renvoie à l'accueil.

### Paramètres métier par entité (ADM-03)

`config/parametres-entite.json` déclare six clés en trois groupes : contact du service technique (`contact.nom_fr`, `contact.nom_nl`, `contact.telephone`, `contact.courriel`), urgence (`urgence.telephone`, utilisé à l'étape 7), demandes (`demandes.delai_reouverture_jours`, 0 à 90, défaut 7, utilisé à l'étape 9). Types contrôlés : `texte`, `telephone`, `courriel`, `entier`. Lecture par toute personne de l'entité active, écriture par la permission `parametres:gerer`. La fonction `valeur(entiteId, cle)` sert aux étapes suivantes.

### Journal d'audit lisible

`logAudit` prend en septième argument l'entité concernée. Les lieux, les listes de valeurs, les rôles, les entités, le changement d'entité active, les comptes, les paramètres d'entité et l'installation la notent ; les paramètres d'instance, les modules, les connexions restent sans entité. `services/journal.js` lit le journal avec les filtres action (exacte, ou famille : `lieu` pour `lieu.*`), personne, entité, canal et période (bornes ISO converties en UTC), plus récent d'abord. Réservé à l'administrateur (décision du 22/10/2026). Aucune route n'écrit ni n'efface le journal. La liste rend dans `meta.actions` les actions présentes, pour le filtre de l'écran ; l'interface traduit chaque action (un test vérifie que chaque action écrite par le serveur a son libellé FR et NL).

### Notes de version (E-07)

`config/notes-version.json` porte une note par version, chaque ligne avec son public (`tous`, `admin` ou une permission). Le profil (`/api/auth/me` et la connexion) rend `nouveautes`, les notes plus récentes que `users.version_vue` jusqu'à la version installée, filtrées pour la personne. `PUT /api/auth/nouveautes` les marque lues. La migration `003_parametres` met `version_vue` à `0.2.0` pour les comptes existants ; un compte créé ensuite (assistant, écran Utilisateurs, commande de démonstration) part de la version installée et ne voit pas la note en cours (décision du 22/10/2026).

### Assistant d'installation (E-08)

`POST /api/install` accepte `default_lang` (`fr`, `nl`) et `modules` (liste des modules disponibles hors noyau à activer). Avant l'installation, `GET /api/settings/public` rend `modules_installables`. Sans ces champs, les valeurs livrées s'appliquent.

## Référentiel des demandes (0.4.0)

Migration `004_referentiel_demandes` : tables `categories`, `priorites`, `horaires`, `jours_non_ouvres`. Au démarrage, chaque entité active reçoit ce qui lui manque (arbre livré, quatre priorités, sept jours d'horaire, cinq congés) ; rien n'est modifié, une catégorie ou un congé désactivé n'est jamais recréé. Une entité créée par l'assistant ou par l'administrateur reçoit les mêmes valeurs aussitôt. Permissions nouvelles du responsable du service technique : `categories:gerer`, `delais:gerer` ; lecture par `categories:lire`, `delais:lire`, données à tous les rôles d'entité. Le module `demandes`, du noyau, ne s'éteint pas : aucun contrôle de module sur ces routes.

### Catégories (REF-06)

`config/categories.json` : catalogue fermé de 29 icônes (chacune liée à une icône d'Ant Design dans `frontend/src/referentiel.ts`, test de concordance) et arbre livré (8 domaines, 27 natures ; décision D-11, arbre validé le 22/10/2026). Règles : deux niveaux ; une nature se range sous un domaine actif de la même entité et peut en changer ; un domaine porte toujours sa priorité et sa règle de validation ; une nature reprend celles de son domaine quand elle n'en a pas (`priorite_effective`, `validation_effective`, `delai_fin_jours_effectif` dans chaque réponse) ; un domaine qui a des natures actives ne se désactive pas ; une nature ne se réactive pas sous un domaine désactivé. `GET /api/categories/arbre` rend les domaines et leurs natures dans leur ordre ; sans `inclure_inactifs`, ce sont les tuiles du demandeur. La règle de validation est enregistrée et sera appliquée à l'étape 11.

### Priorités et délais (PRI-02)

`config/priorites.json` : P1 Sécurité (heures calendaires, 1 et 4), P2 Urgente (jours ouvrables, 1 et 2), P3 Normale (2 et 10), P4 Planifiable (5, date convenue), couleurs admises, plafonds par unité (720 heures, 365 jours). Catalogue fermé : ni création ni suppression (écart E-19) ; `DELETE` rend les valeurs livrées.

### Calendrier et échéance

`config/calendrier.json` : fuseau `Europe/Brussels`, horaire livré par code d'entité (AC : du lundi au jeudi 07:45-16:15, vendredi 07:45-12:00 ; CPAS et autres entités : du lundi au vendredi 08:00-16:30 ; horaire des ouvriers, décision du 22/10/2026), dix jours fériés légaux (Pâques par l'algorithme grégorien anonyme), cinq congés livrés (8 mai, 27 septembre, 2 novembre, 15 novembre, 26 décembre). `services/echeances.js` calcule à l'heure de Bruxelles par `Intl.DateTimeFormat`, quel que soit le fuseau du serveur : réception hors horaire comptée dès l'ouverture suivante ; N jours ouvrables à la même heure, ramenée dans l'horaire du jour d'arrivée ; heures ouvrables sur le seul temps d'ouverture ; heures calendaires sur le temps réel. Le délai propre d'une catégorie remplace la fin d'une priorité comptée en jours ouvrables. Sans aucun jour ouvré sur trois ans, `CALENDRIER_VIDE`. `calculer()` servira à l'étape 8 ; `GET /api/echeances/simulation` l'expose en lecture seule.

### Traçabilité des fiches et journal des modifications (0.4.1)

`services/trace.js` ajoute à chaque fiche de catégorie, de priorité, de jour de l'horaire et de jour non ouvré un objet `trace` : `etat` (`livree`, `creee`, `modifiee`, `retablie`), `le` (UTC, ISO 8601) et `par` (prénom et nom), calculé à partir des colonnes `created_by`, `updated_by`, `created_at`, `updated_at` déjà présentes ; `retablie` quand une priorité ou un jour porte les valeurs livrées après une intervention. `par` n'est rendu qu'à une personne qui a un rôle dans l'entité de la fiche ; les identifiants `created_by` et `updated_by` ne sont plus rendus. L'interface (`components/referentiel/TraceFiche.tsx`) affiche la date à l'heure de Bruxelles, au format JJ/MM/AAAA et HH:MM assemblé à la main.

`changements(table, id, data)` de `src/audit.js` compare les champs envoyés à la ligne en base (requête constante par table) et rend `{ avant, apres }` des seuls champs changés, ou `null`. Les services des catégories, des jours non ouvrés, des lieux, des valeurs de liste et des entités n'écrivent la base et le journal que si quelque chose change, avec de quoi reconnaître la fiche (code, ou nature et date).

## Demandes d'intervention (0.5.0)

Migration `005_demandes` : tables `sequences` et `demandes`, colonne `users.lieu_habituel_id`. Elle porte une étape JavaScript (troisième élément de l'entrée dans `MIGRATIONS`, jouée dans la même transaction que son SQL) : `src/nettoyage-espaces.js` retire les espaces de début et de fin des textes déjà en base, une colonne à la fois par requête constante, journalise chaque fiche corrigée (`systeme.espaces`, canal `cli`, sans auteur, champs changés seulement) et laisse telle quelle, avec une ligne `[DB] Espaces non retirés`, une valeur qui heurterait une contrainte d'unicité ou deviendrait vide dans une colonne obligatoire. La mention « Modifié le … par … » n'est pas touchée.

Retrait des espaces à l'entrée (DV-37) : `nettoyer()` de `src/validation.js`, appelé par `validate`, `validateQuery`, `validateParams` et par `callTool` du MCP, avant le schéma ; il retire les espaces de début et de fin de toute chaîne, à toute profondeur, sauf sous les clés `password`, `current_password` et `new_password`. Un champ obligatoire fait seulement d'espaces devient vide et `minLength` le refuse.

Numérotation (`services/numerotation.js`, NUM-01 à 05) : `attribuer(entite, type, date)` s'appelle dans la transaction d'enregistrement ; format `{code de l'entité}-{code du type}-{année}-{rang sur 5 chiffres}`, le même en FR et en NL ; code du type et remise (`annuelle` ou `continue`) dans les paramètres de l'entité (groupe `numerotation`, type `choix` et `motif` nouveaux dans `parametres-entite.js`) ; année de Bruxelles ; le compteur de l'année et le compteur continu sont tenus à jour tous les deux, chacun au moins égal au plus grand rang donné, pour qu'un changement de mode ne redonne jamais un numéro ; un numéro ou un rang déjà présent est sauté ; le plus grand des deux se calcule en JavaScript (portabilité vers PostgreSQL).

Demandes (`services/demandes.js`, routes `GET`, `POST /api/demandes`, `GET /api/demandes/:id`) : permission `demandes:creer` donnée à tous les rôles d'entité, `demandes:entite` au gestionnaire et au responsable (liste de l'entité, DV-46). Un seul lieu, actif, de l'entité active ; une nature ou un domaine sans nature active ; état `a_qualifier` (DV-43) ; priorité proposée par la catégorie ; délai annoncé calculé par `echeances.calculer()` à la lecture. Le demandeur ne lit que ses demandes (SEC-02). Le profil rend `lieu_propose` (lieu habituel actif de l'entité active, sinon celui de la dernière demande) ; `PUT /api/auth/lieu-habituel` le règle pour soi, `PUT /api/users/:id` (`lieu_habituel_id`) pour l'administrateur. Ni modification ni annulation avant l'étape 9 (écart E-21).

Recherche d'un lieu (`services/lieux.js`, REF-03) : avec `q`, la liste filtre en JavaScript sur un texte sans accents, majuscules ni ponctuation (code, noms FR et NL, adresse, commune, type, et code et noms des lieux parents), chaque mot cherché devant s'y trouver ; ordre : code exact, lieux trouvés par leurs propres mots, puis par ceux de leurs parents. Chaque ligne porte `chemin` (de la racine au lieu).

Interface : `pages/NouvelleDemandePage.tsx`, `pages/DemandesPage.tsx` (« Mes demandes » et « Demandes de l'entité »), `components/demandes/LieuPicker.tsx`, `TuilesCategories.tsx`, `components/LieuHabituelModal.tsx`, `demandes.ts` ; accueil selon le rôle (`HomePage.tsx`) ; bouton « Nouvelle demande » dans l'en-tête (`AppLayout.tsx`).

## Formulaire de demande complet (0.7.0)

Migration `006_demandes_formulaire` : tables `demande_suiveurs`, `brouillons`, `questions_categorie`, `demande_reponses` ; colonnes `demandes.danger`, `beneficiaire_id`, `beneficiaire_texte`, `date_souhaitee`, `creneau`. Tables et colonnes ajoutées seulement.

Demandes du même bâtiment (`GET /api/demandes/voisines`, DEM-04) : le bâtiment le plus proche dans le chemin du lieu choisi (ou la racine, le site) et tous ses descendants ; demandes ouvertes de l'entité, triées en JavaScript (même local, même catégorie, plus récentes), sans nom du demandeur. « Moi aussi » (`POST /api/demandes/:id/suivre`) : ligne de `demande_suiveurs`, refus sur sa propre demande (`DEMANDE_PROPRE`) ou une demande fermée (`DEMANDE_FERMEE`) ; un second appel ne change rien. La fiche d'une demande suivie ne rend ni le demandeur ni le bénéficiaire ; `suiveurs` (avec la remarque) n'est rendu qu'à `demandes:entite`.

Danger (DEM-06) : `danger = 1` met la priorité à P1 ; `delai_annonce` vaut `null` pour qui n'a pas `demandes:entite`. Le profil rend `telephone_urgence` (paramètre `urgence.telephone`, sinon `contact.telephone`).

« Pour » et date (DEM-07, DEM-08) : `GET /api/demandes/beneficiaires?q=` (2 caractères, sans accents, prénom et nom, 10 au plus, comptes actifs de l'entité, soi exclu) ; `beneficiaire_id` et `beneficiaire_texte` exclusifs (`BENEFICIAIRE_DOUBLE`) ; date d'aujourd'hui à un an, jours de Bruxelles (`DATE_SOUHAITEE_INVALIDE`). Le bénéficiaire lit la demande (`pour_moi`).

Brouillon (DEM-11, `services/brouillons.js`) : `GET`, `PUT`, `DELETE /api/demandes/brouillon` (routes fixes déclarées avant `/:id`) ; contenu contrôlé par le schéma `brouillonSave` ; à la lecture, un lieu, une catégorie, une réponse ou un collègue qui ne vaut plus est retiré ; purge des brouillons de plus de 30 jours à chaque appel ; effacé dans la transaction de dépôt.

Questions de la catégorie (DEM-05, `services/questions-categorie.js`) : `GET` et `POST /api/categories/:id/questions`, `GET`, `PUT`, `DELETE /api/questions-categorie/:id` ; écriture `categories:gerer`, lecture `categories:lire` ; dix actives au plus (`QUESTIONS_MAX`) ; `GET /api/categories/arbre` porte pour chaque catégorie ses questions actives (domaine puis nature, `origine`). Au dépôt, `controler()` refuse une question hors de la catégorie et de son domaine ou inactive (`QUESTION_INVALIDE`), une réponse non proposée (`REPONSE_INVALIDE`), une obligatoire sans réponse (`REPONSE_OBLIGATOIRE`, avec les identifiants) ; `enregistrer()` copie les textes dans la transaction. Valeurs livrées de `config/categories.json` (`questions`) au démarrage, à l'installation et à la création d'une entité, pour une catégorie active qui n'a encore aucune question. Journal par `changements('questions_categorie')`.

Mentions d'information (RGPD-10) : `parametresEntite.protectionDonnees()` rend les mentions courte et complète en FR et en NL, `{entite}` et `{dpo}` remplacés (sans DPO : renvoi au responsable), et `dpo_contact` ; le profil les rend dans `protection_donnees`. Type `texte_long` : variables du catalogue seules permises ; un texte vidé revient au texte livré ; plafond du corps porté à 3 000 caractères.

Interface : `components/demandes/DemandesVoisines.tsx`, `ComplementsDemande.tsx`, `QuestionsCategorie.tsx`, `components/referentiel/QuestionsFiche.tsx` ; `NouvelleDemandePage.tsx` (danger, voisines, questions, compléments, brouillon enregistré 1,5 s après le dernier changement, mention et « En savoir plus ») ; `DemandesPage.tsx` (« Précisions », suiveurs, « Faite pour vous ») ; `ReglagesForm.tsx` (type `texte_long`) ; rubrique « Protection de vos données » de l'aide.

Rouge des erreurs (écart E-26) : `frontend/src/couleurs.ts` et `buildTheme()` d'`App.tsx` posent `colorError`, `colorErrorText` et `Button.dangerColor` en clair (`#cf1322`) et en sombre (graine `#ff8a8a`, `#dc7878` calculé par Ant Design sous les champs) ; `ErreurObligatoire.tsx` lit le jeton du thème ; `test/couleurs.test.tsx` vérifie 4,5:1 sur chaque fond à partir des jetons calculés (`theme.getDesignToken`).

## Service technique : tableau de bord, liste et qualification (0.9.0)

Migration `008_qualification` : dix colonnes de `demandes` (`priorite_proposee`, `motif_priorite`, `prise_en_charge_le`, `echeance_le`, `date_convenue`, `duree_estimee_minutes`, `consignes`, `photos_visibles`, `qualifiee_par`, `qualifiee_le`), un index (`entite_id`, `echeance_le`), table `vues_demandes` ; ajout seulement. Son étape JavaScript calcule les échéances des demandes déjà en base ; `index.js` la rejoue à chaque démarrage pour une demande qui n'en a pas (déposée par une version antérieure après un retour arrière) et écrit `[DB] Échéances calculées pour N demande(s)`.

Échéances (`services/qualification.js`, DV-88, DV-89) : calculées au dépôt par `services/echeances.js` (0.4.0) depuis l'instant de réception, recalculées à chaque qualification depuis le même instant ; instants UTC en base. Échéance qui compte : `prise_en_charge_le` tant que l'état est `a_qualifier`, sinon `echeance_le` ; vide pour une demande fermée ou « Terminée ». La fiche et la liste du service rendent `echeance_type` (`prise_en_charge` ou `fin`), `echeance_courante` et `retard` (0 ou 1). Une priorité sans délai de fin (P4 livrée) n'a d'échéance de fin qu'avec une date convenue, fixée à 23:59 à Bruxelles.

Qualification (`POST /api/demandes/:id/qualifier`, DV-90, DV-91) : `categorie_id`, `lieu_id`, `priorite` obligatoires ; `motif_priorite` exigé quand la priorité diffère de la priorité proposée (celle de la catégorie, P1 si un danger est signalé ; 409 `MOTIF_PRIORITE_REQUIS`), effacé quand elle est confirmée ; `duree_estimee_minutes` (15 à 10 080), `consignes` (2 000 caractères), `photos_visibles`, `date_convenue` (priorité sans délai de fin seulement, aujourd'hui à deux ans ; 409 `DATE_CONVENUE_INUTILE`, `DATE_CONVENUE_INVALIDE`). Lieu et catégorie contrôlés comme au dépôt (entité, actif, nature). `a_qualifier` devient `qualifiee` ; une demande `qualifiee` se qualifie de nouveau sans changer d'état ; tout autre état : 409 `DEMANDE_ETAT` (cycle de vie à l'étape 9). Journal `demande.qualifier` : champs changés, motif et consignes notés 1 ou 0, `premiere`, `priorite_confirmee` ; noms du lieu et de la catégorie à la lecture (`REFERENCES` de `services/journal.js`). Champs internes (`priorite_proposee`, `motif_priorite`, `duree_estimee_minutes`, `consignes`, `qualifiee_par`, `qualifiee_le`) retirés de la fiche pour qui n'a pas `demandes:entite`.

Liste du service (`GET /api/demandes?perimetre=entite`, GES-02) : filtres `etats` et `priorites` (listes séparées par des virgules, chaque valeur contrôlée), `categorie_id` (un domaine compte ses natures), `batiment_id` (le lieu et tout ce qu'il contient), `echeance` (`retard`, `proche` : dans les deux jours ouvrés de l'entité, `sans`), `canal`, `danger` ; `q` cherche aussi le nom du demandeur ; tri `depot`, `numero`, `echeance`, `priorite` et `ordre`, sur liste blanche ; les demandes fermées restent en fin de liste.

Tableau de bord (`GET /api/demandes/tableau-bord`, DV-92) : `a_qualifier`, `en_retard`, `p1_p2` (P1 et P2 ouvertes), `echeance_proche`, `limite_proche`, `jours_proches` ; chaque compteur égale le total du filtre correspondant de la liste.

Vues (`services/vues-demandes.js`, DV-93) : d'une personne dans une entité ; vue d'une autre entité 403, d'une autre personne 404 ; 409 `VUE_NOM_PRIS` (nom sans la casse), `VUES_MAX`.

Permission nouvelle `demandes:qualifier` (gestionnaire et responsable) dans `config/roles.json`.

Interface : `pages/GestionDemandesPage.tsx` (liste du service ; filtres dans l'adresse, repliés sous « Filtres et vues » sur téléphone ; vues ; fiche latérale et « Qualifier »), `components/demandes/TableauBord.tsx` (accueil et liste), `components/demandes/QualificationForm.tsx`, `FicheDemande` de `DemandesPage.tsx` (lignes du service : priorité et motif, échéances, durée, consignes, qualifiée le). Libellés des états pour le service : `demande.etat_service.*`. `ReglagesEntitePage.tsx` affiche le groupe `pieces` (contrôle 7 de la 0.8.0) ; un test compare ses groupes au catalogue.

## Menu, style et mode d'emploi du kit (0.28.0)

Transposition du kit « menu, style et mode d'emploi » donné par Renaud Ziegler (E-62), sans brique nouvelle.

- Migration `026_menu_vue` : colonne `users.ui_menu_view` (`themes`, `journey` ou vide, contrainte `CHECK`). `PUT /api/auth/preferences` l'accepte dans sa liste blanche (`services/session.js`, `preferences`) ; `/api/auth/me` la rend ; outil MCP `set_preferences_affichage`.
- Catalogue des écrans `frontend/src/kit/kit-config.tsx` : 22 écrans (adresse, libellé, icône, thème, accès), groupes « Par thèmes » et rangement « Par parcours » validé (DV-224), mots voisins FR et NL pour « Trouver un écran ». `kit/menuNav.tsx` construit les deux vues à partir des droits (`useHelpAccess`) : un groupe vide disparaît, un écran absent du rangement tombe dans le dernier groupe. `kit/SideMenu.tsx` : Accueil au premier niveau, groupes repliables avec un seul ouvert (celui de l'écran affiché), recherche (Entrée ouvre le premier résultat, Échap vide), choix de la vue gardé dans le navigateur (`gmao.menu_view`) et sur la fiche. Sous 768 px, le menu reste dans le tiroir ouvert par le bouton de l'en-tête ; champ en 16 px.
- Style clair (`styles/kit.css`, préfixe `app-`, variables `--app-*`, importé après `index.css`) : barre latérale claire, élément choisi teinté de la couleur de l'institution (`couleurs.ts`, `teintes` : 10 % sur blanc, 35 % sur le gris sombre ; contraste du texte d'au moins 4,5:1 vérifié par test sur la palette livrée et sur celle de secours), en-têtes des tableaux et des onglets en gras, repères des captures en `#c2410c`. Thème sombre gardé (`body.app-dark`).
- Mode d'emploi (`pages/HelpPage.tsx`) : deux colonnes, sommaire à gauche (recherche, parcours pas à pas, fiches rangées comme le menu « Par thèmes », questions générales, groupe « Informations » : documents de référence, nouveautés, contact, RGPD, délais), contenu à droite ; l'élément ouvert est dans l'adresse (`?fiche=`, `?parcours=`, `?onglet=`). Six parcours (`help/journeys.ts`) renvoient chacun à des procédures existantes (titre FR exact, contrôlé par test). Chaque fiche dit « Où le trouver » dans les deux vues (`help/ou.ts`) et a un bouton « Ouvrir l'écran ». Les 24 fiches, la FAQ locale, l'impression et `help:check` sont gardés ; aucune fiche ne laisse de `{{` ou de `[[` brut (test). Sur téléphone, le contenu choisi remonte sous l'en-tête.
- Dépendances : `unzipper` forcé en `^0.12.4` sous `exceljs` par `overrides` (point 0, E-50).

## Étapes 22 et 23 : salles, réservations, séries (0.27.0)

- Migration `025_salles` (une seule pour la version ; la 0.27.0 s'installe avec la 0.28.0 directement sur une base 0.26.0, DV-215) : `salles` (un local actif de l'entité, une salle par local ; confirmation `validation` ou `immediate`, PMR, règles FR et NL, tampons avant et après, durées minimale et maximale, prévenance minimale en heures et maximale en jours, délai d'annulation, `is_demo`), `salle_capacites` (configuration de la liste `configuration_salle`, capacité), `salle_equipements` (liste `equipement_salle`), `salle_horaires` (un créneau par jour), `reservation_series` (salle, demandeur, fréquence `hebdomadaire` ou `mensuelle`, premier jour, dernier jour), `reservations` (numéro, jour, heures, occupation `occ_debut` et `occ_fin` tampons compris, objet, nombre, configuration, bénéficiaire `interne` ou `tiers` avec nom et contact, remarque, état `en_attente`, `confirmee`, `refusee`, `annulee`, motif, décision, annulation, `serie_id`), `reservation_services` (liste `service_salle`) ; `sequences` et `resume_elements` refaites pour admettre les réservations (données gardées). 32 tables suivies par `recette-api.js`.
- Listes de valeurs livrées dans chaque entité : `configuration_salle` (5), `equipement_salle` (8), `service_salle` (4), gérées par `listes:gerer`. Paramètre d'entité `numerotation.reservation_type` (`RS`) : numéros `AC-RS-2026-00001`, propres à chaque entité.
- Permission nouvelle `salles:gerer` (responsable, gestionnaire des réservations) : fiche des salles, confirmation, refus, annulation de toute réservation, listes « Toutes » et « À valider ». Lecture des salles et réservation : toute personne qui a un rôle dans l'entité. Module `salles` rendu disponible (actif par défaut) ; éteint, tout est refusé, lecture comprise, après le contrôle du rôle (API-04).
- `services/salles.js` : catalogue, recherche d'un créneau (ouverture sur tout le créneau, durée, prévenance, capacité de la configuration choisie sinon la plus grande, équipements, PMR), semaine du lundi au dimanche avec les occupations (détails au demandeur et à qui gère seulement, les heures aux autres), fiche de gestion, désactivation avec motif. Horaire de l'entité recopié à la création d'une salle sans horaire.
- `services/reservations.js` : règles de la salle (`RESERVATION_HORS_REGLES` avec les motifs), aucune double réservation contrôlée dans la transaction sur l'occupation tampons compris (une réservation en attente bloque aussi ; `RESERVATION_CONFLIT` rend les heures occupées, jamais qui), numéro dans la transaction, confirmation immédiate ou validation, refus avec motif, annulation par le demandeur jusqu'au délai de la salle et par qui gère avec motif. Séries (SAL-04) : `datesSerie` (même jour chaque semaine, ou même date chaque mois, un mois sans ce jour sauté ; dates de calendrier et heures murales de Bruxelles, le changement d'heure ne déplace rien ; 366 jours et 52 dates au plus), `apercuSerie` (chaque date avec ses motifs, rien d'écrit), `creerSerie` (les dates possibles seules, un numéro chacune, un seul avis `reservation.a_valider`), confirmation et annulation « de la série » (cette date et les suivantes, chacune selon ses droits ; un seul avis). Liste « Mes réservations » à venir dans l'ordre des dates, historique de la plus récente à la plus ancienne.
- Routes : `GET /api/salles`, `/recherche`, `/:id`, `/:id/semaine`, `POST`, `PUT /:id`, `DELETE /:id` ; `GET /api/reservations` (`perimetre` `miennes`, `entite`, `a_valider`), `/export`, `/:id`, `POST`, `POST /serie/apercu`, `POST /serie`, `POST /:id/confirmer`, `/refuser`, `/annuler` (`serie: 1` pour la suite). Quinze outils MCP (234) ; E-17 à trente et une routes (`/api/reservations/export`).
- Avis rendus disponibles : `reservation.a_valider` (porteurs de `salles:gerer`), `reservation.confirmee`, `reservation.refusee`, `reservation.annulee`, avec leurs modèles de courriel ; variable `{creneau}`. Journal : `salle.create`, `salle.update`, `salle.deactivate`, `reservation.create`, `reservation.serie`, `reservation.confirm`, `reservation.refuse`, `reservation.cancel`, sans objet ni bénéficiaire.
- Notes de version : une ligne peut porter `module` ; elle n'est montrée que si ce module est actif.
- `demo.js` : les locaux de démonstration de type « salle de réunion » ou « classe » deviennent des salles (la première de l'entité confirmée tout de suite, les autres à valider) ; aucune réservation créée ; `--retirer` les désactive.
- Interface : `pages/SallesPage.tsx` (recherche, liste ou cartes, fiche en volet avec actions sous le titre, photo du lieu, règles, horaires), `components/salles/SemaineSalle.tsx` (grille, occupations pleines ou pointillées), `SalleForm.tsx`, `AssistantReservation.tsx` (trois étapes ; « Répéter » une fois, chaque semaine ou chaque mois ; liste des dates avec leurs motifs avant de confirmer), `pages/ReservationsPage.tsx` (« Mes réservations », « À valider (n) » et « Toutes » pour qui gère, vues l'une sous l'autre sur téléphone ; repère « Série » ; « Confirmer la série », « Annuler la suite de la série » ; export et impression), `salles.ts`, `reservations.ts` ; groupe « Salles » de la recherche globale ; intentions de l'assistant `salles`, `serie`, `mes_reservations` ; fiches d'aide `salles` (5 procédures) et `reservations` (4 procédures), huit captures FR et NL.

## Étape 21 B : escalade, clôture automatique, actions groupées, fiche fille, matrice, demandes fréquentes, exports, impression, tournée (0.26.0)

- Migration `024_etape21b` (une seule pour la version ; la 0.26.0 s'installe directement sur une base 0.24.0, `023_etape21a` puis `024_etape21b` au même démarrage) : `demandes.mere_id` (index), `demandes.impact` (`personne`, `service`, `batiment`), `demandes.urgence` (`faible`, `moyenne`, `forte`) ; tables `modeles_demande` (titre FR et NL, catégorie, début de description FR et NL, ordre, actif, motif, trace) et `demande_escalades` (demande, entité, échéance, personnes averties ; clé demande et échéance) ; étape JavaScript : les demandes déjà hors délai sont notées sans avis (`avis.rattraperEscalades`). 25 tables suivies par `recette-api.js`.
- Escalade (`services/avis.js`, règle 14 ; PRI-04) : demande P1 ou P2 « À qualifier » ou « Rouverte » dont la prise en charge est dépassée → porteurs de `demandes:escalade` (responsable), à défaut le service ; une fois par échéance ; événement `demande.escalade` (variante `p1` verrouillée) et modèle de courriel. Dans le contrôle des alertes de 15 minutes.
- Clôture automatique (`services/cycle.js`, règle 12 ; CLO-02) : réglage `demandes.cloture_auto_jours` (0 à 90, 0 = jamais) ; « Terminée » depuis N jours calendaires → « Clôturée » par le passage de la table (désactivé : rien), acteur nul, canal `systeme`, journal `auto: cloture`, sans cause. Même contrôle de 15 minutes.
- Actions groupées (`services/actions-groupees.js` ; GES-07) : `POST /api/demandes/actions-groupees`, 1 à 50 demandes, `demandes:traiter` ; affecter, priorité, attente, clôture ; chaque demande dans sa transaction avec les contrôles de l'action seule ; journal récapitulatif `demande.actions_groupees`.
- Fiche fille (`demandes.creerFille`, règle 17 ; GES-10) : `POST /api/demandes/:id/fille` ; au nom du demandeur de la mère, circuit de la catégorie, numéro propre ; la fiche rend `mere_id`, `mere_numero`, `filles`, `fille_possible`.
- Matrice impact et urgence (`qualification.matrice` ; PRI-05, M-08) : neuf réglages de l'entité `matrice.<impact>_<urgence>` (groupe `matrice`) ; impact et urgence ensemble ou pas du tout (`MATRICE_INCOMPLETE`) ; la priorité proposée vient de la matrice, le danger reste P1.
- Demandes fréquentes (`services/modeles-demande.js`, `/api/modeles-demande` ; DEM-14, M-07) et raccourcis (`demandes.raccourcis`, règle 16 ; `GET /api/demandes/raccourcis`) : modèles actifs encore admis, demandes habituelles de la personne seule (même catégorie et même lieu, deux fois en douze mois, trois au plus).
- Exports (`services/exports.js` ; IMP-03, M-16) : dix listes de plus lues par leurs fonctions de liste (patrimoine, équipes, ouvriers, prestataires, absences, planning, journal, utilisateurs, catégories, services), route `GET …/export` de chaque liste, schéma `…Export` dérivé du schéma de liste (sans pagination, `format` exigé) ; motif des absences pour `indisponibilites:gerer` seulement ; 5 000 lignes ; journal `export.liste` sans contenu.
- Planning (`services/planning.js`, règles 9 à 11 ; PLA-08, M-09) : `batiment` de chaque tâche non planifiée (premier lieu de nature bâtiment en remontant, sinon la racine) ; `lignes()` pour l'export ; `tournee()` et `decrireTournee()` : `POST /api/planning/tournee`, `demandes:traiter`, chaque tâche par `taches.affecter`, heures enchaînées par la durée estimée, refus tâche par tâche, conflits de l'ouvrier rendus. Codes `TOURNEE_VIDE`, `TACHE_HORS_TOURNEE`.
- Permission nouvelle `demandes:escalade` (responsable). Neuf outils MCP (219) ; E-17 à trente routes (les dix exports).
- Interface : `components/demandes/ActionsGroupees.tsx`, `FilleForm.tsx`, `RaccourcisDemande.tsx`, `components/referentiel/ModelesDemandeTab.tsx`, `components/OutilsListe.tsx` (« Exporter » et « Imprimer », `useImpression`, `EnteteImpression`, feuille d'impression dans `index.css`), `components/TourneeBatiment.tsx` ; `GestionDemandesPage.tsx` (cases, barre, fiche fille), `QualificationForm.tsx` (impact et urgence), `NouvelleDemandePage.tsx` (demandes fréquentes), `PlanningPage.tsx` (regroupement par bâtiment, tournée, exports de la période), `ReglagesEntitePage.tsx` (groupe `matrice`), et les écrans de liste (Patrimoine, Équipes, Prestataires, Journal, Utilisateurs, Services, Catégories, Mes demandes, À valider, Tickets). `App.tsx` : couleur des lignes cochées d'un tableau.

## Prestataires, bons de travail, garde et préférences de notification (0.25.0)

- Migration `023_etape21a` (une seule pour la version, installable directement sur une base 0.24.0) : `demande_taches.prestataire_id`, `prestation_reference`, `cout_prevu_cents`, `cout_reel_cents` ; tables `tache_rapports` (fichier généré dans `PIECES_DIR`), `tache_envois` (destinataire, langue, photos, message, `demandeur_transmis`, courriel), `notification_preferences` (personne, événement, cloche, courriel), `notification_reglages` (résumé quotidien, dernier envoi), `resume_elements` (courriels gardés pour le résumé), `gardes` (entité, personne, début, fin), `garde_alertes` (une par demande) ; `courriels.pieces` (JSON). 23 tables suivies par `recette-api.js`.
- Cycle de vie : neuf passages ajoutés (« depuis » 0.25.0), vers et depuis `externe`, seulement par l'affectation ; 53 passages au catalogue.
- Serveur : `services/taches.js` règle 24 (affectation à un prestataire, exclusive ; jamais par le chef d'équipe ; tâche confiée terminée sans heures ; hors planning) ; `services/prestations.js` (prestation, rapports, envoi au prestataire, RGPD-11) ; `services/bon-travail.js` (`pdfkit` : bon d'une tâche et bon du jour, FR ou NL, version prestataire, Windows-1252) ; `services/gardes.js` (gardes, `deGarde`, `horsHeures`) ; `services/preferences-notification.js` (cloche et courriel par événement, verrous du catalogue, résumé quotidien) ; `services/courriel.js` règle 7 (pièces jointes lues en mémoire, bon généré effacé avec le courriel) ; `services/avis.js` (préférences, `garde()` règle 13, résumé dans le contrôle des alertes de 15 minutes : aucun minuteur de plus, E-53).
- Routes : `GET /api/taches/bon-du-jour`, `GET /api/taches/:id/bon`, `GET`/`PUT /api/taches/:id/prestation`, `POST /api/taches/:id/rapports`, `GET /api/taches/rapports/:id/fichier`, `DELETE /api/taches/rapports/:id`, `POST /api/taches/:id/envoi-prestataire`, `GET`/`PUT /api/notifications/preferences`, `GET`/`POST /api/gardes`, `GET`/`PUT`/`DELETE /api/gardes/:id`. Onze outils MCP (210) ; quatre routes de fichiers de plus hors MCP (E-17, vingt).
- Catalogue `config/notifications.json` : `verrouille` (événement entier : `demande.danger_sans_validation`, `demande.garde`) et `verrouillees` (variante `danger` de `demande.nouvelle`) ; événement et modèle de courriel `demande.garde`.
- Interface : `components/demandes/PrestationTache.tsx`, `components/BoutonBon.tsx`, `components/PreferencesNotificationModal.tsx` (menu de la personne, « Mes notifications »), `components/GardesPanel.tsx` (sous le planning), `components/ZoneTexte.tsx` (indication de dictée, 21 champs) ; `TachesDemande.tsx` (option « Prestataire »), `PlanningPage.tsx` (bon du jour en vue jour, gardes), `MaJourneePage.tsx` (bon du jour, bandeau de garde), `CourrielPanel.tsx` (pièces jointes) ; `AuthContext.tsx` (session rouverte sans réseau relue au retour sur l'application et toutes les 30 secondes, DV-219).
- nginx : `taches/<n>/rapports` ajouté au bloc à 11 Mo (`location ~ ^/api/(…|taches/[0-9]+/(photos|rapports))$`).
- Dépendance : `pdfkit` 0.21.0 (standard, section 4.2).

## Application installable et travail sans réseau (0.24.0)

- Migration `022_etape20` : table `actions_appareil` (`user_id`, `cle` = identifiant de l'action, `statut`, `reponse` JSON, `created_at` ; `UNIQUE(user_id, cle)`, index sur `created_at`).
- Serveur : `src/horloge.js` (`maintenant()`, `geste()`, `avec()` : heure du geste portée par `AsyncLocalStorage`, module de Node) ; `src/routes/actions-appareil.js`, monté sur `/api/taches` après `authMiddleware` : `X-Action-Id` (UUID ; réponse gardée par personne, rendue de nouveau avec `X-Action-Rejouee: 1` ; 409 `ACTION_EN_COURS` ; 5xx jamais gardé ; lignes de plus de 7 jours effacées) et `X-Fait-Le` (ISO, 72 h en arrière, 2 min en avant, sinon 400 `FAIT_LE`), POST et PUT seulement. `services/taches.js` : démarrer, terminer, pause, reprise, attente, reprise après attente et compte rendu à `horloge.maintenant()` ; `pasAvant()` : 409 `GESTE_AVANT` pour un geste antérieur au début, à la pause ou à l'attente. `services/icone.js` (tailles 180, 192, 512 ; PNG aux dimensions exactes, 512 Ko ; `cleanPhoto` ; `manifeste()`, `nomCourt()`). Routes : `GET /api/manifest.webmanifest`, `GET /api/icone/:taille` (publiques, hors enveloppe), `POST /api/parametres/icone/:taille`, `DELETE /api/parametres/icone`. Outil MCP `reset_icone` (199) ; dépôt hors MCP (E-17, seize routes).
- Interface : `service-worker/sw.js` (cache de l'application ; navigation réseau d'abord ; `/assets/` cache d'abord ; `/api/` jamais touché) et `service-worker/construire.ts` (greffon de `vite.config.ts`, liste des fichiers et version écrites à la construction) ; `service-worker/sw-retrait.js` (retour arrière seulement) ; `src/installation.ts` (enregistrement, couleur du thème) ; `src/horsLigne.ts` (IndexedDB « gmao-hors-ligne », règles de garde et d'effacement, SEC-06) ; `src/fileEnvoi.ts` (file des actions, ordre des gestes, envoi une à une, refus gardés) ; `components/BandeauConnexion.tsx`, `AEnvoyer.tsx`, `SynchroFile.tsx`, `IconePanel.tsx` ; `AuthContext.tsx` (session rouverte de l'appareil sur une absence de réseau seulement ; effacement à la déconnexion) ; `MaJourneePage.tsx`, `PhotosTache.tsx`, `SignatureTache.tsx` passent par `executer()`. `api.action()` envoie `X-Action-Id` et `X-Fait-Le`.
- Fichiers servis : `public/hors-connexion.html` (FR et NL, sans script) ; `index.html` (manifeste, `apple-touch-icon`, `theme-color`). nginx : `/sw.js` et `/index.html` en `expires -1`.

## Compte rendu, attente, terrain, répartition et signature (0.23.0)

- Migration `021_etape19` : `demande_taches.compte_rendu`, `compte_rendu_le`, `compte_rendu_par`, `compte_rendu_service`, `attente_motif_id`, `attente_depuis`, `attente_commentaire` ; `demandes.origine_tache_id` ; `categories.signature` (NULL pour une nature : celle du domaine ; `signature_effective` à la lecture) ; table `tache_signatures` (une par tâche, `fichier` sous nom généré dans le dossier des pièces).
- Serveur : `services/taches.js` règles 18 (compte rendu), 19 (attente ; `cycle.passageAuto` avec `motifId`, `leverAttentes` quand la demande sort d'« En attente »), 20 (`signaler` : `demandes.create` avec `origineTacheId`, `qualification.qualifier` avec `terrain`), 21 (chef d'équipe dans `affecter`, `repartition`, `idsRepartissables` pour le planning), 22 (signature exigée, contrôlée dans `controlerPassage`) et 23 (`intervenantsMontres`, lu par `demandes.get`) ; `services/signatures-taches.js` (dépôt, remplacement, lecture, fichier) ; `services/photos-taches.js` (demandeur : photos « après » seulement) ; `services/avis.js` (`tacheAttente`, événement `tache.attente`).
- Routes : `PUT /api/taches/:id/compte-rendu`, `POST /api/taches/:id/attente`, `POST /api/taches/:id/fin-attente`, `POST /api/taches/:id/demande`, `POST /api/taches/:id/signature`, `GET /api/taches/:id/signature/fichier`. Quatre outils MCP (198) ; deux routes de plus hors MCP (E-17, quinze).
- Interface : `MaJourneePage.tsx` (compte rendu, attente, « Signaler un autre problème », « Répartir ») ; `components/demandes/SignatureTache.tsx` (canevas natif à pointeurs, sans bibliothèque) ; `TachesDemande.tsx` (compte rendu, attente, signature côté service) ; `PlanningPage.tsx` (« Déplacer » du chef sur ses tâches) ; `CategoriesTab.tsx` (« Signature exigée ») ; `DemandesPage.tsx` (« Intervenant », « Signalée sur place »).
- nginx : bloc `location ~ ^/api/(demandes/[0-9]+/(pieces|messages/pieces)|lieux/[0-9]+/photo|taches/[0-9]+/photos)$` à 11 Mo, avant `/api/` (1 Mo).

## Interventions de l'ouvrier, photos, téléphone et documents de référence (0.22.0)

- Migration `019_interventions` : table `tache_pauses` (tâche, début, fin, auteur ; une pause ouverte à la fois) ; `lieux.acces` (texte, 500 caractères) ; `users.telephone` (30 caractères) ; table `tache_photos` (tâche, moment `avant` ou `apres`, fichier généré dans `PIECES_DIR`, type, taille, auteur). Migration `020_documents` : tables `documents` (entité, catégorie, titres et descriptions FR et NL, lien `https`, rôles en JSON, date, actif, motif) et `document_fichiers` (langue `fr`, `nl` ou `fr_nl`, fichier généré, nom affiché, type, taille ; les versions remplacées restent). Rien n'est supprimé.
- Serveur : `services/taches.js` règles 15 à 17 (`listInterventions()` : vues `jour`, `a_venir`, `en_retard`, `toutes` et portée ouvrier, chef d'équipe, service ; `intervention()` : fiche sans fil ni note interne ; `parIntervenant` : l'intervenant démarre ou termine, les passages automatiques de la demande sont faits pour lui ; `pause()`, `reprendre()`, `temps()` ; `corrigerHeures()`, le jour même pour l'intervenant) ; `services/photos-taches.js` (dépôt, plafond `pieces.photos_tache_max`, lecture, suppression réelle) ; `services/documents.js` (lecture par rôle, versions par langue, retrait avec motif) ; `services/lieux.js` (`accesDuChemin()` : texte du lieu, sinon du plus proche lieu au-dessus) ; `services/avis.js` (événement `tache.affectation`, variantes `defaut`, `modifiee`, `retiree`, `annulee` ; un avis de tâche non lu remplacé par le suivant sur la même demande).
- Routes : `GET /api/taches`, `GET /api/taches/:id/intervention`, `POST /api/taches/:id/pause`, `POST /api/taches/:id/reprise`, `PUT /api/taches/:id/heures`, `GET`/`POST /api/taches/:id/photos`, `GET /api/taches/photos/:id/fichier`, `DELETE /api/taches/photos/:id`, `GET /api/demandes/:id/photos-taches`, `PUT /api/auth/telephone`, `GET`/`POST /api/documents`, `GET`/`PUT`/`DELETE /api/documents/:id`, `POST /api/documents/:id/fichiers`, `GET /api/documents/fichiers/:id`. Quatorze outils MCP (194) ; quatre routes binaires de plus hors MCP (E-17, treize). nginx : 11 Mo sur `/api/documents/<n>/fichiers` ; en-tête `Permissions-Policy: geolocation=()` sur l'API et nginx.
- Droits : `interventions:realiser` (ouvrier, chef d'équipe), `equipes:diriger` (chef d'équipe : agir pour son équipe, DV-209) ; `documents:gerer` (responsable) ; `demandes:entite` ajouté au lecteur (lecture seule, M-17). Liste de valeurs `categorie_document`.
- Journal : `tache.pause`, `tache.reprise`, `tache.heures`, `tache.photo`, `tache.photo_supprimee` (moment, jamais de fichier) ; `user.telephone` (`telephone_donne`, jamais le numéro) ; `lieu.update` (`acces_donne`, jamais le texte) ; `document.create`, `.update`, `.fichier`, `.deactivate`, `.reactivate` (titres, catégorie, rôles, `lien_donne`, `description_modifiee` ; jamais la description, le lien ni le nom du fichier). « pour » quand le chef d'équipe agit pour un ouvrier.
- Interface : `pages/MaJourneePage.tsx` (route `/ma-journee`, onglets, cartes, fiche d'intervention, boutons, fenêtre des heures, bouton de langue) ; `components/demandes/PhotosTache.tsx` (photos de la fiche d'intervention et « Photos de l'intervention » de la fiche d'une demande) ; `components/TelephoneModal.tsx` (« Mon téléphone ») ; accueil de l'ouvrier dans `HomePage.tsx` ; « Accès et clé » dans `PatrimoinePage.tsx` ; `help/DocumentsReference.tsx` (onglet « Documents de référence » de l'aide) ; visite guidée : profils `ouvrier` et `lecteur` ; assistant : intentions ma journée, documents, accès et clé, mon téléphone.
- RGPD (RGPD-05, RGPD-06) : aucune géolocalisation, aucun classement ni total des heures par ouvrier ; garde-fous dans `tests/rgpd-ouvrier.test.js`. Registre : `docs/fonctionnel/interventions.md`.
- Contrôle des téléphones : compte ouvrier facultatif (`MOBILE_OUVRIER_USER`) ; accueil, « Ma journée » et ses onglets, fiche d'intervention, photos, fenêtre des heures, « Mon téléphone », documents de référence. Captures de l'aide : compte `HELP_USER_OUVRIER`.

## Heures réelles, absences, planning, conflits et date annoncée (0.21.0)

- Migration `018_planning` : `demande_taches.debut_reel` et `fin_reelle` (texte `AAAA-MM-JJ HH:MM:SS`, UTC, format contrôlé par `GLOB`) ; table `indisponibilites` (entité, ouvrier, `du`, `au`, `periode` `journee` / `matin` / `apres_midi`, `motif` `conge` / `formation` / `autre`, auteur et dates ; deux index) ; `demandes.date_prevue_connue`, `date_prevue_avant`, `date_prevue_modifiee_le` ; étape JS qui reprend une fois la première date des tâches ouvertes.
- Serveur : `services/taches.js` règle 13 (heures réelles : `controlerHeures()`, `heuresApres()`) et règle 14 (`suivreDate()`, appelée par le passage d'une tâche et l'affectation, avis `avis.datePrevue()`) ; `services/indisponibilites.js` (règles 1 à 6, `duJour()` lu par la suggestion, le planning et les conflits) ; `services/planning.js` (règles 1 à 9 : période de 1 à 14 jours, jours, ouvriers, équipes, tâches, capacité, conflits `absent` / `jour_non_travaille` / `trop_charge`, tâches non planifiées ; `conflitsAffectation()` rendu par l'affectation) ; `demandes.js` : `intervention_prevue_avant`, `intervention_modifiee_le` sur la fiche.
- Routes : `GET`/`POST /api/indisponibilites`, `GET`/`PUT`/`DELETE /api/indisponibilites/:id`, `GET /api/planning` ; `POST /api/taches/:id/etat` reçoit `debut` et `fin` ; `PUT /api/taches/:id/affectation` rend `conflits`. Six outils MCP (180). Permission `indisponibilites:gerer` (gestionnaire, responsable).
- Journal : `tache.etat` porte `debut_reel` et `fin_reelle` ; `indisponibilite.create`, `.update` (avec `motif_change` 0 ou 1), `.delete`, jamais le motif ; `demande.date_prevue` (avant, après). Avis `demande.date_prevue` (`config/notifications.json`, modèle `config/modeles-courriel.json`, variable `date_prevue`).
- Interface : `pages/PlanningPage.tsx` (route `/planning`, grille en `role="table"`, glisser-déposer natif et fenêtre « Déplacer » / « Planifier », couleurs du thème) ; `planning.ts` (texte des conflits) ; `components/IndisponibilitesOuvrier.tsx` (fiche d'un ouvrier) ; `TachesDemande.tsx` : bouton mis en avant selon l'état, fenêtre « Terminer la tâche », heures réelles, étiquettes d'absence des ouvriers proposés, avertissement des conflits ; `saisieDate.ts` (clavier masqué sur écran tactile, Entrée sans envoi) ; fiche du demandeur : date modifiée et date d'avant.
- Correctifs de la recette 0.20.0 (DV-164) : saisie des dates (R1), bouton « Qualifier » d'une demande planifiée (R3), valeurs vides au féminin dans le journal (R4), heures réelles (R5).
- Contrôle des téléphones : fenêtre « Terminer », formulaire d'absence, planning, « Déplacer », « Planifier » : 66 écrans.

## Tâches, affectation, suggestion et filtres par équipe (0.20.0)

- Migration `017_taches` : `demande_taches` (rang dans la demande, titre 3–200, consignes ≤ 2 000, corps de métier, durée estimée 15–10 080 min, état `a_faire` / `en_cours` / `terminee` / `annulee`, motif d'annulation, `annulation_auto`, `equipe_id`, `date_prevue` AAAA-MM-JJ, `heure_debut` HH:MM avec date), `tache_ouvriers` ; table `demande_transitions` refaite à l'identique (comme en 014) pour admettre `via = 'affecter'`. Catalogue du cycle de vie à cette version : quarante-deux passages (neuf nouveaux depuis « Planifiée », DV-161).
- Serveur : `services/taches.js` (règles 1 à 12 en tête : droits `demandes:entite` et `demandes:traiter`, états de la demande où les tâches se modifient, passages d'une tâche, effet sur la demande, affectation, suggestion) ; `services/cycle.js` : `executer()` extrait d'`appliquer()`, `passageAuto()` (passage du service, actif, sans motif ni commentaire obligatoire, permis à la personne : sinon rien), contrôle « Travaux terminés » refusé avec une tâche ouverte (`TACHES_OUVERTES`), annulation des tâches ouvertes quand la demande se ferme (`ecrire()`) ; `echeances.jourOuvre()` (horaire, fériés, congés et fermetures de l'entité) ; `demandes.js` : `taches`, `taches_modifiables` et `intervention_prevue_le` sur la fiche, filtres `equipe_id` et `ouvrier_id` de la liste (sous-requêtes sur les tâches non annulées, bornées à l'entité active).
- Routes : `GET`/`POST /api/demandes/:id/taches`, `GET`/`PUT /api/taches/:id`, `POST /api/taches/:id/etat`, `PUT /api/taches/:id/affectation`, `GET /api/taches/:id/suggestions` ; sept outils MCP (174). Filtres `equipe_id`, `ouvrier_id` dans `filtresGestion` (liste, export, vues enregistrées).
- Journal : `tache.create`, `tache.update`, `tache.etat` (`auto` = état de la demande qui a annulé la tâche), `tache.affecter` (avant et après des champs changés ; ouvriers et équipe nommés à la lecture, type `equipe` de `journal.js`) ; `demande.transition` porte `auto = taches` pour un passage automatique. Textes des tâches jamais au journal.
- Interface : `components/demandes/TachesDemande.tsx` (section « Tâches » de la fiche du service, formulaires d'ajout, de modification, d'annulation et d'affectation, ouvriers proposés) ; listes « Équipe » et « Ouvrier » de `GestionDemandesPage.tsx` (`CLES_FILTRES`, `NOMBRES` de `demandes.ts`) ; « Intervention prévue le » sur la fiche du demandeur. `index.css` : panneau du calendrier centré sous 480 px.
- Correctifs de la recette 0.19.0 (DV-159) : calque du `Tour` transparent aux touchers et visite fermée à l'ouverture du menu ; compteur de l'accueil pris de `COMPTEURS` ; listes vides masquées au journal.
- Contrôle des téléphones : écrans « visite et menu », tâches, affectation avec le calendrier ouvert (le panneau doit tenir dans l'écran), liste filtrée par équipe : 61 écrans.

## Équipes, ouvriers, prestataires et corps de métier (0.19.0)

- Migration `016_equipes_prestataires` : `equipes` (code unique par entité, noms FR et NL, chef, ordre, actif, motif, démo), `equipe_membres`, `equipe_horaires` (un créneau par jour, 1 = lundi … 7 = dimanche, « HH:MM » à Bruxelles ; aucun créneau = horaire de l'entité), `ouvrier_profils` (corps de métier d'un ouvrier dans une entité), `ouvrier_competences`, `prestataires` (numéro d'entreprise rangé 0123.456.789, unique dans l'entité par un index partiel), `prestataire_corps` ; colonnes `categories.corps_metier_id` et `demandes.corps_metier_id`. Étape JavaScript : listes de valeurs de chaque entité créées, puis corps de métier du catalogue donné aux catégories livrées qui n'en ont pas (`categories.corpsLivres()`).
- Listes de valeurs `corps_metier` et `competence` (`config/listes-valeurs.json`, sans route nouvelle) ; corps de métier livré de chaque catégorie dans `config/categories.json` (clé `corps_metier`, code de la liste).
- Permissions nouvelles (`config/roles.json`) : `equipes:lire` (gestionnaire, responsable, chef d'équipe), `equipes:gerer` (responsable), `equipes:diriger` (chef d'équipe : chef possible), `interventions:realiser` (ouvrier, chef d'équipe : membre possible ; servira à l'affectation), `prestataires:lire` (gestionnaire, responsable), `prestataires:gerer` (responsable).
- Serveur : `services/equipes.js` (équipes, membres, horaire, profil des ouvriers, `porteurs()` : comptes actifs qui ont une permission dans l'entité) et `services/prestataires.js` (`numeroEntreprise()` : dix chiffres, 0 ou 1 en tête, clé modulo 97). Routes `/api/equipes` (cinq), `/api/ouvriers` (liste, fiche, profil), `/api/prestataires` (cinq) ; treize outils MCP, désactivations en deux appels. `categories.js` : `corps_metier_id` propre et `corps_metier_effectif_id` (celui du domaine pour une nature) ; `qualification.js` : corps de métier envoyé, sinon celui déjà noté, sinon celui de la catégorie (un défaut désactivé n'est pas proposé) ; champ interne au service (`INTERNES` de `demandes.js`).
- Journal : `journal.js` nomme aussi les éléments d'une liste d'identifiants (« membres.0 », « competences.apres.1 ») ; `JournalPage.tsx` affiche ces listes par leurs noms et l'horaire d'une équipe jour par jour.
- Interface : `pages/EquipesPage.tsx` (onglets Équipes, Ouvriers et, avec `prestataires:lire`, Prestataires par `components/PrestatairesOnglet.tsx`) ; champ « Corps de métier » de `components/referentiel/CategoriesTab.tsx` et de `components/demandes/QualificationForm.tsx` ; fiche de la demande pour le service.
- Correctifs de la recette 0.18.0 : `exports.js` (mise en forme de la Description seulement si la liste l'a) ; `VisiteGuidee.tsx` (compteur, libellés courts, marges sous 544 px dans `index.css`).
- Contrôle des téléphones : visite mesurée étape par étape ; écran renvoyé ailleurs signalé ; filtre `MOBILE_ROUTES` ; écrans Équipes (six vues), fiche d'une catégorie, formulaire de qualification : 57 écrans.

## Recherche, exports, assistant et visite guidée (0.18.0)

- Aucune migration. Serveur : `services/exports.js` (`produire()` : total lu d'abord, refus `EXPORT_TROP` au-delà de 5 000 lignes, colonnes par liste dans la langue de la personne, dates à l'heure de Bruxelles, Excel par `exceljs` — une feuille, titres en gras, ligne figée, filtre automatique —, CSV UTF-8 avec BOM, « ; », CRLF, `celluleCsv()` qui neutralise une formule ; `logAudit('export.liste')` ; `envoyer()` : pièce à télécharger, `no-store`). Routes `GET /api/demandes/export` (`perimetre` miennes ou entite et filtres de la liste), `GET /api/demandes/a-valider/export`, `GET /api/tickets/export` : elles appellent `demandes.list`, `demandes.aValider` et `tickets.list`, donc les mêmes droits et la même cloison. Schémas `demandeExport`, `demandeAValiderExport`, `ticketExport` (format obligatoire, pas de pagination). Hors MCP (fichiers binaires, écart E-17).
- Interface : `components/RechercheGlobale.tsx` (loupe et fenêtre ; listes existantes selon les droits ; événement `app-recherche` depuis le menu sous 360 px, `useEtroit()` d'`AppLayout.tsx`) ; `components/BoutonExport.tsx` et `api.telecharger()` (fichier rendu par le serveur, nom de `Content-Disposition`, erreur JSON en message) ; `components/Chatbot.tsx` (`ACCES_ECRANS` et `accesEcran()` : écran proposé selon module, permission et administrateur par `useHelpAccess` ; `numeroCite()` ; suivi par `GET /api/demandes?perimetre=miennes` ; `fichesPour()` dans les fiches d'aide visibles) ; `components/VisiteGuidee.tsx` (`Tour` d'Ant Design sans masque ; profils, éléments marqués `data-visite`, événement `app-visite`, clé `localStorage` par personne et profils) ; bouton « Revoir la visite guidée » de `HelpPage.tsx`.
- Aide : procédures et questions nouvelles (Accueil, Mes demandes, Demandes de l'entité, Demandes à valider, Tickets, Mode d'emploi) ; captures `accueil-recherche`, `demandes-entite-export`, `help-assistant` ; option `assistant` d'une capture (`help/types.ts`, `help-capture/capture.spec.ts`).
- Contrôle des téléphones : `charge()` et `ouvrir()` de `parcours.mjs` attendent la fin du chargement de chaque écran ; écrans `#recherche`, `#chatbot`, `#visite` ; parcours 6 à 8 (recherche, export, assistant).

## Notifications, courriel et alertes (0.17.0)

- Migration `015_notifications` : `notifications` (personne, entité, événement, variante, objet, numéro, lien, `lue_le`), `courriels` (file et journal des envois : destinataire, langue, événement, objet, sujet, corps, mode, état `test`, `en_attente`, `envoye` ou `echec`, essais, prochain essai, code d'erreur), `modeles_courriel` (code, sujet et texte FR et NL, trace), `demande_alertes` (demande, type `proche` ou `retard`, échéance) ; étape JavaScript `avis.rattraper()` (retards déjà là notés sans avis).
- Catalogues : `config/notifications.json` (NOT-01 : 16 événements, module, variantes du texte de la cloche FR et NL ; ceux des modules à venir non émis), `config/modeles-courriel.json` (15 modèles, variables, pied, valeurs d'exemple).
- `services/notifications.js` : `notifier(db, …)` dans la transaction de l'action (destinataires dédoublonnés, compte inactif ou sans rôle sauté, notification de sa propre action née lue, module éteint : rien) ; lecture par la personne seule (403 autre entité, 404 autre personne) ; texte composé à la lecture.
- `services/courriel.js` : réglages `mail.*` (`settings.js`, mot de passe dans `SECRETS`), `mettreEnFile(db, …)`, `traiter()` (lot de 20, `nodemailer` avec `disableFileAccess`, `disableUrlAccess`, `rejectUnauthorized`, délais bornés, texte brut), `demarrer()` (minute), `essai()`.
- `services/modeles-courriel.js` : `composer(code, langue, valeurs)` (repli sur le modèle de l'événement, lien complet ou phrase de repli, retours à la ligne retirés du sujet, pied ajouté), contrôle des variables et de `{numero}`, aperçu.
- `services/avis.js` : qui est averti de quoi. `depot()` (appelé par `demandes.create`), `changement()` (par `cycle.ecrire`, où passe tout changement d'état), `message()` et `filLu()` (par `services/messages.js`), `ticketCree()` et `ticketReponse()` (par `services/tickets.js`), `verifierEcheances()` et `demarrerAlertes()` (quart d'heure, `index.js`).
- Routes : `/api/notifications`, `/api/settings/courriel`, `/api/settings/courriel/essai`, `/api/courriels`, `/api/modeles-courriel` ; le MCP accepte un outil qui rend une promesse (`send_test_mail`).
- Interface : `components/NotificationsCloche.tsx` (en-tête ; évènement `app-notifications` pour relire le compteur), `components/CourrielPanel.tsx` et `ModelesCourriel.tsx` (Paramètres, onglet « Courriel ») ; sur téléphone, le choix de l'entité d'une personne de plusieurs entités passe en tête du menu (`AppLayout.tsx`).

## Valideur, pièces jointes et danger (0.16.1)

- Règle unique « la personne valide aujourd'hui les demandes du service de cette demande » : `valideurDe(user, demande)` de `services/services.js` (demande liée à un service, permission `demandes:valider`, titulaire ou suppléant dans sa période). `services/demandes.js` (lecture), `services/cycle.js` (passages) et `services/pieces.js` (lecture d'une pièce, R5) l'appellent ; il n'y en a plus de copie.
- `pieces.charger()` admet le valideur de la demande ; une pièce en attente de son message reste à son auteur, la pièce d'une note interne au service seul.
- Dépôt : une demande avec `danger` d'une catégorie à valider ne passe pas « En validation » ; elle arrive « À qualifier » en P1 et le journal note `validation: danger`.
- Interface : l'écran de confirmation lit `etat` de la demande créée (« En validation » : accord du chef de service, sans délai) ; le fil vide ne propose d'écrire qu'à qui peut écrire ; le journal traduit l'état de départ d'un regroupement et masque `principale_numero` quand `principale_id` est nommé (`REDONDANTS` de `JournalPage.tsx`).
- Contrôle des téléphones : `frontend/mobile-check/verifier-mobile.mjs` (écrans, Chromium et WebKit, attente des animations, images) et `parcours.mjs` (parcours au doigt, copie locale seulement).

## Photos et pièces jointes des demandes (0.8.0)

Migration `007_pieces_jointes` : table `pieces_jointes` et deux index ; ajout seulement.

Réception (`backend/src/fichiers.js`) : `recevoir({ maxOctets, types, contrat })` rend le lecteur `multer` d'une route (stockage en mémoire, un fichier au champ `fichier`, `limits.fileSize`, `fileFilter` sur le type annoncé, noms en UTF-8) ; plafond et types fixes ou lus par requête ; `fichierContrat` est lu par `openapi.js`, qui déclare le corps `multipart/form-data`. Erreurs : 413 `PAYLOAD_TOO_LARGE`, 400 `FILE_FORM`, `FILE_MISSING`, `FILE_TYPE`. `controler(buf, annonce, types)` : type sur les premiers octets ; JPEG et PNG par `images.js` ; PDF : en-tête `%PDF-x.y`, `%%EOF` dans les 1 024 derniers octets, noms décodés (`#xx`) puis refus de `/JavaScript`, `/JS`, `/Launch`, `/EmbeddedFile(s)`, `/RichMedia`, `/XFA`, `/SubmitForm`, `/ImportData` (`FILE_ACTIVE`). Un PDF n'est pas réécrit.

Service (`services/pieces.js`) : `GET` et `POST /api/demandes/brouillon/pieces` (liste avec `plafonds`, ajout ; contrôle préalable `peutAjouter` : droit `demandes:creer`, module, `PIECES_FERMEES`, `PIECES_PLAFOND`) ; `GET /api/pieces/:id` (fiche, `demande_numero`), `GET /api/pieces/:id/fichier` (`Content-Disposition: attachment` avec nom ASCII et `filename*` UTF-8, `nosniff`, `no-store`, `Content-Security-Policy: default-src 'none'; sandbox`), `DELETE /api/pieces/:id` (suppression réelle, `PIECE_VERROUILLEE` pour le demandeur après `a_qualifier`). Permission nouvelle `pieces:supprimer` (gestionnaire, responsable). Lecture : brouillon par l'auteur ; demande par demandeur, bénéficiaire et `demandes:entite`. La fiche d'une demande rend `pieces` (avec `peut_retirer`), ou `null` pour qui suit seulement. Dépôt d'une demande : `rattacher()` dans la transaction, `pieces` compté dans le journal. `brouillons.remove()` efface les pièces du brouillon ; `brouillons.purger()` appelle `pieces.purger()` (plus de 30 jours, sans brouillon ; action `piece.purge`). Journal : `piece.add`, `piece.delete`, `piece.purge`, sans nom de fichier.

Réglages : groupe `pieces` du catalogue des paramètres d'entité (`pieces.nombre_max`, `pieces.taille_max_mo`, `pieces.formats`).

Interface : `components/demandes/PiecesDemande.tsx` (bloc du formulaire, réduction des photos par `photo.ts`, envoi un à un), `VignettesPieces.tsx` (formulaire et fiche), `api.upload(chemin, blob, nom)` en `FormData` ; `NouvelleDemandePage.tsx` (pièces dans le brouillon et l'invite de reprise) ; `DemandesPage.tsx` (ligne « Pièces jointes » de la fiche).

Exploitation : `nginx.conf` accepte 11 Mo sur `location = /api/demandes/brouillon/pieces` seulement ; `backup.sh` copie `/app/data/pieces`.

## Champs sur téléphone et adresse e-mail (0.5.2)

`frontend/src/index.css` : jusqu'à 768 px de large, `input`, `textarea`, `select` et les champs de saisie des listes, dates et nombres d'Ant Design sont en 16 px (`!important`, les règles d'Ant Design étant plus précises). Safari sur iPhone n'agrandit plus la page au toucher d'un champ. La balise `viewport` de `index.html` reste `width=device-width, initial-scale=1.0`, sans `maximum-scale` ni `user-scalable` : le zoom à deux doigts reste permis (WCAG 1.4.4). Les deux points sont vérifiés par `pages.test.tsx`.

`frontend/src/validation.ts` : règle `courriel(t)`, message unique `form.courriel` (« Adresse e-mail non valide », « Ongeldig e-mailadres »). Les champs d'adresse e-mail (Utilisateurs et rôles, assistant d'installation, connexion, contact des réglages de l'entité) portent `texteObligatoire(t)`, `courriel(t)` et `validateFirst` : vide ou fait d'espaces, le champ ne montre que « Ce champ est obligatoire ». La clé `parametres.courriel.invalide` est retirée.

Après l'envoi d'une demande, les boutons « Mes demandes » et « Faire une autre demande » sont dans un `Space wrap` (12 px dans les deux sens).

## Champs obligatoires dans l'interface (0.5.1)

`frontend/src/validation.ts` donne les règles communes des formulaires Ant Design : `texteObligatoire(t)` (`required` et `whitespace`) pour un texte, `obligatoire(t)` (`required` seul) pour un choix, un nombre, une date ou un mot de passe, qui garde ses espaces (DV-37) ; message unique `form.obligatoire` (« Ce champ est obligatoire », « Dit veld is verplicht »). Les champs hors formulaire (motifs de désactivation, description d'une demande) utilisent `seulementEspaces()` et `components/ErreurObligatoire.tsx`, avec `aria-invalid` et `aria-describedby`. Le serveur garde son propre contrôle (`nettoyer()` et schémas) : l'interface évite seulement le message général « Données invalides ».

`components/demandes/LieuPicker.tsx` : le bouton « Parcourir la liste des bâtiments » porte `aria-expanded` et ouvre ou referme la carte de l'arbre ; la carte a un bouton « Masquer la liste » qui rend le focus au bouton d'ouverture.

## Tickets (0.11.0)

Repris du gabarit 1.3.0 (`services/tickets.js`, `routes/tickets.js`, schémas, neuf outils MCP, `ReportTicketModal.tsx`, `TicketsPage.tsx`, `TicketDrawer.tsx`), adaptés aux rôles par entité (DV-97, DV-107) :

- portée d'une personne sur une file (`scope`) : `all` si son rôle d'instance (`admin`) figure parmi les rôles de la file, l'entité active si l'un de ses rôles dans cette entité y figure ; la file métier se lit donc entité par entité ;
- réglages dans le catalogue des paramètres de l'instance, groupe `tickets` (`tickets.business_roles`, `tickets.it_roles`, `tickets.reopen_days`, `tickets.sla_json`), contrôlés par format et jamais servis sans session ; les défauts de `settings.js` du gabarit ne servent plus (E-41) ;
- affectation contrôlée (`ASSIGNEE_INVALIDE`), question sans entité active refusée (`NO_ENTITE`), transfert vers une file non traitée confirmé sans le contenu ;
- capture réduite dans le navigateur (`photo.ts`) et nettoyée par `cleanPhoto` (`images.js`) ;
- bouton « Signaler » dans l'en-tête (`AppLayout.tsx`), écran nommé par son libellé du menu jusqu'à l'aide par écran (0.12.0) ; dernière erreur de l'API gardée par `api.ts` (`getLastApiError`) ;
- écran Tickets (menu Aide), onglet Tickets de Paramètres.

| Route | Droit | Service |
| --- | --- | --- |
| `GET /api/tickets`, `GET /api/tickets/:id`, `GET /api/tickets/:id/screenshot` | session ; ses tickets et ceux des files qu'on traite | `services/tickets.js` |
| `GET /api/tickets/stats`, `GET /api/tickets/to-handle` | personne qui traite une file | `services/tickets.js` |
| `POST /api/tickets` | session | `services/tickets.js` |
| `PUT /api/tickets/:id`, `POST /api/tickets/:id/status`, `POST /api/tickets/:id/messages` | demandeur ou personne qui traite la file, selon le champ et la transition | `services/tickets.js` |


## Aide par écran et FAQ locale (0.12.0)

- Fiches d'aide dans le code de l'interface (`frontend/src/help/` : `types.ts`, `index.ts`, `TopicView.tsx`, `HelpButton.tsx`, `FaqModal.tsx`, `topics/*.ts`), une par écran, FR et NL, reprises du gabarit 1.3.0 ; accès d'une fiche ou d'une procédure comme le menu (module, permission, administrateur, file de tickets). Explications des champs dans `frontend/src/hints.ts`, affichées par le « ? » d'Ant Design (`Form.Item tooltip`). Contrôles bloquants dans `src/test/help.test.ts`.
- Captures produites par `npm run help:capture` (`frontend/help-capture/`, `@playwright/test`, développement seulement) dans `frontend/public/aide-captures/<langue>/`, copiées dans `dist/`. Jamais sous `public/help/` : nginx servirait le dossier au lieu de l'écran `/help` (`try_files $uri $uri/`).
- Table `help_faq` (migration `011_faq`) : `entite_id` (nul : entrée commune), `topic_id` (fiche d'un écran), question et réponse FR et NL, `source_ticket_id` (une entrée au plus par ticket), `is_active` et `motif_desactivation`. Service `services/faq.js`, routes `/api/faq`, `POST /api/tickets/:id/faq`, six outils MCP. Permission `faq:gerer` (gestionnaire, responsable).
- Refus d'un réglage nommé (`services/refus-reglage.js`) : `AppError` porte un texte FR et NL propre au refus, rendu à la place du message général du code par l'API et le MCP (`messageOf`).
- Contrôles après installation : `recette.sh` (racine) et `backend/src/recette-api.js` (dans le conteneur de l'API, lecture seule).

## Fil de messages, mentions, modèles et abonnement (0.15.0)

- Migration `013_messages` : tables `demande_messages`, `demande_messages_lus`, `demande_mentions`, `modeles_reponse` ; colonnes `pieces_jointes.message_id`, `pieces_jointes.attente_message`, `demande_suiveurs.source`. Ajouts seulement.
- `services/messages.js` : règles 1 à 9 (lecture, notes internes, écriture sur une demande ouverte, contenu, auteur, journal sans texte, ordre des contrôles, non lu, mentions) ; `filtreNonLus` et `filtreMentions` : clauses constantes et « ? » pour la liste (`messages=non_lus`, `mentions=a_voir`) et le tableau de bord (`messages_a_lire`, `mentions`) ; `droits` rend `fil` (lecture, ecriture, interne) sur la fiche.
- `services/pieces.js`, règle 8 : pièce en attente du message, rattachée à l'envoi (`attacher`), lue selon le message, hors des pièces de la demande, plafond par message, purge après 30 jours.
- `services/modeles-reponse.js` et `config/modeles-reponse.json` : variables admises, quatre modèles livrés créés à l'installation, au démarrage et à la création d'une entité (`seedEntite`) ; `changements('modeles_reponse')` au journal.
- `services/demandes.js` : `suivre` (source), `nePlusSuivre`, `decrireNePlusSuivre` ; `suivie`, `suivi_source`, `suivable`, `messages_non_lus` sur la fiche, `messages_non_lus` sur chaque ligne de la liste.
- Interface : `components/demandes/FilMessages.tsx` (fil, saisie, destinataire, mentions, modèle), `SuiviDemande.tsx`, `components/referentiel/ModelesTab.tsx` ; `texteModele` (`demandes.ts`) ; `NonLusTag` ; compteurs « Messages à lire » et « Notes où vous êtes mentionné » ; `AuthContext` relit le profil au retour sur l'onglet (R1).
- Contrôles : `mobile:check` ouvre les volets au fil le plus garni et mesure les bulles ; `help:capture` sait faire défiler (`scrollSel`) ; `recette.sh`, contrôle 5 : migration `013_messages`, tables du fil, modèles livrés.

## Cycle de vie des demandes (0.14.0)

- Catalogue `backend/config/cycle-de-vie.json` : 15 états (fermé ou non, compte ou non pour le retard, suspension `non` ou `selon_motif`, libellés livrés FR et NL) et 53 passages (sept ajoutés en 0.16.0 pour la validation et la fusion, neuf en 0.20.0 pour « Planifiée », DV-161, deux en 0.21.3 vers « Travaux terminés » depuis « Rouverte » et « En attente », DV-181, neuf en 0.25.0 pour « Confiée à une entreprise extérieure », EXT-01), copiés au démarrage dans `demande_transitions` (un passage désactivé n'est jamais réactivé) et, par entité, dans `demande_etats`. Migration `012_cycle_de_vie` : cinq tables, sept colonnes de `demandes` (`etat_depuis`, `cause_id`, `compte_rendu`, `attente_suspend`, `suspendu_ouvrable_min`, `suspendu_calendaire_min`, `decompte_depuis`) et historique des demandes déjà en base (réception, qualification).
- Service `services/cycle.js` : ordre des contrôles entité, demande (404, 403), permission (403 ; un demandeur ne reçoit jamais 409 pour un état qu'il ne peut viser), module, passage (409), motif, commentaire, compte rendu ; écriture du passage, de l'historique et du journal dans une transaction ; annulation, avis, réouverture ; permission nouvelle `demandes:traiter`.
- Suspension (PRI-03, DV-119) : l'attente pour un motif coché dans `demandes.attente_suspend` (réglage de type `codes_liste`) suspend ; à la sortie, l'échéance de fin est repoussée du temps suspendu par `echeances.repousser` (minutes ouvrables par `minutesOuvrables`, ou calendaires pour une priorité en heures calendaires) ; à la réouverture, échéances recalculées depuis `decompte_depuis`.
- Routes `GET /api/demandes/:id/historique`, `POST /api/demandes/:id/transitions`, `PUT /api/demandes/:id` (complément), `DELETE /api/demandes/:id` (annulation avec motif), `POST /api/demandes/:id/pieces` (photo ajoutée, hors MCP, E-17), `POST /api/demandes/:id/avis`, `GET /api/etats-demande`, `GET /api/etats-demande/transitions`, `PUT /api/etats-demande/:code` ; huit outils MCP. Tableau de bord : `attente_longue` (`demandes.attente_jours`, jours ouvrés par `joursOuvresAvant`) et `a_cloturer`, filtre `attente=longue`.
- Interface : `components/demandes/ChangerEtat.tsx` (boutons et formulaire du passage), `HistoriqueDemande.tsx`, `ActionsDemandeur.tsx` (compléter, annuler, rouvrir, avis), `components/referentiel/EtatsTab.tsx` (onglet « États des demandes »).

## Photo de l'endroit, filtre « Sans photo », téléphones (0.13.0)

- `photo_lieu` de `GET /api/demandes/:id` (`photoDuLieu` de `services/demandes.js`), au seul service technique : photo du lieu de la demande, sinon du plus proche lieu au-dessus dans le chemin (`du_lieu`), lieux lus en une requête par `json_each(?)` ; composant `components/demandes/PhotoLieu.tsx` (fiche du service et qualification) ; fichier lu par `GET /api/lieux/:id/photo?v=<photo_at>`.
- `has_photo` (0 ou 1) de `GET /api/lieux` et de `list_lieux` ; case « Sans photo (n) » de `PatrimoinePage.tsx`, calculée sur l'arbre déjà chargé, filtre `?photo=sans` gardé dans l'adresse.
- Journal d'audit : `noms.cle` (réglage de l'instance ou de l'entité, nommé par le catalogue, sans requête) et type d'un lieu (`listes_valeurs`) dans `services/journal.js` ; `CODES_FAMILLE`, `CHAMPS_FAMILLE`, rôles par le catalogue et titre de fiche pour `topic_id` dans `JournalPage.tsx` ; `motif_donne` à la place du motif d'un ticket (E-46).
- En-tête des téléphones (`AppLayout.tsx`, sous 768 px) : la langue passe dans le menu de la personne ; contrôle `npm run mobile:check` (`frontend/mobile-check/verifier-mobile.mjs`, Playwright, développement seulement).

## Retours de tests et adaptations (0.21.5)

- Contour d'une saisie refusée (R1) : `saisieDate.ts` tient les champs marqués (`estMarque`, `marquerNonRetenu`, `demarquer`) et l'annonce (`gmao-saisie-marque`) ; `ChampDate`, `ChampHeure`, `ChampPeriode` les rendent par `status="error"` (`useMarque`, référence du composant par `nativeElement`), `aria-invalid` reposé après chaque rendu ; une valeur changée autrement que par la frappe (calendrier) retire la marque.
- Lieu à confirmer (R2, DV-201) : `NouvelleDemandePage.tsx`, `lieuConfirme`, `proposerLieu` (profil, brouillon, demande précédente) et `choisirLieu` (recherche, liste, lieux récents) ; `LieuPicker.tsx`, `confirme` et `onConfirmer` (vrai par défaut : qualification et lieu habituel inchangés) ; demandes voisines lues après la confirmation. Règle d'écran : l'API et le MCP reçoivent toujours un `lieu_id` explicite.
- Demandes proches (R6, DV-202) : `voisines` de `services/demandes.js` rend `proches`, `meme_categorie`, `proche`, proches en tête ; `DemandesVoisines.tsx` résume les proches et replie le reste du bâtiment (chargé au clic, 50 au plus).
- Dernière activité (E-56) : `derniereActivite` de `services/demandes.js`, une requête par page (`demande_historique`, `demande_messages` hors `interne`, `demande_complements`), sans migration ; `derniere_activite` sur chaque demande de la liste.
- En-tête compact (D-0.21.5-1, DV-203) : `AppLayout.tsx`, `compact` sous le point `xl` d'Ant Design (1200 px) : boutons en icônes avec infobulle, mode, langue et thème dans le menu de la personne ; `HelpButton` reçoit `iconeSeule`. Visite guidée (D-0.21.5-2) : `placement` de `VisiteGuidee.tsx` aligne le panneau sur le bord de la cible qui le garde à 8 px des bords (768 px et plus).
- Outillage : `mobile:check` joue « Tablette 768 px » et « Bureau 1280 px » (E-57, `MOBILE_LARGEURS`), sans la règle des 16 px ; cadres qui défilent en largeur exclus (`.col-tableau`, `.planning-defile`). `ci.yml` : `permissions: contents: read` (E-51).

## Date refusée à la sortie du champ (0.21.4)

- `saisieDate.ts` : `installerSaisieDate()` écoute aussi `focusin` et `focusout` (capture, document). À l'entrée dans un champ d'Ant Design (`.ant-picker input`), le texte du champ est noté et le texte gardé au dernier clic est oublié (un clic antérieur de moins de deux secondes faisait refuser une date valable retapée puis quittée par Tab). À la sortie, si le texte a changé et n'est pas vide, une vérification 150 ms plus tard constate le refus : le champ est revenu à son texte d'entrée. Le champ est alors marqué (`aria-invalid`, `ant-picker-status-error`, effacés à la frappe suivante) et l'événement `gmao-saisie-refusee` est émis sur le document. `saisiesNonRetenues()` attend les vérifications en cours et rend aussi ces refus tant que le champ garde la valeur remise (un choix au calendrier lève le blocage) ; `texteNonRetenu()` les rend aussi.
- `ChampDate.tsx` : `marquerNonRetenu()` partagé ; `useAvisSaisieRefusee()`, appelé une fois dans `AppLayout`, affiche « Date ou heure non retenue » (clé unique, un seul message à la fois).

## Correctif issu de l'audit (0.21.3)

- Cycle de vie (DV-181, CYC-03) : deux passages `rouverte` → `terminee` et `en_attente` → `terminee` (`depuis` 0.21.3) dans `config/cycle-de-vie.json`, ajoutés au démarrage par `seedTransitions` (aucune migration) ; `services/taches.js`, règle 6 bis : sur une demande `a_qualifier`, une tâche ne passe ni `en_cours` ni `terminee` (409 `DEMANDE_A_QUALIFIER`) ; `TachesDemande.tsx` retire ces boutons et affiche un bandeau.
- Notifications (DV-180) : événement `demande.nouvelle` (variantes `defaut` et `danger`) et deux modèles de courriel ; `services/avis.js`, règle 9, `nouvelleAuService()` : au dépôt d'une demande arrivée `a_qualifier` et à sa validation par le chef, au service technique de l'entité (`demandes:traiter`, `equipeService()`), l'auteur excepté.
- Champs de date (D-0.21.2-1, DV-182) : `ChampDate.tsx` tient l'ouverture du composant (`open`) ; Alt+Flèche bas l'ouvre même quand il se tient fermé ; une fermeture annoncée moins de 300 ms après une ouverture au clavier est ignorée ; icône en `prefix`, `suffixIcon: null` (la croix d'effacement prenait la place de l'icône au survol d'un champ rempli).
- Saisie non retenue (DV-176) : `saisieDate.ts`, `saisiesNonRetenues()` (texte gardé au clic comparé au texte du champ 120 ms plus tard) ; `ChampDate.tsx`, `useSaisieRetenue()`, appelé en tête de l'envoi de chaque formulaire qui enregistre une date ou une heure (inventaire dans `saisie-date.test.tsx`).

## Champs de date : calendrier par l'icône sur PC (0.21.2)

- `components/ChampDate.tsx` : `ChampDate`, `ChampHeure` et `ChampPeriode` enveloppent `DatePicker`, `TimePicker` et `DatePicker.RangePicker` d'Ant Design et remplacent leurs usages directs (inventaire dans `saisie-date.test.tsx`). Sur PC, le composant garde son fonctionnement (ouverture au focus, texte retenu à Entrée et à la fermeture) mais son calendrier reste caché (`styles.popup.root` : `display: none`) tant qu'il n'est pas demandé par l'icône (élément `.champ-date-icone`, `pointerEvents: 'auto'` car Ant Design rend l'icône insensible au pointeur) ou par Alt+Flèche bas ; il se referme par Échap (qui ne ferme plus la fenêtre qui le contient), par un clic à côté ou quand une date est choisie. Un premier essai qui pilotait `open` a été écarté : fermé, rc-picker ne retient plus le texte tapé. Sur écran tactile (`pointer: coarse`) : comportement d'origine et `inputReadOnly`. Entrée n'envoie jamais le formulaire (`entreeSansEnvoi`).
- `installerSaisieDate()` écoute aussi `pointerdown` et `mousedown` : un vrai clic retire le focus du champ dès l'appui, avant `click`.
- `saisieDate()` (propriétés à étaler) est retirée : remplacée par les composants.

## Dates et heures tapées retenues avant l'envoi (0.21.1)

- `saisieDate.ts` : `installerSaisieDate()`, appelée une fois dans `main.tsx` (et dans `test/setup.ts` pour les tests), écoute en capture `click` et `submit` sur le document ; quand un champ de date ou d'heure (rc-picker) a encore le focus et que l'événement vient d'ailleurs (ni le champ, ni son calendrier), elle envoie Entrée au champ (rc-picker retient tout de suite un texte valide ; la seule perte du focus ne le retient que deux images plus tard, après la lecture des valeurs) puis lui retire le focus. L'Entrée simulée n'envoie jamais un formulaire.
- `texteNonRetenu(id, valeur, format)` compare le texte affiché au moment du clic (gardé deux secondes) à la valeur retenue ; « Terminer la tâche » (`TachesDemande.tsx`, formulaire nommé `tache-heures`, champs `tache-heures_debut` et `tache-heures_fin`) refuse l'envoi quand ils diffèrent (« Date ou heure non retenue »).
