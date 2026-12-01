# Aide par écran et FAQ locale

Version 0.22.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Documents de référence en 0.22.0 (AID-01, standard section 13.2).

## Objectif

Que tout agent trouve seul comment faire, sans formation (standard, section 13.1 ; cahier des charges AID-01 à AID-04, ERG-08), et que le service technique réponde une fois pour toutes aux questions qui reviennent.

## Qui

- Tout agent : bouton « Aide » de chaque écran, centre d'aide, recherche, impression, questions fréquentes.
- Gestionnaire et responsable du service technique : questions de la FAQ de leur entité active (ajout, correction, retrait avec motif, rétablissement) ; question métier résolue transformée en question de la FAQ.
- Administrateur : en plus, questions communes aux deux entités.
- Responsable du service technique (0.22.0) : documents de référence de son entité (ajout, modification, rôles qui les voient, fichiers FR, NL ou bilingues, retrait avec motif, remise en ligne).

## Parcours

1. Sur un écran, « Aide » ouvre la fiche de l'écran dans un panneau : à quoi sert l'écran, ses zones repérées sur une capture, les procédures pas à pas (résultat attendu, que faire si ça ne marche pas), les questions fréquentes de cet écran ; « Mode d'emploi complet » mène au centre d'aide.
2. Aide, « Mode d'emploi et FAQ » : les fiches rangées comme le menu (Demander et suivre, Service technique, Administration, Aide), seulement celles des écrans que la personne peut ouvrir ; recherche dans les fiches et les questions, avec ou sans accents ; « Imprimer le mode d'emploi » ouvre une page tout dépliée et lance l'impression quand les captures, la FAQ et les notes sont chargées (0.13.0). L'onglet Questions fréquentes montre aussi les questions rattachées à un écran, avec le nom de l'écran (0.13.0) ; un lien « Voir aussi » ouvre la fiche liée.
3. À côté de chaque champ, « ? » explique ce qu'il faut y mettre et d'où vient la valeur.
4. Dans un ticket « Question métier » résolu, « Ajouter à la FAQ » préremplit la question et la dernière réponse du service (à défaut, le motif de la résolution, 0.13.0) ; on les réécrit sans donnée personnelle, en FR et en NL, et on choisit l'écran.
5. 0.14.0 : les fiches Mes demandes (ligne du temps, compléter, annuler, avis, rouvrir), Demandes de l'entité (faire avancer une demande jusqu'à la clôture, délai suspendu), Catégories et délais (onglet États des demandes), Réglages de l'entité et Listes de valeurs sont à jour, avec leurs questions ; l'assistant répond sur ces sujets.

6. 0.22.0 : onglet « Documents de référence » du centre d'aide : par catégorie (Procédures, Sécurité, Horaires, Règlements, Contrats), titre et description dans la langue de l'écran, fichier de cette langue (sinon bilingue, sinon l'autre langue, dit comme tel) ou lien ; la recherche du centre d'aide les filtre. Fiches « Ma journée » (boutons, heures, photos, langue), « Accueil » (accueil de l'ouvrier, « Mon téléphone »), « Patrimoine » (accès et clé), « Mode d'emploi » (documents) ; six captures par langue refaites ou nouvelles ; visite guidée : étapes de l'ouvrier et du lecteur ; assistant : ma journée, documents, accès et clé, mon téléphone.

## Règles

- Une fiche par écran ; le contrôle des tests échoue si un écran du menu n'a pas sa fiche, si un champ n'a pas son explication, ou si une fiche contient du jargon.
- Captures produites par un script sur les données de démonstration, jamais à la main, jamais de photo réelle.
- Questions de la FAQ en base : communes ou propres à une entité ; une entrée de l'autre entité ne se lit jamais ; rien ne se supprime ; chaque action au journal d'audit avec l'entité.

- Documents de référence (0.22.0) : un document n'est vu que par les rôles cochés dans son entité (aucun rôle : personne d'autre que qui gère) ; PDF, JPEG ou PNG de 10 Mo au plus, contrôlés par le serveur (pas de fichier Word : écart au standard 13.2, voir `ECARTS-CDC.md`) ; un nouveau fichier de la même langue remplace l'ancien, qui reste lisible par qui gère ; rien n'est supprimé ; le journal ne garde ni la description, ni le lien, ni le nom du fichier.

## Données

Table `help_faq` : entité (ou commune), écran, question et réponse FR et NL, ticket d'origine, actif, motif du retrait, auteurs et dates. Aucune donnée personnelle attendue dans les textes (consigne à l'écran).

## Hors périmètre

Depuis la 0.15.0 : fil de messages, notes internes et mentions, modèles de réponse, suivi d'une demande dans les fiches Mes demandes, Demandes de l'entité et Catégories et délais ; trois captures par langue (23 par langue) ; quatre réponses de l'assistant.

Depuis la 0.16.0 : fiches « Demandes à valider » (chef de service), « Services et valideurs » (administrateur) et « Encoder une demande reçue » ; dans « Demandes de l'entité », procédures « Travailler en colonnes par état », « Regrouper », « Découper » et « Encoder » ; trois questions de plus dans Mes demandes ; sept captures par langue (30 par langue), dont deux prises avec le compte de démonstration du chef de service ; six réponses de l'assistant.

Invites prêtes à l'emploi de l'assistant (étape 40).
