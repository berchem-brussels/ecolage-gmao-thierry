/**
 * Fiche d'aide « Types de contrôle » (0.37.0, étape 30, point 1 ; CTL-01, CTL-05 ; module « controles ») : références
 * légales des contrôles réglementaires, versions, relecture à la source et validation du conseiller en prévention.
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'types-controle', path: '/types-controle', group: 'service', titleKey: 'nav.types_controle', roles: ['gestionnaire', 'responsable'],
  acces: { permission: 'demandes:traiter', module: 'controles' },
  purpose: {
    fr: 'Pour savoir quels contrôles la loi impose, à quelle fréquence et par qui, et pour garder la trace de qui a relu ces références. Le service technique lit la liste ; le responsable la règle.',
    nl: 'Om te weten welke keuringen de wet oplegt, hoe vaak en door wie, en om bij te houden dat die verwijzingen nagelezen zijn. De technische dienst leest de lijst; de verantwoordelijke stelt ze in.',
  },
  layout: [
    { fr: '[[1]] La recherche, les filtres, l’export, l’impression et, pour le responsable, {{tcr.creer.titre}}.', nl: '[[1]] De zoekfunctie, de filters, de export, de afdruk en, voor de verantwoordelijke, {{tcr.creer.titre}}.' },
    { fr: '[[2]] La liste : contrôle, texte légal, fréquence, agrément demandé et relecture.', nl: '[[2]] De lijst: keuring, wettekst, frequentie, vereiste erkenning en nalezing.' },
  ],
  overviewShot: 'types-controle-overview',
  procedures: [
    {
      title: { fr: 'Noter la validation du conseiller en prévention', nl: 'De goedkeuring van de preventieadviseur noteren' },
      when: { fr: 'Le conseiller en prévention a relu une référence et l’accepte pour votre entité. Réservé au responsable.', nl: 'De preventieadviseur heeft een verwijzing nagelezen en aanvaardt ze voor uw entiteit. Voorbehouden aan de verantwoordelijke.' },
      steps: [
        { fr: 'Dans {{nav.types_controle}}, choisissez « {{tcr.a_valider}} » dans le filtre {{tcr.col.relecture}}, puis ouvrez le contrôle.', nl: 'Kies in {{nav.types_controle}} « {{tcr.a_valider}} » in de filter {{tcr.col.relecture}} en open de keuring.' },
        { fr: 'Lisez avec lui le texte, l’article, la fréquence et la précision. Le lien {{tcr.source}} ouvre la page officielle.', nl: 'Lees met hem de tekst, het artikel, de frequentie en de verduidelijking. De link {{tcr.source}} opent de officiële pagina.' },
        { fr: 'Si tout est juste, cliquez sur {{tcr.relecture.titre}}, donnez la date et enregistrez. Sinon, ajoutez d’abord une nouvelle version.', nl: 'Als alles klopt, klik op {{tcr.relecture.titre}}, geef de datum in en sla op. Zo niet, voeg eerst een nieuwe versie toe.' },
      ],
      result: { fr: 'La date de validation s’affiche dans la liste, et le bandeau compte une référence de moins.', nl: 'De datum van goedkeuring verschijnt in de lijst en de banner telt één verwijzing minder.' },
    },
    {
      title: { fr: 'Changer une fréquence ou un article', nl: 'Een frequentie of een artikel wijzigen' },
      when: { fr: 'La loi a changé, ou une référence livrée est inexacte. Réservé au responsable.', nl: 'De wet is gewijzigd of een geleverde verwijzing klopt niet. Voorbehouden aan de verantwoordelijke.' },
      steps: [
        { fr: 'Ouvrez le contrôle et cliquez sur {{tcr.version.titre}} : les champs reprennent la dernière version.', nl: 'Open de keuring en klik op {{tcr.version.titre}}: de velden nemen de laatste versie over.' },
        { fr: 'Corrigez ce qui change et donnez la {{tcr.date_effet}} : le jour où la nouvelle règle s’applique, même à venir.', nl: 'Pas aan wat wijzigt en geef de {{tcr.date_effet}}: de dag waarop de nieuwe regel geldt, ook in de toekomst.' },
        { fr: 'Enregistrez, puis faites valider cette version : la validation de l’ancienne ne passe pas à la nouvelle.', nl: 'Sla op en laat deze versie goedkeuren: de goedkeuring van de oude gaat niet over op de nieuwe.' },
      ],
      result: { fr: 'La nouvelle version s’applique à sa date d’effet ; l’ancienne reste lisible dans la fiche.', nl: 'De nieuwe versie geldt vanaf haar ingangsdatum; de oude blijft leesbaar in de fiche.' },
    },
    {
      title: { fr: 'Retirer un contrôle qui ne vous concerne pas', nl: 'Een keuring die u niet betreft verwijderen' },
      when: { fr: 'Votre entité n’a pas ce genre d’installation. Réservé au responsable.', nl: 'Uw entiteit heeft dit soort installatie niet. Voorbehouden aan de verantwoordelijke.' },
      steps: [
        { fr: 'Ouvrez le contrôle, cliquez sur {{tcr.desactiver.titre}} et écrivez pourquoi.', nl: 'Open de keuring, klik op {{tcr.desactiver.titre}} en schrijf waarom.' },
        { fr: 'Pour le retrouver, cochez {{tcr.inactifs}} ; {{prev.remettre}} le rend à la liste.', nl: 'Om ze terug te vinden, vink {{tcr.inactifs}} aan; {{prev.remettre}} zet ze terug in de lijst.' },
      ],
      result: { fr: 'Le contrôle quitte la liste ; rien n’est effacé.', nl: 'De keuring verdwijnt uit de lijst; er wordt niets gewist.' },
    },
  ],
  faq: [
    { q: { fr: 'Cette liste garantit-elle que nous sommes en règle ?', nl: 'Garandeert deze lijst dat we in orde zijn?' }, a: { fr: 'Non. Elle donne des références à faire valider par votre conseiller en prévention. Elle ne couvre pas, par exemple, les contrôles avant mise en service ni ceux d’un permis d’environnement.', nl: 'Nee. Ze geeft verwijzingen die uw preventieadviseur moet goedkeuren. Ze dekt bijvoorbeeld niet de keuringen voor de ingebruikname of die van een milieuvergunning.' } },
    { q: { fr: 'Que veut dire « Non fixée par le texte » ?', nl: 'Wat betekent « Niet vastgelegd door de tekst »?' }, a: { fr: 'Le texte demande un contrôle sans donner de fréquence. Elle se fixe avec le conseiller en prévention, selon l’analyse des risques, et se note dans une nouvelle version.', nl: 'De tekst vraagt een controle zonder een frequentie te geven. Die wordt met de preventieadviseur bepaald volgens de risicoanalyse en genoteerd in een nieuwe versie.' } },
  ],
  seeAlso: ['controles', 'listes'],
  shots: [{ id: 'types-controle-overview', path: '/types-controle', marks: [{ sel: '.ant-space' }, { sel: '.ant-table-wrapper' }], caption: { fr: 'Types de contrôle', nl: 'Soorten keuringen' } }],
};
export default topic;
