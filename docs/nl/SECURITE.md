# Beveiliging

De Franse tekst (`docs/fr/SECURITE.md`) is rechtsgeldig en bevat het volledige rooster per versie.

## 0.32.0 (14/12/2026)

Stap 26 bis: inrichting van de zalen. Plan neerleggen en verwijderen: `salles:gerer`, gecontroleerd vóór het lezen van het bestand; lezen: iedereen met een rol in de entiteit; tussenschot getest (API en MCP); bestand gecontroleerd zoals een foto, oud bestand gewist; logboek zonder afbeelding; instructie in beide talen of geen; elementen uit die van de zaal. Oude fout verbeterd: `aria-required` op het kader van de Select « Opstelling ». Op 320 px: plan en knop die buiten het scherm gingen, verbeterd. Faalbewijzen: 17 verwijderingen, elk gezien.

## 0.31.1 (14/12/2026)

Correctie van R1 tot R4 van de oplevering van 0.31.0; geen route, MCP-tool, migratie of afhankelijkheid. Logistieke taken binnen de werkuren, overzicht van de reservatie met diensten, annuleringsvenster dat de bijbehorende uitlening noemt, uitlening van een buiten-dienststelling (enkel voor wie het materiaal beheert). 7 faalbewijzen. Volledig rooster: Franse tekst.

## 0.31.0 (14/12/2026)

Stap 26: logistiek van de uitleningen in taken, terugkeer per artikel, ondertekende afgifte en uitleenbon. Nieuwe routes onder `/api/prets`: afgifte, terugkeer, handtekening, foto's en beeld van een handtekening voor wie het materiaal beheert (`materiel:gerer`), bon en foto voor de aanvrager en wie beheert; scheiding tussen entiteiten getest op elke nieuwe route. Naam van wie ontvangt of tekent, opmerking van de terugkeer en beelden nooit in het logboek. Hoeveelheden begrensd door de server (toegestane, uitgaande), eenheden gecontroleerd, berekening volgens het tarief door de server, één logistieke aanvraag per uitlening (controle en unieke index), handtekening vastgezet buiten de staat van het moment, tien foto's maximum. 3 MCP-tools (276), E-17 op 40 routes. 27 faalbewijzen (vijf tests versterkt); twee CodeQL-meldingen « type confusion » vóór de samenvoeging opgelost (type gecontroleerd in `periodeRecue` en `decalerH`). Proef in containers op 14/12/2026: 0.29.0 met gegevens 10/10, rechtstreekse installatie van 0.31.0 10/10, terugkeer zonder herstel 9/10 (enkel controle 5), met de back-up 10/10, opnieuw 0.31.0 10/10. Volledig rooster: Franse tekst.

## 0.30.0 (11/12/2026)

Stap 25: uitleenbaar materiaal en uitleningen. Nieuwe routes `/api/materiel` en `/api/prets`: schrijven door `materiel:gerer`, scheiding tussen entiteiten getest op elke nieuwe route (volledigheidscontrole uitgebreid), doel, begunstigde en opmerking van een uitlening nooit in het logboek, hoeveelheden begrensd door de beschikbaarheid berekend door de server, gecontroleerd vóór en in de transactie, foto behandeld zoals die van een plaats. 21 MCP-tools (273), E-17 op 35 routes. 16 faalbewijzen. Proef in containers niet gedraaid (met 0.31.0).

## 0.29.0 (10/12/2026)

Stap 24. Nieuwe routes voor sluitingen, agenda- en schermadressen, sleutels en uitgiften: `salles:gerer`, scheiding tussen entiteiten getest op elke nieuwe route (de volledigheidscontrole van `cloison.test.js` dekt ze nu). Twee publieke tokenroutes in de gesloten lijst `PUBLIC_ROUTES`: willekeurig token van 192 bits, één keer getoond, bewaard als SHA-256 met vier tekens, één zaal in lezing, meteen intrekbaar, anders 404 zonder reden; alleen bezette uren, nooit onderwerp, aanvrager, begunstigde of deelnemers. Sleutels en badges: alleen het nummer. Logboek zonder namen of vrije tekst: de reden van een annulering, sinds 0.27.0 in klare tekst geschreven, vervangen door `motif_donne`. Geen nieuwe afhankelijkheid; `npm audit --audit-level=high`: uitgang 0. Migratie `027_etape24` geprobeerd in containers op een gevulde 0.28.0, met terugkeer. Faalbewijzen: 20 verwijderingen, elk met minstens één falende test.

## 0.28.0 (10/12/2026)

Punt 0: hoog advies over `unzipper` gesloten (`overrides` naar `^0.12.4`, geïnstalleerd 0.12.5; `npm audit --audit-level=high`: uitgang 0). Kit van Renaud: lichte stijl, menu met inklapbare groepen, « Een scherm zoeken », « Per thema » of « Per traject » per persoon bewaard (migratie `026_menu_vue`, `CHECK`, witte lijst van `PUT /api/auth/preferences`, MCP `set_preferences_affichage`, 235), handleiding in twee kolommen. Contrast van minstens 4,5:1 getest; geen ruwe `{` of `[[`; `mobile:check` complet (huit appareils, Chromium et WebKit, FR et NL, parcours au doigt) sur l'essai en conteneurs : deux défauts de l'application trouvés et corrigés (Échap dans « Trouver un écran » fermait le tiroir du menu ; panneau de la visite guidée hors de l'écran à 768 et 1280 px), puis rejoués sans défaut ; seules restent les lignes du service worker, refusé par le certificat auto-signé de l'essai (non vérifié ici). Containerproef op een gevulde 0.26.0: `recette.sh` 10/10 twee keer, terugkeer zonder herstel getest. Elf bewijzen van falen (waaronder de CodeQL-melding: uur en datum als tekst gecontroleerd in de diensten van zalen en reservaties) (zie de Franse tekst).

## 0.27.0 (08/12/2026)

Stappen 22 en 23: zalen, zoeken, week, reservaties in drie stappen, geen dubbele reservaties, goedkeuring, annulering, externe begunstigde, reeksen; opmerkingen R1 tot R3 van de keuring van 0.26.0. Zaalbeheer, bevestiging, weigering en annulering van andermans reservatie met `salles:gerer`; lezen en reserveren voor iedereen van de entiteit; zaal, week en reservatie van de andere entiteit 403 via API en MCP (toegevoegd aan `cloison.test.js`, ook aan de volledigheidscontrole die ze miste); onderwerp van een bezetting alleen voor de aanvrager en wie beheert; contact van een externe begunstigde nooit geëxporteerd; geen dubbele reservatie, gecontroleerd in de transactie; reeksen op de kalender en het muuruur van Brussel (zomer- en wintertijd getest), hoogstens 366 dagen en 52 datums. Afhankelijkheden: geen nieuwe; sinds 07/12/2026 een hoog advies op `unzipper` 0.10.14 onder `exceljs` (GHSA-2756-j7rr-9464), oplossing buiten het bereik van `exceljs`, pad niet gebruikt (de GMAO schrijft Excel-bestanden, leest er nooit): E-50 uitgebreid, forceren voorgelegd aan Renaud. Controle 9 van `recette.sh` beperkt tot de aanmelding van controle 7 (vroeger volstond een aanmelding van een vorige doorloop). Migratie `025_salles` getest in containers op een 0.26.0 (10/10 voor en na, terugkeer zonder herstel: alleen controle 5 faalt). 17 foutbewijzen.

## 0.26.0 (07/12/2026)

Stap 21 B: escalatie, automatische afsluiting, groepsacties, dochterfiche, matrix impact en urgentie, veelvoorkomende aanvragen, exports van de andere lijsten en afdrukbare versies, ronde per gebouw. Groepsacties, dochterfiche en ronde met `demandes:traiter`; nieuwe permissie `demandes:escalade` (verantwoordelijke); elke export met de rechten en filters van zijn lijst (gebruikers, logboek en diensten enkel voor de beheerder van de toepassing), reden van een afwezigheid enkel voor wie de afwezigheden beheert, export in het logboek zonder inhoud. Tussenschot: aanvraag, dochterfiche, model en ronde van de andere entiteit geweigerd zonder iets prijs te geven. Impact en urgentie nooit aan de aanvrager. Negen MCP-tools (219), E-17 dertig routes. Geen nieuwe afhankelijkheid; E-50 uitgebreid (zeven matige meldingen, uitgang 0 met `--audit-level=high`). Migratie `024_etape21b`, rechtstreeks geïnstalleerd op 0.24.0 in containers getest (`recette.sh` 10/10 ervoor en erna). 26 bewijzen van falen in de Franse tekst.

## 0.25.0 (04/12/2026)

Stap 21 A: taak toevertrouwd aan een aannemer en per e-mail verzonden, werkbonnen in PDF, wachtdienst, meldingsvoorkeuren en dagelijks overzicht, RGPD-11; in punt 0 het gebrek D1 van de keuring van 0.24.0. Versie voor de aannemer van de werkbon en de e-mail zonder toegang, sleutel of aanvrager (tenzij het vakje aangevinkt is, standaard niet); tien routes toegevoegd aan de controles van de scheiding tussen entiteiten; vergrendelde meldingen geweigerd (409); één waarschuwing van de wachtdienst per aanvraag; verslagen van aannemers in het nginx-blok van 11 MB (gebrek gevonden bij het nalezen, gezien in containers: een verslag van 2 MB vóór de correctie door nginx geweigerd). `pdfkit` 0.21.0; audit ongewijzigd (E-50). Rechtstreekse installatie op 0.24.0 in containers geprobeerd: `recette.sh` 10/10. 15 bewijzen van falen.

## 0.24.0 (03/12/2026)

Stap 20: installeerbare toepassing, werken zonder netwerk voor de arbeider, gegevens op het toestel beperkt tot de dag en de open fiches, gewist bij het afmelden (SEC-06), pictogram van de toepassing. Rechtstreeks op 0.22.1 geïnstalleerd (DV-217). Bewaard antwoord van een handeling gebonden aan de persoon; uur van de handeling 72 u terug en 2 min vooruit, nooit vóór het begin, de pauze of het wachten; een handeling wordt één keer uitgevoerd. Nooit op het toestel: anti-CSRF-token, « Komend », aanvragen, berichten, afbeeldingen; API-antwoorden nooit door de service worker bewaard. Pictogram: PNG, exacte afmetingen, 512 KB, zonder metadata, enkel de beheerder (recht gecontroleerd vóór het lezen van het bestand). nginx: `/sw.js` en `/index.html` met `expires -1`, gecontroleerd met de images van `docker-compose.yml`. 49 weggenomen beschermingen, elk door een test of controle opgemerkt. Niet geprobeerd: Safari op een echte iPhone, handtekening zonder netwerk in een echte browser, `certutil` op Windows. Volledig rooster: Franse tekst.

## 0.23.0 (01/12/2026)

Stap 19: verslag van de arbeider, in wacht zetten met een reden, aanvraag ter plaatse gemeld, verdeling door de ploegbaas, handtekening van de verantwoordelijke van het lokaal, uitvoerder getoond aan de aanvrager, enkel foto's „na” voor de aanvrager; nginx-grens van 1 MB verbeterd op vier uploadroutes. Scheiding tussen entiteiten getest via API en MCP (129 gevallen). Nooit aan de aanvrager, in een bericht of een e-mail: verslag, toelichting bij een wachttijd, handtekening en naam van de ondertekenaar; journaal zonder tekst, naam of afbeelding. Afbeelding van de handtekening: PNG, 150 000 bytes, gecontroleerd en zonder metagegevens. Vier nieuwe MCP-tools (198), twee routes meer buiten de MCP (E-17, vijftien). Geen nieuwe afhankelijkheid. Bewijs van falen: negentien controles, elk afzonderlijk verwijderd, doen minstens één test falen (lijst in de Franse tekst).

## 0.22.1 (01/12/2026)

Correctie na de acceptatietest van 0.22.0: de instructies van de kwalificatie verschijnen op de interventiefiche (de server gaf ze al door); hulptekst bij de rollen van een document verduidelijkt; de rondleiding wacht tot een fiche of venster gesloten is; CodeQL-melding in een test verholpen. Geen nieuwe route, gegevens, rechten of afhankelijkheden. Volledig rooster: Franse tekst.

## 0.22.0 (30/11/2026)

Stap 18: scherm van de arbeider (« Mijn dag », interventiefiche, uren, foto's voor en na), berichten aan de arbeider, toegang en sleutel, telefoon van het profiel, referentiedocumenten. Scheiding tussen entiteiten getest voor taken, foto's en documenten; de arbeider ziet enkel zijn taken (de ploegbaas ook die van zijn ploegen); geen geolocatie (`Permissions-Policy: geolocation=()`), geen rangschikking of totaal van de uren; nooit in het logboek: telefoonnummer, tekst van de toegang, fotobestand, beschrijving, link en bestandsnaam van een document. Twaalf beschermingen één voor één weggenomen: telkens faalt minstens één test (één overlevende, test versterkt). Twee fouten gevonden en verbeterd: « 0 » onder « Pauze » (schermafbeelding) en het tabblad « Achterstallig » met zijn teller afgesneden op 320 px (`mobile:check`; nu « Te laat »). Veertien MCP-tools (194).

## 0.21.5 (26/11/2026)

Feedback van de gebruikerstest van 26/11/2026 en van de test van 0.21.4. Een voorgestelde plaats moet bevestigd worden voor het verzenden; de rode rand van een geweigerde datum blijft staan; de laatste activiteit telt nooit een interne nota; de aanvragen in de buurt worden zonder naam van de aanvrager gegeven; de kop past in de breedte van 768 tot 1280 px; `ci.yml` krijgt enkel leesrecht op de code. Geen nieuwe afhankelijkheid. Bewijzen van falen: zie de Franse tekst.

## 0.21.4 (25/11/2026)

Correctie van controle 7 van de test van 0.21.3 op NIXUS: een getypte datum die het veld weigerde en daarna verlaten werd zonder op een knop te klikken (Tab, klik elders, venster naar de achtergrond), werd ongemerkt vervangen door de oude datum, die daarna opgeslagen werd. Het veld wordt nu gemarkeerd en « Datum of uur niet aanvaard » verschijnt zodra het verlaten wordt; opslaan blijft geblokkeerd tot de tekst verbeterd is of een datum in de kalender gekozen is. Een geldige datum die kort na een klik opnieuw getypt wordt, wordt niet meer geweigerd. Getest met echte toetsenborden en muizen in Chromium en WebKit; bewijzen van falen in de Franse tekst.

## 0.21.3 (25/11/2026)

Correctie na de audit van het lastenboek: een heropende of wachtende aanvraag wordt « Werken beëindigd » met haar laatste taak; een taak van een nog te kwalificeren aanvraag start niet; de technische dienst wordt verwittigd van elke nieuwe aanvraag (alleen die dienst van de entiteit, nooit de auteur, zonder beschrijving); Alt+Pijl omlaag heropent de kalender na Escape; het kalenderpictogram staat links (een klik wist een ingevuld veld niet meer); een niet aanvaarde getypte datum of uur blokkeert het opslaan in elk formulier. Bewijzen van falen in de Franse tekst.

## 0.21.2 (24/11/2026)

Correctie na de test van 0.21.1 op NIXUS: op een pc opende de kalender zodra men een datumveld aanraakte en bedekte hij wat volgt; in « De taak beëindigen » viel een klik op « Einde van het werk » in de uren van de kalender van het begin en wijzigde hij het begin ongemerkt. Bovendien verliest een echte muisklik de focus al bij het indrukken: de regel van 0.21.1 gold alleen voor gestuurde klikken. Correcties: `ChampDate.tsx` voor alle datum-, uur- en periodevelden (kalender via het pictogram of Alt+Pijl omlaag op een pc, oorspronkelijk gedrag op een aanraakscherm) en `installerSaisieDate()` luistert ook naar `pointerdown` en `mousedown`. Getest met echte muisklikken in Chromium en WebKit; bewijzen van falen in `docs/fr/SECURITE.md`.

## 0.21.1 (24/11/2026)

Correctie van de anomalie van de test van 0.21.0: in « De taak beëindigen » bewaarde een getypt uur zonder Enter, verstuurd zonder dat het veld de focus verloor, het vooraf ingevulde uur in plaats van het getoonde. Regel voor de hele toepassing (`saisieDate.ts`): vóór elke klik of verzending van buiten het veld krijgt het actieve datum- of uurveld Enter en verliest het de focus; het venster weigert een tekst die het veld niet aanvaardde. Getest: getoond uur verzonden; ongeldige tekst tegengehouden; faalbewijzen in de Franse tekst. Geen migratie, geen nieuwe route, afhankelijkheid of permissie.

## 0.21.0 (20/11/2026)

Werkelijke uren van de taken, afwezigheden van de arbeiders, planning per week en dag, niet-geplande taken en conflicten, datum aangekondigd aan de aanvrager, correcties van de test van 0.20.0. Getest: afwezigheden en planning van een andere entiteit geweigerd of leeg, via de API en de MCP; afwezigheid van een arbeider van beide entiteiten, genoteerd in de andere: zonder gevolg; reden van een afwezigheid nooit in het logboek en enkel getoond aan de beheerder en de verantwoordelijke; werkelijke uren nooit in de toekomst, einde na begin; migratie `018_planning` op een basis 0.20.0, terugkeer naar 0.20.0 geprobeerd. Bewijzen van falen: elf beschermingen, zie de Franse tekst. Telefooncontrole: 66 schermen zonder fout. Geen nieuwe afhankelijkheid.

## 0.20.0 (19/11/2026)

Taken, toewijzing, « Gepland », voorstel van arbeiders, filters per ploeg en arbeider, correcties van de test van 0.19.0. Getest: taken en taken van een aanvraag van een andere entiteit geweigerd (403, 404 onbekend), via de API en de MCP; vakgebied, arbeider of ploeg van een andere entiteit geweigerd (409); filters van een andere entiteit: lege lijst; aanvrager zonder taken noch namen van arbeiders; teksten van taken nooit in het logboek; MCP-plafond van 60 oproepen nu getest; migratie `017_taches` op een basis 0.19.0. Bewijzen van falen: zie de Franse tekst. Gevonden en verbeterd: kalenderpaneel buiten het scherm op 320 px. Geen nieuwe afhankelijkheid.

## 0.19.0 (18/11/2026)

Correcties van de test van 0.18.0; vakgebieden en bekwaamheden; ploegen, leden en uurroosters; profiel van de arbeiders; externe aannemers; vakgebied van de categorieën en bij de kwalificatie. Getest: ploeg, aannemer en arbeider van een andere entiteit geweigerd (403, 404 voor een arbeider die niet van de entiteit is), via API en MCP; lezen en schrijven volgens de nieuwe permissies; ploegbaas en leden met de juiste rol (anders 409); uurrooster (één tijdvak per dag, begin vóór einde); ondernemingsnummer (controlegetal modulo 97, uniek in de entiteit); waarden van de lijsten van de entiteit alleen; vakgebied van een aanvraag niet zichtbaar voor de aanvrager; logboek met id’s, bij het lezen benoemd; migratie op een basis van 0.18.0. Negentien beschermingen één voor één verwijderd: telkens minstens één mislukte test (`docs/fr/SECURITE.md`). `npm audit`: ongewijzigd (E-50, E-09).

## 0.18.0 (18/11/2026)

Globaal zoeken, export naar Excel en CSV, assistent, rondleiding. Exports via de bestaande lijstfuncties: entiteit BB exporteert niets van AA, een aanvrager zonder `demandes:entite` 403, zonder sessie 401, onbekende parameter 400; CSV-formules geneutraliseerd, Excel als tekst; maximum 5 000 regels vóór het laden; logboek zonder inhoud; bestand nooit bewaard. Assistent lokaal, zonder taalmodel of uitgaande oproep; stelt alleen schermen voor die de persoon kan openen. Geen nieuwe MCP-tool. `npm audit` server: 2 matige (`uuid` onder `exceljs`, E-50). Bewijs van falen: veertien beschermingen apart weggenomen, telkens minstens één test faalt (details in de Franse tekst).

## 0.17.0 (17/11/2026)

Meldingen (bel), e-mail (testmodus of SMTP, verzendwachtrij), e-mailmodellen, berichten over aanvragen, de draad en tickets, termijnwaarschuwingen. Melding van een andere entiteit 403, van een andere persoon 404, ook via MCP; e-mail en modellen alleen voor de beheerder; geen bericht over de eigen handeling, behalve de ontvangstbevestiging per e-mail (DEM-12); geen vrije tekst in een melding of e-mail (NOT-06); SMTP-wachtwoord versleuteld; `nodemailer` zonder toegang tot bestanden of webadressen. Migratie `015_notifications`; nieuwe afhankelijkheid `nodemailer` 10.6.0 (afwijking E-48). Faalbewijs: zestien beschermingen, elk afzonderlijk weggenomen, doen minstens één test falen.

## 0.16.1 (16/11/2026)

Het diensthoofd leest de bijlagen van de aanvragen die het moet goedkeuren (een ander diensthoofd, een vervanger buiten zijn periode en een collega niet; een bijlage van een interne nota nooit); een aanvraag met gevaar slaat de goedkeuring over (P1, logboek `danger`). Geen nieuwe gegevens, geen migratie, geen nieuwe afhankelijkheid. Faalbewijs: elke bescherming afzonderlijk weggenomen doet minstens één test falen.

## 0.16.0 (10/11/2026)

Goedkeuring door het diensthoofd, diensten en goedkeurders, aanvraag ingevoerd door de technische dienst, samenvoegen, opsplitsen, kolommen per status; migratie `014_validation`. Getest: diensten, goed te keuren aanvragen, samenvoegen en opsplitsen van de andere entiteit 403 (API en MCP); een goedkeurder leest en keurt enkel de aanvragen van zijn diensten goed (de vervanger tijdens zijn periode); de technische dienst keurt niet goed in de plaats van het hoofd; samenvoegen en opsplitsen alles of niets, niets gewist; logboek zonder vrije tekst; « Verplaatsen » stelt enkel toegestane overgangen voor. Bewijs van falen: elf beschermingen één voor één verwijderd, telkens minstens één test in fout (zie de Franse tekst); één leemte gevonden en gedicht (goedkeurder van een andere dienst). `mobile:check`: 41 schermen, drie accounts, geen fout.

## 0.15.0 (09/11/2026)

Berichten, interne nota's met vermelding, antwoordmodellen, volgen; migratie `013_messages`. Getest: berichten, gelezen-markering, bijlagen van berichten, te vermelden personen, volgen en modellen van de andere entiteit 403 (API en MCP); de berichten worden enkel gelezen door de aanvrager, de begunstigde en de dienst, nooit door wie alleen volgt; interne nota's en hun bijlagen enkel voor de dienst; namen van de agenten verborgen voor de aanvrager; schrijven enkel bij een open aanvraag; vermelding enkel in een interne nota en enkel van leden van de dienst; geen vrije tekst in het auditlogboek; modellen aanvaarden enkel `{numero}`, `{lieu}`, `{etat}`, `{prenom}`; het profiel wordt herlezen bij terugkeer naar het tabblad (R1). Bijlagen van berichten buiten MCP (E-17, zesde route). Negen beschermingen één voor één weggenomen: telkens minstens één mislukte test. `npm audit`: server 0, interface 3 matig (E-09).

## 0.14.0 (08/11/2026)

Levenscyclus van de aanvragen, migratie `012_cycle_de_vie`. Getest: overgang, historiek, aanvulling, annulering, foto en beoordeling van een aanvraag van de andere entiteit 403 (API en MCP); overgangen van de dienst enkel met `demandes:traiter`; de aanvrager en de begunstigde enkel annuleren en heropenen, wie alleen volgt niets; een status die de aanvrager nooit mag bereiken geeft 403, nooit 409; elke ontbrekende overgang geweigerd; annuleren geweigerd zodra de aanvraag « Bezig » was; heropenen enkel binnen de termijn; één beoordeling per afsluiting; opschorting enkel voor een aangevinkte reden; geen vrije tekst in het auditlogboek (`commentaire_donne`, `compte_rendu_donne`). `recette.sh`: wachtwoord zichtbaar getypt, enkel de lengte getoond. Elke bescherming apart verwijderd: minstens één fout. Geen nieuwe afhankelijkheid.

## 0.13.0 (08/11/2026)

Foto van de plek op de fiche van een aanvraag, enkel voor de technische dienst (`photo_lieu`), filter « Zonder foto » in Patrimonium (`has_photo`), correcties D1 tot D10 en M1 tot M5. Getest: de foto en de aanvraag van de andere entiteit 403; nooit aan de aanvrager; `has_photo` enkel 0 of 1 en enkel de actieve entiteit; de reden van een ticketstatus niet meer in het auditlogboek (`motif_donne`); geen rauwe code meer in het logboek; kop tot 320 px. Elke correctie apart verwijderd: minstens één fout. Geen migratie, geen nieuwe afhankelijkheid.

## 0.12.0 (06/11/2026)

Hulp per scherm en lokale FAQ (standaard, sectie 13.1), migratie `011_faq`. Getest: een item van een entiteit wordt alleen gelezen in die entiteit en beheerd door haar technische dienst of de beheerder (API en MCP, andere entiteit 403); een gemeenschappelijk item alleen door de beheerder; een vraag wordt alleen door de behandelaar en alleen opgelost of afgesloten omgezet, één keer; intrekken met reden, niets verwijderd, logboek met de entiteit; geweigerde instelling met naam en waarde; geen rauwe code meer in het logboek; tellers alleen voor wie een wachtrij behandelt. Elke bescherming apart verwijderd: minstens één fout. Geen nieuwe productie-afhankelijkheid (`@playwright/test` enkel voor ontwikkeling).

## 0.11.0 (05/11/2026)

Tickets (standaard, sectie 13.5), modules uit het sjabloon 1.3.0 overgenomen en aangepast aan de rollen per entiteit. Getest: een functionele vraag wordt alleen gelezen en behandeld door de technische dienst van de entiteit van het ticket en door de aanvrager (API en MCP, andere entiteit 403); interne nota onzichtbaar voor de aanvrager; toewijzing alleen aan een behandelaar van de wachtrij in die entiteit; overgangen en verplichte redenen; schermafbeelding gecontroleerd op de eerste bytes en ontdaan van metagegevens, nooit zonder sessie; ticketparameters nooit zonder sessie. Microsoft-aanmelding: geheim-id geweigerd (`SECRET_IS_ID`), enkel de foutcode `AADSTS` in het logboek. Geen nieuwe afhankelijkheid; migratie `010_tickets`, terugdraaien naar 0.10.0 getest. `npm audit --omit=dev`: server 0, interface 3 matige (E-09). Negentien bewijzen van falen in de Franse tekst.

## 0.10.0 (05/11/2026)

Microsoft-aanmelding compatibel met Portal (standaard, sectie 8.6): PKCE, geen `prompt` of `max_age`, token gecontroleerd (RS256, uitgever, publiek, vervaldatum, `nonce`), veilige terugkeer, twee cookies, koppeling via `oid`, noodtoegang van een beheerder. Geen nieuwe afhankelijkheid; migratie `009_sso`. Bewijzen van falen in de Franse tekst.

## 0.9.1 (03/11/2026)

Correctie van 0.9.0 (R1, R2), enkel interface: geen nieuwe afhankelijkheid, migratie, route of permissie. Teller herladen via een route die al voorbehouden is aan `demandes:entite`; status vertaald via een vaste tabel, als tekst weergegeven, onbekende code ongewijzigd. `npm audit --omit=dev`: server 0, interface 3 matige (E-09). Bewijs van falen in de Franse tekst.

## 0.9.0 (02/11/2026)

Technische dienst: dashboard, lijst, kwalificatie, opgeslagen weergaven (stap 8). Geen nieuwe afhankelijkheid, migratie `008_qualification`, zeven nieuwe routes, nieuwe permissie `demandes:qualifier` (beheerder, verantwoordelijke). Kwalificatie enkel met die permissie en in de status « Te kwalificeren » of « Gekwalificeerd »; tussenschot AC en CPAS getest via API en MCP; weergave van een andere persoon 404, van een andere entiteit 403; filters gecontroleerd tegen de catalogus, sortering uit een vaste tabel; instructies en reden nooit aan de aanvrager; logboek zonder vrije tekst. `npm audit --omit=dev`: server 0, interface 3 matige (E-09). Bewijs van falen per verwijderde controle in de Franse tekst.

## 0.8.0 (30/10/2026)

Foto's en bijlagen bij aanvragen (stap 6). Nieuwe afhankelijkheid `multer` 2.5.0 (E-16), migratie `007_pieces_jointes`, vijf nieuwe routes. Bestanden in het geheugen ontvangen, één bestand per verzoek, groottegrens van de entiteit (maximaal 10 MB), type gecontroleerd op de eerste bytes; foto's opgeschoond (EXIF, GPS), pdf's met actieve inhoud (script, bijgevoegd bestand, formulier) geweigerd, ook met geëscapete namen. Rechten en aantal gecontroleerd vóór het lezen van het bestand. Een bijlage van het ontwerp is alleen leesbaar voor de auteur; een bijlage van een aanvraag voor de aanvrager, de begunstigde en de technische dienst, niet voor wie alleen volgt. Echte verwijdering (rij en bestand), journaal zonder bestandsnaam. Downloaden altijd als bijlage, `nosniff`, `no-store`, sandbox. Scheiding tussen entiteiten getest via de API en de MCP. nginx: 11 MB op de enige uploadroute van de bijlagen, elders 1 MB; `backup.sh` kopieert de map `pieces`. `npm audit --omit=dev` server: 0. Bekende grens: een pdf wordt niet herschreven (documentmetagegevens blijven). Bewijs van falen: elke controle afzonderlijk verwijderd doet minstens één test falen.

## 0.7.5 (29/10/2026)

Recente plaatsen in het profiel (`lieux_recents`): alleen gelezen uit de eigen aanvragen van de persoon in de actieve entiteit, inactieve plaatsen uitgesloten, niets extra bewaard. Het foutbericht bij het aanmelden verdwijnt op het scherm zodra het adres verandert of een nieuwe poging door de formuliercontrole wordt tegengehouden; het aanmelden op de server is ongewijzigd. Detail van het auditlogboek: « Ja »/« Nee » voor selectievakjes, lege velden verborgen. Geen nieuwe route, migratie of afhankelijkheid. Bewijs van falen: met de services van 0.7.4 faalt `lieux-recents.test.js` (7 op 8).

## 0.7.4 (29/10/2026)

Namen van de plaats en de categorie in het detail van het auditlogboek (DV-50). De namen worden opgezocht bij het lezen; er wordt niets extra bewaard en het logboek zelf verandert niet. Het logboek blijft voorbehouden aan de beheerder, via de API en de MCP. Twee nieuwe vaste queries, identificatoren als één JSON-parameter doorgegeven. Geen nieuwe route, migratie of afhankelijkheid. Bewijs van falen: met de journaalservice van 0.7.3 faalt `journal-noms.test.js` (5 op 6).

## 0.7.3 (29/10/2026)

Beveiligingscorrectie van de serverafhankelijkheden, zonder functionele wijziging. Gerichte update van het slot van de server, zonder `package.json` te wijzigen en zonder `npm audit fix`: `body-parser` 1.20.9, `fast-uri` 3.1.9, `qs` 6.16.2. `npm audit --omit=dev` van de server: 0 kwetsbaarheden (E-24, E-30 opgelost). Nieuwe test `dependances.test.js`: het slot zakt nooit onder de gecorrigeerde versies. Bewijs van falen: met het slot van 0.7.2 faalt de nieuwe test.

## 0.7.2 (29/10/2026)

Versie zonder functionele wijziging: code klaar voor de openbare GitHub-repository (licentie EUPL-1.2). Geen nieuwe route, afhankelijkheid of migratie. Adres, poorten en mappen van de acceptatiehost in alle bestanden vervangen door voorbeeldwaarden (`192.0.2.10`, 18443, 18080, `/volume1/docker/monapp`); portabiliteitstest uitgebreid tot elk privé-IPv4-adres in de code; `.gitignore` aangevuld; `.github/workflows/ci.yml` toegevoegd (geen geheim, geen uitrol). `npm audit --omit=dev` van de server: 1 hoog, 2 matig, ongewijzigd (E-24); de audit-stap van de CI faalt zolang E-24 niet beslist is (E-30). Bewijs van falen: een privé-IP-adres in `backend/src/config.js` doet de portabiliteitstest falen.

## 0.7.1 (28/10/2026)

Correctieversie zonder nieuwe route, afhankelijkheid of migratie. Het schema van het ontwerp aanvaardt de soort van de plaats (`nature`), zoals het profiel ze geeft; elk ander onbekend veld blijft geweigerd (getest). De interface stuurt enkel de bekende velden van de plaats. Geleverde volledige vermelding herschreven (« Verwerkingsverantwoordelijke: … »), zelfde inhoud. Bewijs van falen: schema of interface in hun staat van 0.7.0 doen de nieuwe tests falen; hersteld: server 289/289, interface 127/127. `npm audit` ongewijzigd (E-24 open).

## 0.7.0 (28/10/2026)

Stap 7 met migratie `006_demandes_formulaire` (enkel toevoegingen) en elf nieuwe routes, elk met hun MCP-tool; geen nieuwe afhankelijkheid. Scheiding AC en CPAS getest op elke nieuwe route met identificator (lezen en schrijven geweigerd vanuit de andere entiteit, via API en MCP); ontwerp enkel leesbaar voor de persoon zelf; vragen enkel schrijfbaar met `categories:gerer`, vermeldingen met `parametres:gerer`. Minimalisatie: geen naam of nummer in de lijst van open aanvragen van hetzelfde gebouw, opmerking van « Ik ook » enkel voor de technische dienst, logboek zonder vrije tekst; ontwerpen buiten het logboek (E-27). Rood van de foutmeldingen minstens 4,5:1 (E-26 opgelost). `npm audit --omit=dev` server: 1 hoog, 2 matig (`body-parser`, `fast-uri` en, sinds 0.5.2 gepubliceerd, `qs`); E-24 open vóór de productie. Bewijs van falen: elke nieuwe controle afzonderlijk weggenomen doet tests falen; hersteld: server 287/287, interface 127/127.

## 0.5.2 (27/10/2026)

Correctieversie zonder nieuwe route, afhankelijkheid of migratie. Invoervelden gebruiken 16 px op kleine schermen zodat de iPhone niet meer inzoomt op een veld; zoomen met twee vingers blijft toegelaten (WCAG 1.4.4). Een e-mailveld toont één melding (verplicht, of « Ongeldig e-mailadres »); het aanmeldscherm controleert het formaat vóór het verzenden; de server controleert nog steeds zelf. Bewijs van falen: met de zeven interfacebestanden van 0.5.1 falen 5 van de 95 interfacetests. `npm audit` ongewijzigd (E-24 open, beslissing van Renaud). E-26 ongewijzigd.

## 0.5.1 (26/10/2026)

Correctieversie zonder nieuwe route, afhankelijkheid of migratie. Verplichte velden worden in de interface vóór het verzenden gemeld (ook alleen spaties); de server weigert nog steeds. Bewijs van falen: met de zeven schermbestanden van 0.5.0 falen 9 van de 89 interfacetests. `npm audit` ongewijzigd (E-24 open, beslissing van Renaud). Contrast van de foutkleur van Ant Design 3,3:1 (E-26).

## 0.5.0 (26/10/2026)

Nieuwe routes voor de aanvragen en de gewone werkplek, migratie `005_demandes`, geen nieuwe afhankelijkheid. Getest: schotten tussen entiteiten (aanvraag, plaats, categorie van de andere entiteit: 403, ook via MCP, zonder een nummer te verbruiken), een aanvrager leest enkel zijn aanvragen, de lijst van de entiteit enkel voor beheerder en verantwoordelijke, spaties verwijderd behalve in wachtwoorden, nummer toegekend in de transactie zonder gaten of dubbels. Bewijs van falen voor elke nieuwe controle. `npm audit --omit=dev`: server 1 hoge en 1 matige kwetsbaarheid (`body-parser`, `fast-uri`), gepubliceerd na 0.4.1, afwijking E-24, beslissing van Renaud; interface 3 matige (E-09). Details in `docs/fr/SECURITE.md`.

## 0.4.1 (23/10/2026)

Correctieversie, zonder nieuwe route, afhankelijkheid of migratie. Nieuw: de naam van wie een fiche wijzigde, wordt alleen gegeven aan personen met een rol in de entiteit van de fiche (anders enkel de datum; getest, bewijs van falen: 1 van 6 tests in `trace` faalt zonder de controle); de interne nummers van de auteurs worden niet meer teruggegeven; het auditlogboek noteert enkel de gewijzigde velden (6 tests, alle zes falen op de code van 0.4.0); geen tabelnaam in een SQL-query geïnterpoleerd. `npm audit --omit=dev`: server 0, interface 3 matige (E-09). Details in `docs/fr/SECURITE.md`.

## 0.4.0 (22/10/2026)

Rooster opnieuw uitgevoerd. Nieuw: categorieën enkel geschreven met `categories:gerer`, prioriteiten, uurrooster, verlofdagen en sluitingen enkel met `delais:gerer` (verantwoordelijke van de technische dienst van de actieve entiteit), via de API en MCP; categorieën en niet-werkdagen gescheiden per entiteit (403, getest); waarden gecontroleerd tegen gesloten catalogi; berekening van de vervaldag begrensd (`CALENDRIER_VIDE` in plaats van een lus); geen persoonsgegevens en geen afhankelijkheid toegevoegd; `npm audit --omit=dev` server 0, interface 3 matige (E-09). Bewijs van falen: zonder de rechtencontroles falen telkens 3 tests in `categories`, `priorites` en `calendrier`; zonder de entiteitscontroles 8 van de 30 in `cloison`. Details in `docs/fr/SECURITE.md`.

## 0.3.1 (22/10/2026)

Inhoudsversie (help, assistent, versienota). Geen nieuwe route, afhankelijkheid of migratie. Rooster opnieuw doorlopen via de volledige testsuites: conform. `npm audit --omit=dev`: server 0, interface 3 matige (E-09).

## 0.3.0 (22/10/2026)

Rooster opnieuw doorlopen. Nieuw: parameters en modules alleen door de beheerder; auditlogboek alleen leesbaar door de beheerder; instellingen van de entiteit alleen door de verantwoordelijke van de actieve entiteit (scheiding getest); uitgeschakelde module geweigerd (403 `MODULE_DISABLED`) na de rolcontrole, voor de API en de MCP; waarden gecontroleerd volgens de catalogus; geen nieuwe afhankelijkheid; `npm audit --omit=dev` server 0, interface 3 matige (E-09). Bewijs van falen: zonder de modulecontrole 3 van 8 tests rood, zonder de controle `parametres:gerer` 3 van 6, zonder de beheerdersreserve van het logboek 1 van 7. Details in `docs/fr/SECURITE.md`.

## 0.2.0 (21/10/2026)

Het rooster werd opnieuw uitgevoerd. Nieuwe controles: scheiding van plaatsen, foto's en waardelijsten tussen entiteiten, lezen en schrijven, via de API en MCP (403); opgeladen bestanden gecontroleerd op de eerste bytes, de structuur en de afmetingen, metagegevens verwijderd (EXIF, GPS-positie, toestel, commentaar, tekstblokken van PNG), echte verwijdering van vervangen of gewiste foto's, opslag buiten de webroot, geauthenticeerd lezen, CSRF bij het opladen, groottegrens (413 door de API en door nginx). `npm audit --omit=dev`: server 0; interface 3 matige (ongewijzigd, E-09). Volledige audit van de interface: 12 hoge, 7 matige en 1 lage, allemaal in de bouw- en testhulpmiddelen (E-18). Geen nieuwe afhankelijkheid; `multer` niet gebruikt (E-16). Bewijs van falen: zonder de entiteitscontrole op de plaatsen falen 11 van de 21 tests van `cloison.test.js`; zonder die op de waardelijsten falen er 4; zonder het verwijderen van de metagegevens of de typecontrole faalt telkens één test van `lieux.test.js`.

## 0.1.0 (15/10/2026)

Alle controles van sectie 10.2 van de standaard zijn uitgevoerd of als niet van toepassing gemarkeerd (wachtwoordherstel en bestandsupload bestaan nog niet). De drie controles die nooit « niet uitgevoerd » mogen blijven (gecommitte geheimen, toegangscontrole aan de serverkant, IDOR) zijn uitgevoerd. `npm audit --omit=dev`: server 0 kwetsbaarheden; interface 3 matige (`react-router-dom` 6, open omleiding, enkel opgelost in versie 7, generatiewissel verboden zonder akkoord van Renaud), geen hoge of kritieke. Bewijs van falen van de scheidingstests: zonder de controle falen 3 van de 6 tests in `cloison.test.js`.
