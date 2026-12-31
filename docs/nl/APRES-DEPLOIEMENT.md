# Na de uitrol

Versie van de toepassing: **0.38.1** · Bijgewerkt op 31/12/2026

De Franse tekst is rechtsgeldig. Bijwerkingsprocedure: archief plaatsen, `cd <map>`, `ls -l` van het archief, `sudo bash backup.sh`, `sudo rm -rf backend frontend docs`, `sudo tar xzf … --strip-components=1`, `ls backend frontend`, `sudo docker compose build`, `sudo docker compose up -d`, `sudo docker compose ps`, `curl -sk https://localhost:<https>/api/version`, controlelijst van het leveringsbericht. `.env` en de volumes worden nooit aangeraakt.

## 0.38.1 (31/12/2026)

Verbetering na de aanvaarding van 0.38.0: het scherm « Importeren » bleef leeg op de server; vier kleinere gebreken. Installeren op 0.38.0: geen migratie, geen nieuwe afhankelijkheid; beide images worden opnieuw gebouwd. `recette.sh`: elf regels `OK` (nieuwe controle 3b: adressen van de API zonder omleiding), controle 4 verwacht 0.38.1. Terug naar 0.38.0 zonder de databank te herstellen.

## 0.38.0 (30/12/2026)

Stap 32: lijsten importeren uit Excel of CSV, QR-codes, gewone werkplek ingesteld door de beheerder. Installeren op 0.37.1: geen migratie, geen nieuwe afhankelijkheid; beide images worden opnieuw gebouwd; `nginx.conf` wijzigt (5 MB voor een import). `recette.sh`: tien regels `OK`, controle 4 verwacht 0.38.0. Kleef geen QR-etiketten die vanaf een testinstallatie afgedrukt zijn: de code bevat haar adres. Terug naar 0.37.1 zonder de databank te herstellen; wat geïmporteerd is, blijft.

## 0.37.1 (29/12/2026)

Verbeteringen vóór de demonstratie en een kant-en-klare gegevensset. Installeren op 0.37.0: geen migratie, geen nieuwe afhankelijkheid; beide images worden opnieuw gebouwd; `nginx.conf` ongewijzigd. Demoset (api gestopt, eerst een back-up): `node src/demo.js --scenario --remplacer` **wist** aanvragen, reservaties, uitleningen, preventieve plannen, meters en keuringen, en maakt daarna 24 aanvragen, 6 reservaties en 4 uitleningen rond de dag van uitvoering; accounts en wachtwoorden ongewijzigd. `recette.sh`: tien regels `OK`, controle 4 verwacht 0.37.1. Terug naar 0.37.0 zonder de databank te herstellen.

## 0.37.0 (28/12/2026)

Stappen 30 en 31, wettelijke keuringen en meters. Installeren op 0.36.0: migraties `038_controles` en `039_compteurs` bij de start; beide images worden opnieuw gebouwd; `nginx.conf` wijzigt (11 MB voor een keuringsverslag). Demogegevens: `node src/demo.js --equipements` (api gestopt; accounts en wachtwoorden ongewijzigd; zeven meters, zeven keuringen, één plan op draaiuren). `recette.sh`: tien regels `OK`, controle 4 verwacht 0.37.0, controle 5 `039_compteurs`. Terug naar 0.36.0 met de back-up van de dag (zonder terugzetten: enkel controle 5 faalt).

## 0.36.0 (21/12/2026)

Stappen 28 en 29, preventief onderhoud en controlelijsten. Installeren op 0.35.0: migratie `037_preventif` bij de start; beide images worden opnieuw gebouwd; `nginx.conf` ongewijzigd. Demogegevens: `node src/demo.js --equipements` (api gestopt; accounts en wachtwoorden ongewijzigd; zeven plannen). `recette.sh`: tien regels `OK`, controle 4 verwacht 0.36.0, controle 5 `037_preventif`. Terug naar 0.35.0 met de back-up van de dag (zonder herstel: controle 5 alleen in fout).

## 0.35.0 (17/12/2026)

Stap 27, patrimonium: uitrustingen, uitrusting van een aanvraag, geschiedenis, fiche van een gebouw, « Mijn gebouw », documenten met versies en waarschuwingen, verdiepingsplannen, meerjarig onderhoudsplan. Installeren op 0.34.0: migraties `033_equipements` tot `036_plan_pluriannuel` bij de start; beide images worden herbouwd; `nginx.conf` gewijzigd (11 MB voor de foto van een uitrusting en een documentversie). Demo: `node src/demo.js --equipements` (api gestopt; accounts en wachtwoorden blijven). `recette.sh`: tien regels `OK`, controle 4 verwacht 0.35.0, controle 5 `036_plan_pluriannuel`. Terug naar 0.34.0 met de back-up van de dag (zonder back-up: controle 5 van 0.34.0 faalt, de rest werkt).

## 0.34.0 (16/12/2026)

« Bekijken als ». Installeren op 0.33.1: migratie `032_voir_comme` bij de start; beide images worden herbouwd. `recette.sh`: tien regels `OK`, controle 4 verwacht 0.34.0, controle 5 `032_voir_comme`.

## 0.32.0 (14/12/2026)

Inrichting van de zalen (stap 26 bis). Installeren op 0.31.1: migratie `030_etape26bis` bij de start, dan `node src/demo.js --mise-en-place` (demo, zonder wachtwoorden te wijzigen); beide images worden herbouwd. `recette.sh`: tien regels `OK`, controle 4 verwacht 0.32.0, controle 5 `030_etape26bis`. Terug naar 0.31.1 met de back-up van de dag.

## 0.31.1 (14/12/2026)

Correctie van de oplevering van 0.31.0 (R1 tot R4), zonder migratie of nieuwe afhankelijkheid; beide images worden herbouwd. `recette.sh`: tien regels `OK`, controle 4 verwacht 0.31.1. Terug naar 0.31.0 zonder de databank te herstellen.

## 0.31.0 (14/12/2026)

Stap 26: logistiek van de uitleningen in taken, ondertekende afgifte, terugkeer per artikel (ontbrekend, beschadigd, bedrag volgens het tarief, buiten dienst, herstelaanvraag), uitleenbon in PDF. Rechtstreeks te installeren op 0.29.0, met 0.30.0: `028_etape25` en `029_etape26` bij dezelfde start. Demomateriaal met tarief: `node src/demo.js --materiel` (server eerst gestopt; accounts en wachtwoorden ongewijzigd). `recette.sh`: tien regels `OK` (controle 5: `029_etape26`, 45 tabellen). Proef in containers op 14/12/2026: 10/10 vóór en na; terugkeer naar 0.29.0 met de back-up van de dag.

## 0.30.0 (11/12/2026)

Stap 25: uitleenbaar materiaal (catalogus, beschikbaarheid berekend door de server, buiten dienst, uitleenaanvragen en arbitrage van de hoeveelheden, materiaal besteld bij een zaal). Alleen als archief geleverd: te installeren op NIXUS met 0.31.0, rechtstreeks op 0.29.0 (migratie `028_etape25`). Demomateriaal zonder de volledige `demo.js` opnieuw te draaien: `node src/demo.js --materiel` (accounts en wachtwoorden ongewijzigd).

## 0.29.0 (10/12/2026)

Stap 24: diensten van een reservatie naar de technische dienst, deelnemers en agenda-uitnodigingen, sluitingen, sleutels en badges, agenda- en schermadressen; R1 tot R6 van de aanvaarding van 0.28.0. **Wordt rechtstreeks op 0.28.0 geïnstalleerd**, één migratie (`027_etape24`), geen nieuwe afhankelijkheid, `demo.js` niet opnieuw. Logboek: `[DB] Migration 027_etape24 appliquée`, `[APP] API 0.29.0`, misschien `[LOGISTIQUE] …`. `recette.sh`: tien regels `OK` (controle 5: `027_etape24`, 37 tabellen, 21 kolommen). Geprobeerd in containers op een gevulde 0.28.0: 10/10 voor en na; terugkeer naar 0.28.0 zonder herstel start (controle 5 faalt) maar zou een reservatie op een gesloten tijdslot aanvaarden: terugkeer altijd met de back-up van de dag.

## 0.28.0 (10/12/2026)

Licht menu met inklapbare groepen, « Een scherm zoeken », « Per thema » of « Per traject », vernieuwde handleiding; veiligheidsupdate van `unzipper`. **Samen met 0.27.0 rechtstreeks op 0.26.0 geïnstalleerd**: migraties `025_salles` en `026_menu_vue` bij dezelfde start. Daarna `demo.js` opnieuw (demozalen, nieuw gemeenschappelijk wachtwoord). `recette.sh`: tien keer `OK` (controle 5: `026_menu_vue`, 32 tabellen, 20 kolommen). Getest in containers op 10/12/2026. Terugkeer: met de back-up van de dag.

## 0.27.0 (08/12/2026)

Zalen en reservaties (stappen 22 en 23). Alleen als archief geleverd: **samen met 0.28.0 rechtstreeks op 0.26.0 geïnstalleerd**; migratie `025_salles` bij dezelfde start. Daarna `demo.js` opnieuw (demozalen, nieuw gemeenschappelijk wachtwoord). `recette.sh`: tien keer `OK` (controle 5: `025_salles`, 32 tabellen). Getest in containers op 08/12/2026. Terugkeer: met de back-up van de dag.

## 0.26.0 (07/12/2026)

Escalatie, automatische afsluiting, groepsacties, dochterfiche, impact en urgentie, veelvoorkomende aanvragen, exports en afdrukken van alle lijsten, ronde per gebouw (stap 21 B). **Rechtstreeks op 0.24.0, samen met 0.25.0** (DV-217): `[DB] Migration 023_etape21a appliquée`, `[DB] Migration 024_etape21b appliquée`, daarna `[APP] API 0.26.0 sur le port 3001`. Bijwerking via sectie 3, met migraties en de afhankelijkheid van 0.25.0 (`pdfkit`, bij de bouw van het image), zonder `demo.js`; beide images worden opnieuw gebouwd. `sudo bash recette.sh`: tien regels `OK` (controle 5: `024_etape21b`, 25 tabellen op 25, 19 kolommen op 19). In containers getest op 07/12/2026: 10/10 ervoor en erna. Controle op het scherm: `NOTES_LIVRAISON_v0.26.0.md`.

## 0.25.0 (04/12/2026)

Aannemers, werkbonnen in PDF, wachtdienst, « Mijn meldingen » en dagelijks overzicht, aanwijzing voor dicteren; gebrek D1 van de keuring van 0.24.0 verbeterd. Alleen als archief geleverd: **op NIXUS geïnstalleerd met 0.26.0, rechtstreeks op 0.24.0** (DV-217). Migratie `023_etape21a`, nieuwe afhankelijkheid `pdfkit` (geïnstalleerd bij het bouwen van de image), `demo.js` niet opnieuw; beide images worden opnieuw gebouwd (`nginx.conf` wijzigt). `[DB] Migration 023_etape21a appliquée`, `[APP] API 0.25.0`; `sudo bash recette.sh`: 10/10 (controle 5: `023_etape21a`, 23 tabellen). Rechtstreekse installatie op 0.24.0 op 04/12/2026 in containers geprobeerd: 10/10 voor en na. E-mail nog altijd in testmodus.

## 0.24.0 (03/12/2026)

Installeerbare toepassing, « Mijn dag » zonder netwerk, pictogram van de toepassing; bevat ook 0.23.0 (verslag, wachten, handtekening, verdeling), die niet apart geïnstalleerd werd. **Rechtstreeks op 0.22.1** (DV-217): `[DB] Migration 021_etape19 appliquée`, `[DB] Migration 022_etape20 appliquée`, `[APP] API 0.24.0`. Zonder nieuwe afhankelijkheid, zonder `demo.js`; beide images worden opnieuw gebouwd (`nginx.conf` verandert). `sudo bash recette.sh`: 10/10 (controle 2b: service worker; controle 5: `022_etape20`, zestien tabellen). Werken zonder netwerk enkel met een certificaat dat het toestel erkent. Terugkeer naar 0.23.0 of ouder: eerst de arbeiders laten verbinden; na het uitpakken van het oude archief `sudo tar xzf gmao-v0_24_0.tar.gz --strip-components=1 gmao/frontend/service-worker/sw-retrait.js` en `sudo cp frontend/service-worker/sw-retrait.js frontend/dist/sw.js`, vóór `docker compose build`; geprobeerd op 03/12/2026 in containers.

## 0.22.0 (30/11/2026)

Scherm van de arbeider (« Mijn dag »), foto's voor en na, toegang en sleutel, telefoon, berichten aan de arbeider, referentiedocumenten, rol Lezer. Bijwerking via sectie 3, **met migraties, zonder nieuwe afhankelijkheid, zonder `demo.js`**. `sudo docker logs gmao-api --tail 30`: `[DB] Migration 019_interventions appliquée`, `[DB] Migration 020_documents appliquée`, `[APP] API 0.22.0`. `sudo bash recette.sh`: 9/9 (controle 5: `020_documents`, veertien tabellen, zeven kolommen). Terug naar 0.21.5 geprobeerd op een lokale kopie; aanbevolen met de back-up van de dag.

## 0.21.5 (26/11/2026)

Feedback van de gebruikerstest en van de test van 0.21.4. Bijwerking via sectie 3, **zonder migratie, zonder nieuwe afhankelijkheid, zonder `demo.js`**. `sudo docker logs gmao-api --tail 30`: `[APP] API 0.21.5`, geen regel `[DB] Migration`. `sudo bash recette.sh`: 9/9, controle 4 verwacht 0.21.5. Terug naar 0.21.4 zonder de databank te herstellen.

## 0.21.4 (25/11/2026)

Correctie van controle 7 van de test van 0.21.3. Bijwerking via sectie 3, **zonder migratie, zonder nieuwe afhankelijkheid, zonder `demo.js`**. `sudo docker logs gmao-api --tail 30`: `[APP] API 0.21.4`, geen regel `[DB] Migration`. `sudo bash recette.sh`: 9/9, controle 4 verwacht 0.21.4. Terug naar 0.21.3 zonder de databank te herstellen.

## 0.21.3 (25/11/2026)

Correctie na de audit van het lastenboek. Bijwerking via sectie 3, **zonder migratie, zonder nieuwe afhankelijkheid, zonder `demo.js`**. `sudo docker logs gmao-api --tail 30`: `[APP] API 0.21.3`, geen regel `[DB] Migration`. `sudo bash recette.sh`: 9/9, controle 4 verwacht 0.21.3. Terug naar 0.21.2 zonder de databank te herstellen.

## 0.21.2 (24/11/2026)

Correctie van de datumvelden (kalender via het pictogram op een pc; « De taak beëindigen » met één klik). Update via sectie 3, **zonder migratie, zonder nieuwe afhankelijkheid, zonder `demo.js`**. `sudo docker logs gmao-api --tail 30`: `[APP] API 0.21.2`, geen regel `[DB] Migration`. `sudo bash recette.sh`: 9/9. Terug naar 0.21.1: dezelfde commando's met haar archief, zonder de databank te herstellen.

## 0.21.1 (24/11/2026)

Correctie van het venster « De taak beëindigen » (getypt uur bewaard vóór het verzenden). Update via sectie 3, **zonder migratie, zonder nieuwe afhankelijkheid, zonder `demo.js`**. `sudo docker logs gmao-api --tail 30`: `[APP] API 0.21.1`, geen regel `[DB] Migration`. `sudo bash recette.sh`: 9/9. Terug naar 0.21.0: dezelfde opdrachten met zijn archief, zonder de databank te herstellen.

## 0.21.0 (20/11/2026)

Planning per week en dag, niet-geplande taken, conflicten, afwezigheden van de arbeiders, werkelijke uren van de taken, datum aangekondigd aan de aanvrager; opmerkingen van de test van 0.20.0 (stap 17). Update via sectie 3, **met migratie, zonder nieuwe afhankelijkheid**. `sudo docker logs gmao-api --tail 30`: `[DB] Migration 018_planning appliquée`, daarna `[APP] API 0.21.0 sur le port 3001`. Geen herstart van `demo.js`: het demowachtwoord blijft geldig. `sudo bash recette.sh`: negen regels `OK`. Terugkeer naar 0.20.0: mogelijk zonder herstel (geprobeerd), aanbevolen met de back-up van de dag.

## 0.20.0 (19/11/2026)

Taken van een aanvraag, toewijzing, « Gepland », voorgestelde arbeiders, filters per ploeg en per arbeider; opmerkingen van de test van 0.19.0 (stap 16). Update via sectie 3, **met migratie, zonder nieuwe afhankelijkheid**. `sudo docker logs gmao-api --tail 30`: `[DB] Migration 017_taches appliquée`, daarna `[APP] API 0.20.0 sur le port 3001`. Geen herstart van `demo.js`: het demowachtwoord blijft geldig. `sudo bash recette.sh`: negen regels `OK`. Terugkeer naar 0.19.0: altijd met herstel van de back-up van de dag.

## 0.19.0 (18/11/2026)

Ploegen, vakgebieden, bekwaamheden, aannemers; correcties van de test van 0.18.0 (stap 15). Update via sectie 3, **met migratie, zonder nieuwe afhankelijkheid**. `sudo docker logs gmao-api --tail 30`: `[DB] Migration 016_equipes_prestataires appliquée`, daarna `[APP] API 0.19.0`. Daarna de demonstratiegegevens opnieuw laden (`demo.js`, nieuw gemeenschappelijk wachtwoord), vóór `sudo bash recette.sh`: negen regels `OK`. Terug naar 0.18.0 met de back-up van de dag.

## 0.18.0 (18/11/2026)

Globaal zoeken, export naar Excel en CSV, assistent, rondleiding, hulp, protocol van de gebruikstest (stap 14). Update via sectie 3, **zonder migratie, met een nieuwe afhankelijkheid** (`exceljs`, gedownload bij de opbouw van het image `api`). `sudo docker logs gmao-api --tail 30`: `[APP] API 0.18.0`, geen regel « Migration ». `sudo bash recette.sh`: negen regels `OK`. Terug naar 0.17.0 zonder de basis te herstellen.

## 0.17.0 (17/11/2026)

Meldingen: bel, e-mail, modellen, meldingen van aanvragen en tickets, vervaldagwaarschuwingen (stap 13). Update via sectie 3, **met migratie en een nieuwe afhankelijkheid**: de build van het image `api` downloadt `nodemailer`. `sudo docker logs gmao-api --tail 30` toont `[DB] Migration 015_notifications appliquée` en `[APP] API 0.17.0 sur le port 3001`. Geen nieuwe start van `demo.js`. De e-mail staat in testmodus: er vertrekt niets. `sudo bash recette.sh`: negen keer `OK`. Terug naar 0.16.1 zonder de databank te herstellen.

## 0.16.1 (16/11/2026)

Update zoals gewoonlijk, zonder migratie en zonder nieuwe start van `demo.js`; `[APP] API 0.16.1`. Terug naar 0.16.0 zonder de databank te herstellen.

## 0.16.0 (10/11/2026)

Update volgens de procedure in de Franse tekst, **met migratie**: `sudo docker logs gmao-api --tail 30` toont `[DB] Migration 014_validation appliquée` en daarna `[APP] API 0.16.0`. Daarna de demonstratiegegevens opnieuw laden (`sudo docker compose stop api`, `sudo docker compose run --rm api node src/demo.js`, `sudo docker compose up -d`): ze maken de demonstratiedienst van elke entiteit (hoofd `valideur.<entiteit>`) en geven een nieuw gemeenschappelijk wachtwoord. Daarna `sudo bash recette.sh`: negen controles OK, controle 5 leest `014_validation`, de tabel van de diensten en de overgangen van de goedkeurder. Beide images worden opnieuw gebouwd; geen nieuwe afhankelijkheid. Terug naar 0.15.0: altijd met de back-up van net voor de update (0.15.0 laat een aanvraag « Ter goedkeuring » zonder knop).

## 0.15.0 (09/11/2026)

Update volgens de procedure in de Franse tekst, **met migratie**: `sudo docker logs gmao-api --tail 30` toont `[DB] Migration 013_messages appliquée` en daarna `[APP] API 0.15.0`. Daarna `sudo bash recette.sh`: negen controles OK, controle 5 leest `013_messages` en de antwoordmodellen. Beide images worden opnieuw gebouwd; Dockerfile, compose, `nginx.conf`, `backup.sh` en `.env` ongewijzigd. Op het scherm: berichten, interne nota met vermelding, antwoordmodellen, volgen en niet meer volgen, op iPhone en Android. Terug naar 0.14.0: altijd de back-up van net voor de update terugzetten (0.14.0 zou bijlagen van interne nota's tonen).

## 0.14.0 (08/11/2026)

Update volgens de procedure in de Franse tekst, **met migratie**: `sudo docker logs gmao-api --tail 30` toont `[DB] Migration 012_cycle_de_vie appliquée` en daarna `[APP] API 0.14.0`. Daarna `sudo bash recette.sh`: het demonstratiewachtwoord wordt zichtbaar getypt, de regel wordt bij Enter gewist en het aantal ontvangen tekens getoond; negen controles OK. Beide images worden herbouwd; Dockerfile, compose, `nginx.conf`, `backup.sh` en `.env` ongewijzigd. Terug naar 0.13.0: de 0.13.0 start op de gemigreerde databank, maar herstel liefst de back-up van net voor de update.

## 0.13.0 (08/11/2026)

Update zonder migratie: `[APP] API 0.13.0` in het logboek. Daarna `sudo bash recette.sh`: negen controles OK. Terug naar 0.12.0 zonder de databank te herstellen.

## 0.12.0 (06/11/2026)

Update volgens de procedure in de Franse tekst, **met migratie**: `sudo docker logs gmao-api --tail 30` toont `[DB] Migration 011_faq appliquée` en daarna `[APP] API 0.12.0`. Daarna `sudo bash recette.sh` (wachtwoord van de demonstratie, zonder weergave getypt): negen controles OK. Beide images worden herbouwd; Dockerfile, compose, `nginx.conf`, `backup.sh` en `.env` ongewijzigd. Terug naar 0.11.0 zonder de databank te herstellen.

## 0.11.0 (05/11/2026)

Update volgens de procedure in de Franse tekst, **met migratie**: `sudo docker logs gmao-api --tail 30` toont `[DB] Migration 010_tickets appliquée` en daarna `[APP] API 0.11.0`. Geen nieuwe afhankelijkheid; beide images worden opnieuw gebouwd; Dockerfile, compose, `nginx.conf`, `backup.sh` en `.env` ongewijzigd. Terugdraaien naar 0.10.0 zonder de databank te herstellen.

## 0.10.0 (05/11/2026)

Update met migratie `009_sso`; daarna de Microsoft-aanmelding instellen in Parameters (Franse tekst en leveringsnota's).

## 0.9.1 (03/11/2026)

Correctie van 0.9.0 (R1, R2), zonder migratie: `[APP] API 0.9.1 sur le port 3001` in het logboek. Geen nieuwe afhankelijkheid. Controle: `v0.9.1` onderaan het menu, tellers van het dashboard bijgewerkt na een kwalificatie, status voluit in het auditlogboek. Terugkeer naar 0.9.0 zonder de databank terug te zetten.

## 0.9.0 (02/11/2026)

Bijwerking met migratie `008_qualification` (`[DB] Migration 008_qualification appliquée` in `sudo docker logs gmao-api --tail 30`). Geen nieuwe afhankelijkheid; beide images worden herbouwd. De migratie berekent de vervaldata van bestaande aanvragen. Controle: dashboard op de startpagina van de beheerder, gefilterde lijst « Aanvragen van de entiteit », « Kwalificeren » op een fiche, groep « Bijlagen bij aanvragen » in de Instellingen van de entiteit. Terugkeer naar 0.8.0 zonder de databank te herstellen.

## 0.8.0 (30/10/2026)

Bijwerking met migratie `007_pieces_jointes` (`[DB] Migration 007_pieces_jointes appliquée` in `sudo docker logs gmao-api --tail 30`). `docker compose build` downloadt `multer` (enkele minuten extra). `backup.sh` meldt nu ook `pièces jointes copiées` of `aucune pièce jointe à copier`. Controle: blok « Foto's en documenten » in het formulier, bijlagen op de fiche, groep « Bijlagen bij aanvragen » in Instellingen van de entiteit. Terugkeer naar 0.7.5 zonder de databank terug te zetten.

## 0.2.0 (21/10/2026)

Bijwerking met migratie `002_lieux`, automatisch toegepast bij het starten (`[DB] Migration 002_lieux appliquée` in `sudo docker logs gmao-api --tail 30`). Daarna de demonstratiegegevens opnieuw laden (`sudo docker compose stop api`, `sudo docker compose run --rm api node src/demo.js`, `sudo docker compose up -d`) en de foto's op het scherm opladen. Controle: scherm Patrimonium, boom van AC onzichtbaar vanuit OCMW, foto van een plaats, scherm Waardelijsten. `backup.sh` kopieert nu ook de foto's.

## 0.1.1 (15/10/2026)

Bijwerking zonder migratie. Controle: scherm Gebruikers en rollen zonder afgesneden kolommen. HTTPS-poort op NIXUS: 18443.

## 0.1.0 (15/10/2026)

Eerste installatie volgens `INSTALLATION.md`. Geen gegevensmigratie.

### 0.3.0 (22/10/2026)

Update volgens sectie 3. Migratie `003_parametres` wordt bij het starten van `gmao-api` toegepast (`[DB] Migration 003_parametres appliquée` in `sudo docker logs gmao-api --tail 30`). Geen wijziging aan de Dockerfiles, de compose of `.env`. Controle: versienota bij het aanmelden, naam van het lokaal bestuur verbeterd via Beheer, Parameters, module Patrimonium uit- en weer ingeschakeld, auditlogboek, Instellingen van de entiteit en Help, Contact.

### 0.3.1 (22/10/2026)

Update volgens sectie 3, zonder migratie. Controle: versienota 0.3.1 bij het aanmelden, vraag over de camera (Android en iPhone) in Help, Veelgestelde vragen.

### 0.4.0 (22/10/2026)

Update volgens sectie 3. Migratie `004_referentiel_demandes` wordt toegepast bij de eerste start van `gmao-api` (`[DB] Migration 004_referentiel_demandes appliquée` in `sudo docker logs gmao-api --tail 30`); elke actieve entiteit krijgt dan de geleverde categorieën, prioriteiten, het uurrooster en de verlofdagen. Geen wijziging aan de Dockerfiles, het compose-bestand of `.env`. Controle: versienota 0.4.0 bij het aanmelden, Instellingen van de dienst, Categorieën en termijnen met een verantwoordelijke van de technische dienst, vrijdag van het AC tot 12:00, simulator. Terugkeer naar 0.3.1 zonder de databank te herstellen.

### 0.4.1 (23/10/2026)

Update volgens sectie 3, zonder migratie: `sudo docker logs gmao-api --tail 30` toont alleen `[APP] API 0.4.1 sur le port 3001`. Geen wijziging aan de Dockerfiles, het compose-bestand of `.env`. Controle: versienota 0.4.1 bij het aanmelden met een verantwoordelijke, simulator met de termijn onder het uur (1280 px en telefoon), vermelding « Gewijzigd op … door … » of « Geleverde waarde » op een categorie, een prioriteit, een dag van het uurrooster, een verlofdag en een sluiting, auditlogboek van een wijziging beperkt tot de gewijzigde velden. Terugkeer naar 0.4.0 zonder de databank te herstellen.

### 0.5.0 (26/10/2026)

Update volgens sectie 3. Migratie `005_demandes` wordt toegepast bij de eerste start van `gmao-api`: tabellen `sequences` en `demandes`, kolom `lieu_habituel_id` van de accounts, en overtollige spaties vooraan en achteraan in de reeds opgeslagen labels, namen, codes en adressen worden verwijderd (`[DB] Espaces retirés sur N fiche(s)` en `[DB] Migration 005_demandes appliquée` in `sudo docker logs gmao-api --tail 30`). Geen wijziging aan de Dockerfiles, het compose-bestand of `.env`. Controle: startpagina van `agent.ac`, een aanvraag indienen in minder dan een minuut met nummer `AC-DI-2026-00001`, « Mijn aanvragen », « Aanvragen van de entiteit » van `gestionnaire.ac` en `responsable.cpas` (leeg), blok Nummering in Instellingen van de entiteit. Terugkeer naar 0.4.1 zonder de databank te herstellen.

### 0.5.1 (26/10/2026)

Correctieversie na de test van 26/10/2026, zonder migratie: `sudo docker logs gmao-api --tail 30` toont alleen `[APP] API 0.5.1 sur le port 3001`. Dockerfile, compose en `.env` ongewijzigd. Controle: versienota bij het aanmelden (twee regels, voor iedereen); in « Andere plaats » gaat de lijst van de gebouwen open en dicht met « De lijst van de gebouwen doorlopen » en « Lijst verbergen »; « Mijn aanvragen » zonder eigen knop « Nieuwe aanvraag »; « Dit veld is verplicht » onder een verplicht veld met alleen spaties. Terug naar 0.5.0 zonder de databank te herstellen.

### 0.5.2 (27/10/2026)

Correctieversie na de test van 27/10/2026, zonder migratie: `sudo docker logs gmao-api --tail 30` toont alleen `[APP] API 0.5.2 sur le port 3001`. Dockerfile, compose en `.env` ongewijzigd. Controle: versienota bij het aanmelden (twee regels, voor iedereen); na het verzenden van een aanvraag op een telefoon ruimte tussen « Mijn aanvragen » en « Nog een aanvraag indienen »; op een iPhone wordt de pagina niet meer groter bij het aanraken van een veld en zoomen met twee vingers werkt nog; een leeg e-mailveld toont alleen « Dit veld is verplicht », een verkeerd adres « Ongeldig e-mailadres ». Terug naar 0.5.1 zonder de databank te herstellen.

### 0.7.0 (28/10/2026)

Stap 7, update volgens sectie 3. Migratie `006_demandes_formulaire` bij de eerste start van `gmao-api`: `sudo docker logs gmao-api --tail 30` toont `[DB] Migration 006_demandes_formulaire appliquée` en daarna `[APP] API 0.7.0 sur le port 3001`. Dockerfile, compose en `.env` ongewijzigd. Controle: versienota bij het aanmelden (drie regels voor iedereen, vijf voor de verantwoordelijke); formulier met « Gevaar », open aanvragen van hetzelfde gebouw en « Ik ook », vragen van de categorie, « Voor iemand anders? », datum of moment, hervat ontwerp, vermelding en « Meer weten »; vragen in Categorieën en termijnen; groep « Gegevensbescherming » in Instellingen van de entiteit. Na de update stelt elke verantwoordelijke het noodnummer en het contact van de DPO in. Terugkeer naar 0.5.2: 0.5.2 opnieuw installeren en de back-up van vlak vóór de update terugzetten; aanvragen van 0.7.0 gaan dan verloren.

### 0.7.1 (28/10/2026)

Correctie na de test van 0.7.0, zonder migratie: `sudo docker logs gmao-api --tail 30` toont alleen `[APP] API 0.7.1 sur le port 3001`. Dockerfile, compose en `.env` ongewijzigd. Controle: versienota bij het aanmelden (één regel voor iedereen, twee voor de verantwoordelijke); in « Nieuwe aanvraag », zonder de voorgestelde plaats te wijzigen, verschijnt « Ontwerp bewaard om … » onder de verzendknop zodra de beschrijving getypt wordt; « Meer weten » begint met « Verwerkingsverantwoordelijke: » en de naam van de entiteit. Terug naar 0.7.0 zonder de databank te herstellen.
