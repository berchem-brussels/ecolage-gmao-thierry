/**
 * Fiche d'aide « Préventif » (0.36.0, étapes 28 et 29 ; PRE-01 à PRE-06 ; module « preventif ») : plans d'entretien qui
 * reviennent à date fixe, fiche générée avant l'échéance, liste de contrôle, suspension et annulation.
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'preventif', path: '/preventif', group: 'service', titleKey: 'nav.preventif', roles: ['gestionnaire', 'responsable'],
  acces: { permission: 'demandes:traiter', module: 'preventif' },
  purpose: {
    fr: 'Pour ne plus oublier les entretiens qui reviennent : chaudière une fois par an, extincteurs tous les six mois, éclairage de secours… Chaque plan crée tout seul sa fiche d’intervention quelques jours avant l’échéance, avec les consignes et la liste de contrôle que l’ouvrier coche sur son téléphone.',
    nl: 'Om de terugkerende onderhoudsbeurten niet meer te vergeten: ketel één keer per jaar, brandblussers om de zes maanden, noodverlichting… Elk plan maakt vanzelf zijn interventiefiche aan enkele dagen voor de vervaldag, met de instructies en de controlelijst die de arbeider op zijn telefoon afvinkt.',
  },
  layout: [
    { fr: '[[1]] Les filtres : bâtiment, état ; l’export et l’impression suivent les filtres.', nl: '[[1]] De filters: gebouw, status; de export en de afdruk volgen de filters.' },
    { fr: '[[2]] La liste, par échéance : sous la date, le jour où la fiche sera créée.', nl: '[[2]] De lijst, per vervaldag: onder de datum, de dag waarop de fiche wordt aangemaakt.' },
  ],
  overviewShot: 'preventif-overview',
  procedures: [
    {
      title: { fr: 'Créer un plan préventif', nl: 'Een preventief plan aanmaken' },
      when: { fr: 'Un entretien doit revenir à date fixe : chaudière, extincteurs, éclairage de secours…', nl: 'Een onderhoud moet op vaste data terugkomen: ketel, brandblussers, noodverlichting…' },
      steps: [
        { fr: 'Dans {{nav.preventif}}, cliquez sur {{prev.nouveau}} (ou, sur la fiche d’un équipement, sur {{prev.creer_pour_equipement}}).', nl: 'Klik in {{nav.preventif}} op {{prev.nouveau}} (of, op de fiche van een uitrusting, op {{prev.creer_pour_equipement}}).' },
        { fr: '{{prev.etape.quoi}} : le titre, la catégorie, et si vous voulez la liste de contrôle que l’ouvrier cochera.', nl: '{{prev.etape.quoi}}: de titel, de categorie, en desgewenst de controlelijst die de arbeider zal afvinken.' },
        { fr: '{{prev.etape.ou}} : l’équipement, ou un bâtiment, un niveau ou un local.', nl: '{{prev.etape.ou}}: de uitrusting, of een gebouw, een verdieping of een lokaal.' },
        { fr: '{{prev.etape.quand}} : la fréquence et la première échéance ; la phrase sous les champs dit quand la fiche sera créée.', nl: '{{prev.etape.quand}}: de frequentie en de eerste vervaldag; de zin onder de velden zegt wanneer de fiche aangemaakt wordt.' },
        { fr: '{{prev.etape.qui}} : un corps de métier de l’équipe ou une entreprise extérieure ; relisez le {{prev.etape.recap}}, puis {{prev.assistant.creer}}.', nl: '{{prev.etape.qui}}: een vakgebied van de ploeg of een externe firma; lees het {{prev.etape.recap}} na en klik op {{prev.assistant.creer}}.' },
      ],
      result: { fr: 'Le plan apparaît dans la liste ; sa fiche sera créée toute seule le jour dit. {{prev.modifier}} rouvre les mêmes étapes, sauf le lieu.', nl: 'Het plan verschijnt in de lijst; zijn fiche wordt vanzelf aangemaakt op de vermelde dag. {{prev.modifier}} opent dezelfde stappen opnieuw, behalve de plaats.' },
    },
    {
      title: { fr: 'Lire un plan et sa liste de contrôle', nl: 'Een plan en zijn controlelijst lezen' },
      when: { fr: 'Vous voulez savoir ce qui sera fait, où, quand et par qui.', nl: 'U wilt weten wat er gedaan wordt, waar, wanneer en door wie.' },
      steps: [
        { fr: 'Dans {{nav.preventif}}, cliquez sur l’œil {{prev.voir}} au bout de la ligne.', nl: 'Klik in {{nav.preventif}} op het oog {{prev.voir}} aan het einde van de regel.' },
        { fr: 'La fiche donne le quoi, le où, le quand et le qui, puis les points de la liste de contrôle.', nl: 'De fiche geeft het wat, het waar, het wanneer en het wie, en daarna de punten van de controlelijst.' },
      ],
      result: { fr: 'Vous lisez le plan sans rien changer.', nl: 'U leest het plan zonder iets te wijzigen.' },
    },
    {
      title: { fr: 'Créer une fiche sans attendre', nl: 'Een fiche aanmaken zonder te wachten' },
      when: { fr: 'L’entretien doit être avancé, ou vous voulez voir tout de suite les fiches dont le jour est venu.', nl: 'Het onderhoud moet vervroegd worden, of u wilt meteen de fiches zien waarvan de dag gekomen is.' },
      steps: [
        { fr: 'Pour un plan : ouvrez-le et cliquez sur {{prev.creer_maintenant}}. La fiche de sa prochaine échéance est créée, même en avance.', nl: 'Voor één plan: open het en klik op {{prev.creer_maintenant}}. De fiche van zijn volgende vervaldag wordt aangemaakt, ook vooraf.' },
        { fr: 'Pour tous les plans : cliquez sur {{prev.lancer}} au-dessus de la liste. Seuls les plans dont le jour de génération est venu reçoivent leur fiche ; l’application le fait d’elle-même toutes les quinze minutes.', nl: 'Voor alle plannen: klik op {{prev.lancer}} boven de lijst. Alleen de plannen waarvan de aanmaakdatum gekomen is, krijgen hun fiche; de toepassing doet dit zelf om het kwartier.' },
      ],
      result: { fr: 'La fiche est « Qualifiée », avec sa tâche et la liste de contrôle ; elle attend dans les tâches non planifiées du {{nav.planning}}. La fiche du plan montre la {{prev.derniere}}.', nl: 'De fiche is « Gekwalificeerd », met haar taak en de controlelijst; ze wacht bij de niet-geplande taken van de {{nav.planning}}. De fiche van het plan toont de {{prev.derniere}}.' },
    },
    {
      title: { fr: 'Suspendre, reprendre ou annuler un plan', nl: 'Een plan opschorten, hervatten of annuleren' },
      when: { fr: 'Le bâtiment est fermé pour travaux, ou l’équipement n’existe plus.', nl: 'Het gebouw is gesloten wegens werken, of de uitrusting bestaat niet meer.' },
      steps: [
        { fr: 'Ouvrez le plan, puis cliquez sur {{prev.suspendre}} : aucune fiche n’est générée tant qu’il est suspendu ; {{prev.reprendre}} le relance.', nl: 'Open het plan en klik op {{prev.suspendre}}: er wordt geen fiche aangemaakt zolang het opgeschort is; {{prev.reprendre}} start het opnieuw.' },
        { fr: 'Pour l’arrêter pour de bon, cliquez sur {{prev.annuler}} et donnez le motif.', nl: 'Om het definitief te stoppen, klikt u op {{prev.annuler}} en geeft u de reden.' },
      ],
      result: { fr: 'Un plan annulé reste lisible avec l’état « Annulé » ; {{prev.remettre}} le relance. Les fiches déjà créées suivent leur cours.', nl: 'Een geannuleerd plan blijft leesbaar met de status « Geannuleerd »; {{prev.remettre}} start het opnieuw. De reeds aangemaakte fiches lopen verder.' },
    },
  ],
  faq: [
    { q: { fr: 'Et si le serveur a été arrêté plusieurs mois ?', nl: 'En als de server maanden stilgelegen heeft?' }, a: { fr: 'Une seule fiche est créée pour les échéances manquées, puis le plan passe à la première échéance à venir.', nl: 'Er wordt één fiche aangemaakt voor de gemiste vervaldagen; daarna gaat het plan naar de eerstvolgende vervaldag.' } },
    { q: { fr: 'Quand la fiche est-elle créée ?', nl: 'Wanneer wordt de fiche aangemaakt?' }, a: { fr: 'Quelques jours avant l’échéance, 14 par défaut : la date est écrite sous l’échéance dans la liste.', nl: 'Enkele dagen voor de vervaldag, standaard 14: de datum staat onder de vervaldag in de lijst.' } },
    { q: { fr: 'Et un entretien toutes les 500 heures de fonctionnement ?', nl: 'En een onderhoud om de 500 bedrijfsuren?' }, a: { fr: 'Le déclenchement par compteur arrive avec les compteurs. En attendant, choisissez une fréquence en jours, semaines, mois ou années.', nl: 'De activering via een teller komt met de tellers. Kies intussen een frequentie in dagen, weken, maanden of jaren.' } },
  ],
  seeAlso: ['planning', 'equipements'],
  shots: [{ id: 'preventif-overview', path: '/preventif', marks: [{ sel: '.ant-space' }, { sel: '.ant-table' }], caption: { fr: 'Préventif', nl: 'Preventief' } }],
};
export default topic;
