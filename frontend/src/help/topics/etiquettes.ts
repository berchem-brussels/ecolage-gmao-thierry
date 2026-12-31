/** Fiche d'aide « Étiquettes QR » (0.38.0, étape 32, point 3 ; DEM-13, OUV-11). */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'etiquettes', path: '/etiquettes', group: 'service', titleKey: 'nav.etiquettes', roles: ['gestionnaire', 'responsable'],
  acces: { permission: 'lieux:gerer', module: 'patrimoine' },
  purpose: {
    fr: 'Pour imprimer les étiquettes à coller sur les locaux et les équipements. Un agent qui en scanne une avec son téléphone arrive sur une demande déjà remplie ; un ouvrier qui scanne un équipement ouvre sa fiche.',
    nl: 'Om de etiketten af te drukken die op lokalen en uitrustingen gekleefd worden. Een medewerker die er een scant met zijn telefoon, komt op een al ingevulde aanvraag; een arbeider die een uitrusting scant, opent de fiche.',
  },
  layout: [
    { fr: '[[1]] L’adresse que les étiquettes ouvriront : vérifiez-la avant de coller.', nl: '[[1]] Het adres dat de etiketten zullen openen: controleer het voor u kleeft.' },
    { fr: '[[2]] Quoi étiqueter, dans quel bâtiment, et la taille.', nl: '[[2]] Wat u etiketteert, in welk gebouw, en de grootte.' },
    { fr: '[[3]] Les étiquettes, avec une case pour retirer celles dont vous n’avez pas besoin.', nl: '[[3]] De etiketten, met een vakje om weg te laten wat u niet nodig hebt.' },
  ],
  overviewShot: 'etiquettes-overview',
  procedures: [
    {
      title: { fr: 'Imprimer des étiquettes', nl: 'Etiketten afdrukken' },
      when: { fr: 'Quand un bâtiment est prêt : lieux et équipements encodés, adresse de l’application définitive.', nl: 'Wanneer een gebouw klaar is: plaatsen en uitrustingen ingevoerd, definitief adres van de toepassing.' },
      steps: [
        { fr: 'Choisissez {{qr.quoi.lieu}} ou {{qr.quoi.equipement}}, puis le bâtiment.', nl: 'Kies {{qr.quoi.lieu}} of {{qr.quoi.equipement}}, en daarna het gebouw.' },
        { fr: 'Choisissez la taille et décochez les étiquettes inutiles.', nl: 'Kies de grootte en vink de overbodige etiketten uit.' },
        { fr: 'Cliquez sur {{qr.imprimer}}, à l’échelle 100 %, sur du papier autocollant A4.', nl: 'Klik op {{qr.imprimer}}, op schaal 100 %, op zelfklevend A4-papier.' },
        { fr: 'Scannez-en une avant de coller les autres.', nl: 'Scan er een voor u de andere kleeft.' },
      ],
      result: { fr: 'Des étiquettes bilingues à découper, avec le code et le nom de chaque élément.', nl: 'Tweetalige etiketten om uit te knippen, met de code en de naam van elk element.' },
    },
    {
      title: { fr: 'Réimprimer une seule étiquette', nl: 'Eén etiket opnieuw afdrukken' },
      when: { fr: 'Quand une étiquette est abîmée, ou pour un élément ajouté après les autres.', nl: 'Wanneer een etiket beschadigd is, of voor een element dat later toegevoegd werd.' },
      steps: [
        { fr: 'Ouvrez la fiche du lieu ou de l’équipement et cliquez sur {{qr.etiquette}}.', nl: 'Open de fiche van de plaats of de uitrusting en klik op {{qr.etiquette}}.' },
        { fr: 'Choisissez la taille, puis cliquez sur {{qr.imprimer}}.', nl: 'Kies de grootte en klik op {{qr.imprimer}}.' },
      ],
      result: { fr: 'La même étiquette qu’avant : l’ancienne, si elle se lit encore, reste valable.', nl: 'Hetzelfde etiket als voorheen: het oude blijft geldig zolang het leesbaar is.' },
    },
  ],
  faq: [
    { q: { fr: 'Que contient le code ?', nl: 'Wat bevat de code?' }, a: { fr: 'L’adresse de l’application et un numéro. Aucun nom, aucune donnée, aucun droit : il faut se connecter comme d’habitude.', nl: 'Het adres van de toepassing en een nummer. Geen naam, geen gegevens, geen rechten: u moet zich aanmelden zoals gewoonlijk.' } },
    { q: { fr: 'Le nom d’un local a changé : faut-il refaire l’étiquette ?', nl: 'De naam van een lokaal is gewijzigd: moet het etiket opnieuw?' }, a: { fr: 'Le code continue de fonctionner. Refaites l’étiquette seulement pour le texte imprimé.', nl: 'De code blijft werken. Maak het etiket enkel opnieuw voor de gedrukte tekst.' } },
    { q: { fr: 'Et si l’élément est retiré ?', nl: 'En als het element weggehaald is?' }, a: { fr: 'Le code le dit et propose une demande pour le lieu. Enlevez l’étiquette.', nl: 'De code meldt dat en stelt een aanvraag voor de plaats voor. Haal het etiket weg.' } },
  ],
  seeAlso: ['patrimoine', 'equipements', 'nouvelle-demande'],
  shots: [{ id: 'etiquettes-overview', path: '/etiquettes', marks: [{ sel: '.ant-alert' }, { sel: '.etiquettes-choix' }, { sel: '.etiquettes' }], caption: { fr: 'Étiquettes QR', nl: 'QR-etiketten' } }],
};
export default topic;
