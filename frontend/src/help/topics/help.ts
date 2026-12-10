/**
 * Fiche d'aide du centre d'aide lui-même (gabarit 1.3.0, adaptée à la FAQ locale par entité ; 0.12.0).
 * 0.22.0 (étape 18, point 8) : onglet « Documents de référence » (AID-01, standard 13.2, M-06).
 * 0.25.0 (étape 21 A, point 0) : question sur la dictée par le clavier du téléphone (DV-219).
 * 0.28.0 (kit de Renaud, E-62) : écran à deux colonnes (sommaire à gauche), parcours pas à pas, groupe « Informations ».
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'help', path: '/help', group: 'aide', titleKey: 'nav.help', roles: ['agent', 'ouvrier', 'chef_equipe', 'gestionnaire', 'responsable', 'admin'],
  purpose: {
    fr: "Le mode d'emploi complet : des parcours pas à pas, une fiche par écran, les questions fréquentes, les nouveautés et les contacts. La fiche de l'écran où vous êtes s'ouvre aussi par le bouton {{help.button}} en haut de chaque page.",
    nl: 'De volledige handleiding: stap-voor-stapuitleg, een fiche per scherm, de veelgestelde vragen, de nieuwigheden en de contacten. De fiche van het scherm waar u bent, opent ook via de knop {{help.button}} bovenaan elke pagina.',
  },
  layout: [
    { fr: '[[1]] La recherche dans les fiches, les procédures et les questions : un clic sur un résultat l’ouvre.', nl: '[[1]] Zoeken in de fiches, de procedures en de vragen: een klik op een resultaat opent het.' },
    { fr: '[[2]] Le sommaire : {{help.parcours}}, puis les fiches rangées comme le menu (seules celles des écrans que vous pouvez ouvrir), {{help.questions_generales}} et {{help.informations}} ({{help.documents}}, {{help.nouveautes}}, {{help.contact}}).', nl: '[[2]] De inhoud: {{help.parcours}}, daarna de fiches geordend zoals het menu (alleen die van de schermen die u kunt openen), {{help.questions_generales}} en {{help.informations}} ({{help.documents}}, {{help.nouveautes}}, {{help.contact}}).' },
    { fr: '[[3]] Ce que vous avez choisi : un parcours, une fiche avec l’endroit de son écran dans le menu, les questions ou une information.', nl: '[[3]] Wat u gekozen hebt: een traject, een fiche met de plaats van het scherm in het menu, de vragen of een inlichting.' },
  ],
  overviewShot: 'help-overview',
  procedures: [
    // 0.28.0 (kit de Renaud) : parcours pas à pas.
    {
      title: { fr: 'Suivre un parcours pas à pas', nl: 'Een traject stap voor stap volgen' },
      when: { fr: 'Pour une tâche complète qui passe par plusieurs écrans : signaler un problème, traiter une demande, réserver une salle.', nl: 'Voor een volledige taak die over meerdere schermen loopt: een probleem melden, een aanvraag behandelen, een zaal reserveren.' },
      steps: [
        { fr: 'Dans le sommaire, groupe {{help.parcours}}, cliquez sur le parcours qui vous concerne.', nl: 'Klik in de inhoud, groep {{help.parcours}}, op het traject dat u aanbelangt.' },
        { fr: 'Lisez les étapes dans l’ordre ; sous chacune, un lien ouvre la fiche et la procédure détaillée.', nl: 'Lees de stappen in volgorde; onder elke stap opent een link de fiche en de uitgewerkte procedure.' },
      ],
      result: { fr: 'Vous ne voyez que les parcours de vos rôles ; une étape d’un écran que vous n’ouvrez pas reste sans lien.', nl: 'U ziet alleen de trajecten van uw rollen; een stap van een scherm dat u niet opent, blijft zonder link.' },
      shots: ['help-parcours'],
    },
    // 0.18.0 (point 5 ; AID-02, AID-03, ERG-07) : assistant et visite guidée.
    {
      title: { fr: 'Demander à l’assistant où en est ma demande', nl: 'De assistent vragen hoever mijn aanvraag staat' },
      when: { fr: 'Pour une réponse rapide sans chercher l’écran.', nl: 'Voor een snel antwoord zonder het scherm te zoeken.' },
      steps: [
        { fr: 'Cliquez sur la bulle ronde en bas à droite ({{chat.open}}).', nl: 'Klik op de ronde bel rechtsonder ({{chat.open}}).' },
        { fr: 'Écrivez « où en est ma demande », ou son numéro, puis {{chat.send}}.', nl: 'Schrijf « waar staat mijn aanvraag », of haar nummer, en dan {{chat.send}}.' },
        { fr: 'Cliquez sur une demande pour ouvrir sa fiche.', nl: 'Klik op een aanvraag om haar fiche te openen.' },
      ],
      result: { fr: 'L’assistant montre vos demandes ouvertes les plus récentes avec leur état, ou celle dont vous avez donné le numéro. Il ne montre que vos demandes, et ne propose que les écrans que vous pouvez ouvrir.', nl: 'De assistent toont uw meest recente lopende aanvragen met hun status, of die waarvan u het nummer gaf. Hij toont alleen uw aanvragen en stelt alleen de schermen voor die u kunt openen.' },
      acces: { entite: true, module: 'demandes' },
      shots: ['help-assistant'],
    },
    {
      title: { fr: 'Revoir la visite guidée', nl: 'De rondleiding opnieuw bekijken' },
      when: { fr: 'Pour retrouver où sont les boutons principaux, ou pour les montrer à un collègue.', nl: 'Om terug te vinden waar de belangrijkste knoppen staan, of om ze aan een collega te tonen.' },
      steps: [
        { fr: 'Cliquez sur {{visite.revoir}} en haut de cet écran.', nl: 'Klik op {{visite.revoir}} bovenaan dit scherm.' },
        { fr: 'Avancez par « Suivant » ; la croix ferme la visite à tout moment.', nl: 'Ga verder met « Volgende »; het kruisje sluit de rondleiding op elk moment.' },
      ],
      result: { fr: 'La visite présente ce que vous faites selon vos rôles, puis les boutons du haut de l’écran : nouvelle demande, recherche, cloche, aide, signaler, assistant.', nl: 'De rondleiding stelt voor wat u doet volgens uw rollen, daarna de knoppen bovenaan het scherm: nieuwe aanvraag, zoeken, bel, help, melden, assistent.' },
    },
    {
      title: { fr: 'Trouver comment faire', nl: 'Vinden hoe iets moet' },
      when: { fr: 'Quand vous ne savez pas où trouver une fonction.', nl: 'Wanneer u niet weet waar een functie staat.' },
      steps: [
        { fr: 'Encodez un mot dans {{help.search}}, avec ou sans accents.', nl: 'Typ een woord in {{help.search}}, met of zonder accenten.' },
        { fr: 'Ouvrez la fiche proposée et suivez la procédure.', nl: 'Open de voorgestelde fiche en volg de procedure.' },
      ],
      result: { fr: 'La procédure dit chaque clic et ce que vous verrez à la fin.', nl: 'De procedure beschrijft elke klik en wat u op het einde ziet.' },
      errors: [{ problem: { fr: 'Rien ne correspond.', nl: 'Niets komt overeen.' }, solution: { fr: 'Essayez un autre mot, ou posez la question par {{tickets.report}}, type « Question métier ».', nl: 'Probeer een ander woord, of stel de vraag via {{tickets.report}}, soort « Functionele vraag ».' } }],
    },
    // 0.25.0 (point 2 ; NOT-03, NOT-05).
    {
      title: { fr: 'Choisir mes notifications', nl: 'Mijn meldingen kiezen' },
      when: { fr: 'Pour recevoir moins d’avis, ou tout en un courriel par jour.', nl: 'Om minder meldingen te ontvangen, of alles in één e-mail per dag.' },
      steps: [
        { fr: 'Cliquez sur votre nom, en haut à droite, puis sur {{notifpref.titre}}.', nl: 'Klik op uw naam, rechtsboven, en dan op {{notifpref.titre}}.' },
        { fr: 'Pour chaque avis, laissez ou coupez {{notifpref.cloche}} et {{notifpref.courriel}} ; activez {{notifpref.resume}} si vous le voulez, puis {{common.save}}.', nl: 'Laat of schakel per melding {{notifpref.cloche}} en {{notifpref.courriel}} uit; activeer {{notifpref.resume}} als u dat wilt, en dan {{common.save}}.' },
      ],
      result: { fr: 'Les avis coupés n’arrivent plus ; avec le résumé, un seul courriel par jour reprend les autres. Un avis marqué {{notifpref.verrouille}} arrive toujours.', nl: 'Uitgeschakelde meldingen komen niet meer toe; met het overzicht herneemt één e-mail per dag de andere. Een melding met {{notifpref.verrouille}} komt altijd toe.' },
      shots: ['help-notifications'],
    },
    // 0.26.0 (étape 21 B, point 2 ; IMP-03, M-16) : toutes les listes.
    {
      title: { fr: 'Exporter ou imprimer une liste', nl: 'Een lijst exporteren of afdrukken' },
      when: { fr: 'Pour garder une liste dans un tableur ou l’avoir sur papier : demandes, patrimoine, équipes, ouvriers, prestataires, planning, catégories, journal, utilisateurs, services, tickets.', nl: 'Om een lijst in een rekenblad te bewaren of op papier te hebben: aanvragen, patrimonium, ploegen, arbeiders, aannemers, planning, categorieën, logboek, gebruikers, diensten, tickets.' },
      steps: [
        { fr: 'Réglez les filtres et la recherche de la liste.', nl: 'Stel de filters en de zoekopdracht van de lijst in.' },
        { fr: '{{export.bouton}}, puis {{export.xlsx}} ou {{export.csv}} ; ou {{impression.bouton}}.', nl: '{{export.bouton}}, en dan {{export.xlsx}} of {{export.csv}}; of {{impression.bouton}}.' },
      ],
      result: { fr: 'Le fichier reprend ce que vous voyez, avec vos droits, 5 000 lignes au plus ; l’export est noté au journal, sans son contenu. L’impression montre le tableau sans menu ni boutons ; une liste découpée en pages n’imprime que la page affichée et le dit.', nl: 'Het bestand neemt over wat u ziet, met uw rechten, hoogstens 5 000 regels; de export wordt in het logboek genoteerd, zonder de inhoud. De afdruk toont de tabel zonder menu of knoppen; een lijst in pagina’s drukt enkel de getoonde pagina af en zegt het.' },
    },
    // 0.22.0 (point 8 ; AID-01, standard 13.2) : documents de référence.
    {
      title: { fr: 'Trouver une procédure, un horaire ou un règlement', nl: 'Een procedure, een uurrooster of een reglement vinden' },
      when: { fr: 'Pour lire un document utile à votre travail : consigne de sécurité, procédure, horaire, règlement, contrat.', nl: 'Om een document te lezen dat nuttig is voor uw werk: veiligheidsinstructie, procedure, uurrooster, reglement, contract.' },
      acces: { entite: true },
      steps: [
        { fr: 'Dans le sommaire, groupe {{help.informations}}, cliquez sur {{help.documents}} ; tapez un mot dans {{help.search}} pour filtrer.', nl: 'Klik in de inhoud, groep {{help.informations}}, op {{help.documents}}; typ een woord in {{help.search}} om te filteren.' },
        { fr: 'Cliquez sur {{documents.telecharger}} ou {{documents.lien}}.', nl: 'Klik op {{documents.telecharger}} of {{documents.lien}}.' },
      ],
      result: { fr: 'Le fichier de votre langue s’ouvre ; s’il n’existe que dans l’autre langue, c’est indiqué à côté. Vous ne voyez que les documents que le service technique a ouverts à vos rôles.', nl: 'Het bestand in uw taal opent; als het alleen in de andere taal bestaat, staat dat ernaast. U ziet alleen de documenten die de technische dienst voor uw rollen opengesteld heeft.' },
      shots: ['help-documents'],
    },
    {
      title: { fr: 'Publier, remplacer ou retirer un document de référence', nl: 'Een referentiedocument publiceren, vervangen of intrekken' },
      when: { fr: 'Quand une procédure change ou qu’un nouveau document doit être lu par les agents ou les ouvriers.', nl: 'Wanneer een procedure verandert of een nieuw document door de medewerkers of de arbeiders gelezen moet worden.' },
      acces: { permission: 'documents:gerer' },
      steps: [
        { fr: 'Ouvrez {{help.documents}} (groupe {{help.informations}}), cliquez sur {{documents.ajouter}} : titres en français et en néerlandais, catégorie, rôles qui le voient, lien éventuel, puis {{common.save}}.', nl: 'Open {{help.documents}} (groep {{help.informations}}), klik op {{documents.ajouter}}: titels in het Frans en in het Nederlands, categorie, rollen die het zien, eventuele link, en daarna {{common.save}}.' },
        { fr: 'Rouvrez-le et cliquez sur {{documents.deposer}} : choisissez la langue du fichier (PDF, JPEG ou PNG, 10 Mo au plus). Un nouveau dépôt dans la même langue remplace l’ancien, qui reste visible pour vous.', nl: 'Open het opnieuw en klik op {{documents.deposer}}: kies de taal van het bestand (PDF, JPEG of PNG, hoogstens 10 MB). Een nieuwe toevoeging in dezelfde taal vervangt de oude, die voor u zichtbaar blijft.' },
        { fr: 'Pour le retirer, cliquez sur {{documents.retirer}} et donnez un motif. Activez {{documents.voir_retires}} pour le retrouver, puis {{documents.remettre}}.', nl: 'Om het in te trekken, klik op {{documents.retirer}} en geef een reden. Zet {{documents.voir_retires}} aan om het terug te vinden, en daarna {{documents.remettre}}.' },
      ],
      result: { fr: 'Le document apparaît aussitôt aux rôles choisis de votre entité. Sans rôle coché, personne d’autre ne le voit. Rien n’est supprimé.', nl: 'Het document verschijnt meteen voor de gekozen rollen van uw entiteit. Zonder aangevinkte rol ziet niemand anders het. Niets wordt verwijderd.' },
      errors: [{ problem: { fr: 'Un document Word est refusé.', nl: 'Een Word-document wordt geweigerd.' }, solution: { fr: 'Enregistrez-le en PDF depuis Word (Fichier, Enregistrer sous, PDF) et déposez le PDF.', nl: 'Sla het op als pdf vanuit Word (Bestand, Opslaan als, PDF) en voeg de pdf toe.' } }],
    },
    {
      title: { fr: "Imprimer le mode d'emploi", nl: 'De handleiding afdrukken' },
      when: { fr: 'Pour une formation ou une lecture sur papier.', nl: 'Voor een opleiding of om op papier te lezen.' },
      steps: [
        { fr: 'Cliquez sur {{help.print}} : une page s’ouvre avec tout déplié.', nl: 'Klik op {{help.print}}: een pagina opent met alles uitgeklapt.' },
        { fr: "Choisissez l'imprimante ou l'enregistrement en PDF.", nl: 'Kies de printer of opslaan als pdf.' },
      ],
      result: { fr: 'Les parcours, les fiches de vos écrans, les questions et les informations sont imprimés, procédures dépliées.', nl: 'De trajecten, de fiches van uw schermen, de vragen en de informatie worden afgedrukt, met uitgeklapte procedures.' },
    },
    {
      title: { fr: 'Ajouter, corriger ou retirer une question de la FAQ', nl: 'Een vraag van de FAQ toevoegen, verbeteren of intrekken' },
      acces: { ou: [{ admin: true }, { permission: 'faq:gerer' }] },
      when: { fr: 'Quand une même question revient souvent.', nl: 'Wanneer dezelfde vraag vaak terugkomt.' },
      steps: [
        { fr: 'Dans le sommaire, groupe {{help.questions_generales}}, cliquez sur {{help.faq}}, puis sur {{help.faq.add}}.', nl: 'Klik in de inhoud, groep {{help.questions_generales}}, op {{help.faq}}, en daarna op {{help.faq.add}}.' },
        { fr: "Choisissez l'écran concerné, encodez la question et la réponse en français et en néerlandais, puis {{common.save}}.", nl: 'Kies het betrokken scherm, vul de vraag en het antwoord in het Frans en in het Nederlands in, en daarna {{common.save}}.' },
        { fr: 'Pour corriger ou retirer, ouvrez la question : {{common.edit}} ou {{faq.remove}} avec un motif ; {{faq.voir_retirees}} permet de la rétablir.', nl: 'Om te verbeteren of in te trekken, opent u de vraag: {{common.edit}} of {{faq.remove}} met een reden; {{faq.voir_retirees}} laat toe ze te herstellen.' },
      ],
      result: { fr: "Le service technique écrit pour son entité active ; l'administrateur aussi pour les deux entités à la fois. Rien n'est supprimé.", nl: 'De technische dienst schrijft voor zijn actieve entiteit; de beheerder ook voor beide entiteiten tegelijk. Niets wordt verwijderd.' },
    },
  ],
  faq: [
    // 0.25.0 (étape 21 A, point 2 ; NOT-03, NOT-05).
    { q: { fr: 'Je reçois trop de courriels : comment en recevoir moins ?', nl: 'Ik ontvang te veel e-mails: hoe ontvang ik er minder?' }, a: { fr: 'Ouvrez le menu de votre nom, en haut à droite, puis {{notifpref.titre}} : coupez la cloche ou le courriel des avis qui ne vous servent pas, ou choisissez {{notifpref.resume}} (un seul courriel par jour). Les avis urgents (danger, garde) arrivent toujours.', nl: 'Open het menu met uw naam, rechtsboven, en dan {{notifpref.titre}}: schakel de bel of de e-mail uit van de meldingen die u niet nodig hebt, of kies {{notifpref.resume}} (één e-mail per dag). Dringende meldingen (gevaar, wacht) komen altijd toe.' } },
    // 0.25.0 (étape 21 A, point 0 ; DV-219) : dictée par le clavier du téléphone.
    { q: { fr: 'Comment dicter au lieu de taper ?', nl: 'Hoe dicteren in plaats van typen?' }, a: { fr: 'Touchez le champ, puis le micro du clavier : sur Android, celui du clavier Google (en haut à droite du clavier) ; sur iPhone, celui en bas à droite du clavier. Parlez, puis relisez le texte avant d’enregistrer : la dictée se trompe sur les noms et les numéros. Sans réseau, elle peut ne pas fonctionner : tapez le texte. L’application n’enregistre aucun son ; la dictée est celle du téléphone.', nl: 'Tik op het veld en daarna op de microfoon van het toetsenbord: op Android die van het Google-toetsenbord (rechtsboven op het toetsenbord); op iPhone die rechtsonder op het toetsenbord. Spreek en herlees daarna de tekst vóór u opslaat: de dicteerfunctie vergist zich bij namen en nummers. Zonder netwerk werkt ze misschien niet: typ dan de tekst. De toepassing neemt geen geluid op; de dicteerfunctie is die van de telefoon.' } },
    // 0.18.0 (point 5 ; AID-02, AID-03).
    { q: { fr: 'L’assistant ne comprend pas ma question.', nl: 'De assistent begrijpt mijn vraag niet.' }, a: { fr: 'Il reconnaît des mots, pas des phrases : essayez deux ou trois mots, par exemple « exporter », « où en est », « fuite ». Sans réponse, il propose les fiches du mode d’emploi qui en parlent.', nl: 'Hij herkent woorden, geen zinnen: probeer twee of drie woorden, bijvoorbeeld « exporteren », « waar staat », « lek ». Zonder antwoord stelt hij de fiches van de handleiding voor die erover gaan.' } },
  ],
  seeAlso: ['tickets'],
  shots: [
    // 0.18.0 (point 5) : assistant ouvert, question de suivi posée ; sans repère (fenêtre fixe, les repères sont posés dans la page).
    { id: 'help-assistant', path: '/help', assistant: true, actions: [{ clickSel: '.chatbot-widget button' }, { wait: 400 }, { fill: { sel: '.chatbot-widget input', value: 'où en est ma demande' } }, { clickSel: '.chatbot-widget .ant-space-compact .ant-btn-primary' }, { wait: 1200 }], caption: { fr: 'L’assistant et vos demandes', nl: 'De assistent en uw aanvragen' } },
    // 0.22.0 (point 8) : documents de référence, avec un document de démonstration (groupe « Informations » depuis la 0.28.0).
    { id: 'help-documents', path: '/help?onglet=documents', marks: [{ sel: '.documents-reference .document-ligne' }, { sel: '.documents-reference .document-telecharger' }], caption: { fr: 'Documents de référence', nl: 'Referentiedocumenten' } },
    // 0.25.0 (point 2) : « Mes notifications », depuis le menu de la personne.
    { id: 'help-notifications', path: '/help', actions: [{ clickSel: '.app-compte' }, { wait: 500 }, { clickSel: '.ant-dropdown-menu-item[data-menu-id$="-notifications"]' }, { wait: 1000 }], clip: 'modal',
      marks: [{ sel: '#notifpref-resume' }, { sel: '.notifpref-table' }], caption: { fr: 'Mes notifications', nl: 'Mijn meldingen' } },
    // 0.28.0 (kit de Renaud) : sommaire à gauche, contenu à droite ; un parcours pas à pas ouvert.
    { id: 'help-overview', path: '/help?fiche=demandes-entite', marks: [{ sel: '.help-search' }, { sel: '.app-help-menu' }, { sel: '.app-help-main' }], caption: { fr: "Mode d'emploi", nl: 'Handleiding' } },
    { id: 'help-parcours', path: '/help?parcours=traiter', marks: [{ sel: '.app-help-menu .ant-menu-item-selected' }, { sel: '.app-help-journey' }], caption: { fr: 'Un parcours pas à pas', nl: 'Een traject stap voor stap' } }],
};
export default topic;
