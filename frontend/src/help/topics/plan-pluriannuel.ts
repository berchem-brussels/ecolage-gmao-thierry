/**
 * Fiche d'aide « Plan pluriannuel » (0.35.0, étape 27, point 6 ; PAT-07 ; module « patrimoine ») : synthèse budgétaire des
 * gros travaux prévus par bâtiment et par année, actions, report, abandon, export pour le budget.
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'plan-pluriannuel', path: '/plan-pluriannuel', group: 'service', titleKey: 'nav.plan_pluriannuel', roles: ['gestionnaire', 'responsable'],
  acces: { permission: 'lieux:gerer', module: 'patrimoine' },
  purpose: {
    fr: 'Pour préparer le budget : les gros travaux prévus dans chaque bâtiment (toiture, chaudière, mise en conformité…), année par année, avec leur coût estimé TVAC et leur priorité. Le tableau de synthèse donne le total de chaque année ; l’export Excel part tel quel au service des finances.',
    nl: 'Om de begroting voor te bereiden: de grote werken gepland in elk gebouw (dak, ketel, conform maken…), jaar per jaar, met hun geraamde kost incl. btw en hun prioriteit. De samenvattingstabel geeft het totaal van elk jaar; de Excel-export gaat zo naar de financiële dienst.',
  },
  layout: [
    { fr: '[[1]] Les filtres : bâtiment, priorité, état, nature ; l’export et l’impression suivent les filtres.', nl: '[[1]] De filters: gebouw, prioriteit, status, soort; de export en de afdruk volgen de filters.' },
    { fr: '[[2]] La synthèse : une ligne par bâtiment, une colonne par année, les totaux en bas.', nl: '[[2]] De samenvatting: één regel per gebouw, één kolom per jaar, de totalen onderaan.' },
  ],
  overviewShot: 'plan-pluriannuel-overview',
  procedures: [
    {
      title: { fr: 'Ajouter une action au plan', nl: 'Een actie aan het plan toevoegen' },
      when: { fr: 'Un contrôle, une visite ou un devis annonce des travaux à prévoir dans les années qui viennent.', nl: 'Een keuring, een bezoek of een offerte kondigt werken aan die de komende jaren moeten worden gepland.' },
      steps: [
        { fr: 'Dans {{nav.plan_pluriannuel}}, cliquez sur {{ppe.ajouter}} (ou depuis la fiche du bâtiment, dans {{nav.patrimoine}}).', nl: 'Klik in {{nav.plan_pluriannuel}} op {{ppe.ajouter}} (of vanuit de fiche van het gebouw, in {{nav.patrimoine}}).' },
        { fr: 'Choisissez le bâtiment et l’année ; donnez le titre, la nature, le coût estimé TVAC (vide s’il n’est pas encore connu) et la priorité ; au besoin, l’équipement visé. Enregistrez.', nl: 'Kies het gebouw en het jaar; geef de titel, de soort, de geraamde kost incl. btw (leeg als hij nog niet gekend is) en de prioriteit; zo nodig de betrokken uitrusting. Sla op.' },
      ],
      result: { fr: 'L’action reçoit une référence (PPE-0001…) et compte dans le total de son année ; sans coût, elle est comptée « à chiffrer ».', nl: 'De actie krijgt een referentie (PPE-0001…) en telt mee in het totaal van haar jaar; zonder kost wordt ze als « te ramen » geteld.' },
    },
    {
      title: { fr: 'Reporter ou abandonner une action', nl: 'Een actie uitstellen of opgeven' },
      when: { fr: 'Le budget ne permet pas les travaux cette année, ou ils ne se feront plus.', nl: 'De begroting laat de werken dit jaar niet toe, of ze zullen niet meer gebeuren.' },
      steps: [
        { fr: 'Pour reporter, cliquez sur {{common.edit}} et choisissez une année plus tardive : l’action passe « Reportée » et l’année prévue au départ reste lue.', nl: 'Om uit te stellen klikt u op {{common.edit}} en kiest u een later jaar: de actie wordt « Uitgesteld » en het oorspronkelijk geplande jaar blijft leesbaar.' },
        { fr: 'Pour abandonner, cliquez sur {{ppe.abandonner}} et donnez le motif.', nl: 'Om op te geven klikt u op {{ppe.abandonner}} en geeft u de reden.' },
      ],
      result: { fr: 'Une action abandonnée sort des totaux et de l’export ; elle se retrouve avec l’état « Abandonnée » et peut être remise en route.', nl: 'Een opgegeven actie verdwijnt uit de totalen en de export; ze wordt teruggevonden met de status « Opgegeven » en kan opnieuw worden opgestart.' },
    },
    {
      title: { fr: 'Envoyer le plan au service des finances', nl: 'Het plan naar de financiële dienst sturen' },
      when: { fr: 'À la préparation du budget ou de la modification budgétaire.', nl: 'Bij de voorbereiding van de begroting of de begrotingswijziging.' },
      steps: [
        { fr: 'Choisissez au besoin un bâtiment, une priorité ou un état.', nl: 'Kies zo nodig een gebouw, een prioriteit of een status.' },
        { fr: 'Cliquez sur {{export.bouton}} puis Excel : une ligne par action, avec le coût estimé en nombre.', nl: 'Klik op {{export.bouton}} en dan Excel: één regel per actie, met de geraamde kost als getal.' },
      ],
      result: { fr: 'Le fichier s’ouvre dans Excel, prêt à être trié et totalisé par année.', nl: 'Het bestand opent in Excel, klaar om per jaar te sorteren en op te tellen.' },
    },
  ],
  faq: [
    { q: { fr: 'Pourquoi les ouvriers ne voient-ils pas le plan ?', nl: 'Waarom zien de arbeiders het plan niet?' }, a: { fr: 'Ce sont des montants budgétaires : seuls le gestionnaire technique et le responsable les lisent.', nl: 'Het zijn begrotingsbedragen: enkel de technisch beheerder en de verantwoordelijke lezen ze.' } },
    { q: { fr: 'Les montants sont-ils TVAC ?', nl: 'Zijn de bedragen incl. btw?' }, a: { fr: 'Oui, en euros entiers : la commune ne récupère pas la TVA, c’est le montant à inscrire au budget.', nl: 'Ja, in gehele euro: de gemeente recupereert de btw niet, het is het bedrag dat in de begroting moet worden ingeschreven.' } },
  ],
  seeAlso: ['patrimoine', 'equipements'],
  shots: [{ id: 'plan-pluriannuel-overview', path: '/plan-pluriannuel', marks: [{ sel: '.ant-space' }, { sel: 'table[aria-label]' }], caption: { fr: 'Plan pluriannuel', nl: 'Meerjarenplan' } }],
};
export default topic;
