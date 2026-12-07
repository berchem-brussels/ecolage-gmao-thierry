# Tâches, affectation, absences et planning

Version 0.26.0 · Fiche fonctionnelle (modèle du standard, section 17.8). Couvre les étapes 16 (0.20.0, tâches et affectation, fiche qui manquait) et 17 (0.21.0, heures réelles, absences, planning, tâches non planifiées, conflits, date annoncée au demandeur). Complétée en 0.25.0 (étape 21 A) : tâche confiée à un prestataire, envoi au prestataire, bons de travail PDF, garde (PLA-07, PLA-09, EXT-01 à EXT-03, RGPD-11).

## Objet

Découper une demande d'intervention en tâches, les confier à des ouvriers ou à une équipe à une date, voir la semaine du service technique, noter les absences des ouvriers et prévenir le demandeur quand la date de l'intervention change (cahier des charges CYC-03, GES-04, PLA-01 à PLA-06, SUI-03 ; décisions DV-160 à DV-166). La garde (PLA-09) est reportée à l'étape 21 (DV-166).

## Pour qui

| Rôle | Ce qu'il fait |
| --- | --- |
| Gestionnaire technique, responsable du service technique | Crée les tâches, les affecte, les déplace dans le planning, les démarre et les termine (avec les heures réelles), note les absences des ouvriers et leur motif |
| Chef d'équipe | Consulte le planning et les jours d'absence des ouvriers, sans le motif |
| Ouvrier | Reçoit les tâches ; depuis la 0.22.0, les consulte et les réalise dans « Ma journée » (voir `interventions.md`) |
| Demandeur, bénéficiaire, personnes qui suivent la demande | Lisent « Intervention prévue le … » et, quand elle change, « Date modifiée le … (prévue auparavant le …) » ; jamais le nom des ouvriers ni les tâches |
| Administrateur de l'application | Lit le journal d'audit |

## Parcours

1. Le gestionnaire qualifie la demande puis ajoute une ou plusieurs tâches (titre, consignes, corps de métier, durée estimée).
2. Il affecte chaque tâche à des ouvriers (dix au plus) ou à une équipe, avec une date et, si besoin, une heure. Les ouvriers proposés sont classés par métier, disponibilité et charge ; un ouvrier absent est signalé. Après l'enregistrement, un avertissement dit s'il y a un conflit (absent, jour non travaillé, trop chargé), sans bloquer.
3. La demande passe « Planifiée » ; le demandeur lit la date. Si la date change ensuite, il est prévenu (cloche et courriel) et sa fiche dit l'ancienne date.
4. Dans « Planning », le gestionnaire voit la semaine ou le jour, par ouvrier ou par équipe ; il glisse une tâche (ordinateur) ou utilise « Déplacer » (partout) ; les tâches sans date sont listées au-dessus de la grille, les plus urgentes d'abord, et se planifient de la même façon.
5. Le jour venu : « Démarrer » note l'heure de début, « Terminer » l'heure de fin ; une tâche terminée sans avoir été démarrée demande ses deux heures, préremplies à maintenant.
6. Les absences (congé, formation, autre) se notent dans la fiche de l'ouvrier, écran « Équipes et prestataires », onglet Ouvriers.
7. Prestataire (0.25.0) : dans « Confier à », le gestionnaire choisit « Prestataire » et une date ; la demande passe « Confiée à une entreprise extérieure ». Sous la tâche, il note la référence du bon de commande ou du marché, le coût prévu puis réel, joint les rapports du prestataire, et « Envoyer au prestataire » : courriel dans la langue du prestataire, avec le bon de travail en PDF, les photos cochées et un message ; le nom et le téléphone du demandeur seulement si la case est cochée. La tâche se termine par le service, sans heures.
8. Bon de travail (0.25.0) : « Bon de travail (PDF) » sous chaque tâche ; « Bon du jour (PDF) » de chaque ouvrier dans le planning en vue jour et dans « Ma journée ». Il s'imprime ou se garde sur le téléphone.
9. Garde (0.25.0) : sous le planning, le panneau « Gardes » liste les gardes de la période ; le gestionnaire et le responsable en ajoutent (personne, début, fin). Une demande en priorité absolue (danger à l'arrivée ou qualification P1) qui arrive hors des heures de service avertit les personnes de garde à ce moment-là, par la cloche et le courriel, sans pouvoir le désactiver.

## Règles

| N° | Règle |
| --- | --- |
| 1 | Droits : lecture des tâches `demandes:entite` ; écriture `demandes:traiter` ; planning `equipes:lire` ou `demandes:traiter` ; absences : saisie `indisponibilites:gerer` (gestionnaire, responsable), lecture aussi `equipes:lire`. Cloison : entité active, contrôlée côté serveur et testée |
| 2 | Une tâche : à faire, en cours, terminée, annulée (motif obligatoire) ; jamais supprimée. Les tâches se modifient tant que la demande n'est pas « Travaux terminés » ou fermée |
| 3 | Affectation : une équipe ou un à dix ouvriers, jamais les deux ; une date nouvelle n'est jamais passée ; une heure demande une date |
| 4 | Heures réelles : fin après début, aucune dans le futur (une minute de tolérance) ; refusées pour un autre passage que « Terminer » ; remettre à faire efface le début, rouvrir efface les deux. Depuis la 0.21.1, l'heure enregistrée est celle affichée : une heure tapée est retenue avant l'envoi, même sans Entrée, et une heure que le champ n'accepte pas bloque l'envoi (« Date ou heure non retenue ») Depuis la 0.21.2, sur ordinateur, le calendrier ne s'ouvre que par l'icône du champ : il ne cache plus le champ de fin ni le bouton « Terminer » |
| 5 | Absence : du, au (un an au plus), journée, matin ou après-midi (demi-journée sur un seul jour), motif dans une liste fermée, aucun texte libre ; pas de chevauchement pour un même ouvrier ; une absence saisie par erreur se supprime |
| 6 | Le motif d'une absence n'est rendu qu'au gestionnaire et au responsable ; le planning, les ouvriers proposés et les conflits disent seulement « indisponible » |
| 7 | Capacité d'un ouvrier un jour : durée du créneau de son équipe à horaire propre, ou de l'horaire de l'entité ; moitié pour une demi-journée d'absence ; zéro un jour non travaillé. Conflits jamais bloquants |
| 8 | Tâches non planifiées : à faire ou en cours, sans date, triées par priorité puis échéance de la demande, 200 au plus |
| 9 | Date annoncée au demandeur : première date des tâches ouvertes ; un changement garde l'ancienne date et le jour du changement, et prévient demandeur, bénéficiaire et personnes qui suivent ; la première date passe par l'avis « Planifiée » |
| 10 | Journal : création, champs changés, passages, affectation, absences et changement de date ; jamais de texte libre (titre en longueur, motif d'absence jamais) |
| 11 | Effet des tâches sur la demande (0.21.3, CYC-03) : la demande passe « Travaux terminés » quand sa dernière tâche ouverte se termine, qu'elle soit qualifiée, planifiée, en cours, en attente ou rouverte ; sur une demande « À qualifier », une tâche se prépare et s'affecte mais ne démarre ni ne se termine (« Qualifiez d'abord la demande ») |
| 12 | Dates et heures (0.21.3) : sur ordinateur, calendrier par l'icône à gauche du champ ou Alt+Flèche bas ; une date ou une heure tapée et non retenue bloque l'enregistrement de tout formulaire (« Date ou heure non retenue ») ; depuis la 0.21.4, le refus est signalé dès la sortie du champ |
| 13 | Prestataire (0.25.0, EXT-01) : une tâche va à des ouvriers, à une équipe ou à un prestataire actif de l'entité, jamais à deux à la fois ; jamais par le chef d'équipe ; changer ou retirer le prestataire efface référence et coûts ; la demande passe « Confiée à une entreprise extérieure » et en revient (« Planifiée » ou « Qualifiée ») ; une tâche confiée n'est ni dans le planning ni dans « Ma journée » ; référence 100 caractères, coûts en euros, rapports PDF, JPEG ou PNG (dix par tâche), jamais à la GRC (EXT-03 : lien avec les marchés par la référence saisie) |
| 14 | Envoi au prestataire (0.25.0, EXT-02) : prestataire actif avec une adresse ; courriel dans sa langue, bon de travail version prestataire (sans accès ni clé, sans contact du demandeur : contact = la personne du service qui envoie), dix photos cochées de la demande ou de la tâche, 20 Mo au plus, message de 1 000 caractères ; nom et téléphone du demandeur seulement sur choix (RGPD-11) ; mode test : rien ne part, le courriel est au journal des courriels |
| 15 | Bon de travail (0.25.0, PLA-07) : PDF par `pdfkit`, FR ou NL (langue de l'ouvrier, du prestataire, ou choisie) ; même contenu que la fiche d'intervention, jamais le fil, les notes internes, le motif de priorité ni les coûts ; bon du jour d'un ouvrier : ses tâches du jour, dans l'ordre des heures ; lecture par le service, le chef d'équipe pour ses équipes, l'ouvrier pour lui-même |
| 16 | Garde (0.25.0, PLA-09) : début et fin en heure de Bruxelles, 31 jours au plus ; ouvrier, chef d'équipe, gestionnaire ou responsable de l'entité ; pas de chevauchement pour une même personne, plusieurs personnes à la fois admises ; saisie par `indisponibilites:gerer` ; alerte une seule fois par demande, même sans personne de garde ; « hors des heures » : aucune minute ouvrable de l'entité dans la minute qui suit (horaire, jours fériés, fermetures) |
| 17 | Tournée par bâtiment (0.26.0, PLA-08, M-09) : dans le planning, les tâches non planifiées sont regroupées par bâtiment (premier lieu de nature bâtiment au-dessus du lieu de la demande, sinon le site ; « Sans lieu » à la fin) ; « Proposer une tournée » (gestionnaire, responsable) confie les tâches choisies d'un bâtiment à un ouvrier, un jour pas passé, une à une par l'affectation ordinaire ; avec une heure de début, les heures s'enchaînent par la durée estimée ; une tâche refusée n'arrête pas les autres ; les conflits de l'ouvrier ce jour-là sont dits, jamais bloquants ; l'affectation existante des tâches choisies est remplacée |
| 18 | Export et impression du planning (0.26.0, IMP-03, M-16) : tâches datées de la période en Excel ou CSV ; absences de la période (motif pour qui gère les absences seulement) ; impression de la grille |

## Écrans

| Écran | Contenu | Actions | Messages |
| --- | --- | --- | --- |
| Fiche d'une demande (service), section « Tâches » | Tâches, état, corps de métier, durée, affectation, heures réelles | « Ajouter une tâche », « Démarrer », « Terminer », « Affecter », « Modifier », « Annuler la tâche », « Remettre à faire », « Rouvrir » | « La fin doit venir après le début. », « Cette heure est dans le futur. », avertissement « Attention : … » après une affectation en conflit |
| Fenêtre « Terminer la tâche » | Début et fin du travail, préremplis à maintenant | « Terminer », « Annuler » | Idem |
| Planning | Période, vue semaine ou jour, par ouvrier ou par équipe ; tâches non planifiées ; grille avec charge, absences et conflits | Glisser-déposer (ordinateur), « Déplacer », « Planifier », flèches, « Cette semaine » | « Toutes les tâches ouvertes ont une date. », refus d'une tâche d'équipe déplacée vers un ouvrier hors de l'équipe |
| Fiche d'un ouvrier, section « Indisponibilités » | Absences récentes et à venir, avec le motif pour qui gère | « Ajouter », « Enregistrer », « Supprimer » | « La fin doit être le jour du début ou après. », chevauchement refusé |
| Fiche d'une demande (service), tâche confiée (0.25.0) | Prestataire, contact, marché ; référence, coût prévu, coût réel ; rapports ; envois faits (« simulé » en mode test) | « Modifier », « Joindre un rapport », « Supprimer », « Envoyer au prestataire », « Bon de travail (PDF) » | « Ce prestataire n’a pas d’adresse électronique : ajoutez-la dans sa fiche. », « Dix rapports au plus par tâche : supprimez-en un avant d’en joindre un autre. » |
| Fenêtre « Envoyer au prestataire » (0.25.0) | Destinataire, langue, contenu, photos à cocher, message, case « Transmettre le nom et le téléphone du demandeur » (décochée) ; bandeau du mode test | « Envoyer », « Annuler » | « Les photos choisies dépassent 20 Mo : retirez-en. » |
| Planning, panneau « Gardes » (0.25.0) | Gardes de la période, téléphone, « de garde maintenant » | « Ajouter une garde », « Modifier », « Supprimer » | « Cette personne est déjà de garde sur une partie de cette période. », « Une garde dure 31 jours au plus. » |
| Fiche du demandeur | « Intervention prévue le … », « Date modifiée le … (prévue auparavant le …) » | — | — |

## Données personnelles

Registre des traitements (à reprendre par le DPO) :

| Donnée | Personnes | Finalité | Accès | Conservation |
| --- | --- | --- | --- | --- |
| Affectation d'une tâche (ouvriers, équipe, date, heure) | Ouvriers | Organiser le travail du service technique | Service technique de l'entité ; journal : administrateur | Avec la demande ; historique au journal d'audit |
| Heures réelles de début et de fin d'une tâche | Ouvriers | Suivre le travail réalisé ; base des heures réalisées (pauses et corrections depuis la 0.22.0, voir `interventions.md`) et des statistiques (étape 36) | Service technique de l'entité, API et MCP sous les mêmes droits | Avec la demande |
| Absence d'un ouvrier (dates, demi-journée, motif congé / formation / autre) | Ouvriers et chefs d'équipe | Ne pas confier de travail à une personne absente | Dates : service technique de l'entité ; motif : gestionnaire et responsable seulement | Absences récentes et à venir affichées ; une absence erronée se supprime ; journal sans motif |
| Date prévue et date d'avant | Demandeur, bénéficiaire | Informer de l'avancement (SUI-03) | Demandeur, bénéficiaire, personnes qui suivent, service technique | Avec la demande |

| Prestataire d'une tâche, référence, coûts, rapports (0.25.0) | Prestataire (contact professionnel) | Confier et suivre un travail sous-traité (EXT-01) | Service technique de l'entité ; jamais le demandeur | Avec la demande ; rapport supprimé réellement |
| Envoi au prestataire : destinataire, langue, photos, message, demandeur transmis ou non (0.25.0) | Prestataire ; demandeur seulement si la case est cochée | Faire intervenir le prestataire (EXT-02) | Service technique ; journal des courriels : administrateur | Envoi avec la demande ; courriel et bon généré 90 jours (journal des courriels) |
| Garde : personne, début, fin (0.25.0) | Ouvriers, chefs d'équipe, gestionnaires, responsables | Prévenir quelqu'un d'une urgence hors des heures de service (PLA-09) | Toutes les gardes : service technique et chefs d'équipe de l'entité ; les siennes : la personne | Supprimée réellement ; alerte envoyée gardée avec la demande (une ligne par demande) |

Aucune cause de santé : le motif « Autre absence » ne dit pas laquelle, et aucun texte libre n'est admis. Le nom des ouvriers n'est jamais montré au demandeur. La lecture des absences depuis SAGA n'est pas faite (brique à soumettre à Renaud).

## Ce qui vient ensuite

Interface des ouvriers : livrée en 0.22.0 (`interventions.md`), commentaire, mise en attente et signature en 0.23.0, travail sans réseau en 0.24.0 ; prestataires, bons de travail et garde en 0.25.0 ; escalade, actions groupées et tournée par bâtiment en 0.26.0 (étape 21 B) ; statistiques de charge et de temps passé (étape 36). À voir en atelier : texte du courriel au prestataire (fixe, pas encore un modèle réglable, D-11), heure du résumé quotidien, lecture de la fiche du service par l'ouvrier de garde.
