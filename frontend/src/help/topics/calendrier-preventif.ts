/**
 * Fiche d'aide « Calendrier préventif » (0.36.0, étapes 28 et 29, point 3 ; PRE-05 ; module « preventif ») : entretiens de
 * l'année par bâtiment et par mois, fiches créées et échéances prévues, charge par mois.
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'calendrier-preventif', path: '/calendrier-preventif', group: 'service', titleKey: 'nav.calendrier_preventif', roles: ['gestionnaire', 'responsable'],
  acces: { permission: 'demandes:traiter', module: 'preventif' },
  purpose: {
    fr: 'Pour voir d’un coup d’œil les entretiens de l’année et préparer la charge de l’équipe : chaque bâtiment a son tableau, chaque plan sa ligne, chaque mois sa colonne.',
    nl: 'Om in één oogopslag de onderhoudsbeurten van het jaar te zien en de werklast van de ploeg voor te bereiden: elk gebouw heeft zijn tabel, elk plan zijn regel, elke maand haar kolom.',
  },
  layout: [
    { fr: '[[1]] Les filtres : année, bâtiment, corps de métier, et l’impression.', nl: '[[1]] De filters: jaar, gebouw, vakgebied, en de afdruk.' },
    { fr: '[[2]] Un tableau par bâtiment ; en bas, la charge prévue par mois, en heures.', nl: '[[2]] Een tabel per gebouw; onderaan de geplande werklast per maand, in uren.' },
  ],
  overviewShot: 'calendrier-preventif-overview',
  procedures: [
    {
      title: { fr: 'Lire le calendrier d’une année', nl: 'De kalender van een jaar lezen' },
      when: { fr: 'Vous préparez les mois à venir ou vous vérifiez ce qui a été fait.', nl: 'U bereidt de komende maanden voor of controleert wat er gedaan is.' },
      steps: [
        { fr: 'Dans {{nav.calendrier_preventif}}, choisissez l’année, et au besoin un bâtiment ou un corps de métier.', nl: 'Kies in {{nav.calendrier_preventif}} het jaar, en indien nodig een gebouw of een vakgebied.' },
        { fr: 'Un numéro est une fiche déjà créée : cliquez dessus pour l’ouvrir. Une date est une échéance prévue ; « ≈ » signale une date estimée.', nl: 'Een nummer is een reeds aangemaakte fiche: klik erop om ze te openen. Een datum is een geplande vervaldag; « ≈ » wijst op een geschatte datum.' },
        { fr: 'Sous les tableaux, lisez la charge prévue par mois. Les échéances d’un plan sans durée estimée sont comptées à part.', nl: 'Lees onder de tabellen de geplande werklast per maand. De vervaldagen van een plan zonder geschatte duur worden apart geteld.' },
      ],
      result: { fr: 'Vous savez quels mois seront chargés et pouvez avancer ou décaler des entretiens dans {{nav.preventif}}.', nl: 'U weet welke maanden druk zullen zijn en kunt onderhoudsbeurten vervroegen of verschuiven in {{nav.preventif}}.' },
    },
    {
      title: { fr: 'Imprimer le calendrier pour une réunion', nl: 'De kalender afdrukken voor een vergadering' },
      when: { fr: 'Vous présentez les entretiens de l’année à l’équipe ou à la direction.', nl: 'U stelt de onderhoudsbeurten van het jaar voor aan de ploeg of de directie.' },
      steps: [
        { fr: 'Choisissez l’année et, si besoin, un bâtiment.', nl: 'Kies het jaar en, indien nodig, een gebouw.' },
        { fr: 'Cliquez sur {{impression.bouton}} : la page s’imprime sans menu ni boutons, avec l’entité, l’année et la date.', nl: 'Klik op {{impression.bouton}}: de pagina wordt afgedrukt zonder menu of knoppen, met de entiteit, het jaar en de datum.' },
      ],
      result: { fr: 'Vous avez le calendrier sur papier ou en PDF.', nl: 'U hebt de kalender op papier of als PDF.' },
    },
  ],
  faq: [
    { q: { fr: 'Pourquoi certaines dates ont-elles « ≈ » ?', nl: 'Waarom hebben sommige data « ≈ »?' }, a: { fr: 'Ce plan se compte depuis le jour où l’entretien est fait : tant qu’il n’est pas fait, les dates suivantes sont estimées.', nl: 'Dit plan wordt gerekend vanaf de dag waarop het onderhoud gebeurt: zolang het niet gebeurd is, zijn de volgende data geschat.' } },
  ],
  seeAlso: ['preventif', 'planning'],
  shots: [{ id: 'calendrier-preventif-overview', path: '/calendrier-preventif', marks: [{ sel: '.ant-space' }, { sel: '.tableau-defile' }], caption: { fr: 'Calendrier préventif', nl: 'Preventieve kalender' } }],
};
export default topic;
