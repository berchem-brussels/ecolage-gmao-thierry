/** Fiche d'aide « Importer » (0.38.0, étape 32 ; IMP-01, IMP-02) : préparer un fichier, le simuler, l'importer, corriger les refus. */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'imports', path: '/imports', group: 'service', titleKey: 'nav.imports', roles: ['gestionnaire', 'responsable', 'gestionnaire_reservations', 'admin'],
  acces: { ou: [{ admin: true }, { permission: 'imports:utiliser' }] },
  purpose: {
    fr: 'Pour remplir une liste d’un coup depuis un fichier Excel ou CSV, au lieu de tout encoder à la main. Vous voyez les listes que vos droits vous permettent de gérer : lieux, équipements, salles, matériel, prestataires, compteurs et relevés, contrôles, plans préventifs, équipes ; pour l’administrateur, les services et le rattachement des agents.',
    nl: 'Om een lijst in één keer te vullen vanuit een Excel- of CSV-bestand, in plaats van alles met de hand in te voeren. U ziet de lijsten die u volgens uw rechten beheert: plaatsen, uitrustingen, zalen, materiaal, aannemers, meters en meterstanden, keuringen, preventieve plannen, ploegen; voor de beheerder de diensten en de koppeling van de medewerkers.',
  },
  layout: [
    { fr: '[[1]] Les trois étapes : le fichier, les colonnes, le résultat.', nl: '[[1]] De drie stappen: het bestand, de kolommen, het resultaat.' },
    { fr: '[[2]] La liste à remplir, le modèle à télécharger et le bouton {{imp.fichier}}.', nl: '[[2]] De te vullen lijst, het te downloaden model en de knop {{imp.fichier}}.' },
  ],
  overviewShot: 'imports-overview',
  procedures: [
    {
      title: { fr: 'Importer une liste', nl: 'Een lijst importeren' },
      when: { fr: 'Vous avez une liste dans Excel : lieux, équipements, salles, compteurs…', nl: 'U hebt een lijst in Excel: plaatsen, uitrustingen, zalen, meters…' },
      steps: [
        { fr: 'Choisissez la liste, puis cliquez sur {{imp.fichier}}. Sans fichier prêt, commencez par {{imp.modele}}.', nl: 'Kies de lijst en klik op {{imp.fichier}}. Hebt u nog geen bestand, begin dan met {{imp.modele}}.' },
        { fr: 'Vérifiez la colonne choisie pour chaque champ. Les champs marqués * sont obligatoires ; {{imp.sivide}} donne la même valeur à toutes les cases vides.', nl: 'Controleer de gekozen kolom voor elk veld. De velden met * zijn verplicht; {{imp.sivide}} geeft alle lege cellen dezelfde waarde.' },
        { fr: 'Cliquez sur {{imp.simuler}} et lisez le résultat : rien n’est encore enregistré.', nl: 'Klik op {{imp.simuler}} en lees het resultaat: er is nog niets bewaard.' },
        { fr: 'Cliquez sur {{imp.importer}}.', nl: 'Klik op {{imp.importer}}.' },
      ],
      result: { fr: 'Les lignes « {{imp.etat.acreer}} » sont créées. Celles « {{imp.etat.present}} » restent comme elles étaient.', nl: 'De regels « {{imp.etat.acreer}} » zijn aangemaakt. Die met « {{imp.etat.present}} » blijven zoals ze waren.' },
      errors: [
        { problem: { fr: 'Le fichier est refusé dès le début.', nl: 'Het bestand wordt meteen geweigerd.' }, solution: { fr: 'Ouvrez-le dans Excel et enregistrez-le en « Classeur Excel (.xlsx) », sans mot de passe ni macro.', nl: 'Open het in Excel en sla het op als « Excel-werkmap (.xlsx) », zonder wachtwoord of macro.' } },
      ],
    },
    {
      title: { fr: 'Corriger les lignes refusées', nl: 'De geweigerde regels verbeteren' },
      when: { fr: 'Le résultat montre des lignes « Refusée ».', nl: 'Het resultaat toont regels « Geweigerd ».' },
      steps: [
        { fr: 'Lisez la colonne {{imp.message}} : elle dit quoi changer. Le numéro est celui de la ligne dans votre fichier.', nl: 'Lees de kolom {{imp.message}}: ze zegt wat u moet wijzigen. Het nummer is dat van de regel in uw bestand.' },
        { fr: 'Corrigez votre fichier, ou cliquez sur {{imp.rapport}} pour travailler avec la liste des refus.', nl: 'Verbeter uw bestand, of klik op {{imp.rapport}} om met de lijst van weigeringen te werken.' },
        { fr: 'Importez le fichier entier de nouveau.', nl: 'Importeer het volledige bestand opnieuw.' },
      ],
      result: { fr: 'Seules les lignes corrigées sont créées, sans doublon.', nl: 'Enkel de verbeterde regels worden aangemaakt, zonder dubbels.' },
    },
  ],
  faq: [
    { q: { fr: 'Puis-je importer deux fois le même fichier ?', nl: 'Mag ik hetzelfde bestand twee keer importeren?' }, a: { fr: 'Oui. Une ligne se reconnaît à son code ou, sans code, à ce qui la rend unique : le nom au même endroit pour un lieu, un compteur ou un plan, le local pour une salle, le jour pour un relevé. Elle n’est pas créée une seconde fois. Un lieu sans code que vous avez renommé ou déplacé depuis dans l’application, lui, serait recréé.', nl: 'Ja. Een regel wordt herkend aan zijn code of, zonder code, aan wat hem uniek maakt: de naam op dezelfde plek voor een plaats, een meter of een plan, het lokaal voor een zaal, de dag voor een meterstand. Hij wordt geen tweede keer aangemaakt. Een plaats zonder code die u intussen in de toepassing hernoemd of verplaatst hebt, zou wel opnieuw aangemaakt worden.' } },
    { q: { fr: 'L’import corrige-t-il ce qui est déjà dans l’application ?', nl: 'Verbetert de import wat al in de toepassing staat?' }, a: { fr: 'Non, il ne modifie jamais rien. Corrigez la fiche à l’écran.', nl: 'Nee, hij wijzigt nooit iets. Verbeter de fiche op het scherm.' } },
    { q: { fr: 'Comment dire dans quel bâtiment se trouve un local ?', nl: 'Hoe zeg ik in welk gebouw een lokaal ligt?' }, a: { fr: 'Dans la colonne « Dans », écrivez le code ou le nom du lieu qui le contient. Si plusieurs lieux ont ce nom, écrivez le chemin : « Maison communale > Rez-de-chaussée ». L’ordre des lignes n’a pas d’importance.', nl: 'Schrijf in de kolom « In » de code of de naam van de plaats waarin het ligt. Hebben meerdere plaatsen die naam, schrijf dan het pad: « Gemeentehuis > Gelijkvloers ». De volgorde van de regels speelt geen rol.' } },
    { q: { fr: 'Dans quel ordre importer mes listes ?', nl: 'In welke volgorde importeer ik mijn lijsten?' }, a: { fr: 'D’abord les lieux, puis les équipements et les prestataires. Ensuite le reste : une salle, un compteur, un contrôle ou un plan désigne un lieu ou un équipement déjà présent. Les relevés viennent après les compteurs, les agents après les services.', nl: 'Eerst de plaatsen, dan de uitrustingen en de aannemers. Daarna de rest: een zaal, een meter, een keuring of een plan verwijst naar een plaats of uitrusting die al bestaat. De meterstanden komen na de meters, de medewerkers na de diensten.' } },
    { q: { fr: 'Puis-je créer des comptes d’agents par un fichier ?', nl: 'Kan ik accounts van medewerkers aanmaken via een bestand?' }, a: { fr: 'Non. L’import donne un service et un lieu de travail à des comptes qui existent déjà. Un agent qui en a déjà un le garde.', nl: 'Nee. De import geeft een dienst en een werkplek aan accounts die al bestaan. Een medewerker die er al een heeft, behoudt die.' } },
    { q: { fr: 'Des relevés importés peuvent-ils créer des fiches ?', nl: 'Kunnen geïmporteerde meterstanden fiches aanmaken?' }, a: { fr: 'Oui, comme à l’écran : si un index atteint le seuil d’un plan préventif, la fiche est créée. La simulation l’annonce.', nl: 'Ja, zoals op het scherm: bereikt een stand de drempel van een preventief plan, dan wordt de fiche aangemaakt. De simulatie kondigt het aan.' } },
    { q: { fr: 'Le fichier est-il gardé ?', nl: 'Wordt het bestand bewaard?' }, a: { fr: 'Non. Il est lu puis oublié ; le journal note seulement qui a importé quelle liste et combien de lignes.', nl: 'Nee. Het wordt gelezen en daarna vergeten; het logboek noteert enkel wie welke lijst importeerde en hoeveel regels.' } },
  ],
  seeAlso: ['patrimoine', 'equipements'],
  shots: [{ id: 'imports-overview', path: '/imports', marks: [{ sel: '.ant-steps' }, { sel: '.imports-fichier' }], caption: { fr: 'Importer', nl: 'Importeren' } }],
};
export default topic;
