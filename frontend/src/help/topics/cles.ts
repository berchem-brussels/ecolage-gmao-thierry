/**
 * Fiche d'aide « Clés et badges » (0.29.0, étape 24, point 3 ; SAL-09 ; module « salles »), pour qui gère les salles.
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'cles', path: '/cles', group: 'service', titleKey: 'nav.cles',
  roles: ['gestionnaire_reservations', 'responsable'],
  acces: { permission: 'salles:gerer', module: 'salles' },
  purpose: {
    fr: 'Savoir qui a quelle clé ou quel badge d’une salle, pour quelle réservation, et quand il doit revenir. Seul le numéro est noté.',
    nl: 'Weten wie welke sleutel of badge van een zaal heeft, voor welke reservatie, en wanneer hij terug moet. Alleen het nummer wordt bijgehouden.',
  },
  layout: [
    { fr: '[[1]] Les vues : remis, en retard, rendus, et l’inventaire des clés et badges ; l’état est écrit.', nl: '[[1]] De weergaven: uitgegeven, te laat, teruggebracht, en de inventaris van sleutels en badges; de status staat er.' },
  ],
  overviewShot: 'cles-overview',
  procedures: [
    {
      title: { fr: 'Inscrire une clé ou un badge', nl: 'Een sleutel of badge registreren' },
      when: { fr: 'Une fois par clé ou badge, avant de pouvoir le remettre.', nl: 'Eén keer per sleutel of badge, voordat u hem kunt uitgeven.' },
      steps: [
        { fr: 'Choisissez {{cles.vue.cles}} puis {{cles.ajouter}}.', nl: 'Kies {{cles.vue.cles}} en dan {{cles.ajouter}}.' },
        { fr: 'Choisissez la salle, le type, tapez le numéro et enregistrez.', nl: 'Kies de zaal, het type, typ het nummer en sla op.' },
      ],
      result: { fr: 'La clé est « Disponible » et sera proposée à la remise.', nl: 'De sleutel is « Beschikbaar » en wordt voorgesteld bij de uitgifte.' },
      errors: [
        { problem: { fr: '« Numéro déjà pris ».', nl: '« Nummer al in gebruik ».' }, solution: { fr: 'Ce numéro existe déjà pour ce type dans votre administration : vérifiez l’inventaire.', nl: 'Dit nummer bestaat al voor dit type in uw bestuur: controleer de inventaris.' } },
      ],
    },
    {
      title: { fr: 'Remettre une clé pour une réservation', nl: 'Een sleutel uitgeven voor een reservatie' },
      when: { fr: 'Quand le demandeur vient chercher la clé (service « Clés » coché à la réservation).', nl: 'Wanneer de aanvrager de sleutel komt halen (dienst « Sleutels » aangevinkt bij de reservatie).' },
      steps: [
        { fr: 'Ouvrez la réservation dans {{nav.reservations}} et cliquez sur {{cles.remettre}}.', nl: 'Open de reservatie in {{nav.reservations}} en klik op {{cles.remettre}}.' },
        { fr: 'Choisissez la clé, la personne et le jour et l’heure du retour.', nl: 'Kies de sleutel, de persoon en de dag en het uur van de teruggave.' },
      ],
      result: { fr: 'La clé est « Remise » ; la fiche de la réservation le montre, au demandeur aussi.', nl: 'De sleutel is « Uitgegeven »; de fiche van de reservatie toont het, ook aan de aanvrager.' },
      shots: ['cles-remise'],
    },
    {
      title: { fr: 'Noter le retour', nl: 'De teruggave noteren' },
      when: { fr: 'Quand la clé revient.', nl: 'Wanneer de sleutel terugkomt.' },
      steps: [
        { fr: 'Dans {{cles.vue.en_cours}} ou {{cles.vue.en_retard}}, cliquez sur {{cles.rendue}} et confirmez.', nl: 'Klik in {{cles.vue.en_cours}} of {{cles.vue.en_retard}} op {{cles.rendue}} en bevestig.' },
      ],
      result: { fr: 'Le retour est noté à l’heure de maintenant ; la clé redevient disponible.', nl: 'De teruggave wordt genoteerd op het huidige uur; de sleutel is weer beschikbaar.' },
    },
  ],
  faq: [
    { q: { fr: 'Que se passe-t-il si la clé n’est pas rendue à temps ?', nl: 'Wat gebeurt er als de sleutel niet op tijd teruggebracht wordt?' }, a: { fr: 'Vous et la personne qui a la clé recevez un avis, une seule fois. La remise apparaît dans {{cles.vue.en_retard}}.', nl: 'U en de persoon die de sleutel heeft krijgen één keer een bericht. De uitgifte verschijnt in {{cles.vue.en_retard}}.' } },
    { q: { fr: 'Pourquoi ne puis-je pas désactiver une clé ?', nl: 'Waarom kan ik een sleutel niet deactiveren?' }, a: { fr: 'Elle est remise : notez d’abord son retour.', nl: 'Ze is uitgegeven: noteer eerst de teruggave.' } },
  ],
  seeAlso: ['reservations', 'salles'],
  shots: [
    { id: 'cles-overview', path: '/cles', compte: 'gestionnaire_reservations', marks: [{ sel: '.ant-segmented' }], caption: { fr: 'Clés et badges', nl: 'Sleutels en badges' } },
    { id: 'cles-remise', path: '/reservations', compte: 'gestionnaire_reservations', actions: [{ clickSel: '.vue-entite' }, { wait: 800 }, { clickSel: '.ant-table-row .ant-btn-link' }, { wait: 800 }, { clickSel: '.resa-remettre-cle' }, { wait: 800 }], clip: 'modal', caption: { fr: 'Remettre une clé', nl: 'Een sleutel uitgeven' } },
  ],
};
export default topic;
