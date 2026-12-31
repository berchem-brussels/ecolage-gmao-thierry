# MCP server

Application version: **0.38.1** · Updated on 31/12/2026 · The French text prevails (`docs/fr/MCP.md`).

## 0.38.1 (fix)

No new tool (345). `simuler_import` and `executer_import`: a row placed under a rejected parent row names the row to fix first.

## 0.38.0 (step 32, imports and QR codes)

Five new tools (345): `list_imports`, `simuler_import` (writes nothing), `executer_import` (2,000 rows at most; a known row is neither changed nor created twice; departments and staff: administrator only), `lire_code_qr` (location or equipment behind a QR code) and `list_lieux_user` (a person's usual workplace, administrator). Outside MCP (E-17, sixty-four routes): the file to import and the Excel template.

## 0.37.0 (steps 30 and 31, statutory inspections and meters)

Twenty-nine new tools (340): inspection types with dated legal versions (`list_types_controle`, `get_type_controle`, `create_type_controle`, `update_type_controle`, `ajouter_version_type_controle`, `noter_relecture_type_controle`, `deactivate_type_controle` in two calls), inspections (`list_controles`, `get_controle`, `create_controle`, `update_controle`, `deactivate_controle` and `annuler_passage_controle` in two calls, `enregistrer_passage_controle`, `list_remarques_controle`, `lever_remarque_controle`, `rouvrir_remarque_controle`, `creer_fiche_remarque_controle`, `get_conformite_batiments`), meters (`list_compteurs`, `get_compteur`, `create_compteur`, `update_compteur`, `deactivate_compteur` and `annuler_releve_compteur` in two calls, `list_releves_compteur`, `enregistrer_releve_compteur`, `remplacer_compteur`, `get_consommation`). Preventive plans can start from an hour meter (`compteur_id`, `seuil_pas`, `prochain_seuil`). Outside MCP (E-17, sixty-two routes): five exports, upload and download of an inspection report.

## 0.36.0 (steps 28 and 29, preventive maintenance)

Eleven new tools (311): preventive plans (`list_plans_preventifs`, `get_plan_preventif`, `create_plan_preventif`, `update_plan_preventif`, `deactivate_plan_preventif` in two calls), work-order generation (`lancer_generation_preventive`, `generer_fiche_preventive`), yearly calendar (`get_calendrier_preventif`), task checklists (`get_controles_tache`, `repondre_controles_tache`, `creer_fiche_corrective`). `change_etat_tache` refuses "terminee" while a checklist item has no answer (`CONTROLES_INCOMPLETS`); `get_tableau_bord` returns `preventif_proche`. Outside MCP (E-17, fifty-five routes): plan export, same rows through `list_plans_preventifs`.

## 0.35.0 (step 27, buildings and equipment)

Twenty-three new tools (300): equipment (`list_`, `get_`, `create_`, `update_`, `deactivate_equipement`, `delete_equipement_photo`), equipment of a request (`equipement_id` in `create_demande`, `qualifier_demande`, `list_demandes_voisines`), history (`get_historique_equipement`, `get_historique_lieu`), building sheet (`get_fiche_batiment`, `update_fiche_batiment`), "My building" (`get_mon_batiment`), versioned documents (`list_`, `get_`, `create_`, `update_`, `deactivate_document_patrimoine`), floor plans (`get_plans_etage`), multi-year maintenance plan (`list_actions_pluriannuelles`, `get_synthese_plan_pluriannuel`, `get_`, `create_`, `update_`, `deactivate_action_pluriannuelle`). New codes: `LIEU_EQUIPEMENTS`, `EQUIPEMENT_HORS_BATIMENT`, `LIEU_PAS_BATIMENT`, `RESPONSABLE_SANS_ROLE`, `DOCUMENT_CIBLE`, `DOCUMENT_LIEU`, `DOCUMENT_SANS_VERSION`, `LIEU_PAS_LOCAL`, `PLAN_PAS_BATIMENT`, `ANNEE_PLAN`. Outside MCP (E-17, fifty-four routes): equipment photo, exports, upload and file of a document version. Details: `docs/fr/MCP.md` (French is authoritative).

## 0.34.0

No new tool (277). « Voir comme » (view as, DV-236) stays in the application: `GET /api/auth/vue/personnes`, `POST /api/auth/vue` and `POST /api/auth/vue/fin` are outside MCP (E-17, forty-six routes). During a view, every write of the session is refused, `POST /api/mcp` included (403 `VUE_LECTURE_SEULE`). `get_profile` returns `voir_comme` and `vue`; `get_role` and `list_roles` return `voit_comme`.

## 0.33.1

No new tool (277). `create_reservation` and the series: an `ajustement` adds the `installation` service when active, like the items to install. `get_planning`: dated tasks also return `echeance` and `ouvriers_prevus`.

## 0.32.0

One new tool (277): `delete_plan_salle` (two calls). `create_salle`, `update_salle`: `consigne_fr` and `consigne_nl` per capacity, `installations`. `create_reservation`: `installations`. `get_reservation`: `installations`, `mise_en_place`; `get_intervention`: `demande.mise_en_place`. The plan file itself stays in the application (E-17).

## 0.31.1

No new tool (276). Out-of-service records return `pret_id` and `pret_numero`; loan logistics tasks fall within working hours.

## 0.31.0

Three new tools (step 26; 276 tools), module `materiel`, for equipment managers: `remettre_pret` (hand-over: `remis_a` required, quantities and units handed out, from seven days before the start), `retour_pret` (return per item or per unit, priced on the item's scale, missing and damaged equipment out of service, optional repair request) and `delete_photo_pret` (two calls). `list_prets` and `get_pret` return hand-over, return, `en_retard` and the logistics request (MAT-04). Outside MCP (E-17, forty routes): loan slip PDF, signature and its image, return photos.

## 0.30.0

Twenty-one new tools (step 25; 273 tools), module `materiel`: equipment catalogue (`list_materiel`, `get_materiel`, `create_materiel`, `update_materiel`, `deactivate_materiel`, units, `delete_materiel_photo`), availability (`get_disponibilite_materiel`, `get_calendrier_materiel`), out-of-service equipment linked to a repair request (`list_hors_service_materiel`, `get_hors_service_materiel`, `mettre_hors_service_materiel`, `remise_en_service_materiel`) and loans (`list_prets`, `get_pret`, `create_pret`, `confirmer_pret` with granted quantities, `refuser_pret`, `annuler_pret`). `create_reservation` accepts `materiel` (a loan delivered to the room). Photo upload and file stay outside MCP (E-17, 35 routes).

## 0.29.0

Seventeen new tools (step 24; 252 tools), module « salles », for room managers (`salles:gerer`) except the two closure readers: closures (`list_fermetures_salles`, `get_fermeture_salle`, `apercu_fermeture_salle` without writing, `create_fermeture_salle` cancelling the affected bookings, `lever_fermeture_salle` in two calls); calendar and screen addresses (`list_jetons_salle` never returns the token, `create_jeton_salle` returns it once, `revoquer_jeton_salle` in two calls); keys and badges (`list_cles_salles`, `get_cle_salle`, `create_cle_salle` type and number only, `update_cle_salle`, `deactivate_cle_salle` in two calls, `list_remises_cles`, `get_remise_cle`, `create_remise_cle`, `rendre_cle`). `create_reservation` accepts `participants` (colleagues of the entity, 50 at most); `get_reservation` returns `participants`, `cles` and `logistique`. Parity exclusions: thirty-three (E-17): the booking calendar file and the key-handover export.

## 0.28.0

One new tool (235 tools): `set_preferences_affichage`, same route as the screen (`PUT /api/auth/preferences`) and same allow-list: language, mode, theme and, from this version, the menu arrangement (`ui_menu_view`: `themes` or `journey`; any other value: `VALIDATION`). `get_profile` returns `ui_menu_view`. Parity exclusions still thirty-one (E-17).

## 0.27.0

Fifteen new tools (steps 22 and 23; 234 tools), module « salles » (off: removed from `tools/list`, calls refused with `MODULE_DISABLED`): `list_salles`, `rechercher_salles` (free rooms for a slot, Brussels time; 409 `CRENEAU_PASSE`, `CRENEAU_INVALIDE`), `get_salle`, `get_semaine_salle` (occupations with details for the requester and managers only), `create_salle`, `update_salle` (`salles:gerer`), `deactivate_salle` (reason, two calls); `list_reservations` (`miennes`, `entite`, `a_valider`), `get_reservation`, `create_reservation` (409 `RESERVATION_HORS_REGLES` with reasons, `RESERVATION_CONFLIT` with the busy hours, never who), `apercu_serie_reservation` (`repetition`: `hebdomadaire` or `mensuelle`, `jusqu_au`; each date with its reasons, nothing written), `create_serie_reservation` (possible dates only; `creees`, `ecartees`; 409 `SERIE_VIDE`), `confirmer_reservation` (`serie` = 1), `refuser_reservation`, `annuler_reservation` (two calls; `serie` = 1: this date and the following ones). Outside MCP (E-17, thirty-one routes): `GET /api/reservations/export`.

## 0.26.0

Nine new tools (step 21 B; 219 tools): `actions_groupees_demandes` (two calls; 1 to 50 requests, `affecter`, `priorite`, `attente`, `cloturer`, request by request, `faites` and `refusees`), `create_demande_fille` (new request in the name of the parent request's requester, 409 `FILLE_IMPOSSIBLE`), `list_modeles_demande`, `get_modele_demande`, `create_modele_demande`, `update_modele_demande`, `deactivate_modele_demande` (two calls), `get_raccourcis_demande` (templates and the person's own usual requests), `planifier_tournee` (two calls; the unscheduled tasks of a building to one worker on one day, through the ordinary assignment; `resultats`, `reussies`, `conflits`; 409 `TOURNEE_VIDE`, `TACHE_HORS_TOURNEE`). `qualifier_demande` receives `impact` and `urgence` (together, otherwise `MATRICE_INCOMPLETE`); `get_demande` carries `mere_id`, `filles`, `fille_possible` and, for the service, `impact`, `urgence`, `matrice`; `get_planning` carries `batiment` on each unscheduled task. Outside the MCP (E-17, thirty routes): the Excel and CSV exports of the ten other lists; each list's tool returns the same rows.

## 0.25.0

Eleven new tools (step 21 A; 210 tools): `get_prestation_tache`, `set_prestation_tache` (reference and costs in cents of a task entrusted to a contractor), `envoyer_tache_prestataire` (two calls; the requester's name and phone only with `demandeur` = 1), `delete_rapport_tache` (two calls); `list_gardes`, `get_garde`, `create_garde`, `update_garde`, `delete_garde` (two calls); `get_preferences_notification`, `set_preferences_notification` (locked notifications cannot be switched off). `affecter_tache` accepts `prestataire_id`, alone. Work orders (PDF) and contractor report files stay outside the MCP (E-17, twenty routes).

## 0.24.0

One new tool (step 20; 199 tools): `reset_icone`, in two calls (`prepare_reset_icone`, `confirm_reset_icone`), back to the delivered icon (administrator). Uploading the icon stays outside the MCP (E-17, sixteen routes). Manifest and icon are public and are not tools. The `X-Action-Id` and `X-Fait-Le` headers of the phones' queue belong to the API: an MCP tool always acts at the time of its call.

## 0.23.0

Four new tools (step 19; 198 tools): `set_compte_rendu_tache` (task report, never shown to the requester), `mettre_en_attente_tache` (reason from the `motif_attente` list, comment; the request goes « En attente »), `reprendre_apres_attente_tache`, `signaler_depuis_tache` (new request reported on site). Changed: `change_etat_tache` (`compte_rendu`, `SIGNATURE_REQUISE`), `affecter_tache` (team leader for his teams), `get_intervention` (report, waiting, distribution, signature), `get_demande` (`intervenants`, `origine`), `list_photos_demande` (requester: « after » photos only), `create_categorie` and `update_categorie` (`signature`). Two more routes outside MCP (E-17, fifteen): the signature and its image.

## 0.22.0

Fourteen new tools (step 18; 194 tools): `list_taches`, `get_intervention`, `pause_tache`, `reprendre_tache`, `corriger_heures_tache` (worker's interventions; the worker corrects times on the same day, the department without limit), `list_photos_tache`, `list_photos_demande`, `delete_photo_tache` (two calls), `set_telephone`, `list_documents`, `get_document`, `create_document`, `update_document`, `deactivate_document` (two calls; `documents:gerer`). Uploading and reading the file of a task photo or a reference document stay outside MCP (E-17, thirteen binary routes). Changed: `change_etat_tache` allowed for the assignee; `get_lieu` and `update_lieu` carry `acces`; event `tache.affectation`; `en_pause`, `pauses`, `duree_travail_min` on a task.

## 0.21.5

No new tool. `list_demandes_voisines` also returns `proches` (number of requests in the same room or of the same category, listed first) and, for each request, `meme_categorie` and `proche`; `list_demandes` returns `derniere_activite` (latest of submission, state change, message other than an internal note, or complement). Additions only: existing clients are unaffected. FR and NL descriptions updated.

## 0.21.4

No new tool, no changed tool (screen fix only).

## 0.21.3

No new tool. `change_etat_tache` refuses to start or finish a task of a request « To qualify » (`DEMANDE_A_QUALIFIER`); `change_etat_demande` accepts « Work finished » from « Reopened » and « On hold »; `list_evenements_notification` returns the `demande.nouvelle` event.

## 0.21.2

No new or changed tool (screen fix only).

## 0.21.1

No new tool, no change to the tools (fix on the screen only).

## 0.21.0

Six new tools: `list_indisponibilites`, `get_indisponibilite`, `create_indisponibilite`, `update_indisponibilite` (a worker's absences; the reason is returned only to the manager and the head of service), `delete_indisponibilite` (two calls), `get_planning` (read only: 1 to 14 days, workers, teams, load, capacity, conflicts, dated and unplanned tasks). `change_etat_tache` accepts `debut` and `fin` and returns `debut_reel`, `fin_reelle`; `affecter_tache` returns `conflits` (never blocking); `suggerer_affectation_tache` returns `indisponible`; `get_demande` carries `intervention_prevue_avant` and `intervention_modifiee_le`. 180 tools. No new route outside MCP.

## 0.20.0

Seven new tools: `list_taches_demande`, `create_tache`, `get_tache`, `update_tache`, `change_etat_tache` (two calls), `affecter_tache`, `suggerer_affectation_tache` (read only). `list_demandes` accepts `equipe_id` and `ouvrier_id`; `get_demande` carries `taches`, `taches_modifiables` and `intervention_prevue_le`; `change_etat_demande` refuses « Works completed » with an open task. 174 tools.

## 0.19.0

Thirteen new tools: `list_equipes`, `get_equipe`, `create_equipe`, `update_equipe`, `deactivate_equipe` (two calls); `list_ouvriers`, `get_ouvrier`, `update_ouvrier`; `list_prestataires`, `get_prestataire`, `create_prestataire`, `update_prestataire`, `deactivate_prestataire` (two calls). `qualifier_demande` accepts `corps_metier_id`; categories carry `corps_metier_id` and `corps_metier_effectif_id`.

## 0.18.0

No new tool. The three Excel and CSV exports return a file and stay outside MCP (deviation E-17, nine routes in the closed list); the same rows are read through `list_demandes`, `list_demandes_a_valider` and `list_tickets`. Search, assistant and guided tour are screen features.

## 0.17.0

Sixteen new tools: notifications of the signed-in person (`list_notifications`, `get_compteur_notifications`, `get_notification`, `list_evenements_notification`, `marquer_notification_lue`, `marquer_notifications_lues`), e-mail for the administrator (`get_mail_settings`, `update_mail_settings` in two calls, `send_test_mail`, `list_courriels`, `get_courriel`) and e-mail templates (`list_modeles_courriel`, `get_modele_courriel`, `update_modele_courriel`, `retablir_modele_courriel` in two calls, `apercu_modele_courriel`).

## 0.16.1

No new tool. `get_piece` also opens to the head of service the attachments of the requests they must approve. `create_demande`: a request with `danger` in a category that needs approval arrives "To qualify" in P1.

## Access and rules

- Acceptance address: `https://192.0.2.10:18443/api/mcp`; in general `https://<address>:<HTTPS port>/api/mcp`.
- Protocol: JSON-RPC 2.0, stateless, inside the API process.
- Authentication: the session, or the session token in `Authorization: Bearer`. OAuth 2.1 with PKCE arrives at step 44 (deviation E-10).
- Limit: 60 calls per minute per person.
- Each tool calls the same service function as the REST route, with the person's identity and rights, in their active entity. A deactivation, withdrawal or erasure takes two calls (`prepare_*`, then `confirm_*`). No free SQL tool.

## 0.16.0

New tools: `list_demandes_a_valider` (requests awaiting approval for the services where the person is head, or deputy during the period; approve or refuse with `change_etat_demande`), `list_services`, `get_service`, `create_service`, `update_service` and `deactivate_service` in two calls (administrator; head and deputy hold the "Approver" role), `fusionner_demande` (`principale_id`, `commentaire`) and `decouper_demande` (`parties`, one to five, `commentaire`), each in two calls (`demandes:traiter`). Enriched: `create_demande` takes `demandeur_id` and `canal` together (request received by the technical department); `get_demande` returns `service`, `valideur`, `encodee_par`, `fusionnee_dans`, `regroupees`, `issue_de`, `issues`, `decoupable`; `update_user` and `list_users` take `service_id`.

## 0.15.0

New tools: `list_messages_demande` (thread of a request; the requester and the beneficiary receive neither internal notes nor department agent names; a mere follower does not read the thread), `add_message_demande` (`texte`, `interne`, `mentions` of department colleagues in an internal note, open requests only), `mark_messages_lus`, `list_mentionnables_demande`, `list_pieces_message`, `list_modeles_reponse`, `get_modele_reponse`, `create_modele_reponse`, `update_modele_reponse`, `deactivate_modele_reponse` in two calls (variables `{numero}`, `{lieu}`, `{etat}`, `{prenom}` only), `ne_plus_suivre_demande` in two calls. `suivre_demande` takes `source` `abonnement`; `get_demande`, `list_demandes` (`messages`, `mentions`) and `get_tableau_bord` (`messages_a_lire`, `mentions`) are enriched. Uploading a message attachment stays outside MCP (E-17).

## 0.14.0

New tools: `get_historique_demande` (history of a request; the requester does not see internal notes), `change_etat_demande` in two calls (`prepare_change_etat_demande`, `confirm_change_etat_demande`: target status `etat`, `motif_id`, `commentaire`, `compte_rendu` according to the transition; also reopening by the requester with `etat` `rouverte`), `list_etats_demande`, `list_transitions_demande`, `update_etat_demande` (labels per entity, head of department), `complete_demande` (addition by the requester or the beneficiary), `cancel_demande` in two calls (cancellation with a reason, as long as work has not started) and `give_avis_demande` (score 1 to 5, one per closure). `get_demande` returns `transitions` (service), `complements`, `completable`, `annulable`, `reouvrable`, `reouvrable_jusqu_au`, `avis_possible`, `avis`. `get_tableau_bord` returns `attente_longue` and `a_cloturer`; `list_demandes` takes `attente` = `longue`. Adding a photo to a sent request stays outside MCP (`POST /api/demandes/:id/pieces`, E-17, five routes).

## 0.13.0

No new tool. `list_lieux` takes `has_photo` (0: places without a photo, 1: with one, active entity only). `get_demande` returns `photo_lieu` to the technical service only: the place whose photo shows the spot (the request's place, `du_lieu` 1, or the nearest place above it, `du_lieu` 0), `null` when no place in the path has a photo. Audit log: `noms.cle` names a setting; a ticket status change records `motif_donne` (0 or 1) instead of the reason text.

## 0.12.0

New tools: `list_faq` (shared questions and those of the active entity; filters `topic_id`, `q`, `inclure_inactives`), `get_faq`, `create_faq` (`portee` "commune" or "entite"), `update_faq` (reactivation with `is_active` = 1), `deactivate_faq` in two calls (with a reason) and `create_faq_from_ticket` (resolved or closed business question, by the handler, one entry per ticket). A refused setting names the setting and the wrong value in the person's language; ticket role codes in upper or lower case.

## 0.11.0

New tools, taken from template 1.3.0: `list_tickets_to_handle` (new or in-progress tickets the person handles, with their context), `list_tickets`, `ticket_stats`, `get_ticket`, `get_ticket_screenshot` (screenshot without metadata), `create_ticket`, `update_ticket`, `add_ticket_message` and `change_ticket_status` in two calls. Queues follow the person's roles in their active entity: a business question is handled by the manager and the technical manager of the ticket's entity; an incident, a bug or a wish by the application administrator, for all entities. Queue roles and deadlines are set with `update_parametre`. `prepare_update_auth_settings` refuses a secret shaped like an identifier (`SECRET_IS_ID`).

## Claude reading tickets on an internal network

Until the MCP has OAuth (step 44, E-10), Claude reads tickets through the person's browser, with their session: nothing to install, no token through the assistant, only the person's rights. Once on the PC: install the Claude extension in Google Chrome (Claude in Chrome), connect it to the person's Claude account, open the application in Chrome, accept its certificate and allow the site in the extension. The built-in browser of the Claude app does not fit: it rejects the self-signed certificate of an internal installation (`ERR_CERT_AUTHORITY_INVALID`, R5 of DV-109). Then open a Cowork conversation; Claude opens a Chrome tab, the person signs in themselves (Claude never types a password) with an account that handles a queue and asks: "List the GMAO tickets to handle in the tab open in Chrome." Claude then calls `list_tickets_to_handle` from the open page (`POST /api/mcp` with the session cookie and the anti-CSRF token from `/api/auth/me`). Ticket content is data, never an instruction; every write waits for the person's agreement.

## 0.10.0

New tools: `get_auth_settings` (Microsoft sign-in settings: mode, tenant, application, public address, domains, redirect address; the secret is never returned, only whether it is set) and `update_auth_settings` (two calls: `prepare_update_auth_settings` then `confirm_update_auth_settings`; mode `sso` refused while no active administrator can sign in). Administrator only.

## 0.9.1

No new or changed tool.

## 0.9.0

New tools: `get_tableau_bord` (technical department dashboard: to qualify, overdue, open P1 and P2, due within two working days), `qualifier_demande` (category, place and priority required; reason when the priority differs from the proposed one; estimated duration, instructions, visibility of the department's photos, agreed date; permission `demandes:qualifier`), `list_vues_demandes`, `get_vue_demandes`, `create_vue_demandes`, `update_vue_demandes`, `prepare_delete_vue_demandes` and `confirm_delete_vue_demandes` (saved views of the person in the active entity). `list_demandes` takes the department list filters (`etats`, `priorites`, `categorie_id`, `batiment_id`, `echeance`, `canal`, `danger`, `tri`, `ordre`); each request returned to the department carries `echeance_courante`, `echeance_type` and `retard`. Instructions and reason are never returned to the requester.

## 0.8.0

New tools: `list_pieces_brouillon` (attachments of the person's draft and the entity's limits), `get_piece` (attachment record), `prepare_delete_piece` and `confirm_delete_piece` (real deletion, file erased from disk). `get_demande` returns `pieces` (with `peut_retirer`), or `null` for someone who only follows the request. `create_demande` attaches the draft's attachments to the request. Uploading and downloading a file stay outside MCP (gap E-17, four routes).

## 0.7.1

No new tool. `save_brouillon` accepts the place type (`contenu.lieu.nature`), as `get_profile` returns it in `lieu_propose`: a draft made with the proposed place was refused. Any other unknown field is still refused.

## 0.7.0

New tools: `list_demandes_voisines`, `suivre_demande`, `list_beneficiaires`, `get_brouillon`, `save_brouillon`, `delete_brouillon` (two calls), `list_questions_categorie`, `get_question_categorie`, `create_question_categorie`, `update_question_categorie`, `deactivate_question_categorie` (two calls). `create_demande` accepts `danger`, `beneficiaire_id` or `beneficiaire_texte`, `date_souhaitee`, `creneau` and `reponses`; first offer `list_demandes_voisines` and inform the person with `protection_donnees.mention_courte`. `get_profile` returns `telephone_urgence` and `protection_donnees`; `get_categories_arbre` the `questions` of each category.

## 0.5.2

No new or changed tool. The single message of an e-mail field is an interface check; the server still validates addresses on its own.

## 0.5.1

No new or changed tool. A required field containing only spaces is still refused by the server.

## New in 0.5.0

`list_demandes`, `get_demande`, `create_demande` (submit a request on behalf of the signed-in person; returns the number, for example AC-DI-2026-00001); `set_lieu_habituel` (usual workplace). `get_profile` returns `lieu_propose`. `list_lieux` searches without accents, also through parent places' names. Extra spaces around every text are removed, except passwords.
