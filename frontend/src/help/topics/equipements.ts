/**
 * Fiche d'aide « Équipements » (0.35.0, étape 27, point 1 ; REF-05 ; module « patrimoine ») : équipements en arbre
 * rangés sur les bâtiments, niveaux et locaux, sous-équipements, garantie, fournisseur, photo.
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'equipements', path: '/equipements', group: 'service', titleKey: 'nav.equipements', roles: ['gestionnaire', 'responsable', 'agent'],
  acces: { module: 'patrimoine', permission: 'lieux:lire' },
  purpose: {
    fr: "Les équipements techniques de l'entité active (chaudières, ascenseurs, groupes de ventilation, tableaux électriques…), chacun rangé sur un bâtiment, un niveau ou un local, avec ses sous-équipements (le brûleur d'une chaudière), sa marque, son modèle, son numéro de série, sa garantie et son fournisseur. Tout agent le consulte ; le gestionnaire technique et le responsable le tiennent à jour.",
    nl: 'De technische uitrustingen van de actieve entiteit (ketels, liften, ventilatiegroepen, elektriciteitsborden…), elk op een gebouw, een verdieping of een lokaal, met hun onderdelen (de brander van een ketel), hun merk, model, serienummer, waarborg en leverancier. Elke medewerker raadpleegt ze; de technisch beheerder en de verantwoordelijke houden ze bij.',
  },
  layout: [
    { fr: '[[1]] La recherche (code, nom, marque, modèle, numéro de série, lieu) et les filtres : bâtiment, catégorie, statut.', nl: '[[1]] Het zoekveld (code, naam, merk, model, serienummer, plaats) en de filters: gebouw, categorie, status.' },
    { fr: '[[2]] La liste en arbre : un équipement et, en dessous, ses sous-équipements ; un clic sur un nom ouvre sa fiche.', nl: '[[2]] De lijst als boom: een uitrusting en daaronder haar onderdelen; een klik op een naam opent de fiche.' },
  ],
  overviewShot: 'equipements-overview',
  procedures: [
    {
      title: { fr: 'Ajouter un équipement', nl: 'Een uitrusting toevoegen' },
      when: { fr: 'Quand une installation technique est posée, ou pour décrire celles qui existent déjà.', nl: 'Wanneer een technische installatie geplaatst wordt, of om de bestaande te beschrijven.' },
      acces: { permission: 'lieux:gerer', module: 'patrimoine' },
      steps: [
        { fr: 'Cliquez sur {{equip.ajouter}}.', nl: 'Klik op {{equip.ajouter}}.' },
        { fr: 'Tapez le code et les noms en français et en néerlandais, puis choisissez le lieu : un bâtiment, un niveau ou un local (jamais un site).', nl: 'Typ de code en de namen in het Frans en het Nederlands en kies dan de plaats: een gebouw, een verdieping of een lokaal (nooit een site).' },
        { fr: 'Choisissez la catégorie et la criticité ; sous {{common.more}}, la marque, le modèle, le numéro de série, les dates de mise en service et de fin de garantie, le fournisseur.', nl: 'Kies de categorie en de kriticiteit; onder {{common.more}}, het merk, het model, het serienummer, de datums van ingebruikname en einde van de waarborg, de leverancier.' },
        { fr: 'Enregistrez, puis ajoutez la photo depuis la fiche.', nl: 'Sla op en voeg dan de foto toe vanuit de fiche.' },
      ],
      result: { fr: "L'équipement apparaît dans la liste, sous son lieu, et dans la recherche de l'en-tête.", nl: 'De uitrusting verschijnt in de lijst, onder haar plaats, en in de zoekfunctie bovenaan.' },
      errors: [
        { problem: { fr: '« Un équipement de cette entité a déjà ce code ».', nl: '« Een uitrusting van deze entiteit heeft deze code al ».' }, solution: { fr: 'Choisissez un autre code, par exemple en ajoutant un numéro (CH-02).', nl: 'Kies een andere code, bijvoorbeeld met een nummer erbij (CH-02).' } },
        { problem: { fr: '« Un équipement se range sur un bâtiment, un niveau ou un local ».', nl: '« Een uitrusting hoort bij een gebouw, een verdieping of een lokaal ».' }, solution: { fr: 'Choisissez le bâtiment ou le local où se trouve l’équipement ; créez-le d’abord dans {{nav.patrimoine}} s’il manque.', nl: 'Kies het gebouw of het lokaal waar de uitrusting staat; maak het eerst aan in {{nav.patrimoine}} als het ontbreekt.' } },
      ],
    },
    {
      title: { fr: 'Ajouter un sous-équipement', nl: 'Een onderdeel toevoegen' },
      when: { fr: 'Pour suivre une partie d’un équipement à part : le brûleur d’une chaudière, le moteur d’un ascenseur.', nl: 'Om een deel van een uitrusting apart op te volgen: de brander van een ketel, de motor van een lift.' },
      acces: { permission: 'lieux:gerer', module: 'patrimoine' },
      steps: [
        { fr: 'Ouvrez la fiche de l’équipement principal et cliquez sur {{equip.ajouter.sous}}.', nl: 'Open de fiche van de hoofduitrusting en klik op {{equip.ajouter.sous}}.' },
        { fr: 'Remplissez le code et les noms ; le lieu est celui de l’équipement principal.', nl: 'Vul de code en de namen in; de plaats is die van de hoofduitrusting.' },
      ],
      result: { fr: 'Le sous-équipement se range sous son équipement ; s’il est déplacé, ses sous-équipements le suivent. Trois niveaux au plus : équipement, sous-équipement, pièce.', nl: 'Het onderdeel staat onder zijn uitrusting; wordt die verplaatst, dan volgen haar onderdelen. Hoogstens drie niveaus: uitrusting, onderdeel, stuk.' },
    },
    {
      title: { fr: 'Retirer un équipement démonté', nl: 'Een gedemonteerde uitrusting weghalen' },
      when: { fr: 'L’équipement est enlevé ou remplacé : il ne doit plus être proposé.', nl: 'De uitrusting is weggehaald of vervangen: ze mag niet meer voorgesteld worden.' },
      acces: { permission: 'lieux:gerer', module: 'patrimoine' },
      steps: [
        { fr: 'En mode Complet, ouvrez sa fiche, écrivez le motif sous {{equip.desactiver}} et confirmez.', nl: 'Open in de volledige modus de fiche, schrijf de reden onder {{equip.desactiver}} en bevestig.' },
      ],
      result: { fr: 'L’équipement n’est plus proposé ; rien n’est effacé et il peut être réactivé. Un équipement qui a encore des sous-équipements actifs ne se retire pas.', nl: 'De uitrusting wordt niet meer voorgesteld; niets wordt gewist en ze kan opnieuw geactiveerd worden. Een uitrusting met nog actieve onderdelen kan niet weggehaald worden.' },
    },
  ],
  faq: [
    { q: { fr: 'Comment ouvrir la fiche depuis l’appareil lui-même ?', nl: 'Hoe open ik de fiche vanaf het toestel zelf?' }, a: { fr: 'Scannez son étiquette QR avec l’appareil photo du téléphone (service technique). {{qr.etiquette}}, sur la fiche, l’imprime pour qui gère les lieux.', nl: 'Scan het QR-etiket met de camera van de telefoon (technische dienst). {{qr.etiquette}}, op de fiche, drukt het af voor wie de plaatsen beheert.' } },
    { q: { fr: 'Où voir tout ce qui a été fait sur une chaudière ?', nl: 'Waar zie ik alles wat aan een ketel gedaan werd?' }, a: { fr: 'Dans sa fiche, ouvrez « Historique » (service technique) : les demandes et les tâches de l’équipement et de ses sous-équipements, de la plus récente à la plus ancienne, avec un export. Le même historique existe pour un lieu, depuis le Patrimoine (« Voir l’historique »). Pour que l’historique se remplisse, le demandeur ou le gestionnaire choisit l’équipement dans la demande.', nl: 'Open in de fiche « Geschiedenis » (technische dienst): de aanvragen en taken van de uitrusting en haar onderdelen, van recent naar oud, met een export. Dezelfde geschiedenis bestaat voor een plaats, vanuit Patrimonium (« De geschiedenis bekijken »). Opdat de geschiedenis zich vult, kiest de aanvrager of de beheerder de uitrusting in de aanvraag.' }, acces: { permission: 'demandes:entite' } },
    { q: { fr: 'Pourquoi ne puis-je plus désactiver un local ?', nl: 'Waarom kan ik een lokaal niet meer deactiveren?' }, a: { fr: 'Un lieu qui porte encore un équipement actif ne se désactive pas : déplacez ou retirez d’abord ses équipements.', nl: 'Een plaats met nog een actieve uitrusting kan niet gedeactiveerd worden: verplaats of verwijder eerst haar uitrustingen.' } },
    { q: { fr: 'Que veut dire « Sous garantie » ?', nl: 'Wat betekent « Onder waarborg »?' }, a: { fr: 'La date de fin de garantie n’est pas encore passée : avant de réparer, appelez d’abord le fournisseur.', nl: 'De einddatum van de waarborg is nog niet voorbij: bel vóór een herstelling eerst de leverancier.' } },
  ],
  seeAlso: ['patrimoine', 'listes'],
  shots: [{ id: 'equipements-overview', path: '/equipements', marks: [{ sel: '.ant-input-search' }, { sel: '.ant-table' }], caption: { fr: 'Équipements', nl: 'Uitrustingen' } }],
};
export default topic;
