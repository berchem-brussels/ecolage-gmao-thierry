# Interventions de l'ouvrier : ma journée, fiche, heures, photos, compte rendu, attente, signature et travail sans réseau

Version 0.24.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Complétée en 0.24.0 (étape 20 ; ERG-10, OUV-07, SEC-06 ; DV-217). Complétée en 0.23.0 (étape 19 ; OUV-04, OUV-05, OUV-08, OUV-09, OUV-10, SUI-07, SUI-08). Créée en 0.22.0 (étape 18 ; cahier des charges OUV-01 à OUV-04, OUV-12 à OUV-15, RGPD-05, RGPD-06 ; décisions DV-209, DV-210, DV-211). Les documents de référence de l'aide, livrés dans la même version, sont décrits dans `aide.md`.

## Objet

Donner à l'ouvrier, sur son téléphone ou un ordinateur, la liste de ce qu'il a à faire et tout ce qu'il lui faut sur place (lieu et sa photo, accès et clé, consignes, numéro du demandeur), et lui faire noter le travail en quelques appuis : démarrer, mettre en pause, terminer, photos avant et après. Le chef d'équipe suit son équipe et agit pour elle tant que les ouvriers n'ont pas de téléphone (DV-209, DV-206).

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Ouvrier | Lit ses tâches du jour, à venir et en retard ; ouvre la fiche d'une intervention ; démarre, met en pause, reprend, termine ; note une tâche déjà faite avec ses heures ; corrige ses heures le jour même ; ajoute et retire ses photos avant et après ; écrit le compte rendu ; met la tâche en attente avec un motif et la reprend ; fait signer le responsable du local ; signale un autre problème vu sur place (0.23.0) |
| Chef d'équipe | En plus : voit les tâches de ses équipes et de leurs membres, les démarre et les termine pour eux ; le journal le note « pour » ; répartit et déplace les tâches ouvertes de ses équipes entre leurs membres (0.23.0) |
| Gestionnaire technique, responsable du service technique | Voient les heures réelles, les pauses et les photos de chaque tâche sur la fiche de la demande ; corrigent les heures sans limite de jour ; notent « Accès et clé » d'un lieu dans Patrimoine ; règlent le nombre de photos par tâche (Réglages de l'entité) |
| Demandeur, bénéficiaire | Donnent, s'ils le veulent, un numéro professionnel (« Mon téléphone ») ; voient les photos « après » de l'intervention si la qualification les montre, jamais les photos « avant » (0.23.0) ; lisent « Intervenant » : le nom de l'équipe, ou le prénom de l'ouvrier selon le réglage de l'entité, jamais son nom de famille (0.23.0) ; ne lisent ni le compte rendu, ni la précision d'une attente, ni la signature |
| Lecteur | Lit les demandes de l'entité, leurs tâches et leurs photos, sans rien modifier |

## Parcours

1. Le service affecte une tâche à l'ouvrier (ou à son équipe) à une date : l'ouvrier reçoit un avis « tâche confiée » (cloche et courriel), puis « modifiée », « retirée » ou « annulée » si cela change.
2. L'ouvrier ouvre « Ma journée » (premier gros bouton de son accueil) : onglets « Aujourd'hui », « À venir », « En retard » ; une carte par tâche, dans l'ordre de l'heure prévue ; un bord rouge pour un danger.
3. Il ouvre l'intervention : lieu, accès et clé (du lieu, sinon de son bâtiment ou de son site), ce qui est demandé, consignes du service (écrites à la qualification) puis consignes de la tâche (0.22.1), pièces jointes du demandeur, numéro du demandeur s'il l'a donné (appel en un appui).
4. Sur place : « Démarrer » note l'heure ; « Pause » et « Reprendre » si besoin ; photos avant et après ; « Terminer », confirmé. Quand toutes les tâches de la demande sont terminées, la demande passe « Travaux terminés » et le demandeur est averti.
5. Travail fait sans le téléphone : « Je l'ai déjà faite » avec les heures du jour. Bouton touché trop tôt : « Corriger les heures », le jour même.
6. Compte rendu (0.23.0) : « Écrire le compte rendu » sur la fiche, ou dans la fenêtre de « Terminer » ; le service le relit sous la tâche et le corrige avant la clôture.
7. Blocage (0.23.0) : « Mettre en attente », motif en gros boutons, précision facultative ; le service est averti, la demande passe « En attente » avec le motif ; « Reprendre le travail » ensuite. Le service lève l'attente par « Lever l'attente ».
8. Signature (0.23.0) : quand la catégorie l'exige, « Terminer » ouvre d'abord « Faire signer » : le responsable du local écrit son nom et signe au doigt.
9. Autre problème vu sur place (0.23.0) : « Signaler un autre problème » crée une demande au nom de l'ouvrier, au lieu de l'intervention ; selon le réglage de l'entité, elle arrive à qualifier, ou qualifiée avec une tâche du jour pour lui.
10. Chef d'équipe (0.23.0) : « Répartir » sur la fiche (membres ou équipe, jour, heure) ; « Déplacer » sur ses tâches dans le planning.
11. Sans réseau (0.24.0) : l'application, mise sur l'écran d'accueil du téléphone, s'ouvre sur « Ma journée » telle qu'elle était au dernier passage avec du réseau (heure de la copie affichée) ; l'ouvrier ouvre ses fiches, démarre, met en pause, termine, prend ses photos, écrit le compte rendu, fait signer ; chaque geste est gardé avec son heure. Un bandeau dit combien d'actions attendent ; au retour du réseau, elles partent seules, dans l'ordre, avec l'heure du geste. Une action refusée montre la raison du serveur ; l'ouvrier la retire.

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
| 13 | Compte rendu : 2 000 caractères ; l'intervenant l'écrit tant que la tâche est ouverte et le jour de sa fin ; le service le corrige tant que la demande n'est pas fermée (« corrigé par le service ») ; jamais au demandeur, ni dans un avis ou un courriel ; journal : longueur seulement | OUV-04, CLO-01 |
| 14 | Attente d'une tâche ouverte : motif de la liste « Motifs d'attente » de l'entité, précision de 500 caractères (service seulement) ; la demande passe « En attente » avec le motif ; pendant l'attente, l'intervenant ne démarre ni ne termine ; une pause ouverte est fermée ; avis `tache.attente` au service | OUV-05 |
| 15 | Demande signalée sur place : demande de l'intervenant, au lieu de l'intervention, par le circuit normal (validation selon la catégorie) ; tâche d'origine lue par le service ; réglage `demandes.terrain_qualifiee` (à qualifier, ou qualifiée avec une tâche du jour pour lui) ; le brouillon de la personne n'est jamais touché | OUV-08 |
| 16 | Répartition par le chef : tâches ouvertes de ses équipes actives, entre leurs membres ou une de ses équipes ; jamais « personne », jamais hors de ses équipes, jamais la durée ; une tâche hors de ses équipes : 404 | OUV-10 |
| 17 | Signature : exigée par la catégorie (case du responsable ; une nature reprend son domaine) ; l'intervenant ne termine pas sans elle, le service n'est jamais bloqué ; une par tâche, refaite tant que la tâche est ouverte, figée ensuite ; image PNG contrôlée par le serveur ; lue par le service et l'intervenant, jamais par le demandeur ; journal sans nom ni image | OUV-09 |
| 18 | Ce que voit le demandeur : réglage `demandes.intervenant_montre` (nom de l'équipe par défaut, ou prénom de l'ouvrier) ; photos « après » seulement, quand la qualification les montre | SUI-07, SUI-08 |
| 19 | Sans réseau (0.24.0) : gardés sur l'appareil, pour qui a `interventions:realiser` seulement : session réduite, onglets « Aujourd'hui » et « En retard », fiches des tâches ouvertes de ces onglets (30 au plus), actions à envoyer ; jamais « À venir », les demandes, les messages ni les images ; effacés à la déconnexion, à la connexion d'une autre personne, au retrait du droit et au premier lancement d'un autre jour (sauf les actions à envoyer) ; seul « Ma journée » s'ouvre sans réseau | OUV-07, SEC-06 |
| 20 | Actions envoyées plus tard (0.24.0) : une à une, dans l'ordre des gestes ; jouées une seule fois par le serveur (identifiant de l'action) ; heure du geste acceptée jusqu'à 72 heures en arrière et jamais avant le début, la pause ou l'attente ; après un refus, la suite de la même tâche attend ; déconnexion avec des actions non envoyées : avertissement avec leur nombre ; l'historique de la demande et le journal gardent l'heure d'arrivée | OUV-07 |

## Écrans

| Écran | Contenu | Actions | Messages |
| --- | --- | --- | --- |
| Accueil de l'ouvrier | « Ma journée (n) » en premier gros bouton ; cadre « Aujourd'hui » (trois tâches) ; bandeau des retards | Ouvrir une tâche, « Toute ma journée », voir les retards | « 1 tâche en retard : voir laquelle » |
| Ma journée | Onglets, cartes (heure, lieu, titre, priorité, danger, état, « Pour : » du chef) ; choix du chef « Moi et mon équipe » / « Les miennes » ; bouton de langue | « Ouvrir l'intervention » | « Rien de prévu pour vous aujourd'hui. », « Vos tâches ne se chargent pas. » |
| Fiche d'intervention | Lieu, accès et clé, demande, consignes, demandeur et téléphone, pièces ; heures et temps travaillé ; photos | « Démarrer », « Pause », « Reprendre », « Terminer » (confirmé), « Je l'ai déjà faite », « Corriger les heures », « Photo avant / après le travail », « Retirer » | « Cette tâche n'est plus pour vous ou n'existe plus. », « La fin doit venir après le début. », « Vous corrigez vos heures le jour même ; ensuite, demandez au gestionnaire. » |
| Mon téléphone (menu du compte) | Numéro professionnel | « Enregistrer », « Retirer mon numéro » | « Chiffres, espaces et + . / ( ) - seulement, 30 caractères au plus. » |
| Patrimoine, fiche d'un lieu | Champ « Accès et clé » (qui gère les lieux) | « Enregistrer » | — |
| Fiche d'une demande | « Photos de l'intervention » (service ; demandeur : photos « après », si permis) ; heures, pauses, compte rendu, attente et signature dans la section « Tâches » (service) ; « Intervenant » (demandeur) ; « Signalée sur place » (service) | « Compte rendu » (corriger), « Lever l'attente » | — |
| Fiche d'intervention, blocs 0.23.0 | Compte rendu ; attente et son motif ; signature (exigée, donnée) | « Écrire le compte rendu », « Mettre en attente », « Reprendre le travail », « Faire signer », « Effacer », « Signaler un autre problème », « Répartir » (chef) | « Cette catégorie exige la signature du responsable du local avant de terminer. », « Faites d'abord signer le responsable du local. » |
| Catégories et délais | Case « Signature exigée » (Comme le domaine, Non, Oui) | « Enregistrer » | — |
| Réglages de l'entité | « Intervenant montré au demandeur », « Demande signalée sur place par un ouvrier » | « Enregistrer » | — |
| Ma journée sans réseau (0.24.0) | Bandeau « Pas de réseau » ; journée et fiche « gardées sur cet appareil à HH:MM » ; étiquette « À envoyer » sur la carte ; bandeau « n actions faites sans réseau attendent d'être envoyées » et son détail (« À envoyer », « Refusée par le serveur », « Retenue ») | « Voir le détail », « Envoyer maintenant », « Retirer » (action refusée ou retenue, confirmé) | « Pas de réseau, et cette liste n'est pas gardée sur cet appareil. … », « Pas de réseau, et cette fiche n'est pas gardée sur cet appareil. », raison du refus donnée par le serveur |
| Déconnexion (menu du compte) | Fenêtre « Actions pas encore envoyées » quand des actions ne sont pas parties | « Se déconnecter quand même », « Annuler » | « Des actions faites sans réseau ne sont pas encore parties (n). Se déconnecter maintenant les efface de cet appareil : elles seront perdues. … » |
| Paramètres, Identité et affichage (0.24.0) | « Icône de l'application » (administrateur) : aperçu, « Icône livrée avec l'application » ou « Icône déposée par l'administrateur » | « Choisir une image », « Revenir à l'icône livrée » (confirmé) | « Cette image ne se lit pas. Choisissez un fichier PNG ou JPEG. » |

## Données personnelles

Registre des traitements (à reprendre par le DPO) :

| Donnée | Personnes | Finalité | Accès | Conservation |
| --- | --- | --- | --- | --- |
| Téléphone professionnel | Tout agent qui le donne | Permettre à l'ouvrier d'appeler le demandeur sur place | La personne ; l'ouvrier d'une intervention de sa demande ; service technique de l'entité | Tant que la personne le garde ; elle le retire elle-même ; journal sans le numéro |
| Pauses d'une tâche (début, fin) | Ouvriers | Temps travaillé réel d'une tâche | Service technique de l'entité, l'intervenant | Avec la demande ; effacées si la tâche revient « à faire » |
| Heures réelles corrigées | Ouvriers | Exactitude du temps passé sur la demande | Service technique de l'entité, l'intervenant | Avec la demande ; avant et après au journal d'audit |
| Photos avant et après | Lieux ; personnes ou plaques à éviter (consigne à l'écran) | Montrer l'état de départ et le travail fait | Service technique, intervenant, lecteur ; demandeur et bénéficiaire si la qualification les montre | Avec la demande ; suppression réelle à la demande de l'intervenant ou du service |
| Accès et clé d'un lieu | Éventuellement un concierge ou un occupant nommé | Entrer dans le lieu sans téléphoner | Qui gère les lieux ou lit les demandes de l'entité ; l'intervenant | Avec le lieu ; jamais au journal |
| Compte rendu de l'intervention (0.23.0) | Ouvriers ; éventuellement un occupant cité | Dire ce qui a été fait et constaté ; préparer la clôture | Service technique de l'entité, lecteur, l'intervenant ; jamais le demandeur | Avec la demande ; journal : longueur seulement |
| Précision d'une mise en attente (0.23.0) | Ouvriers | Dire au service ce qui bloque | Service technique, l'intervenant ; jamais le demandeur | Effacée quand l'attente est levée ; jamais au journal |
| Signature et nom du signataire (0.23.0) | Responsable du local ou son remplaçant | Attester la fin de l'intervention quand la catégorie l'exige | Service technique de l'entité, l'intervenant ; jamais le demandeur | Avec la demande ; remplacée tant que la tâche est ouverte (ancienne image effacée) ; journal sans nom ni image |
| Journée, fiches et actions gardées sur le téléphone (0.24.0) | L'ouvrier ; les demandeurs et lieux de ses tâches ouvertes (nom, téléphone s'il est donné, accès et clé) | Travailler sans réseau (OUV-07) | L'appareil de l'ouvrier, sous sa session ; jamais un autre compte | Jusqu'à la déconnexion, la connexion d'une autre personne, le retrait du droit ou le premier lancement d'un autre jour (SEC-06) ; actions : jusqu'à leur envoi ou leur retrait |
| Réponse d'une action envoyée depuis un téléphone (0.24.0) | L'ouvrier | Jouer l'action une seule fois si elle est renvoyée | Personne à l'écran ; le serveur seul | 7 jours, puis effacée (table `actions_appareil`) |
| Prénom de l'ouvrier montré au demandeur (0.23.0) | Ouvriers | Dire qui intervient (SUI-07) | Le demandeur et le bénéficiaire de la demande, si l'entité choisit « prénom » ; sinon le nom de l'équipe | Calculé à la lecture, rien de plus n'est gardé |

Ni position, ni classement, ni total des heures par ouvrier (garde-fous `rgpd-ouvrier.test.js`). Les photos réelles ne vont jamais dans une archive ni dans le dépôt (DV-12, DV-115).

## Hors périmètre de la version

Images sans réseau (photo du lieu, pièces, photos déjà envoyées : non gardées) ; Safari sur iPhone non essayé sur un appareil réel ; pièces de stock utilisées (OUV-06) ; statistiques de charge et de temps passé (étape 36). La signature n'a pas de valeur de signature électronique au sens d'eIDAS : c'est une attestation simple, gardée en image.
