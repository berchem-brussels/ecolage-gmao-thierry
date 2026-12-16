/**
 * Fiche d'aide « Réservations » (0.27.0, étape 23, point 2 ; SAL-05, SAL-12 ; module « salles »). Captures faites avec
 * l'aide de la livraison (point 3).
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'reservations', path: '/reservations', group: 'demandeur', titleKey: 'nav.reservations',
  roles: ['agent', 'gestionnaire_reservations', 'responsable'],
  acces: { module: 'salles' },
  purpose: {
    fr: 'Retrouver vos réservations de salles, voir si elles sont confirmées et les annuler. Le gestionnaire des réservations y confirme ou refuse celles qui attendent.',
    nl: 'Uw zaalreservaties terugvinden, zien of ze bevestigd zijn en ze annuleren. De beheerder reservaties bevestigt of weigert er de reservaties die wachten.',
  },
  layout: [
    { fr: '[[1]] Vos réservations, les prochaines d’abord ; l’état est écrit : à valider, confirmée, refusée, annulée.', nl: '[[1]] Uw reservaties, de eerstvolgende eerst; de status staat er: goed te keuren, bevestigd, geweigerd, geannuleerd.' },
  ],
  overviewShot: 'reservations-overview',
  procedures: [
    {
      title: { fr: 'Annuler une réservation', nl: 'Een reservatie annuleren' },
      when: { fr: 'Quand la réunion n’a plus lieu ou change de salle.', nl: 'Wanneer de vergadering niet meer doorgaat of van zaal verandert.' },
      steps: [
        { fr: 'Cliquez sur {{resa.annuler}} sur la ligne de la réservation, ou dans sa fiche.', nl: 'Klik op {{resa.annuler}} op de regel van de reservatie, of in haar fiche.' },
        { fr: 'Confirmez ; un motif est facultatif.', nl: 'Bevestig; een reden is facultatief.' },
      ],
      result: { fr: 'La réservation passe « Annulée » et le créneau est libre pour les autres tout de suite.', nl: 'De reservatie wordt « Geannuleerd » en het tijdslot komt meteen vrij voor de anderen.' },
      errors: [
        { problem: { fr: 'Le bouton n’apparaît plus.', nl: 'De knop verschijnt niet meer.' }, solution: { fr: 'Le délai d’annulation de la salle est passé (la fiche donne la limite) : demandez au gestionnaire des réservations.', nl: 'De annuleringstermijn van de zaal is voorbij (de fiche geeft de limiet): vraag het aan de beheerder reservaties.' } },
      ],
      shots: ['reservations-fiche'],
    },
    {
      title: { fr: 'Confirmer ou refuser une réservation', nl: 'Een reservatie bevestigen of weigeren' }, acces: { permission: 'salles:gerer' },
      when: { fr: 'Pour les salles à valider, quand une demande de réservation arrive (avis dans la cloche).', nl: 'Voor de goed te keuren zalen, wanneer een reservatieaanvraag binnenkomt (bericht in de bel).' },
      steps: [
        { fr: 'Choisissez {{resa.vue.a_valider}}.', nl: 'Kies {{resa.vue.a_valider}}.' },
        { fr: 'Cliquez sur {{resa.confirmer.court}}, ou sur {{resa.refuser}} et dites pourquoi.', nl: 'Klik op {{resa.confirmer.court}}, of op {{resa.refuser}} en zeg waarom.' },
      ],
      result: { fr: 'Le demandeur reçoit un avis. Un refus libère le créneau.', nl: 'De aanvrager krijgt een bericht. Een weigering maakt het tijdslot vrij.' },
      shots: ['reservations-a-valider'],
    },
    {
      title: { fr: 'Confirmer ou annuler toute une série', nl: 'Een hele reeks bevestigen of annuleren' },
      when: { fr: 'Pour une réservation marquée {{resa.serie.court}} (chaque semaine ou chaque mois).', nl: 'Voor een reservatie met de aanduiding {{resa.serie.court}} (elke week of elke maand).' },
      steps: [
        { fr: 'Ouvrez la première date concernée.', nl: 'Open de eerste betrokken datum.' },
        { fr: 'Cliquez sur {{resa.serie.annuler_suite}} ; qui gère les salles a aussi {{resa.serie.confirmer_tout}}.', nl: 'Klik op {{resa.serie.annuler_suite}}; wie de zalen beheert heeft ook {{resa.serie.confirmer_tout}}.' },
      ],
      result: { fr: 'Cette date et les suivantes sont traitées ; les dates passées et celles dont le délai d’annulation est passé restent. Un seul avis est envoyé.', nl: 'Deze datum en de volgende worden verwerkt; de voorbije datums en die waarvan de annuleringstermijn voorbij is blijven. Er wordt één bericht gestuurd.' },
    },
    {
      title: { fr: 'Annuler la réservation d’un autre', nl: 'De reservatie van iemand anders annuleren' }, acces: { permission: 'salles:gerer' },
      when: { fr: 'Quand la salle devient indisponible (travaux, événement de la commune).', nl: 'Wanneer de zaal onbeschikbaar wordt (werken, evenement van de gemeente).' },
      steps: [
        { fr: 'Choisissez {{resa.vue.entite}}, ouvrez la réservation et cliquez sur {{resa.annuler}}.', nl: 'Kies {{resa.vue.entite}}, open de reservatie en klik op {{resa.annuler}}.' },
        { fr: 'Écrivez le motif : le demandeur le lira.', nl: 'Schrijf de reden: de aanvrager zal ze lezen.' },
      ],
      result: { fr: 'Le demandeur reçoit un avis et un courriel.', nl: 'De aanvrager krijgt een bericht en een e-mail.' },
    },
  ],
  // 0.29.0 (étape 24 ; SAL-03, SAL-07, SAL-08). 0.33.0 (« démo », points 2 et 4) : ajustement de la disposition, écran et ordinateur.
  faq: [
    { q: { fr: 'Comment ajuster la disposition de la salle ?', nl: 'Hoe pas ik de opstelling van de zaal aan?' }, a: { fr: 'À la deuxième étape, sous le plan, ouvrez {{ajust.titre}} et dites seulement ce qui change : nombre de tables et de chaises, public au fond, place de l’écran. Ajuster demande aussi l’installation de la salle au service technique. Une disposition fixe, comme le mariage, ne s’ajuste pas.', nl: 'Bij de tweede stap, onder het plan, opent u {{ajust.titre}} en zegt u alleen wat verandert: aantal tafels en stoelen, publiek achteraan, plaats van het scherm. Aanpassen vraagt ook de inrichting van de zaal aan de technische dienst. Een vaste opstelling, zoals het huwelijk, kan niet aangepast worden.' } },
    { q: { fr: 'Qui installe l’écran et l’ordinateur ?', nl: 'Wie installeert het scherm en de computer?' }, a: { fr: 'Le service informatique, jamais les ouvriers. Cochez « Écran et ordinateur (service informatique) » pour que la salle soit préparée en conséquence, et faites aussi votre demande au service informatique : l’application ne la fait pas à votre place.', nl: 'De informaticadienst, nooit de arbeiders. Vink « Scherm en computer (informaticadienst) » aan zodat de zaal erop voorbereid wordt, en doe ook uw aanvraag bij de informaticadienst: de toepassing doet dat niet in uw plaats.' } },
    { q: { fr: 'Comment inviter des collègues ?', nl: 'Hoe nodig ik collega’s uit?' }, a: { fr: 'À la deuxième étape de la réservation, tapez leur nom dans {{resa.champ.participants}}. À la confirmation, chacun reçoit un courriel avec l’invitation pour son agenda ; une annulation la retire. {{resa.agenda}} dans la fiche le fait pour vous.', nl: 'Typ bij de tweede stap van de reservatie hun naam in {{resa.champ.participants}}. Bij de bevestiging krijgt elk een e-mail met de uitnodiging voor zijn agenda; een annulering trekt ze in. {{resa.agenda}} in de fiche doet het voor u.' } },
    { q: { fr: 'Que deviennent les services cochés (installation, nettoyage, matériel, clés) ?', nl: 'Wat gebeurt er met de aangevinkte diensten (opstelling, schoonmaak, materiaal, sleutels)?' }, a: { fr: 'Au plus tôt 14 jours avant, ils deviennent une demande au service technique, avec des tâches avant et après le créneau ; la fiche montre son numéro. Annuler la réservation annule cette demande.', nl: 'Ten vroegste 14 dagen vooraf worden ze een aanvraag aan de technische dienst, met taken vóór en na het tijdslot; de fiche toont haar nummer. De reservatie annuleren annuleert die aanvraag.' } },
    { q: { fr: 'Pourquoi ma réservation est-elle « À valider » ?', nl: 'Waarom is mijn reservatie « Goed te keuren »?' }, a: { fr: 'Cette salle demande l’accord du gestionnaire des réservations. Le créneau vous est gardé en attendant ; vous recevez un avis à sa décision.', nl: 'Deze zaal vraagt het akkoord van de beheerder reservaties. Het tijdslot wordt intussen voor u vastgehouden; u krijgt een bericht bij zijn beslissing.' } },
    { q: { fr: 'Qui voit l’objet de ma réservation ?', nl: 'Wie ziet het onderwerp van mijn reservatie?' }, a: { fr: 'Vous et le gestionnaire des réservations. Les autres voient seulement que la salle est réservée, avec les heures.', nl: 'U en de beheerder reservaties. De anderen zien alleen dat de zaal gereserveerd is, met de uren.' } },
  ],
  seeAlso: ['salles', 'cles'],
  shots: [
    { id: 'reservations-overview', path: '/reservations', marks: [{ sel: '.ant-table' }], caption: { fr: 'Mes réservations', nl: 'Mijn reservaties' } },
    { id: 'reservations-fiche', path: '/reservations', actions: [{ clickSel: '.ant-table-row .ant-btn-link' }, { wait: 1000 }], clip: 'drawer', caption: { fr: 'Fiche d’une réservation', nl: 'Fiche van een reservatie' } },
    { id: 'reservations-a-valider', path: '/reservations', compte: 'gestionnaire_reservations', actions: [{ clickSel: '.vue-a_valider' }, { wait: 1000 }], marks: [{ sel: '.ant-table' }], caption: { fr: 'Réservations à valider', nl: 'Te keuren reservaties' } },
  ],
};
export default topic;
