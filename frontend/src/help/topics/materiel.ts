/**
 * Fiche d'aide « Matériel » (0.30.0, étape 25, points 1 et 2 ; MAT-01, MAT-02, MAT-08 ; module « materiel »).
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'materiel', path: '/materiel', group: 'demandeur', titleKey: 'nav.materiel',
  roles: ['agent', 'gestionnaire_reservations', 'responsable'],
  acces: { entite: true, module: 'materiel' },
  purpose: {
    fr: 'Voir le matériel que le service prête (chaises, tables, tonnelles, barrières, podium, sono), savoir ce qui est libre à une date et demander un prêt.',
    nl: 'Het materiaal zien dat de dienst uitleent (stoelen, tafels, tenten, hekken, podium, geluid), weten wat vrij is op een datum en een uitlening aanvragen.',
  },
  layout: [
    { fr: '[[1]] La recherche et la période : choisissez du … au … pour voir la quantité libre de chaque article.', nl: '[[1]] Het zoekveld en de periode: kies van … tot … om de vrije hoeveelheid van elk artikel te zien.' },
    { fr: '[[2]] Le catalogue : photo, nom, quantité en service, lieu de stockage ; cliquez sur un nom pour sa fiche.', nl: '[[2]] De catalogus: foto, naam, hoeveelheid in dienst, opslagplaats; klik op een naam voor de fiche.' },
  ],
  overviewShot: 'materiel-overview',
  procedures: [
    {
      title: { fr: 'Voir ce qui est libre et demander un prêt', nl: 'Zien wat vrij is en een uitlening aanvragen' },
      when: { fr: 'Pour une fête, une réunion, une exposition : avant de compter sur le matériel.', nl: 'Voor een feest, een vergadering, een tentoonstelling: voordat u op het materiaal rekent.' },
      steps: [
        { fr: 'Choisissez la période dans {{mat.periode}} : la colonne {{mat.col.disponible}} apparaît.', nl: 'Kies de periode in {{mat.periode}}: de kolom {{mat.col.disponible}} verschijnt.' },
        { fr: 'Cliquez sur {{pret.nouveau}}, puis suivez les trois étapes : période, matériel, détails.', nl: 'Klik op {{pret.nouveau}} en volg de drie stappen: periode, materiaal, details.' },
      ],
      result: { fr: 'La demande part au gestionnaire des réservations ; vous la suivez dans {{nav.prets}}.', nl: 'De aanvraag gaat naar de beheerder reservaties; u volgt ze in {{nav.prets}}.' },
      errors: [
        { problem: { fr: '« Pas assez de matériel disponible ».', nl: '« Niet genoeg materiaal beschikbaar ».' }, solution: { fr: 'D’autres prêts, ou le temps de préparation et de retour, prennent ce matériel : réduisez la quantité ou changez la période.', nl: 'Andere uitleningen, of de voorbereidings- en terugbrengtijd, nemen dit materiaal in: verminder de hoeveelheid of wijzig de periode.' } },
      ],
      shots: ['materiel-pret'],
    },
    {
      title: { fr: 'Ajouter un article au catalogue', nl: 'Een artikel aan de catalogus toevoegen' },
      when: { fr: 'Quand le service achète du matériel à prêter.', nl: 'Wanneer de dienst materiaal koopt om uit te lenen.' },
      acces: { permission: 'materiel:gerer', module: 'materiel' },
      steps: [
        { fr: 'Cliquez sur {{mat.ajouter}} ; tapez le code et les noms en français et en néerlandais.', nl: 'Klik op {{mat.ajouter}}; typ de code en de namen in het Frans en het Nederlands.' },
        { fr: 'Choisissez le suivi : en quantité (chaises) ou à l’unité (sono, avec les numéros) ; le lieu de stockage ; les heures de préparation et de retour.', nl: 'Kies de opvolging: in hoeveelheid (stoelen) of per eenheid (geluid, met de nummers); de opslagplaats; de voorbereidings- en terugbrenguren.' },
        { fr: 'Enregistrez, puis ajoutez la photo depuis la fiche.', nl: 'Sla op en voeg dan de foto toe vanuit de fiche.' },
      ],
      result: { fr: 'L’article est proposé à tout le monde, avec sa disponibilité.', nl: 'Het artikel wordt aan iedereen voorgesteld, met zijn beschikbaarheid.' },
    },
    {
      title: { fr: 'Mettre du matériel hors service', nl: 'Materiaal buiten dienst stellen' },
      when: { fr: 'Du matériel est cassé ou à réparer.', nl: 'Materiaal is kapot of moet hersteld worden.' },
      acces: { permission: 'materiel:gerer', module: 'materiel' },
      steps: [
        { fr: 'Ouvrez l’article et cliquez sur {{mat.hs.mettre}}.', nl: 'Open het artikel en klik op {{mat.hs.mettre}}.' },
        { fr: 'Dites combien (ou quelle unité), ce qui ne va pas et, de préférence, la demande d’intervention de réparation.', nl: 'Zeg hoeveel (of welke eenheid), wat er mis is en, bij voorkeur, de herstelaanvraag.' },
      ],
      result: { fr: 'Ce matériel n’est plus disponible ; il revient tout seul quand la demande liée est « Travaux terminés » ou « Clôturée », ou par {{mat.hs.remettre}}.', nl: 'Dit materiaal is niet meer beschikbaar; het komt vanzelf terug wanneer de gekoppelde aanvraag « Werken beëindigd » of « Afgesloten » is, of via {{mat.hs.remettre}}.' },
      errors: [
        { problem: { fr: '« Un prêt déjà accordé manquerait de ce matériel ».', nl: '« Een reeds toegestane uitlening zou dit materiaal tekortkomen ».' }, solution: { fr: 'Réduisez la quantité, ou revoyez d’abord ce prêt dans {{nav.prets}}.', nl: 'Verminder de hoeveelheid, of herzie eerst die uitlening in {{nav.prets}}.' } },
      ],
      shots: ['materiel-fiche'],
    },
  ],
  faq: [
    { q: { fr: 'Pourquoi un article est-il « pris » alors que personne ne l’utilise ce jour-là ?', nl: 'Waarom is een artikel « bezet » terwijl niemand het die dag gebruikt?' }, a: { fr: 'Le temps de préparation avant un prêt et le temps de retour après comptent aussi : le matériel est chargé, livré, rangé.', nl: 'De voorbereidingstijd vóór een uitlening en de terugbrengtijd erna tellen ook mee: het materiaal wordt geladen, geleverd, opgeborgen.' } },
    { q: { fr: 'Puis-je commander du matériel avec une salle ?', nl: 'Kan ik materiaal bestellen bij een zaal?' }, a: { fr: 'Oui : à la dernière étape d’une réservation de salle, indiquez les quantités ; le matériel est livré à la salle.', nl: 'Ja: geef in de laatste stap van een zaalreservatie de hoeveelheden op; het materiaal wordt aan de zaal geleverd.' } },
  ],
  seeAlso: ['prets', 'reservations'],
  shots: [
    { id: 'materiel-overview', path: '/materiel', marks: [{ sel: '.mat-periode-bloc' }, { sel: '.ant-table' }], caption: { fr: 'Le matériel prêtable', nl: 'Het uitleenbare materiaal' } },
    { id: 'materiel-fiche', path: '/materiel', actions: [{ fill: { sel: '.ant-input-search input', value: 'chaise' } }, { wait: 900 }, { clickSel: '.ant-table-row .ant-btn-link' }, { wait: 900 }], clip: 'drawer', caption: { fr: 'La fiche d’un article', nl: 'De fiche van een artikel' } },
    { id: 'materiel-pret', path: '/materiel', actions: [{ clickSel: '.mat-demander' }, { wait: 800 }], clip: 'drawer', caption: { fr: 'Demander un prêt', nl: 'Een uitlening aanvragen' } },
  ],
};
export default topic;
