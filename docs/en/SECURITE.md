# Security

The French text (`docs/fr/SECURITE.md`) prevails and holds the full grid per version.

## 0.32.0 (14/12/2026)

Step 26 bis: room set-up. Uploading and removing a plan: `salles:gerer`, checked before the body is read; reading: anyone with a role in the entity; partition tested (API and MCP); file checked like a photo, old file deleted; log without the image; instruction in both languages or none; items among the room's. Old defect fixed: `aria-required` on the frame of the « Layout » Select. At 320 px: plan and button that left the screen, fixed. Failure proofs: 17 removals, each seen.

## 0.31.1 (14/12/2026)

Fix of R1 to R4 from the 0.31.0 acceptance; no route, MCP tool, migration or dependency. Logistics tasks within working hours, booking summary with services, cancel window naming the linked loan, source loan of an out-of-service record (equipment managers only). 7 failure proofs. Full table: French text.

## 0.31.0 (14/12/2026)

Step 26: loan logistics as tasks, item-by-item return, signed hand-over and loan slip. New routes under `/api/prets`: hand-over, return, signature, photos and signature image for equipment managers (`materiel:gerer`), slip and photo for the requester and managers; entity wall tested on every new route. Name of the recipient or signer, return remark and images never in the audit log. Quantities bounded by the server (approved, handed out), units checked, pricing on the scale by the server, one logistics request per loan (check and unique index), signature frozen outside its state, ten photos at most. 3 MCP tools (276), E-17 at 40 routes. 27 failure proofs (five tests strengthened); two CodeQL « type confusion » alerts fixed before the merge (type checked in `periodeRecue` and `decalerH`). Container trial on 14/12/2026: populated 0.29.0 10/10, direct install of 0.31.0 10/10, rollback without restore 9/10 (check 5 only), with the backup 10/10, back to 0.31.0 10/10. Full table: French text.

## 0.30.0 (11/12/2026)

Step 25: lendable equipment and loans. New routes `/api/materiel` and `/api/prets`: writing by `materiel:gerer`, entity wall tested on every new route (exhaustiveness check extended), loan purpose, beneficiary and remark never in the audit log, quantities bounded by server-computed availability checked before and inside the transaction, photo handled like a place photo. 21 MCP tools (273), E-17 at 35 routes. 16 failure proofs. Container trial not run (with 0.31.0).

## 0.29.0 (10/12/2026)

Step 24. New routes for closures, calendar and screen addresses, keys and handovers: `salles:gerer`, entity wall tested on every new route (the exhaustiveness check of `cloison.test.js` now covers them). Two public token routes added to the closed `PUBLIC_ROUTES` list: 192-bit random token shown once, stored as SHA-256 with four characters, one room read-only, revocable at once, 404 without reason otherwise; busy hours only, never subject, requester, beneficiary or participants. Keys and badges: number only. Journal without names or free text: the cancellation reason of a booking, written in clear since 0.27.0, replaced by `motif_donne`. No new dependency; `npm audit --audit-level=high`: exit 0. Migration `027_etape24` tried in containers on a populated 0.28.0, with rollback. Failure proofs: 20 removals, each failing at least one test.

## 0.28.0 (10/12/2026)

Point 0: high advisory on `unzipper` closed (`overrides` to `^0.12.4`, installed 0.12.5; `npm audit --audit-level=high`: exit 0). Renaud's kit: light style, collapsible menu groups, « Find a screen », « By theme » or « By journey » kept per person (migration `026_menu_vue`, `CHECK`, allow-list of `PUT /api/auth/preferences`, MCP `set_preferences_affichage`, 235), two-column user guide. Contrast of at least 4.5:1 tested; no raw `{` or `[[`; `mobile:check` complet (huit appareils, Chromium et WebKit, FR et NL, parcours au doigt) sur l'essai en conteneurs : deux défauts de l'application trouvés et corrigés (Échap dans « Trouver un écran » fermait le tiroir du menu ; panneau de la visite guidée hors de l'écran à 768 et 1280 px), puis rejoués sans défaut ; seules restent les lignes du service worker, refusé par le certificat auto-signé de l'essai (non vérifié ici). Container trial on a filled 0.26.0: `recette.sh` 10/10 twice, rollback without restore tried. Eleven failure proofs (including the CodeQL alert: time and date checked as text in the room and booking services) (see the French text).

## 0.27.0 (08/12/2026)

Steps 22 and 23: rooms, search, week, three-step booking, no double booking, approval, cancellation, third-party beneficiary, series; remarks R1 to R3 of the 0.26.0 acceptance test. Room management, confirmation, refusal and cancelling someone else's booking need `salles:gerer`; reading and booking for everyone in the entity; room, week and booking of the other entity 403 through the API and MCP (added to `cloison.test.js`, also to its completeness check, which missed them); purpose of an occupation for the requester and managers only; third-party contact never exported; no double booking, checked inside the transaction; series on the calendar and Brussels wall-clock time (both DST changes tested), at most 366 days and 52 dates. Dependencies: none new; since 07/12/2026 a high advisory on `unzipper` 0.10.14 under `exceljs` (GHSA-2756-j7rr-9464), fix outside the `exceljs` range, path not taken (the GMAO writes Excel files and never reads one): E-50 extended, forcing submitted to Renaud. `recette.sh` check 9 bound to the check 7 login (a login from a previous run used to be enough). Migration `025_salles` tried in containers on a 0.26.0 (10/10 before and after; rollback without restore: only check 5 fails). 17 proofs of failure.

## 0.26.0 (07/12/2026)

Step 21 B: escalation, automatic closure, bulk actions, child request, impact and urgency matrix, frequent requests, exports of the other lists and printable versions, round per building. Bulk actions, child request and round need `demandes:traiter`; new permission `demandes:escalade` (head of department); each export with its list's rights and filters (users, audit log and departments for the application administrator only), absence reason only for whoever manages absences, export logged without content. Partition: another entity's request, child request, template and round refused without revealing anything. Impact and urgency never shown to the requester. Nine MCP tools (219), E-17 thirty routes. No new dependency; E-50 extended (seven moderate advisories, exit 0 with `--audit-level=high`). Migration `024_etape21b`, direct installation on 0.24.0 tried in containers (`recette.sh` 10/10 before and after). 26 proofs of failure in the French text.

## 0.25.0 (04/12/2026)

Step 21 A: task entrusted to a contractor and sent by e-mail, PDF work orders, on-call duty, notification preferences and daily summary, RGPD-11; at point 0, defect D1 of the 0.24.0 acceptance test. Contractor version of the work order and e-mail without access, key or requester (unless the box is ticked, unticked by default); ten routes added to the entity partition checks; locked notifications refused (409); one on-call alert per request; contractor reports in the 11 MB nginx block (defect found at proofreading, seen in containers: a 2 MB report refused by nginx before the fix). `pdfkit` 0.21.0; audit unchanged (E-50). Direct installation on 0.24.0 tried in containers: `recette.sh` 10/10. 16 failure proofs.

## 0.24.0 (03/12/2026)

Step 20: installable application, offline work for the worker, data on the device limited to the day and open sheets, wiped at logout (SEC-06), application icon. Installed directly on 0.22.1 (DV-217). Kept response of an action bound to the person; time of the gesture 72 h back and 2 min ahead, never before the start, the pause or the waiting; an action is played once. Never on the device: anti-CSRF token, « Upcoming », requests, messages, images; API responses never kept by the service worker. Icon: PNG, exact sizes, 512 KB, no metadata, administrator only (right checked before reading the file). nginx: `/sw.js` and `/index.html` with `expires -1`, checked with the `docker-compose.yml` images. 49 protections removed one at a time, each caught by a test or check. Not tried: Safari on a real iPhone, offline signature in a real browser, `certutil` on Windows. Full grid: French text.

## 0.23.0 (01/12/2026)

Step 19: worker's report, waiting with a reason, request reported on site, distribution by the team leader, signature of the room manager, worker shown to the requester, « after » photos only for the requester; nginx 1 MB limit fixed on four upload routes. Partition between entities tested through API and MCP (129 cases). Never shown to the requester, in a notification or an email: report, waiting comment, signature and signer's name; audit log without text, name or image. Signature image: PNG, 150,000 bytes, checked and stripped of metadata. Four new MCP tools (198), two more routes outside MCP (E-17, fifteen). No new dependency. Proof of failure: nineteen checks, each removed in turn, make at least one test fail (list in the French text).

## 0.22.1 (01/12/2026)

Fix after the 0.22.0 acceptance test: the instructions written at qualification are shown on the work sheet (the server already returned them); help text for a document's roles clarified; the guided tour waits until a sheet or window is closed; CodeQL alert in a test fixed. No new route, data, permission or dependency. Full grid: French text.

## 0.22.0 (30/11/2026)

Step 18: worker's screen (« My day », intervention sheet, times, before and after photos), notices to the worker, access and key, phone of the profile, reference documents. Separation between entities tested for tasks, photos and documents; the worker sees only his tasks (the team leader also his teams'); no geolocation (`Permissions-Policy: geolocation=()`), no ranking or total of hours; never in the audit log: phone number, access text, photo file, description, link and file name of a document. Twelve protections removed one at a time: each time at least one test fails (one survivor, test strengthened). Two defects found and fixed: « 0 » under « Pause » (screenshot) and the Dutch « Achterstallig » tab with its counter cut at 320 px (`mobile:check`; now « Te laat »). Fourteen MCP tools (194).

## 0.21.5 (26/11/2026)

Feedback from the user-oriented test of 26/11/2026 and the 0.21.4 acceptance test. A proposed location must be confirmed before sending; the red border of a refused date is kept; the last activity never counts an internal note; nearby requests are returned without the requester's name; the header fits from 768 to 1280 px; `ci.yml` gets read-only access to the code. No new dependency. Failure proofs: see the French text.

## 0.21.4 (25/11/2026)

Fix of check 7 of the 0.21.3 acceptance test on NIXUS: a typed date refused by the field, then left without clicking a button (Tab, click elsewhere, window sent to the background), was silently replaced by the old date, which was then saved. The field is now marked and « Date ou heure non retenue » is shown as soon as it is left; saving stays blocked until the text is corrected or a date is picked in the calendar. A valid date retyped shortly after a click is no longer refused. Tested with real keyboards and mice in Chromium and WebKit; failure proofs in the French text.

## 0.21.3 (25/11/2026)

Fix from the specification audit: a reopened or on-hold request now reaches « Work finished » with its last task; a task of a request still to qualify does not start; the technical department is notified of every new request (only that department of the entity, never the author, without description); Alt+ArrowDown reopens the calendar after Escape; the calendar icon is on the left (a click no longer clears a filled field); an unretained typed date or time blocks saving in every form. Failure proofs in the French text.

## 0.21.2 (24/11/2026)

Fix after the 0.21.1 acceptance test on NIXUS: on a PC, the calendar opened as soon as a date field was touched and covered what follows; in « Terminer la tâche », a click on the end field landed in the hours of the start calendar and silently changed the start. Also, a real mouse click removes the focus on press: the 0.21.1 rule only worked for scripted clicks. Fixes: `ChampDate.tsx` for every date, time and period field (calendar through the icon or Alt+Down on a PC, original behaviour on touch screens) and `installerSaisieDate()` also listens to `pointerdown` and `mousedown`. Tested with real mouse clicks in Chromium and WebKit; failure proofs in `docs/fr/SECURITE.md`.

## 0.21.1 (24/11/2026)

Fix of the 0.21.0 acceptance-test anomaly: in « Terminer la tâche », a time typed without Enter, then sent without the field losing focus, saved the prefilled time instead of the displayed one. Rule for the whole application (`saisieDate.ts`): before any click or form submission from outside the field, the focused date or time field receives Enter, then loses focus; the window refuses to send a text the field did not accept. Tested: displayed time sent; invalid text blocked; failure proofs in the French text. No migration, no new route, dependency or permission.

## 0.21.0 (20/11/2026)

Actual task times, workers' absences, weekly and daily planning, unplanned tasks and conflicts, date announced to the requester, fixes from the 0.20.0 acceptance test. Tested: absences and planning of another entity refused or empty, through the API and MCP; an absence of a worker of both entities recorded in the other one has no effect; the reason for an absence is never logged and shown only to the manager and the head of service; actual times never in the future, end after start; migration `018_planning` on a 0.20.0 database, rollback to 0.20.0 tried. Failure proofs: eleven protections, see the French text. Phone check: 66 screens without defect. No new dependency.

## 0.20.0 (19/11/2026)

Tasks, assignment, « Planned », worker suggestions, filters per team and worker, fixes from the 0.19.0 acceptance test. Tested: tasks of a request of another entity refused (403, 404 unknown), through the API and MCP; trade, worker or team of another entity refused (409); filters of another entity: empty list; requester gets neither tasks nor worker names; task texts never in the log; MCP ceiling of 60 calls now tested; migration `017_taches` on a 0.19.0 base. Failure proofs: see the French text. Found and fixed: calendar panel off-screen at 320 px. No new dependency.

## 0.19.0 (18/11/2026)

Fixes from the 0.18.0 acceptance test; trades and skills; teams, members and schedules; worker profiles; external contractors; trade of categories and at qualification. Tested: a team, contractor or worker of another entity refused (403, 404 for a worker not in the entity), through the API and MCP; reading and writing per the new permissions; team leader and members with the right role (409 otherwise); schedule (one slot per day, start before end); company number (modulo 97 check digits, unique in the entity); values from the entity's lists only; a request's trade hidden from the requester; audit log with ids named on reading; migration on a 0.18.0 database. Nineteen protections removed one by one: at least one failing test each (`docs/fr/SECURITE.md`). `npm audit`: unchanged (E-50, E-09).

## 0.18.0 (18/11/2026)

Global search, Excel and CSV export, assistant, guided tour. Exports through the existing list functions: entity BB exports nothing of AA, a requester without `demandes:entite` 403, no session 401, unknown parameter 400; CSV formulas neutralised, Excel written as text; 5,000-row ceiling checked before loading; log without content; file never kept. Assistant local, with no language model or outgoing call; offers only screens the person can open. No new MCP tool. Server `npm audit`: 2 moderate (`uuid` under `exceljs`, E-50). Proof of failure: fourteen protections removed one at a time, each makes at least one test fail (details in the French text).

## 0.17.0 (17/11/2026)

Notifications (bell), e-mail (test mode or SMTP, send queue), e-mail templates, notices for requests, the thread and tickets, deadline alerts. A notification of another entity 403, of another person 404, also through MCP; e-mail and templates for the administrator only; no notice of one's own action, except the e-mail acknowledgement (DEM-12); no free text in a notification or e-mail (NOT-06); SMTP password encrypted; `nodemailer` with no access to files or web addresses. Migration `015_notifications`; new dependency `nodemailer` 10.6.0 (deviation E-48). Proof of failure: sixteen protections, each removed on its own, make at least one test fail.

## 0.16.1 (16/11/2026)

The head of service reads the attachments of the requests they must approve (another head of service, a deputy outside their period and a colleague do not; an internal note's attachment never); a danger request skips approval (P1, `danger` in the log). No new data, no migration, no new dependency. Proof of failure: each protection removed on its own makes at least one test fail.

## 0.16.0 (10/11/2026)

Approval by the head of service, services and approvers, request entered by the technical department, merging, splitting, columns by status; migration `014_validation`. Tested: services, requests to approve, merging and splitting of the other entity 403 (API and MCP); an approver reads and approves only the requests of his services (the deputy during the period); the technical department does not approve in place of the head; merging and splitting all or nothing, nothing deleted; audit log without free text; "Move" offers only permitted transitions. Proof of failure: eleven protections removed one at a time, each with at least one failing test (see the French text); one gap found and closed (approver of another service). `mobile:check`: 41 screens, three accounts, no defect.

## 0.15.0 (09/11/2026)

Message thread, internal notes with mentions, reply templates, following; migration `013_messages`. Tested: thread, read marks, message attachments, people to mention, following and templates of the other entity 403 (API and MCP); the thread is read by the requester, the beneficiary and the department only, never by a mere follower; internal notes and their attachments for the department only; department agent names hidden from the requester; writing only on an open request; mentions only in an internal note and only of department members; no free text in the audit log; templates accept only `{numero}`, `{lieu}`, `{etat}`, `{prenom}`; the profile is reread when returning to the tab (R1). Message attachments outside MCP (E-17, sixth route). Nine protections removed one by one: at least one failure each. `npm audit`: server 0, interface 3 moderate (E-09).

## 0.14.0 (08/11/2026)

Life cycle of requests, migration `012_cycle_de_vie`. Tested: transition, history, addition, cancellation, photo and rating of a request of the other entity 403 (API and MCP); service transitions only with `demandes:traiter`; the requester and the beneficiary may only cancel and reopen, a follower nothing; a status the requester may never reach returns 403, never 409; any missing transition refused; cancellation refused once the request has been "In progress"; reopening only within the period; one rating per closure; suspension only for a ticked reason; no free text in the audit log (`commentaire_donne`, `compte_rendu_donne`). `recette.sh`: password typed visibly, only its length shown. Each protection removed separately: at least one failure. No new dependency.

## 0.13.0 (08/11/2026)

Photo of the spot on a request record, for the technical department only (`photo_lieu`), "Without photo" filter in Assets (`has_photo`), fixes D1 to D10 and M1 to M5. Tested: the other entity gets 403 on the request and on the photo; never shown to the requester; `has_photo` only 0 or 1 and only in the active entity; a ticket status reason no longer copied to the audit log (`motif_donne`); no raw code left in the log; header fits 320 px. Each fix removed in turn: at least one failure. No migration, no new dependency.

## 0.12.0 (06/11/2026)

Help per screen and local FAQ (standard, section 13.1), migration `011_faq`. Tested: an entity entry is read only in that entity and managed by its technical department or the administrator (API and MCP, other entity 403); a shared entry by the administrator only; a question is turned into an entry only by the handler, only when resolved or closed, once; withdrawal with a reason, nothing deleted, audit log with the entity; refused setting naming the setting and value; no raw code left in the audit log; counters only for queue handlers. Each protection removed alone: at least one failure. No new production dependency (`@playwright/test` for development only).

## 0.11.0 (05/11/2026)

Tickets (standard, section 13.5), template 1.3.0 modules taken over and adapted to roles per entity. Tested: a business question is read and handled only by the technical department of the ticket's entity and by its requester (API and MCP, other entity 403); internal note hidden from the requester; assignment only to a handler of the queue in that entity; transitions and mandatory reasons; screenshot checked on its first bytes and stripped of metadata, never served without a session; ticket parameters never served without a session. Microsoft sign-in: secret identifier refused (`SECRET_IS_ID`), only the `AADSTS` error code kept in the log. No new dependency; migration `010_tickets`, rollback to 0.10.0 tested. `npm audit --omit=dev`: server 0, interface 3 moderate (E-09). Nineteen proofs of failure in the French text.

## 0.10.0 (05/11/2026)

Microsoft sign-in compatible with Portal (standard, section 8.6): PKCE, no `prompt` or `max_age`, token verified (RS256, issuer, audience, expiry, `nonce`), safe return path, two cookies, matching by `oid`, administrator emergency access. No new dependency; migration `009_sso`. Proofs of failure in the French text.

## 0.9.1 (03/11/2026)

Fix of 0.9.0 (R1, R2), interface only: no new dependency, migration, route or permission. Counter reloaded through a route already restricted to `demandes:entite`; state translated through a fixed table, rendered as text, unknown code shown unchanged. `npm audit --omit=dev`: server 0, interface 3 moderate (E-09). Proof of failure in the French text.

## 0.9.0 (02/11/2026)

Technical department: dashboard, list, qualification, saved views (step 8). No new dependency, migration `008_qualification`, seven new routes, new permission `demandes:qualifier` (manager, head of department). Qualification only with that permission and in the « À qualifier » or « Qualifiée » state; AC and CPAS partition tested through the API and MCP; another person's view 404, another entity's view 403; filters checked against the catalogue, sorting from a fixed table; instructions and reason never returned to the requester; audit log without free text. `npm audit --omit=dev`: server 0, interface 3 moderate (E-09). Proof of failure for each removed control in the French text.

## 0.8.0 (30/10/2026)

Photos and attachments on requests (step 6). New dependency `multer` 2.5.0 (E-16), migration `007_pieces_jointes`, five new routes. Files received in memory, one file per request, size limit set by the entity (10 MB at most), type checked on the first bytes; photos cleaned (EXIF, GPS), PDFs with active content (script, embedded file, form) refused, escaped names included. Rights and count checked before the body is read. A draft attachment is readable by its author only; a request attachment by the requester, the beneficiary and the technical service, not by someone who only follows the request. Real deletion (row and file), audit log without file name. Download always as an attachment, `nosniff`, `no-store`, sandbox. Partition between entities tested through the API and MCP. nginx: 11 MB on the attachment upload route only, 1 MB elsewhere; `backup.sh` copies the `pieces` folder. `npm audit --omit=dev` server: 0. Known limit: a PDF is not rewritten (document metadata remains). Proof of failure: removing each check in turn makes at least one test fail.

## 0.7.5 (29/10/2026)

Recent locations in the profile (`lieux_recents`): read from the person's own requests in the active entity only, inactive locations excluded, nothing more stored. Login error banner cleared on screen when the address changes or a new attempt is stopped by form validation; server-side login unchanged. Audit log detail: « Yes »/« No » for checkboxes, empty fields hidden. No new route, migration or dependency. Proof of failure: with the 0.7.4 services, `lieux-recents.test.js` fails (7 of 8).

## 0.7.4 (29/10/2026)

Names of the location and category in the audit log detail (DV-50). Names are looked up when the log is read; nothing more is stored and the log itself does not change. The log stays reserved to the administrator, through the API and the MCP. Two new constant queries, identifiers passed as a single JSON parameter. No new route, migration or dependency. Proof of failure: with the 0.7.3 journal service, `journal-noms.test.js` fails (5 of 6).

## 0.7.3 (29/10/2026)

Security fix of the server dependencies, no functional change. Targeted update of the server lock file, without changing `package.json` and without `npm audit fix`: `body-parser` 1.20.9, `fast-uri` 3.1.9, `qs` 6.16.2. Server `npm audit --omit=dev`: 0 vulnerabilities (E-24, E-30 fixed). New test `dependances.test.js`: the lock file never falls below the fixed versions. Proof of failure: with the 0.7.2 lock file the new test fails.

## 0.7.2 (29/10/2026)

Release with no functional change: code ready for the public GitHub repository (licence EUPL-1.2). No new route, dependency or migration. Address, ports and folders of the acceptance host replaced by example values in every file (`192.0.2.10`, 18443, 18080, `/volume1/docker/monapp`); portability test widened to any private IPv4 address in the code; `.gitignore` completed; `.github/workflows/ci.yml` added (no secret, no deployment). Server `npm audit --omit=dev`: 1 high, 2 moderate, unchanged (E-24); the CI audit step fails until E-24 is decided (E-30). Proof of failure: a private IP address in `backend/src/config.js` makes the portability test fail.

## 0.7.1 (28/10/2026)

Fix release with no new route, dependency or migration. The draft schema accepts the place type (`nature`), as the profile returns it; any other unknown field is still refused (tested). The interface sends only the known place fields. Delivered full notice reworded (« Responsable du traitement : … »), same content. Proof of failure: schema or interface in their 0.7.0 state make the new tests fail; restored: server 289/289, interface 127/127. `npm audit` unchanged (E-24 open).

## 0.7.0 (28/10/2026)

Step 7 with migration `006_demandes_formulaire` (additions only) and eleven new routes, each with its MCP tool; no new dependency. AC and CPAS partition tested on every new route with an identifier (read and write refused from the other entity, through the API and MCP); a draft is readable by its owner only; questions writable only with `categories:gerer`, notices with `parametres:gerer`. Minimisation: no name or number in the list of open requests in the same building, « Me too » remark read by the technical service only, audit log without free text; drafts outside the audit log (E-27). Error red at least 4.5:1 (E-26 fixed). `npm audit --omit=dev` server: 1 high, 2 moderate (`body-parser`, `fast-uri` and, published since 0.5.2, `qs`); E-24 open before production. Proof of failure: removing each new check one at a time makes tests fail; restored: server 287/287, interface 127/127.

## 0.5.2 (27/10/2026)

Patch release, no new route, dependency or migration. Inputs use 16 px on small screens so the iPhone no longer zooms in on a field; pinch-zoom stays allowed (WCAG 1.4.4). An e-mail field shows a single message (required, or « Adresse e-mail non valide »); the sign-in screen checks the format before sending; the server still checks on its own. Failure proof: with the seven interface files of 0.5.1, 5 of 95 interface tests fail. `npm audit` unchanged (E-24 open, Renaud's decision). E-26 unchanged.

## 0.5.1 (26/10/2026)

Patch release, no new route, dependency or migration. Required fields are flagged in the interface before sending (spaces only included); the server still refuses. Failure proof: with the seven screen files of 0.5.0, 9 of 89 interface tests fail. `npm audit` unchanged (E-24 open, Renaud's decision). Contrast of Ant Design's error red 3.3:1 (E-26).

## 0.5.0 (26/10/2026)

New routes for requests and the usual workplace, migration `005_demandes`, no new dependency. Tested: entity partition (request, place or category of the other entity: 403, also through MCP, without consuming a number), a requester reads only their own requests, the entity list only for managers and heads of service, spaces trimmed except passwords, number assigned inside the transaction with no gap or duplicate. Failure proof for each new check. `npm audit --omit=dev`: server 1 high and 1 moderate (`body-parser`, `fast-uri`), published after 0.4.1, deviation E-24, Renaud's decision; interface 3 moderate (E-09). Details in `docs/fr/SECURITE.md`.

## 0.4.1 (23/10/2026)

Patch release, no new route, dependency or migration. New: the name of whoever modified a record is only returned to people with a role in the record's entity (otherwise the date only; tested, failure proof: 1 of 6 tests in `trace` fails without the check); authors' internal ids are no longer returned; the audit log only records changed fields (6 tests, all six fail on the 0.4.0 code); no table name interpolated into SQL. `npm audit --omit=dev`: server 0, interface 3 moderate (E-09). Details in `docs/fr/SECURITE.md`.

## 0.4.0 (22/10/2026)

Grid replayed. New: categories written only with `categories:gerer`, priorities, timetable, holidays and closures only with `delais:gerer` (head of the technical service of the active entity), for the API and the MCP; categories and non-working days partitioned by entity (403, tested); values checked against closed catalogues; due-date computation bounded (`CALENDRIER_VIDE` instead of a loop); no personal data and no dependency added; `npm audit --omit=dev` server 0, interface 3 moderate (E-09). Failure proof: without the permission checks 3 tests fail in each of `categories`, `priorites` and `calendrier`; without the entity checks 8 of 30 in `cloison`. Details in `docs/fr/SECURITE.md`.

## 0.3.1 (22/10/2026)

Content version (help, assistant, release note). No new route, dependency or migration. Grid replayed through the full test suites: compliant. `npm audit --omit=dev`: server 0, interface 3 moderate (E-09).

## 0.3.0 (22/10/2026)

Grid replayed. New: settings and modules for the administrator only; audit log readable by the administrator only; entity settings only by the head of the technical service of the active entity (partition tested); disabled module refused (403 `MODULE_DISABLED`) after the role check, for the API and the MCP; values checked against the catalogue; no new dependency; `npm audit --omit=dev` server 0, interface 3 moderate (E-09). Failure proof: without the module check 3 of 8 tests fail, without the `parametres:gerer` check 3 of 6, without the administrator restriction of the log 1 of 7. Details in `docs/fr/SECURITE.md`.

## 0.2.0 (21/10/2026)

The grid was replayed. New checks: partition of places, photos and value lists between entities, read and write, by the API and MCP (403); uploaded files checked on their first bytes, structure and dimensions, metadata stripped (EXIF, GPS position, camera, comments, PNG text blocks), real deletion of replaced or deleted photos, storage outside the web root, authenticated reading, CSRF on upload, size limit (413 by the API and by nginx). `npm audit --omit=dev`: server 0; interface 3 moderate (unchanged, E-09). Full interface audit: 12 high, 7 moderate and 1 low, all in build and test tooling (E-18). No new dependency; `multer` set aside (E-16). Failure proofs: without the entity check on places, 11 of the 21 tests in `cloison.test.js` fail; without it on value lists, 4 fail; without metadata stripping or type checking, one test in `lieux.test.js` fails each time.

## 0.1.0 (15/10/2026)

All checks of section 10.2 of the standard were run or marked not applicable (password reset and file upload do not exist yet). The three checks that may never stay "not run" (committed secrets, server-side access control, IDOR) were run. `npm audit --omit=dev`: server 0 vulnerabilities; interface 3 moderate (`react-router-dom` 6, open redirect, fixed only in version 7, a generation change forbidden without Renaud's approval), no high or critical. Failure proof of the partition tests: without the control, 3 of the 6 tests in `cloison.test.js` fail.
