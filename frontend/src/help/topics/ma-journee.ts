/**
 * Fiche d'aide « Ma journée » (OUV-01, OUV-14, DV-209 ; 0.22.0, étape 18, point 4).
 * Point 8 : boutons de la fiche d'intervention (OUV-02, OUV-03), « Je l'ai déjà faite » et correction des heures du jour
 * (DV-210), photos avant et après (OUV-04, DV-211), langue en un appui (OUV-15), position jamais suivie (RGPD-05, RGPD-06).
 * 0.23.0 (étape 19) : compte rendu (OUV-04), mise en attente (OUV-05), autre problème signalé sur place (OUV-08), signature
 * du responsable du local (OUV-09), répartition par le chef d'équipe (OUV-10).
 * 0.24.0 (étape 20) : travail sans réseau (OUV-07, SEC-06), actions à envoyer, application installée (ERG-10).
 * 0.25.0 (étape 21 A, point 0) : question sur la dictée par le clavier du téléphone (DV-219).
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'ma-journee', path: '/ma-journee', group: 'service', titleKey: 'nav.journee', roles: ['ouvrier', 'chef_equipe'],
  acces: { permission: 'interventions:realiser' },
  purpose: {
    fr: "Vos interventions, sur votre téléphone ou un ordinateur : celles d’aujourd’hui dans l’ordre prévu, celles des prochains jours et celles qui ont pris du retard. Vous y démarrez et terminez le travail, et vous ajoutez les photos avant et après. Le chef d’équipe voit aussi celles de son équipe.",
    nl: 'Uw interventies, op uw telefoon of een computer: die van vandaag in de geplande volgorde, die van de komende dagen en die die achterstand opgelopen hebben. U start en beëindigt er het werk en u voegt de foto’s voor en na toe. De ploegbaas ziet ook die van zijn ploeg.',
  },
  overviewShot: 'ma-journee-overview',
  layout: [
    { fr: '[[1]] {{journee.vue.jour}}, {{journee.vue.a_venir}} et {{journee.vue.en_retard}} : le nombre rouge compte les tâches en retard.', nl: '[[1]] {{journee.vue.jour}}, {{journee.vue.a_venir}} en {{journee.vue.en_retard}}: het rode getal telt de achterstallige taken.' },
    { fr: '[[2]] Une carte par tâche : l’heure prévue, le lieu, ce qu’il faut faire, la priorité et l’état. Un bord rouge signale un danger.', nl: '[[2]] Eén kaart per taak: het geplande uur, de plaats, wat er moet gebeuren, de prioriteit en de status. Een rode rand meldt een gevaar.' },
    { fr: '[[3]] Le bouton de langue : un appui passe l’écran en néerlandais ou en français.', nl: '[[3]] De taalknop: één tik zet het scherm in het Nederlands of in het Frans.' },
  ],
  procedures: [
    {
      title: { fr: 'Remplir la liste de contrôle d’un entretien', nl: 'De controlelijst van een onderhoud invullen' },
      when: { fr: 'L’intervention vient d’un plan préventif et sa fiche montre une {{ctl.titre}}.', nl: 'De interventie komt van een preventief plan en haar fiche toont een {{ctl.titre}}.' },
      steps: [
        { fr: 'Pour chaque point, touchez {{ctl.fait}} ou {{ctl.pas_fait}}, {{ctl.conforme}} ou {{ctl.non_conforme}}, ou tapez la mesure ; la réponse part tout de suite, et sans réseau elle attend sur le téléphone.', nl: 'Tik voor elk punt op {{ctl.fait}} of {{ctl.pas_fait}}, {{ctl.conforme}} of {{ctl.non_conforme}}, of typ de meting; het antwoord vertrekt meteen, en zonder netwerk wacht het op de telefoon.' },
        { fr: 'Un point non conforme : écrivez au besoin un commentaire, puis touchez {{ctl.corrective}} pour que la réparation soit demandée.', nl: 'Een niet-conform punt: schrijf zo nodig een commentaar en tik op {{ctl.corrective}} zodat het herstel aangevraagd wordt.' },
      ],
      result: { fr: 'Quand chaque point a sa réponse, vous pouvez terminer l’intervention ; avant, l’application vous ramène à la liste.', nl: 'Als elk punt beantwoord is, kunt u de interventie beëindigen; daarvoor brengt de toepassing u terug naar de lijst.' },
    },
    // 0.25.0 (étape 21 A, points 1 et 2 ; PLA-07, PLA-09).
    {
      title: { fr: 'Imprimer mon bon du jour', nl: 'Mijn werkbon van de dag afdrukken' },
      when: { fr: 'Pour avoir les tâches de la journée sur papier (pas de réseau sur place, signature à recueillir).', nl: 'Om de taken van de dag op papier te hebben (geen netwerk ter plaatse, handtekening te verzamelen).' },
      steps: [
        { fr: 'Dans l’onglet {{journee.vue.jour}}, touchez {{bon.jour}} ; il faut du réseau.', nl: 'Tik in het tabblad {{journee.vue.jour}} op {{bon.jour}}; er is netwerk nodig.' },
      ],
      result: { fr: 'Un PDF dans votre langue, une page par tâche. Si vous êtes de garde, un bandeau le dit en haut de l’écran.', nl: 'Een PDF in uw taal, één pagina per taak. Bent u van wacht, dan zegt een balk het bovenaan het scherm.' },
    },
    {
      title: { fr: 'Voir ce que j’ai à faire', nl: 'Zien wat ik moet doen' },
      when: { fr: 'En début de journée, ou quand vous recevez un avis de nouvelle tâche.', nl: 'Bij het begin van de dag, of wanneer u een bericht over een nieuwe taak krijgt.' },
      steps: [
        { fr: 'Ouvrez {{nav.journee}} dans le menu ou sur l’accueil, ou touchez l’avis reçu.', nl: 'Open {{nav.journee}} in het menu of op de startpagina, of tik op het ontvangen bericht.' },
        { fr: 'Choisissez {{journee.vue.jour}}, {{journee.vue.a_venir}} ou {{journee.vue.en_retard}}.', nl: 'Kies {{journee.vue.jour}}, {{journee.vue.a_venir}} of {{journee.vue.en_retard}}.' },
        { fr: 'Touchez {{journee.ouvrir}} sur la carte de la tâche.', nl: 'Tik op {{journee.ouvrir}} op de kaart van de taak.' },
      ],
      result: { fr: 'La fiche montre le lieu, l’accès et la clé quand le service les a notés, ce qui est demandé, les consignes du service puis celles de la tâche, et le numéro du demandeur s’il l’a donné : touchez-le pour l’appeler. En bas, la photo de l’endroit, si le service en a déposé une, aide à le reconnaître.', nl: 'De fiche toont de plaats, de toegang en de sleutel wanneer de dienst ze genoteerd heeft, wat gevraagd wordt, de instructies van de dienst en daarna die van de taak, en het nummer van de aanvrager als hij het gegeven heeft: tik erop om hem te bellen. Onderaan helpt de foto van de plaats, als de dienst er een opgeladen heeft, om ze te herkennen.' },
      shots: ['ma-journee-fiche'],
      errors: [{
        problem: { fr: 'La fiche dit que la tâche n’est plus pour vous.', nl: 'De fiche zegt dat de taak niet meer voor u is.' },
        solution: { fr: 'Le service l’a confiée à quelqu’un d’autre ou l’a annulée ; un avis vous l’a dit. Revenez à la liste.', nl: 'De dienst heeft ze aan iemand anders toevertrouwd of geannuleerd; een bericht heeft het u gemeld. Keer terug naar de lijst.' },
      }],
    },
    {
      title: { fr: 'Démarrer, mettre en pause et terminer une tâche', nl: 'Een taak starten, pauzeren en beëindigen' },
      when: { fr: 'Sur place, au moment où vous commencez et finissez le travail.', nl: 'Ter plaatse, op het moment dat u het werk begint en beëindigt.' },
      steps: [
        { fr: 'Ouvrez la tâche et touchez {{journee.demarrer}} en arrivant : l’heure est notée.', nl: 'Open de taak en tik op {{journee.demarrer}} bij aankomst: het uur wordt genoteerd.' },
        { fr: 'Si vous devez vous interrompre (pièce à aller chercher, autre urgence), touchez {{journee.pause}}, puis {{journee.reprendre}} en revenant.', nl: 'Als u moet onderbreken (onderdeel gaan halen, ander dringend werk), tik op {{journee.pause}}, en daarna op {{journee.reprendre}} bij terugkomst.' },
        { fr: 'Le travail fini, touchez {{tache.action.terminee}} et confirmez.', nl: 'Wanneer het werk klaar is, tik op {{tache.action.terminee}} en bevestig.' },
      ],
      result: { fr: 'La fiche montre l’heure de début, l’heure de fin et le temps travaillé, pauses retirées. Quand toutes les tâches de la demande sont terminées, la demande passe « Travaux terminés » et le demandeur en est averti.', nl: 'De fiche toont het beginuur, het einduur en de gewerkte tijd, zonder de pauzes. Wanneer alle taken van de aanvraag beëindigd zijn, gaat de aanvraag naar « Werken beëindigd » en wordt de aanvrager verwittigd.' },
      shots: ['ma-journee-boutons'],
    },
    {
      title: { fr: 'Noter une tâche déjà faite', nl: 'Een al gedane taak noteren' },
      when: { fr: 'Vous avez fait le travail sans toucher {{journee.demarrer}} (pas de réseau, téléphone oublié).', nl: 'U hebt het werk gedaan zonder op {{journee.demarrer}} te tikken (geen netwerk, telefoon vergeten).' },
      steps: [
        { fr: 'Ouvrez la tâche et touchez {{journee.deja_faite}}.', nl: 'Open de taak en tik op {{journee.deja_faite}}.' },
        { fr: 'Encodez l’heure de début et l’heure de fin du travail, aujourd’hui, puis {{tache.action.terminee}}.', nl: 'Vul het beginuur en het einduur van het werk in, vandaag, en daarna {{tache.action.terminee}}.' },
      ],
      result: { fr: 'La tâche est terminée avec vos heures. Une fin avant le début ou une heure à venir est refusée, sans rien enregistrer.', nl: 'De taak is beëindigd met uw uren. Een einde vóór het begin of een uur in de toekomst wordt geweigerd, zonder iets op te slaan.' },
    },
    {
      title: { fr: 'Corriger mes heures', nl: 'Mijn uren verbeteren' },
      when: { fr: 'Vous avez touché le bouton trop tôt ou trop tard.', nl: 'U hebt te vroeg of te laat op de knop getikt.' },
      steps: [
        { fr: 'Ouvrez la tâche, en cours ou terminée, et touchez {{journee.corriger}}.', nl: 'Open de taak, lopend of beëindigd, en tik op {{journee.corriger}}.' },
        { fr: 'Changez l’heure de début et, si la tâche est terminée, l’heure de fin, puis {{common.save}}.', nl: 'Wijzig het beginuur en, als de taak beëindigd is, het einduur, en daarna {{common.save}}.' },
      ],
      result: { fr: 'Les heures sont corrigées et le journal le note. Vous corrigez vos heures le jour même ; ensuite, demandez au gestionnaire. Les pauses ne se corrigent pas.', nl: 'De uren zijn verbeterd en het logboek noteert het. U verbetert uw uren op dezelfde dag; daarna vraagt u het aan de beheerder. De pauzes worden niet verbeterd.' },
    },
    {
      title: { fr: 'Ajouter une photo avant et après le travail', nl: 'Een foto toevoegen voor en na het werk' },
      when: { fr: 'Pour montrer l’état de départ et le travail fait.', nl: 'Om de begintoestand en het gedane werk te tonen.' },
      steps: [
        { fr: 'Dans la fiche de la tâche, choisissez {{photo.moment.avant}} ou {{photo.moment.apres}}.', nl: 'Kies in de fiche van de taak {{photo.moment.avant}} of {{photo.moment.apres}}.' },
        { fr: 'Touchez {{photo.prendre.avant}} ou {{photo.prendre.apres}} : prenez la photo, ou choisissez un fichier sur un ordinateur. Ni personne ni plaque lisible.', nl: 'Tik op {{photo.prendre.avant}} of {{photo.prendre.apres}}: neem de foto, of kies een bestand op een computer. Geen personen, geen leesbare nummerplaat.' },
        { fr: 'Pour retirer une photo, touchez la corbeille sous la vignette et confirmez.', nl: 'Om een foto te verwijderen, tik op de prullenbak onder de miniatuur en bevestig.' },
      ],
      result: { fr: 'La photo est réduite et débarrassée de ses informations cachées (lieu GPS, appareil) avant l’envoi. Le service technique la voit sur la demande ; le demandeur voit les photos « après », si le service l’a permis, jamais les photos « avant ». Vous ajoutez ou retirez des photos jusqu’au jour où la tâche est terminée.', nl: 'De foto wordt verkleind en ontdaan van haar verborgen informatie (gps-locatie, toestel) voor het verzenden. De technische dienst ziet ze bij de aanvraag; de aanvrager ziet de foto’s „na”, als de dienst het toegelaten heeft, nooit de foto’s „voor”. U voegt foto’s toe of verwijdert ze tot de dag waarop de taak beëindigd is.' },
      shots: ['ma-journee-photos'],
    },
    {
      title: { fr: 'Écrire le compte rendu', nl: 'Het verslag schrijven' },
      when: { fr: 'Pour dire ce que vous avez fait et constaté : pièce changée, autre défaut vu, travail à prévoir.', nl: 'Om te zeggen wat u gedaan en vastgesteld hebt: vervangen onderdeel, ander gebrek gezien, te plannen werk.' },
      steps: [
        { fr: 'Dans la fiche de la tâche, touchez {{journee.compte_rendu.ecrire}}, ou écrivez-le dans la fenêtre de {{tache.action.terminee}}.', nl: 'Tik in de fiche van de taak op {{journee.compte_rendu.ecrire}}, of schrijf het in het venster van {{tache.action.terminee}}.' },
        { fr: 'Tapez ou dictez avec le micro du clavier, puis {{common.save}}.', nl: 'Typ of dicteer met de microfoon van het toetsenbord, en daarna {{common.save}}.' },
      ],
      result: { fr: 'Le service technique le lit sous la tâche et peut le corriger avant la clôture ; le demandeur ne le voit jamais. Vous le modifiez tant que la tâche est ouverte, et le jour même après l’avoir terminée.', nl: 'De technische dienst leest het onder de taak en kan het verbeteren vóór de afsluiting; de aanvrager ziet het nooit. U wijzigt het zolang de taak open is, en dezelfde dag nadat u ze beëindigd hebt.' },
      shots: ['ma-journee-compte-rendu'],
    },
    {
      title: { fr: 'Mettre une tâche en attente', nl: 'Een taak in wacht zetten' },
      when: { fr: 'Vous ne pouvez pas continuer : pièce manquante, accès impossible, prestataire nécessaire, demandeur absent.', nl: 'U kunt niet verder: ontbrekend onderdeel, toegang onmogelijk, dienstverlener nodig, aanvrager afwezig.' },
      steps: [
        { fr: 'Touchez {{journee.attente.mettre}}.', nl: 'Tik op {{journee.attente.mettre}}.' },
        { fr: 'Touchez le motif ; ajoutez une précision si elle aide le service, puis confirmez.', nl: 'Tik op de reden; voeg een verduidelijking toe als die de dienst helpt, en bevestig.' },
        { fr: 'Quand vous pouvez reprendre, touchez {{journee.attente.reprendre}}.', nl: 'Wanneer u kunt hervatten, tik op {{journee.attente.reprendre}}.' },
      ],
      result: { fr: 'Le service technique est prévenu ; la demande passe « En attente » avec le motif, que le demandeur lit. Votre précision reste au service. Pendant l’attente, la tâche ne se démarre ni ne se termine.', nl: 'De technische dienst wordt verwittigd; de aanvraag gaat naar « In wacht » met de reden, die de aanvrager leest. Uw verduidelijking blijft bij de dienst. Tijdens het wachten kan de taak niet gestart of beëindigd worden.' },
      shots: ['ma-journee-attente'],
    },
    {
      title: { fr: 'Faire signer le responsable du local', nl: 'De verantwoordelijke van het lokaal laten tekenen' },
      when: { fr: 'Quand la fiche dit que la catégorie exige la signature, avant de terminer.', nl: 'Wanneer de fiche zegt dat de categorie de handtekening vereist, vóór het beëindigen.' },
      steps: [
        { fr: 'Touchez {{signature.faire}} (ou {{tache.action.terminee}} : la signature s’ouvre d’abord).', nl: 'Tik op {{signature.faire}} (of {{tache.action.terminee}}: de handtekening opent eerst).' },
        { fr: 'Le responsable écrit son nom et signe dans le cadre, au doigt ; {{signature.effacer}} recommence.', nl: 'De verantwoordelijke schrijft zijn naam en tekent in het kader, met de vinger; {{signature.effacer}} begint opnieuw.' },
        { fr: 'Touchez {{common.save}}, puis terminez la tâche.', nl: 'Tik op {{common.save}}, en beëindig daarna de taak.' },
      ],
      result: { fr: 'La signature est gardée en image avec le nom et l’heure ; le service technique la lit, jamais le demandeur. Elle se refait tant que la tâche est ouverte, plus après.', nl: 'De handtekening wordt als afbeelding bewaard met de naam en het uur; de technische dienst leest ze, nooit de aanvrager. Ze kan opnieuw zolang de taak open is, daarna niet meer.' },
      shots: ['ma-journee-signature'],
    },
    {
      title: { fr: 'Signaler un autre problème vu sur place', nl: 'Een ander probleem melden dat ter plaatse gezien werd' },
      when: { fr: 'Pendant une intervention, vous voyez un autre défaut (prise cassée, fuite).', nl: 'Tijdens een interventie ziet u een ander gebrek (kapotte stekker, lek).' },
      steps: [
        { fr: 'Touchez {{journee.signaler}}.', nl: 'Tik op {{journee.signaler}}.' },
        { fr: 'Choisissez la catégorie, décrivez le problème, puis envoyez.', nl: 'Kies de categorie, beschrijf het probleem, en verstuur.' },
      ],
      result: { fr: 'Une nouvelle demande est créée à votre nom, au lieu de l’intervention ; le service technique voit d’où elle vient. Selon le réglage de l’entité, elle arrive à qualifier, ou déjà qualifiée avec une tâche pour vous aujourd’hui.', nl: 'Er wordt een nieuwe aanvraag op uw naam gemaakt, op de plaats van de interventie; de technische dienst ziet waar ze vandaan komt. Volgens de instelling van de entiteit komt ze binnen als te kwalificeren, of al gekwalificeerd met een taak voor u vandaag.' },
    },
    {
      title: { fr: 'Répartir une tâche de mon équipe', nl: 'Een taak van mijn ploeg verdelen' },
      when: { fr: 'Pour le chef d’équipe, qui confie le travail à un membre ou change le jour.', nl: 'Voor de ploegbaas, die het werk aan een lid toevertrouwt of de dag wijzigt.' },
      acces: { permission: 'equipes:diriger' },
      steps: [
        { fr: 'Dans la fiche de la tâche, touchez {{journee.repartir}}.', nl: 'Tik in de fiche van de taak op {{journee.repartir}}.' },
        { fr: 'Cochez les membres, ou choisissez l’équipe entière ; changez le jour et l’heure si besoin, puis {{common.save}}.', nl: 'Vink de leden aan, of kies de hele ploeg; wijzig zo nodig de dag en het uur, en daarna {{common.save}}.' },
      ],
      result: { fr: 'La tâche est confiée et les ouvriers sont prévenus. Vous ne répartissez qu’entre les membres de vos équipes ; la durée prévue reste celle du service. Dans {{nav.planning}}, vous déplacez aussi les tâches de vos équipes.', nl: 'De taak is toevertrouwd en de arbeiders worden verwittigd. U verdeelt enkel tussen de leden van uw ploegen; de geplande duur blijft die van de dienst. In {{nav.planning}} verplaatst u ook de taken van uw ploegen.' },
    },
    {
      title: { fr: 'Passer l’écran dans l’autre langue', nl: 'Het scherm in de andere taal zetten' },
      when: { fr: 'Pour lire vos tâches en français ou en néerlandais.', nl: 'Om uw taken in het Frans of in het Nederlands te lezen.' },
      steps: [
        { fr: 'Touchez le bouton de langue en haut de {{nav.journee}} : il porte le nom de l’autre langue.', nl: 'Tik op de taalknop bovenaan {{nav.journee}}: hij draagt de naam van de andere taal.' },
      ],
      result: { fr: 'Tout l’écran change de langue et votre choix est retenu, aussi pour les avis et les courriels.', nl: 'Het hele scherm verandert van taal en uw keuze wordt onthouden, ook voor de berichten en de e-mails.' },
    },
    {
      title: { fr: 'Suivre les tâches de mon équipe', nl: 'De taken van mijn ploeg volgen' },
      when: { fr: 'Pour le chef d’équipe, qui répartit le travail sur place.', nl: 'Voor de ploegbaas, die het werk ter plaatse verdeelt.' },
      acces: { permission: 'equipes:diriger' },
      steps: [
        { fr: 'Gardez {{journee.qui.equipe}} pour voir les tâches confiées à vous, à votre équipe ou à ses membres.', nl: 'Houd {{journee.qui.equipe}} om de taken te zien die aan u, uw ploeg of haar leden toevertrouwd zijn.' },
        { fr: 'Choisissez {{journee.qui.moi}} pour ne garder que les vôtres.', nl: 'Kies {{journee.qui.moi}} om enkel de uwe te houden.' },
      ],
      result: { fr: 'Une tâche qui n’est pas à vous indique pour qui elle est. Vous pouvez la démarrer et la terminer pour votre équipe ; le journal le note.', nl: 'Een taak die niet van u is, vermeldt voor wie ze is. U kunt ze voor uw ploeg starten en beëindigen; het logboek noteert het.' },
    },
    // 0.24.0 (étape 20 ; OUV-07, SEC-06, ERG-10).
    {
      title: { fr: 'Travailler sans réseau', nl: 'Werken zonder netwerk' },
      when: { fr: 'Dans une cave, un local technique ou un bâtiment où le téléphone ne capte pas.', nl: 'In een kelder, een technisch lokaal of een gebouw waar de telefoon geen bereik heeft.' },
      steps: [
        { fr: 'Le matin, avec du réseau, ouvrez {{nav.journee}} une fois : la journée et les fiches des tâches ouvertes sont gardées sur le téléphone.', nl: 'Open ’s morgens, met netwerk, één keer {{nav.journee}}: de dag en de fiches van de open taken worden op de telefoon bewaard.' },
        { fr: 'Sans réseau, ouvrez l’application comme d’habitude : {{nav.journee}} s’ouvre et dit à quelle heure la journée a été gardée.', nl: 'Open zonder netwerk de toepassing zoals gewoonlijk: {{nav.journee}} opent en zegt om welk uur de dag bewaard werd.' },
        { fr: 'Travaillez normalement : démarrer, pause, terminer, attente, compte rendu, photos, signature, autre problème. Chaque geste est gardé avec son heure ; la carte de la tâche dit {{envoi.a_envoyer}}.', nl: 'Werk gewoon verder: starten, pauze, beëindigen, wachten, verslag, foto’s, handtekening, ander probleem. Elke handeling wordt met haar uur bewaard; de kaart van de taak zegt {{envoi.a_envoyer}}.' },
      ],
      result: { fr: 'Au retour du réseau, tout part de soi-même, dans l’ordre où vous l’avez fait, et le service voit les heures réelles de vos gestes, pas l’heure du retour du réseau. Le bandeau en haut de {{nav.journee}} disparaît quand tout est parti.', nl: 'Zodra er weer netwerk is, vertrekt alles vanzelf, in de volgorde waarin u het deed, en de dienst ziet de echte uren van uw handelingen, niet het uur waarop het netwerk terugkwam. De strook bovenaan {{nav.journee}} verdwijnt wanneer alles vertrokken is.' },
      errors: [
        { problem: { fr: 'Le bandeau dit que le serveur a refusé une action.', nl: 'De strook zegt dat de server een handeling geweigerd heeft.' },
          solution: { fr: 'Touchez {{envoi.voir}} : la raison est écrite sous l’action (par exemple, la tâche a été confiée à quelqu’un d’autre pendant ce temps). Touchez {{envoi.retirer}} sur l’action refusée ; les actions suivantes de la même tâche partent ensuite. Prévenez le gestionnaire si le travail a quand même été fait.', nl: 'Tik op {{envoi.voir}}: de reden staat onder de handeling (bijvoorbeeld: de taak werd intussen aan iemand anders toevertrouwd). Tik op {{envoi.retirer}} bij de geweigerde handeling; de volgende handelingen van dezelfde taak vertrekken daarna. Verwittig de beheerder als het werk toch gedaan werd.' } },
        { problem: { fr: '{{journee.repartir}} dit qu’il faut du réseau.', nl: '{{journee.repartir}} zegt dat er netwerk nodig is.' },
          solution: { fr: 'La répartition change le planning de plusieurs personnes : faites-la quand le réseau revient.', nl: 'De verdeling wijzigt de planning van meerdere personen: doe ze zodra het netwerk terug is.' } },
        { problem: { fr: 'Sans réseau, l’application ne s’ouvre pas.', nl: 'Zonder netwerk opent de toepassing niet.' },
          solution: { fr: 'Elle n’a pas encore été ouverte avec du réseau sur ce téléphone, ou le téléphone ne reconnaît pas le certificat de l’adresse de l’application : demandez au service informatique de le faire reconnaître.', nl: 'Ze werd op deze telefoon nog niet met netwerk geopend, of de telefoon herkent het certificaat van het adres van de toepassing niet: vraag de informaticadienst om het te laten herkennen.' } },
      ],
    },
    {
      title: { fr: 'Mettre l’application sur l’écran d’accueil du téléphone', nl: 'De toepassing op het startscherm van de telefoon zetten' },
      when: { fr: 'Une fois, pour ouvrir {{nav.journee}} d’un appui, comme une application.', nl: 'Eén keer, om {{nav.journee}} met één tik te openen, zoals een app.' },
      steps: [
        { fr: 'iPhone : ouvrez l’adresse de l’application dans Safari ou Edge, touchez le bouton de partage, puis « Sur l’écran d’accueil ».', nl: 'iPhone: open het adres van de toepassing in Safari of Edge, tik op de deelknop en daarna op « Zet op beginscherm ».' },
        { fr: 'Android : ouvrez l’adresse dans Chrome ou Samsung Internet, touchez le menu (trois points), puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».', nl: 'Android: open het adres in Chrome of Samsung Internet, tik op het menu (drie puntjes) en daarna op « App installeren » of « Toevoegen aan startscherm ».' },
      ],
      result: { fr: 'L’icône de l’application est sur l’écran d’accueil ; elle s’ouvre sans barre d’adresse, avec ou sans réseau.', nl: 'Het pictogram van de toepassing staat op het startscherm; ze opent zonder adresbalk, met of zonder netwerk.' },
    },
  ],
  faq: [
    // 0.32.0 (étape 26 bis) : mise en place d'une salle réservée.
    { q: { fr: 'Comment savoir comment installer une salle réservée ?', nl: 'Hoe weet ik hoe een gereserveerde zaal ingericht moet worden?' }, a: { fr: 'La fiche de la tâche montre {{mep.titre}} : la disposition, le nombre de personnes, ce qu’il faut installer, la consigne et le plan (touchez-le pour l’agrandir). Le bon de travail imprimé les porte aussi. Sans réseau, le plan ne s’affiche pas : imprimez le bon avant de partir.', nl: 'De fiche van de taak toont {{mep.titre}}: de opstelling, het aantal personen, wat geïnstalleerd moet worden, de instructie en het plan (tik erop om het te vergroten). De afgedrukte werkbon vermeldt ze ook. Zonder netwerk verschijnt het plan niet: druk de werkbon af vóór u vertrekt.' } },
    // 0.25.0 (étape 21 A, point 0 ; DV-219) : dictée par le clavier du téléphone.
    { q: { fr: 'Comment dicter au lieu de taper ?', nl: 'Hoe dicteren in plaats van typen?' }, a: { fr: 'Touchez le champ, puis le micro du clavier : sur Android, celui du clavier Google (en haut à droite du clavier) ; sur iPhone, celui en bas à droite du clavier. Parlez, puis relisez le texte avant d’enregistrer : la dictée se trompe sur les noms et les numéros. Sans réseau, elle peut ne pas fonctionner : tapez le texte. L’application n’enregistre aucun son ; la dictée est celle du téléphone.', nl: 'Tik op het veld en daarna op de microfoon van het toetsenbord: op Android die van het Google-toetsenbord (rechtsboven op het toetsenbord); op iPhone die rechtsonder op het toetsenbord. Spreek en herlees daarna de tekst vóór u opslaat: de dicteerfunctie vergist zich bij namen en nummers. Zonder netwerk werkt ze misschien niet: typ dan de tekst. De toepassing neemt geen geluid op; de dicteerfunctie is die van de telefoon.' } },
    // 0.24.0 (étape 20 ; SEC-06).
    {
      q: { fr: 'Que reste-t-il sur mon téléphone, et jusqu’à quand ?', nl: 'Wat blijft er op mijn telefoon, en tot wanneer?' },
      a: { fr: 'La journée (« Aujourd’hui » et « En retard ») et les fiches de vos tâches ouvertes, rien d’autre. Tout s’efface quand vous vous déconnectez, quand quelqu’un d’autre se connecte sur le téléphone, et le lendemain. Les actions pas encore envoyées restent jusqu’à leur envoi.', nl: 'De dag (« Vandaag » en « Te laat ») en de fiches van uw open taken, niets anders. Alles wordt gewist wanneer u zich afmeldt, wanneer iemand anders zich op de telefoon aanmeldt, en de volgende dag. Nog niet verzonden handelingen blijven tot ze verzonden zijn.' },
    },
    {
      q: { fr: 'Je me déconnecte alors que des actions ne sont pas parties.', nl: 'Ik meld me af terwijl handelingen nog niet vertrokken zijn.' },
      a: { fr: 'L’application vous prévient avec leur nombre. {{envoi.sortie.ok}} les efface du téléphone : elles sont perdues. Si vous le pouvez, attendez le réseau. Un collègue qui se connecte sur votre téléphone efface aussi vos actions pas encore parties.', nl: 'De toepassing verwittigt u met hun aantal. {{envoi.sortie.ok}} wist ze van de telefoon: ze gaan verloren. Wacht zo mogelijk op het netwerk. Een collega die zich op uw telefoon aanmeldt, wist ook uw nog niet vertrokken handelingen.' },
    },
    {
      q: { fr: 'Pourquoi une tâche terminée reste-t-elle dans « Aujourd’hui » ?', nl: 'Waarom blijft een beëindigde taak in « Vandaag »?' },
      a: { fr: 'Pour que vous voyiez votre journée entière. Elle disparaît le lendemain. Une tâche commencée un autre jour et pas encore terminée reste en tête.', nl: 'Zodat u uw hele dag ziet. Ze verdwijnt de volgende dag. Een taak die een andere dag begonnen en nog niet beëindigd is, blijft bovenaan.' },
    },
    {
      q: { fr: 'Une tâche sans date n’apparaît pas.', nl: 'Een taak zonder datum verschijnt niet.' },
      a: { fr: 'Le service ne l’a pas encore planifiée. Elle apparaîtra quand il lui aura donné un jour.', nl: 'De dienst heeft ze nog niet gepland. Ze verschijnt wanneer de dienst ze een dag gegeven heeft.' },
    },
    {
      q: { fr: 'L’application suit-elle ma position ?', nl: 'Volgt de toepassing mijn positie?' },
      a: { fr: 'Non. Elle ne demande jamais votre position, ne compare pas les ouvriers entre eux et ne fait pas de total de vos heures. Seules les heures de chaque tâche sont notées, pour le suivi de la demande.', nl: 'Nee. Ze vraagt nooit uw positie, vergelijkt de arbeiders niet met elkaar en maakt geen totaal van uw uren. Enkel de uren van elke taak worden genoteerd, voor de opvolging van de aanvraag.' },
    },
    {
      q: { fr: 'Le bouton photo n’apparaît plus.', nl: 'De fotoknop verschijnt niet meer.' },
      a: { fr: 'Le nombre de photos d’une tâche est limité (cinq, sauf réglage de votre entité), ou la tâche a été terminée un autre jour. Demandez au gestionnaire s’il faut en ajouter.', nl: 'Het aantal foto’s per taak is beperkt (vijf, tenzij uw entiteit het anders regelt), of de taak werd een andere dag beëindigd. Vraag het aan de beheerder als er foto’s bij moeten.' },
    },
  ],
  seeAlso: ['accueil', 'mes-demandes'],
  shots: [
    { id: 'ma-journee-overview', path: '/ma-journee', compte: 'ouvrier', marks: [{ sel: '.journee-onglets' }, { sel: '.journee-carte' }, { sel: '.journee-langue' }], caption: { fr: 'Ma journée', nl: 'Mijn dag' } },
    { id: 'ma-journee-fiche', path: '/ma-journee', compte: 'ouvrier', actions: [{ clickSel: '.journee-ouvrir' }, { wait: 800 }], clip: 'drawer', marks: [{ sel: '.journee-fiche .ant-descriptions' }], caption: { fr: 'La fiche d’une intervention', nl: 'De fiche van een interventie' } },
    { id: 'ma-journee-boutons', path: '/ma-journee', compte: 'ouvrier', actions: [{ clickSel: '.journee-ouvrir' }, { wait: 800 }, { scrollSel: '.journee-actions' }], clip: 'drawer', marks: [{ sel: '.journee-actions' }], caption: { fr: 'Les boutons d’une intervention', nl: 'De knoppen van een interventie' } },
    { id: 'ma-journee-compte-rendu', path: '/ma-journee', compte: 'ouvrier', actions: [{ clickSel: '.journee-ouvrir' }, { wait: 800 }, { scrollSel: '.journee-compte-rendu-bloc' }], clip: 'drawer', marks: [{ sel: '.journee-compte-rendu-bloc' }], caption: { fr: 'Le compte rendu', nl: 'Het verslag' } },
    { id: 'ma-journee-attente', path: '/ma-journee', compte: 'ouvrier', actions: [{ clickSel: '.journee-ouvrir' }, { wait: 800 }, { click: 'journee.attente.mettre' }, { wait: 800 }], clip: 'modal', marks: [{ sel: '.journee-motifs' }], caption: { fr: 'Mettre une tâche en attente', nl: 'Een taak in wacht zetten' } },
    { id: 'ma-journee-signature', path: '/ma-journee', compte: 'ouvrier', actions: [{ clickSel: '.journee-ouvrir' }, { wait: 800 }, { clickSel: '.journee-signature .journee-action' }, { wait: 800 }], clip: 'modal', marks: [{ sel: '.ant-modal .ant-form-item' }, { sel: '.signature-canevas' }], caption: { fr: 'La signature du responsable du local', nl: 'De handtekening van de verantwoordelijke van het lokaal' } },
    { id: 'ma-journee-photos', path: '/ma-journee', compte: 'ouvrier', actions: [{ clickSel: '.journee-ouvrir' }, { wait: 800 }, { scrollSel: '.photos-tache' }], clip: 'drawer', marks: [{ sel: '.photos-tache .ant-segmented' }, { sel: '.photos-tache .journee-action' }, { sel: '.photos-tache .photos-moment' }], caption: { fr: 'Les photos avant et après', nl: 'De foto’s voor en na' } },
  ],
};
export default topic;
