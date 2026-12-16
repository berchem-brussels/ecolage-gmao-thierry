/** Fiche d'aide « Planning » (PLA-03, PLA-04 ; 0.21.0, étape 17). 0.26.0 : tournée par bâtiment, export et impression (PLA-08, IMP-03, M-16). */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'planning', path: '/planning', group: 'service', titleKey: 'nav.planning', roles: ['responsable', 'gestionnaire', 'chef_equipe'],
  acces: { permission: 'equipes:lire' },
  purpose: {
    fr: "La semaine ou le jour du service technique : les tâches datées, ouvrier par ouvrier ou équipe par équipe, avec la charge prévue de chaque jour. Les jours non travaillés sont grisés et une absence est indiquée sans sa cause. Le gestionnaire et le responsable déplacent une tâche d'un jour ou d'une personne à l'autre ; le chef d'équipe consulte.",
    nl: 'De week of de dag van de technische dienst: de geplande taken, arbeider per arbeider of ploeg per ploeg, met de geplande belasting van elke dag. Niet-gewerkte dagen zijn grijs en een afwezigheid wordt vermeld zonder oorzaak. De beheerder en de verantwoordelijke verplaatsen een taak van een dag of een persoon naar een andere; de ploegbaas raadpleegt.',
  },
  overviewShot: 'planning-overview',
  layout: [
    { fr: '[[1]] Les flèches changent de période, {{planning.cette_semaine}} y revient ; on choisit {{planning.semaine}} ou {{planning.jour}}, et {{planning.par_ouvrier}} ou {{planning.par_equipe}}.', nl: '[[1]] De pijlen veranderen van periode, {{planning.cette_semaine}} keert ernaar terug; men kiest {{planning.semaine}} of {{planning.jour}}, en {{planning.par_ouvrier}} of {{planning.par_equipe}}.' },
    { fr: '[[2]] {{planning.non_planifiees}} : les tâches ouvertes sans date, regroupées par bâtiment, les plus urgentes d’abord ; {{planning.planifier}} leur donne un jour et une personne, {{tournee.bouton}} les donne toutes à un ouvrier.', nl: '[[2]] {{planning.non_planifiees}}: de open taken zonder datum, gegroepeerd per gebouw, de dringendste eerst; {{planning.planifier}} geeft ze een dag en een persoon, {{tournee.bouton}} geeft ze allemaal aan één arbeider.' },
    { fr: '[[3]] La grille : une ligne par ouvrier ou par équipe, une colonne par jour. Chaque case montre la charge prévue et les tâches ; une case en rouge signale un conflit (absent, jour non travaillé, trop chargé). La ligne {{planning.sans_affectation}} reprend les tâches datées confiées à personne.', nl: '[[3]] Het rooster: één rij per arbeider of per ploeg, één kolom per dag. Elke cel toont de geplande belasting en de taken; een rode cel meldt een conflict (afwezig, geen werkdag, te zwaar belast). De rij {{planning.sans_affectation}} herneemt de geplande taken die aan niemand toevertrouwd zijn.' },
  ],
  procedures: [
    {
      title: { fr: 'Déplacer une tâche', nl: 'Een taak verplaatsen' },
      when: { fr: 'Quand une intervention doit changer de jour ou d’ouvrier (absence, urgence, charge trop lourde).', nl: 'Wanneer een interventie van dag of van arbeider moet veranderen (afwezigheid, dringendheid, te zware belasting).' },
      steps: [
        { fr: 'Sur un ordinateur, glissez la tâche vers la case du jour et de la personne voulus.', nl: 'Op een computer sleept u de taak naar de cel van de gewenste dag en persoon.' },
        { fr: 'Ou cliquez sur {{planning.deplacer}} dans la tâche, choisissez le {{planning.vers_jour}} et la personne, puis confirmez (seule façon sur un téléphone).', nl: 'Of klik op {{planning.deplacer}} in de taak, kies de {{planning.vers_jour}} en de persoon, en bevestig (enige manier op een telefoon).' },
      ],
      shots: ['planning-deplacer'],
      result: { fr: 'La tâche apparaît à sa nouvelle place, comme si elle avait été affectée depuis la fiche de la demande ; le demandeur lit la nouvelle date prévue.', nl: 'De taak verschijnt op haar nieuwe plaats, alsof ze vanuit de fiche van de aanvraag toegewezen werd; de aanvrager leest de nieuwe geplande datum.' },
      errors: [{
        problem: { fr: 'Une tâche marquée {{planning.via_equipe}} ne change pas d’ouvrier.', nl: 'Een taak met {{planning.via_equipe}} verandert niet van arbeider.' },
        solution: { fr: 'Elle est confiée à toute une équipe : dans la vue {{planning.par_ouvrier}}, elle ne change que de jour. Passez par {{planning.par_equipe}} ou par « Affecter » dans la fiche de la demande pour la confier à une personne.', nl: 'Ze is aan een hele ploeg toevertrouwd: in de weergave {{planning.par_ouvrier}} verandert ze enkel van dag. Gebruik {{planning.par_equipe}} of « Toewijzen » in de fiche van de aanvraag om ze aan één persoon toe te vertrouwen.' },
      }, {
        problem: { fr: 'Le déplacement vers un jour passé est refusé.', nl: 'Het verplaatsen naar een voorbije dag wordt geweigerd.' },
        solution: { fr: 'Une date nouvelle n’est jamais dans le passé : choisissez aujourd’hui ou un jour à venir.', nl: 'Een nieuwe datum ligt nooit in het verleden: kies vandaag of een komende dag.' },
      }],
    },
    // 0.21.0 (point 4 ; PLA-05, PLA-06).
    {
      title: { fr: 'Planifier une tâche qui n’a pas de date', nl: 'Een taak zonder datum plannen' },
      when: { fr: 'Pour vider la liste {{planning.non_planifiees}}, en commençant par le haut.', nl: 'Om de lijst {{planning.non_planifiees}} leeg te maken, van boven af.' },
      steps: [
        { fr: 'Sur un ordinateur, glissez la tâche vers la case du jour et de l’ouvrier voulus.', nl: 'Op een computer sleept u de taak naar de cel van de gewenste dag en arbeider.' },
        { fr: 'Ou cliquez sur {{planning.planifier}}, choisissez le jour et la personne, puis confirmez.', nl: 'Of klik op {{planning.planifier}}, kies de dag en de persoon, en bevestig.' },
      ],
      result: { fr: 'La tâche quitte la liste et entre dans la grille ; la demande passe « Planifiée ». Si la personne est absente, ne travaille pas ce jour ou est trop chargée, un avertissement {{planning.conflit.titre}} le dit : l’affectation est gardée, à vous de la changer si besoin.', nl: 'De taak verlaat de lijst en komt in het rooster; de aanvraag wordt « Gepland ». Is de persoon afwezig, werkt ze die dag niet of is ze te zwaar belast, dan zegt een waarschuwing {{planning.conflit.titre}} het: de toewijzing blijft behouden, aan u om ze zo nodig te veranderen.' },
    },
    // 0.26.0 (étape 21 B, point 2 ; PLA-08, M-09).
    {
      title: { fr: 'Proposer une tournée dans un bâtiment', nl: 'Een ronde in een gebouw voorstellen' },
      when: { fr: 'Quand plusieurs petites tâches attendent dans le même bâtiment : un seul déplacement de l’ouvrier.', nl: 'Wanneer meerdere kleine taken in hetzelfde gebouw wachten: één enkele verplaatsing van de arbeider.' },
      steps: [
        { fr: 'Dans {{planning.non_planifiees}}, à côté du nom du bâtiment, cliquez sur {{tournee.bouton}}.', nl: 'Klik in {{planning.non_planifiees}}, naast de naam van het gebouw, op {{tournee.bouton}}.' },
        { fr: 'Choisissez {{tournee.ouvrier}}, {{tournee.date}} et, si vous voulez, {{tournee.heure}} ; décochez les tâches à garder pour plus tard.', nl: 'Kies {{tournee.ouvrier}}, {{tournee.date}} en, als u wilt, {{tournee.heure}}; vink de taken af die later moeten.' },
        { fr: 'Lisez {{tournee.apercu}} (ordre et heures), puis {{tournee.confirmer}}.', nl: 'Lees {{tournee.apercu}} (volgorde en uren), en dan {{tournee.confirmer}}.' },
      ],
      result: { fr: 'Chaque tâche est affectée comme une à une, avec l’heure qui suit la durée estimée de la précédente. La fenêtre dit combien sont planifiées, pourquoi une tâche ne l’a pas été et si l’ouvrier est absent ou trop chargé ce jour-là (rien n’est bloqué).', nl: 'Elke taak wordt toegewezen alsof het één voor één gebeurde, met het uur dat volgt op de geschatte duur van de vorige. Het venster zegt hoeveel er ingepland zijn, waarom een taak het niet werd en of de arbeider die dag afwezig of te zwaar belast is (niets wordt geblokkeerd).' },
      shots: ['planning-tournee'],
      errors: [{ problem: { fr: 'Le bouton {{tournee.bouton}} n’apparaît pas.', nl: 'De knop {{tournee.bouton}} verschijnt niet.' }, solution: { fr: 'Il est réservé au gestionnaire et au responsable ; les tâches {{tournee.sans_lieu}} n’ont pas de bâtiment.', nl: 'Hij is voorbehouden aan de beheerder en de verantwoordelijke; de taken {{tournee.sans_lieu}} hebben geen gebouw.' } }],
    },
    {
      title: { fr: 'Exporter ou imprimer le planning et les absences', nl: 'De planning en de afwezigheden exporteren of afdrukken' },
      when: { fr: 'Pour afficher la semaine à l’atelier ou la transmettre.', nl: 'Om de week in de werkplaats op te hangen of door te geven.' },
      steps: [
        { fr: 'Choisissez la semaine ou le jour.', nl: 'Kies de week of de dag.' },
        { fr: '{{export.bouton}} donne les tâches datées de la période en Excel ou en CSV ; {{export.absences}} les absences de la période ; {{impression.bouton}} imprime la grille.', nl: '{{export.bouton}} geeft de geplande taken van de periode in Excel of CSV; {{export.absences}} de afwezigheden van de periode; {{impression.bouton}} drukt het rooster af.' },
      ],
      result: { fr: 'Le motif d’une absence n’est dans le fichier que pour le gestionnaire et le responsable. Chaque export est noté au journal, sans son contenu.', nl: 'De reden van een afwezigheid staat enkel in het bestand voor de beheerder en de verantwoordelijke. Elke export wordt in het logboek genoteerd, zonder de inhoud.' },
    },
    // 0.25.0 (étape 21 A, points 1 et 2 ; PLA-07, PLA-09).
    {
      title: { fr: 'Organiser la garde', nl: 'De wachtdienst organiseren' },
      when: { fr: 'Pour les soirs, week-ends et jours fériés : qui est appelé si un danger arrive hors des heures de service.', nl: 'Voor de avonden, weekends en feestdagen: wie wordt opgeroepen als er een gevaar buiten de diensturen toekomt.' },
      steps: [
        { fr: 'Sous la grille, dans {{garde.titre}}, cliquez sur {{garde.ajouter}}.', nl: 'Klik onder het rooster, in {{garde.titre}}, op {{garde.ajouter}}.' },
        { fr: 'Choisissez la personne, le début et la fin (par exemple vendredi 16:00 à lundi 08:00), puis {{common.save}}.', nl: 'Kies de persoon, het begin en het einde (bijvoorbeeld vrijdag 16:00 tot maandag 08:00), en dan {{common.save}}.' },
      ],
      result: { fr: 'La garde apparaît avec le téléphone de la personne. Une demande signalant un danger, ou qualifiée P1, hors des heures de service de l’entité avertit la personne de garde, cloche et courriel ; cet avis ne se désactive pas.', nl: 'De wachtdienst verschijnt met de telefoon van de persoon. Een aanvraag die een gevaar meldt, of P1 gekwalificeerd, buiten de diensturen van de entiteit verwittigt de persoon van wacht, bel en e-mail; deze melding kan niet uitgeschakeld worden.' },
      shots: ['planning-gardes'],
      errors: [
        { problem: { fr: 'Message « Cette personne est déjà de garde sur une partie de cette période ».', nl: 'Melding « Deze persoon is al van wacht tijdens een deel van deze periode ».' }, solution: { fr: 'Une même personne n’a qu’une garde à la fois : modifiez l’autre garde. Deux personnes différentes peuvent être de garde en même temps.', nl: 'Eenzelfde persoon heeft maar één wachtdienst tegelijk: wijzig de andere wachtdienst. Twee verschillende personen kunnen tegelijk van wacht zijn.' } },
      ],
    },
    {
      title: { fr: 'Imprimer le bon du jour d’un ouvrier', nl: 'De werkbon van de dag van een arbeider afdrukken' },
      when: { fr: 'Pour remettre à un ouvrier ses tâches de la journée sur papier.', nl: 'Om een arbeider zijn taken van de dag op papier te geven.' },
      steps: [
        { fr: 'Choisissez {{planning.jour}} et allez au jour voulu.', nl: 'Kies {{planning.jour}} en ga naar de gewenste dag.' },
        { fr: 'Sous le nom de l’ouvrier, cliquez sur {{bon.jour}}.', nl: 'Klik onder de naam van de arbeider op {{bon.jour}}.' },
      ],
      result: { fr: 'Un PDF dans la langue de l’ouvrier, une page par tâche, dans l’ordre des heures, avec des zones à remplir à la main.', nl: 'Een PDF in de taal van de arbeider, één pagina per taak, in de volgorde van de uren, met vakken om met de hand in te vullen.' },
    },
    {
      title: { fr: 'Voir qui est disponible un jour donné', nl: 'Zien wie op een bepaalde dag beschikbaar is' },
      when: { fr: 'Avant de confier une intervention urgente.', nl: 'Voordat u een dringende interventie toevertrouwt.' },
      steps: [
        { fr: 'Choisissez {{planning.jour}} et allez au jour voulu avec les flèches.', nl: 'Kies {{planning.jour}} en ga met de pijlen naar de gewenste dag.' },
        { fr: 'Lisez la charge prévue de chaque ouvrier ; une case grisée ou marquée {{planning.indisponible.journee}} veut dire que la personne ne travaille pas ce jour-là.', nl: 'Lees de geplande belasting van elke arbeider; een grijze cel of een cel met {{planning.indisponible.journee}} betekent dat de persoon die dag niet werkt.' },
      ],
      result: { fr: 'Vous savez à qui confier le travail ; les absences se notent dans {{nav.equipes}}, onglet Ouvriers, fiche de l’ouvrier.', nl: 'U weet aan wie u het werk toevertrouwt; afwezigheden worden genoteerd in {{nav.equipes}}, tabblad Arbeiders, fiche van de arbeider.' },
    },
  ],
  faq: [
    // 0.33.0 (« démo », points 1 et 3) : installation à échéance et pile des bons du jour.
    { q: { fr: 'Pourquoi l’installation d’une salle n’a-t-elle pas d’heure ?', nl: 'Waarom heeft de inrichting van een zaal geen uur?' }, a: { fr: 'C’est à vous de la placer : elle attend dans les tâches non planifiées avec « Prête pour » (la salle doit être prête à cette heure) et le nombre d’ouvriers prévus. {{planning.planifier}} propose le jour de l’échéance et d’en choisir autant ; une fois planifiée, la tâche garde « Prête pour ». Si personne n’y est affecté au début de la veille, le service est prévenu.', nl: 'Het is aan u om ze te plaatsen: ze wacht bij de niet-geplande taken met « Klaar tegen » (de zaal moet op dat uur klaar zijn) en het aantal voorziene arbeiders. {{planning.planifier}} stelt de dag van de deadline voor en om er zoveel te kiezen; eenmaal gepland behoudt de taak « Klaar tegen ». Is er bij het begin van de dag ervoor nog niemand toegewezen, dan wordt de dienst verwittigd.' } },
    { q: { fr: 'Comment imprimer les bons du matin ?', nl: 'Hoe druk ik de werkbonnen van de ochtend af?' }, a: { fr: 'En vue jour, {{bon.jour.tous}} donne un bon par demande qui a une tâche ce jour-là, dans l’ordre des heures, prêt à distribuer.', nl: 'In de dagweergave geeft {{bon.jour.tous}} één bon per aanvraag die die dag een taak heeft, in de volgorde van de uren, klaar om uit te delen.' } },
    // 0.25.0 (point 1).
    { q: { fr: 'Une tâche confiée à une entreprise n’apparaît pas dans le planning.', nl: 'Een taak die aan een firma is toevertrouwd, verschijnt niet in de planning.' }, a: { fr: 'C’est voulu : le planning montre le travail des ouvriers. La tâche et sa date se lisent dans la fiche de la demande.', nl: 'Dat is gewild: de planning toont het werk van de arbeiders. De taak en haar datum staan in de fiche van de aanvraag.' } },
    {
      q: { fr: 'Pourquoi la cause d’une absence n’apparaît-elle pas ?', nl: 'Waarom verschijnt de oorzaak van een afwezigheid niet?' },
      a: { fr: 'Le planning dit seulement qu’une personne est indisponible. Le motif (congé, formation, autre) n’est visible que du gestionnaire et du responsable, dans la fiche de l’ouvrier.', nl: 'De planning zegt enkel dat een persoon onbeschikbaar is. De reden (verlof, opleiding, andere) is enkel zichtbaar voor de beheerder en de verantwoordelijke, in de fiche van de arbeider.' },
    },
    {
      q: { fr: 'D’où vient la charge prévue ?', nl: 'Waar komt de geplande belasting vandaan?' },
      a: { fr: 'C’est la somme des durées estimées des tâches à faire ou en cours de ce jour, confiées à la personne directement ou par son équipe. Une tâche sans durée compte pour zéro.', nl: 'Het is de som van de geschatte duur van de taken te doen of bezig van die dag, rechtstreeks of via de ploeg aan de persoon toevertrouwd. Een taak zonder duur telt voor nul.' },
    },
    {
      q: { fr: 'Quand une case dit-elle « Trop chargé » ?', nl: 'Wanneer zegt een cel « Te zwaar belast »?' },
      a: { fr: 'Quand la charge prévue dépasse la durée de la journée de la personne : du début à la fin de l’horaire de son équipe ou de l’entité ce jour-là, pause comprise (l’horaire ne connaît pas la pause), la moitié pour une demi-journée d’absence. L’avertissement ne bloque rien.', nl: 'Wanneer de geplande belasting de duur van de werkdag van de persoon overschrijdt: van het begin tot het einde van het uurrooster van zijn ploeg of van de entiteit die dag, pauze inbegrepen (het uurrooster kent geen pauze), de helft bij een halve dag afwezigheid. De waarschuwing blokkeert niets.' },
    },
  ],
  seeAlso: ['equipes', 'demandes-entite'],
  shots: [
    // 0.26.0 (point 2 ; PLA-08) : fenêtre de la tournée du premier bâtiment.
    { id: 'planning-tournee', path: '/planning', actions: [{ clickSel: '.planning-batiment .ant-btn' }, { wait: 800 }], clip: 'modal', marks: [{ sel: '.tournee-batiment .ant-select' }, { sel: '.tournee-batiment .ant-checkbox-group' }, { sel: '.tournee-apercu' }], caption: { fr: 'Proposer une tournée', nl: 'Een ronde voorstellen' } },
    // 0.25.0 (point 2 ; PLA-09) : gardes sous la grille.
    { id: 'planning-gardes', path: '/planning', actions: [{ scrollSel: '.gardes-panel' }, { wait: 600 }], marks: [{ sel: '.gardes-panel .ant-card-extra' }, { sel: '.gardes-panel .ant-list' }], caption: { fr: 'Gardes de la période', nl: 'Wachtdiensten van de periode' } },
    { id: 'planning-overview', path: '/planning', actions: [{ clickSel: '.planning-barre .anticon-right' }, { wait: 1000 }], marks: [{ sel: '.planning-barre' }, { sel: '.planning-non-planifiees' }, { sel: '.planning-grille' }], caption: { fr: 'Planning de la semaine', nl: 'Planning van de week' } },
    { id: 'planning-deplacer', path: '/planning', actions: [{ clickSel: '.planning-barre .anticon-right' }, { wait: 1000 }, { clickSel: '.planning-grille .planning-action' }, { wait: 800 }], clip: 'modal', marks: [{ sel: '#planning-date' }, { sel: '.planning-deplacer .ant-select' }], caption: { fr: 'Déplacer une tâche', nl: 'Een taak verplaatsen' } },
  ],
};
export default topic;
