/**
 * Bon de prêt et de retour en PDF (cahier des charges MAT-06, LNG-06 ; version 0.31.0, étape 26, point 2). Par `pdfkit`
 * (standard, section 4.2 ; TEC-03), comme le bon de travail (services/bon-travail.js), polices de base du PDF.
 *   1. GET /api/prets/:id/bon : le demandeur du prêt et qui gère le matériel de l'entité (comme la fiche du prêt) ; autre
 *      entité 403 ; prêt d'un autre demandeur 404 (règle 6 de services/prets.js).
 *   2. Langue : celle de l'emprunteur (préférence du compte du demandeur) ; `langue` la force (FR ou NL, LNG-06 : document
 *      remis à un membre du personnel ou à un tiers, dans sa langue).
 *   3. Contenu : entité, numéro, période, remise (retrait au lieu de stockage ou livraison au lieu), pour quoi, pour qui
 *      (service ou tiers : nom), demandeur ; lignes (article, quantité demandée, accordée, sortie, unités sorties) ;
 *      conditions de prêt de chaque article dans la langue du bon ; remise (date, personne qui reçoit, signature
 *      dessinée, sinon une zone à signer) ; retour, une fois le prêt rendu (pour chaque article : complet, manquant,
 *      abîmé, état de chaque unité, montant au barème ; total ; remarque du retour ; signature du retour, sinon une zone à
 *      signer). Titre « Bon de prêt » avant le retour, « Bon de prêt et de retour » après. Jamais le motif d'un refus ou
 *      d'une annulation, ni les photos.
 *   4. Journal : pret.bon (numéro, langue, retour), jamais le contenu.
 * Le MCP ne transporte aucun fichier (écart E-17) : le bon se télécharge dans l'application.
 */
const { getDb } = require('../database');
const { logAudit } = require('../audit');
const bt = require('./bon-travail');
const prets = require('./prets');

const { propre, NOIR, GRIS, LIGNE } = bt;

const T = {
  fr: {
    titre: 'Bon de prêt', titreRetour: 'Bon de prêt et de retour', pret: 'Prêt', periode: 'Période', du: 'du', au: 'au', remise: 'Remise',
    retrait: 'Retrait au lieu de stockage', livraison: 'Livraison', objet: 'Pour quoi', pour: 'Pour qui', interne: 'Usage interne',
    demandeur: 'Demandeur', reservation: 'Réservation de salle', materiel: 'Matériel', article: 'Article', demande: 'Demandé', accorde: 'Accordé',
    sorti: 'Sorti', unites: 'Unités', conditions: 'Conditions de prêt', remiseTitre: 'Remise du matériel', remisLe: 'Remis le', recu: 'Reçu par',
    signature: 'Signature', aSigner: 'Signature de la personne qui reçoit le matériel', retourTitre: 'Retour du matériel', renduLe: 'Rendu le',
    complet: 'complet', manquant: 'manquant', abime: 'abîmé', montant: 'Montant', total: 'Total des manques et dégâts', sansBareme: 'sans barème',
    remarque: 'Remarque', aSignerRetour: 'Signature de la personne qui rapporte le matériel', pasRemis: 'Le matériel n’est pas encore remis.',
    pasRendu: 'Le matériel n’est pas encore rendu.', etat: 'État', signePar: 'Signé par',
    etats: { en_attente: 'En attente', confirmee: 'Accordé', remis: 'Remis', rendu: 'Rendu', refusee: 'Refusé', annulee: 'Annulé' },
  },
  nl: {
    titre: 'Uitleenbon', titreRetour: 'Uitleen- en terugkeerbon', pret: 'Uitlening', periode: 'Periode', du: 'van', au: 'tot', remise: 'Afgifte',
    retrait: 'Afhalen in de opslagplaats', livraison: 'Levering', objet: 'Waarvoor', pour: 'Voor wie', interne: 'Intern gebruik',
    demandeur: 'Aanvrager', reservation: 'Zaalreservatie', materiel: 'Materiaal', article: 'Artikel', demande: 'Gevraagd', accorde: 'Toegestaan',
    sorti: 'Meegegeven', unites: 'Eenheden', conditions: 'Uitleenvoorwaarden', remiseTitre: 'Afgifte van het materiaal', remisLe: 'Afgegeven op', recu: 'Ontvangen door',
    signature: 'Handtekening', aSigner: 'Handtekening van de persoon die het materiaal ontvangt', retourTitre: 'Terugkeer van het materiaal', renduLe: 'Teruggebracht op',
    complet: 'volledig', manquant: 'ontbrekend', abime: 'beschadigd', montant: 'Bedrag', total: 'Totaal van tekorten en schade', sansBareme: 'zonder tarief',
    remarque: 'Opmerking', aSignerRetour: 'Handtekening van de persoon die het materiaal terugbrengt', pasRemis: 'Het materiaal is nog niet afgegeven.',
    pasRendu: 'Het materiaal is nog niet teruggebracht.', etat: 'Status', signePar: 'Ondertekend door',
    etats: { en_attente: 'In afwachting', confirmee: 'Toegestaan', remis: 'Afgegeven', rendu: 'Teruggebracht', refusee: 'Geweigerd', annulee: 'Geannuleerd' },
  },
};

const moment = (m) => (m ? `${m.slice(8, 10)}/${m.slice(5, 7)}/${m.slice(0, 4)} ${m.slice(11, 16)}` : '—');
/** Date SQL (UTC) d'une signature, à l'heure de Bruxelles. */
const instant = (sql, l) => bt.horodatage(l, new Date(`${sql.replace(' ', 'T')}Z`));
/** Montant en euros, virgule décimale (FR et NL). */
const euros = (c) => `${(c / 100).toFixed(2).replace('.', ',')} €`;

/** Règles 1 et 2 : bon d'un prêt. Rend { contenu, nom, langue }. */
async function bonPret(user, id, { langue } = {}, channel = 'api') {
  const p = prets.lisible(user, id);
  const db = getDb();
  const demandeur = db.prepare('SELECT first_name, last_name, preferred_lang FROM users WHERE id = ?').get(p.demandeur_id) || {};
  const l = langue === 'nl' || langue === 'fr' ? langue : demandeur.preferred_lang === 'nl' ? 'nl' : 'fr';
  const L = T[l];
  const lignes = prets.lignesDe(id);
  const conditions = db.prepare(`SELECT a.code, a.nom_fr, a.nom_nl, a.conditions_fr, a.conditions_nl FROM pret_lignes g JOIN materiel_articles a ON a.id = g.article_id
    WHERE g.pret_id = ? AND a.conditions_fr IS NOT NULL ORDER BY a.code`).all(id);
  const lieu = p.lieu_id ? db.prepare('SELECT code, nom_fr, nom_nl FROM lieux WHERE id = ?').get(p.lieu_id) : null;
  const resa = p.reservation_id ? db.prepare('SELECT numero FROM reservations WHERE id = ?').get(p.reservation_id) : null;
  const entite = db.prepare('SELECT nom_fr, nom_nl FROM entites WHERE id = ?').get(p.entite_id);
  const rendu = p.etat === 'rendu';
  const remis = p.etat === 'remis' || rendu;
  const sigRemise = prets.signaturePourBon(id, 'remise');
  const sigRetour = prets.signaturePourBon(id, 'retour');
  const titre = rendu ? L.titreRetour : L.titre;
  const nomArticle = (x) => `${l === 'nl' ? x.nom_nl : x.nom_fr} (${x.code})`;
  const contenu = await bt.document(l, { titre, sousTitre: `${L.pret} ${p.numero}`, entite: entite ? entite[`nom_${l}`] : '' }, (doc) => {
    const gauche = doc.page.margins.left;
    const largeur = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const champ = (etiquette, valeur) => {
      if (valeur === null || valeur === undefined || valeur === '') return;
      doc.font('Helvetica-Bold').fontSize(10).fillColor(GRIS).text(`${propre(etiquette)} : `, gauche, doc.y, { continued: true, width: largeur });
      doc.font('Helvetica').fillColor(NOIR).text(propre(valeur), { width: largeur });
      doc.moveDown(0.15);
    };
    const titreBloc = (t) => {
      doc.moveDown(0.6);
      if (doc.y > doc.page.height - doc.page.margins.bottom - 120) doc.addPage();
      doc.font('Helvetica-Bold').fontSize(12).fillColor(NOIR).text(propre(t), gauche, doc.y, { width: largeur });
      doc.moveDown(0.3);
    };
    const zoneSignature = (etiquette, sig) => {
      if (doc.y > doc.page.height - doc.page.margins.bottom - 110) doc.addPage();
      doc.font('Helvetica-Bold').fontSize(10).fillColor(GRIS).text(propre(etiquette), gauche, doc.y, { width: largeur });
      const y = doc.y + 4;
      if (sig) {
        try { doc.image(sig.file, gauche, y, { fit: [largeur / 2, 70] }); } catch (e) { /* image illisible : zone vide */ }
        doc.y = y + 74;
        doc.font('Helvetica').fontSize(9).fillColor(GRIS).text(propre(`${L.signePar} ${sig.signataire}, ${instant(sig.le, l)}`), gauche, doc.y, { width: largeur });
      } else {
        doc.strokeColor(LIGNE).lineWidth(0.5).rect(gauche, y, largeur / 2, 50).stroke();
        doc.y = y + 58;
      }
      doc.fillColor(NOIR);
    };
    champ(L.etat, L.etats[p.etat]);
    champ(L.periode, `${L.du} ${moment(p.debut)} ${L.au} ${moment(p.fin)}`);
    champ(L.remise, p.mode === 'livraison' && lieu ? `${L.livraison} : ${lieu.code} · ${l === 'nl' ? lieu.nom_nl : lieu.nom_fr}` : L.retrait);
    champ(L.objet, p.objet);
    champ(L.pour, p.beneficiaire === 'tiers' ? [p.beneficiaire_nom, p.beneficiaire_contact].filter(Boolean).join(' · ') : L.interne);
    champ(L.demandeur, `${demandeur.first_name || ''} ${demandeur.last_name || ''}`.trim());
    if (resa) champ(L.reservation, resa.numero);

    titreBloc(L.materiel);
    for (const x of lignes) {
      const quantites = [`${L.demande} ${x.quantite_demandee}`, x.quantite_accordee !== null ? `${L.accorde} ${x.quantite_accordee}` : null,
        x.quantite_sortie !== null ? `${L.sorti} ${x.quantite_sortie}` : null].filter(Boolean).join(' · ');
      doc.font('Helvetica-Bold').fontSize(10).fillColor(NOIR).text(propre(nomArticle(x)), gauche, doc.y, { width: largeur });
      doc.font('Helvetica').fontSize(10).fillColor(NOIR).text(propre(quantites), gauche + 12, doc.y, { width: largeur - 12 });
      if (x.unites.length) doc.text(propre(`${L.unites} : ${x.unites.map((u) => u.numero).join(', ')}`), gauche + 12, doc.y, { width: largeur - 12 });
      doc.moveDown(0.2);
    }
    if (conditions.length) {
      titreBloc(L.conditions);
      for (const c of conditions) {
        doc.font('Helvetica-Bold').fontSize(10).text(propre(nomArticle(c)), gauche, doc.y, { width: largeur });
        doc.font('Helvetica').fontSize(10).text(propre(l === 'nl' ? c.conditions_nl : c.conditions_fr), gauche, doc.y, { width: largeur });
        doc.moveDown(0.2);
      }
    }

    titreBloc(L.remiseTitre);
    if (remis) {
      champ(L.remisLe, moment(p.remis_le));
      champ(L.recu, p.remis_a);
    } else doc.font('Helvetica').fontSize(10).fillColor(GRIS).text(propre(L.pasRemis), gauche, doc.y, { width: largeur }).fillColor(NOIR);
    doc.moveDown(0.3);
    zoneSignature(L.aSigner, sigRemise);

    titreBloc(L.retourTitre);
    if (rendu) {
      champ(L.renduLe, moment(p.rendu_le));
      for (const x of lignes.filter((y) => (y.quantite_sortie ?? 0) > 0)) {
        const manq = x.quantite_manquante || 0;
        const abim = x.quantite_abimee || 0;
        const etat = x.unites.length
          ? x.unites.map((u) => `${u.numero} : ${L[u.etat_retour === 'abime' ? 'abime' : u.etat_retour === 'manquant' ? 'manquant' : 'complet']}`).join(', ')
          : [`${x.quantite_sortie - manq - abim} ${L.complet}`, manq ? `${manq} ${L.manquant}` : null, abim ? `${abim} ${L.abime}` : null].filter(Boolean).join(', ');
        const sansBareme = (manq && x.bareme_manque_cents === null) || (abim && x.bareme_degat_cents === null);
        const montant = manq || abim ? ` — ${L.montant} ${euros(x.montant_cents || 0)}${sansBareme ? ` (${L.sansBareme})` : ''}` : '';
        doc.font('Helvetica-Bold').fontSize(10).fillColor(NOIR).text(propre(nomArticle(x)), gauche, doc.y, { width: largeur });
        doc.font('Helvetica').fontSize(10).text(propre(`${etat}${montant}`), gauche + 12, doc.y, { width: largeur - 12 });
        doc.moveDown(0.2);
      }
      if (p.montant_cents !== null) champ(L.total, euros(p.montant_cents));
      champ(L.remarque, p.rendu_remarque);
    } else doc.font('Helvetica').fontSize(10).fillColor(GRIS).text(propre(L.pasRendu), gauche, doc.y, { width: largeur }).fillColor(NOIR);
    doc.moveDown(0.3);
    zoneSignature(L.aSignerRetour, sigRetour);
  });
  logAudit(user.id, 'pret.bon', 'pret', id, { numero: p.numero, langue: l, retour: rendu ? 1 : 0 }, channel, p.entite_id);
  return { contenu, nom: `${p.numero}-${l === 'nl' ? 'uitleenbon' : 'bon-de-pret'}.pdf`, langue: l };
}

module.exports = { bonPret, T };
