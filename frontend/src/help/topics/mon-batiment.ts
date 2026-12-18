/**
 * Fiche d'aide « Mon bâtiment » (0.35.0, étape 27, point 3 ; SUI-10 ; module « patrimoine ») : demandes ouvertes et
 * interventions prévues des bâtiments dont la personne est responsable, désignée sur la fiche du bâtiment.
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'mon-batiment', path: '/mon-batiment', group: 'demandeur', titleKey: 'nav.mon_batiment', roles: ['agent', 'valideur', 'gestionnaire', 'responsable'],
  acces: { module: 'patrimoine', batiment: true },
  purpose: {
    fr: "Pour la personne qui suit un bâtiment pour son service (directrice d'école, chef de service, responsable d'un site) : toutes les demandes encore ouvertes dans le bâtiment et ses locaux, et les interventions prévues, sans devoir les chercher une à une. Le service technique vous désigne comme responsable sur la fiche du bâtiment ; l'écran apparaît alors dans le menu.",
    nl: 'Voor wie een gebouw opvolgt voor zijn dienst (schooldirectrice, diensthoofd, verantwoordelijke van een site): alle nog open aanvragen in het gebouw en zijn lokalen, en de geplande interventies, zonder ze één voor één te zoeken. De technische dienst duidt u aan als verantwoordelijke op de fiche van het gebouw; het scherm verschijnt dan in het menu.',
  },
  layout: [
    { fr: '[[1]] Une carte par bâtiment : à gauche les demandes ouvertes, à droite les interventions prévues.', nl: '[[1]] Eén kaart per gebouw: links de open aanvragen, rechts de geplande interventies.' },
  ],
  overviewShot: 'mon-batiment-overview',
  procedures: [
    {
      title: { fr: 'Voir ce qui est en cours dans mon bâtiment', nl: 'Zien wat er in mijn gebouw loopt' },
      when: { fr: 'Avant une réunion, une visite ou quand quelqu’un vous signale un problème.', nl: 'Vóór een vergadering, een bezoek of wanneer iemand u een probleem meldt.' },
      steps: [
        { fr: 'Ouvrez {{nav.mon_batiment}} dans le menu.', nl: 'Open {{nav.mon_batiment}} in het menu.' },
        { fr: 'Lisez les demandes ouvertes : numéro, état, local, catégorie et, si elle est connue, la date prévue.', nl: 'Lees de open aanvragen: nummer, status, lokaal, categorie en, als ze bekend is, de geplande datum.' },
      ],
      result: { fr: 'Vous savez ce qui est déjà signalé : inutile d’introduire une nouvelle demande pour le même problème.', nl: 'U weet wat al gemeld is: het is niet nodig een nieuwe aanvraag in te dienen voor hetzelfde probleem.' },
    },
    {
      title: { fr: 'Prévenir les occupants d’une intervention', nl: 'De gebruikers op de hoogte brengen van een interventie' },
      when: { fr: 'Une intervention est prévue dans un local occupé (classe, bureau, salle).', nl: 'Er is een interventie gepland in een bezet lokaal (klas, kantoor, zaal).' },
      steps: [
        { fr: 'Dans {{nav.mon_batiment}}, regardez la colonne des interventions prévues : date, heure, travail et local.', nl: 'Bekijk in {{nav.mon_batiment}} de kolom met de geplande interventies: datum, uur, werk en lokaal.' },
        { fr: 'Prévenez les occupants ; pour une question sur une demande, suivez-la avec « Moi aussi » depuis {{nav.demande.nouvelle}} ou contactez le service technique.', nl: 'Breng de gebruikers op de hoogte; voor een vraag over een aanvraag volgt u ze met « Ik ook » vanuit {{nav.demande.nouvelle}} of neemt u contact op met de technische dienst.' },
      ],
      result: { fr: 'Le local est libre le jour de l’intervention.', nl: 'Het lokaal is vrij op de dag van de interventie.' },
    },
  ],
  faq: [
    { q: { fr: 'Pourquoi ne vois-je pas le nom des demandeurs ni des ouvriers ?', nl: 'Waarom zie ik de naam van de aanvragers en de arbeiders niet?' }, a: { fr: 'Pour protéger les données personnelles : l’écran montre ce qui se passe dans le bâtiment, pas qui l’a demandé ni qui intervient.', nl: 'Om de persoonsgegevens te beschermen: het scherm toont wat er in het gebouw gebeurt, niet wie het gevraagd heeft of wie tussenkomt.' } },
    { q: { fr: 'Je ne vois pas « Mon bâtiment » dans le menu.', nl: 'Ik zie « Mijn gebouw » niet in het menu.' }, a: { fr: 'Vous n’êtes désigné responsable d’aucun bâtiment de l’entité active. Demandez au service technique de vous ajouter sur la fiche du bâtiment.', nl: 'U bent voor geen enkel gebouw van de actieve entiteit aangeduid als verantwoordelijke. Vraag de technische dienst u toe te voegen op de fiche van het gebouw.' } },
  ],
  seeAlso: ['mes-demandes', 'patrimoine'],
  shots: [{ id: 'mon-batiment-overview', path: '/mon-batiment', compte: 'valideur', marks: [{ sel: '.ant-card' }], caption: { fr: 'Mon bâtiment', nl: 'Mijn gebouw' } }],
};
export default topic;
