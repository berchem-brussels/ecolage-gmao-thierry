/**
 * Fiche d'aide « Contrôles réglementaires » (0.37.0, étape 30, point 2 ; CTL-02, CTL-03 ; module « controles ») :
 * échéancier, enregistrement d'un contrôle fait, remarques suivies jusqu'à leur levée.
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'controles', path: '/controles', group: 'service', titleKey: 'nav.controles', roles: ['gestionnaire', 'responsable'],
  acces: { permission: 'demandes:traiter', module: 'controles' },
  purpose: {
    fr: 'Pour ne laisser passer aucune date de contrôle et suivre chaque remarque de l’organisme jusqu’à ce qu’elle soit réglée. L’application vous avertit 90, 30 et 7 jours avant l’échéance, puis quand elle est passée.',
    nl: 'Om geen enkele keuringsdatum te missen en elke opmerking van het organisme op te volgen tot ze geregeld is. De toepassing verwittigt u 90, 30 en 7 dagen voor de vervaldag, en daarna als die voorbij is.',
  },
  layout: [
    { fr: '[[1]] Les onglets : l’échéancier, le tableau par bâtiment, et les remarques à lever de toute l’entité.', nl: '[[1]] De tabbladen: de kalender, de tabel per gebouw en de op te lossen opmerkingen van de hele entiteit.' },
    { fr: '[[2]] La liste, le contrôle le plus urgent d’abord. Cliquez sur un nom pour ouvrir sa fiche.', nl: '[[2]] De lijst, met de dringendste keuring eerst. Klik op een naam om de fiche te openen.' },
  ],
  overviewShot: 'controles-overview',
  procedures: [
    {
      title: { fr: 'Suivre un nouveau contrôle', nl: 'Een nieuwe keuring opvolgen' },
      when: { fr: 'Un bâtiment ou un équipement doit être contrôlé et n’est pas dans la liste.', nl: 'Een gebouw of uitrusting moet gekeurd worden en staat niet in de lijst.' },
      steps: [
        { fr: 'Dans {{nav.controles}}, cliquez sur {{ctr.suivre}} et choisissez le type.', nl: 'Klik in {{nav.controles}} op {{ctr.suivre}} en kies de soort.' },
        { fr: 'Choisissez l’équipement ou le lieu, puis la prochaine échéance : elle est écrite sur le dernier rapport. Si elle est déjà passée, donnez-la quand même.', nl: 'Kies de uitrusting of de plaats en daarna de volgende vervaldag: die staat op het laatste verslag. Is ze al voorbij, geef ze dan toch op.' },
        { fr: 'Ajoutez l’organisme habituel si vous le connaissez, puis cliquez sur {{ctr.suivre.bouton}}.', nl: 'Voeg het gebruikelijke organisme toe als u het kent en klik op {{ctr.suivre.bouton}}.' },
      ],
      result: { fr: 'Le contrôle est dans l’échéancier et les alertes partiront toutes seules.', nl: 'De keuring staat in de kalender en de waarschuwingen vertrekken vanzelf.' },
    },
    {
      title: { fr: 'Enregistrer un contrôle fait', nl: 'Een uitgevoerde keuring registreren' },
      when: { fr: 'L’organisme est passé et vous avez son rapport.', nl: 'Het organisme is langsgekomen en u hebt zijn verslag.' },
      steps: [
        { fr: 'Ouvrez le contrôle et cliquez sur {{ctr.passage}}.', nl: 'Open de keuring en klik op {{ctr.passage}}.' },
        { fr: 'Donnez la date, l’organisme et le résultat tel qu’il est écrit sur le rapport.', nl: 'Geef de datum, het organisme en het resultaat zoals het op het verslag staat.' },
        { fr: 'S’il y a des remarques, écrivez-les une par une, avec leur délai s’il y en a un.', nl: 'Zijn er opmerkingen, schrijf ze dan één voor één, met hun termijn als die er is.' },
        { fr: 'Joignez le rapport et enregistrez. L’échéance suivante se calcule par la fréquence légale ; donnez une date si le rapport en fixe une autre, et toujours après un résultat non conforme.', nl: 'Voeg het verslag toe en sla op. De volgende vervaldag wordt berekend met de wettelijke frequentie; geef een datum als het verslag er een andere vastlegt, en altijd na een niet-conform resultaat.' },
      ],
      result: { fr: 'L’échéance est à jour et le rapport se retrouve dans la fiche.', nl: 'De vervaldag is bijgewerkt en het verslag staat in de fiche.' },
    },
    {
      title: { fr: 'Régler une remarque', nl: 'Een opmerking oplossen' },
      when: { fr: 'L’organisme a demandé une réparation ou une correction.', nl: 'Het organisme vroeg een herstelling of een aanpassing.' },
      steps: [
        { fr: 'Ouvrez le contrôle. {{ctr.fiche}} crée la fiche d’intervention pour l’équipe, si vous en avez besoin.', nl: 'Open de keuring. {{ctr.fiche}} maakt de interventiefiche voor de ploeg aan, als u die nodig hebt.' },
        { fr: 'Quand c’est réglé, cliquez sur {{ctr.lever}} et écrivez ce qui a été fait. Une fiche terminée ne lève pas la remarque toute seule.', nl: 'Is het geregeld, klik dan op {{ctr.lever}} en schrijf wat er gedaan is. Een beëindigde fiche lost de opmerking niet vanzelf op.' },
      ],
      result: { fr: 'La remarque quitte l’onglet des remarques à lever ; elle reste lisible dans la fiche, avec votre explication.', nl: 'De opmerking verdwijnt uit het tabblad met op te lossen opmerkingen; ze blijft leesbaar in de fiche, met uw uitleg.' },
    },
    {
      title: { fr: 'Préparer le tableau pour le conseiller en prévention', nl: 'De tabel voor de preventieadviseur voorbereiden' },
      when: { fr: 'Il demande où en sont les bâtiments, ou vous préparez une réunion.', nl: 'Hij vraagt hoe het met de gebouwen staat, of u bereidt een vergadering voor.' },
      steps: [
        { fr: 'Ouvrez l’onglet {{ctr.onglet.batiments}}. Un bâtiment marqué « {{cfm.aucun_suivi}} » n’est peut-être pas encore encodé : vérifiez-le d’abord.', nl: 'Open het tabblad {{ctr.onglet.batiments}}. Een gebouw met « {{cfm.aucun_suivi}} » is misschien nog niet ingevoerd: kijk dat eerst na.' },
        { fr: 'Cochez {{cfm.a_traiter}} pour ne garder que ce qui demande une action. Cliquez sur un nombre pour voir les contrôles qu’il compte.', nl: 'Vink {{cfm.a_traiter}} aan om enkel te houden wat een actie vraagt. Klik op een getal om de keuringen te zien die het telt.' },
        { fr: 'Cliquez sur {{export.bouton}}, puis Excel : le fichier a une feuille par bâtiment, une avec chaque contrôle et une avec les remarques à lever.', nl: 'Klik op {{export.bouton}} en kies Excel: het bestand heeft een blad per gebouw, een met elke keuring en een met de op te lossen opmerkingen.' },
      ],
      result: { fr: 'Vous avez un fichier à lui envoyer, daté du jour.', nl: 'U hebt een bestand om hem te sturen, met de datum van vandaag.' },
    },
  ],
  faq: [
    { q: { fr: '« À jour » veut-il dire conforme ?', nl: 'Betekent « In orde » conform?' }, a: { fr: 'Non. « À jour » dit seulement que l’échéance n’est pas passée. Regardez le dernier résultat et les remarques ouvertes.', nl: 'Nee. « In orde » zegt enkel dat de vervaldag niet voorbij is. Kijk naar het laatste resultaat en de openstaande opmerkingen.' } },
    { q: { fr: 'Je me suis trompé en enregistrant un contrôle. Que faire ?', nl: 'Ik heb me vergist bij het registreren van een keuring. Wat nu?' }, a: { fr: 'Ouvrez sa fiche et cliquez sur {{ctr.annuler}} sous le dernier contrôle : l’ancienne échéance revient. Enregistrez-le ensuite à nouveau.', nl: 'Open de fiche en klik op {{ctr.annuler}} onder de laatste keuring: de vorige vervaldag komt terug. Registreer ze daarna opnieuw.' } },
  ],
  seeAlso: ['types-controle', 'preventif'],
  shots: [{ id: 'controles-overview', path: '/controles', marks: [{ sel: '.ant-tabs-nav' }, { sel: '.ant-table-wrapper' }], caption: { fr: 'Contrôles réglementaires', nl: 'Wettelijke keuringen' } }],
};
export default topic;
