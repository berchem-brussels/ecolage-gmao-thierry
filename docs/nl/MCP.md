# MCP-server

Versie van de toepassing: **0.38.1** · Bijgewerkt op 31/12/2026 · De Franse tekst is rechtsgeldig (`docs/fr/MCP.md`).

## 0.38.1 (verbetering)

Geen nieuwe tool (345). `simuler_import` en `executer_import`: een regel onder een geweigerde bovenliggende regel vermeldt welke regel eerst te verbeteren.

## 0.38.0 (stap 32, imports en QR-codes)

Vijf nieuwe tools (345): `list_imports`, `simuler_import` (schrijft niets), `executer_import` (hoogstens 2 000 regels; een bekende regel wordt niet gewijzigd en niet dubbel aangemaakt; diensten en medewerkers: enkel de beheerder), `lire_code_qr` (plaats of uitrusting van een QR-code) en `list_lieux_user` (gewone werkplek van een persoon, beheerder). Buiten MCP (E-17, vierenzestig routes): het te importeren bestand en het Excel-model.

## 0.37.0 (stappen 30 en 31, wettelijke keuringen en meters)

Negenentwintig nieuwe tools (340): soorten keuringen met gedateerde wettelijke versies (`list_types_controle`, `get_type_controle`, `create_type_controle`, `update_type_controle`, `ajouter_version_type_controle`, `noter_relecture_type_controle`, `deactivate_type_controle` in twee oproepen), keuringen (`list_controles`, `get_controle`, `create_controle`, `update_controle`, `deactivate_controle` en `annuler_passage_controle` in twee oproepen, `enregistrer_passage_controle`, `list_remarques_controle`, `lever_remarque_controle`, `rouvrir_remarque_controle`, `creer_fiche_remarque_controle`, `get_conformite_batiments`), meters (`list_compteurs`, `get_compteur`, `create_compteur`, `update_compteur`, `deactivate_compteur` en `annuler_releve_compteur` in twee oproepen, `list_releves_compteur`, `enregistrer_releve_compteur`, `remplacer_compteur`, `get_consommation`). Een preventief plan kan starten op basis van een urenteller (`compteur_id`, `seuil_pas`, `prochain_seuil`). Buiten MCP (E-17, tweeënzestig routes): vijf exports, opladen en downloaden van een keuringsverslag.

## 0.36.0 (stappen 28 en 29, preventief)

Elf nieuwe tools (311): preventieve plannen (`list_plans_preventifs`, `get_plan_preventif`, `create_plan_preventif`, `update_plan_preventif`, `deactivate_plan_preventif` in twee oproepen), aanmaak van de fiches (`lancer_generation_preventive`, `generer_fiche_preventive`), jaarkalender (`get_calendrier_preventif`), controlelijsten van een taak (`get_controles_tache`, `repondre_controles_tache`, `creer_fiche_corrective`). `change_etat_tache` weigert « terminee » zolang een punt geen antwoord heeft (`CONTROLES_INCOMPLETS`); `get_tableau_bord` geeft `preventif_proche`. Buiten MCP (E-17, vijfenvijftig routes): export van de plannen, dezelfde regels via `list_plans_preventifs`.

## 0.35.0 (stap 27, patrimonium)

Drieëntwintig nieuwe tools (300): uitrustingen (`list_`, `get_`, `create_`, `update_`, `deactivate_equipement`, `delete_equipement_photo`), uitrusting van een aanvraag (`equipement_id` in `create_demande`, `qualifier_demande`, `list_demandes_voisines`), geschiedenis (`get_historique_equipement`, `get_historique_lieu`), fiche van een gebouw (`get_fiche_batiment`, `update_fiche_batiment`), « Mijn gebouw » (`get_mon_batiment`), documenten met versies (`list_`, `get_`, `create_`, `update_`, `deactivate_document_patrimoine`), verdiepingsplannen (`get_plans_etage`), meerjarig onderhoudsplan (`list_actions_pluriannuelles`, `get_synthese_plan_pluriannuel`, `get_`, `create_`, `update_`, `deactivate_action_pluriannuelle`). Nieuwe codes: `LIEU_EQUIPEMENTS`, `EQUIPEMENT_HORS_BATIMENT`, `LIEU_PAS_BATIMENT`, `RESPONSABLE_SANS_ROLE`, `DOCUMENT_CIBLE`, `DOCUMENT_LIEU`, `DOCUMENT_SANS_VERSION`, `LIEU_PAS_LOCAL`, `PLAN_PAS_BATIMENT`, `ANNEE_PLAN`. Buiten MCP (E-17, vierenvijftig routes): foto van een uitrusting, exports, opladen en bestand van een documentversie. Details: `docs/fr/MCP.md`.

## 0.34.0

Geen nieuwe tool (277). « Voir comme » (bekijken als, DV-236) blijft in de toepassing: `GET /api/auth/vue/personnes`, `POST /api/auth/vue` en `POST /api/auth/vue/fin` vallen buiten MCP (E-17, zesenveertig routes). Tijdens een weergave wordt elke schrijfbewerking van de sessie geweigerd, `POST /api/mcp` inbegrepen (403 `VUE_LECTURE_SEULE`). `get_profile` geeft `voir_comme` en `vue`; `get_role` en `list_roles` geven `voit_comme`.

## 0.33.1

Geen nieuwe tool (277). `create_reservation` en de reeks: een `ajustement` voegt de dienst `installation` toe als die actief is, zoals de te installeren elementen. `get_planning`: gedateerde taken geven ook `echeance` en `ouvriers_prevus`.

## 0.32.0

Eén nieuwe tool (277): `delete_plan_salle` (twee oproepen). `create_salle`, `update_salle`: `consigne_fr` en `consigne_nl` per capaciteit, `installations`. `create_reservation`: `installations`. `get_reservation`: `installations`, `mise_en_place`; `get_intervention`: `demande.mise_en_place`. Het plan zelf (bestand) blijft in de toepassing (E-17).

## 0.31.1

Geen nieuwe tool (276). De buiten-dienststellingen geven `pret_id` en `pret_numero` terug; logistieke taken van een uitlening vallen binnen de werkuren.

## 0.31.0

Drie nieuwe tools (stap 26; 276 tools), module `materiel`, voor wie het materiaal beheert: `remettre_pret` (afgifte: `remis_a` vereist, uitgaande hoeveelheden en eenheden, vanaf zeven dagen vóór het begin), `retour_pret` (terugkeer per artikel of per eenheid, berekening volgens het tarief van het artikel, ontbrekend en beschadigd materiaal buiten dienst, herstelaanvraag op keuze) en `delete_photo_pret` (twee oproepen). `list_prets` en `get_pret` geven de afgifte, de terugkeer, `en_retard` en de logistieke aanvraag (MAT-04). Buiten MCP (E-17, veertig routes): uitleenbon in PDF, handtekening en haar beeld, foto's van de terugkeer.

## 0.30.0

Eenentwintig nieuwe tools (stap 25; 273 tools), module `materiel`: catalogus van het materiaal (`list_materiel`, `get_materiel`, `create_materiel`, `update_materiel`, `deactivate_materiel`, eenheden, `delete_materiel_photo`), beschikbaarheid (`get_disponibilite_materiel`, `get_calendrier_materiel`), materiaal buiten dienst gekoppeld aan een herstelaanvraag (`list_hors_service_materiel`, `get_hors_service_materiel`, `mettre_hors_service_materiel`, `remise_en_service_materiel`) en uitleningen (`list_prets`, `get_pret`, `create_pret`, `confirmer_pret` met toegestane hoeveelheden, `refuser_pret`, `annuler_pret`). `create_reservation` aanvaardt `materiel` (een uitlening geleverd aan de zaal). Opladen en bestand van de foto blijven buiten MCP (E-17, 35 routes).

## 0.29.0

Zeventien nieuwe hulpmiddelen (stap 24; 252), module « salles », voor wie de zalen beheert (`salles:gerer`) behalve de twee leesfuncties van sluitingen: sluitingen (`list_fermetures_salles`, `get_fermeture_salle`, `apercu_fermeture_salle` zonder schrijven, `create_fermeture_salle` die de betrokken reservaties annuleert, `lever_fermeture_salle` in twee oproepen); agenda- en schermadressen (`list_jetons_salle` geeft nooit het token, `create_jeton_salle` geeft het één keer, `revoquer_jeton_salle` in twee oproepen); sleutels en badges (`list_cles_salles`, `get_cle_salle`, `create_cle_salle` alleen type en nummer, `update_cle_salle`, `deactivate_cle_salle` in twee oproepen, `list_remises_cles`, `get_remise_cle`, `create_remise_cle`, `rendre_cle`). `create_reservation` aanvaardt `participants` (collega's van de entiteit, hoogstens 50); `get_reservation` geeft `participants`, `cles` en `logistique`. Uitzonderingen op de pariteit: drieëndertig (E-17): het agendabestand van een reservatie en de export van de uitgegeven sleutels.

## 0.28.0

Eén nieuw hulpmiddel (235): `set_preferences_affichage`, zelfde route als het scherm (`PUT /api/auth/preferences`) en zelfde witte lijst: taal, modus, thema en voortaan de ordening van het menu (`ui_menu_view`: `themes` of `journey`; andere waarde: `VALIDATION`). `get_profile` geeft `ui_menu_view` terug. Uitzonderingen op de pariteit: nog steeds eenendertig (E-17).

## 0.27.0

Vijftien nieuwe tools (stappen 22 en 23; 234 tools), module « salles » (uitgeschakeld: weg uit `tools/list`, oproep geweigerd met `MODULE_DISABLED`): `list_salles`, `rechercher_salles` (vrije zalen voor een tijdslot, uur van Brussel; 409 `CRENEAU_PASSE`, `CRENEAU_INVALIDE`), `get_salle`, `get_semaine_salle` (bezettingen met details alleen voor de aanvrager en wie beheert), `create_salle`, `update_salle` (`salles:gerer`), `deactivate_salle` (reden, twee oproepen); `list_reservations` (`miennes`, `entite`, `a_valider`), `get_reservation`, `create_reservation` (409 `RESERVATION_HORS_REGLES` met redenen, `RESERVATION_CONFLIT` met de bezette uren, nooit wie), `apercu_serie_reservation` (`repetition`: `hebdomadaire` of `mensuelle`, `jusqu_au`; elke datum met zijn redenen, niets geschreven), `create_serie_reservation` (alleen de mogelijke datums; `creees`, `ecartees`; 409 `SERIE_VIDE`), `confirmer_reservation` (`serie` = 1), `refuser_reservation`, `annuler_reservation` (twee oproepen; `serie` = 1: deze datum en de volgende). Buiten MCP (E-17, eenendertig routes): `GET /api/reservations/export`.

## 0.26.0

Negen nieuwe tools (stap 21 B; 219 tools): `actions_groupees_demandes` (twee oproepen; 1 tot 50 aanvragen, `affecter`, `priorite`, `attente`, `cloturer`, aanvraag per aanvraag, `faites` en `refusees`), `create_demande_fille` (nieuwe aanvraag op naam van de aanvrager van de moederaanvraag, 409 `FILLE_IMPOSSIBLE`), `list_modeles_demande`, `get_modele_demande`, `create_modele_demande`, `update_modele_demande`, `deactivate_modele_demande` (twee oproepen), `get_raccourcis_demande` (modellen en gewone aanvragen van de persoon zelf), `planifier_tournee` (twee oproepen; niet-ingeplande taken van een gebouw aan één arbeider op één dag, via de gewone toewijzing; `resultats`, `reussies`, `conflits`; 409 `TOURNEE_VIDE`, `TACHE_HORS_TOURNEE`). `qualifier_demande` krijgt `impact` en `urgence` (samen, anders `MATRICE_INCOMPLETE`); `get_demande` geeft `mere_id`, `filles`, `fille_possible` en voor de dienst `impact`, `urgence`, `matrice`; `get_planning` geeft `batiment` bij elke niet-ingeplande taak. Buiten de MCP (E-17, dertig routes): de exports naar Excel en CSV van de tien andere lijsten; de tool van elke lijst geeft dezelfde regels.

## 0.25.0

Elf nieuwe tools (stap 21 A; 210 tools): `get_prestation_tache`, `set_prestation_tache` (referentie en kosten in cent van een taak die aan een aannemer is toevertrouwd), `envoyer_tache_prestataire` (twee oproepen; naam en telefoon van de aanvrager alleen met `demandeur` = 1), `delete_rapport_tache` (twee oproepen); `list_gardes`, `get_garde`, `create_garde`, `update_garde`, `delete_garde` (twee oproepen); `get_preferences_notification`, `set_preferences_notification` (vergrendelde meldingen kunnen niet uitgeschakeld worden). `affecter_tache` aanvaardt `prestataire_id`, alleen. Werkbonnen (PDF) en bestanden van verslagen blijven buiten de MCP (E-17, twintig routes).

## 0.24.0

Eén nieuwe tool (stap 20; 199 tools): `reset_icone`, in twee oproepen (`prepare_reset_icone`, `confirm_reset_icone`), terug naar het geleverde pictogram (beheerder). Het opladen van het pictogram blijft buiten de MCP (E-17, zestien routes). Manifest en pictogram zijn publiek en geen tools. De headers `X-Action-Id` en `X-Fait-Le` van de wachtrij van de telefoons horen bij de API: een MCP-tool handelt altijd op het uur van zijn oproep.

## 0.23.0

Vier nieuwe tools (stap 19; 198 tools): `set_compte_rendu_tache` (verslag van de taak, nooit aan de aanvrager), `mettre_en_attente_tache` (reden uit de lijst `motif_attente`, toelichting; de aanvraag gaat naar « In wacht »), `reprendre_apres_attente_tache`, `signaler_depuis_tache` (nieuwe aanvraag ter plaatse gemeld). Gewijzigd: `change_etat_tache` (`compte_rendu`, `SIGNATURE_REQUISE`), `affecter_tache` (ploegbaas voor zijn ploegen), `get_intervention` (verslag, wachten, verdeling, handtekening), `get_demande` (`intervenants`, `origine`), `list_photos_demande` (aanvrager: enkel foto's „na”), `create_categorie` en `update_categorie` (`signature`). Twee routes meer buiten de MCP (E-17, vijftien): de handtekening en haar afbeelding.

## 0.22.0

Veertien nieuwe tools (stap 18; 194 tools): `list_taches`, `get_intervention`, `pause_tache`, `reprendre_tache`, `corriger_heures_tache` (interventies van de arbeider; de uren verbetert de arbeider op dezelfde dag, de dienst zonder limiet), `list_photos_tache`, `list_photos_demande`, `delete_photo_tache` (twee oproepen), `set_telephone`, `list_documents`, `get_document`, `create_document`, `update_document`, `deactivate_document` (twee oproepen; `documents:gerer`). Het toevoegen en lezen van het bestand van een taakfoto of een referentiedocument blijft buiten MCP (E-17, dertien binaire routes). Gewijzigd: `change_etat_tache` toegelaten voor de uitvoerder; `get_lieu` en `update_lieu` met `acces`; gebeurtenis `tache.affectation`; `en_pause`, `pauses`, `duree_travail_min` op een taak.

## 0.21.5

Geen nieuw hulpmiddel. `list_demandes_voisines` geeft ook `proches` (aantal aanvragen in hetzelfde lokaal of van dezelfde categorie, vooraan in de lijst) en, per aanvraag, `meme_categorie` en `proche`; `list_demandes` geeft `derniere_activite` (indiening, statuswijziging, bericht buiten interne nota of aanvulling, de meest recente). Enkel toevoegingen: een bestaande client wordt niet geraakt. Beschrijvingen FR en NL aangevuld.

## 0.21.4

Geen nieuwe tool, geen gewijzigde tool (enkel correctie van het scherm).

## 0.21.3

Geen nieuwe tool. `change_etat_tache` weigert een taak van een aanvraag « Te kwalificeren » te starten of te beëindigen (`DEMANDE_A_QUALIFIER`); `change_etat_demande` aanvaardt « Werken beëindigd » vanuit « Heropend » en « In wacht »; `list_evenements_notification` geeft de gebeurtenis `demande.nouvelle`.

## 0.21.2

Geen nieuwe of gewijzigde tool (alleen een correctie van het scherm).

## 0.21.1

Geen nieuwe tool, geen wijziging van de tools (correctie enkel op het scherm).

## 0.21.0

Zes nieuwe tools: `list_indisponibilites`, `get_indisponibilite`, `create_indisponibilite`, `update_indisponibilite` (afwezigheden van een arbeider; de reden wordt enkel aan de beheerder en de verantwoordelijke gegeven), `delete_indisponibilite` (twee oproepen), `get_planning` (enkel lezen: 1 tot 14 dagen, arbeiders, ploegen, belasting, capaciteit, conflicten, geplande en niet-geplande taken). `change_etat_tache` aanvaardt `debut` en `fin` en geeft `debut_reel`, `fin_reelle`; `affecter_tache` geeft `conflits` (nooit blokkerend); `suggerer_affectation_tache` geeft `indisponible`; `get_demande` bevat `intervention_prevue_avant` en `intervention_modifiee_le`. 180 tools. Geen nieuwe route buiten MCP.

## 0.20.0

Zeven nieuwe tools: `list_taches_demande`, `create_tache`, `get_tache`, `update_tache`, `change_etat_tache` (twee oproepen), `affecter_tache`, `suggerer_affectation_tache` (enkel lezen). `list_demandes` krijgt `equipe_id` en `ouvrier_id`; `get_demande` draagt `taches`, `taches_modifiables` en `intervention_prevue_le`; `change_etat_demande` weigert « Werken beëindigd » met een open taak. 174 tools.

## 0.19.0

Dertien nieuwe tools: `list_equipes`, `get_equipe`, `create_equipe`, `update_equipe`, `deactivate_equipe` (twee oproepen); `list_ouvriers`, `get_ouvrier`, `update_ouvrier`; `list_prestataires`, `get_prestataire`, `create_prestataire`, `update_prestataire`, `deactivate_prestataire` (twee oproepen). `qualifier_demande` ontvangt `corps_metier_id`; de categorieën dragen `corps_metier_id` en `corps_metier_effectif_id`.

## 0.18.0

Geen nieuwe tool. De drie exports naar Excel en CSV leveren een bestand en blijven buiten MCP (afwijking E-17, negen routes in de gesloten lijst); dezelfde regels lezen via `list_demandes`, `list_demandes_a_valider` en `list_tickets`. Zoeken, assistent en rondleiding zijn functies van het scherm.

## 0.17.0

Zestien nieuwe tools: meldingen van de aangemelde persoon (`list_notifications`, `get_compteur_notifications`, `get_notification`, `list_evenements_notification`, `marquer_notification_lue`, `marquer_notifications_lues`), e-mail voor de beheerder (`get_mail_settings`, `update_mail_settings` in twee oproepen, `send_test_mail`, `list_courriels`, `get_courriel`) en e-mailmodellen (`list_modeles_courriel`, `get_modele_courriel`, `update_modele_courriel`, `retablir_modele_courriel` in twee oproepen, `apercu_modele_courriel`).

## 0.16.1

Geen nieuwe tool. `get_piece` opent ook voor het diensthoofd de bijlagen van de aanvragen die het moet goedkeuren. `create_demande`: een aanvraag met `danger` in een categorie met goedkeuring komt « Te kwalificeren » binnen in P1.

## Toegang en regels

- Adres in acceptatie: `https://192.0.2.10:18443/api/mcp`; algemeen `https://<adres>:<HTTPS-poort>/api/mcp`.
- Protocol: JSON-RPC 2.0, zonder toestand, in het proces van de API.
- Authenticatie: de sessie, of het sessietoken in `Authorization: Bearer`. OAuth 2.1 met PKCE komt in stap 44 (afwijking E-10).
- Limiet: 60 oproepen per minuut en per persoon.
- Elke tool roept dezelfde dienstfunctie op als de REST-route, met de identiteit en de rechten van de persoon, in haar actieve entiteit. Een deactivering, intrekking of wissing gebeurt in twee oproepen (`prepare_*`, dan `confirm_*`). Geen tool voor vrije SQL.

## 0.16.0

Nieuwe tools: `list_demandes_a_valider` (aanvragen « Ter goedkeuring » van de diensten waarvan de persoon hoofd of vervanger tijdens zijn periode is; goedkeuren of weigeren met `change_etat_demande`), `list_services`, `get_service`, `create_service`, `update_service` en `deactivate_service` in twee oproepen (beheerder; hoofd en vervanger met de rol « Goedkeurder »), `fusionner_demande` (`principale_id`, `commentaire`) en `decouper_demande` (`parties`, één tot vijf, `commentaire`), elk in twee oproepen (`demandes:traiter`). Verrijkt: `create_demande` neemt `demandeur_id` en `canal` samen (aanvraag ontvangen door de technische dienst); `get_demande` geeft `service`, `valideur`, `encodee_par`, `fusionnee_dans`, `regroupees`, `issue_de`, `issues`, `decoupable`; `update_user` en `list_users` nemen `service_id`.

## 0.15.0

Nieuwe tools: `list_messages_demande` (berichten van een aanvraag; de aanvrager en de begunstigde krijgen geen interne nota's en geen namen van agenten van de dienst; wie alleen volgt, leest de berichten niet), `add_message_demande` (`texte`, `interne`, `mentions` van collega's van de dienst in een interne nota, enkel bij open aanvragen), `mark_messages_lus`, `list_mentionnables_demande`, `list_pieces_message`, `list_modeles_reponse`, `get_modele_reponse`, `create_modele_reponse`, `update_modele_reponse`, `deactivate_modele_reponse` in twee oproepen (enkel variabelen `{numero}`, `{lieu}`, `{etat}`, `{prenom}`), `ne_plus_suivre_demande` in twee oproepen. `suivre_demande` neemt `source` `abonnement`; `get_demande`, `list_demandes` (`messages`, `mentions`) en `get_tableau_bord` (`messages_a_lire`, `mentions`) zijn uitgebreid. Het opladen van een bijlage bij een bericht blijft buiten MCP (E-17).

## 0.14.0

Nieuwe tools: `get_historique_demande` (historiek van een aanvraag; de aanvrager ziet de interne notities niet), `change_etat_demande` in twee oproepen (`prepare_change_etat_demande`, `confirm_change_etat_demande`: eindstatus `etat`, `motif_id`, `commentaire`, `compte_rendu` volgens de overgang; ook heropenen door de aanvrager met `etat` `rouverte`), `list_etats_demande`, `list_transitions_demande`, `update_etat_demande` (benamingen per entiteit, verantwoordelijke), `complete_demande` (aanvulling door de aanvrager of de begunstigde), `cancel_demande` in twee oproepen (annuleren met een reden, zolang de werken niet begonnen zijn) en `give_avis_demande` (score 1 tot 5, één per afsluiting). `get_demande` geeft `transitions` (dienst), `complements`, `completable`, `annulable`, `reouvrable`, `reouvrable_jusqu_au`, `avis_possible`, `avis`. `get_tableau_bord` geeft `attente_longue` en `a_cloturer`; `list_demandes` krijgt `attente` = `longue`. Een foto toevoegen aan een verstuurde aanvraag blijft buiten de MCP (`POST /api/demandes/:id/pieces`, E-17, vijf routes).

## 0.13.0

Geen nieuw hulpmiddel. `list_lieux` krijgt `has_photo` (0: plaatsen zonder foto, 1: met foto, enkel de actieve entiteit). `get_demande` geeft enkel aan de technische dienst `photo_lieu`: de plaats waarvan de foto de plek toont (de plaats van de aanvraag, `du_lieu` 1, of de dichtstbijzijnde plaats erboven, `du_lieu` 0), `null` als geen plaats van het pad een foto heeft. Auditlogboek: `noms.cle` noemt een instelling; een statuswijziging van een ticket noteert `motif_donne` (0 of 1) in plaats van de tekst van de reden.

## 0.12.0

Nieuwe tools: `list_faq` (gemeenschappelijke vragen en die van de actieve entiteit; filters `topic_id`, `q`, `inclure_inactives`), `get_faq`, `create_faq` (`portee` « commune » of « entite »), `update_faq` (heractiveren met `is_active` = 1), `deactivate_faq` in twee oproepen (met reden) en `create_faq_from_ticket` (opgeloste of afgesloten functionele vraag, door de behandelaar, een item per ticket). Een geweigerde instelling noemt de instelling en de foute waarde in de taal van de persoon; rolcodes van de tickets in hoofd- of kleine letters.

## 0.11.0

Nieuwe tools, overgenomen uit het sjabloon 1.3.0: `list_tickets_to_handle` (nieuwe of lopende tickets die de persoon behandelt, met hun context), `list_tickets`, `ticket_stats`, `get_ticket`, `get_ticket_screenshot` (schermafbeelding zonder metagegevens), `create_ticket`, `update_ticket`, `add_ticket_message` en `change_ticket_status` in twee oproepen. De wachtrijen volgen de rollen van de persoon in zijn actieve entiteit: een functionele vraag wordt behandeld door de verantwoordelijke en de beheerder van de entiteit van het ticket; een incident, een bug of een wens door de beheerder van de toepassing, voor alle entiteiten. De rollen van de wachtrijen en de termijnen worden ingesteld met `update_parametre`. `prepare_update_auth_settings` weigert een geheim met de vorm van een id (`SECRET_IS_ID`).

## Tickets lezen door Claude op een intern netwerk

Zolang de MCP geen OAuth heeft (stap 44, E-10), leest Claude de tickets via de browser van de persoon, met haar sessie: niets te installeren, geen token via de assistent, alleen de rechten van de persoon. Eenmalig op de pc: installeer in Google Chrome de Claude-extensie (Claude in Chrome), koppel ze aan het Claude-account van de persoon, open de toepassing in Chrome, aanvaard haar certificaat en sta de site toe in de extensie. De ingebouwde browser van de Claude-app is niet geschikt: hij weigert het zelfondertekende certificaat van een interne installatie (`ERR_CERT_AUTHORITY_INVALID`, R5 van DV-109). Open daarna een Cowork-gesprek; Claude opent een tabblad in Chrome, de persoon meldt zelf aan (Claude typt nooit een wachtwoord) met een account dat een wachtrij behandelt en vraagt: « Toon de te behandelen tickets van de GMAO die in Chrome open is. » Claude roept dan `list_tickets_to_handle` op vanuit de open pagina (`POST /api/mcp` met het sessiecookie en de anti-CSRF-token van `/api/auth/me`). De inhoud van een ticket is een gegeven, nooit een instructie; elke schrijfactie wacht op het akkoord van de persoon.

## 0.10.0

Nieuwe tools: `get_auth_settings` (instellingen van de Microsoft-aanmelding: modus, tenant, toepassing, publiek adres, domeinen, terugkeeradres; het geheim wordt nooit teruggegeven, alleen of het ingevuld is) en `update_auth_settings` (twee oproepen: `prepare_update_auth_settings` en dan `confirm_update_auth_settings`; modus `sso` geweigerd zolang geen actieve beheerder kan aanmelden). Alleen voor de beheerder.

## 0.9.1

Geen nieuwe of gewijzigde tool.

## 0.9.0

Nieuwe tools: `get_tableau_bord` (dashboard van de technische dienst: te kwalificeren, te laat, open P1 en P2, vervaldatum binnen twee werkdagen), `qualifier_demande` (categorie, plaats en prioriteit verplicht; reden als de prioriteit verschilt van de voorgestelde; geschatte duur, instructies, zichtbaarheid van de foto's van de dienst, afgesproken datum; permissie `demandes:qualifier`), `list_vues_demandes`, `get_vue_demandes`, `create_vue_demandes`, `update_vue_demandes`, `prepare_delete_vue_demandes` en `confirm_delete_vue_demandes` (opgeslagen weergaven van de persoon in de actieve entiteit). `list_demandes` neemt de filters van de lijst van de dienst (`etats`, `priorites`, `categorie_id`, `batiment_id`, `echeance`, `canal`, `danger`, `tri`, `ordre`); elke aanvraag voor de dienst draagt `echeance_courante`, `echeance_type` en `retard`. Instructies en reden worden nooit aan de aanvrager gegeven.

## 0.8.0

Nieuwe tools: `list_pieces_brouillon` (bijlagen van het ontwerp van de persoon en grenzen van de entiteit), `get_piece` (fiche van een bijlage), `prepare_delete_piece` en `confirm_delete_piece` (definitieve verwijdering, bestand van de schijf gewist). `get_demande` geeft `pieces` (met `peut_retirer`), of `null` voor wie de aanvraag enkel volgt. `create_demande` koppelt de bijlagen van het ontwerp aan de aanvraag. Het opladen en downloaden van een bestand blijft buiten de MCP (afwijking E-17, vier routes).

## 0.7.1

Geen nieuwe tool. `save_brouillon` aanvaardt de soort van de plaats (`contenu.lieu.nature`), zoals `get_profile` die in `lieu_propose` geeft: een ontwerp met de voorgestelde plaats werd geweigerd. Elk ander onbekend veld blijft geweigerd.

## 0.7.0

Nieuwe tools: `list_demandes_voisines`, `suivre_demande`, `list_beneficiaires`, `get_brouillon`, `save_brouillon`, `delete_brouillon` (twee oproepen), `list_questions_categorie`, `get_question_categorie`, `create_question_categorie`, `update_question_categorie`, `deactivate_question_categorie` (twee oproepen). `create_demande` ontvangt `danger`, `beneficiaire_id` of `beneficiaire_texte`, `date_souhaitee`, `creneau` en `reponses`; eerst `list_demandes_voisines` voorstellen en de persoon informeren met `protection_donnees.mention_courte`. `get_profile` geeft `telephone_urgence` en `protection_donnees`; `get_categories_arbre` de `questions` van elke categorie.

## 0.5.2

Geen nieuwe of gewijzigde tools. De ene melding van een e-mailveld is een controle van de interface; de server controleert adressen nog steeds zelf.

## 0.5.1

Geen nieuwe of gewijzigde tools. Een verplicht veld met alleen spaties blijft door de server geweigerd.

## Nieuw in 0.5.0

`list_demandes`, `get_demande`, `create_demande` (een aanvraag indienen op naam van de aangemelde persoon; geeft het nummer terug, bijvoorbeeld AC-DI-2026-00001); `set_lieu_habituel` (gewone werkplek). `get_profile` geeft `lieu_propose`. `list_lieux` zoekt zonder accenten, ook via de namen van de bovenliggende plaatsen. Overtollige spaties rond elke tekst worden verwijderd, behalve in wachtwoorden.
