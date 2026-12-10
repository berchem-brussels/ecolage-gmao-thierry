/**
 * 0.28.0 (kit de Renaud, E-62) : parcours pas à pas du mode d'emploi. Chaque parcours enchaîne des procédures de
 * plusieurs fiches pour une tâche complète ; une étape renvoie à une fiche et, au besoin, à une de ses procédures par son
 * titre français exact (test kit.test.tsx). Les étapes décrivent ce que font les écrans, sans règle nouvelle : la règle
 * détaillée est dans la procédure citée. Un parcours réservé ne s'affiche qu'à qui voit ses écrans (acces).
 */
import type { Journey } from './types';

export const JOURNEYS: Journey[] = [
  {
    id: 'signaler',
    title: { fr: 'Signaler un problème et suivre sa demande', nl: 'Een probleem melden en zijn aanvraag opvolgen' },
    acces: { entite: true, module: 'demandes' },
    intro: {
      fr: "Un problème dans un bâtiment : une ampoule, une fuite, une porte. De la demande à la clôture, en quelques minutes de votre côté.",
      nl: 'Een probleem in een gebouw: een lamp, een lek, een deur. Van de aanvraag tot de afsluiting, in enkele minuten van uw kant.',
    },
    steps: [
      { topic: 'nouvelle-demande', procedure: 'Faire une demande', text: { fr: "Cliquez sur {{nav.demande.nouvelle}}, confirmez l'endroit, choisissez le problème, décrivez-le et envoyez : vous recevez un numéro.", nl: 'Klik op {{nav.demande.nouvelle}}, bevestig de plaats, kies het probleem, beschrijf het en verzend: u krijgt een nummer.' } },
      { topic: 'nouvelle-demande', procedure: 'Joindre une photo ou un document', text: { fr: 'Au besoin, joignez une photo du problème : le service technique voit tout de suite de quoi il s’agit.', nl: 'Voeg zo nodig een foto van het probleem toe: de technische dienst ziet meteen waarover het gaat.' } },
      { topic: 'mes-demandes', procedure: 'Retrouver une demande et voir où elle en est', text: { fr: 'Suivez l’avancement dans {{nav.demandes}} ; la cloche vous prévient des étapes importantes.', nl: 'Volg de voortgang in {{nav.demandes}}; de bel verwittigt u bij de belangrijke stappen.' } },
      { topic: 'mes-demandes', procedure: 'Écrire au service technique', text: { fr: 'Une précision à donner ou une question ? Écrivez sur la fiche de la demande.', nl: 'Een verduidelijking of een vraag? Schrijf op de fiche van de aanvraag.' } },
      { topic: 'mes-demandes', procedure: 'Donner mon avis ou rouvrir la demande', text: { fr: 'Les travaux finis, donnez votre avis ; si le problème revient, rouvrez la demande.', nl: 'Zijn de werken klaar, geef dan uw beoordeling; komt het probleem terug, heropen dan de aanvraag.' } },
    ],
  },
  {
    id: 'valider',
    title: { fr: 'Valider une demande de mon service', nl: 'Een aanvraag van mijn dienst goedkeuren' },
    acces: { permission: 'demandes:valider', module: 'demandes' },
    intro: {
      fr: "Certaines demandes (aménagement, déménagement, achat) passent d'abord par le chef de service. La cloche vous prévient quand l'une attend votre accord.",
      nl: 'Sommige aanvragen (inrichting, verhuizing, aankoop) gaan eerst langs het diensthoofd. De bel verwittigt u wanneer er een op uw akkoord wacht.',
    },
    steps: [
      { topic: 'a-valider', procedure: 'Valider une demande', text: { fr: 'Ouvrez {{nav.avalider}}, lisez la demande et ses photos, puis validez : elle part au service technique.', nl: 'Open {{nav.avalider}}, lees de aanvraag en haar foto’s en keur ze goed: ze gaat naar de technische dienst.' } },
      { topic: 'a-valider', procedure: 'Refuser une demande', text: { fr: 'Ou refusez-la en donnant le motif, que le demandeur lit.', nl: 'Of weiger ze met een reden, die de aanvrager leest.' } },
    ],
  },
  {
    id: 'traiter',
    title: { fr: 'Traiter une demande, de son arrivée à sa clôture', nl: 'Een aanvraag behandelen, van binnenkomst tot afsluiting' },
    acces: { permission: 'demandes:traiter', module: 'demandes' },
    intro: {
      fr: "Le travail du service technique sur une demande : la trier, la qualifier, la découper en tâches, les confier, suivre le travail et clôturer.",
      nl: 'Het werk van de technische dienst aan een aanvraag: sorteren, kwalificeren, in taken opdelen, toewijzen, het werk opvolgen en afsluiten.',
    },
    steps: [
      { topic: 'demandes-entite', procedure: 'Trier les demandes du jour', text: { fr: 'Ouvrez {{nav.demandes.entite}} : le tableau de bord donne ce qui presse.', nl: 'Open {{nav.demandes.entite}}: het dashboard toont wat dringend is.' } },
      { topic: 'demandes-entite', procedure: 'Qualifier une demande', text: { fr: 'Qualifiez la demande : catégorie, lieu exact, priorité, consignes à l’ouvrier.', nl: 'Kwalificeer de aanvraag: categorie, juiste plaats, prioriteit, richtlijnen voor de arbeider.' } },
      { topic: 'demandes-entite', procedure: 'Découper le travail en tâches', text: { fr: 'Découpez le travail en tâches, une par corps de métier ou par passage.', nl: 'Deel het werk op in taken, één per vakgebied of per bezoek.' } },
      { topic: 'demandes-entite', procedure: 'Affecter une tâche à des ouvriers ou à une équipe', text: { fr: 'Confiez chaque tâche à une équipe ou à des ouvriers, avec une date : la demande passe « Planifiée ».', nl: 'Wijs elke taak toe aan een ploeg of aan arbeiders, met een datum: de aanvraag wordt « Gepland ».' } },
      { topic: 'planning', procedure: 'Déplacer une tâche', text: { fr: 'Ajustez la semaine dans {{nav.planning}} : absences et conflits y sont signalés.', nl: 'Pas de week aan in {{nav.planning}}: afwezigheden en conflicten worden er aangegeven.' } },
      { topic: 'demandes-entite', procedure: 'Relire le travail de l’ouvrier', text: { fr: 'Les tâches terminées, relisez le compte rendu et les photos de l’ouvrier.', nl: 'Zijn de taken klaar, lees dan het verslag en de foto’s van de arbeider na.' } },
      { topic: 'demandes-entite', procedure: 'Faire avancer une demande jusqu’à la clôture', text: { fr: 'Clôturez la demande avec sa cause : le demandeur est prévenu et peut donner son avis.', nl: 'Sluit de aanvraag af met haar oorzaak: de aanvrager wordt verwittigd en kan zijn beoordeling geven.' } },
    ],
  },
  {
    id: 'intervenir',
    title: { fr: 'Mener sa journée d’intervention', nl: 'Zijn interventiedag uitvoeren' },
    acces: { permission: 'interventions:realiser', module: 'demandes' },
    intro: {
      fr: "Pour l'ouvrier et le chef d'équipe, sur le téléphone ou sur le PC du dépôt : ce qu'il y a à faire, puis chaque tâche jusqu'au bout.",
      nl: 'Voor de arbeider en de ploegbaas, op de telefoon of op de pc van de werkplaats: wat er te doen is, en daarna elke taak tot het einde.',
    },
    steps: [
      { topic: 'ma-journee', procedure: 'Voir ce que j’ai à faire', text: { fr: 'Ouvrez {{nav.journee}} : les tâches du jour, à venir et en retard.', nl: 'Open {{nav.journee}}: de taken van vandaag, de komende en de achterstallige.' } },
      { topic: 'ma-journee', procedure: 'Démarrer, mettre en pause et terminer une tâche', text: { fr: 'Sur place, démarrez la tâche ; mettez-la en pause au besoin ; terminez-la quand c’est fait.', nl: 'Ter plaatse start u de taak; pauzeer ze zo nodig; rond ze af wanneer ze klaar is.' } },
      { topic: 'ma-journee', procedure: 'Ajouter une photo avant et après le travail', text: { fr: 'Prenez une photo avant et une après le travail.', nl: 'Neem een foto voor en een na het werk.' } },
      { topic: 'ma-journee', procedure: 'Écrire le compte rendu', text: { fr: 'Écrivez en deux mots ce qui a été fait.', nl: 'Schrijf in twee woorden wat er gedaan werd.' } },
      { topic: 'ma-journee', procedure: 'Mettre une tâche en attente', text: { fr: 'Une pièce manque ou l’accès est fermé ? Mettez la tâche en attente avec le motif.', nl: 'Ontbreekt er een onderdeel of is de toegang dicht? Zet de taak in wacht met de reden.' } },
    ],
  },
  {
    id: 'reserver',
    title: { fr: 'Réserver une salle', nl: 'Een zaal reserveren' },
    acces: { entite: true, module: 'salles' },
    intro: {
      fr: 'Une réunion, une formation, une permanence : trouver une salle libre et la réserver, une fois ou chaque semaine.',
      nl: 'Een vergadering, een opleiding, een zitdag: een vrije zaal vinden en reserveren, één keer of elke week.',
    },
    steps: [
      { topic: 'salles', procedure: 'Chercher une salle libre', text: { fr: 'Ouvrez {{nav.salles}}, donnez le jour, l’heure et le nombre de personnes.', nl: 'Open {{nav.salles}}, geef de dag, het uur en het aantal personen.' } },
      { topic: 'salles', procedure: 'Réserver une salle', text: { fr: 'Réservez la salle qui convient, en trois étapes.', nl: 'Reserveer de geschikte zaal, in drie stappen.' } },
      { topic: 'salles', procedure: 'Réserver chaque semaine ou chaque mois', text: { fr: 'Pour une réunion qui revient, réservez toute la série d’un coup.', nl: 'Voor een terugkerende vergadering reserveert u de hele reeks in één keer.' } },
      { topic: 'reservations', procedure: 'Annuler une réservation', text: { fr: 'Retrouvez vos réservations dans {{nav.reservations}} ; annulez-y celle qui ne sert plus.', nl: 'U vindt uw reservaties terug in {{nav.reservations}}; annuleer er diegene die niet meer nodig is.' } },
    ],
  },
  {
    id: 'preparer',
    title: { fr: 'Préparer le service technique d’une entité', nl: 'De technische dienst van een entiteit voorbereiden' },
    acces: { permission: 'parametres:gerer' },
    intro: {
      fr: "Pour le responsable du service technique : ce qu'il faut régler une fois, avant que les agents fassent leurs demandes.",
      nl: 'Voor de verantwoordelijke van de technische dienst: wat één keer ingesteld moet worden, voordat de medewerkers hun aanvragen doen.',
    },
    steps: [
      { topic: 'reglages-entite', procedure: 'Renseigner le contact et le téléphone d’urgence', text: { fr: 'Dans {{nav.reglages}}, donnez le contact du service et le téléphone d’urgence.', nl: 'Geef in {{nav.reglages}} het contact van de dienst en het noodnummer.' } },
      { topic: 'referentiel', procedure: 'Adapter une catégorie', text: { fr: 'Dans {{nav.referentiel}}, adaptez les catégories proposées aux agents.', nl: 'Pas in {{nav.referentiel}} de categorieën aan die aan de medewerkers voorgesteld worden.' } },
      { topic: 'referentiel', procedure: 'Régler les délais et le calendrier, puis vérifier', text: { fr: 'Réglez les délais et le calendrier, puis vérifiez une échéance au simulateur.', nl: 'Stel de termijnen en de kalender in en controleer daarna een vervaldatum met de simulator.' } },
      { topic: 'equipes', procedure: 'Créer une équipe', text: { fr: 'Dans {{nav.equipes}}, créez les équipes et notez le métier de chaque ouvrier.', nl: 'Maak in {{nav.equipes}} de ploegen aan en noteer het vak van elke arbeider.' } },
      { topic: 'equipes', procedure: 'Ajouter un prestataire', text: { fr: 'Ajoutez les entreprises extérieures avec leur marché.', nl: 'Voeg de externe ondernemingen toe met hun opdracht.' } },
      { topic: 'services', procedure: 'Créer un service et désigner son chef', text: { fr: 'L’administrateur crée les services et désigne leur chef, qui validera certaines demandes.', nl: 'De beheerder maakt de diensten aan en duidt hun hoofd aan, dat sommige aanvragen zal goedkeuren.' } },
    ],
  },
];
