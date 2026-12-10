/** Fiche d'aide « Demandes de l'entité » : tableau de bord, liste du service et qualification (GES-01 à 04, PRI-01, 03 ; 0.12.0). 0.14.0 : cycle de vie (CYC-01, CLO-01, PRI-03, SUI-06).
 * 0.16.0 : encoder, regrouper, découper, colonnes par état (GES-03, GES-05, GES-06).
 * 0.20.0 : tâches d'une demande, affectation et ouvriers proposés, filtres Équipe et Ouvrier (CYC-03, PLA-01, PLA-02, GES-02).
 * 0.26.0 : actions groupées, fiche fille, impact et urgence, impression, clôture automatique et escalade (GES-07, GES-10, PRI-05, M-16, CLO-02, PRI-04). */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'demandes-entite', path: '/demandes-entite', group: 'service', titleKey: 'nav.demandes.entite', roles: ['gestionnaire', 'responsable'],
  acces: { module: 'demandes', permission: 'demandes:entite' },
  purpose: {
    fr: "L'écran de travail du service technique : toutes les demandes de l'entité active, le tableau de bord, et la qualification de chaque demande (catégorie, corps de métier, lieu, priorité, consignes).",
    nl: 'Het werkscherm van de technische dienst: alle aanvragen van de actieve entiteit, het dashboard, en de kwalificatie van elke aanvraag (categorie, plaats, prioriteit, instructies).',
  },
  layout: [
    { fr: '[[1]] Le tableau de bord : à qualifier (rouvertes comprises), en retard, P1 et P2 ouvertes, échéance dans les deux jours ouvrés, en attente depuis longtemps, à clôturer ; un clic filtre la liste.', nl: '[[1]] Het dashboard: te kwalificeren (heropende inbegrepen), te laat, open P1 en P2, vervaldag binnen twee werkdagen, lang in wacht, af te sluiten; een klik filtert de lijst.' },
    { fr: '[[2]] Les filtres, la recherche et les vues enregistrées.', nl: '[[2]] De filters, het zoeken en de opgeslagen weergaven.' },
    { fr: '[[3]] La liste : un clic sur un titre de colonne trie, un clic sur un numéro ouvre la fiche.', nl: '[[3]] De lijst: een klik op een kolomtitel sorteert, een klik op een nummer opent de fiche.' },
  ],
  overviewShot: 'demandes-entite-overview',
  procedures: [
    // 0.20.0 (point 5 ; CYC-03, DV-160) : tâches d'une demande.
    {
      title: { fr: 'Découper le travail en tâches', nl: 'Het werk in taken opdelen' },
      when: { fr: 'Quand une demande demande plusieurs métiers ou plusieurs passages (par exemple un électricien, puis un plafonneur).', nl: 'Wanneer een aanvraag meerdere vakgebieden of meerdere bezoeken vraagt (bijvoorbeeld een elektricien, dan een plafonneerder).' },
      steps: [
        { fr: 'Ouvrez la fiche de la demande ; la section « Tâches » est sous la description.', nl: 'Open de fiche van de aanvraag; de sectie « Taken » staat onder de beschrijving.' },
        { fr: 'Cliquez sur {{tache.ajouter}} : dites ce qu’il faut faire, les consignes à l’ouvrier, le corps de métier (celui de la demande est proposé) et la durée estimée en heures.', nl: 'Klik op {{tache.ajouter}}: zeg wat er moet gebeuren, de instructies voor de arbeider, het vakgebied (dat van de aanvraag wordt voorgesteld) en de geschatte duur in uren.' },
        { fr: 'Au fil du travail : {{tache.action.en_cours}}, puis {{tache.action.terminee}} ; {{tache.action.annulee}} demande un motif.', nl: 'Naarmate het werk vordert: {{tache.action.en_cours}}, dan {{tache.action.terminee}}; {{tache.action.annulee}} vraagt een reden.' },
        // 0.21.0 (point 1 ; DV-164 R5) : heures réelles.
        { fr: '{{tache.action.en_cours}} note l’heure de début et {{tache.action.terminee}} l’heure de fin. Si la tâche n’a pas été démarrée dans l’application, {{tache.action.terminee}} ouvre {{tache.heures.titre}} : corrigez le {{tache.heures.debut}} et la {{tache.heures.fin}}, préremplis à maintenant.', nl: '{{tache.action.en_cours}} noteert het beginuur en {{tache.action.terminee}} het einduur. Werd de taak niet gestart in de toepassing, dan opent {{tache.action.terminee}} {{tache.heures.titre}}: verbeter het {{tache.heures.debut}} en het {{tache.heures.fin}}, vooraf ingevuld op nu.' },
      ],
      result: { fr: 'La demande passe « En cours » quand une tâche démarre, et « Travaux terminés » quand toutes ses tâches sont terminées ou annulées (au moins une terminée), qu’elle soit qualifiée, planifiée, en cours, en attente ou rouverte. Une tâche ne démarre et ne se termine qu’une fois la demande qualifiée. Le demandeur ne voit jamais les tâches.', nl: 'De aanvraag wordt « Bezig » wanneer een taak start, en « Werken beëindigd » wanneer al haar taken beëindigd of geannuleerd zijn (minstens één beëindigd), of ze nu gekwalificeerd, gepland, bezig, in wacht of heropend is. Een taak start en eindigt pas als de aanvraag gekwalificeerd is. De aanvrager ziet de taken nooit.' },
      shots: ['demandes-entite-taches'],
      errors: [
        { problem: { fr: '« Travaux terminés » n’est pas proposé.', nl: '« Werken beëindigd » wordt niet voorgesteld.' }, solution: { fr: 'Une tâche est encore à faire ou en cours : terminez-la ou annulez-la.', nl: 'Een taak is nog te doen of bezig: beëindig of annuleer ze.' } },
        { problem: { fr: '« La fin doit venir après le début » ou « Cette heure est dans le futur ».', nl: '« Het einde moet na het begin komen » of « Dit uur ligt in de toekomst ».' }, solution: { fr: 'Les heures notées sont celles du travail réel : la fin vient après le début et aucune n’est après maintenant.', nl: 'De genoteerde uren zijn die van het werkelijke werk: het einde komt na het begin en geen enkel ligt na nu.' } },
        // 0.21.1 (DV-173) : texte tapé que le champ n'a pas retenu ; 0.21.2 (DV-177) : calendrier par l'icône sur ordinateur.
        { problem: { fr: '« Date ou heure non retenue ».', nl: '« Datum of uur niet aanvaard ».' }, solution: { fr: 'Le texte tapé n’est pas une date et une heure valables (format JJ/MM/AAAA HH:MM, jamais dans le futur) : rien n’a été enregistré. Retapez-le, ou choisissez-le dans le calendrier, qui s’ouvre par l’icône à gauche du champ, puis {{tache.action.terminee}}.', nl: 'De getypte tekst is geen geldige datum en uur (vorm DD/MM/JJJJ UU:MM, nooit in de toekomst): er werd niets opgeslagen. Typ het opnieuw, of kies het in de kalender, die opent via het pictogram links van het veld, dan {{tache.action.terminee}}.' } },
        // 0.21.3 (DV-181) : tâche sur une demande à qualifier.
        { problem: { fr: '« Qualifiez d’abord la demande ».', nl: '« Kwalificeer eerst de aanvraag ».' }, solution: { fr: 'La demande est encore « À qualifier » : on peut préparer et affecter ses tâches, pas les démarrer ni les terminer. Qualifiez-la, puis démarrez la tâche.', nl: 'De aanvraag moet nog gekwalificeerd worden: haar taken kunnen voorbereid en toegewezen worden, niet gestart of beëindigd. Kwalificeer ze en start dan de taak.' } },
        { problem: { fr: 'Plus de bouton sur les tâches.', nl: 'Geen knoppen meer bij de taken.' }, solution: { fr: 'La demande est « Travaux terminés » ou fermée. Repassez-la « En cours » pour rouvrir ou ajouter une tâche.', nl: 'De aanvraag is « Werken beëindigd » of afgesloten. Zet ze terug op « Bezig » om een taak te heropenen of toe te voegen.' } },
      ],
    },
    // 0.20.0 (point 5 ; PLA-01, PLA-02, DV-161, DV-162) : affectation et ouvriers proposés.
    {
      title: { fr: 'Affecter une tâche à des ouvriers ou à une équipe', nl: 'Een taak toewijzen aan arbeiders of aan een ploeg' },
      when: { fr: 'Pour dire qui fait la tâche et quand.', nl: 'Om te zeggen wie de taak uitvoert en wanneer.' },
      steps: [
        { fr: 'Sur la tâche, cliquez sur {{tache.action.affecter}}.', nl: 'Klik bij de taak op {{tache.action.affecter}}.' },
        { fr: 'Choisissez {{tache.qui.ouvriers}} (dix au plus) ou {{tache.qui.equipe}} ; {{tache.qui.personne}} retire l’affectation.', nl: 'Kies {{tache.qui.ouvriers}} (hoogstens tien) of {{tache.qui.equipe}}; {{tache.qui.personne}} verwijdert de toewijzing.' },
        { fr: 'Choisissez la date, puis l’heure de début si besoin. La liste « Ouvriers proposés » se met à jour : même corps de métier d’abord, puis ceux qui travaillent ce jour, puis les moins chargés. {{tache.proposes.choisir}} ajoute l’ouvrier.', nl: 'Kies de datum, en zo nodig het beginuur. De lijst « Voorgestelde arbeiders » wordt bijgewerkt: eerst hetzelfde vakgebied, dan wie die dag werkt, dan de minst belasten. {{tache.proposes.choisir}} voegt de arbeider toe.' },
        { fr: 'Cliquez sur {{common.save}}.', nl: 'Klik op {{common.save}}.' },
      ],
      result: { fr: 'Avec une date, la demande passe « Planifiée » ; le demandeur lit « Intervention prévue le … », jamais le nom des ouvriers. Sans plus aucune date, elle revient « Qualifiée ».', nl: 'Met een datum wordt de aanvraag « Gepland »; de aanvrager leest « Interventie gepland op … », nooit de naam van de arbeiders. Zonder enige datum wordt ze opnieuw « Gekwalificeerd ».' },
      shots: ['demandes-entite-affecter'],
      errors: [
        { problem: { fr: 'Message « Cette personne ne peut pas recevoir la tâche ».', nl: 'Melding « Deze persoon kan de taak niet krijgen ».' }, solution: { fr: 'Elle doit avoir le rôle Ouvrier ou Chef d’équipe dans l’entité (Utilisateurs).', nl: 'Ze moet de rol Arbeider of Ploegbaas hebben in de entiteit (Gebruikers).' } },
        { problem: { fr: 'Un ouvrier est marqué « Ne travaille pas ce jour ».', nl: 'Een arbeider is gemarkeerd « Werkt die dag niet ».' }, solution: { fr: 'Le jour est hors de l’horaire de son équipe ou de l’entité (week-end, jour férié, fermeture).', nl: 'De dag valt buiten het uurrooster van zijn ploeg of van de entiteit (weekend, feestdag, sluiting).' } },
        // 0.21.0 (points 2 et 4 ; PLA-04, PLA-06).
        { problem: { fr: 'Un ouvrier est marqué {{tache.proposes.absent}}.', nl: 'Een arbeider is gemarkeerd {{tache.proposes.absent}}.' }, solution: { fr: 'Une absence (congé, formation…) est notée dans sa fiche, {{nav.equipes}}, onglet Ouvriers. Il reste choisissable, mais un avertissement le rappelle.', nl: 'Een afwezigheid (verlof, opleiding…) is genoteerd in zijn fiche, {{nav.equipes}}, tabblad Arbeiders. Hij blijft kiesbaar, maar een waarschuwing herinnert eraan.' } },
        { problem: { fr: 'Après l’enregistrement, un message commence par {{planning.conflit.titre}}', nl: 'Na het opslaan begint een melding met {{planning.conflit.titre}}' }, solution: { fr: 'L’affectation est enregistrée, mais un ouvrier est absent, ne travaille pas ce jour ou a plus d’heures prévues que son horaire. Changez la date ou la personne si besoin, ici ou dans {{nav.planning}}.', nl: 'De toewijzing is opgeslagen, maar een arbeider is afwezig, werkt die dag niet of heeft meer geplande uren dan zijn uurrooster. Verander zo nodig de datum of de persoon, hier of in {{nav.planning}}.' } },
      ],
    },
    // 0.20.0 (point 5 ; GES-02, DV-163) : filtres Équipe et Ouvrier.
    {
      title: { fr: 'Voir le travail d’une équipe ou d’un ouvrier', nl: 'Het werk van een ploeg of een arbeider bekijken' },
      when: { fr: 'Pour préparer la journée d’une équipe ou répondre à « qu’a-t-il à faire ? ».', nl: 'Om de dag van een ploeg voor te bereiden of te antwoorden op « wat moet hij doen? ».' },
      steps: [
        { fr: 'Dans les filtres, choisissez {{gest.filtre.equipe}} ou {{gest.filtre.ouvrier}}.', nl: 'Kies in de filters {{gest.filtre.equipe}} of {{gest.filtre.ouvrier}}.' },
        { fr: 'Enregistrez la vue pour la retrouver demain ; l’export reprend le même filtre.', nl: 'Sla de weergave op om ze morgen terug te vinden; de export neemt dezelfde filter over.' },
      ],
      result: { fr: 'Équipe : les demandes dont une tâche non annulée est confiée à l’équipe ou à l’un de ses membres. Ouvrier : confiée à lui ou à une de ses équipes.', nl: 'Ploeg: de aanvragen waarvan een niet-geannuleerde taak is toevertrouwd aan de ploeg of aan een van haar leden. Arbeider: toevertrouwd aan hem of aan een van zijn ploegen.' },
      shots: ['demandes-entite-filtre-equipe'],
    },
    // 0.18.0 (point 5 ; IMP-03) : export de la liste.
    {
      title: { fr: 'Exporter ou imprimer la liste', nl: 'De lijst exporteren of afdrukken' },
      when: { fr: 'Pour garder, trier ou transmettre les demandes de l’entité dans un tableur, ou les avoir sur papier.', nl: 'Om de aanvragen van de entiteit in een rekenblad te bewaren, te sorteren of door te geven, of ze op papier te hebben.' },
      steps: [
        { fr: 'Réglez les filtres et la recherche : le fichier reprend exactement ce que la liste montre.', nl: 'Stel de filters en de zoekopdracht in: het bestand neemt precies over wat de lijst toont.' },
        { fr: 'Cliquez sur {{export.bouton}}, puis sur {{export.xlsx}} ou {{export.csv}}.', nl: 'Klik op {{export.bouton}} en dan op {{export.xlsx}} of {{export.csv}}.' },
        { fr: 'Ouvrez le fichier téléchargé ; sur iPhone, il est dans Fichiers, sur Android dans Téléchargements.', nl: 'Open het gedownloade bestand; op iPhone staat het in Bestanden, op Android in Downloads.' },
        { fr: 'Pour le papier, cliquez sur {{impression.bouton}} : la page affichée s’imprime sans menu ni boutons, avec la date d’impression.', nl: 'Voor papier klikt u op {{impression.bouton}}: de getoonde pagina wordt afgedrukt zonder menu of knoppen, met de afdrukdatum.' },
      ],
      result: { fr: 'Un fichier au nom de la liste, de l’entité et du jour, colonnes dans votre langue, 5 000 lignes au plus. L’export est noté au journal, sans son contenu. L’impression ne reprend que la page affichée et le dit ; la liste complète passe par l’export.', nl: 'Een bestand met de naam van de lijst, de entiteit en de dag, kolommen in uw taal, hoogstens 5 000 regels. De export wordt in het logboek genoteerd, zonder de inhoud. De afdruk neemt enkel de getoonde pagina over en zegt het; de volledige lijst gaat via de export.' },
      shots: ['demandes-entite-export'],
      errors: [{ problem: { fr: 'Message « Plus de 5 000 lignes ».', nl: 'Melding « Meer dan 5 000 regels ».' }, solution: { fr: 'Ajoutez un filtre ou une recherche, puis exportez de nouveau.', nl: 'Voeg een filter of een zoekopdracht toe en exporteer opnieuw.' } }],
    },
    {
      title: { fr: 'Trier les demandes du jour', nl: 'De aanvragen van de dag sorteren' },
      when: { fr: 'Chaque matin, pour voir ce qui presse.', nl: 'Elke ochtend, om te zien wat dringend is.' },
      steps: [
        { fr: 'Cliquez sur un compteur du tableau de bord, par exemple « à qualifier » ou « en retard ».', nl: 'Klik op een teller van het dashboard, bijvoorbeeld « te kwalificeren » of « te laat ».' },
        { fr: 'Affinez par état, priorité, catégorie (un domaine compte toutes ses natures), bâtiment (un site compte tous ses bâtiments), source ou danger ; cherchez un numéro, un mot, un lieu ou un demandeur.', nl: 'Verfijn op status, prioriteit, categorie (een domein telt al zijn soorten), gebouw (een site telt al zijn gebouwen), bron of gevaar; zoek een nummer, een woord, een plaats of een aanvrager.' },
        { fr: 'Pour garder ces filtres, cliquez sur {{gest.vue.enregistrer}} et nommez-la ; elle revient dans {{gest.vue}}, pour vous seul.', nl: 'Om deze filters te bewaren, klik op {{gest.vue.enregistrer}} en geef ze een naam; ze komt terug in {{gest.vue}}, enkel voor u.' },
      ],
      result: { fr: 'Les filtres restent dans l’adresse de la page : un lien envoyé à un collègue montre la même liste. « En retard » est en rouge quand l’échéance qui compte est passée.', nl: 'De filters blijven in het adres van de pagina: een link naar een collega toont dezelfde lijst. « Te laat » staat in het rood wanneer de geldende vervaldag voorbij is.' },
    },
    {
      title: { fr: 'Qualifier une demande', nl: 'Een aanvraag kwalificeren' },
      when: { fr: 'Pour chaque demande « À qualifier ».', nl: 'Voor elke aanvraag « Te kwalificeren ».' },
      steps: [
        { fr: 'Ouvrez la fiche et cliquez sur {{qualif.envoyer}}.', nl: 'Open de fiche en klik op {{qualif.envoyer}}.' },
        { fr: 'Vérifiez la catégorie et le lieu, avec la photo de l’endroit en tête du formulaire ; corrigez-les si le demandeur s’est trompé.', nl: 'Controleer de categorie en de plaats, met de foto van de plek bovenaan het formulier; verbeter ze als de aanvrager zich vergiste.' },
        { fr: 'Gardez le {{qualif.corps}} proposé par la catégorie, ou choisissez-en un autre.', nl: 'Behoud het {{qualif.corps}} dat de categorie voorstelt, of kies een ander.' },
        { fr: 'Si vous voulez l’aide de la matrice, choisissez {{qualif.impact}} et {{qualif.urgence}} : la priorité proposée devient celle que l’entité a réglée pour ce couple ({{qualif.proposee.matrice}}).', nl: 'Wilt u de hulp van de matrix, kies dan {{qualif.impact}} en {{qualif.urgence}}: de voorgestelde prioriteit wordt die welke de entiteit voor dit paar heeft ingesteld ({{qualif.proposee.matrice}}).' },
        { fr: 'Confirmez la priorité proposée, ou changez-la et écrivez {{qualif.motif}}.', nl: 'Bevestig de voorgestelde prioriteit, of wijzig ze en vul {{qualif.motif}} in.' },
        { fr: 'Estimez la durée et écrivez {{qualif.consignes}}, puis cliquez sur {{qualif.enregistrer}}.', nl: 'Schat de duur en vul {{qualif.consignes}} in, en klik daarna op {{qualif.enregistrer}}.' },
      ],
      result: { fr: 'La demande passe à « Qualifiée » ; le demandeur voit « Prise en charge » et le délai recalculé, jamais vos consignes ni le motif.', nl: 'De aanvraag gaat naar « Gekwalificeerd »; de aanvrager ziet « In behandeling » en de herberekende termijn, nooit uw instructies of de reden.' },
      errors: [{ problem: { fr: 'L’enregistrement est refusé.', nl: 'Het opslaan wordt geweigerd.' }, solution: { fr: 'Une priorité changée exige son motif ; une priorité P4 exige la date convenue avec le demandeur ; l’impact et l’urgence se choisissent ensemble ({{qualif.matrice.effacer}} retire les deux).', nl: 'Een gewijzigde prioriteit vereist een reden; een prioriteit P4 vereist de met de aanvrager afgesproken datum; impact en urgentie worden samen gekozen ({{qualif.matrice.effacer}} verwijdert beide).' } }],
      shots: ['demandes-entite-qualifier'],
    },
    // 0.26.0 (étape 21 B, points 0 et 1 ; GES-07, GES-10).
    {
      title: { fr: 'Traiter plusieurs demandes d’un coup', nl: 'Meerdere aanvragen tegelijk behandelen' },
      when: { fr: 'Quand la même action vaut pour plusieurs demandes : un ouvrier pour toute une série, une mise en attente pour la même pièce, des clôtures en fin de semaine.', nl: 'Wanneer dezelfde actie voor meerdere aanvragen geldt: één arbeider voor een hele reeks, een wachttijd voor hetzelfde onderdeel, afsluitingen op het einde van de week.' },
      steps: [
        { fr: 'Dans la liste, cochez les demandes (celles de la page affichée) ; la barre {{groupe.titre}}, au-dessus de la liste, en donne le nombre et ses boutons deviennent actifs.', nl: 'Vink de aanvragen aan in de lijst (die van de getoonde pagina); de balk {{groupe.titre}}, boven de lijst, toont hun aantal en de knoppen worden actief.' },
        { fr: 'Choisissez {{groupe.affecter}}, {{groupe.priorite}}, {{groupe.attente}} ou {{groupe.cloturer}}, remplissez la fenêtre, puis appliquez.', nl: 'Kies {{groupe.affecter}}, {{groupe.priorite}}, {{groupe.attente}} of {{groupe.cloturer}}, vul het venster in en pas toe.' },
      ],
      result: { fr: 'Chaque demande passe par les mêmes contrôles que seule. La fenêtre dit combien ont été traitées et, pour chaque demande refusée, pourquoi ; les refusées restent cochées.', nl: 'Elke aanvraag doorloopt dezelfde controles als alleen. Het venster zegt hoeveel er behandeld zijn en, voor elke geweigerde aanvraag, waarom; de geweigerde blijven aangevinkt.' },
      shots: ['demandes-entite-groupe'],
    },
    {
      title: { fr: 'Créer une fiche fille pour un travail complémentaire', nl: 'Een dochterfiche aanmaken voor bijkomend werk' },
      when: { fr: 'Quand l’ouvrier découvre sur place un autre travail à faire (par exemple une fuite derrière le radiateur à remplacer).', nl: 'Wanneer de arbeider ter plaatse ander werk ontdekt (bijvoorbeeld een lek achter de te vervangen radiator).' },
      steps: [
        { fr: 'Ouvrez la fiche de la demande et cliquez sur {{fille.bouton}}.', nl: 'Open de fiche van de aanvraag en klik op {{fille.bouton}}.' },
        { fr: 'Décrivez le travail ; gardez {{fille.comme_mere}} pour la catégorie et le lieu, ou changez-les ; {{fille.envoyer}}.', nl: 'Beschrijf het werk; behoud {{fille.comme_mere}} voor de categorie en de plaats, of wijzig ze; {{fille.envoyer}}.' },
      ],
      result: { fr: 'Une demande nouvelle, avec son propre numéro, au nom du demandeur de la demande mère, qui en est averti. Les deux fiches se citent ; chacune suit son propre cycle.', nl: 'Een nieuwe aanvraag, met een eigen nummer, op naam van de aanvrager van de moederaanvraag, die verwittigd wordt. Beide fiches verwijzen naar elkaar; elk volgt haar eigen cyclus.' },
      shots: ['demandes-entite-fille'],
    },
    // 0.16.0 (étapes 11 et 12 ; GES-03, GES-05, GES-06).
    {
      title: { fr: 'Travailler en colonnes par état', nl: 'Werken in kolommen per status' },
      when: { fr: 'Pour voir d’un coup d’œil où en est chaque demande et la faire avancer.', nl: 'Om in één oogopslag te zien waar elke aanvraag staat en ze verder te helpen.' },
      steps: [
        { fr: 'Au-dessus de la liste, choisissez {{colonnes.titre}} ; les filtres restent appliqués.', nl: 'Kies boven de lijst {{colonnes.titre}}; de filters blijven toegepast.' },
        { fr: 'Glissez une carte vers une autre colonne : seules les colonnes permises s’éclairent. Au doigt ou au clavier, utilisez {{colonnes.deplacer}} sur la carte.', nl: 'Sleep een kaart naar een andere kolom: enkel de toegestane kolommen lichten op. Met de vinger of het toetsenbord gebruikt u {{colonnes.deplacer}} op de kaart.' },
        { fr: 'La fiche s’ouvre avec le formulaire du passage : complétez-le et confirmez.', nl: 'De fiche opent met het formulier van de overgang: vul het aan en bevestig.' },
      ],
      result: { fr: 'Rien ne change sans votre confirmation. Sur téléphone, une colonne à la fois : choisissez-la dans les boutons du haut, avec son nombre de demandes.', nl: 'Niets verandert zonder uw bevestiging. Op de telefoon één kolom tegelijk: kies ze in de knoppen bovenaan, met haar aantal aanvragen.' },
      shots: ['demandes-entite-colonnes'],
    },
    {
      title: { fr: 'Regrouper des demandes qui signalent le même problème', nl: 'Aanvragen samenvoegen die hetzelfde probleem melden' },
      when: { fr: 'Quand deux agents signalent la même panne dans deux demandes.', nl: 'Wanneer twee medewerkers dezelfde panne in twee aanvragen melden.' },
      steps: [
        { fr: 'Ouvrez la demande à fermer et cliquez sur {{cycle.action.fusionnee}}.', nl: 'Open de aanvraag die afgesloten moet worden en klik op {{cycle.action.fusionnee}}.' },
        { fr: 'Choisissez la demande principale dans {{fusion.proposees}}, ou cherchez-la par numéro, texte ou lieu.', nl: 'Kies de hoofdaanvraag in {{fusion.proposees}}, of zoek ze op nummer, tekst of plaats.' },
        { fr: 'Lisez ce qui va se passer, ajoutez au besoin un commentaire pour le demandeur, puis confirmez.', nl: 'Lees wat er zal gebeuren, voeg zo nodig een commentaar voor de aanvrager toe, en bevestig.' },
      ],
      result: { fr: 'La demande est fermée et renvoie vers la principale ; son demandeur, son bénéficiaire et les personnes qui la suivaient suivent la principale. La fiche de la principale liste {{fusion.regroupees}}.', nl: 'De aanvraag is afgesloten en verwijst naar de hoofdaanvraag; haar aanvrager, haar begunstigde en wie ze volgde, volgen de hoofdaanvraag. De fiche van de hoofdaanvraag toont {{fusion.regroupees}}.' },
      errors: [{ problem: { fr: 'La demande principale voulue n’est pas proposée.', nl: 'De gewenste hoofdaanvraag wordt niet voorgesteld.' }, solution: { fr: 'Elle est fermée, en validation chez un chef de service, ou dans l’autre entité : on ne regroupe que dans une demande ouverte de la même entité.', nl: 'Ze is afgesloten, ter goedkeuring bij een diensthoofd, of in de andere entiteit: men voegt enkel samen in een open aanvraag van dezelfde entiteit.' } }],
      shots: ['demandes-entite-regrouper'],
    },
    {
      title: { fr: 'Découper une demande qui signale plusieurs problèmes', nl: 'Een aanvraag opsplitsen die meerdere problemen meldt' },
      when: { fr: 'Quand une demande mélange des travaux différents, par exemple une lampe et un robinet.', nl: 'Wanneer een aanvraag verschillende werken mengt, bijvoorbeeld een lamp en een kraan.' },
      steps: [
        { fr: 'Ouvrez la demande et cliquez sur {{decoupage.bouton}}.', nl: 'Open de aanvraag en klik op {{decoupage.bouton}}.' },
        { fr: 'La demande garde son premier problème. Pour chaque autre, décrivez-le ; changez la catégorie ou le lieu s’il le faut. {{decoupage.ajouter}} pour un problème de plus (cinq au plus).', nl: 'De aanvraag behoudt haar eerste probleem. Beschrijf elk ander probleem; wijzig zo nodig de categorie of de plaats. {{decoupage.ajouter}} voor een probleem meer (hoogstens vijf).' },
        { fr: 'Ajoutez au besoin un commentaire pour le demandeur, puis créez les demandes.', nl: 'Voeg zo nodig een commentaar voor de aanvrager toe en maak de aanvragen aan.' },
      ],
      result: { fr: 'Chaque problème reçoit son numéro, au nom du même demandeur, « À qualifier », avec les délais comptés depuis la demande d’origine. La fiche d’origine liste {{decoupage.issues}} ; corrigez au besoin sa description en la qualifiant.', nl: 'Elk probleem krijgt zijn nummer, op naam van dezelfde aanvrager, « Te kwalificeren », met de termijnen geteld vanaf de oorspronkelijke aanvraag. De oorspronkelijke fiche toont {{decoupage.issues}}; pas zo nodig haar beschrijving aan bij de kwalificatie.' },
      shots: ['demandes-entite-decouper'],
    },
    {
      title: { fr: 'Encoder une demande reçue par téléphone ou par courriel', nl: 'Een aanvraag invoeren die per telefoon of e-mail ontvangen werd' },
      when: { fr: 'Quand un agent vous signale un problème sans passer par l’application.', nl: 'Wanneer een medewerker u een probleem meldt zonder de toepassing te gebruiken.' },
      steps: [
        { fr: 'Cliquez sur {{encoder.bouton}}, puis suivez la fiche d’aide de cet écran.', nl: 'Klik op {{encoder.bouton}} en volg daarna de helpfiche van dat scherm.' },
      ],
      result: { fr: 'La demande est au nom de l’agent, qui la suit comme les siennes.', nl: 'De aanvraag staat op naam van de medewerker, die ze volgt zoals de zijne.' },
    },
    // 0.15.0 (point 6 ; SUI-04, GES-08, GES-09, SUI-09) : répondre, notes internes et mentions, suivre.
    {
      title: { fr: 'Répondre au demandeur, avec un modèle si besoin', nl: 'De aanvrager antwoorden, zo nodig met een model' },
      when: { fr: 'Quand le demandeur a écrit ({{bord.messages_a_lire}}) ou qu’il vous manque une précision.', nl: 'Wanneer de aanvrager schreef ({{bord.messages_a_lire}}) of u een verduidelijking mist.' },
      steps: [
        { fr: 'Ouvrez la fiche : {{fil.titre}} est sous la fiche ; le fil est marqué lu quand il s’affiche.', nl: 'Open de fiche: {{fil.titre}} staat onder de fiche; de berichten worden als gelezen gemarkeerd wanneer ze verschijnen.' },
        { fr: 'Laissez {{fil.public}} ; {{fil.modele}} ajoute un texte prêt, dans la langue de la demande, avec le numéro, le lieu et le prénom. Relisez et complétez.', nl: 'Laat {{fil.public}} staan; {{fil.modele}} voegt een klaar tekst toe, in de taal van de aanvraag, met nummer, plaats en voornaam. Lees na en vul aan.' },
        { fr: 'Joignez au besoin une photo, puis {{fil.envoyer}}.', nl: 'Voeg zo nodig een foto toe en klik op {{fil.envoyer}}.' },
      ],
      result: { fr: 'Le demandeur lit la réponse signée « Service technique », sans votre nom ; sa demande porte « 1 nouveau message ».', nl: 'De aanvrager leest het antwoord ondertekend « Technische dienst », zonder uw naam; zijn aanvraag draagt « 1 nieuw bericht ».' },
    },
    {
      title: { fr: 'Écrire une note interne et prévenir un collègue', nl: 'Een interne nota schrijven en een collega verwittigen' },
      when: { fr: 'Pour une information réservée au service : pièce à commander, accès, consigne entre collègues.', nl: 'Voor informatie enkel voor de dienst: onderdeel te bestellen, toegang, afspraak tussen collega’s.' },
      steps: [
        { fr: 'Sous {{fil.destinataire}}, choisissez {{fil.interne.option}}.', nl: 'Onder {{fil.destinataire}} kiest u {{fil.interne.option}}.' },
        { fr: 'Dans {{fil.mentions}}, choisissez les collègues à prévenir (10 au plus).', nl: 'Kies in {{fil.mentions}} de collega’s om te verwittigen (hoogstens 10).' },
        { fr: 'Écrivez la note, puis {{fil.envoyer.interne}}.', nl: 'Schrijf de nota en klik op {{fil.envoyer.interne}}.' },
      ],
      result: { fr: 'La note, encadrée et marquée {{fil.interne}}, n’est jamais montrée au demandeur. Chaque collègue prévenu retrouve la demande dans {{bord.mentions}} jusqu’à ce qu’il lise la note.', nl: 'De nota, omkaderd en gemarkeerd {{fil.interne}}, wordt nooit aan de aanvrager getoond. Elke verwittigde collega vindt de aanvraag terug in {{bord.mentions}} tot hij de nota leest.' },
      shots: ['demandes-entite-fil'],
    },
    {
      title: { fr: 'Suivre une demande', nl: 'Een aanvraag volgen' },
      when: { fr: 'Quand vous voulez garder un œil sur une demande que vous ne traitez pas vous-même.', nl: 'Wanneer u een aanvraag in het oog wilt houden die u niet zelf behandelt.' },
      steps: [
        { fr: 'Ouvrez la fiche et cliquez sur {{suivi.suivre}}.', nl: 'Open de fiche en klik op {{suivi.suivre}}.' },
        { fr: 'Pour arrêter : {{suivi.arreter}}.', nl: 'Om te stoppen: {{suivi.arreter}}.' },
      ],
      result: { fr: 'La demande apparaît dans {{nav.demandes}}. La fiche dit, pour chaque personne qui suit, si c’est un « Moi aussi » ou un simple suivi.', nl: 'De aanvraag verschijnt in {{nav.demandes}}. De fiche zegt, voor elke persoon die volgt, of het een « Ik ook » of gewoon volgen is.' },
    },
    // 0.23.0 (étape 19) : ce que l'ouvrier a noté sur place.
    {
      title: { fr: 'Relire le travail de l’ouvrier', nl: 'Het werk van de arbeider nalezen' },
      when: { fr: 'Avant de clôturer, ou quand une tâche est mise en attente.', nl: 'Vóór het afsluiten, of wanneer een taak in wacht gezet wordt.' },
      steps: [
        { fr: 'Ouvrez la fiche : sous chaque tâche, lisez le compte rendu, l’attente et son motif, et la signature du responsable du local.', nl: 'Open de fiche: lees onder elke taak het verslag, de wachttijd en haar reden, en de handtekening van de verantwoordelijke van het lokaal.' },
        { fr: '{{tache.compte_rendu}} corrige le compte rendu ; {{tache.attente.lever}} reprend une tâche en attente.', nl: '{{tache.compte_rendu}} verbetert het verslag; {{tache.attente.lever}} hervat een taak in wacht.' },
      ],
      result: { fr: 'Le compte rendu et la signature ne sont jamais montrés au demandeur. Une demande signalée sur place par un ouvrier le dit sur sa fiche, avec la tâche d’origine.', nl: 'Het verslag en de handtekening worden nooit aan de aanvrager getoond. Een aanvraag die een arbeider ter plaatse meldde, zegt het op haar fiche, met de taak van oorsprong.' },
    },
    // 0.14.0 (étape 9, point 7) : faire avancer une demande.
    {
      title: { fr: 'Faire avancer une demande jusqu’à la clôture', nl: 'Een aanvraag tot de afsluiting verder behandelen' },
      when: { fr: 'Après la qualification, à chaque étape des travaux.', nl: 'Na de kwalificatie, bij elke stap van de werken.' },
      steps: [
        { fr: 'Ouvrez la fiche : sous {{cycle.actions}}, seuls les passages permis depuis l’état actuel ont un bouton.', nl: 'Open de fiche: onder {{cycle.actions}} hebben enkel de toegestane overgangen vanuit de huidige status een knop.' },
        { fr: '{{cycle.action.en_cours}}, puis {{cycle.action.terminee}} quand les travaux sont faits.', nl: '{{cycle.action.en_cours}}, daarna {{cycle.action.terminee}} wanneer de werken klaar zijn.' },
        { fr: '{{cycle.action.en_attente}} : choisissez le motif ; le commentaire est lu par le demandeur. {{cycle.action.reprendre}} ou {{cycle.action.reprendre_travaux}} quand l’attente prend fin.', nl: '{{cycle.action.en_attente}}: kies de reden; de opmerking wordt door de aanvrager gelezen. {{cycle.action.reprendre}} of {{cycle.action.reprendre_travaux}} wanneer het wachten voorbij is.' },
        { fr: '{{cycle.action.cloturee}} : choisissez la cause de la panne, relisez ou écrivez le compte rendu (interne) et, si vous voulez, un mot pour le demandeur.', nl: '{{cycle.action.cloturee}}: kies de oorzaak van het defect, herlees of schrijf het verslag (intern) en, als u wilt, een woord voor de aanvrager.' },
      ],
      result: { fr: 'Chaque passage s’inscrit dans {{cycle.historique}} avec la date, l’auteur et le motif ; le demandeur voit l’état en clair et peut ensuite donner son avis.', nl: 'Elke overgang komt in {{cycle.historique}} met de datum, de auteur en de reden; de aanvrager ziet de status in gewone woorden en kan daarna zijn beoordeling geven.' },
      errors: [
        { problem: { fr: 'Le motif voulu n’est pas proposé.', nl: 'De gewenste reden wordt niet voorgesteld.' }, solution: { fr: 'Le responsable l’ajoute dans {{nav.listes}} (motifs d’attente, motifs de refus, causes de panne).', nl: 'De verantwoordelijke voegt ze toe in {{nav.listes}} (redenen van wachten, redenen van weigering, oorzaken van defect).' } },
        { problem: { fr: 'Une demande doit être refusée ou annulée.', nl: 'Een aanvraag moet geweigerd of geannuleerd worden.' }, solution: { fr: '{{cycle.action.refusee}} exige un motif de la liste ; {{cycle.action.annulee}} exige un commentaire. Rien n’est supprimé.', nl: '{{cycle.action.refusee}} vereist een reden uit de lijst; {{cycle.action.annulee}} vereist een opmerking. Niets wordt verwijderd.' } },
      ],
    },
    // 0.25.0 (étape 21 A, points 1 et 2 ; EXT-01 à EXT-03, RGPD-11).
    {
      title: { fr: 'Confier une tâche à un prestataire et la lui envoyer', nl: 'Een taak aan een aannemer toevertrouwen en ze hem sturen' },
      when: { fr: 'Quand le travail est fait par une entreprise extérieure (contrat, marché, bon de commande).', nl: 'Wanneer het werk door een externe firma gedaan wordt (contract, opdracht, bestelbon).' },
      steps: [
        { fr: 'Sur la tâche, cliquez sur {{tache.action.affecter}}, choisissez {{tache.qui.prestataire}} puis l’entreprise ; la date est celle annoncée par elle. Cliquez sur {{common.save}}.', nl: 'Klik bij de taak op {{tache.action.affecter}}, kies {{tache.qui.prestataire}} en dan de firma; de datum is die welke zij aankondigt. Klik op {{common.save}}.' },
        { fr: 'Dans le bloc {{presta.titre}}, cliquez sur {{common.edit}} pour noter la référence du bon de commande ou du marché et le coût prévu ; le coût réel s’ajoute à la facture.', nl: 'Klik in het blok {{presta.titre}} op {{common.edit}} om de referentie van de bestelbon of de opdracht en de geplande kost te noteren; de werkelijke kost komt erbij bij de factuur.' },
        { fr: 'Cliquez sur {{presta.envoyer}} : cochez les photos utiles, ajoutez un message si besoin. {{presta.envoi.demandeur}} reste décoché sauf si l’entreprise doit joindre la personne sur place.', nl: 'Klik op {{presta.envoyer}}: vink de nuttige foto’s aan, voeg zo nodig een bericht toe. {{presta.envoi.demandeur}} blijft niet aangevinkt, tenzij de firma de persoon ter plaatse moet bereiken.' },
        { fr: 'À la fin du travail, joignez le rapport de l’entreprise par {{presta.rapport.deposer}}, puis terminez la tâche.', nl: 'Na het werk voegt u het verslag van de firma toe met {{presta.rapport.deposer}}, en beëindigt u de taak.' },
      ],
      result: { fr: 'La demande passe « Confiée à une entreprise extérieure » ; l’entreprise reçoit un courriel dans sa langue avec le bon de travail en PDF et les photos choisies. L’envoi est noté sous {{presta.envois}}.', nl: 'De aanvraag wordt « Toevertrouwd aan een externe firma »; de firma ontvangt een e-mail in haar taal met de werkbon in PDF en de gekozen foto’s. De zending wordt genoteerd onder {{presta.envois}}.' },
      shots: ['demandes-entite-prestation'],
      errors: [
        { problem: { fr: '{{presta.envoyer}} n’apparaît pas.', nl: '{{presta.envoyer}} verschijnt niet.' }, solution: { fr: 'L’entreprise n’a pas d’adresse électronique, ou elle est désactivée, ou la tâche est terminée : complétez sa fiche dans {{nav.equipes}}, onglet Prestataires.', nl: 'De firma heeft geen e-mailadres, of ze is gedeactiveerd, of de taak is beëindigd: vul haar fiche aan in {{nav.equipes}}, tabblad Aannemers.' } },
        { problem: { fr: 'L’envoi est marqué {{presta.envoi.simule}}.', nl: 'De zending is gemarkeerd {{presta.envoi.simule}}.' }, solution: { fr: 'L’application est en mode test : rien ne part, le courriel se lit dans {{nav.parametres}}, onglet Courriel. L’administrateur passe en envoi réel quand c’est décidé.', nl: 'De toepassing staat in testmodus: er vertrekt niets, de e-mail is te lezen in {{nav.parametres}}, tabblad E-mail. De beheerder schakelt over naar echte verzending wanneer dat beslist is.' } },
      ],
    },
    {
      title: { fr: 'Imprimer le bon de travail d’une tâche', nl: 'De werkbon van een taak afdrukken' },
      when: { fr: 'Pour donner le travail sur papier, ou le garder avec un dossier.', nl: 'Om het werk op papier te geven, of het bij een dossier te bewaren.' },
      steps: [
        { fr: 'Sur la tâche, cliquez sur {{bon.tache}} ; le PDF se télécharge.', nl: 'Klik bij de taak op {{bon.tache}}; de PDF wordt gedownload.' },
      ],
      result: { fr: 'Le bon porte le lieu, l’adresse, l’accès et la clé, les consignes, la description et des zones à remplir à la main (arrivée, départ, travaux, signature). Pour une tâche confiée à un prestataire, il est dans sa langue, sans l’accès ni le contact du demandeur.', nl: 'De bon vermeldt de plaats, het adres, de toegang en de sleutel, de instructies, de beschrijving en vakken om met de hand in te vullen (aankomst, vertrek, werken, handtekening). Voor een taak die aan een aannemer is toevertrouwd, staat hij in diens taal, zonder de toegang en het contact van de aanvrager.' },
    },
  ],
  faq: [
    // 0.26.0 (point 0 ; CLO-02, PRI-04).
    { q: { fr: 'Une demande s’est clôturée toute seule.', nl: 'Een aanvraag werd vanzelf afgesloten.' }, a: { fr: 'L’entité a réglé une clôture automatique : une demande « Travaux terminés » depuis ce nombre de jours est clôturée sans cause de panne, et l’historique dit « Clôture automatique ». Le demandeur peut encore la rouvrir dans le délai. Le réglage est dans Réglages de l’entité (0 : jamais).', nl: 'De entiteit stelde een automatische afsluiting in: een aanvraag die sinds dat aantal dagen « Werken beëindigd » is, wordt zonder oorzaak afgesloten, en de historiek zegt « Automatische afsluiting ». De aanvrager kan ze nog heropenen binnen de termijn. De instelling staat in Instellingen van de entiteit (0: nooit).' } },
    { q: { fr: 'Le responsable a reçu une escalade : qu’est-ce que c’est ?', nl: 'De verantwoordelijke kreeg een escalatie: wat is dat?' }, a: { fr: 'Une demande P1 ou P2 n’a pas été prise en charge dans son délai. Le responsable en est averti une fois (cloche et courriel) ; pour une P1, cet avis ne se désactive pas. Qualifiez la demande pour la sortir de la liste « à qualifier ».', nl: 'Een aanvraag P1 of P2 werd niet binnen haar termijn in behandeling genomen. De verantwoordelijke wordt één keer verwittigd (bel en e-mail); voor een P1 kan deze melding niet uitgeschakeld worden. Kwalificeer de aanvraag om ze uit de lijst « te kwalificeren » te halen.' } },
    // 0.25.0 (point 1 ; EXT-01).
    { q: { fr: 'Pourquoi la demande dit-elle « Confiée à une entreprise extérieure » ?', nl: 'Waarom zegt de aanvraag « Toevertrouwd aan een externe firma »?' }, a: { fr: 'Une de ses tâches ouvertes est confiée à un prestataire. Quand plus aucune ne l’est, elle revient « Planifiée » (une tâche datée) ou « Qualifiée ».', nl: 'Een van haar open taken is aan een aannemer toevertrouwd. Wanneer er geen meer is, wordt ze opnieuw « Gepland » (een taak met datum) of « Gekwalificeerd ».' } },
    // 0.18.0 (point 5 ; IMP-03).
    { q: { fr: 'Le fichier CSV montre des caractères bizarres ou tout dans une colonne.', nl: 'Het CSV-bestand toont vreemde tekens of alles in één kolom.' }, a: { fr: 'Ouvrez-le avec Excel par un double clic : il est en UTF-8 avec des colonnes séparées par « ; », comme Excel les attend en Belgique. Ailleurs (autre tableur), choisissez l’encodage UTF-8 et le séparateur point-virgule. Le format Excel (.xlsx) évite ces réglages.', nl: 'Open het met Excel door te dubbelklikken: het is in UTF-8 met kolommen gescheiden door « ; », zoals Excel ze in België verwacht. Elders (ander rekenblad) kiest u de codering UTF-8 en het scheidingsteken puntkomma. Het Excel-formaat (.xlsx) vermijdt die instellingen.' } },
    { q: { fr: 'Que veut dire « Délai suspendu » ?', nl: 'Wat betekent « Termijn opgeschort »?' }, a: { fr: 'La demande attend pour un motif extérieur au service (par défaut : réponse du demandeur, accès impossible ; réglé dans Réglages de l’entité). Elle n’est pas en retard ; à la reprise, son échéance est repoussée du temps d’attente, en heures d’ouverture.', nl: 'De aanvraag wacht om een reden buiten de dienst (standaard: antwoord van de aanvrager, toegang onmogelijk; ingesteld in Instellingen van de entiteit). Ze is niet te laat; bij de hervatting wordt de vervaldag verschoven met de wachttijd, in openingsuren.' } },
    { q: { fr: 'Une demande clôturée revient « Rouverte » : pourquoi ?', nl: 'Een afgesloten aanvraag komt terug als « Heropend »: waarom?' }, a: { fr: 'Le demandeur l’a rouverte dans le délai de l’entité en disant ce qui ne va pas (voir l’historique). Elle revient dans « À qualifier » ; ses délais repartent de la réouverture.', nl: 'De aanvrager heropende ze binnen de termijn van de entiteit en zei wat er niet in orde is (zie de historiek). Ze komt terug in « Te kwalificeren »; de termijnen beginnen opnieuw bij de heropening.' } },
    { q: { fr: 'Pourquoi le délai a-t-il changé après la qualification ?', nl: 'Waarom veranderde de termijn na de kwalificatie?' }, a: { fr: 'Le délai suit la priorité : une priorité changée recalcule les échéances, toujours comptées depuis la réception de la demande.', nl: 'De termijn volgt de prioriteit: een gewijzigde prioriteit herberekent de vervaldagen, altijd geteld vanaf de ontvangst van de aanvraag.' } },
    // 0.13.0 (étape 8 ter, DV-101) : photo de l'endroit.
    { q: { fr: 'D’où vient la photo de l’endroit sur la fiche ?', nl: 'Waar komt de foto van de plek op de fiche vandaan?' }, a: { fr: 'C’est la photo du lieu de la demande, prise dans Patrimoine ; si le local n’en a pas, celle de son bâtiment ou de son site, et la légende le dit. Un toucher l’agrandit. Le demandeur ne la voit pas sur sa demande. Pour compléter les photos : Patrimoine, case {{lieux.sans_photo.tag}}.', nl: 'Het is de foto van de plaats van de aanvraag, uit Patrimonium; heeft het lokaal er geen, dan die van zijn gebouw of site, en het onderschrift zegt het. Een tik vergroot ze. De aanvrager ziet ze niet bij zijn aanvraag. Om de foto’s aan te vullen: Patrimonium, vakje {{lieux.sans_photo.tag}}.' } },
    // 0.15.0 (point 6).
    { q: { fr: 'Le demandeur peut-il lire une note interne ?', nl: 'Kan de aanvrager een interne nota lezen?' }, a: { fr: 'Non, jamais : ni à l’écran, ni par l’assistant, ni par la GRC. Il ne voit pas non plus le nom des agents du service.', nl: 'Nee, nooit: niet op het scherm, niet via de assistent, niet via het KRM. Hij ziet ook de naam van de medewerkers van de dienst niet.' } },
    { q: { fr: 'Comment ajouter ou changer un modèle de réponse ?', nl: 'Hoe een antwoordmodel toevoegen of wijzigen?' }, a: { fr: 'Le responsable le fait dans {{nav.referentiel}}, onglet {{ref.tab.modeles}}.', nl: 'De verantwoordelijke doet het in {{nav.referentiel}}, tabblad {{ref.tab.modeles}}.' } },
    // 0.16.0.
    { q: { fr: 'Pourquoi une demande « En validation » ne bouge-t-elle pas ?', nl: 'Waarom beweegt een aanvraag « Ter goedkeuring » niet?' }, a: { fr: 'Elle attend l’accord du chef de service du demandeur ; ses délais ne comptent pas encore. Le service technique ne peut ni la qualifier ni la regrouper avant cet accord.', nl: 'Ze wacht op het akkoord van het diensthoofd van de aanvrager; haar termijnen tellen nog niet. De technische dienst kan ze niet kwalificeren of samenvoegen voor dat akkoord.' } },
    // 0.20.0.
    { q: { fr: 'Comment mettre une demande « Planifiée » ?', nl: 'Hoe zet ik een aanvraag op « Gepland »?' }, a: { fr: 'Pas à la main : donnez une date à une de ses tâches ({{tache.action.affecter}}). Sans plus aucune date, elle revient « Qualifiée ».', nl: 'Niet met de hand: geef een datum aan een van haar taken ({{tache.action.affecter}}). Zonder enige datum wordt ze opnieuw « Gekwalificeerd ».' } },
    { q: { fr: 'Le chef d’équipe peut-il affecter les tâches ?', nl: 'Kan de ploegbaas de taken toewijzen?' }, a: { fr: 'Le gestionnaire et le responsable affectent. Depuis la 0.23.0, le chef d’équipe répartit les tâches de ses équipes entre leurs membres (Ma journée, Planning) ; il ne les confie ni à une autre équipe ni à une entreprise.', nl: 'De beheerder en de verantwoordelijke wijzen toe. Sinds 0.23.0 verdeelt de ploegbaas de taken van zijn ploegen onder hun leden (Mijn dag, Planning); hij vertrouwt ze niet toe aan een andere ploeg of aan een firma.' } },
    { q: { fr: 'Je ne vois pas les demandes du CPAS.', nl: 'Ik zie de aanvragen van het OCMW niet.' }, a: { fr: 'La liste suit l’entité active ; si vous avez un rôle dans l’autre entité, changez d’entité dans l’en-tête.', nl: 'De lijst volgt de actieve entiteit; als u een rol hebt in de andere entiteit, wissel van entiteit in de kop.' } },
  ],
  seeAlso: ['planning', 'referentiel', 'patrimoine'],
  shots: [
    { id: 'demandes-entite-overview', path: '/demandes-entite', marks: [{ sel: '.bord-compteurs' }, { sel: '.gest-filtres' }, { sel: '.ant-table' }], caption: { fr: "Demandes de l'entité", nl: 'Aanvragen van de entiteit' } },
    { id: 'demandes-entite-fil', path: '/demandes-entite', actions: [{ clickSel: '.ant-table-row .ant-btn-link' }, { wait: 1000 }, { scrollSel: 'section.fil' }, { clickSel: '.fil-saisie .ant-radio-button-wrapper:nth-child(2)' }, { wait: 600 }, { scrollSel: '.fil-saisie' }],
      clip: 'drawer', marks: [{ sel: '.fil-bulle-interne' }, { sel: '.fil-saisie .ant-radio-group' }, { sel: '.fil-saisie .ant-select' }], caption: { fr: 'Note interne et collègue prévenu', nl: 'Interne nota en verwittigde collega' } },
    // 0.19.0 (point 5) : le formulaire de qualification lui-même (corps de métier proposé, priorité), d'une demande « À qualifier ».
    { id: 'demandes-entite-qualifier', path: '/demandes-entite?etats=a_qualifier', actions: [{ clickSel: '.ant-table-row .ant-btn-link' }, { wait: 600 }, { click: 'qualif.bouton' }, { wait: 800 }],
      clip: 'drawer', marks: [{ sel: '.qualif-corps' }, { sel: '.qualif-priorite' }], caption: { fr: 'Qualifier la demande : corps de métier proposé et priorité', nl: 'De aanvraag kwalificeren: voorgesteld vakgebied en prioriteit' } },
    // 0.20.0 (point 5) : tâches d'une demande confiée à une équipe (filtre Équipe), affectation avec ouvriers proposés.
    { id: 'demandes-entite-filtre-equipe', path: '/demandes-entite?equipe_id=1', marks: [{ sel: '.filtre-equipe' }, { sel: '.ant-table' }], caption: { fr: 'Demandes confiées à une équipe', nl: 'Aanvragen toevertrouwd aan een ploeg' } },
    { id: 'demandes-entite-taches', path: '/demandes-entite?equipe_id=1', actions: [{ clickSel: '.ant-table-row .ant-btn-link' }, { wait: 1000 }, { scrollSel: 'section.taches' }, { wait: 400 }],
      clip: 'drawer', marks: [{ sel: 'section.taches .tache-carte' }, { sel: 'section.taches .tache-carte [role="group"]' }], caption: { fr: 'Tâches de la demande', nl: 'Taken van de aanvraag' } },
    { id: 'demandes-entite-affecter', path: '/demandes-entite?equipe_id=1', actions: [{ clickSel: '.ant-table-row .ant-btn-link' }, { wait: 1000 }, { scrollSel: 'section.taches' }, { click: 'tache.action.affecter' }, { wait: 800 }, { clickSel: '.tache-affectation .ant-radio-button-wrapper:first-child' }, { wait: 1200 }, { scrollSel: '.taches-proposes' }],
      clip: 'drawer', marks: [{ sel: '.tache-affectation .ant-radio-group' }, { sel: '.taches-proposes' }], caption: { fr: 'Affecter : ouvriers proposés', nl: 'Toewijzen: voorgestelde arbeiders' } },
    // 0.25.0 (point 1) : prestation d'une tâche confiée à un prestataire (demande « Confiée à une entreprise extérieure »).
    { id: 'demandes-entite-prestation', path: '/demandes-entite?etats=externe', actions: [{ clickSel: '.ant-table-row .ant-btn-link' }, { wait: 1000 }, { scrollSel: '.tache-prestation' }, { wait: 400 }],
      clip: 'drawer', marks: [{ sel: '.tache-prestation' }, { sel: '.tache-prestation .presta-envoyer' }], caption: { fr: 'Prestation d’une tâche confiée à une entreprise', nl: 'Prestatie van een taak toevertrouwd aan een firma' } },
    // 0.26.0 (points 0 et 1) : deux demandes cochées et la barre des actions groupées ; fiche fille d'une demande qualifiée.
    { id: 'demandes-entite-groupe', path: '/demandes-entite?etats=qualifiee,a_qualifier', actions: [{ clickSel: '.ant-table-thead .ant-checkbox' }, { wait: 600 }], marks: [{ sel: '.actions-groupees' }, { sel: '.ant-table-tbody .ant-checkbox-checked' }], caption: { fr: 'Actions groupées', nl: 'Groepsacties' } },
    { id: 'demandes-entite-fille', path: '/demandes-entite?etats=qualifiee', actions: [{ clickSel: '.ant-table-row .ant-btn-link' }, { wait: 1000 }, { clickSel: '.fiche-fille' }, { wait: 800 }], clip: 'drawer', marks: [{ sel: '.fille-form textarea' }, { sel: '.fille-form .ant-select' }], caption: { fr: 'Fiche fille', nl: 'Dochterfiche' } },
    // 0.18.0 (point 5) : menu « Exporter » ouvert.
    { id: 'demandes-entite-export', path: '/demandes-entite', actions: [{ clickSel: '.bouton-export' }, { wait: 500 }], marks: [{ sel: '.bouton-export' }, { sel: '.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu' }], caption: { fr: 'Exporter la liste', nl: 'De lijst exporteren' } },
    // 0.16.0 : colonnes, regrouper, découper (la première carte de la colonne « À qualifier » est ouverte).
    { id: 'demandes-entite-colonnes', path: '/demandes-entite?affichage=colonnes', marks: [{ sel: '.gest-affichage' }, { sel: '.col-tableau .col-colonne' }, { sel: '.col-carte .ant-btn-sm' }], caption: { fr: 'Colonnes par état', nl: 'Kolommen per status' } },
    { id: 'demandes-entite-regrouper', path: '/demandes-entite?affichage=colonnes', actions: [{ clickSel: '.col-colonne .col-carte .ant-btn-link' }, { wait: 800 }, { click: 'cycle.action.fusionnee' }, { wait: 800 }], clip: 'drawer', marks: [{ sel: '.ant-drawer .dem-resultats' }, { sel: '#fusion-q' }], caption: { fr: 'Regrouper avec une autre demande', nl: 'Samenvoegen met een andere aanvraag' } },
    { id: 'demandes-entite-decouper', path: '/demandes-entite?affichage=colonnes', actions: [{ clickSel: '.col-colonne .col-carte .ant-btn-link' }, { wait: 800 }, { click: 'decoupage.bouton' }, { wait: 500 }], clip: 'drawer', marks: [{ sel: '.ant-drawer .ant-card' }, { sel: '.ant-drawer .ant-btn:has(.anticon-plus)' }], caption: { fr: 'Découper en plusieurs demandes', nl: 'Opsplitsen in meerdere aanvragen' } },
  ],
};
export default topic;
