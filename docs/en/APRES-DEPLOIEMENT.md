# After deployment

Application version: **0.38.1** · Updated on 31/12/2026

The French text prevails. Update procedure: upload the archive, `cd <folder>`, `ls -l` the archive, `sudo bash backup.sh`, `sudo rm -rf backend frontend docs`, `sudo tar xzf … --strip-components=1`, `ls backend frontend`, `sudo docker compose build`, `sudo docker compose up -d`, `sudo docker compose ps`, `curl -sk https://localhost:<https>/api/version`, checklist from the delivery message. `.env` and the volumes are never touched.

## 0.38.1 (31/12/2026)

Fixes from the 0.38.0 acceptance test: the "Import" screen stayed empty on the server; four minor defects. Install on 0.38.0: no migration, no new dependency; both images are rebuilt. `recette.sh`: eleven `OK` lines (new check 3b: API addresses served without redirection), check 4 expects 0.38.1. Back to 0.38.0 without restoring the database.

## 0.38.0 (30/12/2026)

Step 32: lists imported from Excel or CSV, QR codes, usual workplace set by the administrator. Install on 0.37.1: no migration, no new dependency; both images are rebuilt; `nginx.conf` changes (5 MB for an import). `recette.sh`: ten `OK` lines, check 4 expects 0.38.0. Do not stick QR labels printed from a test installation: the code contains its address. Back to 0.37.1 without restoring the database; imported data stays.

## 0.37.1 (29/12/2026)

Fixes before the demonstration and a ready-to-show data set. Install on 0.37.0: no migration, no new dependency; both images are rebuilt; `nginx.conf` unchanged. Demo set (api stopped, backup first): `node src/demo.js --scenario --remplacer` **deletes** requests, bookings, loans, preventive plans, meters and inspections, then creates 24 requests, 6 bookings and 4 loans dated around the day it runs; accounts and passwords unchanged. `recette.sh`: ten `OK` lines, check 4 expects 0.37.1. Roll back to 0.37.0 without restoring the database.

## 0.37.0 (28/12/2026)

Steps 30 and 31, statutory inspections and meters. Install on 0.36.0: migrations `038_controles` and `039_compteurs` at start-up; both images are rebuilt; `nginx.conf` changes (11 MB for an inspection report). Demo data: `node src/demo.js --equipements` (api stopped; accounts and passwords unchanged; seven meters, seven inspections, one hour-based plan). `recette.sh`: ten `OK` lines, check 4 expects 0.37.0, check 5 `039_compteurs`. Roll back to 0.36.0 with the day's backup (without restoring: only check 5 fails).

## 0.36.0 (21/12/2026)

Steps 28 and 29, preventive maintenance and checklists. Install on 0.35.0: migration `037_preventif` at start-up; both images are rebuilt; `nginx.conf` unchanged. Demo data: `node src/demo.js --equipements` (api stopped; accounts and passwords unchanged; seven plans). `recette.sh`: ten `OK` lines, check 4 expects 0.36.0, check 5 `037_preventif`. Roll back to 0.35.0 with the day's backup (without restoring: only check 5 fails).

## 0.35.0 (17/12/2026)

Step 27, buildings and equipment: equipment tree, equipment of a request, history, building sheet, "My building", versioned documents with alerts, floor plans, multi-year maintenance plan. Install on 0.34.0: migrations `033_equipements` to `036_plan_pluriannuel` at start-up; both images are rebuilt; `nginx.conf` changed (11 MB for an equipment photo and a document version). Demo data: `node src/demo.js --equipements` (api stopped; accounts and passwords unchanged). `recette.sh`: ten `OK` lines, check 4 expects 0.35.0, check 5 `036_plan_pluriannuel`. Roll back to 0.34.0 with the day's backup (without it, check 5 of 0.34.0 fails, the rest works).

## 0.34.0 (16/12/2026)

"View as". Install on 0.33.1: migration `032_voir_comme` at start-up; both images are rebuilt. `recette.sh`: ten `OK` lines, check 4 expects 0.34.0, check 5 `032_voir_comme`.

## 0.32.0 (14/12/2026)

Room set-up (step 26 bis). Install on 0.31.1: migration `030_etape26bis` at start, then `node src/demo.js --mise-en-place` (demo, without changing passwords); both images are rebuilt. `recette.sh`: ten `OK` lines, check 4 expects 0.32.0, check 5 `030_etape26bis`. Back to 0.31.1 with the day's backup.

## 0.31.1 (14/12/2026)

Fix of the 0.31.0 acceptance (R1 to R4), no migration or new dependency; both images are rebuilt. `recette.sh`: ten `OK` lines, check 4 expects 0.31.1. Rollback to 0.31.0 without restoring the database.

## 0.31.0 (14/12/2026)

Step 26: loan logistics as tasks, signed hand-over, item-by-item return (missing, damaged, amount on the price scale, out of service, repair request), loan slip PDF. To be installed directly on top of 0.29.0, with 0.30.0: `028_etape25` and `029_etape26` run at the same start. Demo equipment with its price scale: `node src/demo.js --materiel` (server stopped first; accounts and passwords unchanged). `recette.sh`: ten `OK` lines (check 5: `029_etape26`, 45 tables). Container trial on 14/12/2026: 10/10 before and after; rollback to 0.29.0 with the day's backup.

## 0.30.0 (11/12/2026)

Step 25: lendable equipment (catalogue, server-computed availability, out of service, loan requests and quantity arbitration, equipment ordered with a room). Delivered as an archive only: to be installed on NIXUS with 0.31.0, directly on top of 0.29.0 (migration `028_etape25`). Demo equipment without re-running the full `demo.js`: `node src/demo.js --materiel` (accounts and passwords unchanged).

## 0.29.0 (10/12/2026)

Step 24: booking services sent to the technical service, participants and calendar invitations, closures, keys and badges, calendar and door-screen addresses; R1 to R6 of the 0.28.0 acceptance. **Installs directly on 0.28.0**, one migration (`027_etape24`), no new dependency, no `demo.js` rerun. Logs: `[DB] Migration 027_etape24 appliquée`, `[APP] API 0.29.0`, maybe `[LOGISTIQUE] …`. `recette.sh`: ten `OK` lines (check 5: `027_etape24`, 37 tables, 21 columns). Tried in containers on a populated 0.28.0: 10/10 before and after; rollback to 0.28.0 without restore starts (check 5 fails) but would accept a booking on a closed slot: rollback always with the backup of the day.

## 0.28.0 (10/12/2026)

Light menu with collapsible groups, « Find a screen », « By theme » or « By journey », reorganised user guide; security update of `unzipper`. **Installed together with 0.27.0 directly on 0.26.0**: migrations `025_salles` and `026_menu_vue` at the same start. Then rerun `demo.js` (demo rooms, new common password). `recette.sh`: ten `OK` lines (check 5: `026_menu_vue`, 32 tables, 20 columns). Tried in containers on 10/12/2026. Rollback: with the day's backup.

## 0.27.0 (08/12/2026)

Rooms and bookings (steps 22 and 23). Delivered as an archive only: **installed together with 0.28.0 directly on 0.26.0**; migration `025_salles` at the same start. Then rerun `demo.js` (demo rooms, new common password). `recette.sh`: ten `OK` lines (check 5: `025_salles`, 32 tables). Tried in containers on 08/12/2026. Rollback: with the day's backup.

## 0.26.0 (07/12/2026)

Escalation, automatic closure, bulk actions, child request, impact and urgency, frequent requests, export and print of every list, round per building (step 21 B). **Directly on 0.24.0, together with 0.25.0** (DV-217): `[DB] Migration 023_etape21a appliquée`, `[DB] Migration 024_etape21b appliquée`, then `[APP] API 0.26.0 sur le port 3001`. Update through section 3, with migrations and the 0.25.0 dependency (`pdfkit`, installed when the image is built), without `demo.js`; both images are rebuilt. `sudo bash recette.sh`: ten `OK` lines (check 5: `024_etape21b`, 25 tables out of 25, 19 columns out of 19). Tried in containers on 07/12/2026: 10/10 before and after. On-screen check: `NOTES_LIVRAISON_v0.26.0.md`.

## 0.25.0 (04/12/2026)

Contractors, PDF work orders, on-call duty, « My notifications » and daily summary, dictation hint; defect D1 of the 0.24.0 acceptance test fixed. Delivered as an archive only: **installed on NIXUS with 0.26.0, directly on 0.24.0** (DV-217). Migration `023_etape21a`, new dependency `pdfkit` (installed when the image is built), no `demo.js` rerun; both images are rebuilt (`nginx.conf` changes). `[DB] Migration 023_etape21a appliquée`, `[APP] API 0.25.0`; `sudo bash recette.sh`: 10/10 (check 5: `023_etape21a`, 23 tables). Direct installation on 0.24.0 tried in containers on 04/12/2026: 10/10 before and after. E-mail still in test mode.

## 0.24.0 (03/12/2026)

Installable application, « My day » offline, application icon; also includes 0.23.0 (report, waiting, signature, distribution), not installed separately. **Directly on 0.22.1** (DV-217): `[DB] Migration 021_etape19 appliquée`, `[DB] Migration 022_etape20 appliquée`, `[APP] API 0.24.0`. No new dependency, no `demo.js` rerun; both images are rebuilt (`nginx.conf` changes). `sudo bash recette.sh`: 10/10 (check 2b: service worker; check 5: `022_etape20`, sixteen tables). Offline work only with a certificate trusted by the device. Rollback to 0.23.0 or older: have the workers connect first; after extracting the old archive, `sudo tar xzf gmao-v0_24_0.tar.gz --strip-components=1 gmao/frontend/service-worker/sw-retrait.js` and `sudo cp frontend/service-worker/sw-retrait.js frontend/dist/sw.js`, before `docker compose build`; tried on 03/12/2026 in containers.

## 0.22.0 (30/11/2026)

Worker's screen (« My day »), before and after photos, access and key, phone, notices to the worker, reference documents, Reader role. Update through section 3, **with migrations, without new dependency, without `demo.js`**. `sudo docker logs gmao-api --tail 30`: `[DB] Migration 019_interventions appliquée`, `[DB] Migration 020_documents appliquée`, `[APP] API 0.22.0`. `sudo bash recette.sh`: 9/9 (check 5: `020_documents`, fourteen tables, seven columns). Rollback to 0.21.5 tried on a local copy; recommended with the day's backup.

## 0.21.5 (26/11/2026)

Feedback from the user-oriented test and the 0.21.4 acceptance test. Update through section 3, **without migration, without new dependency, without `demo.js`**. `sudo docker logs gmao-api --tail 30`: `[APP] API 0.21.5`, no `[DB] Migration` line. `sudo bash recette.sh`: 9/9, check 4 expects 0.21.5. Rollback to 0.21.4 without restoring the database.

## 0.21.4 (25/11/2026)

Fix of check 7 of the 0.21.3 acceptance test. Update through section 3, **without migration, without new dependency, without `demo.js`**. `sudo docker logs gmao-api --tail 30`: `[APP] API 0.21.4`, no `[DB] Migration` line. `sudo bash recette.sh`: 9/9, check 4 expects 0.21.4. Rollback to 0.21.3 without restoring the database.

## 0.21.3 (25/11/2026)

Fix from the specification audit. Update through section 3, **without migration, without new dependency, without `demo.js`**. `sudo docker logs gmao-api --tail 30`: `[APP] API 0.21.3`, no `[DB] Migration` line. `sudo bash recette.sh`: 9/9, check 4 expects 0.21.3. Rollback to 0.21.2 without restoring the database.

## 0.21.2 (24/11/2026)

Fix of the date fields (calendar through the icon on a PC; « Terminer la tâche » in one click). Update through section 3, **without migration, without new dependency, without `demo.js`**. `sudo docker logs gmao-api --tail 30`: `[APP] API 0.21.2`, no `[DB] Migration` line. `sudo bash recette.sh`: 9/9. Rollback to 0.21.1: same commands with its archive, without restoring the database.

## 0.21.1 (24/11/2026)

Fix of the « Terminer la tâche » window (typed time kept before sending). Update through section 3, **without migration, without new dependency, without `demo.js`**. `sudo docker logs gmao-api --tail 30`: `[APP] API 0.21.1`, no `[DB] Migration` line. `sudo bash recette.sh`: 9/9. Rollback to 0.21.0: same commands with its archive, without restoring the database.

## 0.21.0 (20/11/2026)

Weekly and daily planning, unplanned tasks, conflicts, workers' absences, actual task times, date announced to the requester; remarks from the 0.20.0 acceptance test (step 17). Update through section 3, **with migration, no new dependency**. `sudo docker logs gmao-api --tail 30`: `[DB] Migration 018_planning appliquée`, then `[APP] API 0.21.0 sur le port 3001`. No rerun of `demo.js`: the demo password stays valid. `sudo bash recette.sh`: nine `OK` lines. Rollback to 0.20.0: possible without restoring (tried), recommended with the day's backup.

## 0.20.0 (19/11/2026)

Tasks of a request, assignment, « Planned », suggested workers, filters per team and per worker; remarks from the 0.19.0 acceptance test (step 16). Update through section 3, **with migration, no new dependency**. `sudo docker logs gmao-api --tail 30`: `[DB] Migration 017_taches appliquée`, then `[APP] API 0.20.0 sur le port 3001`. No rerun of `demo.js`: the demo password stays valid. `sudo bash recette.sh`: nine `OK` lines. Rollback to 0.19.0: always with the day's backup restored.

## 0.19.0 (18/11/2026)

Teams, trades, skills, contractors; fixes from the 0.18.0 acceptance test (step 15). Update through section 3, **with migration, no new dependency**. `sudo docker logs gmao-api --tail 30`: `[DB] Migration 016_equipes_prestataires appliquée`, then `[APP] API 0.19.0`. Then reload the demonstration data (`demo.js`, new shared password), before `sudo bash recette.sh`: nine `OK` lines. Back to 0.18.0 with the backup of the day.

## 0.18.0 (18/11/2026)

Global search, Excel and CSV export, assistant, guided tour, help, usability test protocol (step 14). Update through section 3, **without migration, with a new dependency** (`exceljs`, downloaded when building the `api` image). `sudo docker logs gmao-api --tail 30`: `[APP] API 0.18.0`, no « Migration » line. `sudo bash recette.sh`: nine `OK` lines. Back to 0.17.0 without restoring the database.

## 0.17.0 (17/11/2026)

Notifications: bell, e-mail, templates, notices for requests and tickets, deadline alerts (step 13). Update through section 3, **with a migration and a new dependency**: building the `api` image downloads `nodemailer`. `sudo docker logs gmao-api --tail 30` shows `[DB] Migration 015_notifications appliquée` and `[APP] API 0.17.0 sur le port 3001`. No new run of `demo.js`. E-mail is delivered in test mode: nothing is sent. `sudo bash recette.sh`: nine `OK` lines. Back to 0.16.1 without restoring the database.

## 0.16.1 (16/11/2026)

Usual update, no migration and no new run of `demo.js`; `[APP] API 0.16.1`. Rollback to 0.16.0 without restoring the database.

## 0.16.0 (10/11/2026)

Update with the procedure in the French text, **with migration**: `sudo docker logs gmao-api --tail 30` shows `[DB] Migration 014_validation appliquée` then `[APP] API 0.16.0`. Then reload the demo data (`sudo docker compose stop api`, `sudo docker compose run --rm api node src/demo.js`, `sudo docker compose up -d`): it creates each entity's demo service (head `valideur.<entity>`) and gives a new shared password. Then `sudo bash recette.sh`: nine checks OK, check 5 reads `014_validation`, the services table and the approver transitions. Both images are rebuilt; no new dependency. Rollback to 0.15.0: always with the backup taken just before the update (0.15.0 leaves a request awaiting approval without any button).

## 0.15.0 (09/11/2026)

Update by the procedure of the French text, **with migration**: `sudo docker logs gmao-api --tail 30` shows `[DB] Migration 013_messages appliquée` then `[APP] API 0.15.0`. Then `sudo bash recette.sh`: nine checks OK, check 5 reads `013_messages` and the reply templates. Both images are rebuilt; Dockerfile, compose, `nginx.conf`, `backup.sh` and `.env` unchanged. On screen: message thread, internal note with mention, reply templates, follow and unfollow, on iPhone and Android. Rollback to 0.14.0: always restore the backup taken just before the update (0.14.0 would show internal message attachments).

## 0.14.0 (08/11/2026)

Update by the procedure of the French text, **with migration**: `sudo docker logs gmao-api --tail 30` shows `[DB] Migration 012_cycle_de_vie appliquée` then `[APP] API 0.14.0`. Then `sudo bash recette.sh`: the demonstration password is typed visibly, the line is erased on Enter and the number of characters received is shown; nine checks OK. Both images are rebuilt; Dockerfile, compose, `nginx.conf`, `backup.sh` and `.env` unchanged. Rollback to 0.13.0: 0.13.0 starts on the migrated database, but preferably restore the backup taken just before the update.

## 0.13.0 (08/11/2026)

Update without migration: `[APP] API 0.13.0` in the log. Then `sudo bash recette.sh`: nine checks OK. Rollback to 0.12.0 without restoring the database.

## 0.12.0 (06/11/2026)

Update by the procedure of the French text, **with migration**: `sudo docker logs gmao-api --tail 30` shows `[DB] Migration 011_faq appliquée` then `[APP] API 0.12.0`. Then `sudo bash recette.sh` (demonstration password typed without echo): nine checks OK. Both images are rebuilt; Dockerfile, compose, `nginx.conf`, `backup.sh` and `.env` unchanged. Rollback to 0.11.0 without restoring the database.

## 0.11.0 (05/11/2026)

Update by the procedure of the French text, **with migration**: `sudo docker logs gmao-api --tail 30` shows `[DB] Migration 010_tickets appliquée` then `[APP] API 0.11.0`. No new dependency; both images are rebuilt; Dockerfile, compose, `nginx.conf`, `backup.sh` and `.env` unchanged. Rollback to 0.10.0 without restoring the database.

## 0.10.0 (05/11/2026)

Update with migration `009_sso`; then set up Microsoft sign-in in Parameters (French text and delivery notes).

## 0.9.1 (03/11/2026)

Fix of 0.9.0 (R1, R2), no migration: `[APP] API 0.9.1 sur le port 3001` in the log. No new dependency. Check: `v0.9.1` at the bottom of the menu, dashboard counters refreshed after a qualification, state spelled out in the audit log. Rollback to 0.9.0 without restoring the database.

## 0.9.0 (02/11/2026)

Update with migration `008_qualification` (`[DB] Migration 008_qualification appliquée` in `sudo docker logs gmao-api --tail 30`). No new dependency; both images are rebuilt. The migration computes the due dates of existing requests. Check: dashboard on the manager's home page, filtered list « Demandes de l'entité », « Qualifier » on a record, group « Pièces jointes des demandes » in the entity settings. Rollback to 0.8.0 without restoring the database.

## 0.8.0 (30/10/2026)

Update with migration `007_pieces_jointes` (`[DB] Migration 007_pieces_jointes appliquée` in `sudo docker logs gmao-api --tail 30`). `docker compose build` downloads `multer` (a few extra minutes). `backup.sh` now also reports `pièces jointes copiées` or `aucune pièce jointe à copier`. Check: « Photos et documents » block in the form, attachments on the request record, group « Pièces jointes des demandes » in Entity settings. Rollback to 0.7.5 without restoring the database.

## 0.2.0 (21/10/2026)

Update with migration `002_lieux`, applied automatically at start-up (`[DB] Migration 002_lieux appliquée` in `sudo docker logs gmao-api --tail 30`). Then reload the demonstration data (`sudo docker compose stop api`, `sudo docker compose run --rm api node src/demo.js`, `sudo docker compose up -d`) and upload the photos on screen. Check: Places screen, AC tree invisible from CPAS, photo of a place, Value lists screen. `backup.sh` now also copies the photos.

## 0.1.1 (15/10/2026)

Update without migration. Check: Users and roles screen without cut-off columns. HTTPS port on NIXUS: 18443.

## 0.1.0 (15/10/2026)

First installation following `INSTALLATION.md`. No data migration.

### 0.3.0 (22/10/2026)

Update through section 3. Migration `003_parametres` is applied when `gmao-api` starts (`[DB] Migration 003_parametres appliquée` in `sudo docker logs gmao-api --tail 30`). No change to the Dockerfiles, the compose file or `.env`. Check: release note at login, local authority name corrected in Administration, Settings, Patrimoine module switched off and on, audit log, entity settings and Help, Contact.

### 0.3.1 (22/10/2026)

Update through section 3, no migration. Check: release note 0.3.1 at login, camera question (Android and iPhone) in Help, Frequently asked questions.

### 0.4.0 (22/10/2026)

Update through section 3. Migration `004_referentiel_demandes` is applied when `gmao-api` first starts (`[DB] Migration 004_referentiel_demandes appliquée` in `sudo docker logs gmao-api --tail 30`); each active entity then receives the shipped categories, priorities, timetable and holidays. No change to the Dockerfiles, the compose file or `.env`. Check: release note 0.4.0 at login, Service settings, Categories and periods with a head of the technical service, Friday of the AC until 12:00, simulator. Rollback to 0.3.1 without restoring the database.

### 0.4.1 (23/10/2026)

Update through section 3, no migration: `sudo docker logs gmao-api --tail 30` only shows `[APP] API 0.4.1 sur le port 3001`. No change to the Dockerfiles, the compose file or `.env`. Check: release note 0.4.1 at login with a head of the technical service, simulator with the period under the time (1280 px and phone), "Modified on … by …" or "Shipped value" on a category, a priority, a day of the timetable, a holiday and a closure, audit log of a change limited to the changed fields. Rollback to 0.4.0 without restoring the database.

### 0.5.0 (26/10/2026)

Update through section 3. Migration `005_demandes` is applied when `gmao-api` first starts: tables `sequences` and `demandes`, column `lieu_habituel_id` on accounts, then leading and trailing spaces removed from labels, names, codes and addresses already stored (`[DB] Espaces retirés sur N fiche(s)` and `[DB] Migration 005_demandes appliquée` in `sudo docker logs gmao-api --tail 30`). No change to the Dockerfiles, the compose file or `.env`. Check: `agent.ac` home page, a request submitted in under a minute with number `AC-DI-2026-00001`, « My requests », « Requests of the entity » for `gestionnaire.ac` and `responsable.cpas` (empty), Numbering block in Entity settings. Rollback to 0.4.1 without restoring the database.

### 0.5.1 (26/10/2026)

Patch release after the 26/10/2026 acceptance test, no migration: `sudo docker logs gmao-api --tail 30` only shows `[APP] API 0.5.1 sur le port 3001`. Dockerfiles, compose and `.env` unchanged. Check: release note at sign-in (two lines, for everyone); in « Changer de lieu », the list of buildings opens and closes with « Parcourir la liste des bâtiments » and « Masquer la liste »; « Mes demandes » without its own « Nouvelle demande » button; « Ce champ est obligatoire » under a required field containing only spaces. Rollback to 0.5.0 without restoring the database.

### 0.5.2 (27/10/2026)

Patch release after the 27/10/2026 acceptance test, no migration: `sudo docker logs gmao-api --tail 30` only shows `[APP] API 0.5.2 sur le port 3001`. Dockerfiles, compose and `.env` unchanged. Check: release note at sign-in (two lines, for everyone); after a request is sent on a phone, a gap between « Mes demandes » and « Faire une autre demande »; on an iPhone, touching a field no longer zooms the page and pinch-zoom still works; an e-mail field left empty shows only « Ce champ est obligatoire », a malformed address shows « Adresse e-mail non valide ». Rollback to 0.5.1 without restoring the database.

### 0.7.0 (28/10/2026)

Step 7, update through section 3. Migration `006_demandes_formulaire` at the first start of `gmao-api`: `sudo docker logs gmao-api --tail 30` shows `[DB] Migration 006_demandes_formulaire appliquée` then `[APP] API 0.7.0 sur le port 3001`. Dockerfiles, compose and `.env` unchanged. Check: release note at login (three lines for everyone, five for the manager); form with « Danger », open requests in the same building and « Me too », category questions, « For someone else? », date or time slot, resumed draft, notice and « Learn more »; questions in Categories and deadlines; group « Protection des données » in Entity settings. After the update, each manager sets the emergency number and the DPO contact. Rollback to 0.5.2: reinstall 0.5.2 and restore the backup taken just before the update; requests made under 0.7.0 are then lost.

### 0.7.1 (28/10/2026)

Fix from the 0.7.0 acceptance test, no migration: `sudo docker logs gmao-api --tail 30` shows only `[APP] API 0.7.1 sur le port 3001`. Dockerfile, compose and `.env` unchanged. Check: 0.7.1 release note at login (one line for everyone, two for the manager); in « Nouvelle demande », keeping the proposed place, « Brouillon enregistré à … » appears under the send button as soon as the description is typed; « En savoir plus » starts with « Responsable du traitement : » and the entity name. Rollback to 0.7.0 without restoring the database.
