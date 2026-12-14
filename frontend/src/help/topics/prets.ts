/**
 * Fiche d'aide « Prêts » (0.30.0, étape 25, points 3 et 4 ; MAT-03, MAT-09 ; module « materiel »).
 * 0.31.0 (étape 26 ; MAT-04 à MAT-06) : remise, retour, bon de prêt, logistique ; trois captures de plus.
 */
import type { HelpTopic } from '../types';

const topic: HelpTopic = {
  id: 'prets', path: '/prets', group: 'demandeur', titleKey: 'nav.prets',
  roles: ['agent', 'gestionnaire_reservations', 'responsable'],
  acces: { entite: true, module: 'materiel' },
  purpose: {
    fr: 'Suivre ses demandes de prêt de matériel et télécharger le bon ; pour le gestionnaire des réservations, accorder les quantités, remettre le matériel et enregistrer son retour.',
    nl: 'Zijn uitleenaanvragen voor materiaal opvolgen en de bon downloaden; voor de beheerder reservaties: de hoeveelheden toestaan, het materiaal afgeven en de terugkeer registreren.',
  },
  layout: [
    { fr: '[[1]] Les vues : vos prêts ; pour le gestionnaire, « À valider », « Sortis » (matériel dehors, en retard signalé) et « Tous ».', nl: '[[1]] De weergaven: uw uitleningen; voor de beheerder « Goed te keuren », « Uitgeleend » (materiaal buiten, te laat aangeduid) en « Alle ».' },
    { fr: '[[2]] Chaque prêt : période, matériel, état écrit, et les boutons qui vous sont permis.', nl: '[[2]] Elke uitlening: periode, materiaal, geschreven status, en de knoppen die u mag gebruiken.' },
  ],
  overviewShot: 'prets-overview',
  procedures: [
    {
      title: { fr: 'Suivre ou annuler son prêt', nl: 'Zijn uitlening opvolgen of annuleren' },
      when: { fr: 'Après avoir demandé un prêt.', nl: 'Na een uitleenaanvraag.' },
      steps: [
        { fr: 'Ouvrez {{nav.prets}} : l’état est écrit (en attente, accordé, refusé, annulé).', nl: 'Open {{nav.prets}}: de status staat er (in afwachting, toegestaan, geweigerd, geannuleerd).' },
        { fr: 'Tant que le prêt n’a pas commencé, {{pret.annuler}} le libère.', nl: 'Zolang de uitlening niet begonnen is, maakt {{resa.annuler}} ze vrij.' },
      ],
      result: { fr: 'Vous êtes averti quand le prêt est accordé, en entier ou en partie, ou refusé.', nl: 'U wordt verwittigd wanneer de uitlening toegestaan wordt, geheel of gedeeltelijk, of geweigerd.' },
    },
    {
      title: { fr: 'Accorder un prêt (arbitrage)', nl: 'Een uitlening toestaan (arbitrage)' },
      when: { fr: 'Une demande attend dans « À valider ».', nl: 'Een aanvraag wacht in « Goed te keuren ».' },
      acces: { permission: 'materiel:gerer', module: 'materiel' },
      steps: [
        { fr: 'Cliquez sur {{pret.accorder}} : chaque article montre la quantité demandée et la quantité disponible sans ce prêt.', nl: 'Klik op {{pret.accorder}}: elk artikel toont de gevraagde en de beschikbare hoeveelheid zonder deze uitlening.' },
        { fr: 'Gardez ou réduisez chaque quantité (zéro pour un article que vous ne prêtez pas), puis confirmez.', nl: 'Behoud of verminder elke hoeveelheid (nul voor een artikel dat u niet uitleent) en bevestig.' },
      ],
      result: { fr: 'Le prêt est « Accordé » ; le demandeur en est averti, avec « accordé en partie » si vous avez réduit. Quand le prêt approche, une demande de logistique et ses tâches (préparation, livraison, reprise, rangement) arrivent au service technique.', nl: 'De uitlening is « Toegestaan »; de aanvrager wordt verwittigd, met « gedeeltelijk toegestaan » als u verminderd hebt. Wanneer de uitlening nadert, komen een logistieke aanvraag en haar taken (voorbereiding, levering, ophaling, opbergen) bij de technische dienst.' },
      shots: ['prets-arbitrage'],
    },
    {
      title: { fr: 'Remettre le matériel', nl: 'Het materiaal afgeven' },
      when: { fr: 'Le jour du retrait ou de la livraison, au plus tôt sept jours avant le début.', nl: 'De dag van de afhaling of de levering, ten vroegste zeven dagen vóór het begin.' },
      acces: { permission: 'materiel:gerer', module: 'materiel' },
      steps: [
        { fr: 'Sur un prêt accordé, cliquez sur {{pret.remettre}}.', nl: 'Klik op een toegestane uitlening op {{pret.remettre}}.' },
        { fr: 'Comptez ce qui sort (la quantité accordée est proposée) ; pour la sono ou un autre article numéroté, choisissez les numéros.', nl: 'Tel wat vertrekt (de toegestane hoeveelheid wordt voorgesteld); kies voor het geluid of een ander genummerd artikel de nummers.' },
        { fr: 'Écrivez le nom de la personne qui reçoit le matériel, confirmez, puis faites-la signer sur l’écran (ou {{pret.signature.plus_tard}}).', nl: 'Schrijf de naam van wie het materiaal ontvangt, bevestig, en laat hem tekenen op het scherm (of {{pret.signature.plus_tard}}).' },
      ],
      result: { fr: 'Le prêt est « Remis » ; le bon de prêt en PDF porte la signature. La veille de la fin, le demandeur reçoit un rappel ; en retard, vous êtes averti.', nl: 'De uitlening is « Afgegeven »; de uitleenbon in PDF draagt de handtekening. De dag vóór het einde krijgt de aanvrager een herinnering; te laat wordt u verwittigd.' },
      shots: ['prets-remise'],
    },
    {
      title: { fr: 'Enregistrer le retour', nl: 'De terugkeer registreren' },
      when: { fr: 'Quand le matériel revient.', nl: 'Wanneer het materiaal terugkomt.' },
      acces: { permission: 'materiel:gerer', module: 'materiel' },
      steps: [
        { fr: 'Dans « Sortis », cliquez sur {{pret.rendre}}.', nl: 'Klik in « Uitgeleend » op {{pret.rendre}}.' },
        { fr: 'Pour chaque article, indiquez ce qui manque et ce qui est abîmé (le reste revient complet) ; pour une pièce numérotée, son état. Le montant suit le barème de l’article.', nl: 'Geef voor elk artikel aan wat ontbreekt en wat beschadigd is (de rest komt volledig terug); voor een genummerd stuk zijn staat. Het bedrag volgt het tarief van het artikel.' },
        { fr: 'Laissez cochée la demande de réparation si du matériel est abîmé, ajoutez une remarque, confirmez ; faites signer, puis ajoutez des photos depuis la fiche du prêt.', nl: 'Laat de herstelaanvraag aangevinkt als er materiaal beschadigd is, voeg een opmerking toe, bevestig; laat tekenen en voeg daarna foto’s toe vanuit de fiche van de uitlening.' },
      ],
      result: { fr: 'Le prêt est « Rendu ». Le matériel manquant ou abîmé passe hors service (il revient avec la réparation, ou à la main dans « Matériel ») ; le demandeur est averti et retrouve le montant sur son bon.', nl: 'De uitlening is « Teruggebracht ». Ontbrekend of beschadigd materiaal gaat buiten dienst (het komt terug met de herstelling, of met de hand in « Materiaal »); de aanvrager wordt verwittigd en vindt het bedrag op zijn bon.' },
      shots: ['prets-retour', 'prets-rendu'],
    },
  ],
  faq: [
    { q: { fr: 'Où trouver le bon de prêt ?', nl: 'Waar vind ik de uitleenbon?' }, a: { fr: 'Ouvrez le prêt : « Bon de prêt (PDF) » le télécharge, dans votre langue. Après le retour, il devient « Bon de prêt et de retour », avec ce qui manque et le montant.', nl: 'Open de uitlening: « Uitleenbon (PDF) » downloadt hem, in uw taal. Na de terugkeer wordt het « Uitleen- en terugkeerbon », met wat ontbreekt en het bedrag.' } },
    { q: { fr: 'Le montant d’un manque est-il facturé ?', nl: 'Wordt het bedrag van een tekort gefactureerd?' }, a: { fr: 'Le montant est calculé et imprimé sur le bon. Sa facturation (caution, facture d’une association) viendra avec les tarifs.', nl: 'Het bedrag wordt berekend en op de bon gedrukt. De facturatie (waarborg, factuur van een vereniging) komt met de tarieven.' } },
    { q: { fr: 'Le matériel commandé avec une salle apparaît-il ici ?', nl: 'Verschijnt het materiaal dat bij een zaal besteld werd hier?' }, a: { fr: 'Oui, marqué « Avec une salle ». Il s’accorde à part ; si la réservation est annulée ou refusée, le prêt l’est aussi.', nl: 'Ja, gemarkeerd « Bij een zaal ». Het wordt apart toegestaan; als de reservatie geannuleerd of geweigerd wordt, de uitlening ook.' } },
  ],
  seeAlso: ['materiel', 'reservations'],
  shots: [
    { id: 'prets-overview', path: '/prets', actions: [{ clickSel: '.vue-entite' }, { wait: 800 }], marks: [{ sel: '.prets-vues' }, { sel: '.ant-table' }], caption: { fr: 'Les prêts', nl: 'De uitleningen' } },
    { id: 'prets-arbitrage', path: '/prets', compte: 'gestionnaire_reservations', actions: [{ clickSel: '.vue-a_valider' }, { wait: 800 }, { clickSel: '.ant-table-row .ant-btn-primary' }, { wait: 800 }], clip: 'modal', caption: { fr: 'Accorder les quantités', nl: 'De hoeveelheden toestaan' } },
    { id: 'prets-remise', path: '/prets', compte: 'gestionnaire_reservations', actions: [{ clickSel: '.vue-entite' }, { wait: 800 }, { clickSel: '.pret-remettre' }, { wait: 800 }, { clickSel: '.pret-remise-lignes .ant-select' }, { wait: 400 }, { clickSel: '.ant-select-item-option' }, { clickSel: '.ant-modal-title' }, { wait: 400 }], clip: 'modal', marks: [{ sel: '.pret-remise-lignes' }, { sel: '#pret-remis-a' }], caption: { fr: 'Remettre le matériel', nl: 'Het materiaal afgeven' } },
    { id: 'prets-retour', path: '/prets', compte: 'gestionnaire_reservations', actions: [{ clickSel: '.vue-remis' }, { wait: 800 }, { clickSel: '.pret-rendre' }, { wait: 800 }, { fill: { sel: '.pret-retour-lignes .ant-list-item:first-child .pret-retour-manquante input', value: '1' } }, { fill: { sel: '.pret-retour-lignes .ant-list-item:last-child .pret-retour-abimee input', value: '1' } }, { clickSel: '.ant-modal-title' }, { wait: 400 }], clip: 'modal', marks: [{ sel: '.pret-retour-lignes' }, { sel: '.pret-retour-total' }], caption: { fr: 'Enregistrer le retour', nl: 'De terugkeer registreren' } },
    { id: 'prets-rendu', path: '/prets', compte: 'gestionnaire_reservations', actions: [{ clickSel: '.vue-entite' }, { wait: 800 }, { clickSel: '.pret-etat-rendu .ant-btn-link' }, { wait: 800 }, { scrollSel: '.pret-photos' }], clip: 'drawer', marks: [{ sel: '.pret-retour-bloc' }, { sel: '.pret-photos' }], caption: { fr: 'Un prêt rendu, avec son bon', nl: 'Een teruggebrachte uitlening, met haar bon' } },
  ],
};
export default topic;
