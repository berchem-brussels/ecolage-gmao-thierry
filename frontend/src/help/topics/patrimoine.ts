/**
 * Fiche d'aide « Patrimoine » : sites, bâtiments, niveaux, locaux et photos (REF-01 à 08 ; 0.12.0 ; filtre « Sans photo », 0.13.0).
 * 0.35.0 (étape 27, point 4 ; PAT-03) : documents versionnés d'un bâtiment ou d'un équipement, alertes de validité.
 * 0.22.0 (étape 18, point 8) : « Accès et clé » d'un lieu, lu par l'ouvrier sur sa fiche d'intervention (OUV-02, DV-210).
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'patrimoine', path: '/patrimoine', group: 'service', titleKey: 'nav.patrimoine', roles: ['gestionnaire', 'responsable', 'agent'],
  acces: { module: 'patrimoine', permission: 'lieux:lire' },
  purpose: {
    fr: "Le patrimoine de l'entité active, rangé en arbre : sites, bâtiments, niveaux et locaux, avec leur type, leur statut, leur adresse et une photo. Tout agent le consulte ; le gestionnaire technique et le responsable le tiennent à jour.",
    nl: 'Het patrimonium van de actieve entiteit, in een boom: sites, gebouwen, verdiepingen en lokalen, met hun soort, status, adres en een foto. Elke medewerker raadpleegt het; de technisch beheerder en de verantwoordelijke houden het bij.',
  },
  layout: [
    { fr: '[[1]] La recherche par code, nom ou adresse.', nl: '[[1]] Zoeken op code, naam of adres.' },
    { fr: '[[2]] L’arbre : un clic déplie un site ou un bâtiment, un clic sur un lieu ouvre sa fiche.', nl: '[[2]] De boom: een klik klapt een site of een gebouw open, een klik op een plaats opent de fiche.' },
  ],
  overviewShot: 'patrimoine-overview',
  procedures: [
    {
      title: { fr: 'Trouver un lieu et voir sa fiche', nl: 'Een plaats vinden en de fiche bekijken' },
      when: { fr: 'Pour connaître le code, l’adresse ou la photo d’un local.', nl: 'Om de code, het adres of de foto van een lokaal te kennen.' },
      steps: [
        { fr: 'Tapez un code, un nom ou une adresse dans la recherche, ou dépliez l’arbre.', nl: 'Typ een code, een naam of een adres in het zoekveld, of klap de boom open.' },
        { fr: 'Cliquez sur le lieu : la fiche montre type, statut, adresse, surface et photo.', nl: 'Klik op de plaats: de fiche toont soort, status, adres, oppervlakte en foto.' },
      ],
      result: { fr: 'La fiche s’ouvre à droite ; sur téléphone, en plein écran.', nl: 'De fiche opent rechts; op een telefoon schermvullend.' },
    },
    {
      title: { fr: 'Ajouter ou modifier un lieu', nl: 'Een plaats toevoegen of wijzigen' }, acces: { permission: 'lieux:gerer' },
      when: { fr: 'Quand un local, un niveau ou un bâtiment manque ou a changé.', nl: 'Wanneer een lokaal, een verdieping of een gebouw ontbreekt of veranderd is.' },
      steps: [
        { fr: '{{lieux.add.site}} pour un site nouveau ; sinon, ouvrez la fiche du lieu parent et cliquez sur le bouton « Ajouter » qui convient.', nl: '{{lieux.add.site}} voor een nieuwe site; anders opent u de fiche van de bovenliggende plaats en klikt u op de passende knop « Toevoegen ».' },
        { fr: 'Encodez un code court unique, les noms en français et en néerlandais et, pour un local, son type.', nl: 'Vul een unieke korte code in, de namen in het Frans en het Nederlands en, voor een lokaal, de soort.' },
        { fr: 'Pour corriger, ouvrez la fiche et cliquez sur {{common.edit}} ; {{lieux.field.parent}} déplace le lieu dans l’arbre.', nl: 'Om te verbeteren, opent u de fiche en klikt u op {{common.edit}}; {{lieux.field.parent}} verplaatst de plaats in de boom.' },
      ],
      result: { fr: 'Le lieu est proposé tout de suite dans les demandes. En mode Complet, un lieu vide se désactive avec un motif ; rien n’est supprimé.', nl: 'De plaats wordt meteen voorgesteld in de aanvragen. In de modus Volledig wordt een lege plaats gedeactiveerd met een reden; niets wordt verwijderd.' },
    },
    {
      title: { fr: 'Ajouter la photo d’un lieu', nl: 'De foto van een plaats toevoegen' }, acces: { permission: 'lieux:gerer' },
      when: { fr: 'Pour que le service technique et les ouvriers reconnaissent l’endroit.', nl: 'Opdat de technische dienst en de arbeiders de plek herkennen.' },
      steps: [
        { fr: 'Ouvrez la fiche du lieu et cliquez sur {{lieux.photo.add}}.', nl: 'Open de fiche van de plaats en klik op {{lieux.photo.add}}.' },
        { fr: 'Prenez la photo au téléphone ou choisissez un fichier ; ni personne ni plaque lisible.', nl: 'Neem de foto met de telefoon of kies een bestand; geen personen, geen leesbare nummerplaat.' },
      ],
      result: { fr: 'La photo est réduite et débarrassée de ses informations cachées (lieu GPS, appareil) avant l’envoi ; elle remplace la précédente.', nl: 'De foto wordt verkleind en ontdaan van haar verborgen informatie (gps-locatie, toestel) voor het verzenden; ze vervangt de vorige.' },
    },
    // 0.22.0 (point 8 ; OUV-02, DV-210) : accès et clé.
    {
      title: { fr: 'Noter l’accès et la clé d’un lieu', nl: 'De toegang en de sleutel van een plaats noteren' }, acces: { permission: 'lieux:gerer' },
      when: { fr: 'Pour que l’ouvrier sache où trouver la clé, qui lui ouvre et par où entrer, sans téléphoner.', nl: 'Opdat de arbeider weet waar hij de sleutel vindt, wie hem opendoet en langs waar hij binnengaat, zonder te bellen.' },
      steps: [
        { fr: 'Ouvrez la fiche du lieu et cliquez sur {{common.edit}}.', nl: 'Open de fiche van de plaats en klik op {{common.edit}}.' },
        { fr: 'Remplissez {{lieux.field.acces}} : par exemple « Clé à l’accueil, demander au concierge ». Jamais de code d’alarme, de code de porte ni de mot de passe.', nl: 'Vul {{lieux.field.acces}} in: bijvoorbeeld « Sleutel aan het onthaal, vragen aan de conciërge ». Nooit een alarmcode, een deurcode of een wachtwoord.' },
        { fr: 'Cliquez sur {{common.save}}.', nl: 'Klik op {{common.save}}.' },
      ],
      result: { fr: 'L’ouvrier le lit sur la fiche de chaque intervention dans ce lieu. Un local sans texte reprend celui de son bâtiment ou de son site : notez-le une fois au bâtiment si c’est le même partout.', nl: 'De arbeider leest het op de fiche van elke interventie in die plaats. Een lokaal zonder tekst neemt dat van zijn gebouw of site over: noteer het één keer bij het gebouw als het overal hetzelfde is.' },
    },
    {
      // 0.13.0 (étape 8 ter, DV-101) : retrouver les lieux à photographier.
      title: { fr: 'Retrouver les lieux sans photo', nl: 'De plaatsen zonder foto terugvinden' },
      when: { fr: 'Pour savoir quels lieux il reste à photographier, par exemple avant une tournée.', nl: 'Om te weten welke plaatsen nog gefotografeerd moeten worden, bijvoorbeeld voor een ronde.' },
      steps: [
        { fr: 'Cochez {{lieux.sans_photo.tag}} au-dessus de l’arbre : le nombre entre parenthèses compte les lieux actifs sans photo.', nl: 'Vink {{lieux.sans_photo.tag}} aan boven de boom: het getal tussen haakjes telt de actieve plaatsen zonder foto.' },
        { fr: 'L’arbre ne garde que ces lieux, marqués {{lieux.sans_photo.tag}}, avec leurs parents pour vous y retrouver ; ouvrez un lieu pour ajouter sa photo.', nl: 'De boom houdt enkel die plaatsen over, gemarkeerd {{lieux.sans_photo.tag}}, met hun bovenliggende plaatsen om u te oriënteren; open een plaats om haar foto toe te voegen.' },
      ],
      result: { fr: 'Le filtre reste dans l’adresse de la page : vous pouvez l’envoyer à un collègue. Décochez la case pour revoir tout l’arbre.', nl: 'De filter blijft in het adres van de pagina: u kunt het naar een collega sturen. Vink het vakje uit om de hele boom terug te zien.' },
    },
    {
      title: { fr: 'Compléter la fiche d’un bâtiment', nl: 'De fiche van een gebouw aanvullen' },
      when: { fr: 'Pour noter les usages, l’année, le chauffage, la toiture, la conciergerie et les responsables d’un bâtiment.', nl: 'Om het gebruik, het bouwjaar, de verwarming, het dak, de conciërgerie en de verantwoordelijken van een gebouw te noteren.' },
      acces: { permission: 'lieux:gerer', module: 'patrimoine' },
      steps: [
        { fr: 'Choisissez le bâtiment dans l’arbre, puis cliquez sur {{batiment.completer}} dans {{batiment.fiche}}.', nl: 'Kies het gebouw in de boom en klik dan op {{batiment.completer}} in {{batiment.fiche}}.' },
        { fr: 'Remplissez ce que vous savez ; un champ vidé est effacé. Sous {{batiment.responsables}}, ajoutez les personnes qui suivent le bâtiment pour leur service.', nl: 'Vul in wat u weet; een leeggemaakt veld wordt gewist. Voeg onder {{batiment.responsables}} de personen toe die het gebouw voor hun dienst opvolgen.' },
        { fr: 'Enregistrez.', nl: 'Sla op.' },
      ],
      result: { fr: 'La fiche s’affiche sous le bâtiment ; les responsables voient {{nav.mon_batiment}} dans leur menu.', nl: 'De fiche verschijnt onder het gebouw; de verantwoordelijken zien {{nav.mon_batiment}} in hun menu.' },
    },
    {
      // 0.35.0 (étape 27, point 4 ; PAT-03) : documents versionnés d'un bâtiment ou d'un équipement.
      title: { fr: 'Ranger une attestation, un plan ou un certificat', nl: 'Een attest, een plan of een certificaat opbergen' },
      when: { fr: 'Pour garder les documents d’un bâtiment ou d’un équipement, en être averti avant leur échéance et garder les anciennes versions.', nl: 'Om de documenten van een gebouw of een uitrusting te bewaren, vóór hun vervaldag verwittigd te worden en de oude versies te behouden.' },
      acces: { permission: 'lieux:gerer', module: 'patrimoine' },
      steps: [
        { fr: 'Choisissez le bâtiment dans l’arbre (ou ouvrez l’équipement dans « Équipements ») ; sous {{docpat.titre.batiment}}, cliquez sur {{docpat.ajouter}}.', nl: 'Kies het gebouw in de boom (of open de uitrusting in « Uitrustingen »); klik onder {{docpat.titre.batiment}} op {{docpat.ajouter}}.' },
        { fr: 'Donnez le titre, la catégorie et le délai d’alerte ; joignez le fichier et sa date de fin de validité s’il en a une. Enregistrez.', nl: 'Geef de titel, de categorie en de waarschuwingstermijn; voeg het bestand en zijn einddatum van geldigheid toe als het er een heeft. Sla op.' },
        { fr: 'Au renouvellement, cliquez sur {{docpat.nouvelle_version}} et déposez le nouveau fichier avec sa date : l’ancien reste consultable sous « Versions précédentes ».', nl: 'Bij de vernieuwing klikt u op {{docpat.nouvelle_version}} en voegt u het nieuwe bestand met zijn datum toe: het oude blijft raadpleegbaar onder « Vorige versies ».' },
      ],
      result: { fr: 'Les gestionnaires et le responsable reçoivent une alerte (cloche et courriel) dans le délai choisi, puis à l’échéance. Les ouvriers lisent et téléchargent les documents, sans les modifier.', nl: 'De beheerders en de verantwoordelijke krijgen een waarschuwing (bel en e-mail) binnen de gekozen termijn, en dan op de vervaldag. De arbeiders lezen en downloaden de documenten, zonder ze te wijzigen.' },
    },
    {
      // 0.35.0 (étape 27, point 5 ; PAT-04) : plan d'un étage, vu depuis la fiche de chaque local.
      title: { fr: 'Déposer le plan d’un étage', nl: 'Het plan van een verdieping toevoegen' },
      when: { fr: 'Pour que le plan d’un étage se voie depuis la fiche de chacun de ses locaux.', nl: 'Om het plan van een verdieping zichtbaar te maken vanuit de fiche van elk van haar lokalen.' },
      acces: { permission: 'lieux:gerer', module: 'patrimoine' },
      steps: [
        { fr: 'Choisissez le niveau dans l’arbre ; sous {{docpat.titre.niveau}}, cliquez sur {{docpat.ajouter_plan}}.', nl: 'Kies de verdieping in de boom; klik onder {{docpat.titre.niveau}} op {{docpat.ajouter_plan}}.' },
        { fr: 'Donnez le titre et joignez une image (JPEG, PNG) ou un PDF. La catégorie « Plans » est proposée ; aucune alerte n’est prévue. Enregistrez.', nl: 'Geef de titel en voeg een afbeelding (JPEG, PNG) of een PDF toe. De categorie « Plannen » wordt voorgesteld; er is geen waarschuwing. Sla op.' },
        { fr: 'Pour un plan mis à jour, cliquez sur {{docpat.nouvelle_version}} : l’ancien reste consultable.', nl: 'Voor een bijgewerkt plan klikt u op {{docpat.nouvelle_version}}: het oude blijft raadpleegbaar.' },
      ],
      result: { fr: 'Sur la fiche d’un local de cet étage, {{plan_etage.titre}} montre l’image (agrandie d’un clic) ou ouvre le PDF, pour le service technique et les ouvriers.', nl: 'Op de fiche van een lokaal van deze verdieping toont {{plan_etage.titre}} de afbeelding (vergroot met één klik) of opent het de PDF, voor de technische dienst en de arbeiders.' },
    },
  ],
  faq: [],
  seeAlso: ['listes', 'demandes-entite', 'mon-batiment', 'plan-pluriannuel'],
  shots: [{ id: 'patrimoine-overview', path: '/patrimoine', marks: [{ sel: '.ant-input-search' }, { sel: '.ant-tree' }], caption: { fr: 'Patrimoine', nl: 'Patrimonium' } }],
};
export default topic;
