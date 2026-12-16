# Journal des versions

Version de l'application : **0.34.0** · Mis à jour le 16/12/2026

## 0.34.0 (16/12/2026)

« Voir comme » (DV-235, DV-236) : le responsable, le gestionnaire technique et le chef d'équipe voient l'écran d'une personne du rôle juste en dessous, en lecture seule. Migration `032_voir_comme` ; aucun outil MCP nouveau (277), E-17 à quarante-six routes ; aucune dépendance nouvelle. L'étape 27 passe en 0.35.0.

- Serveur (point 1) : hiérarchie `voit_comme` dans `config/roles.json` (Responsable → Gestionnaire technique → Chef d'équipe → Ouvrier) ; `services/vue.js` (personnes proposées : rôle juste en dessous, même entité, jamais soi-même ; chef : ouvriers de ses équipes actives) ; vue gardée sur la session (`vue_user_id`, `vue_role`, `vue_debut`) ; pendant la vue, identité de la personne vue et ce seul rôle, toute écriture refusée (403 `VUE_LECTURE_SEULE`) sauf la fin de la vue et la déconnexion, changement d'entité refusé ; seconde barrière dans la couche d'accès aux données (`lecture-seule.js`) ; vue arrêtée d'office quand elle n'est plus permise ; journal au nom de l'acteur réel (`vue.debut`, `vue.fin`, `vue.abandon`, `vue.consultation`) ; profil `voir_comme` et `vue` ; contrôle 5 de `recette.sh` (`032_voir_comme`, 43 colonnes).
- Interface (point 2) : « Voir comme… » dans le menu du compte (`VoirComme.tsx`) ; bandeau « Vous voyez l'écran de … (rôle), en lecture seule. — Revenir » sous l'en-tête ; pendant la vue, ni « Nouvelle demande » dans l'en-tête, ni « Signaler », ni cloche, ni nouveautés, ni visite guidée, menu du compte réduit à « Revenir à mon écran » et « Se déconnecter » ; rien gardé ni effacé sur l'appareil, aucune action gardée envoyée, préférences d'affichage à l'écran seulement ; libellés FR et NL du journal.
- Point 3 : espaces insécables à l'affichage des notes de version (guillemets, deux-points, point-virgule ; défaut mineur de la recette de la 0.33.1, `typo.ts`) ; note de version (trois lignes) ; aide (procédure « Voir l'écran d'un collègue du rôle en dessous » de l'accueil).
- Corrigé en route : le ménage des brouillons écrivait en base à la simple lecture du brouillon ; sauté pendant une vue (trouvé par la seconde barrière).
- Tests : `voir-comme.test.js` (13), `voir-comme.test.tsx` (6), `typo.test.tsx` (3), `notes-version.test.js` (1) ; parité MCP (46 routes hors MCP) ; dernière migration dans onze tests ; 18 preuves d'échec.

## 0.33.1 (15/12/2026)

Correctif de la recette de la 0.33.0 (DV-234), sans migration ni dépendance nouvelle ; aucun outil MCP nouveau (277), E-17 inchangé (quarante-trois routes).

- D1 : le bon de travail d'une demande tient sur une page, feedback et signature compris, pour une installation complète (consigne, plan, ajustement, écran et ordinateur, deux ouvriers, accès et clé) : les lignes à compléter à la main (deux au plus) et le cadre du feedback (62 pt, 44 au moins) cèdent la place avant tout saut de page (`services/bon-travail.js`). Corrigé en route : sur le bon néerlandais, la consigne de la tâche (écrite en français) était répétée sous « Instructies ».
- R1 : la liste « Configuration » de l'assistant de réservation n'est plus marquée « (optionnel) » ; règle `required`, l'`aria-required` posé par antd sur le cadre du Select retiré (`SelectObligatoire`).
- R2 : un ajustement de la disposition coche « Installation de la salle » dans l'assistant et ajoute le service `installation` côté serveur (règle 15 de `services/reservations.js`), comme les éléments à installer ; texte d'aide et FAQ.
- R3 : « Planifier » propose le jour de l'échéance d'une tâche (s'il n'est pas passé) ; les tâches datées du planning rendent `echeance` et `ouvriers_prevus`, et la carte d'une tâche planifiée garde « Prête pour » et les ouvriers prévus ; FAQ du planning.
- Note de version (trois lignes) ; tests : `installations.test.js` (2 nouveaux, 1 étendu), `notes-version.test.js` (1), `mise-en-place.test.tsx` (étendu), `pages.test.tsx` (1) ; 8 preuves d'échec. Corrigé en route : un test de `demandes.test.tsx` qui échouait quand la fenêtre « Terminer » s'ouvrait juste avant un changement de minute (heure préremplie de la minute d'avant acceptée).

## 0.33.0 (15/12/2026)

Version « démo » (DV-232, DV-233) : bon de travail aligné sur le bon 3P, vraies salles de démonstration, installation planifiée par le chef de service, ajustement de la disposition. Migration `031_demo` ; aucun outil MCP nouveau (277), deux outils enrichis (`create_tache`, `update_tache` : `lieu_enlevement`, `echeance`, `ouvriers_prevus` ; `create_reservation` : `ajustement`) ; E-17 à quarante-trois routes ; aucune dépendance nouvelle.

- Bon de travail (point 1) : un bon par demande, rubriques du bon 3P dans leur ordre (titre « BON DE TRAVAIL – catégorie mère – catégorie », demande, objet et commentaire avec la mise en place, demandeur et son service, déroulement du dossier, personnel et équipe avec une ligne par ouvrier et les heures prestées, instructions avec le lieu d'enlèvement du matériel, feedback et signature) ; une page avec le plan ; `GET /api/demandes/:id/bon` ; le bon d'une tâche est celui de sa demande, sauf pour un prestataire ; « Bons du jour » d'un ouvrier et « Tous les bons du jour » du service (`tous=1`) : un bon par demande ; lieu d'enlèvement du matériel d'une tâche.
- Salles (point 2) : `demo.js --salles` met en place les vraies salles de l'AC avec des plans fictifs (salle du conseil ou du Collège : U de 12, U de 24, théâtre, mariage fixe ; salle des fêtes : côté théâtre, côté bar, salle entière ; salle Opposition ; petite salle de l'accueil du 33) ; service « Écran et ordinateur (service informatique) » sans tâche pour les ouvriers, avis au demandeur ; écran et projecteur retirés des éléments à installer des salles de démonstration ; plans bilingues, sans porte ; R2 : fiche de la réservation en une colonne sur téléphone.
- Installation (point 3) : tâche sans jour ni heure, échéance « prête pour » (une heure avant le début, dans les heures de l'entité), deux ouvriers prévus, durée d'installation par configuration ; planning : étiquettes « Prête pour » et ouvriers prévus, second ouvrier dans « Planifier », avertissement après l'échéance ; avis `tache.installation_non_affectee` au service au début de la dernière journée ouvrée avant l'échéance.
- Ajustement (point 4) : tables, chaises, public au fond et position de l'écran à la réservation ; disposition fixe par configuration (mariage), 409 `RESERVATION_DISPOSITION_FIXE` ; rendu dans la fiche, la demande de logistique, la consigne de l'installation, « Ma journée » et le bon.
- Corrigés en route : R1 de la recette de la 0.32.0 (totaux du contrôle 5 de `recette.sh` tirés de la condition) ; test des réservations qui échouait le 15/12/2026 après 10:00 (date figée) ; `aria-required` de la liste « Configuration » de l'assistant de réservation ; `--mise-en-place` qui aurait ajouté des éléments aux salles de la démo.

## 0.32.0 (14/12/2026)

Étape 26 bis : mise en place des salles (DV-231). Migration `030_etape26bis` ; un outil MCP (277) ; E-17 à quarante-deux routes ; aucune dépendance nouvelle.

- Serveur : consigne FR et NL par configuration d'une salle (les deux ou aucune), plan de la disposition (image contrôlée comme une photo, un par configuration ; lecture par toute personne de l'entité, dépôt et retrait par qui gère les salles ; effacé avec sa configuration), éléments à installer proposés par la salle (liste `installation_salle`) et demandés à la réservation (le service « installation » s'ajoute) ; demande de logistique, tâche « Installation », fiche d'intervention et bon de travail PDF avec la disposition, la consigne, la liste et le plan ; routes `/api/salles/:id/plans/:configuration_id` ; `delete_plan_salle`.
- Interface : section « Mise en place » de la fiche d'une salle (plans), consignes et éléments dans la fiche de gestion ; assistant de réservation : consigne et plan de la configuration, cases « À installer » ; fiche de la réservation et « Ma journée » avec la mise en place ; assistant (une intention) ; aide (une procédure, deux questions, une capture FR et NL).
- Démonstration : salle des fêtes de l'AC, consignes, plans fictifs et éléments ; `demo.js --mise-en-place`.
- Corrigés en route : `aria-required` sur le cadre du Select « Configuration » (fiche d'une salle) ; à 320 px, image du plan et bouton « Confirmer la réservation » ; bon de travail sur une page.
- Contrôle 5 de `recette.sh` : `030_etape26bis`, 48 tables, 30 colonnes ; note de version (quatre lignes).

## 0.31.1 (14/12/2026)

Correctif de la recette de la 0.31.0 (DV-230), sans migration ni dépendance nouvelle

- R1 : tâches de logistique d'un prêt dans l'horaire de l'entité (`services/logistique-prets.js`, `placerAvant`, `placerApres`) : préparation dans la dernière plage ouvrée avant la remise, rangement dans la première après la fin ; jours non ouvrés sautés ; livraison et reprise à l'heure du prêt ; test du plan à dates fixes.
- R2 : services cochés et remarque dans le récapitulatif de la réservation (`AssistantReservation.tsx`).
- R3 : la fenêtre « Annuler la réservation » annonce le prêt joint et la demande de logistique (`ReservationsPage.tsx`, deux textes FR et NL).
- R4 : `pret_id` et `pret_numero` dans les mises hors service (`services/materiel.js`), affichés dans « Hors service » et sur la fiche de l'article (`MaterielPage.tsx`).
- Note de version (trois lignes) ; documentation (fiches fonctionnelles, architecture, exploitation, sécurité, MCP) ; 7 preuves d'échec.

## 0.31.0 (14/12/2026)

Étape 26 : logistique des prêts en tâches (MAT-04), retour article par article avec manque, dégât et barème (MAT-05), remise signée et bon de prêt PDF en FR ou NL (MAT-06, LNG-06) ; MAT-07 (facturation à un tiers) reporté à l'étape 45 avec l'accord de Thierry (DV-229)

- Point 1, logistique : migration `029_etape26` (`prets` refaite pour les états « remis » et « rendu », colonnes de la remise, du retour, du montant et des rappels ; `pret_lignes` : sortie, manquant, abîmé, montant ; tables `pret_unites`, `pret_signatures`, `pret_photos` ; barème des articles ; `materiel_hors_service.pret_id` ; `demandes.pret_id` unique) ; `services/logistique-prets.js` : demande « À qualifier » au nom du demandeur, à l'accord si le prêt commence dans les 14 jours, sinon par le contrôle des alertes ; tâches datées préparation, livraison, reprise, contrôle et rangement ; annulée avec le prêt ; `demandes.create` accepte l'option `pret`.
- Point 2, remise : `POST /api/prets/:id/remise` (de sept jours avant le début à la fin ; quantités sorties, unités, personne qui reçoit) ; prêt « remis », plus annulable ; signature à l'écran (`POST /api/prets/:id/signature`, image pour qui gère) ; bon de prêt PDF (`services/bon-pret.js`, `GET /api/prets/:id/bon`, FR ou NL, langue du demandeur par défaut) ; un prêt remis retient la quantité sortie, en retard jusqu'à maintenant ; rappel 24 heures avant la fin et avis de retard (`materiel.rappel_retour` disponible) ; vue « Sortis » et étiquette « En retard ».
- Point 3, retour : `POST /api/prets/:id/retour` (manquant et abîmé par article, ou état de chaque unité ; montant au barème de l'article ; manquant et abîmé hors service, liés au prêt ; demande de réparation facultative ; avis `pret.rendu`, variante « manques ») ; photos du retour (dix au plus) ; barème dans le catalogue (euros à l'écran, centimes en base) ; bon « de prêt et de retour » ; composant `SortieRetourPret.tsx` ; 3 outils MCP (276) ; E-17 à quarante routes ; 7 messages d'erreur FR et NL.
- Point 4 : note de version (quatre lignes) ; aide « Prêts » : trois procédures, deux questions, trois captures nouvelles et deux refaites (FR et NL) ; trois intentions de l'assistant ; `mobile:check` (fenêtres de remise et de retour, fiche d'un prêt rendu) ; documentation (architecture, exploitation, sécurité, MCP, fiche fonctionnelle et registre RGPD) ; barème de démonstration ; essai en conteneurs sur une 0.29.0 garnie.
- Trouvé en route et corrigé : catégorie de la logistique (un domaine au lieu d'une nature) ; message de quantité trompeur à la remise et au retour (codes `PRET_SORTIE` et `PRET_RETOUR`) ; plafond des photos qui parlait d'une tâche (`PRET_PHOTOS_PLAFOND`) ; libellé « Signature du responsable du local » repris des interventions (devenu « Signature », aide du champ propre aux prêts) ; colonne « État » cachée sous les actions dans « Prêts » (état placé à côté du numéro) ; boutons de remise et de retour absents de la liste sur téléphone ; valeurs du retour hors du volet à 320 px (libellé au-dessus de la valeur) ; « : » en trop dans le libellé du total.
- Trouvé à la demande de fusion (CodeQL, deux alertes « Type confusion through parameter tampering » sur `services/materiel.js`, code de la 0.30.0) : `debut` et `fin` de la disponibilité et du catalogue contrôlés comme textes dans `periodeRecue`, avant tout usage. Le service les refusait déjà (`momentRecu`, puis le calcul de l'heure), mais CodeQL ne suit pas un contrôle fait dans une autre fonction ; test d'un paramètre répété et d'un tableau d'une seule valeur ajouté à `materiel.test.js`. Les alertes restant ouvertes au second commit, contrôle ajouté aussi dans `decalerH`, au point signalé (proposition de CodeQL), avec un test qui échoue sans lui. Archive refaite au même numéro, commits sur la branche avant la fusion.
- Suites (Node 20.20.2) : voir `ETAT.md`, section 2 ; preuves d'échec : `docs/fr/SECURITE.md`, section 0.31.0 (27 retraits, cinq tests renforcés).

## 0.30.0 (11/12/2026)

Étape 25 : matériel prêtable (MAT-01), disponibilité calculée par le serveur (MAT-02), demande de prêt et arbitrage des quantités (MAT-03), hors service lié à la demande de réparation (MAT-08), matériel commandé avec une salle (MAT-09) ; module « materiel » rendu disponible, groupe « Matériel » de la recherche globale (ERG-04, M-15) ; remarques R1 à R3 de la recette de la 0.29.0 (DV-228)

- Point 0 (R1 à R3) : annulation d'une réservation par une fermeture ou la désactivation de la salle : le demandeur reçoit aussi le fichier `.ics` qui retire le rendez-vous, et le courriel dit la cause (modèles `reservation.annulee.fermeture` et `reservation.annulee.salle`) ; « Ajouter une fermeture » propose « Une salle » par défaut ; test de l'interface (`demandes.test.tsx`) qui échouait sous Node 22 selon la vitesse de la machine : il vise le message de l'action, pas celui d'un test précédent encore affiché.
- Point 1, catalogue : migration `028_etape25` (`materiel_articles`, `materiel_unites`, `materiel_hors_service`, `prets`, `pret_lignes` ; `sequences` et `resume_elements` refaites pour le type « pret ») ; `services/materiel.js`, `routes/materiel.js` (articles, unités, photo) ; permission `materiel:gerer` (responsable, gestionnaire des réservations) ; module « materiel » disponible ; écran `MaterielPage.tsx` (`/materiel`, menu Réservations) ; recherche globale.
- Point 2, disponibilité et hors service : quantité − hors service − pointe des prêts sur la période, temps de préparation et de retour compris ; calendrier de 14 jours ; mise hors service (quantité ou unité, demande de réparation liée ; fin avec la demande « Travaux terminés » ou « Clôturée », ou à la main) ; garde-fous : prêt accordé qui manquerait.
- Point 3, prêts : `services/prets.js`, `routes/prets.js` ; demande limitée au disponible (contrôle avant et dans la transaction) ; numéro par entité (`numerotation.pret_type`, « PR ») ; arbitrage article par article ; refus et annulation motivés ; quatre avis (`pret.*`) et six modèles de courriel ; écrans `PretsPage.tsx` (`/prets`) et `components/materiel/PretForm.tsx`.
- Point 4, matériel avec une salle et livraison : `create_reservation` accepte `materiel` ; prêt joint créé dans la transaction de la réservation, annulé avec elle ; assistant de réservation et fiche de la réservation ; 21 outils MCP (273) ; E-17 à trente-cinq routes ; 29 messages d'erreur FR et NL ; note de version (quatre lignes) ; fiches d'aide « Matériel » et « Prêts », cinq captures FR et NL ; deux intentions de l'assistant ; `mobile:check` (huit écrans) ; matériel de démonstration (`demo.js`, `demo.js --materiel`) ; `recette.sh` (contrôles 5 et 6) ; documentation, fiche fonctionnelle `materiel-prets.md` et registre RGPD.
- Trouvé au parcours `ci.yml` final : `notes-version.test.js` non mis à jour pour la note de la 0.30.0 (42 échecs) ; listes corrigées, test de la note 0.30.0 ajouté (module éteint compris).
- Suites (Node 20.20.2) : voir `ETAT.md`, section 2 ; preuves d'échec : `docs/fr/SECURITE.md`, section 0.30.0 (16 retraits).

## 0.29.0 (10/12/2026)

Étape 24 : services liés en demande au service technique (SAL-07), participants et invitations d'agenda (SAL-03, SAL-08, M365-06), fermetures (SAL-11), clés et badges (SAL-09), adresses d'agenda et d'écran à jeton (SAL-08, SAL-10, SEC-04) ; remarques R1 à R6 de la recette de la 0.28.0 (DV-226). Un seul « go » ; points découpés et enchaînés par Claude (DV-224, DV-227). Migration `027_etape24`. S'installe directement sur la 0.28.0 (DV-217).

- Point 0 (R1 à R6) : colonne « Actions » fixée à droite dans Salles et Réservations ; personnes et configuration de la recherche reprises par l'assistant de réservation ; « Annulable par le demandeur jusqu'au » pour qui gère ; « Annuler ces dates » pour une série ; en-tête du jour du planning à `--app-tint-primary` ; aide ouverte par `?fiche=` sur téléphone : défilement recalé tant que la mise en page bouge (1,5 s), arrêté si la personne fait défiler ; un test arrive par l'adresse.
- Point 1, logistique et fermetures : migration `027_etape24` (`demandes.reservation_id`, `salle_fermetures`, `reservation_participants`, `salle_jetons`, `salle_cles`, `cle_remises`) et liste `motif_fermeture_salle` ; `services/logistique-salles.js` (demande « À qualifier » au nom du demandeur, tâches datées avant et après, 14 jours au plus tôt, une par réservation, annulée avec la réservation) ; `services/fermetures-salles.js` (aperçu, fermeture qui annule les réservations touchées, levée) ; créneau fermé refusé dans la transaction ; semaine d'une salle avec fermetures et jours non ouvrés ; désactivation d'une salle qui annule ses réservations à venir ; motif d'annulation retiré du journal (`motif_donne`) ; cinq outils MCP.
- Point 2, invitations et adresses : `services/icalendar.js` (RFC 5545, Europe/Brussels), `services/invitations-salles.js` (participants, `.ics` joint à la confirmation et à l'invitation, fichier d'annulation), `GET /api/reservations/:id/ical` ; avis `reservation.invitation` ; `services/jetons-salles.js` (jetons de 192 bits, montrés une fois, hachés, révocables) et routes publiques `/api/affichage/:jeton` et `/api/affichage/:jeton/salle.ics` ; page `AffichageSallePage.tsx` ; participants dans l'assistant, « Ajouter à mon agenda », section « Agenda et affichage » ; trois outils MCP.
- Point 3, clés et badges : `services/cles-salles.js` (inventaire au numéro seul, remise pour une réservation, retour, retard signalé une fois par l'avis `cle.retard`), routes `/api/salles/cles` et `/api/salles/remises` (export hors MCP), écran `ClesPage.tsx` (`/cles`, menu Réservations), fenêtre `RemiseCle.tsx` ; neuf outils MCP (252) ; cloison étendue aux routes nouvelles.
- Point 4, livraison : version 0.29.0, note de version (module « salles ») ; seize messages d'erreur FR et NL ; fiche d'aide « Clés et badges », procédures « Fermer une salle » et « Abonner un agenda ou installer un écran », deux questions des réservations, quatre intentions de l'assistant ; trois captures FR et NL ; `mobile:check` étendu (fermetures, clés, remise) ; formulaires sans fausse marque « (optionnel) » ; colonne « Remis le » laissée à la fiche et à l'export pour que l'état se lise sans défiler ; documentation (architecture, sécurité, exploitation, MCP, fiche fonctionnelle et registre RGPD) ; essai d'installation directe et de retour arrière en conteneurs.

## 0.28.0 (10/12/2026)

Point 0 : avis haut sur `unzipper` fermé (E-50). Kit « menu, style et mode d'emploi » de Renaud Ziegler (E-62, DV-224) : style clair, menu à groupes repliables, « Trouver un écran », vue « Par thèmes » ou « Par parcours » gardée par personne, mode d'emploi à deux colonnes avec parcours pas à pas. Un seul « go » ; points découpés et enchaînés par Claude (DV-224, DV-225). Migration `026_menu_vue`. S'installe directement sur la 0.26.0, avec la 0.27.0 (DV-217).

- Point 0 (E-50) : `overrides` de `unzipper` vers `^0.12.4` dans `backend/package.json` ; verrou mis à jour (`unzipper` 0.12.5, `bluebird` 3.7.2, quatre paquets ajoutés, 89 retirés, tous atteints seulement par l'ancien `unzipper`) ; `npm audit --omit=dev --audit-level=high` : sortie 0 (six avis modérés, `glob` et `uuid`) ; classeur écrit par l'export puis relu (lecture complète et en flux) ; minimum gardé par `dependances.test.js`.
- Point 1, style (kit) : `styles/kit.css` (préfixe `app-`, variables `--app-*`) ; barre latérale claire ; élément choisi teinté de la couleur de l'institution (`couleurs.ts`, `teintes` ; variables posées par `settings.ts`) avec un contraste du texte d'au moins 4,5:1 en clair et en sombre ; en-têtes des tableaux et des onglets en gras ; repères des captures en `#c2410c` ; thème sombre gardé.
- Point 2, menu (kit) : catalogue des écrans `kit/kit-config.tsx` (22 écrans, groupes « Par thèmes », rangement « Par parcours » validé, mots voisins FR et NL) ; `kit/menuNav.tsx` (vues selon les droits, groupe vide retiré, écran hors rangement dans le dernier groupe, écran affiché par le plus long préfixe) ; `kit/SideMenu.tsx` (Accueil au premier niveau, un seul groupe ouvert, « Trouver un écran » avec Entrée et Échap, vue gardée dans le navigateur et sur la fiche) ; migration `026_menu_vue` (`users.ui_menu_view`, `CHECK`), `PUT /api/auth/preferences` et `/api/auth/me`, outil MCP `set_preferences_affichage` (235) ; tiroir sous 768 px, champ en 16 px ; visite guidée : première étape sur le menu.
- Point 3, mode d'emploi (kit) : `HelpPage.tsx` à deux colonnes (sommaire : recherche en liste de résultats, parcours pas à pas, fiches rangées comme le menu, questions générales, « Informations » : documents de référence, nouveautés, contact, RGPD, délais) ; élément ouvert dans l'adresse ; six parcours (`help/journeys.ts`) renvoyant à des procédures existantes ; « Où le trouver » dans les deux vues (`help/ou.ts`) et « Ouvrir l'écran » sur chaque fiche ; 24 fiches, FAQ locale et impression gardées ; deux procédures nouvelles (menu, parcours) ; textes de l'aide et de l'assistant qui parlaient des onglets ou de « Réglages du service » mis à jour ; toutes les captures refaites (69 par langue, trois nouvelles) sur une base de démonstration garnie.
- Point 4 : `mobile:check` (écran du menu `/planning#menu` : tiroir ou barre, recherche, vue « Par parcours », libellés coupés) ; défauts trouvés et corrigés : défilement de l'aide à l'arrivée, élément choisi hors de vue dans le sommaire, fiche restée sous le sommaire sur téléphone, recherche des documents perdue, Échap qui fermait le tiroir du menu, panneau de la visite hors de l'écran à 768 et 1280 px, pastille d'un repère hors de l'image, capture qui cliquait le mauvais « Affecter » ; note de version (deux lignes pour tous, une pour l'administrateur) ; documentation FR, NL, EN ; essai en conteneurs et livraison.
- Suites (Node 20.20.2) : voir `ETAT.md`, section 2 ; preuves d'échec : `docs/fr/SECURITE.md`, section 0.28.0 (11 retraits).
- Second commit avant la fusion : alerte CodeQL « Type confusion through parameter tampering » (quatre, code de la 0.27.0) : `services/salles.js` (`minutes`, `controlerCreneau`) et `services/reservations.js` (`decaler`, aperçu d'une série) refusent une heure ou une date qui n'est pas un texte au bon format (400 `VALIDATION`) ; par l'API, le schéma des routes refusait déjà un tableau ; test dans `salles.test.js` ; serveur 947/947.

## 0.27.0 (08/12/2026)

Étapes 22 et 23 : catalogue des salles, recherche et grille de la semaine (SAL-01, SAL-02, M-15), réservation en trois étapes, aucune double réservation, validation, annulation, bénéficiaire tiers (SAL-03, SAL-05, SAL-06, SAL-12, SAL-13), séries avec les dates en conflit avant de confirmer (SAL-04) ; remarques R1 à R3 de la recette de la 0.26.0 et contrôle 9 de `recette.sh` (DV-222). Migration `025_salles`, module `salles` rendu disponible, permission `salles:gerer`, quinze outils MCP (234), une route d'export de plus hors MCP (E-17, trente et une), E-50 étendu (avis haut sur `unzipper`), aucune dépendance nouvelle. Version intermédiaire (DV-215) : livrée en archive ; installée sur NIXUS et versée sur GitHub avec la 0.28.0, directement sur la 0.26.0 (DV-217). Quatre points avec un « go » chacun (DV-223).

- Point 0 (DV-222) : R1, « Mes notifications », l'API et le MCP ne proposent que les avis que les rôles de la personne peuvent recevoir (champ `pour` de dix avis de `config/notifications.json`, toutes ses entités réunies ; un autre avis : 409 `NOTIFICATION_INCONNUE` ; choix enregistrés gardés) ; R2, barre des actions groupées toujours en place au-dessus du tableau (« Aucune demande cochée », boutons grisés), rien ne se décale au premier clic ; R3, un seul nom pour l'état « externe » : « Confiée à une entreprise extérieure » / « Toevertrouwd aan een externe firma » ; `recette-api.js`, contrôle 9 : relecture du journal toutes les 0,5 s pendant 10 s au plus. Rejoués sur une instance locale : bon joint au courriel du prestataire (FR et NL, page par page : ni accès, ni code, ni motif interne ; défaut D1 trouvé et corrigé : heure d'impression « 7/12/26 » → `07/12/2026 à 18:53`), impression de deux listes dans le PDF de Chromium (défauts D2 à D4 trouvés et corrigés : barre des actions groupées imprimée, compteurs et filtres imprimés avec le tableau rejeté en page 2, trait gris à droite du tableau), alerte de garde hors des heures par le serveur en marche.
- Point 1 (étape 22) : migration `025_salles` (salles, capacités par configuration, équipements, horaires) ; une salle est un local actif de l'entité (nom et photo du Patrimoine), une par local ; listes de valeurs `configuration_salle` (5) et `equipement_salle` (8) ; permission `salles:gerer` (responsable, gestionnaire des réservations), lecture pour toute personne qui a un rôle dans l'entité ; module « Salles » rendu disponible ; recherche d'un créneau (ouverture, durée, prévenance, capacité, équipements, PMR) ; écran « Salles » (catalogue, recherche, fiche, grille de la semaine, liste d'une ligne par jour sur téléphone) et fiche de gestion ; sept routes et sept outils MCP.
- Point 2 (étape 23) : réservations (`services/reservations.js`) : règles de la salle, configuration et capacité, bénéficiaire interne ou tiers, aucune double réservation contrôlée dans la transaction sur l'occupation tampons compris (une réservation en attente bloque aussi ; `RESERVATION_CONFLIT` donne les heures, jamais qui), numéro `AC-RS-2026-00001`, confirmation immédiate ou validation par qui gère, refus avec motif, annulation jusqu'au délai de la salle ; services demandés cochés et gardés (tâches à l'étape 24, SAL-07) ; quatre avis (« à valider », « confirmée », « refusée », « annulée »), variable de courriel `{creneau}` ; bouton « Réserver » et assistant en trois étapes ; écran « Réservations » (« Mes réservations », « À valider (n) » et « Toutes » pour qui gère, export et impression) ; réservations dans la grille ; six routes et six outils MCP.
- Point 3 : séries (SAL-04) : « Répéter » chaque semaine ou chaque mois jusqu'à une date (366 jours et 52 dates au plus), dates sur le calendrier et l'heure murale de Bruxelles (passage à l'heure d'été et retour à l'heure d'hiver testés), un mois sans le jour sauté ; aperçu avant de confirmer, chaque date « Libre » ou en rouge avec sa raison (occupée, fermée, hors des règles) ; « Réserver ces N dates » n'enregistre que les dates possibles, dans une seule transaction, un seul avis à qui gère ; étiquette « Série » ; « Confirmer la série » et « Annuler la suite de la série » (un avis pour la série ; un refus se fait date par date) ; `POST /api/reservations/serie/apercu`, `POST /api/reservations/serie`, `apercu_serie_reservation`, `create_serie_reservation` ; « Mes réservations » à venir de la plus proche à la plus lointaine (défaut trouvé à l'écran, l'ordre était inversé) ; données de démonstration : les locaux « salle de réunion » et « classe » deviennent des salles (`demo.js`) ; note de version d'un module éteint : ligne `module` cachée (`notes-version.js`) ; aide (« Salles » : cinq procédures ; « Réservations » : quatre ; captures `salles-*` et `reservations-*`, FR et NL ; deux captures des demandes refaites pour R2 et R3), assistant (trois intentions, deux écrans permis), `mobile:check` (huit écrans), documentation FR, NL, EN et fiche fonctionnelle `docs/fonctionnel/salles-reservations.md`, note de version (trois lignes).
- Défauts trouvés au point 3 et corrigés : titre et boutons du volet d'une réservation et d'une salle écrasés ou hors de l'écran à 320 px (actions passées dans le corps du volet) ; choix « Mes réservations / À valider / Toutes » plus large que l'écran à 320 px en NL dans WebKit (vertical sur téléphone) ; liste des réservations plus large que l'écran sur tablette (930 à 1 049 px pour 768, vu par le passage complet de `mobile:check` ; le tableau défile dans son cadre, comme celui des salles) ; routes `salles` et `reservations` absentes de la vérification d'exhaustivité de `cloison.test.js` (ajoutées, avec leurs cas) ; contrôle 5 de `recette-api.js` resté à `024_etape21b` (`025_salles`, 32 tables) ; contrôle 9 de `recette-api.js` qui comptait toute connexion du compte des cinq dernières minutes, celle d'un passage précédent comprise (borné à la connexion du contrôle 7 ; testé par deux passages à la suite en conteneurs) ; une seule salle de démonstration dans l'AC (les classes comptent aussi).
- Essai d'installation directe sur la 0.26.0 en conteneurs : `recette.sh` 10/10 avant et après ; réservation, double réservation refusée, série, confirmation de la série, export et cloison au travers de nginx en HTTPS ; retour arrière vers la 0.26.0 sans restaurer : démarre, contrôle 5 seul en échec, une demande déposée et numérotée ; 0.27.0 reposée sans migration, 10/10.

## 0.26.0 (07/12/2026)

Étape 21 B : escalade (PRI-04), clôture automatique (CLO-02), actions groupées (GES-07), fiche fille (GES-10), matrice impact et urgence (PRI-05, M-08), modèles de demandes fréquentes (DEM-14, M-07), exports des autres listes et versions imprimables (IMP-03, M-16), tournée par bâtiment (PLA-08, M-09). Migration `024_etape21b`, permission `demandes:escalade`, neuf outils MCP (219), dix routes d'export de plus hors MCP (E-17, trente), E-50 étendu, aucune dépendance nouvelle. Part sur GitHub et NIXUS avec la 0.25.0 ; s'installe directement sur la 0.24.0 (DV-217). Cadence accélérée (DV-215), quatre points avec un « go » chacun.

- Point 0 : E-50 étendu (avis modéré GHSA-c6wh-w8c3-cv3g sur `glob` 7.2.3, même chaîne `exceljs`) ; escalade des demandes P1 et P2 non prises en charge à temps au responsable, une fois par échéance, P1 verrouillée, rattrapage sans avis à l'installation ; clôture automatique des travaux terminés après N jours (réglage de l'entité, 0 = jamais) ; actions groupées sur les demandes cochées (affecter, priorité, attente, clôture ; 50 au plus ; refus demande par demande).
- Point 1 : fiche fille (demande nouvelle au nom du demandeur de la mère, liée) ; impact et urgence à la qualification avec la matrice de neuf réglages de l'entité ; modèles de demandes fréquentes (onglet de Catégories et délais) et raccourcis de « Nouvelle demande » (modèles et demandes habituelles de la personne).
- Point 2 : exports Excel et CSV du patrimoine, des équipes, des ouvriers, des prestataires, des absences, du planning, du journal, des utilisateurs, des catégories et des services (mêmes droits et filtres que la liste ; motif des absences pour qui gère) ; « Imprimer » sur chaque liste (`OutilsListe.tsx`) ; tâches non planifiées regroupées par bâtiment et « Proposer une tournée » (`POST /api/planning/tournee`, `planifier_tournee`).
- Point 3 : aide (six fiches et le mode d'emploi ; captures nouvelles `demandes-entite-groupe`, `demandes-entite-fille`, `planning-tournee`, `referentiel-frequentes`, quinze refaites, FR et NL, sur une base de démonstration neuve), assistant (six intentions ; « imprimer » rejoint l'export), `mobile:check` (quatre écrans), documentation FR, NL, EN, note de version (quatre lignes), description du rôle responsable (escalade).
- Défauts trouvés au point 3 et corrigés : ligne cochée d'un tableau en gris foncé (vue sur une capture, `rowSelectedBg`) ; à l'impression, regardée en PDF par Chromium : numéros des demandes et noms des ouvriers effacés avec les boutons, dernière colonne coupée, marge du menu gardée, visite guidée imprimée (liens gardés, tableau à la largeur de la page, A4 paysage, visite masquée).
- Outil `mobile:check` : sur tablette et bureau, la case d'une demande était cherchée par son `input` caché (la ligne de mesure d'Ant Design en porte une copie, la cellule couvre l'`input`) : « clic impossible » à 768 et 1280 px ; l'outil clique le cadre de la case, rejoué sans défaut (8 appareils). Application inchangée : la case se coche à la souris.
- Test de l'assistant adapté : « imprimer », mot sans intention avant, a maintenant la sienne ; le test des fiches proposées cherche « règlement ».
- Essai d'installation directe sur la 0.24.0 en conteneurs : `recette.sh` 10/10 avant et après ; exports, tournée, actions groupées et fiche fille au travers de nginx ; retour arrière vers la 0.24.0 sans restaurer : démarre, contrôle 5 seul en échec ; 0.26.0 reposée sans migration, 10/10.

## 0.25.0 (04/12/2026)

Étape 21 A : bons de travail PDF (PLA-07), tâche confiée à un prestataire et envoi par courriel (EXT-01 à EXT-03), garde (PLA-09), préférences de notification et résumé quotidien (NOT-03, NOT-05), RGPD-11 ; défaut D1 de la recette de la 0.24.0 (DV-219). Migration `023_etape21a`, dépendance `pdfkit` 0.21.0, onze outils MCP (210), quatre routes de plus hors MCP (E-17, vingt) ; catalogue du cycle de vie à 53 passages. Livrée en archive ; installée sur NIXUS avec la 0.26.0, directement sur la 0.24.0 (DV-217, DV-220).

- Point 0 : D1 corrigé sans 0.24.1 (session rouverte sans réseau relue au retour sur l'application et toutes les 30 secondes, puis envoi de la file) ; « Vous pouvez dicter : touchez le micro du clavier. » au-dessus de 21 grands champs sur téléphone (`ZoneTexte.tsx`), FAQ « Comment dicter au lieu de taper ? ».
- Point 1 : option « Prestataire » de « Confier à » (exclusive, jamais par le chef d'équipe ; demande « Confiée à une entreprise extérieure » et retour ; tâche confiée terminée sans heures, hors planning et hors « Ma journée ») ; prestation (référence, coûts prévu et réel, rapports PDF, JPEG ou PNG, dix par tâche) ; « Envoyer au prestataire » (langue du prestataire, bon PDF version prestataire, photos cochées, message ; courriel en mode test, pièces jointes au journal des courriels) ; « Bon de travail (PDF) » de chaque tâche et « Bon du jour (PDF) » de chaque ouvrier (planning en vue jour, « Ma journée »), FR ou NL.
- Point 2 : « Mes notifications » (cloche et courriel par avis ; danger parti sans validation, danger d'une demande nouvelle et garde ne se désactivent pas) ; résumé quotidien après 07:00 dans le contrôle des alertes existant ; gardes sous le planning (31 jours au plus, sans chevauchement), alerte de garde hors des heures de service (danger à l'arrivée, qualification P1), bandeau de garde dans « Ma journée » ; nom et téléphone du demandeur transmis au prestataire seulement si la case est cochée (RGPD-11).
- Point 3 : aide (« Demandes de l'entité » : prestataire, envoi, bon ; « Planning » : gardes, bon du jour ; « Ma journée » : bon du jour, garde ; mode d'emploi : « Mes notifications » ; trois captures nouvelles en FR et NL), assistant (bon, prestataire, garde, préférences, dictée), messages d'erreur FR et NL de chaque code nouveau (test de garde-fou), `mobile:check` (fenêtres « Mes notifications » et « Envoyer au prestataire »), `recette-api.js` (contrôle 5 : `023_etape21a`, 23 tables), documentation, note de version (cinq lignes).
- Défaut trouvé à la relecture et corrigé : le dépôt d'un rapport de prestataire passait par la limite de 1 Mo de nginx (413 hors enveloppe pour un PDF de 2 Mo, constaté en conteneurs) ; ajouté au bloc à 11 Mo.
- Défaut trouvé par la suite complète de l'interface et corrigé : l'intention nouvelle de l'assistant « prestataire » prenait « ajouter un prestataire » à celle de la liste des prestataires (0.19.0) ; mots-clés resserrés (« au prestataire », « à un prestataire », « bon de commande »…), test étendu.
- Outil `mobile:check` : le parcours de WebKit s'arrêtait sur « Oui, c'est ici », couvert par la fenêtre « Nouveautés » (compte qui n'avait pas lu la note ; dans WebKit, une page tenue par le service worker échappe à la route de Playwright) ; le parcours pose aussi le drapeau de l'onglet lu par la page, et le message d'un toucher impossible nomme l'élément.
- Défaut de la capture « Mes notifications » : la fenêtre, plus haute que l'écran, laissait voir la page dessous ; `help:capture` agrandit la fenêtre du navigateur à la hauteur de la fenêtre.
- Essai d'installation directe sur la 0.24.0 en conteneurs : `recette.sh` 10/10 avant et après.

## 0.24.0 (03/12/2026)

Étape 20 : application installable (ERG-10), travail sans réseau de l'ouvrier (OUV-07), données de l'appareil limitées et effacées (SEC-06). Migration `022_etape20`, un outil MCP (199), une route de plus hors MCP (E-17, seize), manifeste hors enveloppe (E-61). Part sur GitHub et NIXUS avec la 0.23.0 ; s'installe directement sur la 0.22.1 (DV-217).

- Point 0 : passage 0.22.1 → 0.23.0 vérifié ; manifeste `GET /api/manifest.webmanifest` et icône `GET /api/icone/:taille` sans session ; dépôt de l'icône par l'administrateur (`POST /api/parametres/icone/:taille`, PNG exact, 512 Ko, sans métadonnées), retour à l'icône livrée (`DELETE /api/parametres/icone`, `reset_icone`) ; panneau « Icône de l'application » (Paramètres, Identité et affichage) ; service worker écrit à la main (`service-worker/sw.js`, liste des fichiers écrite à la construction par `construire.ts`) ; page « Hors connexion » ; bandeau « Pas de réseau » ; nginx : `/sw.js` et `/index.html` jamais gardés par le navigateur.
- Point 1 (SEC-06) : `horsLigne.ts` (IndexedDB) : session réduite, « Aujourd'hui » et « En retard », fiches des tâches ouvertes, paramètres publics ; effacement à la déconnexion, à la connexion d'une autre personne, au retrait du droit, au changement de jour ; sans réseau, seul « Ma journée » s'ouvre. Défaut existant corrigé : « 1 tâches en retard ».
- Point 2 (OUV-07) : file d'envoi (`fileEnvoi.ts`, `AEnvoyer.tsx`, `SynchroFile.tsx`) pour démarrer, pause, reprise, terminer, heures, attente, compte rendu, photo, signature, autre problème ; serveur : `X-Action-Id` (une action jouée une seule fois, réponse gardée 7 jours par personne) et `X-Fait-Le` (heure du geste, 72 h en arrière, jamais avant le début, la pause ou l'attente) ; avertissement à la déconnexion.
- Point 3 : aide (« Travailler sans réseau », « Mettre l'application sur l'écran d'accueil du téléphone », deux questions ; « Changer l'icône de l'application », capture `parametres-icone`), assistant (deux intentions), `mobile:check` (mode avion, bandeau « À envoyer »), `recette.sh` (contrôle 2b, contrôles 5 et 6 mis à jour) ; essai d'installation directe sur la 0.22.1 et de retour arrière en conteneurs ; défaut trouvé à l'essai et corrigé : après un retour arrière, l'interface 0.24.0 restait en cache sur l'appareil, d'où `service-worker/sw-retrait.js` ; défaut existant depuis la 0.21.5 trouvé par `mobile:check` (compte au nom long) et corrigé : en-tête plus large que l'écran de 17 px à 1280 px (29 px en NL), nom coupé à 160 px avec le nom complet en infobulle ; `mobile:check` : fenêtre « Nouveautés » retirée aussi dans une page tenue par le service worker (WebKit) ; `notes-version.test.js` aligné et test de la note.
- Alerte CodeQL « Incomplete string escaping » sur `frontend/src/test/installation.test.tsx` (demande de fusion #42) : version comparée comme texte, sans expression régulière construite ; test seul, application inchangée ; second commit sur la même branche, archive refaite.
- Note de version : cinq lignes (tous ; ouvrier deux ; service technique ; administrateur).
- Tests : serveur 834, interface 532 (+1).

## 0.23.0 (01/12/2026)

Étape 19 : ce que l'ouvrier note sur place et ce que voit le demandeur (OUV-04, OUV-05, OUV-08, OUV-09, OUV-10, SUI-07, SUI-08 ; DV-214 à DV-216). Migration `021_etape19`, quatre outils MCP (198), deux routes de plus hors MCP (E-17, quinze), deux réglages de l'entité, un avis ; aucune dépendance ni permission nouvelle. Livrée en archive seulement (cadence accélérée, E-60) : GitHub et NIXUS avec la 0.24.0.

- Point 0 : limite de nginx portée à 11 Mo pour le complément d'une demande, la pièce d'un message, la photo d'un lieu et la photo d'une tâche (bloc `location ~` avant `/api/`), pour que le refus d'un fichier trop lourd vienne de l'API ; E-58 et E-59 acceptés ; R5 confirmé.
- Compte rendu (OUV-04, CLO-01) : écrit ou dicté par l'intervenant (2 000 caractères), avec « Terminer » ou à part, le jour même après la fin ; corrigé par le service avant la clôture ; jamais au demandeur ; `PUT /api/taches/:id/compte-rendu`, `set_compte_rendu_tache`.
- Mise en attente (OUV-05) : motif de la liste « Motifs d'attente » en gros boutons, précision facultative (service seulement) ; la demande passe « En attente » avec le motif ; avis `tache.attente` au service ; « Reprendre le travail », « Lever l'attente » ; `POST /api/taches/:id/attente` et `/fin-attente`.
- Autre problème vu sur place (OUV-08) : « Signaler un autre problème » crée la demande de l'ouvrier au lieu de l'intervention (`POST /api/taches/:id/demande`, `signaler_depuis_tache`) ; réglage `demandes.terrain_qualifiee` ; origine lue par le service.
- Répartition par le chef d'équipe (OUV-10) : « Répartir » sur la fiche d'intervention et « Déplacer » dans le planning, pour les tâches de ses équipes seulement.
- Signature du responsable du local (OUV-09) : case « Signature exigée » des catégories ; « Terminer » ouvre d'abord « Faire signer » (nom, canevas natif, « Effacer ») ; image PNG contrôlée, une par tâche, figée après la fin ; lue par le service et l'intervenant, jamais par le demandeur ; `services/signatures-taches.js`, `SignatureTache.tsx`.
- Demandeur (SUI-07, SUI-08) : ligne « Intervenant » (nom de l'équipe, ou prénom selon le réglage `demandes.intervenant_montre`) ; seulement les photos « après ».
- Aide (« Ma journée » : cinq procédures, trois captures nouvelles ; « Demandes de l'entité », « Mes demandes », « Catégories et délais »), assistant (cinq intentions), visite de l'ouvrier, `mobile:check` (fenêtres « Mettre en attente » et « Faire signer »), `recette-api.js` (contrôle 5 : `021_etape19`), documentation FR, NL, EN, registre des données (`docs/fonctionnel/interventions.md`).
- Défaut trouvé à la relecture des captures et corrigé : compteur « 0 / 500 » posé sur le texte d'aide de trois fenêtres.
- Note de version : cinq lignes (tous ; ouvrier ; chef d'équipe ; service technique ; responsable).
- Tests : serveur 809, interface 466 (+1).

## 0.22.1 (01/12/2026)

Correctif de la recette de la 0.22.0 sur NIXUS (DV-213). Aucune migration, aucune dépendance, aucune permission, aucun réglage, aucun outil MCP nouveau

- D1 : la fiche d'intervention montre « Consignes du service » (consignes de la qualification, déjà rendues par `GET /api/taches/:id/intervention`), puis « Consignes pour cette tâche » (`MaJourneePage.tsx`, clés `journee.consignes.demande` et `journee.consignes.tache`).
- R1 : texte d'aide des rôles d'un document de référence reformulé (« Si aucun rôle n'est coché, … »).
- Visite guidée : ouverture automatique en attente tant qu'une fenêtre ou un volet d'Ant Design est ouvert ; interrompue sans être notée vue si l'un s'ouvre pendant la visite, puis relancée (`VisiteGuidee.tsx`, `fenetreOuverte`).
- Test `avis-taches.test.js` sans expression régulière construite (alerte CodeQL « Incomplete string escaping » de la demande de fusion de la 0.22.0, corrigée avant sa fusion).
- Note de version 0.22.1 : trois lignes (tous, ouvrier, service technique) ; `notes-version.test.js` aligné et test de la note.
- Aide « Ma journée », `docs/fonctionnel/interventions.md`, `docs/*/SECURITE.md` (section 0.22.1).
- Tests : serveur 777, interface 451 (+1).

## 0.22.0 (30/11/2026)

Étape 18 : interface des ouvriers (« Ma journée »), avec R4 et R5 du test orienté utilisateur, le rôle Lecteur (M-17), les avis à l'ouvrier (OUV-13, M-05), les documents de référence de l'aide (AID-01, M-06) et `GET /api/taches` (E-55) ; DV-208 à DV-212. Migrations `019_interventions` et `020_documents`, permission `documents:gerer`, quatorze outils MCP (194), aucune dépendance nouvelle.

- R4 (DV-208) : une demande « À qualifier » n'a son « échéance proche » qu'à mi-délai de prise en charge (`miDelai` de `services/avis.js`). R5 : plus d'avis « Qualifiée » ; un avis de suivi non lu est remplacé par le suivant sur la même demande ; courriels du suivi différés de cinq minutes en SMTP et remplacés (l'accusé de réception part toujours).
- Lecteur (M-17) : `demandes:entite` ajouté au rôle ; lecture seule des demandes de l'entité, de leurs tâches, de leur fil et de leur historique ; aucune écriture ; mentions réservées aux rôles qui traitent.
- Interventions (OUV-01 à OUV-03, E-55, DV-209) : `GET /api/taches` (vues jour, à venir, en retard, toutes ; portée ouvrier, chef d'équipe, service), `GET /api/taches/:id/intervention` (fiche sans fil ni note interne) ; l'intervenant démarre et termine, la demande suit par la table des passages ; le chef d'équipe agit pour son équipe, « pour » au journal.
- Pause, reprise et correction des heures (OUV-03, DV-210) : table `tache_pauses`, `en_pause`, `duree_travail_min` ; `PUT /api/taches/:id/heures`, l'intervenant le jour même (`HEURES_JOUR_MEME`), le service sans limite.
- Accès et clé (`lieux.acces`) et téléphone du profil (`users.telephone`, `PUT /api/auth/telephone`, « Mon téléphone ») (OUV-02, DV-210) ; jamais le texte ni le numéro au journal.
- Avis à l'ouvrier (OUV-13) : événement `tache.affectation` (confiée, modifiée, retirée, annulée), quatre modèles de courriel (vingt-deux), dix-neuf événements.
- Écran « Ma journée » (`MaJourneePage.tsx`, route `/ma-journee`) : onglets, cartes, fiche d'intervention, gros boutons (« Démarrer », « Pause », « Reprendre », « Terminer », « Je l'ai déjà faite »), « Corriger les heures », bouton de langue ; accueil de l'ouvrier ; « Accès et clé » dans Patrimoine.
- Photos avant et après (OUV-04, DV-211) : table `tache_photos`, réglage `pieces.photos_tache_max` (5), `services/photos-taches.js`, `PhotosTache.tsx` ; dépôt et fichier hors MCP (E-17).
- RGPD-05, RGPD-06 : `Permissions-Policy: geolocation=()` (API et nginx), aucun classement ni total des heures par ouvrier, garde-fous `rgpd-ouvrier.test.js`.
- Documents de référence (AID-01, standard 13.2) : migration `020_documents`, `services/documents.js`, `/api/documents`, onglet « Documents de référence » de l'aide (`DocumentsReference.tsx`), visibilité par rôle, fichiers FR, NL ou bilingues avec versions, retrait avec motif ; nginx 11 Mo sur le dépôt ; écarts E-58 et E-59.
- Aide (fiches « Ma journée », Accueil, Patrimoine, Mode d'emploi ; cinq captures nouvelles et une refaite par langue), visite guidée (profils ouvrier et lecteur), assistant (ma journée, documents, accès et clé, mon téléphone), `mobile:check` (compte `MOBILE_OUVRIER_USER`), `recette.sh` (contrôles 3, 5 et 6).
- Défauts trouvés et corrigés avant la livraison : « 0 » sous « Pause » (indicateur à 0 rendu par `&&`) ; onglet néerlandais « Achterstallig » et son compteur coupés à 320 px (« Te laat ») ; photo de l'endroit rendue par le serveur mais absente de la fiche d'intervention (`PhotoLieu.tsx` ajouté, DV-101) et rouge du bord d'une tâche en danger codé en dur (jeton `colorError` du thème, DV-67), trouvés à la relecture de la livraison.
- Note de version : cinq lignes (deux pour tous, ouvrier, service technique, responsable).
- Tests : serveur 776 (705 en 0.21.5 ; nouveaux : `interventions`, `pointage`, `avis-taches`, `photos-taches`, `rgpd-ouvrier`, `documents`, `lecteur`), interface 449 (421) ; preuves d'échec dans `docs/fr/SECURITE.md`, section 0.22.0.

## 0.21.5 (26/11/2026)

Retours du test orienté utilisateur sur la 0.21.4 (R1, R2, R6 ; `claude/TEST-UTILISATEUR-0.21.4.md`) et écarts de l'audit (E-56, E-57) et du gabarit (E-51, E-37), avant l'étape 18 (DV-192 à DV-203). Aucune migration, aucune dépendance, aucune permission, aucun réglage, aucun outil MCP nouveau.

- Contour rouge gardé (R1, recette de la 0.21.4) : `saisieDate.ts` garde l'ensemble des champs marqués (`estMarque`, `annoncerMarque`, `demarquer`, événement `gmao-saisie-marque`) ; `ChampDate.tsx`, crochet `useMarque` : `status="error"` et `aria-invalid` tenus par React, rendus après un nouveau rendu du champ, levés au changement de valeur ; `ChampDate`, `ChampHeure`, `ChampPeriode`.
- Lieu à confirmer (R2, DV-201) : `LieuPicker.tsx`, propriétés `confirme` et `onConfirmer` ; lieu proposé (profil, brouillon, dernière demande, changement d'entité) dans un cadre orange avec « Est-ce bien l'endroit du problème ? », « Oui, c'est ici » et « Changer de lieu » ; `NouvelleDemandePage.tsx` : « Envoyer » grisé avec « Confirmez le lieu » (`demande.manque.lieu_confirme`), demandes voisines après la confirmation ; un lieu choisi soi-même vaut confirmation.
- Demandes proches d'abord (R6, DV-202) : `services/demandes.js` (`voisines`) rend `proches` et, par demande, `meme_categorie` et `proche` (même local ou même catégorie), proches en tête ; `DemandesVoisines.tsx` : résumé des proches, cinq au plus puis « Voir les autres », reste du bâtiment replié (« Autres demandes du bâtiment (N) ») ; `list_demandes_voisines` décrit en FR et NL.
- Dernière activité (SUI-01, E-56) : `services/demandes.js` (`derniereActivite`) : plus récent du dépôt, d'un passage, d'un message hors note interne et d'un complément, calculé à la lecture, sans migration ; `derniere_activite` dans `GET /api/demandes` et `list_demandes` ; `DemandesPage.tsx` : colonne sur ordinateur, ligne sous la date de dépôt sur téléphone.
- Tablette et bureau (E-57) : `mobile-check/verifier-mobile.mjs`, appareils « Tablette 768 px » et « Bureau 1280 px » (Chromium, sans écran tactile, sans la règle des 16 px), filtre `MOBILE_LARGEURS` ; grilles qui défilent dans leur cadre (`.col-tableau`, `.planning-defile`) exclues du contrôle de débordement ; écran « visite et menu » sauté sur grand écran ; sur un écran sans toucher, l'écran de l'affectation ouvre le calendrier par son icône (règle de la 0.21.2), comme une personne au bureau.
- En-tête de 768 à 1199 px (D-0.21.5-1, DV-203) : `AppLayout.tsx` en mode compact sous 1200 px (point `xl`) : « Nouvelle demande », « Signaler » et « Aide » en icônes avec leur nom accessible et une infobulle (`HelpButton.tsx`, `iconeSeule`) ; mode, langue et thème dans le menu de la personne.
- Visite guidée sur tablette et bureau (D-0.21.5-2, DV-203) : `VisiteGuidee.tsx`, `placement()` : panneau aligné sur le bord de la cible qui le garde à 8 px des bords de l'écran ; téléphone inchangé.
- `ci.yml` (E-51, DV-196) : `permissions: contents: read` en tête ; `@playwright/test` ^1.61.1 (E-37, DV-197), version résolue inchangée (1.65.0).
- Test instable corrigé dans le test seul : `heures-taches.test.js` (une seule heure lue pour le début et la fin).
- Note de version : trois lignes pour tous. Aide : « Nouvelle demande », « Mes demandes », Accueil ; captures `demande-overview` et `mes-demandes-overview` refaites (FR, NL).
- Tests : `saisie-date.test.tsx` (trois), `demandes.test.tsx` (six pour le lieu, deux pour les proches, un pour la dernière activité ; quatorze adaptés à la confirmation), `voisines.test.js`, `messages.test.js`, `notes-version.test.js`.

## 0.21.4 (25/11/2026)

Correctif de la recette de la 0.21.3 sur NIXUS (contrôle 7, DV-183) et remarque R1, avant le test orienté utilisateur. Aucune migration, aucune dépendance, aucune permission, aucun réglage, aucun outil MCP nouveau.

- Date refusée puis champ quitté (contrôle 7) : une date ou une heure tapée et refusée par le champ, puis quittée par Tab, par un clic ailleurs ou parce que la fenêtre passait à l'arrière-plan, était remplacée en silence par l'ancienne valeur, et l'enregistrement envoyait celle-ci. `saisieDate.ts` : `installerSaisieDate()` écoute `focusin` et `focusout` ; à la sortie, un texte changé et revenu à sa valeur d'entrée 150 ms plus tard est un refus : champ marqué, événement `gmao-saisie-refusee`, blocage de `saisiesNonRetenues()` et de `texteNonRetenu()` tant que le champ garde la valeur remise. `ChampDate.tsx` : `marquerNonRetenu()`, `useAvisSaisieRefusee()` (appelé dans `AppLayout.tsx`) affiche « Date ou heure non retenue » dès la sortie.
- Faux refus trouvé en corrigeant : une date valable retapée moins de deux secondes après un clic, puis quittée par Tab, était refusée ; le texte gardé au dernier clic est oublié à l'entrée dans le champ.
- Note de version : une ligne pour tous ; la note de la 0.21.2 dit « icône du champ (à gauche depuis la 0.21.3) » (R1).
- Aide : Accueil, « Comment saisir une date ou une heure ? » (signalé dès la sortie du champ).
- Tests : `saisie-date.test.tsx` (quatre), `demandes.test.tsx` (affectation, date refusée puis sortie du champ), `notes-version.test.js` (note 0.21.4, R1).

## 0.21.3 (25/11/2026)

Correctif issu de l'audit du cahier des charges sur la 0.21.2 (`claude/AUDIT-CDC-0.21.2.md`, M-01 à M-04 ; DV-176, DV-179 à DV-182), avant le test orienté utilisateur et l'étape 18. Aucune migration, aucune dépendance, aucune permission, aucun réglage, aucun outil MCP nouveau.

- Cycle de vie (CYC-03, D-0.21.2-2, DV-181) : `config/cycle-de-vie.json`, deux passages `rouverte` → `terminee` et `en_attente` → `terminee` (`depuis` 0.21.3), soit 44 passages, ajoutés au démarrage par `seedTransitions` ; une demande rouverte ou en attente passe « Travaux terminés » avec sa dernière tâche, ou à la main une fois les tâches finies. `services/taches.js`, règle 6 bis : sur une demande « À qualifier », une tâche ne démarre ni ne se termine (409 `DEMANDE_A_QUALIFIER`) ; `TachesDemande.tsx` retire « Démarrer » et « Terminer » et affiche « Qualifiez d'abord la demande ».
- Notifications (DEM-06, NOT-01, DV-180) : événement `demande.nouvelle` (variantes `defaut` et `danger`, dix-huit événements) et modèles de courriel `demande.nouvelle` et `demande.nouvelle.danger` ; `services/avis.js`, règle 9 (`nouvelleAuService`) : au dépôt d'une demande arrivée « À qualifier » (dépôt direct, danger, encodage) et à sa validation par le chef, avis au service technique de l'entité (`demandes:traiter`), l'auteur excepté ; un danger en priorité absolue.
- Champs de date (D-0.21.2-1, DV-182) : `ChampDate.tsx` tient l'ouverture du composant ; Alt+Flèche bas rouvre le calendrier après Échap ; icône à gauche du champ (`prefix`) : à droite, la croix d'effacement prenait la place de l'icône au survol d'un champ rempli et un clic effaçait la date (défaut de la 0.21.2).
- Saisie non retenue (DV-176) : `saisieDate.ts`, `saisiesNonRetenues()` ; `ChampDate.tsx`, `useSaisieRetenue()`, appelé avant l'enregistrement de chaque formulaire qui a une date ou une heure (absences, nouvelle demande, affectation, qualification, horaire, congés et fermetures, simulateur, planning, services) : message « Date ou heure non retenue : rien n'est enregistré », champ marqué ; i18n `saisie.non_retenue`, `tache.qualifier_avant`.
- Aide : Accueil (saisie des dates, cloche), Demandes de l'entité (tâches, « Qualifiez d'abord la demande ») ; captures `planning-overview`, `planning-deplacer`, `equipes-indisponibilites`, `journal-overview` refaites en FR et en NL.
- Note de version : une ligne pour tous, deux pour le service technique.
- Tests : `taches.test.js` (fin des tâches depuis « Rouverte » et « En attente », tâche d'une demande à qualifier), `cycle.test.js`, `avis.test.js`, `notifications.test.js`, `notes-version.test.js` ; `saisie-date.test.tsx` (Alt+Flèche bas, icône à gauche, `saisiesNonRetenues`, inventaire des formulaires), `demandes.test.tsx` (bandeau, affectation refusée) ; documentation d'architecture FR, EN, NL (44 passages).
- Contrôle des téléphones : `mobile-check/verifier-mobile.mjs` prend, pour les écrans des tâches (« Terminer », « Affecter »), une demande qui n'est pas « À qualifier » (règle de DV-181).

## 0.21.2 (24/11/2026)

Correctif de la recette de la 0.21.1 sur NIXUS (DV-177), avant l'audit du cahier des charges. Aucune migration, aucune dépendance, aucune permission, aucun réglage, aucun outil MCP nouveau.

- Défaut constaté sur NIXUS, cause probable de l'anomalie du 23/11/2026 : sur PC, le calendrier d'Ant Design s'ouvrait au toucher d'un champ de date et recouvrait ce qui suit. Dans « Terminer la tâche », un clic sur « Fin du travail » tombait dans les heures du calendrier du début et changeait le début sans qu'on le voie (copie locale : 08:00 tapé, 12:00 retenu) ; la fin tapée n'allait nulle part ; un clic sur « Terminer » ne faisait rien.
- `components/ChampDate.tsx` (nouveau) : `ChampDate`, `ChampHeure`, `ChampPeriode` remplacent `DatePicker`, `TimePicker` et `RangePicker` dans tous les écrans (affectation, heures d'une tâche, absences, qualification, compléments, planning, services, horaire et congés, simulateur, journal). Sur PC : on tape la date ; le calendrier ne s'affiche que par l'icône à droite du champ (« Ouvrir le calendrier », « Choisir l'heure ») ou Alt+Flèche bas ; Échap le ferme sans fermer la fenêtre. Sur écran tactile : comportement d'origine. Entrée n'envoie jamais le formulaire. `saisieDate()` retirée.
- `saisieDate.ts` : second défaut trouvé en corrigeant, un vrai clic de souris retire le focus du champ dès l'appui, avant `click` ; la règle de la 0.21.1 ne jouait que pour les clics pilotés et le premier clic sur « Terminer » était refusé en silence. `installerSaisieDate()` écoute aussi `pointerdown` et `mousedown`.
- Aide : « Accueil », question « Comment saisir une date ou une heure ? » ; « Demandes de l'entité », « Date ou heure non retenue » cite l'icône du calendrier.
- Note de version : une ligne pour tous (calendrier par l'icône), une pour le service technique (« Terminer la tâche » en un clic).
- Tests : `saisie-date.test.ts` devient `saisie-date.test.tsx` (calendrier caché sur PC, affiché par l'icône et Alt+Flèche bas ; écran tactile ; appui de la souris ; inventaire : aucun `DatePicker`, `TimePicker` ni `RangePicker` direct) ; note 0.21.2 dans `notes-version.test.js`.

## 0.21.1 (24/11/2026)

Correctif de l'anomalie de la recette de la 0.21.0 (DV-173), en version séparée avant l'audit du cahier des charges (DV-174). Aucune migration, aucune dépendance, aucune permission, aucun réglage, aucun outil MCP nouveau.

- Anomalie reproduite sur la copie locale (Chromium et WebKit) : dans « Terminer la tâche », une heure tapée sans Entrée puis un envoi sans perte du focus enregistrait l'heure préremplie (maintenant) au lieu de l'heure affichée, sans erreur ; rc-picker ne retient le texte tapé qu'à Entrée ou deux images après la perte du focus.
- `saisieDate.ts` : `installerSaisieDate()` (appelée dans `main.tsx` et `test/setup.ts`) écoute en capture `click` et `submit` ; le champ de date ou d'heure actif reçoit Entrée puis perd le focus avant tout clic ou envoi venu d'ailleurs ; `texteNonRetenu()` compare le texte affiché au moment du clic à la valeur retenue.
- `TachesDemande.tsx` : formulaire `tache-heures` nommé (champs `tache-heures_debut`, `tache-heures_fin`), format commun `FORMAT_HEURES` ; un texte non retenu bloque l'envoi avec « Date ou heure non retenue » (`tache.heures.illisible`, FR et NL).
- Aide : « Demandes de l'entité », problème fréquent « Date ou heure non retenue ».
- Note de version : une ligne pour le service technique (`demandes:traiter`), une pour l'administrateur.
- Tests : serveur 697 (note 0.21.1), interface 394 (+1) : `demandes.test.tsx` (heure tapée sans Entrée envoyée telle qu'affichée ; texte non retenu bloqué), `saisie-date.test.ts` (règle commune, trois tests).

## 0.21.0 (20/11/2026)

Étape 17 : heures réelles des tâches, indisponibilités des ouvriers, planning semaine et jour, tâches non planifiées, conflits, date annoncée au demandeur (PLA-03 à PLA-06, SUI-03 ; DV-165 à DV-172), avec les remarques de la recette de la 0.20.0 (DV-164). Garde (PLA-09) reportée à l'étape 21 (DV-166). Migration `018_planning`. Aucune dépendance nouvelle. Permission nouvelle : `indisponibilites:gerer` (gestionnaire, responsable).

- Point 0 (DV-164, DV-168) : saisie des dates (`saisieDate.ts`) : calendrier seul sur écran tactile, date tapée au clavier sans envoi par Entrée (R1) ; « Modifier la qualification » dès que la demande est qualifiée ou planifiée (R3) ; journal : dates en jj/mm/aaaa et valeur vide « aucune » au féminin (R4). R2 : rôle de Renaud Ziegler voulu, rien à corriger.
- Heures réelles (R5, DV-169, `taches.js` règle 13) : « Démarrer » mis en avant et note le début ; « Terminer » note la fin ; une tâche à faire terminée demande ses heures (fenêtre « Terminer la tâche ») ; fin après début, jamais dans le futur (`TACHE_FIN_AVANT_DEBUT`, `TACHE_HEURE_FUTURE`, `TACHE_HEURES_REQUISES`, `TACHE_HEURES_INUTILES`) ; « Réalisée du … au … » sur la tâche.
- Indisponibilités (DV-170, `services/indisponibilites.js`, `/api/indisponibilites`) : du, au, journée ou demi-journée, motif congé / formation / autre ; chevauchement refusé ; motif au seul gestionnaire et responsable, jamais au journal ; section « Indisponibilités » de la fiche d'un ouvrier ; « Indisponible ce jour » dans les ouvriers proposés.
- Planning (DV-171, `services/planning.js`, `GET /api/planning`, écran `/planning`) : semaine ou jour, par ouvrier ou par équipe, charge du jour, absences sans cause, jours non travaillés grisés ; glisser-déposer et « Déplacer » par l'affectation existante ; tâches non planifiées au-dessus de la grille et « Planifier » ; conflits « Absent », « Jour non travaillé », « Trop chargé », jamais bloquants, rendus aussi par l'affectation (`conflits`).
- Date annoncée (DV-172, `taches.js` règle 14) : un changement de la date annoncée garde l'ancienne date et le jour du changement, s'inscrit au journal (`demande.date_prevue`) et prévient le demandeur, le bénéficiaire et les personnes qui suivent (avis `demande.date_prevue`, cloche et courriel, modèle livré, variable `{date_prevue}`) ; fiche du demandeur « Date modifiée le … (prévue auparavant le …) ».
- MCP : six outils (`list_indisponibilites`, `get_indisponibilite`, `create_indisponibilite`, `update_indisponibilite`, `delete_indisponibilite`, `get_planning`) ; 180 outils ; `change_etat_tache` reçoit `debut` et `fin`, `affecter_tache` rend `conflits`.
- Aide : fiche « Planning » (vue d'ensemble, deux procédures, deux questions, deux captures) ; procédure « Noter une absence d'un ouvrier » ; heures, conflits et absences dans « Demandes de l'entité » ; « Date modifiée » dans « Mes demandes » ; captures `planning-overview`, `planning-deplacer`, `equipes-indisponibilites` et deux refaites (FR et NL). Assistant : quatre intentions ; visite guidée : « Planning » cité.
- `mobile:check` : 66 écrans. `recette.sh` : contrôle 3 (capture du planning), contrôle 5 (`018_planning`, dix tables, cinq colonnes), contrôle 6 (planning et indisponibilités refusés sans session).
- Documentation : fiche fonctionnelle `docs/fonctionnel/taches-planning.md` (tâches de la 0.20.0 comprises, registre des traitements) ; sections 0.21.0 d'ARCHITECTURE, EXPLOITATION, MCP, SECURITE et APRES-DEPLOIEMENT (FR, NL, EN) ; trois `README`.
- Note de version : quatre lignes (tous ; `equipes:lire` ; `indisponibilites:gerer` ; `demandes:traiter`).
- Tests : serveur 696 (667), interface 389 (370) et un contrôle des captures ; preuves d'échec dans `docs/fr/SECURITE.md`.

## 0.20.0 (19/11/2026)

Étape 16 : tâches d'une demande, affectation, « Planifiée », suggestion d'affectation, filtres par équipe et par ouvrier (CYC-03, PLA-01, PLA-02, GES-02 ; DV-160 à DV-163), avec les quatre remarques de la recette de la 0.19.0 (DV-159). Migration `017_taches`. Aucune dépendance nouvelle, aucune permission nouvelle.

- Point 0 (DV-159) : le `Tour` d'Ant Design 5.29.3 pose, même sans masque, un calque transparent plein écran qui captait chaque toucher (menu inutilisable pendant la visite sur iPhone) : calque transparent aux touchers (`index.css`), visite fermée à l'ouverture du menu (`EVENEMENT_MENU`) ; cadre de 2 px à la couleur de l'institution, titre en 18 px gras ; compteur « à qualifier » de l'accueil pris de `COMPTEURS` (rouvertes comprises, comme le tableau de bord) ; journal : liste vide masquée (sauf l'horaire d'une équipe, « Avant » et « Après » qui disent « aucun »). `mobile:check` : écran « visite et menu ».
- Tâches (DV-160, `services/taches.js`, `/api/demandes/:id/taches`, `/api/taches`) : rang dans la demande, titre, consignes, corps de métier proposé par la demande, durée estimée ; à faire, en cours, terminée, annulée avec motif (`TACHE_MOTIF_REQUIS`) ; modifiables tant que la demande n'est pas « Travaux terminés » ni fermée (`TACHES_FIGEES`) ; effet sur la demande par la table des passages (`cycle.passageAuto`) : « En cours » au démarrage, « Travaux terminés » quand la dernière tâche ouverte se termine ; « Travaux terminés » à la main refusé avec une tâche ouverte (`TACHES_OUVERTES`) ; demande fermée : tâches ouvertes annulées.
- Affectation et « Planifiée » (DV-161, qui remplace DV-118 pour cet état) : une équipe active ou un à dix ouvriers, jamais les deux (`AFFECTATION_DOUBLE`, `OUVRIER_INVALIDE`, `EQUIPE_INVALIDE`) ; date (jamais passée si nouvelle, `DATE_PASSEE`), heure de début avec la date (`HEURE_SANS_DATE`), durée ; neuf passages nouveaux (42) : Qualifiée ↔ Planifiée par l'affectation seulement (`via affecter`), depuis Planifiée les passages de Qualifiée ; requalification et découpage permis depuis Planifiée ; `intervention_prevue_le` lu par le demandeur, sans nom d'ouvrier.
- Suggestion (DV-162, `GET /api/taches/:id/suggestions`) : ouvriers de l'entité triés par même corps de métier, disponibilité (horaire de l'équipe ou jour ouvré de l'entité, `echeances.jourOuvre`), charge du jour, nom ; filtre par compétence ; lecture seule.
- Filtres (DV-163) : `equipe_id` et `ouvrier_id` dans la liste du service, l'export, les vues enregistrées et `list_demandes`.
- Interface : `TachesDemande.tsx` (section « Tâches », formulaires, ouvriers proposés) ; listes « Équipe » et « Ouvrier » de Demandes de l'entité ; « Intervention prévue le » ; panneau du calendrier centré sous 480 px (défaut trouvé par `mobile:check` à 320 px).
- Journal d'audit : `tache.create`, `tache.update`, `tache.etat`, `tache.affecter` (ouvriers et équipe nommés à la lecture) ; `demande.transition` porte `auto` pour un passage déclenché par les tâches ; textes jamais au journal.
- MCP : sept outils (`list_taches_demande`, `create_tache`, `get_tache`, `update_tache`, `change_etat_tache`, `affecter_tache`, `suggerer_affectation_tache`) ; 174 outils ; plafond de 60 appels par minute testé (`mcp.test.js`).
- Aide : trois procédures, trois questions, captures `demandes-entite-filtre-equipe`, `demandes-entite-taches`, `demandes-entite-affecter` en FR et NL (39 par langue).
- `mobile:check` : 61 écrans. `recette.sh` : contrôle 3 (capture des tâches), contrôle 5 (`017_taches`, neuf tables, deux passages par l'affectation), contrôle 6 (tâches refusées sans session).
- Documentation : sections 0.20.0 d'ARCHITECTURE, EXPLOITATION, MCP, SECURITE et APRES-DEPLOIEMENT (FR, NL, EN).
- Note de version : quatre lignes (tous ; `demandes:traiter` deux fois ; `demandes:entite`).
- Tests : serveur 667 (637), interface 370 (359) et un contrôle des captures ; preuves d'échec dans `docs/fr/SECURITE.md`.

## 0.19.0 (18/11/2026)

Étape 15 : équipes, corps de métier, compétences, prestataires (ROL-05, REF-06, REF-07, GES-04, EXT-03 ; DV-153 à DV-157), avec les deux défauts de la recette de la 0.18.0 (DV-152). Migration `016_equipes_prestataires`. Aucune dépendance nouvelle. Permissions nouvelles : `equipes:lire`, `equipes:gerer`, `equipes:diriger`, `prestataires:lire`, `prestataires:gerer`, `interventions:realiser`.

- Point 0 (DV-152) : l'export Excel des tickets ne donne plus d'erreur 500 (`exports.js` ne met en forme la colonne « Description » que si la liste l'a) ; un test exporte chaque liste dans chaque format. Visite guidée sur téléphone : compteur « n / total » au lieu des points, libellés courts (« Précédent », « Suivant », « Terminer »), panneau à 12 px des bords sous 544 px, boutons sur une ligne. `mobile:check` mesure chaque étape de la visite, signale un écran renvoyé ailleurs faute de droit et accepte un filtre `MOBILE_ROUTES`.
- Corps de métier et compétences (DV-154) : listes de valeurs `corps_metier` (onze valeurs) et `competence` (onze : BA4, BA5, VCA, travail en hauteur, nacelle, chariot, permis C, soudure, tronçonneuse, phytolicence, secourisme), livrées à chaque entité, réglées par le responsable dans Listes de valeurs.
- Équipes (DV-155, `services/equipes.js`, `/api/equipes`, `/api/ouvriers`) : code unique dans l'entité, noms FR et NL, chef (rôle « Chef d'équipe », `CHEF_SANS_ROLE`), membres (« Ouvrier » ou « Chef d'équipe », `MEMBRE_SANS_ROLE`), horaire de l'entité ou propre, un créneau par jour du lundi au dimanche (`HORAIRE_INVALIDE`) ; désactivation avec motif et réactivation. Profil des ouvriers : corps de métier, compétences, équipes, filtre par équipe. L'horaire d'une équipe ne change pas le calcul des délais.
- Prestataires (DV-156, `services/prestataires.js`, `/api/prestataires`) : nom, numéro d'entreprise facultatif (dix chiffres, 0 ou 1 en tête, clé modulo 97, `NUMERO_ENTREPRISE_INVALIDE` ; unique dans l'entité, `PRESTATAIRE_EXISTE`), langue, corps de métier, référence du marché ou du contrat, contact ; recherche, filtre par corps de métier ; désactivation avec motif.
- Écran « Équipes et prestataires » (`EquipesPage.tsx`, `PrestatairesOnglet.tsx`), onglets Équipes, Ouvriers, Prestataires ; entrée du menu pour qui a `equipes:lire`.
- Corps de métier des catégories et des demandes (DV-157) : `categories.corps_metier_id` (une nature hérite de son domaine, `corps_metier_effectif_id`), corps livrés par `config/categories.json`, complétés par la migration pour les catégories livrées jamais modifiées ; `demandes.corps_metier_id` choisi à la qualification (proposé par la catégorie, gardé ou changé), jamais rendu au demandeur ; colonne « Corps de métier » de Catégories et délais en mode Complet.
- Défaut ancien corrigé : la fiche d'une catégorie débordait à 320 px (étiquette du circuit de validation sur une ligne).
- Journal d'audit : `equipe.create`, `equipe.update` (membres ajoutés et retirés, horaire avant et après), `equipe.deactivate`, `ouvrier.update`, `prestataire.*` ; chef, membres, corps de métier et compétences nommés à la lecture ; coordonnées du contact jamais au journal à la création.
- MCP : treize outils (`list_equipes`, `get_equipe`, `create_equipe`, `update_equipe`, `deactivate_equipe`, `list_ouvriers`, `get_ouvrier`, `update_ouvrier`, `list_prestataires`, `get_prestataire`, `create_prestataire`, `update_prestataire`, `deactivate_prestataire`) ; `qualifier_demande` et les outils des catégories portent le corps de métier ; 167 outils.
- Données de démonstration : deux ouvriers de plus par entité (25 comptes), deux équipes (Bâtiment ; Propreté du week-end, samedi et dimanche de 07:00 à 13:00), profils des ouvriers, deux prestataires fictifs sans numéro d'entreprise par entité ; `--retirer` les désactive.
- Aide : fiche « Équipes et prestataires », Listes de valeurs, Catégories et délais, Demandes de l'entité (qualification, corps de métier) ; question 14 corrigée ; trois intentions de l'assistant ; captures `equipes-overview`, `equipes-ouvriers`, `equipes-prestataires` (nouvelles), `listes-overview`, `referentiel-overview`, `demandes-entite-qualifier` refaites en FR et NL (36 par langue).
- `mobile:check` : huit écrans de plus (57). `recette.sh` : contrôle 3 (capture `equipes-overview` en néerlandais), contrôle 5 (`016_equipes_prestataires`, sept tables, corps de métier livrés), contrôle 6 (équipes, ouvriers et prestataires refusés sans session).
- Documentation : `docs/fonctionnel/equipes-prestataires.md` (registre RGPD) ; règles ajoutées à `referentiel-demandes.md` et `service-technique.md` ; sections 0.19.0 d'ARCHITECTURE, EXPLOITATION, MCP, SECURITE et APRES-DEPLOIEMENT (FR, NL, EN).
- Note de version : quatre lignes (tous ; `equipes:lire` ; `prestataires:lire` ; `demandes:qualifier`).
- Correctif avant la fusion (CodeQL, demande de fusion #20) : dans `equipes.test.js` et `lieux.test.js`, la requête SQL lue par le petit programme qui contrôle `demo.js` passe en argument du processus au lieu d'être recopiée dans le code exécuté (`JSON.stringify` inséré dans du code : « Improper code sanitization ») ; code de l'application inchangé.
- Tests : serveur 637 (605), interface 359 (349) et un contrôle des captures ; dix-neuf preuves d'échec dans `docs/fr/SECURITE.md`.

## 0.18.0 (18/11/2026)

Étape 14 : recherche globale (ERG-04), exports Excel et CSV (IMP-03), assistant (AID-02, AID-03), visite guidée (ERG-07), aide du lot, protocole de la recette d'usage chronométrée (REC-03, ERG-02) ; DV-147 à DV-151. Version de démonstration : la solution la plus simple dans le stack (DV-148). Aucune migration, aucune permission nouvelle, aucun réglage nouveau. Dépendance nouvelle : `exceljs` ^4.4.0 (stack, TEC-03 ; écart E-50 pour `uuid` 8.3.2 qu'elle apporte).

- Point 0 (DV-147) : `mobile:check` attend la fin du chargement réseau après chaque ouverture d'écran (`charge`, `ouvrir` de `parcours.mjs`) au lieu d'une seconde ouverture, qui faisait échouer WebKit par moments.
- Recherche globale (`RechercheGlobale.tsx`) : loupe dans l'en-tête de chaque écran, sous 360 px « Rechercher » en tête du menu ; 2 caractères au moins ; numéro même partiel, lieu ou mot de la description ; groupes Mes demandes, Demandes de l'entité (service technique) et Patrimoine, cinq résultats chacun ; Entrée ouvre le premier ; listes existantes interrogées avec les droits de la personne, aucune route nouvelle.
- Exports (`services/exports.js`, `GET /api/demandes/export`, `/api/demandes/a-valider/export`, `/api/tickets/export`, `BoutonExport.tsx`) : bouton « Exporter » sur Mes demandes, Demandes de l'entité, Demandes à valider et Tickets, filtres affichés repris ; Excel (titres en gras, ligne figée, filtre automatique) ou CSV (UTF-8 avec marque d'ordre, « ; », formules neutralisées) ; colonnes dans la langue de l'écran ; 5 000 lignes au plus (`EXPORT_TROP`) ; ligne `export.liste` au journal (liste, format, nombre de lignes, jamais le contenu), famille « Exports ». Trois routes binaires hors MCP (E-17, neuf routes).
- Assistant (`Chatbot.tsx`) : suivi des trois demandes ouvertes les plus récentes ou de la demande citée par son numéro, avec lien vers la fiche ; jusqu'à trois fiches du mode d'emploi proposées pour une question sans réponse prévue (étapes des procédures comprises) ; « Ouvrir l'écran » seulement vers un écran permis (`ACCES_ECRANS`) ; intentions export, recherche et visite guidée ; toujours sans modèle de langage ni appel sortant.
- Visite guidée (`VisiteGuidee.tsx`, `Tour` d'Ant Design) : à la première ouverture, après « Nouveautés » ; accueil, une étape par rôle, boutons de l'en-tête ; une fois par personne, jeu de profils et appareil ; « Revoir la visite guidée » dans l'Aide ; sans masque, 520 px au plus.
- Aide : Accueil (recherche), Mes demandes, Demandes de l'entité, Demandes à valider et Tickets (export), Mode d'emploi (assistant, visite guidée) ; trois questions nouvelles ; trente-trois captures par langue refaites sur une base de démonstration propre, dont trois nouvelles (`accueil-recherche`, `demandes-entite-export`, `help-assistant`) ; `help-capture` coupe la visite et montre l'assistant pour une capture marquée `assistant`.
- Recette d'usage : `docs/fr/RECETTE-USAGE.md` (protocole complet : O1 dépôt en moins de 60 s, O2 suivi en deux clics au plus, O3 sur téléphone, grille, consignes FR et NL, seuils proposés), résumés en `docs/nl` et `docs/en`.
- `mobile:check` : écrans de la recherche, de l'assistant et de la visite guidée (49 écrans) ; parcours : recherche puis fiche, export téléchargé, assistant puis fiche ; visite coupée dans le navigateur du contrôle (`gmao.visite.auto`).
- Documentation : `docs/fonctionnel/recherche-exports-assistant.md` ; sections 0.18.0 d'EXPLOITATION, ARCHITECTURE, MCP, SECURITE, ACCESSIBILITE et APRES-DEPLOIEMENT (FR, NL, EN) ; `recette.sh` contrôle 3 (capture `accueil-recherche` en néerlandais) ; `src/recette-api.js` contrôle 6 (trois exports refusés sans session).
- Note de version : quatre lignes pour tous (recherche, assistant, visite guidée, exports).
- Tests : serveur 605 (594), interface 349 (332) et un contrôle des captures ; preuves d'échec dans `docs/fr/SECURITE.md`.

## 0.17.0 (17/11/2026)

Étape 13 : notifications (NOT-01 à NOT-06, DEM-12), avec les remarques de la recette de la 0.16.1 (DV-137) ; DV-138 à DV-144. Migration `015_notifications`. Dépendance nouvelle : `nodemailer` 10.6.0 (écart E-48). Aucune permission nouvelle.

- Point 0 (DV-137) : la croix du volet pendant « Regrouper », « Découper », « Qualifier », un passage, « Valider et transmettre » ou « Refuser » ramène à la fiche (« Revenir à la fiche ») ; la fiche que lit le chef de service parle « du chef de service » (`ETATS_TIERS`, `demande.etat_tiers.*`, `demande.delai.validation.tiers`), le demandeur garde « votre chef de service ».
- Cloche (`notifications`, `config/notifications.json`, `services/notifications.js`, `/api/notifications`, `NotificationsCloche.tsx`) : seize événements en données, textes FR et NL composés à la lecture, aucun texte libre en base ; liste de l'entité active, compteur des autres entités ; marquer lue, tout marquer lu ; autre entité 403, autre personne 404 ; événement d'un module éteint caché ; conservation 90 jours (lues) et 365 jours (non lues). Sur téléphone, le choix de l'entité d'une personne de deux entités passe en tête du menu.
- Courriel (`courriels`, `services/courriel.js`, `/api/settings/courriel`, `/api/courriels`, Paramètres › Courriel) : mode test livré (rien ne part, courriels lisibles par l'administrateur, DV-140) ou SMTP (`SMTP_INCOMPLET`, mot de passe chiffré) ; courriel d'essai ; file traitée par l'API, trois essais espacés, échec gardé ; conservation 90 jours ; `nodemailer` sans accès aux fichiers ni aux adresses web.
- Modèles de courriel (`modeles_courriel`, `config/modeles-courriel.json`, `services/modeles-courriel.js`, `/api/modeles-courriel`, `ModelesCourriel.tsx`) : quinze modèles FR et NL, variables contrôlées (`MODELE_VARIABLE`), `{numero}` exigé (`MODELE_SANS_NUMERO`), aperçu, retour au texte livré ; langue du destinataire (LNG-05).
- Avis (`services/avis.js`, appelé par `demandes`, `cycle`, `messages` et `tickets`) : accusé de dépôt (lu dans la cloche, envoyé par courriel, DEM-12), demande à valider, danger parti sans le chef, validée, refusée, changements d'état, demande pour un bénéficiaire, message du fil, note interne aux seuls collègues mentionnés, ticket créé et réponse ; jamais d'avis de sa propre action (sauf l'accusé) ; adresse `.invalid` jamais envoyée en SMTP (DV-142).
- Alertes d'échéance (`demande_alertes`) : toutes les 15 minutes, échéance proche et retard, à la personne qui a qualifié, sinon au service technique de l'entité (DV-143) ; une alerte par échéance ; retards déjà là notés sans avis au passage en 0.17.0 (`rattraper`).
- MCP : seize outils (six notifications, cinq courriel, cinq modèles) ; `handleRpc` accepte un outil asynchrone.
- `mobile:check` : cloche ouverte (service technique, chef de service), fiche d'un modèle de courriel (administrateur) : 45 écrans ; parcours : le chef puis l'agent ouvrent la demande depuis la cloche.
- Aide : Paramètres (courriel, modèles), Accueil (« À quoi sert la cloche ? »), Mes demandes (avancement) ; documentation : `docs/fonctionnel/notifications.md`, sections 0.17.0 d'EXPLOITATION, ARCHITECTURE, MCP, SECURITE et APRES-DEPLOIEMENT ; `recette.sh` contrôle 5 : `015_notifications` et ses quatre tables.
- Note de version : deux lignes pour tous, une pour le chef de service, une pour le service technique, une pour l'administrateur.
- Correctif avant la fusion (travail `tests` de GitHub, demande #18) : le choix de l'entité de « Services et valideurs », encore vide pendant le chargement, portait un nom sans rôle (`aria-prohibited-attr` d'axe, vu seulement sur la machine plus lente de GitHub) ; `role="radiogroup"` ajouté, test qui retient le chargement des entités.
- Tests : serveur 594 (544), interface 332 (320) et un contrôle des captures ; preuves d'échec dans `docs/fr/SECURITE.md`.

## 0.16.1 (16/11/2026)

Correctif de la recette de la 0.16.0 (DV-134) : remarques R1 à R5, avec un défaut bloquant pour le chef de service (R5) ; un danger ne passe pas par le chef de service (DV-135) ; contrôle des téléphones sur le moteur WebKit, avec des parcours complets (DV-136). Aucune migration, aucune dépendance nouvelle, aucune permission nouvelle.

- R5 : le chef de service ouvre les photos et documents joints aux demandes qu'il valide (`pieces.charger()` admet le valideur ; règle unique `valideurDe` dans `services/services.js`, appelée par `services/demandes.js`, `services/cycle.js` et `services/pieces.js`). Refusés : chef d'un autre service, chef de l'autre entité, suppléant hors période, pièce d'une note interne.
- R1 : écran de confirmation d'une demande « En validation » : accord du chef de service annoncé (avec le service), sans délai indicatif ni « Le service technique l'a reçue » ; à l'encodage, accord du chef de la personne.
- R4 : journal, « Demande regroupée avec une autre » : état de départ traduit (`CODES_ACTION`), numéro de la principale masqué quand la principale est nommée (`REDONDANTS`), libellé « Demande principale ».
- R2 : fil vide d'une demande fermée : « Aucun message. » ; l'invitation à écrire seulement à qui peut écrire.
- R3 : « Numéro de la demande : » à l'encodage par le service technique.
- Danger : une demande « Danger pour les personnes ou les biens » d'une catégorie à valider arrive « À qualifier » en P1, journal `validation: danger` (« Sautée pour danger ») ; FAQ de « Mes demandes » à jour.
- `mobile:check` : WebKit (Safari et Edge sur iPhone) à 320 et 390 px en plus de Chromium (`MOBILE_MOTEURS`), images qui ne s'affichent pas, attente de la fin des animations, clic impossible signalé au lieu d'arrêter le contrôle, fenêtre « Nouveautés » retirée dans le navigateur du contrôle sans rien marquer lu ; parcours complets au doigt (`MOBILE_PARCOURS=1`, `mobile-check/parcours.mjs`, compte `MOBILE_AGENT_USER`), refusés hors d'une copie locale ; `MOBILE_ECRANS=0`.
- Note de version : une ligne pour tous (danger), une pour le chef de service (pièces jointes).
- Tests : serveur 544 (541), interface 320 (314) et un contrôle des captures ; preuves d'échec dans `docs/fr/SECURITE.md`.

## 0.16.0 (10/11/2026)

Étapes 11 et 12 regroupées (DV-121) : validation par le chef de service, services et valideurs, création par le gestionnaire, regroupement, découpage, vue en colonnes par état (DEM-15, ROL-04, GES-03, GES-05, GES-06 ; DV-128 à DV-132 ; fin de E-22), avec les remarques R1 et R2 de la recette de la 0.15.0 (DV-127). Migration `014_validation`. Aucune dépendance nouvelle ; permissions nouvelles `demandes:valider` (rôle « Valideur ») et `services:gerer` (administrateur).

- R1 : `audit.detail.interne` dit « Note interne » / « Interne nota » comme les écrans.
- R2 : un message prend la langue de l'écran ; un modèle inséré donne la langue de la demande ; le service voit et corrige « Langue du message » (`FilMessages.tsx`, `services/messages.js`, MCP).
- Services (`services`, `services/services.js`, `/api/services`, écran « Services et valideurs ») : code unique dans l'entité, noms FR et NL, chef (`valideur_id`) et suppléant pour une période, avec le rôle « Valideur » dans l'entité (`VALIDEUR_SANS_ROLE`, `SUPPLEANT_PERIODE`, `SUPPLEANT_EGAL_VALIDEUR`, `SERVICE_CODE_EXISTE`) ; désactivation avec motif ; `users.service_id` réglé dans Utilisateurs et rôles (`SERVICE_AUTRE_ENTITE`, `SERVICE_INCONNU`).
- Circuit au dépôt : catégorie « à valider » → « En validation » chez le chef du service du demandeur (`demandes.service_id`) ; sans service ni chef actif, ou demandeur chef de son service : « À qualifier », journal `validation` `sans_valideur` ou `auteur_valideur`. Passages du valideur (`en_validation` → `a_qualifier`, → `refusee_validation` avec motif), délais recalculés depuis la validation ; « En validation » hors retard ; annulation par le demandeur. « Demandes à valider (n) » au menu et à l'accueil, écran `/a-valider` ; `GET /api/demandes/a-valider`.
- Encodage par le service (`POST /api/demandes` avec `demandeur_id` et `canal`, `ENCODAGE_INCOMPLET`, `DEMANDEUR_HORS_ENTITE`) : écran `/demandes/encoder`, bloc « Demande reçue » ; fiche « Reçue par … », encodée par … (service).
- Regroupement (`services/fusion.js`, `POST /api/demandes/:id/fusionner`, `demandes.fusionnee_dans`) : quatre passages vers `fusionnee` (`via` `fusionner`), route des passages fermée (`TRANSITION_PAR_ROUTE`) ; personnes qui suivent, demandeur et bénéficiaire reportés sur la principale (`FUSION_ELLE_MEME`, `FUSION_PRINCIPALE_FERMEE`) ; « Demandes regroupées ici ».
- Découpage (`services/decoupage.js`, `POST /api/demandes/:id/decouper`, `demandes.issue_de`) : une à cinq demandes nouvelles, tout ou rien, numéros sans trou, délais depuis la réception de l'origine (`DECOUPAGE_ETAT`) ; « Demandes issues de celle-ci ».
- Colonnes par état (`VueColonnes.tsx`, `?affichage=colonnes`) : six colonnes, glisser-déposer natif sur grand écran, « Déplacer » partout, seuls les états permis ; la fiche s'ouvre sur le passage, rien sans confirmation ; une colonne à la fois sur téléphone.
- Catalogue des passages : champ `depuis` ; 33 passages livrés.
- Journal d'audit : `service.*`, `demande.fusion`, `demande.decoupage`, `validation` et `encodee_par` au dépôt ; service, personnes et demandes nommés à l'affichage ; jamais de texte libre.
- MCP : huit outils (`list_demandes_a_valider`, `list_services`, `get_service`, `create_service`, `update_service`, `deactivate_service`, `fusionner_demande` et `decouper_demande` en deux appels) ; `create_demande`, `get_demande`, `update_user`, `list_users` enrichis.
- Données de démonstration : un service « <ENTITÉ>-DEMO » par entité (chef `valideur.<entité>`, membre `agent.<entité>`).
- Téléphones : boutons d'action qui passent à la ligne (« Samenvoegen… » débordait de 3 px à 320 px NL) ; `mobile:check` couvre l'encodage, les colonnes, « Déplacer », le regroupement et le découpage, avec deux comptes facultatifs (chef de service, administrateur) et une connexion par compte (41 écrans).
- Aide : fiches « Demandes à valider », « Services et valideurs », « Encoder une demande reçue » ; procédures colonnes, regrouper, découper, encoder ; trois questions dans Mes demandes ; sept captures nouvelles par langue (30), dont deux avec le compte du chef de service (`HELP_USER_VALIDEUR`) ; six intentions de l'assistant ; texte du circuit de validation à jour dans Catégories et délais ; note de version (deux lignes pour tous, une pour le chef de service, une pour le service technique, une pour l'administrateur).
- `recette.sh`, contrôle 5 : migration `014_validation`, table des services, passages du valideur.
- Tests : serveur 541 (513 en 0.15.0 ; `validation.test.js` : 13, `encodage.test.js` : 5, `fusion.test.js` : 3, `decoupage.test.js` : 3), interface 314 (281) et un contrôle des captures ; preuves d'échec dans `docs/fr/SECURITE.md` (un trou trouvé et comblé à la livraison : valideur d'un autre service).

## 0.15.0 (09/11/2026)

Étape 10 : fil de messages, notes internes avec mention, modèles de réponse, abonnement (SUI-04, SUI-09, GES-08, GES-09, SEC-02 ; DV-123 à DV-126), avec les remarques R1 à R3 de la recette de la 0.14.0 (DV-122). Migration `013_messages`. Aucune dépendance nouvelle, aucune permission nouvelle.

- R1 : au retour sur l'onglet (`focus`, `visibilitychange`), `AuthContext` relit le profil ; une autre personne connectée entre-temps ramène à l'accueil, une session finie à la connexion (`session.test.tsx`).
- R2 : explication du délai de réouverture et « ? » du texte GRC sans numéro d'étape ; aucun « étape N » ni « stap N » dans les réglages, les fiches d'aide, les « ? », les textes et l'assistant (tests).
- R3 : plus de délai annoncé sur une demande fermée (fiche, carte sur téléphone, « Sans objet » dans le tableau) ; formulaire de réouverture : « Après le {date}, faites une nouvelle demande. ».
- Nombre de passages du cycle de vie (26) corrigé dans les notes de la 0.14.0 et la documentation ; `cycle.test.js` compare les nombres cités au catalogue.
- Fil de messages (`demande_messages`, `services/messages.js`) : lu par le demandeur, le bénéficiaire et le service (`demandes:entite`), écrit par le demandeur, le bénéficiaire et `demandes:traiter`, sur une demande ouverte seulement (`DEMANDE_FERMEE`) ; texte de 4 000 caractères au plus, ou photos et PDF seuls ; nom des agents caché au demandeur ; qui suit seulement ne lit pas le fil ; aucun message modifié ni effacé.
- Pièces d'un message (`pieces_jointes.message_id`, `attente_message`) : déposées avant l'envoi, lues par leur auteur seul jusqu'à l'envoi, rattachées au message, plafond par message (`PIECES_PLAFOND_MESSAGE`), purge après 30 jours si jamais envoyées ; route de dépôt hors MCP (E-17, six routes).
- Non lu (`demande_messages_lus`) : repère « Nouveaux messages », étiquette « n nouveaux messages » dans « Mes demandes », la liste du service et l'accueil (« n demandes ont un nouveau message ») ; filtre `messages=non_lus` ; compteur « Messages à lire ».
- Notes internes avec mention (`demande_mentions`) : « Note interne au service », jamais rendue au demandeur ni à son MCP ; « Prévenir un collègue » (1 à 10 collègues du service, `MENTION_INTERNE`, `MENTION_INVALIDE`) ; « Vous êtes mentionné », compteur « Notes où vous êtes mentionné » et filtre `mentions=a_voir`.
- Modèles de réponse (`modeles_reponse`, `config/modeles-reponse.json`, `/api/modeles-reponse`) : onglet « Modèles de réponse » de Catégories et délais, écrit par le responsable, lu par le gestionnaire ; titre et texte FR et NL ; variables `{numero}`, `{lieu}`, `{etat}`, `{prenom}` (`MODELE_VARIABLE` sinon) ; quatre modèles livrés par entité ; « Insérer un modèle » dans la langue de la demande.
- Abonnement (`demande_suiveurs.source`) : « Suivre cette demande » sans remarque (`REMARQUE_ABONNEMENT`), « Ne plus suivre » avec confirmation, remarque d'un « Moi aussi » effacée (`PAS_SUIVIE` sinon) ; source dans la liste des personnes qui suivent.
- Journal d'audit : `demande.message` (numéro, message, `interne`, longueur, pièces, mentions), `demande.suivre` avec la source, `demande.ne_plus_suivre`, `modele_reponse.*` ; jamais de texte libre.
- MCP : onze outils (`list_messages_demande`, `add_message_demande`, `mark_messages_lus`, `list_mentionnables_demande`, `list_pieces_message`, `list_modeles_reponse`, `get_modele_reponse`, `create_modele_reponse`, `update_modele_reponse`, `deactivate_modele_reponse` et `ne_plus_suivre_demande` en deux appels).
- Téléphones : étiquettes d'une bulle qui passent à la ligne (une mention longue débordait de 3 px à 360 px) ; `mobile:check` ouvre le fil le plus garni, mesure aussi le volet en « Note interne » et signale un contenu plus large que sa bulle (28 écrans).
- Aide : fiches Mes demandes, Demandes de l'entité et Catégories et délais complétées ; trois captures nouvelles par langue (23) ; quatre intentions de l'assistant ; note de version (deux lignes pour tous, une pour qui traite les demandes, une pour le responsable).
- `recette.sh`, contrôle 5 : migration `013_messages`, tables du fil, modèles livrés dans chaque entité.
- Tests : serveur 513 (473 en 0.14.0 ; `messages.test.js` : 19, `modeles-reponse.test.js` : 4), interface 281 (262) et un contrôle des captures ; preuves d'échec dans `docs/fr/SECURITE.md`.

## 0.14.0 (08/11/2026)

Étape 9 : cycle de vie des demandes (CYC-01, CYC-02, CYC-04, CYC-05, SUI-02, SUI-05, SUI-06, CLO-01, GES-01, PRI-03 ; DV-117 à DV-120). Migration `012_cycle_de_vie`. Aucune dépendance nouvelle.

- `recette.sh` (DV-117) : mot de passe de démonstration saisi de façon visible (`read -r -p`), ligne effacée à Entrée, « Mot de passe reçu : N caractère(s) » ; un refus du contrôle 7 dit « mot de passe refusé, vérifiez la saisie (N caractère(s) reçu(s)) », « trop d'essais », « connexion par mot de passe fermée » ou « adresse ou mot de passe mal formé » au lieu d'un code HTTP ; le contrôle 5 lit `012_cycle_de_vie`.
- Passages d'un état à l'autre en données (`backend/config/cycle-de-vie.json` : 15 états, 26 passages ; table `demande_transitions`) ; tout passage absent est refusé ; un passage désactivé n'est jamais réactivé. Permission nouvelle `demandes:traiter` (gestionnaire, responsable). Le gestionnaire démarre, met en attente avec un motif, reprend, termine, clôture avec la cause de la panne et un compte rendu interne, refuse avec un motif, annule ; « Planifiée » et « Confiée à un prestataire » restent fermés (DV-118) ; la qualification reste la seule voie vers « Qualifiée ».
- Historique de chaque passage (`demande_historique` : auteur, canal, motif, commentaire public ou interne), rempli par la migration pour les demandes déjà en base ; volet de la fiche du service avec ses boutons d'action, son formulaire et l'historique.
- Suspension du délai (DV-119) : une attente pour un motif coché dans Réglages de l'entité (par défaut « Réponse du demandeur attendue », « Accès impossible ») suspend le délai, dit « Délai suspendu » ; à la sortie, l'échéance de fin est repoussée du temps suspendu (ouvrable, calendaire pour P1).
- Tableau de bord : six compteurs, dont « En attente depuis plus de N jours ouvrés » (réglage `demandes.attente_jours`, 5) et « À clôturer (travaux terminés) » ; une demande rouverte compte dans « À qualifier » ; filtre « Durée de l'attente » de la liste du service.
- Demandeur et bénéficiaire (E-21 fermé) : ligne du temps sur la fiche ; « Compléter ma demande » (texte sous la description, photos ajoutées) tant qu'elle est ouverte ; « Annuler ma demande » avec un motif tant qu'elle n'a jamais été « En cours » ; avis en cinq niveaux à la clôture, un par clôture ; « Rouvrir ma demande » dans le délai de l'entité, délais recomptés depuis la réouverture.
- Libellés des états par entité (CYC-04, `demande_etats`) : onglet « États des demandes » de Catégories et délais, texte du demandeur et de la GRC en FR et NL, retour aux libellés livrés.
- Listes de valeurs nouvelles : motifs d'attente (5), motifs de refus (4), causes de panne (7) ; écran Listes de valeurs en boutons qui passent à la ligne. Réglage de type nouveau `codes_liste` (cases parmi les valeurs d'une liste).
- Journal d'audit : `demande.transition` (états avant et après, motif nommé, `commentaire_donne`, `compte_rendu_donne`, `suspendu`, échéance avant et après), `demande.complement`, `demande.avis`, `etat_demande.update`, sans texte libre.
- MCP : huit outils (`get_historique_demande`, `change_etat_demande` et `cancel_demande` en deux appels, `complete_demande`, `give_avis_demande`, `list_etats_demande`, `list_transitions_demande`, `update_etat_demande`) ; photo ajoutée à une demande envoyée hors MCP (E-17, cinq routes).
- Téléphones : étiquette d'état qui passe à la ligne dans les volets (elle débordait de 103 px à 320 px depuis la 0.13.0) ; `mobile:check` ouvre les volets et signale un volet trop large (26 écrans).
- Aide : fiches Mes demandes, Demandes de l'entité, Catégories et délais, Réglages de l'entité, Listes de valeurs, avec leurs questions ; six captures refaites ou nouvelles par langue ; deux intentions de l'assistant ; note de version (deux lignes pour tous, une pour qui traite les demandes, une pour le tableau de bord, une pour le responsable).
- Tests : serveur 473 (437 en 0.13.0 ; `cycle.test.js` : 19, `suspension.test.js` : 7, `recette.test.js` : 2), interface 262 (238) et un contrôle des captures ; preuves d'échec dans `docs/fr/SECURITE.md`.

## 0.13.0 (08/11/2026)

Étape 8 ter (DV-101) : photo de l'endroit sur la fiche d'une demande et filtre « Sans photo » dans Patrimoine ; défauts D1 à D10 du contrôle complet de la 0.12.0 (DV-113, DV-114) et remarques M1 à M5 de sa recette (DV-112). Aucune migration, aucune dépendance nouvelle.

- Téléphones (D1) : sous 768 px, la langue passe dans le menu de la personne (« Nederlands » ou « Français », attribut `lang`), comme le niveau de détail et le thème ; marges de l'en-tête resserrées ; l'en-tête tient dans 320, 360, 375, 390 et 412 px, en FR et en NL (il dépassait de 68 px à 320 px et de 28 à 30 px à 360 px). Contrôle `npm run mobile:check` (`frontend/mobile-check/verifier-mobile.mjs`) : chaque écran du menu en FR et en NL à quatre largeurs (iPhone SE, Android 360 px, iPhone 13, Pixel 7) ; débordement, texte hors de l'écran, champ sous 16 px, erreurs de la console et appels refusés.
- Aide : un lien « Voir aussi » ouvre la fiche liée (D4, clé du `Collapse` liée à `?fiche=`) ; impression du mode d'emploi lancée quand les captures (chargées d'emblée à l'impression), la FAQ et les notes sont prêtes, huit secondes au plus (M1 : l'impression partait avec 3 captures sur 18) ; « Ajouter à la FAQ » préremplit la dernière réponse publique du service, sans le motif de résolution (M2) ; l'onglet Questions fréquentes montre aussi les questions rattachées à un écran, avec « Écran : … » (M3) ; « Entité AC seulement », « Commune aux deux entités », « Cette entité (AC) » (M4).
- Journal d'audit sans code brut (D2, D3, D9, M5) : libellés FR et NL de tout champ que le serveur peut écrire (test d'inventaire), codes traduits par famille d'actions (nature et statut d'un lieu, niveau et pictogramme d'une catégorie, unité et couleur d'une priorité, jour de l'horaire, type d'un fichier, langue, thème, liste, module), rôles par leur libellé, écran d'une question de la FAQ par le titre de sa fiche, dates au format de la langue (« 8 mai »), colonne Objet traduite en mode Complet ; le serveur nomme un réglage (`noms.cle`, catalogues de l'instance et de l'entité) et le type d'un lieu à la lecture.
- Tickets (D8, décision de Thierry du 08/11/2026) : un changement d'état note `motif_donne` (0 ou 1) au journal au lieu du texte du motif, qui reste dans le fil du ticket (écart au gabarit E-46).
- Textes et accessibilité : délais au singulier (« 1 heure calendaire », « 1 jour ouvrable », « 1 demande », « 1 fichier non ajouté », D5) ; explication du téléphone d'urgence à jour (D6) ; motif du retrait d'un rôle demandé sous le champ, avec le focus (D7) ; texte discret (`colorTextDescription`) à 4,5:1 au moins en clair (#666666) et en sombre (#a6a6a6), numéro de version du menu plus lisible (D10).
- Photo de l'endroit (DV-101) : `photo_lieu` de `GET /api/demandes/:id` et de `get_demande`, au seul service technique (photo du lieu, sinon du plus proche lieu au-dessus, `du_lieu`) ; `PhotoLieu.tsx` sous « Où ? » de la fiche du service et en tête de la qualification, agrandie au toucher.
- Filtre « Sans photo (n) » dans Patrimoine (`?photo=sans`) ; `has_photo` (0 ou 1) de `GET /api/lieux` et de `list_lieux`.
- Aide : fiches Accueil (langue sur téléphone), Demandes de l'entité (photo de l'endroit), Patrimoine (lieux sans photo) ; capture de Patrimoine refaite (FR et NL) ; note de version (deux lignes pour tous, une pour le service technique, une pour l'administrateur).
- Tests : serveur 437 (427 en 0.12.0 ; `photo-lieu-demande.test.js` : 5), interface 238 (217) et un contrôle des captures ; preuves d'échec dans `docs/fr/SECURITE.md`.

## 0.12.0 (06/11/2026)

Aide par écran et FAQ locale (standard v3.3, section 13.1 ; DV-100), regroupant les anciennes 0.12.0 et 0.12.1 (DV-110) ; six remarques de la recette de la 0.11.0 (DV-109) ; contrôles automatiques après installation (DV-110). Migration `011_faq`. Dépendance de développement `@playwright/test` ^1.56.1 (E-37), absente des images.

- Remarques de la recette de la 0.11.0 : R1 « (valeur par défaut) » en texte discret, plus en étiquette qui ressemblait à un bouton ; R2 un réglage refusé nomme le réglage et la valeur fautive, en FR et en NL, sous le champ, par l'écran comme par l'assistant ; R3 codes de rôle des files acceptés en majuscules ou en minuscules, dit dans l'explication ; R4 plus de clé ni de code brut dans le détail du journal (champs de la connexion Microsoft, champs modifiés d'un ticket, type, mode, méthode, motif d'un refus de Microsoft, secret « masqué ») ; R5 procédure de lecture des tickets par Claude passée par Claude in Chrome (`MCP.md`) ; R6 compteurs des tickets demandés seulement à qui traite une file (`files_tickets` dans le profil).
- FAQ locale en base (migration `011_faq`, repris du gabarit et adapté, E-44) : entrées communes (administrateur) ou d'une entité (gestionnaire et responsable, permission `faq:gerer`), cloison entre entités, recherche, retrait avec motif et rétablissement, journal avec l'entité ; question métier résolue ou close transformée en entrée de son entité (`POST /api/tickets/:id/faq`, « Ajouter à la FAQ ») ; six outils MCP.
- Aide par écran (repris du gabarit et adapté, E-45) : bouton « Aide » dans l'en-tête de chaque écran (panneau avec la fiche de l'écran et ses questions) ; seize fiches FR et NL (demandeur, service technique, administration, aide) qui remplacent les rubriques d'avant ; centre `/help` avec ses onglets, recherche sans accents, impression complète ; « ? » à côté de chaque champ (`hints.ts`, fin d'E-39) ; « Signaler » nomme l'écran par le titre de sa fiche ; en-tête tenu dans 360 px (thème dans le menu de la personne sur téléphone).
- Captures de l'aide : 18 par langue, produites par `npm run help:capture` sur une base de démonstration, servies sous `/aide-captures` (sous `/help`, nginx aurait servi le dossier au lieu de l'écran) ; trois défauts du script du gabarit corrigés (E-37).
- `recette.sh` et `backend/src/recette-api.js` : neuf contrôles après installation, en lecture seule, mot de passe de démonstration tapé sans affichage.
- Aide et note de version : fiche fonctionnelle `docs/fonctionnel/aide.md` ; note (deux lignes pour tous, une pour le service technique, deux pour l'administrateur).
- Tests : serveur 427 (410 en 0.11.0 ; `faq.test.js` : 7), interface 217 et un contrôle des captures (181) ; contrôles bloquants de l'aide dans `help.test.ts` ; preuves d'échec dans `docs/fr/SECURITE.md`.

## 0.11.0 (05/11/2026)

Tickets (standard v3.3, section 13.5 ; DV-96, DV-97, DV-107, DV-108), modules du gabarit 1.3.0 repris et adaptés aux rôles par entité ; quatre remarques de la recette de la 0.10.0 (DV-106). Migration `010_tickets`. Aucune dépendance nouvelle.

- Repris du gabarit : `services/tickets.js`, `routes/tickets.js`, quatre schémas, neuf outils MCP (dont `list_tickets_to_handle` et `change_ticket_status` en deux appels), `ReportTicketModal.tsx`, `TicketsPage.tsx`, `TicketDrawer.tsx`, `PageHeader.tsx` (sans le bouton d'aide, 0.12.0), dernière erreur de l'API dans `api.ts`, sept tests des tickets.
- Adaptés : `entite_id` sur le ticket ; file métier traitée par le responsable et le gestionnaire de l'entité active, file IT par l'administrateur pour toutes les entités ; affectation contrôlée (`ASSIGNEE_INVALIDE`) ; question sans entité active refusée (`NO_ENTITE`) ; transfert vers une file non traitée confirmé sans le contenu ; réglages des files et des délais dans les paramètres de l'instance (onglet « Tickets », formats contrôlés, jamais servis sans session) ; capture réduite dans le navigateur et nettoyée par `cleanPhoto` ; écran nommé par son libellé du menu ; filtre du type en boutons ; dates à l'heure locale ; contexte technique en mode Complet.
- Interface : bouton « Signaler » dans l'en-tête de chaque écran, écran Tickets (menu Aide), onglet Tickets de Paramètres ; textes FR et NL ; familles et actions du journal nommées.
- Recette de la 0.10.0 (DV-106) : « Secret client » dit « copiez la colonne Valeur, jamais l'ID du secret » et refuse une valeur à la forme d'un identifiant (écran, API, MCP, `SECRET_IS_ID`) ; code d'erreur de Microsoft (`AADSTS…`) gardé au journal avec `OIDC_EXCHANGE` (E-40) ; « Enregistré le … à … par … » sur l'onglet Connexion Microsoft, lu dans le journal d'audit ; fenêtre « Nouveautés » : un clic sur le sélecteur de langue tombait sur le fond de la fenêtre, qui se fermait en marquant les notes lues sans changer la langue (cause racine) ; elle ne se ferme plus par un clic à côté et porte ses boutons FR et NL.
- Lecture des tickets par Claude sur le réseau interne, par le navigateur de la personne et sa session (DV-108) : procédure dans `docs/fr/MCP.md`.
- Aide : rubrique Tickets, questions 29 et 30, réponse de l'assistant ; fiche fonctionnelle `docs/fonctionnel/tickets.md` ; note de version (deux lignes pour tous, une pour le service technique, deux pour l'administrateur).
- Documentation : titres et lignes de version des documents NL et EN, `ARCHITECTURE.md` et `EXPLOITATION.md` mis à jour depuis la 0.9.0, ligne de version des `README` (E-42).
- Tests : serveur 410 (386 en 0.10.0 ; `tickets.test.js` : 14, dont 7 du gabarit), interface 181 (174) ; preuves d'échec dans `docs/fr/SECURITE.md`.

## 0.10.0 (05/11/2026)

Connexion Microsoft compatible avec Portal (standard v3.3, section 8.6 ; `SSO-COMPATIBLE-PORTAL.md` 1.0 ; TEC-03 avancé, DV-95, DV-96), modules du gabarit 1.3.0 repris sans réécriture (DV-99). Migration `009_sso`. Aucune dépendance nouvelle.

- Repris tels quels du gabarit : `oidc.js` (PKCE S256, aucun `prompt` ni `max_age`, jeton vérifié en RS256 contre la clé publiée par Microsoft, émetteur, audience, expiration, `nonce`, règle `safeNext`), `settings.js` (réglages en base, secret chiffré), `routes/sso.js` (`/api/auth/config`, `/api/auth/sso/start`, `/api/auth/callback`, `/api/settings/auth`) et `tests/sso.test.js`.
- Adaptés : migration `009_sso` (partie connexion de la migration du gabarit : `users.oid`, `users.is_admin_local`, table `auth_pending` ; accès de secours au premier administrateur réel) ; `appendCookie` dans `auth.js` (le cookie de session ne remplace plus l'effacement du cookie d'état) ; réglages de connexion dans `services/connexion.js`, partagé avec le MCP (DV-104) ; mot de passe refusé en mode `sso` hors accès de secours ; dernier accès de secours protégé en mode `sso`.
- Interface : page de connexion avec « Se connecter avec Microsoft », départ automatique en mode `sso` sauf `?deconnecte=1`, `?erreur=…` et `?local=1` ; écran demandé gardé (`/login?next=…`) ; « Se déconnecter » mène à « Vous êtes déconnecté » ; onglet « Connexion Microsoft » dans Paramètres ; case « Accès de secours par mot de passe » et étiquettes « Microsoft », « Accès de secours » dans Utilisateurs ; textes FR et NL ; trois actions et deux familles du journal nommées.
- MCP : `get_auth_settings`, `update_auth_settings` (deux appels) ; `update_user` prend `is_admin_local`.
- Note de version : deux lignes pour l'administrateur.
- Tests : serveur 386 (372 en 0.9.1 ; 13 de `sso.test.js` dont 6 du gabarit et une migration sur une base 0.9.1, 1 pour la note de version), interface 174 (164) ; preuves d'échec dans `docs/fr/SECURITE.md`.

## 0.9.1 (03/11/2026)

Correctif des deux défauts mineurs de la recette de la 0.9.0 (DV-94), première version de l'étape 8 bis (DV-95). Aucune migration, aucune dépendance nouvelle.

- R1 : sur « Demandes de l'entité », les compteurs du tableau de bord se rechargent après une qualification. Cause racine : `TableauBord` ne chargeait les compteurs qu'à son affichage et au changement d'entité ; la page rechargeait la liste sans le prévenir. La page lui passe désormais un compteur `rafraichir`, augmenté après chaque qualification ; les nombres restent affichés pendant le rechargement.
- R2 : dans le détail du journal d'audit, l'état d'une demande (« Avant », « Après ») s'affiche par son libellé du service technique (« À qualifier », « Qualifiée ») dans la langue de l'écran. Cause racine : `JournalPage` traduisait les cases à cocher et les noms trouvés par le serveur, mais rendait tout autre texte brut. Une table fixe (`CODES`) relie le champ `etat` aux libellés `demande.etat_service.*` ; un code sans libellé reste affiché tel quel. Le journal enregistré ne change pas.
- Tests de non-régression : un pour R1, deux pour R2 (FR et NL, avec un code inconnu), qui échouent sans la correction ; note de version 0.9.1 (une ligne pour le service technique, une pour l'administrateur) et son test.
- Copie de `STANDARD.md` passée en v3.3 (valeurs d'exemple à la place de celles de NIXUS) ; écarts E-16, E-26, E-27, E-31 et E-32 fermés ou constatés alignés au standard v3.3 ; écarts E-36 à E-38 relevés sur le gabarit 1.3.0.
- Tests : serveur 372 (371 en 0.9.0), interface 164 (161).

## 0.9.0 (02/11/2026)

Étape 8 : tableau de bord, liste et qualification du service technique (GES-01, GES-02, GES-04, PRI-01, PRI-03 ; DV-87 à DV-93), avec la correction du contrôle 7 de la recette de la 0.8.0 (DV-86). Migration `008_qualification`.

- Échéances enregistrées sur chaque demande (prise en charge et fin), calculées au dépôt depuis la réception, recalculées à chaque qualification ; la migration les calcule pour les demandes déjà en base, et le démarrage complète celles qui n'en ont pas. Échéance qui compte : la prise en charge tant que la demande est « À qualifier », puis la fin ; « En retard » quand elle est passée.
- Tableau de bord du service technique, à l'accueil et en tête de « Demandes de l'entité » : à qualifier, en retard, P1 et P2 ouvertes, échéance dans les deux jours ouvrés ; chaque compteur ouvre la liste filtrée (`GET /api/demandes/tableau-bord`).
- « Demandes de l'entité » devient la liste du service : filtres (en cours, échéance, états, priorités, catégorie avec son domaine, site ou bâtiment avec ses locaux, source, danger), recherche sur le demandeur aussi, tri par numéro, priorité, échéance et dépôt, filtres dans l'adresse de la page, repliés sur téléphone ; états avec les libellés du service (« À qualifier », « Qualifiée »…).
- Vues enregistrées par personne et par entité (`/api/vues-demandes`, table `vues_demandes`, vingt au plus).
- Qualification sur un écran (`POST /api/demandes/:id/qualifier`, permission nouvelle `demandes:qualifier` du gestionnaire et du responsable) : catégorie, lieu, priorité confirmée ou changée avec un motif, durée estimée, date convenue pour une priorité sans délai de fin, consignes à l'ouvrier, photos du service visibles ou non par le demandeur. « À qualifier » devient « Qualifiée ». Consignes et motif jamais rendus au demandeur ; journal `demande.qualifier` sans texte libre, lieu et catégorie nommés à la lecture.
- Fiche du service : priorité et motif, échéances, durée, consignes, qualifiée le … par ….
- Contrôle 7 de la 0.8.0 : le groupe « Pièces jointes des demandes » apparaît dans Réglages de l'entité ; toutes les familles du journal d'audit ont leur nom (pièces jointes, demandes, catégories, priorités et délais, horaire, congés et fermetures, système, vues). Tests : chaque groupe du catalogue est affiché, chaque famille a son libellé.
- MCP : `get_tableau_bord`, `qualifier_demande`, cinq outils des vues ; `list_demandes` prend les filtres du service.
- Test nouveau : chaque fichier de test du serveur est joué par `npm test`.
- Aide : rubriques Demandes de l'entité et Délais des demandes, questions 27 et 28, deux réponses de l'assistant ; fiche fonctionnelle `docs/fonctionnel/service-technique.md` ; note de version (une ligne pour tous, deux pour le service technique, une pour le responsable).
- Tests : serveur 371 (347 en 0.8.0), interface 161 (149).

## 0.8.0 (30/10/2026)

Étape 6 : photos et pièces jointes des demandes (DEM-09, DEM-16, RGPD-01, RGPD-02 ; DV-82 à DV-85). Migration `007_pieces_jointes`.

- Socle des fichiers : `multer` 2.5.0 (E-16, décidé par Renaud le 28/10/2026) dans un lecteur commun (`backend/src/fichiers.js`) : formulaire multipart, un fichier au champ `fichier`, en mémoire, plafonné ; type sur les premiers octets ; photos nettoyées par `images.js` ; PDF tronqué ou à contenu actif refusé. La photo d'un lieu passe sur ce lecteur ; droits contrôlés avant la lecture du fichier. Contrat OpenAPI en `multipart/form-data`.
- Pièces jointes : table `pieces_jointes`, dossier `pieces`, routes `GET` et `POST /api/demandes/brouillon/pieces`, `GET /api/pieces/:id`, `GET /api/pieces/:id/fichier` (toujours en pièce jointe), `DELETE /api/pieces/:id` (suppression réelle). Ajout au brouillon (DV-85), rattachement à l'envoi, effacement avec le brouillon et après 30 jours. Lecture par le demandeur, le bénéficiaire et le service technique, pas par qui suit seulement. Suppression selon DV-84 (permission nouvelle `pieces:supprimer`). Journal `piece.add`, `piece.delete`, `piece.purge`, sans nom de fichier.
- Réglages de l'entité, groupe « Pièces jointes des demandes » : 5 pièces, 10 Mo, photos et PDF (DV-83).
- Formulaire : bloc « Photos et documents » (réduction des photos dans le navigateur, envoi un à un, consigne DV-66, compteur, « Retirer ») ; pièces dans le brouillon et l'invite de reprise ; nombre de pièces après l'envoi.
- Fiche d'une demande : ligne « Pièces jointes », vignettes, téléchargement des PDF, « Retirer » selon `peut_retirer`.
- MCP : `list_pieces_brouillon`, `get_piece`, `delete_piece` ; dépôt et téléchargement hors MCP (E-17, quatre routes).
- Exploitation : `nginx.conf` 11 Mo sur la seule route de dépôt des pièces ; `backup.sh` copie le dossier `pieces`.
- Aide : rubriques Nouvelle demande et Réglages de l'entité, questions 25 et 26 de la FAQ, réponse de l'assistant ; note de version (une ligne pour tous, une pour le responsable).
- Tests : serveur 347 (309 en 0.7.5), interface 149 (132).

## 0.7.5 (29/10/2026)

Améliorations de la recette de la 0.7.4, regroupées en une version (DV-76), sans migration.

- « Vos lieux récents » : en tête du choix d'un lieu (« Où ? » de « Nouvelle demande » et « Mon lieu de travail »), les derniers lieux distincts des demandes de la personne dans l'entité active, en boutons, cinq au plus, sans le lieu déjà choisi ; masqués pendant une recherche. Tirés des demandes déjà en base : rien de nouveau n'est enregistré (DV-74). Le profil (`GET /api/auth/me`, `get_profile`) rend `lieux_recents`.
- Connexion : le bandeau « Identifiants incorrects » s'efface dès que l'adresse change, et quand un nouvel essai est arrêté par le contrôle du formulaire (DV-53).
- Journal d'audit : une case à cocher s'affiche « Oui » ou « Non » au lieu de 1 ou 0 ; un champ vide n'est plus montré, sauf « Avant » et « Après », où le vide se dit « aucun ».
- Aide : rubriques Nouvelle demande et Journal d'audit complétées ; note de version (deux lignes pour tous, une pour l'administrateur).
- Tests : serveur 309 (300 en 0.7.4), interface 132 (129).

## 0.7.4 (29/10/2026)

Journal d'audit plus lisible (DV-50, DV-73), sans migration.

- Dans le détail d'une ligne du journal, un lieu ou une catégorie désigné par son identifiant s'affiche par son code et son nom, dans la langue de l'écran, l'identifiant entre parenthèses : lieu et catégorie d'une demande déposée, lieu de travail habituel (choisi par l'agent ou réglé par l'administrateur), lieu ou domaine de rattachement d'un lieu ou d'une catégorie déplacé. « fiche introuvable » si la fiche n'existe plus. Le bénéficiaire d'une demande reste un identifiant.
- Les noms sont lus à l'affichage (champ `noms` de `GET /api/audit` et `GET /api/audit/:id`, et des outils MCP `list_audit` et `get_audit`) ; le journal enregistré ne change pas, les lignes anciennes en profitent aussi. Toujours réservé à l'administrateur.
- Une valeur composée du détail (« Avant », « Après ») s'affiche champ par champ, avec ses libellés, au lieu du texte JSON ; libellés FR et NL des champs des demandes (numéro, priorité, danger, date souhaitée…).
- Aide : rubrique Journal d'audit complétée ; note de version d'une ligne pour l'administrateur.
- Tests : serveur 300 (293 en 0.7.3), interface 129 (127).

## 0.7.3 (29/10/2026)

Correctif de sécurité des dépendances du serveur, sans changement fonctionnel, sur accord de Renaud du 29/10/2026, donné pour l'écolage (E-24, E-30, DV-72) ; pratique documentée en E-31 pour adapter si nécessaire le standard.

- Verrou du serveur (`backend/package-lock.json`) mis à jour paquet par paquet, dans la même génération, sans changer `package.json` : `body-parser` 1.20.8 → 1.20.9 (haute, GHSA-27r3-jxmh-p828), `fast-uri` 3.1.8 → 3.1.9 (modérée, quatre avis), `qs` 6.16.0 → 6.16.2 (modérée, GHSA-6pq8-jhm2-2vcw). Commande : `npm update body-parser qs fast-uri --no-save` ; jamais `npm audit fix`. Aucun autre paquet du verrou ne change.
- `npm audit --omit=dev` du serveur : 0 vulnérabilité (1 haute et 2 modérées en 0.7.2). L'étape d'audit du travail `tests` de GitHub passe (E-30 corrigé).
- Test nouveau `dependances.test.js` : le verrou ne redescend jamais sous les versions corrigées ; Express reste en version 4.
- Note de version : une ligne pour l'administrateur seulement.
- Tests : serveur 293 (290 en 0.7.2), interface 127 (127).

## 0.7.2 (29/10/2026)

Version sans changement fonctionnel : le code est prêt pour le dépôt public GitHub `berchem-brussels/ecolage-gmao-thierry` (EUPL-1.2, `GITHUB.md`).

- `.github/workflows/ci.yml` ajouté, conforme à la section 7 de `GITHUB.md` : travail `tests` sous Node 20 (serveur : `npm ci`, `npm test`, `npm audit --omit=dev --audit-level=high` ; interface : `npm ci`, `npm test`, `npm run build`, `npm run a11y`). L'étape d'audit échoue tant que E-24 n'est pas tranché (E-30).
- `.gitignore` complété : `.env.*` sauf `.env.example`, fichiers de base SQLite, sauvegardes, certificats et clés, journaux, fichiers du poste.
- Adresse, ports et dossiers de NIXUS remplacés dans tous les fichiers de l'archive par des valeurs d'exemple (`192.0.2.10`, 18443, 18080, `/volume1/docker/monapp`, compte `admin`) ; la copie de `STANDARD.md` le dit en tête. Les fichiers du projet et les messages de livraison gardent les valeurs réelles (DV-70).
- Test de portabilité élargi à toute adresse IPv4 privée dans le code ; adresse professionnelle d'un test d'écran remplacée par une adresse d'exemple.
- Note de version : une ligne pour l'administrateur seulement ; rien ne s'ouvre pour les autres comptes.
- Tests : serveur 290 (289 en 0.7.1), interface 127 (127). Parcours du travail `tests` rejoué sous Node 20.20.2 sur les seuls fichiers versés par Git.

## 0.7.1 (28/10/2026)

Correctif de la recette de la 0.7.0 du 28/10/2026 (DV-04), avant la suite de la recette.

- Brouillon : il ne s'enregistrait pas quand le lieu proposé d'office (lieu de travail habituel ou lieu de la dernière demande) était gardé. Le profil rend ce lieu avec sa nature, champ que le schéma du brouillon refusait (400) ; l'écran n'en disait rien. Le formulaire n'envoie plus que les champs connus du lieu, et le schéma accepte la nature. « Brouillon enregistré à … » s'affiche de nouveau sous le bouton d'envoi.
- Mention complète livrée (« En savoir plus », rubrique « Protection de vos données ») : elle commence par « Responsable du traitement : » suivi du nom de l'entité (« Verwerkingsverantwoordelijke: »), au lieu de « Administration communale traite… » sans article ; les durées sont « fixées par le responsable du traitement ». Un texte modifié par un responsable ne change pas.
- Note de version : une ligne pour tous, une pour le responsable.
- Tests : serveur 289 (287 en 0.7.0), interface 127 (127, un test renforcé).

## 0.7.0 (28/10/2026)

Étape 7 du planning (lot L1), faite avant l'étape 6 (DV-54). Formulaire de demande complet.

- Avant l'envoi, les demandes déjà ouvertes dans le même bâtiment (le bâtiment du lieu choisi et tous ses locaux) : catégorie, lieu, état, date, début de la description, sans nom ni numéro ; cinq au plus, puis « Voir les autres ». « Moi aussi » associe la personne à l'une d'elles au lieu d'en créer une nouvelle ; elle la suit dans « Mes demandes », et son texte part comme remarque lue par le seul service technique.
- Case « Danger pour les personnes ou les biens » en tête du formulaire : numéro à appeler (téléphone d'urgence de l'entité, sinon celui du service), demande en P1, « traitée en priorité absolue » sans heure promise au demandeur.
- « Pour quelqu'un d'autre ? » : un collègue de l'entité, qui lit la demande (« Faite pour vous »), ou un service ou une personne sans compte. « Une date ou un moment à respecter ? » : date souhaitée et créneau.
- Brouillon gardé sur le serveur pendant 30 jours : « Reprendre » ou « Recommencer à zéro ».
- Questions propres à la catégorie, en boutons, réglées par le responsable dans Catégories et délais (« Oui ou non » ou un choix parmi 2 à 6 réponses, FR et NL, facultatives sauf « Obligatoire ») ; trois questions livrées (plomberie, prises, chauffage). Réponses sur la fiche, pour le demandeur et le service technique.
- Mentions d'information RGPD FR et NL sous le formulaire, « En savoir plus », et rubrique « Protection de vos données » de l'aide ; contact du DPO et textes réglés par entité dans Réglages de l'entité. L'aide de la description rappelle de ne citer personne.
- Rouge des messages d'erreur à 4,5:1 au moins en clair et en sombre (E-26).
- Migration `006_demandes_formulaire` (tables et colonnes ajoutées seulement). Onze routes et leurs outils MCP ; `create_demande` et `get_profile` enrichis.
- Aide : rubriques Nouvelle demande, Catégories et délais, Réglages de l'entité, Protection de vos données ; questions 20 à 24 ; quatre réponses de l'assistant ; note de version (trois lignes pour tous, une pour le service technique, une pour le responsable).
- Tests : serveur 287 (238 en 0.5.2), interface 127 (95).

## 0.5.2 (27/10/2026)

Correctif de la recette du 27/10/2026 (DV-04), avant l'étape 6.

- Après l'envoi d'une demande, sur téléphone, « Mes demandes » et « Faire une autre demande » ne sont plus collés quand ils passent l'un sous l'autre : 12 px d'écart.
- Sur petit écran (jusqu'à 768 px de large), le texte saisi dans les champs est en 16 px : l'iPhone n'agrandit plus la page au toucher d'un champ. Le zoom à deux doigts reste permis.
- Adresse e-mail : vide ou faite d'espaces, un seul message, « Ce champ est obligatoire » ; mal formée, « Adresse e-mail non valide » (« Ongeldig e-mailadres ») au lieu du message d'Ant Design sur le « type email ». Dans Utilisateurs et rôles, l'assistant d'installation, la connexion et le contact des réglages de l'entité.
- Note de version pour tous (deux lignes).
- Tests : interface 95 (89 en 0.5.1), serveur 238 (237).

## 0.5.1 (26/10/2026)

Correctif de la recette du 26/10/2026 (DV-04), avant l'étape 6.

- Liste des bâtiments : dans « Changer de lieu », « Parcourir la liste des bâtiments » ouvre et referme la liste ; la liste a un bouton « Masquer la liste » ; « Annuler » apparaît dès qu'une recherche ou la liste est ouverte, même sans lieu choisi. Une entité sans lieu actif affiche un message au lieu d'une liste vide.
- « Mes demandes » n'a plus son propre bouton « Nouvelle demande » : restent celui du haut de l'écran et celui du menu.
- Champs obligatoires : un champ vide ou fait seulement d'espaces affiche « Ce champ est obligatoire » (« Dit veld is verplicht ») sous le champ, avant l'envoi, dans tous les formulaires (lieux, valeurs de liste, catégories, priorités, calendrier, réglages, paramètres, utilisateurs, entités, installation, mot de passe, simulateur), sous les motifs de désactivation et sous la description d'une demande. Le message général « Données invalides » n'apparaît plus dans ces cas ; le serveur refuse toujours ces valeurs. Les mots de passe gardent leurs espaces.
- Aide : la rubrique Nouvelle demande cite « Masquer la liste » ; note de version pour tous.
- Tests : interface 89 (81 en 0.5.0), serveur 237 (236).

## 0.5.0 (26/10/2026)

Étape 5 du planning (lot L1).

- Nouvelle demande au service technique, pour toute personne qui a un rôle dans l'entité : « Nouvelle demande » sur l'accueil, dans le menu et en haut de chaque écran. Un seul écran en trois blocs : Où (lieu proposé d'office, recherche ou liste des bâtiments), Quoi (tuiles des catégories, domaine puis nature), Description (10 caractères au moins). Après l'envoi : numéro, lieu et délai indicatif.
- Numéro par entité, le même en FR et en NL : `AC-DI-2026-00001`, `CPAS-DI-2026-00001`. Code des demandes et remise à un chaque année ou numérotation continue réglés par le responsable dans Réglages de l'entité. Sans trou ni doublon, jamais redonné.
- « Mes demandes » : les demandes de la personne, en cours en premier, état en clair et en couleur, délai annoncé, filtre et recherche, fiche au clic. « Demandes de l'entité » pour le gestionnaire technique et le responsable, en lecture, avec le nom du demandeur.
- Accueil selon le rôle : gros boutons « Nouvelle demande » et « Mes demandes », demandes en cours ; nombre de demandes à qualifier pour le service technique.
- « Mon lieu de travail » dans le menu de l'utilisateur : le lieu proposé d'office dans les demandes ; sans choix, le lieu de la dernière demande.
- Recherche d'un lieu sans accents, en FR et en NL, par le nom, le code, l'adresse, la commune, le type ou le nom du bâtiment ; chaque lieu trouvé montre son chemin.
- Les espaces en trop au début et à la fin d'un texte saisi sont retirés, sauf dans les mots de passe ; un champ obligatoire fait seulement d'espaces est refusé. La mise à jour corrige une fois les libellés déjà enregistrés (défaut « Mobilier » de la recette du 24/10/2026).
- Aide : quatre rubriques, questions 16 à 19, réponses de l'assistant ; note de version.
- Outils MCP `create_demande`, `list_demandes`, `get_demande`, `set_lieu_habituel`.

## 0.4.1 (23/10/2026)

Correctif de la recette du 23/10/2026 (DV-04), avant l'étape 5.

- Simulateur : la date de l'échéance et son délai s'affichent l'un sous l'autre ; on lisait « 08:522 jours ouvrables ». Sur téléphone (moins de 576 px), les libellés du résultat passent au-dessus des valeurs. Vérifié à 1280 et 360 px, aux gabarits iPhone 13 et Galaxy S9+, en FR et en NL.
- Journal d'audit : la modification d'une catégorie, d'un congé, d'une fermeture, d'un lieu, d'une valeur de liste ou d'une entité ne note plus que les champs changés, avec l'ancienne et la nouvelle valeur, et de quoi reconnaître la fiche ; un enregistrement sans changement n'ajoute aucune ligne.
- Mention « Modifié le JJ/MM/AAAA à HH:MM par <nom> » sur chaque catégorie, priorité, jour de l'horaire, congé et fermeture ; « Créé le … » pour une fiche ajoutée et jamais modifiée ; « Valeur livrée, rétablie le … » après un retour aux valeurs livrées ; « Valeur livrée » sinon. Heure de Bruxelles ; nom rendu aux seules personnes de l'entité. Les identifiants internes des auteurs ne sont plus rendus par l'API.
- Aide : rubriques Catégories et délais et Journal d'audit complétées, question 15 de la FAQ, réponse de l'assistant sur « qui a modifié » ; note de version pour le responsable et l'administrateur.
- Tests : un test d'écran instable (limite de 5 secondes dépassée sur une machine lente) reçoit la limite de 30 secondes de ses voisins (écart E-20).

## 0.4.0 (22/10/2026)

- Nouvel écran Catégories et délais du responsable du service technique, dans Réglages du service, propre à chaque entité.
- Catégories des demandes en arbre : un domaine, puis ses natures, en FR et en NL, avec un pictogramme, une priorité proposée, un circuit (envoi direct ou validation du chef de service) et un délai propre facultatif ; une nature reprend les valeurs de son domaine. 8 domaines et 27 natures livrés pour l'AC et le CPAS. Aperçu des tuiles telles que les demandeurs les verront.
- Priorités P1 à P4 et leurs délais de prise en charge et de fin : P1 en heures calendaires (1 h, 4 h), P2 à P4 en jours ouvrables (1 et 2, 2 et 10, 5 et date convenue). Libellés, couleur, décompte et délais réglables, retour aux valeurs livrées.
- Calendrier des jours ouvrables par entité : horaire des ouvriers jour par jour (AC du lundi au jeudi 07:45-16:15 et le vendredi jusqu'à 12:00 ; CPAS du lundi au vendredi 08:00-16:30), dix jours fériés légaux calculés chaque année, congés de l'entité (8 mai, 27 septembre, 2 novembre, 15 novembre, 26 décembre), fermetures par période.
- Simulateur : une priorité ou une catégorie et un moment de réception donnent la prise en charge et la fin, à l'heure de Bruxelles.
- Aide : rubrique « Délais des demandes » pour tous, rubrique du responsable, trois questions de FAQ, réponses de l'assistant sur les délais, les jours fériés et les catégories ; note de version.
- Outils MCP des catégories, des priorités, de l'horaire, des congés et fermetures, des jours fériés et du simulateur.

## 0.3.1 (22/10/2026)

- La question de l'aide sur l'appareil photo qui reste noir couvre aussi les téléphones Android, Samsung compris, avec le réglage de Chrome (Paramètres, Applications, Chrome, Autorisations, Appareil photo) et celui du site ; l'iPhone reste expliqué. L'assistant y mène aussi pour « Android », « Samsung » et « galerie ».

## 0.3.0 (22/10/2026)

- Écran Paramètres de l'administrateur : nom de l'application et du pouvoir local en FR et en NL, contact du support, langue et niveau de détail par défaut. Chaque réglage s'explique, s'applique sans redémarrage, s'inscrit au journal et revient à sa valeur livrée sur demande. Le nom du pouvoir local se corrige ici.
- Modules activables pour toute l'instance, dans l'onglet Modules : le noyau reste actif, Patrimoine se règle, les modules à venir sont annoncés avec leur étape. Patrimoine éteint ferme la gestion des lieux et leurs photos, par l'écran comme par l'assistant, et laisse leur lecture ouverte ; l'écran quitte le menu, l'aide et l'assistant.
- Écran Réglages de l'entité du responsable du service technique : contact du service, téléphone d'urgence et délai de réouverture, propres à chaque entité. Le contact s'affiche dans Aide, Contact.
- Écran Journal d'audit de l'administrateur : qui a fait quoi, quand, dans quelle entité et par quel canal, avec filtres et détail ; l'entité est notée sur chaque action d'une entité.
- Note de version à la première connexion après une mise à jour, adaptée au rôle, et onglet Nouveautés dans l'aide. Un compte nouveau ne voit pas la note en cours.
- Assistant d'installation : langue par défaut et modules choisis dès l'installation.
- Aide : rubriques des écrans nouveaux, questions de FAQ nouvelles dont celle sur l'appareil photo de l'iPhone, réponses de l'assistant.
- Liens de l'écran clair à la couleur de l'institution, plus lisibles que le bleu d'origine.

## 0.2.0 (21/10/2026)

- Écran Patrimoine : arbre des sites, bâtiments, niveaux et locaux de l'entité active, recherche par code, nom ou adresse, fiche du lieu avec son chemin, son type, son statut, son adresse et sa surface. Le lieu choisi est dans l'adresse de la page.
- Création, modification, déplacement et désactivation des lieux par le gestionnaire technique et le responsable, selon les sept règles validées le 21/10/2026 : un bâtiment peut exister sans niveau, un lieu extérieur se range sous un site ou un bâtiment, le code est unique dans l'entité, un lieu qui contient des lieux actifs ne se désactive pas, un bâtiment reprend l'adresse de son site, une photo par lieu, un type exigé pour un local.
- Photo d'un lieu : réduite à 1 600 pixels et débarrassée de ses métadonnées dans le navigateur, contrôlée et nettoyée une seconde fois par le serveur, effacée réellement quand elle est remplacée ou supprimée. Elle est comprise dans la sauvegarde.
- Écran Listes de valeurs du responsable du service technique, avec la première liste : les types de lieux, en FR et en NL, avec ordre et activation. Dix types livrés pour chaque entité.
- Outils MCP des lieux et des listes de valeurs, dont l'effacement d'une photo en deux appels.
- Commande de démonstration : deux sites fictifs par entité, avec bâtiments, niveaux et locaux, sans photo ; une relance garde les lieux déjà présents et les photos déposées.
- Aide, FAQ, assistant et note d'accueil mis à jour en FR et en NL.

## 0.1.1 (15/10/2026)

- Écran Utilisateurs et rôles : les colonnes de droite étaient coupées et ne s'atteignaient qu'en faisant défiler le tableau. Le nom et l'adresse forment maintenant une seule colonne « Personne », la colonne Actions reste fixée à droite, la colonne Actif n'apparaît qu'en mode Complet, et sous 768 px tout s'empile dans une seule colonne.
- L'accès à l'administration se règle dans le panneau Rôles avec les rôles par entité ; la liste montre une étiquette « Administrateur ».
- En mode Simple, la liste ne montre que les comptes actifs.
- Port HTTPS de l'acceptance sur NIXUS : 18443 (le 18444 est pris par la GRC).
- Installée sur NIXUS le 15/10/2026.

## 0.1.0 (15/10/2026)

- Première version de la GMAO, tirée du gabarit v3 1.1.0 (standard v3.2). Ressource d'exemple `items` retirée.
- Entités en données (table `entites`), écran Entités, assistant d'installation qui demande le nom du pouvoir local et la première entité.
- Rôles par entité (table `user_roles`), catalogue des onze rôles dans `backend/config/roles.json`, rôle de demandeur d'office, écran Utilisateurs et rôles.
- Entité active sur la session, sélecteur en boutons dans l'en-tête, contrôle côté serveur et test de cloison entre entités.
- Accueil : entité active, rôles, personnes de l'entité pour les rôles habilités.
- Outils MCP des nouvelles ressources, dont le changement d'entité active.
- Commande de comptes de démonstration fictifs, autorisée par `DEMO_ALLOWED=1`.
- Déploiement : services `api` et `web`, interface livrée construite (`dist/`), utilisateur 10001 dans l'image du serveur, arrêt de la construction si `npm ci` laisse une installation incomplète.
- Installée sur NIXUS le 15/10/2026 (ports 18443 et 18080), entités AC et CPAS créées, comptes de démonstration créés.
