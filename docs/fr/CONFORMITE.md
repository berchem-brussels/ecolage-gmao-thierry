# Registre de conformité

Version de l'application : **0.38.1** · Mis à jour le 31/12/2026

Ce registre suit la section 16.3 du standard. Il dit ce que l'application couvre et ce qu'elle ne couvre pas. **L'application ne se déclare pas « conforme »** : elle garde des références et calcule des échéances, elle ne remplace ni le conseiller en prévention ni un organisme agréé.

**Première liste, à valider par le conseiller en prévention de chaque entité avant toute utilisation réelle (D-12, CTL-05).** Aucune référence n'est livrée comme validée. La validation se note à l'écran « Types de contrôle », version par version.

## 1. Règles

- Aucune fréquence, aucun article dans le code : tout est dans `backend/config/types-controle.json` à la livraison, puis dans la base de chaque entité, où le responsable le change par une version datée. L'ancienne version reste lisible et s'applique aux dates passées.
- « Lue à la source » : l'article a été lu dans son texte, ou dans sa reprise par l'administration compétente, au jour indiqué. Ces lectures ont été faites par Claude, avec un outil qui résume les pages : elles ne remplacent pas la lecture d'une personne compétente. « À relire » : la fréquence vient d'une page officielle ou d'une copie ancienne, pas du texte en vigueur.
- Échéance suivante : date du contrôle plus la fréquence, au même quantième, ramené au dernier jour du mois s'il n'existe pas.
- Chaque ligne a son test dans `backend/tests/conformite.test.js`, sous le même code.

## 2. Types de contrôle livrés

| Code | Contrôle | Texte et article | Fréquence | Agrément requis | Lue à la source | Précision |
| --- | --- | --- | --- | --- | --- | --- |
| ELEC-BT | Installation électrique à basse tension (non domestique) | Règlement général sur les installations électriques (RGIE), livre 1, arrêté royal du 8 septembre 2019, article 6.5.2 | Tous les 5 ans | Oui | À relire | Fréquence donnée par le SPF Emploi ; texte du RGIE à relire avant toute utilisation réelle. |
| ELEC-HT | Installation électrique à haute tension | Règlement général sur les installations électriques (RGIE), livre 2, arrêté royal du 8 septembre 2019, article 6.5 | Tous les ans | Oui | À relire | Fréquence donnée par le SPF Emploi ; texte du RGIE à relire avant toute utilisation réelle. |
| ASC-AN | Ascenseur entretenu par une entreprise certifiée : inspection préventive annuelle | Arrêté royal du 9 mars 2003 relatif à la sécurité des ascenseurs, article 6, § 2, 1° | Tous les ans | Oui | À relire | À combiner avec l'inspection semestrielle (ASC-SEM). Texte de l'arrêté à relire dans sa version en vigueur (modifié en 2022) avant toute utilisation réelle. |
| ASC-SEM | Ascenseur entretenu par une entreprise certifiée : inspection semestrielle | Arrêté royal du 9 mars 2003 relatif à la sécurité des ascenseurs, article 6, § 2, 1° | Tous les 6 mois | Oui | À relire | Porte sur les points de l'annexe II. Texte de l'arrêté à relire dans sa version en vigueur (modifié en 2022) avant toute utilisation réelle. |
| ASC-TRI | Ascenseur entretenu par une entreprise non certifiée : inspection trimestrielle | Arrêté royal du 9 mars 2003 relatif à la sécurité des ascenseurs, article 6, § 2, 2° | Tous les 3 mois | Oui | À relire | Remplace ASC-AN et ASC-SEM quand l'entreprise d'entretien n'est pas certifiée. Texte de l'arrêté à relire dans sa version en vigueur (modifié en 2022) avant toute utilisation réelle. |
| CHAUD-GAZ | Chaudière ou chauffe-eau au gaz : contrôle périodique PEB | Arrêté du Gouvernement de la Région de Bruxelles-Capitale du 21 juin 2018 relatif au contrôle et à l'entretien des systèmes de chauffage et de climatisation, article 2.2.1, § 2, 3° | Tous les 2 ans | Oui | 28/12/2026 | Région de Bruxelles-Capitale. Technicien chaudière agréé. |
| CHAUD-LS | Chaudière au combustible liquide ou solide : contrôle périodique PEB | Arrêté du Gouvernement de la Région de Bruxelles-Capitale du 21 juin 2018 relatif au contrôle et à l'entretien des systèmes de chauffage et de climatisation, article 2.2.1, § 2, 4° | Tous les ans | Oui | 28/12/2026 | Région de Bruxelles-Capitale. Technicien agréé (liquide) ou qualifié (solide). |
| CLIM-12 | Climatisation de 12 à 100 kW : diagnostic PEB | Arrêté du Gouvernement de la Région de Bruxelles-Capitale du 21 juin 2018 relatif au contrôle et à l'entretien des systèmes de chauffage et de climatisation, article 3.1.1 | Tous les 15 ans | Oui | 28/12/2026 | Région de Bruxelles-Capitale. Conseiller climatisation PEB. |
| CLIM-100 | Climatisation de plus de 100 kW : diagnostic PEB | Arrêté du Gouvernement de la Région de Bruxelles-Capitale du 21 juin 2018 relatif au contrôle et à l'entretien des systèmes de chauffage et de climatisation, article 3.1.1 | Tous les 5 ans | Oui | 28/12/2026 | Région de Bruxelles-Capitale. Conseiller climatisation PEB. |
| INC-EXT | Extincteurs et dévidoirs | Code du bien-être au travail, livre III, titre 3 (prévention de l'incendie), article III.3-22, § 1er | Tous les ans | Non demandé par le texte | 28/12/2026 | Au moins une fois par an, plus souvent si le fabricant, l'installateur ou les règles de l'art le demandent. |
| INC-DET | Détection et alarme incendie | Code du bien-être au travail, livre III, titre 3 (prévention de l'incendie), article III.3-22, § 1er | Tous les ans | Non demandé par le texte | 28/12/2026 | Au moins une fois par an, plus souvent si le fabricant, l'installateur ou les règles de l'art le demandent. |
| ECL-SEC | Éclairage de sécurité | Code du bien-être au travail, livre III, titre 3 (prévention de l'incendie), article III.3-11, § 3 | Non fixée | Non demandé par le texte | À relire | L'article exige cet éclairage sur les voies d'évacuation ; aucune fréquence chiffrée trouvée à la source. Fréquence à fixer avec le conseiller en prévention. |
| JEUX | Aire de jeux : schéma d'inspection et d'entretien | Arrêté royal du 28 mars 2001 relatif à l'exploitation des aires de jeux, article 5 et 9 | Non fixée | Non demandé par le texte | 28/12/2026 | Le texte ne fixe aucune fréquence : l'exploitant l'écrit dans son schéma et doit pouvoir montrer qu'il le suit. |
| LEV-AN | Appareil de levage : visite complète | Règlement général pour la protection du travail (RGPT), article 281 | Tous les 12 mois | Oui | 28/12/2026 | Ne vaut plus pour les ascenseurs. |
| LEV-TRI | Appareil de levage : câbles, chaînes, crochets et organes de sécurité | Règlement général pour la protection du travail (RGPT), article 281 | Tous les 3 mois | Oui | 28/12/2026 | Un engin rarement utilisé, pour des marchandises seulement, peut être vu moins souvent sur avis de l'organisme, jamais au-delà de douze mois. |
| LEGIO | Légionelle dans l'eau chaude sanitaire | Aucun texte général trouvé pour les bâtiments communaux de la Région de Bruxelles-Capitale | Non fixée | Non demandé par le texte | À relire | Obligation et fréquence à établir avec le conseiller en prévention ; les bassins de natation ont leur propre arrêté (16 février 2023). |

## 3. Sources

- ELEC-BT, ELEC-HT : <https://emploi.belgique.be/fr/themes/bien-etre-au-travail/lieux-de-travail/installations-electriques-et-rgie>
- ASC-AN, ASC-SEM, ASC-TRI : <https://emploi.belgique.be/fr/themes/bien-etre-au-travail/equipements-de-travail/ascenseurs>
- CHAUD-GAZ, CHAUD-LS, CLIM-12, CLIM-100 : <https://environnement.brussels/media/17728/download>
- INC-EXT, INC-DET, ECL-SEC : <https://www.werk.belgie.be/sites/default/files/content/documents/Bien-%C3%AAtre%20au%20travail/R%C3%A9glementation/Code%20livre%20III%20titre%203%20Pr%C3%A9vention%20de%20l%E2%80%99incendie%20sur%20les%20lieux%20de%20travail.pdf>
- JEUX : <https://gallilex.cfwb.be/sites/default/files/imports/26088_000.pdf>
- LEV-AN, LEV-TRI : <https://employment.belgium.be/sites/default/files/content/documents/Bien-%C3%AAtre%20au%20travail/R%C3%A9glementation/art280_281_RGPT.pdf>

## 4. Ce qui n'est pas couvert

- Les textes à relire (« À relire » ci-dessus) : installations électriques, ascenseurs (arrêté modifié en 2022, texte en vigueur non lu), éclairage de sécurité, légionelle.
- Les contrôles avant mise en service, après transformation, et les contrôles propres à un permis d'environnement, à un bassin de natation, à une citerne ou à un appareil à vapeur : à ajouter par le responsable s'ils existent dans l'entité.
- La veille : aucun contrôle automatique des changements de loi. Un responsable de la veille est à désigner par entité.
