# Interventions de l'ouvrier : ma journée, fiche, heures et photos

Version 0.22.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Créée en 0.22.0 (étape 18 ; cahier des charges OUV-01 à OUV-04, OUV-12 à OUV-15, RGPD-05, RGPD-06 ; décisions DV-209, DV-210, DV-211). Les documents de référence de l'aide, livrés dans la même version, sont décrits dans `aide.md`.

## Objet

Donner à l'ouvrier, sur son téléphone ou un ordinateur, la liste de ce qu'il a à faire et tout ce qu'il lui faut sur place (lieu et sa photo, accès et clé, consignes, numéro du demandeur), et lui faire noter le travail en quelques appuis : démarrer, mettre en pause, terminer, photos avant et après. Le chef d'équipe suit son équipe et agit pour elle tant que les ouvriers n'ont pas de téléphone (DV-209, DV-206).

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Ouvrier | Lit ses tâches du jour, à venir et en retard ; ouvre la fiche d'une intervention ; démarre, met en pause, reprend, termine ; note une tâche déjà faite avec ses heures ; corrige ses heures le jour même ; ajoute et retire ses photos avant et après |
| Chef d'équipe | En plus : voit les tâches de ses équipes et de leurs membres, les démarre et les termine pour eux ; le journal le note « pour » |
| Gestionnaire technique, responsable du service technique | Voient les heures réelles, les pauses et les photos de chaque tâche sur la fiche de la demande ; corrigent les heures sans limite de jour ; notent « Accès et clé » d'un lieu dans Patrimoine ; règlent le nombre de photos par tâche (Réglages de l'entité) |
| Demandeur, bénéficiaire | Donnent, s'ils le veulent, un numéro professionnel (« Mon téléphone ») ; voient les photos de l'intervention si la qualification les montre ; jamais le nom des ouvriers |
| Lecteur | Lit les demandes de l'entité, leurs tâches et leurs photos, sans rien modifier |

## Parcours

1. Le service affecte une tâche à l'ouvrier (ou à son équipe) à une date : l'ouvrier reçoit un avis « tâche confiée » (cloche et courriel), puis « modifiée », « retirée » ou « annulée » si cela change.
2. L'ouvrier ouvre « Ma journée » (premier gros bouton de son accueil) : onglets « Aujourd'hui », « À venir », « En retard » ; une carte par tâche, dans l'ordre de l'heure prévue ; un bord rouge pour un danger.
3. Il ouvre l'intervention : lieu, accès et clé (du lieu, sinon de son bâtiment ou de son site), ce qui est demandé, consignes du service (écrites à la qualification) puis consignes de la tâche (0.22.1), pièces jointes du demandeur, numéro du demandeur s'il l'a donné (appel en un appui).
4. Sur place : « Démarrer » note l'heure ; « Pause » et « Reprendre » si besoin ; photos avant et après ; « Terminer », confirmé. Quand toutes les tâches de la demande sont terminées, la demande passe « Travaux terminés » et le demandeur est averti.
5. Travail fait sans le téléphone : « Je l'ai déjà faite » avec les heures du jour. Bouton touché trop tôt : « Corriger les heures », le jour même.

## Règles

| N° | Règle | Origine |
| --- | --- | --- |
| 1 | « Ma journée » demande `interventions:realiser` (ouvrier, chef d'équipe) et le module Demandes ; entité active ; cloison contrôlée côté serveur et testée | OUV-01, SEC-01 |
| 2 | L'ouvrier voit les tâches confiées à lui ou à une équipe dont il est membre ; le chef d'équipe, en plus, celles de ses équipes et de leurs membres ; le service, toute l'entité | E-55, DV-209 |
| 3 | « Aujourd'hui » : tâches du jour et tâches commencées un autre jour et pas terminées (en tête) ; une tâche terminée reste jusqu'au lendemain ; « En retard » : date passée, pas terminée ; une tâche sans date n'apparaît pas | OUV-01 |
| 4 | L'ouvrier démarre, met en pause, reprend et termine ; jamais d'annulation, de retour à faire, de réouverture ni d'affectation (403) | OUV-02, OUV-03 |
| 5 | Une pause ouverte à la fois ; la tâche reste « en cours » ; temps travaillé = de début à fin, pauses retirées ; terminer ferme la pause | OUV-03 |
| 6 | Heures : fin après début, rien dans le futur ; l'ouvrier corrige le jour même, le service sans limite ; les pauses ne se corrigent pas | DV-210 |
| 7 | Photos : avant ou après, cinq au plus par tâche (réglage de l'entité, 0 à 10) ; réduites et débarrassées de leurs métadonnées dans le navigateur, contrôlées par le serveur ; l'ouvrier ajoute ou retire jusqu'au jour où la tâche est terminée ; suppression réelle | OUV-04, DV-211 |
| 8 | « Accès et clé » : texte libre du lieu, jamais un code d'alarme, de porte ni un mot de passe (consigne à l'écran) ; rendu seulement à qui gère les lieux ou lit les demandes de l'entité, et sur la fiche d'intervention | OUV-02, DV-210 |
| 9 | Téléphone : facultatif, donné par la personne dans « Mon téléphone », jamais demandé dans le formulaire de demande ; lu sur la fiche d'intervention et par le service technique | OUV-02, DV-210 |
| 10 | Aucune géolocalisation (`Permissions-Policy: geolocation=()`), aucun classement des ouvriers, aucun total de leurs heures | RGPD-05, RGPD-06 |
| 11 | Langue de l'écran en un appui sur « Ma journée », retenue sur la fiche de la personne (avis et courriels compris) | OUV-15 |
| 12 | Journal : passages, pauses, heures avant et après, photos (moment, jamais le fichier), « pour » quand le chef agit ; jamais le numéro de téléphone ni le texte de l'accès | Standard, section 9 |

## Écrans

| Écran | Contenu | Actions | Messages |
| --- | --- | --- | --- |
| Accueil de l'ouvrier | « Ma journée (n) » en premier gros bouton ; cadre « Aujourd'hui » (trois tâches) ; bandeau des retards | Ouvrir une tâche, « Toute ma journée », voir les retards | « 1 tâche en retard : voir laquelle » |
| Ma journée | Onglets, cartes (heure, lieu, titre, priorité, danger, état, « Pour : » du chef) ; choix du chef « Moi et mon équipe » / « Les miennes » ; bouton de langue | « Ouvrir l'intervention » | « Rien de prévu pour vous aujourd'hui. », « Vos tâches ne se chargent pas. » |
| Fiche d'intervention | Lieu, accès et clé, demande, consignes, demandeur et téléphone, pièces ; heures et temps travaillé ; photos | « Démarrer », « Pause », « Reprendre », « Terminer » (confirmé), « Je l'ai déjà faite », « Corriger les heures », « Photo avant / après le travail », « Retirer » | « Cette tâche n'est plus pour vous ou n'existe plus. », « La fin doit venir après le début. », « Vous corrigez vos heures le jour même ; ensuite, demandez au gestionnaire. » |
| Mon téléphone (menu du compte) | Numéro professionnel | « Enregistrer », « Retirer mon numéro » | « Chiffres, espaces et + . / ( ) - seulement, 30 caractères au plus. » |
| Patrimoine, fiche d'un lieu | Champ « Accès et clé » (qui gère les lieux) | « Enregistrer » | — |
| Fiche d'une demande | « Photos de l'intervention » (service ; demandeur si permis) ; heures et pauses dans la section « Tâches » | — | — |

## Données personnelles

Registre des traitements (à reprendre par le DPO) :

| Donnée | Personnes | Finalité | Accès | Conservation |
| --- | --- | --- | --- | --- |
| Téléphone professionnel | Tout agent qui le donne | Permettre à l'ouvrier d'appeler le demandeur sur place | La personne ; l'ouvrier d'une intervention de sa demande ; service technique de l'entité | Tant que la personne le garde ; elle le retire elle-même ; journal sans le numéro |
| Pauses d'une tâche (début, fin) | Ouvriers | Temps travaillé réel d'une tâche | Service technique de l'entité, l'intervenant | Avec la demande ; effacées si la tâche revient « à faire » |
| Heures réelles corrigées | Ouvriers | Exactitude du temps passé sur la demande | Service technique de l'entité, l'intervenant | Avec la demande ; avant et après au journal d'audit |
| Photos avant et après | Lieux ; personnes ou plaques à éviter (consigne à l'écran) | Montrer l'état de départ et le travail fait | Service technique, intervenant, lecteur ; demandeur et bénéficiaire si la qualification les montre | Avec la demande ; suppression réelle à la demande de l'intervenant ou du service |
| Accès et clé d'un lieu | Éventuellement un concierge ou un occupant nommé | Entrer dans le lieu sans téléphoner | Qui gère les lieux ou lit les demandes de l'entité ; l'intervenant | Avec le lieu ; jamais au journal |

Ni position, ni classement, ni total des heures par ouvrier (garde-fous `rgpd-ouvrier.test.js`). Les photos réelles ne vont jamais dans une archive ni dans le dépôt (DV-12, DV-115).

## Hors périmètre de la version

Commentaire de l'ouvrier, mise en attente motivée, signature du demandeur et répartition des tâches par le chef d'équipe (étape 19) ; mode hors ligne ; statistiques de charge et de temps passé (étape 36).
