/**
 * Fiche d'aide « Compteurs » (0.37.0, étape 31, point 4 ; CPT-01 à CPT-04 ; module « compteurs ») : relever, corriger,
 * remplacer, lire les consommations.
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'compteurs', path: '/compteurs', group: 'service', titleKey: 'nav.compteurs', roles: ['ouvrier', 'chef_equipe', 'gestionnaire', 'responsable'],
  acces: { permission: 'compteurs:relever', module: 'compteurs' },
  purpose: {
    fr: 'Pour noter les index des compteurs d’énergie, d’eau et d’heures, sur ordinateur ou sur téléphone. Le service y suit les consommations, et un entretien peut se déclencher quand une machine a assez tourné.',
    nl: 'Om de standen van energie-, water- en urenmeters te noteren, op de computer of op de telefoon. De dienst volgt er het verbruik op, en een onderhoud kan starten als een machine genoeg gedraaid heeft.',
  },
  layout: [
    { fr: '[[1]] Les filtres : cherchez par nom, référence, code EAN ou bâtiment.', nl: '[[1]] De filters: zoek op naam, referentie, EAN-code of gebouw.' },
    { fr: '[[2]] La liste, avec le dernier index de chaque compteur et son bouton {{cpt.relever}}.', nl: '[[2]] De lijst, met de laatste stand van elke meter en de knop {{cpt.relever}}.' },
  ],
  overviewShot: 'compteurs-overview',
  procedures: [
    {
      title: { fr: 'Relever un compteur', nl: 'Een meter opnemen' },
      when: { fr: 'Vous êtes devant le compteur.', nl: 'U staat voor de meter.' },
      steps: [
        { fr: 'Cherchez le compteur et cliquez sur {{cpt.relever}}.', nl: 'Zoek de meter en klik op {{cpt.relever}}.' },
        { fr: 'Comparez avec l’index précédent, affiché en haut, puis tapez l’index lu.', nl: 'Vergelijk met de vorige stand, die bovenaan staat, en typ de afgelezen stand.' },
        { fr: 'Cliquez sur {{cpt.relever.bouton}}. Si la consommation est bien plus forte que d’habitude, relisez le compteur, puis cochez {{cpt.anormal.confirmer}}.', nl: 'Klik op {{cpt.relever.bouton}}. Is het verbruik veel hoger dan gewoonlijk, lees de meter dan opnieuw af en vink {{cpt.anormal.confirmer}} aan.' },
      ],
      result: { fr: 'Le relevé est enregistré. Si un entretien est dû, sa fiche est créée et l’écran donne son numéro.', nl: 'De stand is geregistreerd. Is er een onderhoud nodig, dan wordt de fiche aangemaakt en toont het scherm haar nummer.' },
    },
    {
      title: { fr: 'Corriger un relevé faux', nl: 'Een foute stand verbeteren' },
      when: { fr: 'Un index a été mal lu ou mal tapé. Le gestionnaire ou le responsable le corrige.', nl: 'Een stand is verkeerd afgelezen of getypt. De beheerder of de verantwoordelijke verbetert hem.' },
      steps: [
        { fr: 'Ouvrez le compteur et cliquez sur {{cpt.annuler.court}} en face du relevé.', nl: 'Open de meter en klik op {{cpt.annuler.court}} naast de stand.' },
        { fr: 'Écrivez le motif, puis enregistrez le bon index avec {{cpt.relever}}, à la même date.', nl: 'Schrijf de reden en registreer daarna de juiste stand met {{cpt.relever}}, op dezelfde datum.' },
      ],
      result: { fr: 'Les consommations se recalculent ; le relevé annulé reste lisible. Si une fiche d’entretien avait été créée à tort, annulez-la aussi.', nl: 'Het verbruik wordt herberekend; de geannuleerde stand blijft leesbaar. Is er ten onrechte een onderhoudsfiche aangemaakt, annuleer die dan ook.' },
    },
    {
      title: { fr: 'Noter un compteur remplacé', nl: 'Een vervangen meter noteren' },
      when: { fr: 'Le compteur a été changé ou remis à zéro.', nl: 'De meter is vervangen of op nul gezet.' },
      steps: [
        { fr: 'Ouvrez le compteur et cliquez sur {{cpt.remplacer}}.', nl: 'Open de meter en klik op {{cpt.remplacer}}.' },
        { fr: 'Donnez le dernier index de l’ancien et le premier du nouveau : ils sont sur le bon du technicien.', nl: 'Geef de laatste stand van de oude en de eerste van de nieuwe meter: ze staan op de bon van de technicus.' },
      ],
      result: { fr: 'La consommation continue sans trou, et les entretiens gardent leur compte d’heures.', nl: 'Het verbruik loopt zonder gat door en het onderhoud behoudt zijn urentelling.' },
    },
    {
      title: { fr: 'Comparer la consommation avec l’an dernier', nl: 'Het verbruik met vorig jaar vergelijken' },
      when: { fr: 'Vous préparez un bilan ou vous cherchez une fuite.', nl: 'U maakt een balans of zoekt een lek.' },
      steps: [
        { fr: 'Ouvrez l’onglet {{cpt.onglet.consommations}} et choisissez l’année et le bâtiment.', nl: 'Open het tabblad {{cpt.onglet.consommations}} en kies het jaar en het gebouw.' },
        { fr: 'Lisez l’écart sous le titre : il ne compte que les mois relevés en entier les deux années. Un mois marqué « {{cpt.incomplet}} » n’est pas une baisse.', nl: 'Lees het verschil onder de titel: het telt enkel de maanden die in beide jaren volledig zijn opgenomen. Een maand met « {{cpt.incomplet}} » is geen daling.' },
        { fr: 'Cliquez sur {{export.bouton}} pour avoir les mêmes nombres dans Excel, compteur par compteur.', nl: 'Klik op {{export.bouton}} om dezelfde cijfers in Excel te krijgen, meter per meter.' },
      ],
      result: { fr: 'Vous savez quel bâtiment et quel compteur ont changé.', nl: 'U weet welk gebouw en welke meter veranderd zijn.' },
    },
  ],
  faq: [
    { q: { fr: 'Comment l’application connaît-elle la consommation d’un mois sans relevé le premier jour ?', nl: 'Hoe kent de toepassing het verbruik van een maand zonder opname op de eerste dag?' }, a: { fr: 'Elle répartit la consommation entre deux relevés, à parts égales par jour. Un relevé par mois donne un résultat proche de la réalité.', nl: 'Ze verdeelt het verbruik tussen twee opnames, gelijk per dag. Eén opname per maand geeft een resultaat dat dicht bij de werkelijkheid ligt.' } },
    { q: { fr: 'Pourquoi un compteur ne compte-t-il pas dans le total du bâtiment ?', nl: 'Waarom telt een meter niet mee in het totaal van het gebouw?' }, a: { fr: 'C’est un sous-compteur : le compteur général compte déjà la même consommation. Le réglage « {{cpt.principal}} » se change dans sa fiche.', nl: 'Het is een tussenmeter: de hoofdmeter telt hetzelfde verbruik al. De instelling « {{cpt.principal}} » wijzigt u in de fiche.' } },
  ],
  seeAlso: ['preventif', 'patrimoine'],
  shots: [{ id: 'compteurs-overview', path: '/compteurs', marks: [{ sel: '.ant-input-search' }, { sel: '.ant-table-wrapper' }], caption: { fr: 'Compteurs', nl: 'Meters' } }],
};
export default topic;
