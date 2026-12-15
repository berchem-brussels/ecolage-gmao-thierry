/**
 * Fiche d'aide « Salles » (0.27.0, étape 22, point 1 ; SAL-01, SAL-02 ; module « salles »). Captures faites avec l'aide
 * de la livraison (point 3) ; la réservation s'ajoutera à cette fiche avec l'étape 23.
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'salles', path: '/salles', group: 'demandeur', titleKey: 'nav.salles',
  roles: ['agent', 'gestionnaire_reservations', 'responsable'],
  acces: { module: 'salles' },
  purpose: {
    fr: 'Trouver une salle libre pour une réunion ou un événement : la date, les heures, le nombre de personnes et ce dont vous avez besoin. Chaque salle montre où elle se trouve, ce qu’elle offre, ses règles et sa semaine.',
    nl: 'Een vrije zaal vinden voor een vergadering of een evenement: de datum, de uren, het aantal personen en wat u nodig hebt. Elke zaal toont waar ze zich bevindt, wat ze biedt, haar regels en haar week.',
  },
  layout: [
    { fr: '[[1]] La recherche : date, heures, personnes, configuration, équipements, accès PMR, nom ou lieu.', nl: '[[1]] De zoekfunctie: datum, uren, personen, opstelling, uitrusting, toegankelijkheid, naam of plaats.' },
    { fr: '[[2]] Les salles qui répondent ; un clic sur le nom ouvre la fiche et la semaine.', nl: '[[2]] De zalen die beantwoorden; een klik op de naam opent de fiche en de week.' },
  ],
  overviewShot: 'salles-overview',
  procedures: [
    {
      title: { fr: 'Chercher une salle libre', nl: 'Een vrije zaal zoeken' },
      when: { fr: 'Pour une réunion, une formation ou un événement à une date précise.', nl: 'Voor een vergadering, een opleiding of een evenement op een bepaalde datum.' },
      steps: [
        { fr: 'Choisissez la {{salles.champ.date}}, l’heure de début ({{salles.champ.debut}}) et de fin ({{salles.champ.fin}}).', nl: 'Kies de {{salles.champ.date}}, het beginuur ({{salles.champ.debut}}) en het einduur ({{salles.champ.fin}}).' },
        { fr: 'Si besoin, indiquez le nombre de {{salles.champ.personnes}}, la {{salles.champ.configuration}} et les {{salles.champ.equipements}} voulus.', nl: 'Geef zo nodig het aantal {{salles.champ.personnes}}, de {{salles.champ.configuration}} en de gewenste {{salles.champ.equipements}} op.' },
        { fr: 'Cliquez sur {{salles.chercher}}.', nl: 'Klik op {{salles.chercher}}.' },
      ],
      result: { fr: 'Seules les salles ouvertes, assez grandes, équipées et libres à ce moment s’affichent, avec le nombre de places retenu.', nl: 'Alleen de zalen die op dat moment open, groot genoeg, uitgerust en vrij zijn, verschijnen, met het aantal plaatsen.' },
      errors: [
        { problem: { fr: 'Aucune salle ne s’affiche.', nl: 'Er verschijnt geen enkele zaal.' }, solution: { fr: 'Le créneau est peut-être trop court, trop proche ou trop lointain pour les règles des salles : ouvrez une salle sans date pour lire ses règles, ou retirez un critère.', nl: 'Het tijdslot is misschien te kort, te dichtbij of te ver weg voor de regels van de zalen: open een zaal zonder datum om haar regels te lezen, of verwijder een criterium.' } },
      ],
      shots: ['salles-recherche'],
    },
    {
      title: { fr: 'Réserver une salle', nl: 'Een zaal reserveren' },
      when: { fr: 'Une fois la salle trouvée pour votre créneau.', nl: 'Zodra de zaal voor uw tijdslot gevonden is.' },
      steps: [
        { fr: 'Cliquez sur {{resa.reserver}} sur la salle choisie : le créneau cherché est repris.', nl: 'Klik op {{resa.reserver}} bij de gekozen zaal: het gezochte tijdslot wordt overgenomen.' },
        { fr: 'Étape {{resa.etape.details}} : l’objet, le nombre de personnes, la configuration, et pour qui (votre service, ou une association).', nl: 'Stap {{resa.etape.details}}: het onderwerp, het aantal personen, de opstelling, en voor wie (uw dienst, of een vereniging).' },
        { fr: 'Étape {{resa.etape.services}} : cochez ce qu’il faut installer ({{mep.champ.a_installer}} : écran, projecteur…) et ce que le service technique doit prévoir, relisez, puis {{resa.confirmer}}.', nl: 'Stap {{resa.etape.services}}: vink aan wat geïnstalleerd moet worden ({{mep.champ.a_installer}}: scherm, projector…) en wat de technische dienst moet voorzien, lees na, en dan {{resa.confirmer}}.' },
      ],
      result: { fr: 'Vous recevez le numéro de la réservation : confirmée tout de suite, ou gardée pour vous en attendant l’accord du gestionnaire des réservations, selon la salle.', nl: 'U krijgt het nummer van de reservatie: meteen bevestigd, of voor u vastgehouden in afwachting van het akkoord van de beheerder reservaties, volgens de zaal.' },
      errors: [
        { problem: { fr: '« La salle est déjà réservée sur ce créneau ».', nl: '« De zaal is al gereserveerd voor dit tijdslot ».' }, solution: { fr: 'Quelqu’un a réservé entre-temps, ou le temps de préparation et de rangement de la salle touche votre créneau : choisissez une autre heure ou une autre salle.', nl: 'Iemand heeft intussen gereserveerd, of de voorbereidings- en opruimtijd van de zaal raakt uw tijdslot: kies een ander uur of een andere zaal.' } },
      ],
      shots: ['salles-reserver'],
    },
    {
      title: { fr: 'Réserver chaque semaine ou chaque mois', nl: 'Elke week of elke maand reserveren' },
      when: { fr: 'Pour une réunion ou un cours qui revient : le même créneau, à la même heure.', nl: 'Voor een vergadering of een les die terugkomt: hetzelfde tijdslot, op hetzelfde uur.' },
      steps: [
        { fr: 'À l’étape {{resa.etape.creneau}}, choisissez {{resa.repetition.hebdomadaire}} ou {{resa.repetition.mensuelle}} sous {{resa.champ.repetition}}, puis la date de fin ({{resa.champ.jusqu_au}}).', nl: 'Kies bij stap {{resa.etape.creneau}} {{resa.repetition.hebdomadaire}} of {{resa.repetition.mensuelle}} onder {{resa.champ.repetition}}, en dan de einddatum ({{resa.champ.jusqu_au}}).' },
        { fr: 'Remplissez les deux étapes suivantes comme pour une seule date.', nl: 'Vul de twee volgende stappen in zoals voor één datum.' },
        { fr: 'Avant de confirmer, lisez la liste des dates : celles qui sont impossibles sont en rouge, avec la raison. Seules les autres seront réservées.', nl: 'Lees vóór het bevestigen de lijst van de datums: de onmogelijke staan in het rood, met de reden. Alleen de andere worden gereserveerd.' },
      ],
      result: { fr: 'Chaque date reçoit son numéro et apparaît dans vos réservations avec le repère {{resa.serie.court}}. Les dates écartées sont rappelées.', nl: 'Elke datum krijgt zijn nummer en verschijnt in uw reservaties met de aanduiding {{resa.serie.court}}. De afgewezen datums worden vermeld.' },
      errors: [
        { problem: { fr: 'Le 31 ne revient pas chaque mois.', nl: 'De 31ste komt niet elke maand terug.' }, solution: { fr: 'Les mois sans ce jour sont sautés. Pour une réunion le dernier jour du mois, réservez ces dates une à une.', nl: 'De maanden zonder die dag worden overgeslagen. Reserveer die datums een voor een voor een vergadering op de laatste dag van de maand.' } },
        { problem: { fr: '« La série dépasse 52 dates » ou « un an ».', nl: '« De reeks overschrijdt 52 datums » of « een jaar ».' }, solution: { fr: 'Choisissez une date de fin plus proche ; vous referez la série l’an prochain.', nl: 'Kies een dichterbij gelegen einddatum; u maakt de reeks volgend jaar opnieuw.' } },
      ],
    },
    {
      title: { fr: 'Voir la semaine d’une salle', nl: 'De week van een zaal bekijken' },
      when: { fr: 'Pour voir quand une salle est ouverte et déjà occupée.', nl: 'Om te zien wanneer een zaal open en al bezet is.' },
      steps: [
        { fr: 'Cliquez sur le nom de la salle.', nl: 'Klik op de naam van de zaal.' },
        { fr: 'Sous la fiche, parcourez {{salles.semaine.titre}} avec {{salles.semaine.precedente}} et {{salles.semaine.suivante}}.', nl: 'Blader onder de fiche door {{salles.semaine.titre}} met {{salles.semaine.precedente}} en {{salles.semaine.suivante}}.' },
      ],
      result: { fr: 'Chaque jour montre ses heures d’ouverture ; un jour gris est fermé. Après une recherche, la fiche s’ouvre sur la semaine du créneau.', nl: 'Elke dag toont zijn openingsuren; een grijze dag is gesloten. Na een zoekopdracht opent de fiche op de week van het tijdslot.' },
      shots: ['salles-fiche'],
    },
    {
      title: { fr: 'Rendre un local réservable', nl: 'Een lokaal reserveerbaar maken' }, acces: { permission: 'salles:gerer' },
      when: { fr: 'Quand une salle de réunion, une salle des fêtes ou un réfectoire doit pouvoir se réserver.', nl: 'Wanneer een vergaderzaal, een feestzaal of een refter gereserveerd moet kunnen worden.' },
      steps: [
        { fr: 'Cliquez sur {{salles.ajouter}} et choisissez le {{salles.champ.lieu}} : il doit exister dans le Patrimoine.', nl: 'Klik op {{salles.ajouter}} en kies het {{salles.champ.lieu}}: het moet in Patrimonium bestaan.' },
        { fr: 'Indiquez au moins une capacité, les équipements, l’accès PMR et les {{salles.champ.horaires}}.', nl: 'Geef minstens één capaciteit, de uitrusting, de toegankelijkheid en de {{salles.champ.horaires}} op.' },
        { fr: 'Réglez la {{salles.champ.mode}}, les durées, les délais et les règles d’accès en français et en néerlandais, puis {{common.save}}.', nl: 'Stel de {{salles.champ.mode}}, de duur, de termijnen en de toegangsregels in het Frans en het Nederlands in, en dan {{common.save}}.' },
      ],
      result: { fr: 'La salle apparaît pour toutes les personnes de l’entité. Son nom et sa photo restent ceux du local.', nl: 'De zaal verschijnt voor alle personen van de entiteit. Haar naam en foto blijven die van het lokaal.' },
      errors: [
        { problem: { fr: 'Le local n’est pas proposé.', nl: 'Het lokaal wordt niet voorgesteld.' }, solution: { fr: 'Seul un local actif de l’entité devient une salle, et une seule fois : ajoutez-le dans le Patrimoine, ou réactivez sa salle.', nl: 'Alleen een actief lokaal van de entiteit wordt een zaal, en maar één keer: voeg het toe in Patrimonium, of activeer zijn zaal opnieuw.' } },
      ],
      shots: ['salles-form'],
    },
    {
      title: { fr: 'Désactiver une salle', nl: 'Een zaal deactiveren' }, acces: { permission: 'salles:gerer' },
      when: { fr: 'Quand une salle ne doit plus être proposée (travaux longs, local réaffecté).', nl: 'Wanneer een zaal niet meer voorgesteld mag worden (lange werken, lokaal herbestemd).' },
      steps: [
        { fr: 'Ouvrez la salle, cliquez sur {{salles.desactiver}} et dites pourquoi.', nl: 'Open de zaal, klik op {{salles.desactiver}} en zeg waarom.' },
      ],
      result: { fr: 'Elle disparaît de la recherche ; le local reste dans le Patrimoine. Les réservations à venir, annoncées avant de confirmer, sont annulées et leurs demandeurs prévenus. {{salles.reactiver}} la rend.', nl: 'Ze verdwijnt uit de zoekfunctie; het lokaal blijft in Patrimonium. De komende reservaties, aangekondigd vóór de bevestiging, worden geannuleerd en hun aanvragers verwittigd. {{salles.reactiver}} brengt ze terug.' },
    },
    // 0.32.0 (étape 26 bis) : mise en place.
    {
      title: { fr: 'Préparer la mise en place d’une salle', nl: 'De inrichting van een zaal voorbereiden' }, acces: { permission: 'salles:gerer' },
      when: { fr: 'Quand une disposition demande une installation précise : tables en U, chaises seules en rangs, écran de présentation.', nl: 'Wanneer een opstelling een precieze inrichting vraagt: tafels in U-vorm, alleen stoelen in rijen, presentatiescherm.' },
      steps: [
        { fr: 'Ouvrez la salle, cliquez sur {{common.edit}} ; sous chaque configuration, écrivez la consigne en français et en néerlandais ({{mep.champ.consigne_fr}}).', nl: 'Open de zaal, klik op {{common.edit}}; schrijf onder elke opstelling de instructie in het Frans en in het Nederlands ({{mep.champ.consigne_nl}}).' },
        { fr: 'Choisissez les {{mep.champ.installations}} (écran, projecteur, micro…), puis {{common.save}}.', nl: 'Kies de {{mep.champ.installations}} (scherm, projector, microfoon…), en dan {{common.save}}.' },
        { fr: 'Sur la fiche, dans {{mep.titre}}, cliquez sur {{mep.plan.ajouter}} pour chaque disposition : une photo d’un schéma sur papier, ou un dessin enregistré en image.', nl: 'Klik op de fiche, in {{mep.titre}}, op {{mep.plan.ajouter}} voor elke opstelling: een foto van een schets op papier, of een tekening opgeslagen als afbeelding.' },
      ],
      result: { fr: 'Le demandeur voit la consigne et le plan en choisissant la configuration, et coche ce qu’il faut installer. Le service technique les retrouve dans la demande, sur le bon de travail et dans « Ma journée ».', nl: 'De aanvrager ziet de instructie en het plan bij het kiezen van de opstelling, en vinkt aan wat geïnstalleerd moet worden. De technische dienst vindt ze terug in de aanvraag, op de werkbon en in « Mijn dag ».' },
      errors: [
        { problem: { fr: '« Écrivez la consigne dans les deux langues ».', nl: '« Schrijf de instructie in beide talen ».' }, solution: { fr: 'Remplissez le français et le néerlandais, ou videz les deux.', nl: 'Vul het Frans en het Nederlands in, of maak beide leeg.' } },
      ],
      shots: ['salles-mep'],
    },
    // 0.29.0 (étape 24 ; SAL-11, SAL-08, SAL-10).
    {
      title: { fr: 'Fermer une salle pour quelques jours', nl: 'Een zaal enkele dagen sluiten' }, acces: { permission: 'salles:gerer' },
      when: { fr: 'Travaux, élections, congés, événement de la commune : une ou toutes les salles, toute la journée ou quelques heures.', nl: 'Werken, verkiezingen, verlof, evenement van de gemeente: één of alle zalen, de hele dag of enkele uren.' },
      steps: [
        { fr: 'Cliquez sur {{salles.fermetures}} puis {{fermeture.ajouter}}.', nl: 'Klik op {{salles.fermetures}} en dan {{fermeture.ajouter}}.' },
        { fr: 'Choisissez la salle, les jours, les heures et le motif ; regardez les réservations qui seront annulées, puis confirmez.', nl: 'Kies de zaal, de dagen, de uren en de reden; bekijk de reservaties die geannuleerd worden, en bevestig.' },
      ],
      result: { fr: 'Les créneaux sont bloqués et la semaine de la salle montre la fermeture ; les demandeurs touchés reçoivent un avis. {{fermeture.lever}} débloque, sans rétablir les réservations annulées.', nl: 'De tijdsloten zijn geblokkeerd en de week van de zaal toont de sluiting; de betrokken aanvragers krijgen een bericht. {{fermeture.lever}} deblokkeert, zonder de geannuleerde reservaties te herstellen.' },
      shots: ['salles-fermetures'],
    },
    {
      title: { fr: 'Abonner un agenda ou installer un écran devant la salle', nl: 'Een agenda abonneren of een scherm aan de zaal plaatsen' }, acces: { permission: 'salles:gerer' },
      when: { fr: 'Pour voir l’occupation d’une salle dans Outlook, ou sur une tablette à sa porte.', nl: 'Om de bezetting van een zaal in Outlook te zien, of op een tablet aan haar deur.' },
      steps: [
        { fr: 'Ouvrez la salle ; dans {{salles.jetons}}, cliquez sur {{salles.jeton.creer.flux}} ou {{salles.jeton.creer.ecran}}.', nl: 'Open de zaal; klik in {{salles.jetons}} op {{salles.jeton.creer.flux}} of {{salles.jeton.creer.ecran}}.' },
        { fr: 'Copiez l’adresse tout de suite : elle ne sera plus montrée. Collez-la dans l’agenda (abonnement par adresse) ou ouvrez-la sur la tablette.', nl: 'Kopieer het adres meteen: het wordt niet meer getoond. Plak het in de agenda (abonnement via adres) of open het op de tablet.' },
      ],
      result: { fr: 'Seules les heures occupées se voient, jamais l’objet ni les personnes. {{salles.jeton.revoquer}} coupe l’adresse tout de suite.', nl: 'Alleen de bezette uren zijn zichtbaar, nooit het onderwerp of de personen. {{salles.jeton.revoquer}} schakelt het adres meteen uit.' },
    },
  ],
  faq: [
    { q: { fr: 'Pourquoi une salle n’apparaît-elle pas pour mon créneau ?', nl: 'Waarom verschijnt een zaal niet voor mijn tijdslot?' }, a: { fr: 'Elle est fermée à ce moment, trop petite, sans l’équipement demandé, ou le créneau ne respecte pas ses règles : durée minimale et maximale, réservation au moins quelques heures et au plus quelques jours à l’avance. Ces règles sont sur sa fiche.', nl: 'Ze is op dat moment gesloten, te klein, zonder de gevraagde uitrusting, of het tijdslot respecteert haar regels niet: minimale en maximale duur, minstens enkele uren en hoogstens enkele dagen vooraf reserveren. Die regels staan op haar fiche.' } },
    { q: { fr: 'Comment faire le plan d’une disposition ?', nl: 'Hoe maak ik het plan van een opstelling?' }, a: { fr: 'Dessinez-le sur papier et photographiez-le, ou dessinez-le dans un traitement de texte ou un logiciel de présentation et enregistrez-le en image (PNG ou JPEG). Montrez les tables, les chaises, l’écran et la porte ; pas de personne sur la photo.', nl: 'Teken het op papier en fotografeer het, of teken het in een tekstverwerker of presentatieprogramma en sla het op als afbeelding (PNG of JPEG). Toon de tafels, de stoelen, het scherm en de deur; geen personen op de foto.' } },
    { q: { fr: 'Où ajouter une configuration ou un équipement qui manque ?', nl: 'Waar voeg ik een ontbrekende opstelling of uitrusting toe?' }, a: { fr: 'Le responsable du service technique les ajoute dans Listes de valeurs ({{listes.liste.configuration_salle}}, {{listes.liste.equipement_salle}}).', nl: 'De verantwoordelijke van de technische dienst voegt ze toe in Waardelijsten ({{listes.liste.configuration_salle}}, {{listes.liste.equipement_salle}}).' } },
  ],
  seeAlso: ['reservations', 'cles', 'patrimoine', 'listes'],
  shots: [
    { id: 'salles-overview', path: '/salles', marks: [{ sel: '.salles-recherche' }, { sel: '.ant-table' }], caption: { fr: 'Salles', nl: 'Zalen' } },
    { id: 'salles-recherche', path: '/salles', marks: [{ sel: '.salles-recherche' }], caption: { fr: 'Chercher une salle libre', nl: 'Een vrije zaal zoeken' } },
    { id: 'salles-fiche', path: '/salles', actions: [{ clickSel: '.ant-table-row .ant-btn-link' }, { wait: 1200 }], clip: 'drawer', marks: [{ sel: '.salle-semaine' }], caption: { fr: 'Fiche et semaine d’une salle', nl: 'Fiche en week van een zaal' } },
    { id: 'salles-reserver', path: '/salles', actions: [{ clickSel: '.ant-table-row .ant-btn-link' }, { wait: 1000 }, { click: 'resa.reserver' }, { wait: 1000 }], clip: 'drawer', caption: { fr: 'Réserver une salle', nl: 'Een zaal reserveren' } },
    { id: 'salles-fermetures', path: '/salles', compte: 'gestionnaire_reservations', actions: [{ clickSel: '.salles-fermetures' }, { wait: 1200 }], clip: 'drawer', caption: { fr: 'Fermetures des salles', nl: 'Sluitingen van de zalen' } },
    { id: 'salles-mep', path: '/salles', actions: [{ clickSel: '.ant-table-row .ant-btn-link' }, { wait: 1200 }, { scrollSel: '.salle-mep' }, { wait: 400 }], clip: 'drawer', marks: [{ sel: '.salle-mep .mep-plans' }], caption: { fr: 'Mise en place d’une salle : consigne et plan par configuration', nl: 'Inrichting van een zaal: instructie en plan per opstelling' } },
    { id: 'salles-form', path: '/salles', actions: [{ clickSel: '.salle-ajouter' }, { wait: 1200 }], clip: 'drawer', marks: [{ sel: '.salle-horaires' }], caption: { fr: 'Rendre un local réservable', nl: 'Een lokaal reserveerbaar maken' } },
  ],
};
export default topic;
