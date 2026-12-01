/**
 * Fiche d'aide « Ma journée » (OUV-01, OUV-14, DV-209 ; 0.22.0, étape 18, point 4).
 * Point 8 : boutons de la fiche d'intervention (OUV-02, OUV-03), « Je l'ai déjà faite » et correction des heures du jour
 * (DV-210), photos avant et après (OUV-04, DV-211), langue en un appui (OUV-15), position jamais suivie (RGPD-05, RGPD-06).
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
      result: { fr: 'La photo est réduite et débarrassée de ses informations cachées (lieu GPS, appareil) avant l’envoi. Le service technique la voit sur la demande ; le demandeur aussi, si le service l’a permis. Vous ajoutez ou retirez des photos jusqu’au jour où la tâche est terminée.', nl: 'De foto wordt verkleind en ontdaan van haar verborgen informatie (gps-locatie, toestel) voor het verzenden. De technische dienst ziet ze bij de aanvraag; de aanvrager ook, als de dienst het toegelaten heeft. U voegt foto’s toe of verwijdert ze tot de dag waarop de taak beëindigd is.' },
      shots: ['ma-journee-photos'],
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
  ],
  faq: [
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
    { id: 'ma-journee-photos', path: '/ma-journee', compte: 'ouvrier', actions: [{ clickSel: '.journee-ouvrir' }, { wait: 800 }, { scrollSel: '.photos-tache' }], clip: 'drawer', marks: [{ sel: '.photos-tache .ant-segmented' }, { sel: '.photos-tache .journee-action' }, { sel: '.photos-tache .photos-moment' }], caption: { fr: 'Les photos avant et après', nl: 'De foto’s voor en na' } },
  ],
};
export default topic;
