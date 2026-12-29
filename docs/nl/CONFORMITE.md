# Conformiteitsregister

Versie van de toepassing: **0.37.0** · Bijgewerkt op 28/12/2026

Dit register volgt punt 16.3 van de standaard. Het zegt wat de toepassing dekt en wat niet. **De toepassing noemt zichzelf niet « conform »**: ze bewaart verwijzingen en berekent vervaldagen, ze vervangt noch de preventieadviseur noch een erkend organisme.

**Eerste lijst, goed te keuren door de preventieadviseur van elke entiteit voor elk reëel gebruik (D-12, CTL-05).** Geen enkele verwijzing wordt als goedgekeurd geleverd. De goedkeuring wordt genoteerd op het scherm « Soorten keuringen », versie per versie.

## 1. Regels

- Geen frequentie en geen artikel in de code: alles staat bij de levering in `backend/config/types-controle.json` en daarna in de databank van elke entiteit, waar de verantwoordelijke het wijzigt met een gedateerde versie. De oude versie blijft leesbaar en geldt voor voorbije data.
- « In de bron gelezen »: het artikel is op de vermelde dag gelezen in zijn tekst, of in de weergave door de bevoegde overheid. Die lezingen zijn gedaan door Claude, met een hulpmiddel dat de pagina's samenvat: ze vervangen niet de lezing door een bevoegd persoon. « Na te lezen »: de frequentie komt van een officiële pagina of een oude kopie, niet van de geldende tekst.
- Volgende vervaldag: datum van de keuring plus de frequentie, op dezelfde dag van de maand, of de laatste dag van de maand als die niet bestaat.
- Elke regel heeft haar test in `backend/tests/conformite.test.js`, onder dezelfde code.

## 2. Geleverde soorten keuringen

| Code | Keuring | Tekst en artikel | Frequentie | Erkenning vereist | In de bron gelezen | Verduidelijking |
| --- | --- | --- | --- | --- | --- | --- |
| ELEC-BT | Elektrische installatie op laagspanning (niet-huishoudelijk) | Algemeen Reglement op de elektrische installaties (AREI), boek 1, koninklijk besluit van 8 september 2019, artikel 6.5.2 | Om de 5 jaar | Ja | Na te lezen | Frequentie vermeld door de FOD Werkgelegenheid; tekst van het AREI na te lezen voor elk reëel gebruik. |
| ELEC-HT | Elektrische installatie op hoogspanning | Algemeen Reglement op de elektrische installaties (AREI), boek 2, koninklijk besluit van 8 september 2019, artikel 6.5 | Elk jaar | Ja | Na te lezen | Frequentie vermeld door de FOD Werkgelegenheid; tekst van het AREI na te lezen voor elk reëel gebruik. |
| ASC-AN | Lift onderhouden door een gecertificeerd bedrijf: jaarlijkse preventieve inspectie | Koninklijk besluit van 9 maart 2003 betreffende de beveiliging van liften, artikel 6, § 2, 1° | Elk jaar | Ja | Na te lezen | Te combineren met de halfjaarlijkse inspectie (ASC-SEM). Tekst van het besluit na te lezen in de geldende versie (gewijzigd in 2022) voor elk reëel gebruik. |
| ASC-SEM | Lift onderhouden door een gecertificeerd bedrijf: halfjaarlijkse inspectie | Koninklijk besluit van 9 maart 2003 betreffende de beveiliging van liften, artikel 6, § 2, 1° | Om de 6 maanden | Ja | Na te lezen | Heeft betrekking op de punten van bijlage II. Tekst van het besluit na te lezen in de geldende versie (gewijzigd in 2022) voor elk reëel gebruik. |
| ASC-TRI | Lift onderhouden door een niet-gecertificeerd bedrijf: driemaandelijkse inspectie | Koninklijk besluit van 9 maart 2003 betreffende de beveiliging van liften, artikel 6, § 2, 2° | Om de 3 maanden | Ja | Na te lezen | Vervangt ASC-AN en ASC-SEM als het onderhoudsbedrijf niet gecertificeerd is. Tekst van het besluit na te lezen in de geldende versie (gewijzigd in 2022) voor elk reëel gebruik. |
| CHAUD-GAZ | Gasketel of gaswaterverwarmer: periodieke EPB-controle | Besluit van de Brusselse Hoofdstedelijke Regering van 21 juni 2018 betreffende de controle en het onderhoud van verwarmings- en klimaatregelingssystemen, artikel 2.2.1, § 2, 3° | Om de 2 jaar | Ja | 28/12/2026 | Brussels Hoofdstedelijk Gewest. Erkend verwarmingsketeltechnicus. |
| CHAUD-LS | Ketel op vloeibare of vaste brandstof: periodieke EPB-controle | Besluit van de Brusselse Hoofdstedelijke Regering van 21 juni 2018 betreffende de controle en het onderhoud van verwarmings- en klimaatregelingssystemen, artikel 2.2.1, § 2, 4° | Elk jaar | Ja | 28/12/2026 | Brussels Hoofdstedelijk Gewest. Erkend (vloeibaar) of gekwalificeerd (vast) technicus. |
| CLIM-12 | Klimaatregeling van 12 tot 100 kW: EPB-diagnose | Besluit van de Brusselse Hoofdstedelijke Regering van 21 juni 2018 betreffende de controle en het onderhoud van verwarmings- en klimaatregelingssystemen, artikel 3.1.1 | Om de 15 jaar | Ja | 28/12/2026 | Brussels Hoofdstedelijk Gewest. EPB-adviseur klimaatregeling. |
| CLIM-100 | Klimaatregeling van meer dan 100 kW: EPB-diagnose | Besluit van de Brusselse Hoofdstedelijke Regering van 21 juni 2018 betreffende de controle en het onderhoud van verwarmings- en klimaatregelingssystemen, artikel 3.1.1 | Om de 5 jaar | Ja | 28/12/2026 | Brussels Hoofdstedelijk Gewest. EPB-adviseur klimaatregeling. |
| INC-EXT | Brandblussers en haspels | Codex over het welzijn op het werk, boek III, titel 3 (brandpreventie), artikel III.3-22, § 1er | Elk jaar | Niet gevraagd door de tekst | 28/12/2026 | Minstens eenmaal per jaar, vaker als de fabrikant, de installateur of de regels van goed vakmanschap dat vragen. |
| INC-DET | Branddetectie en brandalarm | Codex over het welzijn op het werk, boek III, titel 3 (brandpreventie), artikel III.3-22, § 1er | Elk jaar | Niet gevraagd door de tekst | 28/12/2026 | Minstens eenmaal per jaar, vaker als de fabrikant, de installateur of de regels van goed vakmanschap dat vragen. |
| ECL-SEC | Veiligheidsverlichting | Codex over het welzijn op het werk, boek III, titel 3 (brandpreventie), artikel III.3-11, § 3 | Niet vastgelegd | Niet gevraagd door de tekst | Na te lezen | Het artikel vereist deze verlichting op de evacuatiewegen; geen becijferde frequentie gevonden in de bron. Frequentie te bepalen met de preventieadviseur. |
| JEUX | Speelterrein: inspectie- en onderhoudsschema | Koninklijk besluit van 28 maart 2001 betreffende de uitbating van speelterreinen, artikel 5 et 9 | Niet vastgelegd | Niet gevraagd door de tekst | 28/12/2026 | De tekst legt geen frequentie op: de uitbater schrijft ze in zijn schema en moet kunnen aantonen dat hij het volgt. |
| LEV-AN | Hefwerktuig: volledig onderzoek | Algemeen Reglement voor de arbeidsbescherming (ARAB), artikel 281 | Om de 12 maanden | Ja | 28/12/2026 | Geldt niet meer voor liften. |
| LEV-TRI | Hefwerktuig: kabels, kettingen, haken en veiligheidsonderdelen | Algemeen Reglement voor de arbeidsbescherming (ARAB), artikel 281 | Om de 3 maanden | Ja | 28/12/2026 | Een zelden gebruikt toestel, uitsluitend voor goederen, mag op advies van het organisme minder vaak worden nagekeken, nooit na meer dan twaalf maanden. |
| LEGIO | Legionella in het sanitair warm water | Geen algemene tekst gevonden voor gemeentelijke gebouwen in het Brussels Hoofdstedelijk Gewest | Niet vastgelegd | Niet gevraagd door de tekst | Na te lezen | Verplichting en frequentie te bepalen met de preventieadviseur; zwembaden hebben hun eigen besluit (16 februari 2023). |

## 3. Bronnen

- ELEC-BT, ELEC-HT: <https://emploi.belgique.be/fr/themes/bien-etre-au-travail/lieux-de-travail/installations-electriques-et-rgie>
- ASC-AN, ASC-SEM, ASC-TRI: <https://emploi.belgique.be/fr/themes/bien-etre-au-travail/equipements-de-travail/ascenseurs>
- CHAUD-GAZ, CHAUD-LS, CLIM-12, CLIM-100: <https://environnement.brussels/media/17728/download>
- INC-EXT, INC-DET, ECL-SEC: <https://www.werk.belgie.be/sites/default/files/content/documents/Bien-%C3%AAtre%20au%20travail/R%C3%A9glementation/Code%20livre%20III%20titre%203%20Pr%C3%A9vention%20de%20l%E2%80%99incendie%20sur%20les%20lieux%20de%20travail.pdf>
- JEUX: <https://gallilex.cfwb.be/sites/default/files/imports/26088_000.pdf>
- LEV-AN, LEV-TRI: <https://employment.belgium.be/sites/default/files/content/documents/Bien-%C3%AAtre%20au%20travail/R%C3%A9glementation/art280_281_RGPT.pdf>

## 4. Wat niet gedekt is

- De na te lezen teksten (« Na te lezen » hierboven): elektrische installaties, liften (besluit gewijzigd in 2022, geldende tekst niet gelezen), veiligheidsverlichting, legionella.
- De keuringen voor de ingebruikname, na een verbouwing, en de keuringen eigen aan een milieuvergunning, een zwembad, een tank of een stoomtoestel: toe te voegen door de verantwoordelijke als ze in de entiteit bestaan.
- De opvolging: geen automatische controle van wetswijzigingen. Per entiteit is een verantwoordelijke voor de opvolging aan te duiden.
