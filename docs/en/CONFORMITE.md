# Compliance register

Application version: **0.38.0** · Updated on 30/12/2026

This register follows section 16.3 of the standard. It states what the application covers and what it does not. **The application does not call itself "compliant"**: it keeps references and computes due dates; it replaces neither the prevention adviser nor an approved body.

**First list, to be validated by each entity's prevention adviser before any real use (D-12, CTL-05).** No reference is shipped as validated. Validation is recorded on the "Types de contrôle" screen, version by version.

## 1. Rules

- No frequency and no article in the code: everything ships in `backend/config/types-controle.json`, then lives in each entity's database, where the manager changes it through a dated version. The old version stays readable and applies to past dates.
- "Read at the source": the article was read in its text, or in the competent authority's restatement, on the given day. These readings were made by Claude, with a tool that summarises pages: they do not replace a reading by a competent person. "To be reread": the frequency comes from an official page or an old copy, not from the text in force.
- Next due date: date of the inspection plus the frequency, same day of the month, or the last day of the month when it does not exist.
- Each row has its test in `backend/tests/conformite.test.js`, under the same code.

## 2. Inspection types shipped

| Code | Inspection (French label) | Text and article (French title) | Frequency | Approval required | Read at the source |
| --- | --- | --- | --- | --- | --- |
| ELEC-BT | Installation électrique à basse tension (non domestique) | Règlement général sur les installations électriques (RGIE), livre 1, arrêté royal du 8 septembre 2019, article 6.5.2 | Every 5 years | Yes | To be reread |
| ELEC-HT | Installation électrique à haute tension | Règlement général sur les installations électriques (RGIE), livre 2, arrêté royal du 8 septembre 2019, article 6.5 | Every year | Yes | To be reread |
| ASC-AN | Ascenseur entretenu par une entreprise certifiée : inspection préventive annuelle | Arrêté royal du 9 mars 2003 relatif à la sécurité des ascenseurs, article 6, § 2, 1° | Every year | Yes | To be reread |
| ASC-SEM | Ascenseur entretenu par une entreprise certifiée : inspection semestrielle | Arrêté royal du 9 mars 2003 relatif à la sécurité des ascenseurs, article 6, § 2, 1° | Every 6 months | Yes | To be reread |
| ASC-TRI | Ascenseur entretenu par une entreprise non certifiée : inspection trimestrielle | Arrêté royal du 9 mars 2003 relatif à la sécurité des ascenseurs, article 6, § 2, 2° | Every 3 months | Yes | To be reread |
| CHAUD-GAZ | Chaudière ou chauffe-eau au gaz : contrôle périodique PEB | Arrêté du Gouvernement de la Région de Bruxelles-Capitale du 21 juin 2018 relatif au contrôle et à l'entretien des systèmes de chauffage et de climatisation, article 2.2.1, § 2, 3° | Every 2 years | Yes | 28/12/2026 |
| CHAUD-LS | Chaudière au combustible liquide ou solide : contrôle périodique PEB | Arrêté du Gouvernement de la Région de Bruxelles-Capitale du 21 juin 2018 relatif au contrôle et à l'entretien des systèmes de chauffage et de climatisation, article 2.2.1, § 2, 4° | Every year | Yes | 28/12/2026 |
| CLIM-12 | Climatisation de 12 à 100 kW : diagnostic PEB | Arrêté du Gouvernement de la Région de Bruxelles-Capitale du 21 juin 2018 relatif au contrôle et à l'entretien des systèmes de chauffage et de climatisation, article 3.1.1 | Every 15 years | Yes | 28/12/2026 |
| CLIM-100 | Climatisation de plus de 100 kW : diagnostic PEB | Arrêté du Gouvernement de la Région de Bruxelles-Capitale du 21 juin 2018 relatif au contrôle et à l'entretien des systèmes de chauffage et de climatisation, article 3.1.1 | Every 5 years | Yes | 28/12/2026 |
| INC-EXT | Extincteurs et dévidoirs | Code du bien-être au travail, livre III, titre 3 (prévention de l'incendie), article III.3-22, § 1er | Every year | Not required by the text | 28/12/2026 |
| INC-DET | Détection et alarme incendie | Code du bien-être au travail, livre III, titre 3 (prévention de l'incendie), article III.3-22, § 1er | Every year | Not required by the text | 28/12/2026 |
| ECL-SEC | Éclairage de sécurité | Code du bien-être au travail, livre III, titre 3 (prévention de l'incendie), article III.3-11, § 3 | Not set | Not required by the text | To be reread |
| JEUX | Aire de jeux : schéma d'inspection et d'entretien | Arrêté royal du 28 mars 2001 relatif à l'exploitation des aires de jeux, article 5 et 9 | Not set | Not required by the text | 28/12/2026 |
| LEV-AN | Appareil de levage : visite complète | Règlement général pour la protection du travail (RGPT), article 281 | Every 12 months | Yes | 28/12/2026 |
| LEV-TRI | Appareil de levage : câbles, chaînes, crochets et organes de sécurité | Règlement général pour la protection du travail (RGPT), article 281 | Every 3 months | Yes | 28/12/2026 |
| LEGIO | Légionelle dans l'eau chaude sanitaire | Aucun texte général trouvé pour les bâtiments communaux de la Région de Bruxelles-Capitale | Not set | Not required by the text | To be reread |

## 3. Sources

- ELEC-BT, ELEC-HT: <https://emploi.belgique.be/fr/themes/bien-etre-au-travail/lieux-de-travail/installations-electriques-et-rgie>
- ASC-AN, ASC-SEM, ASC-TRI: <https://emploi.belgique.be/fr/themes/bien-etre-au-travail/equipements-de-travail/ascenseurs>
- CHAUD-GAZ, CHAUD-LS, CLIM-12, CLIM-100: <https://environnement.brussels/media/17728/download>
- INC-EXT, INC-DET, ECL-SEC: <https://www.werk.belgie.be/sites/default/files/content/documents/Bien-%C3%AAtre%20au%20travail/R%C3%A9glementation/Code%20livre%20III%20titre%203%20Pr%C3%A9vention%20de%20l%E2%80%99incendie%20sur%20les%20lieux%20de%20travail.pdf>
- JEUX: <https://gallilex.cfwb.be/sites/default/files/imports/26088_000.pdf>
- LEV-AN, LEV-TRI: <https://employment.belgium.be/sites/default/files/content/documents/Bien-%C3%AAtre%20au%20travail/R%C3%A9glementation/art280_281_RGPT.pdf>

## 4. Not covered

- The texts to be reread ("To be reread" above): electrical installations, lifts (decree amended in 2022, text in force not read), safety lighting, legionella.
- Inspections before commissioning or after alteration, and those specific to an environmental permit, a swimming pool, a tank or a steam appliance: to be added by the manager where they exist.
- Legal watch: no automatic check of changes in the law. Each entity must appoint someone.
