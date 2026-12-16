/**
 * Bon de travail en PDF (cahier des charges PLA-07, EXT-02 ; version 0.25.0, étape 21 A, point 1). Par `pdfkit`
 * (standard, section 4.2 ; TEC-03), polices de base du PDF, aucun fichier ni service extérieur.
 *   1. Bon d'une tâche : GET /api/taches/:id/bon. Le service technique (« demandes:entite ») pour toute tâche de l'entité ;
 *      l'ouvrier ou le chef d'équipe à qui elle revient (règle 15 de services/taches.js). Autre entité 403 ; tâche de
 *      l'entité qui ne revient pas à l'intervenant 404. 0.33.0 : hors version prestataire (règle 5), c'est le bon de sa
 *      demande (règle 8).
 *   2. Bons de la journée : GET /api/taches/bon-du-jour?date=&ouvrier_id=&tous= ; 0.33.0 : la pile des bons des demandes
 *      (règle 8) qui ont une tâche non annulée datée ce jour-là, un bon par demande, par heure de la première tâche du
 *      jour. Avec tous=1 (service technique seulement, sinon 403) : toutes les demandes de l'entité, pour la
 *      distribution du matin ; sinon celles des tâches confiées à l'ouvrier, directement ou par une de ses équipes.
 *      Ouvrier : soi-même par défaut ; le
 *      chef d'équipe, un membre de ses équipes ; le service, tout ouvrier qui a un rôle dans l'entité active (sinon 404).
 *      Une journée sans tâche donne un bon qui le dit.
 *   3. Langue (PLA-07) : celle de l'ouvrier pour la journée (préférence de son compte), celle du prestataire pour une
 *      tâche qui lui est confiée, sinon celle de la personne ; `langue` la force.
 *   4. Contenu, limité comme la fiche d'intervention (OUV-02) : entité, numéro de la demande et rang de la tâche,
 *      priorité, danger, catégorie, corps de métier, lieu (chemin et adresse), accès et clé, date, heure et durée prévues,
 *      titre, consignes de la tâche et de la qualification, description de la demande, contact du demandeur (nom,
 *      téléphone, adresse électronique) ; zones à remplir à la main (arrivée, départ, travaux réalisés, signature).
 *      Jamais le fil, les notes internes, le motif de la priorité, les coûts ni les autres tâches.
 *   5. Version prestataire (EXT-02) : pour une tâche confiée à un prestataire, le bon porte le prestataire et la référence
 *      du bon de commande ou du marché ; il ne porte ni l'accès et la clé ni le contact du demandeur : le contact est la
 *      personne du service technique qui imprime ou envoie (RGPD, minimisation). 0.25.0, point 2 (RGPD-11) : le nom et le
 *      téléphone du demandeur ne s'y ajoutent que si le gestionnaire le choisit à l'envoi (avecDemandeur).
 *   6. Journal : tache.bon et tache.bon_du_jour (numéro, rang ou date, ouvrier, langue), jamais le contenu.
 *   7. Mise en place (0.32.0, étape 26 bis ; SAL-07) : pour une tâche d'une demande de logistique de réservation, le bon
 *      porte la disposition (configuration, nombre de personnes), sa consigne, les éléments à installer et le plan de la
 *      disposition (image, réduite à la largeur de la page) : l'ouvrier sans smartphone l'a en main.
 *   8. Bon d'une demande (0.33.0, « démo », point 1 ; un bon par demande, comme le bon 3P) : GET /api/demandes/:id/bon.
 *      Rubriques du bon 3P, dans son ordre : titre « BON DE TRAVAIL – catégorie mère – catégorie » ; Demande (demandé
 *      le, lieu et adresse, n° de dossier, urgence, rendez-vous planifié) ; Objet et commentaire (avec la mise en place
 *      de la règle 7) ; Demandeur (nom, service, téléphone, courriel, bénéficiaire) ; Déroulement du dossier
 *      (gestionnaire qui a qualifié, chef d'équipe, planning du / au, date d'exécution) ; Personnel et équipe (chaque
 *      tâche, puis une ligne par ouvrier : nom, heures prestées, remarques, à remplir à la main) ; Instructions
 *      (consignes de chaque tâche et du service, lieu d'enlèvement du matériel, accès et clé, lignes pour le chef) ;
 *      Feedback de la personne chargée des travaux (grand cadre) et signature. Tâches imprimées : toutes celles non
 *      annulées pour le service technique ; pour l'intervenant, celles qui lui reviennent (aucune : 404). Sans droit
 *      sur les interventions 403 ; autre entité 403.
 *   9. Lieu d'enlèvement du matériel : celui de la tâche, saisi par le service ; à défaut, pour la logistique d'un prêt,
 *      les lieux de stockage des articles du prêt.
 *  10. Journal : demande.bon (numéro, langue, nombre de tâches), jamais le contenu.
 * Le MCP ne transporte aucun fichier (écart E-17) : le bon se télécharge dans l'application.
 */
const PDFDocument = require('pdfkit');
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { getSetting } = require('../settings');
const taches = require('./taches');

const peut = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
const jourBruxelles = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(date);

const T = {
  fr: {
    titre: 'Bon de travail', titreJour: 'Bon de travail de la journée', ouvrier: 'Ouvrier', date: 'Date', imprime: 'Imprimé le',
    demande: 'Demande', tache: 'tâche', priorite: 'Priorité', danger: 'DANGER', categorie: 'Catégorie', corps: 'Corps de métier',
    lieu: 'Lieu', adresse: 'Adresse', acces: 'Accès et clé', prevu: 'Prévu', duree: 'durée estimée', sans: '—',
    travail: 'Travail à faire', consignes: 'Consignes', consignesDemande: 'Consignes du service', description: 'Description de la demande',
    contact: 'Contact', contactService: 'Contact au service technique', demandeur: 'Demandeur', prestataire: 'Prestataire', reference: 'Référence (bon de commande ou marché)',
    equipe: 'Équipe', ouvriers: 'Ouvriers', arrivee: 'Arrivée', depart: 'Départ', realise: 'Travaux réalisés, constats', signature: 'Signature',
    signatureLocal: 'Signature du responsable du local', aucune: 'Aucune tâche prévue ce jour-là.', page: 'Page', sur: 'sur',
    miseEnPlace: 'Mise en place', disposition: 'Disposition', aInstaller: 'À installer', personnes: 'personnes', reservation: 'Réservation',
    bon3p: 'BON DE TRAVAIL', sDemande: 'Demande', demandeLe: 'Demandé le', dossier: 'N° de dossier', urgence: 'Urgence', rdv: 'Rendez-vous planifié',
    sObjet: 'Objet et commentaire', objet: 'Objet', commentaire: 'Commentaire', sDemandeur: 'Demandeur', nom: 'Nom', service: 'Service',
    telephone: 'Téléphone', courriel: 'Courriel', beneficiaire: 'Bénéficiaire', sDeroulement: 'Déroulement du dossier', gestionnaire: 'Gestionnaire',
    chefEquipe: 'Chef d’équipe', planningDu: 'Planning du', au: 'au', execution: 'Date d’exécution', sPersonnel: 'Personnel et équipe',
    heuresPrestees: 'Heures prestées', remarques: 'Remarques', reel: 'réel', sInstructions: 'Instructions', enlevement: 'Lieu d’enlèvement du matériel',
    enlevementPret: 'Matériel du prêt à prendre', sFeedback: 'Feedback de la personne chargée des travaux', tachesN: 'tâches', aucuneTache: 'Aucune tâche planifiée.',
    titrePile: 'Bons de travail du', dossierCourt: 'N°', ajuste: 'Ajusté', pretePour: 'prête pour', ouvriersPrevus: 'ouvriers prévus', informatique: 'Écran et ordinateur', informatiqueTexte: 'installés par le service informatique (pas par les ouvriers)',
    heures: 'h', minutes: 'min', jours: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
    mois: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
  },
  nl: {
    titre: 'Werkbon', titreJour: 'Werkbon van de dag', ouvrier: 'Arbeider', date: 'Datum', imprime: 'Afgedrukt op',
    demande: 'Aanvraag', tache: 'taak', priorite: 'Prioriteit', danger: 'GEVAAR', categorie: 'Categorie', corps: 'Vakgebied',
    lieu: 'Plaats', adresse: 'Adres', acces: 'Toegang en sleutel', prevu: 'Gepland', duree: 'geschatte duur', sans: '—',
    travail: 'Uit te voeren werk', consignes: 'Instructies', consignesDemande: 'Instructies van de dienst', description: 'Beschrijving van de aanvraag',
    contact: 'Contact', contactService: 'Contact bij de technische dienst', demandeur: 'Aanvrager', prestataire: 'Aannemer', reference: 'Referentie (bestelbon of opdracht)',
    equipe: 'Ploeg', ouvriers: 'Arbeiders', arrivee: 'Aankomst', depart: 'Vertrek', realise: 'Uitgevoerde werken, vaststellingen', signature: 'Handtekening',
    signatureLocal: 'Handtekening van de verantwoordelijke van het lokaal', aucune: 'Geen taak gepland op die dag.', page: 'Pagina', sur: 'van',
    miseEnPlace: 'Inrichting', disposition: 'Opstelling', aInstaller: 'Te installeren', personnes: 'personen', reservation: 'Reservatie',
    bon3p: 'WERKBON', sDemande: 'Aanvraag', demandeLe: 'Aangevraagd op', dossier: 'Dossiernr.', urgence: 'Dringendheid', rdv: 'Geplande afspraak',
    sObjet: 'Onderwerp en opmerking', objet: 'Onderwerp', commentaire: 'Opmerking', sDemandeur: 'Aanvrager', nom: 'Naam', service: 'Dienst',
    telephone: 'Telefoon', courriel: 'E-mail', beneficiaire: 'Begunstigde', sDeroulement: 'Verloop van het dossier', gestionnaire: 'Beheerder',
    chefEquipe: 'Ploegbaas', planningDu: 'Planning van', au: 'tot', execution: 'Uitvoeringsdatum', sPersonnel: 'Personeel en ploeg',
    heuresPrestees: 'Gepresteerde uren', remarques: 'Opmerkingen', reel: 'werkelijk', sInstructions: 'Instructies', enlevement: 'Ophaalplaats van het materiaal',
    enlevementPret: 'Op te halen materiaal van de uitlening', sFeedback: 'Feedback van de uitvoerder van de werken', tachesN: 'taken', aucuneTache: 'Geen taak gepland.',
    titrePile: 'Werkbonnen van', dossierCourt: 'Nr.', ajuste: 'Aangepast', pretePour: 'klaar tegen', ouvriersPrevus: 'arbeiders voorzien', informatique: 'Scherm en computer', informatiqueTexte: 'geïnstalleerd door de informaticadienst (niet door de arbeiders)',
    heures: 'u', minutes: 'min', jours: ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'],
    mois: ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'],
  },
};

/** Caractères que les polices de base du PDF écrivent (Windows-1252) ; les autres deviennent leur lettre de base ou « ? ». */
const CP1252 = new Set([...'€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ']);
function propre(texte) {
  if (texte === null || texte === undefined) return '';
  return [...String(texte).normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ')].map((c) => {
    const n = c.codePointAt(0);
    if (c === '\n' || (n >= 0x20 && n <= 0x7e) || (n >= 0xa0 && n <= 0xff) || CP1252.has(c)) return c;
    const base = c.normalize('NFD').replace(/[̀-ͯ]/g, '');
    return base && [...base].every((b) => b.codePointAt(0) < 0x7f) ? base : '?';
  }).join('');
}

function dateLongue(iso, l) {
  if (!iso) return T[l].sans;
  const [a, m, j] = iso.split('-').map(Number);
  const d = new Date(Date.UTC(a, m - 1, j));
  return l === 'nl' ? `${T.nl.jours[d.getUTCDay()]} ${j} ${T.nl.mois[m - 1]} ${a}` : `${T.fr.jours[d.getUTCDay()]} ${j} ${T.fr.mois[m - 1]} ${a}`;
}
function duree(min, l) {
  if (!min) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} ${T[l].heures}${m ? ` ${String(m).padStart(2, '0')}` : ''}` : `${m} ${T[l].minutes}`;
}
/**
 * Heure d'impression, heure de Bruxelles, jj/mm/aaaa hh:mm en FR comme en NL (0.27.0, point 0 : « dateStyle short »
 * donnait 7/12/26 en FR et 7/12/2026 en NL ; vu en regardant le bon joint au courriel du prestataire).
 */
function horodatage(l, date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Brussels', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year}${l === 'nl' ? ' om ' : ' à '}${p.hour}:${p.minute}`;
}

/** Adresse du lieu : celle du lieu, sinon du plus proche lieu au-dessus de lui qui en a une. */
function adresseDu(chemin) {
  for (let i = chemin.length - 1; i >= 0; i -= 1) {
    const r = getDb().prepare('SELECT adresse, code_postal, commune FROM lieux WHERE id = ?').get(chemin[i].id);
    if (r && (r.adresse || r.commune)) return [r.adresse, [r.code_postal, r.commune].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  }
  return null;
}

/** Données d'une tâche pour le bon (fiche d'intervention, règle 4 ; version prestataire, règle 5). */
function donnees(user, tacheId, { versionPrestataire }) {
  const f = taches.intervention(user, tacheId);
  const t = taches.charger(user, tacheId);
  const db = getDb();
  const p = versionPrestataire && t.prestataire_id
    ? db.prepare('SELECT nom, langue FROM prestataires WHERE id = ?').get(t.prestataire_id) : null;
  const moi = db.prepare('SELECT first_name, last_name, email, telephone FROM users WHERE id = ?').get(user.id) || {};
  return {
    tache: f.tache, demande: f.demande, prestataire: p, reference: p ? t.prestation_reference : null,
    adresse: adresseDu(f.demande.lieu_chemin), contactService: p ? moi : null,
  };
}

const NOIR = '#1f1f1f';
const GRIS = '#595959';
const LIGNE = '#bfbfbf';

/** Écrit une tâche dans le document. */
function ecrireTache(doc, x, l, { versionPrestataire, entete }) {
  const L = T[l];
  const largeur = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const gauche = doc.page.margins.left;
  const champ = (etiquette, valeur) => {
    if (valeur === null || valeur === undefined || valeur === '') return;
    doc.font('Helvetica-Bold').fontSize(10).fillColor(GRIS).text(`${propre(etiquette)} : `, gauche, doc.y, { continued: true, width: largeur });
    doc.font('Helvetica').fillColor(NOIR).text(propre(valeur), { width: largeur });
    doc.moveDown(0.15);
  };
  const bloc = (etiquette, valeur) => {
    if (!valeur) return;
    doc.moveDown(0.3);
    doc.font('Helvetica-Bold').fontSize(10).fillColor(GRIS).text(propre(etiquette), gauche, doc.y, { width: largeur });
    doc.font('Helvetica').fontSize(10).fillColor(NOIR).text(propre(valeur), { width: largeur });
  };
  const d = x.demande;
  const t = x.tache;
  if (entete) {
    doc.font('Helvetica-Bold').fontSize(13).fillColor(NOIR)
      .text(propre(`${L.demande} ${d.numero} — ${L.tache} ${t.rang}`), gauche, doc.y, { width: largeur, continued: !!d.danger });
    if (d.danger) doc.fillColor('#b00020').text(propre(`   ${L.danger}`));
    doc.fillColor(NOIR);
  }
  doc.font('Helvetica-Bold').fontSize(12).text(propre(t.titre), gauche, doc.y, { width: largeur });
  doc.moveDown(0.3);
  champ(L.priorite, d.priorite);
  champ(L.categorie, l === 'nl' ? d.categorie_libelle_nl : d.categorie_libelle_fr);
  champ(L.corps, l === 'nl' ? t.corps_metier_libelle_nl : t.corps_metier_libelle_fr);
  champ(L.lieu, (d.lieu_chemin || []).map((c) => `${l === 'nl' ? c.nom_nl : c.nom_fr} (${c.code})`).join(' › '));
  champ(L.adresse, x.adresse);
  if (!versionPrestataire && d.acces) champ(L.acces, d.acces.texte);
  const quand = [t.date_prevue ? dateLongue(t.date_prevue, l) : null, t.heure_debut, duree(t.duree_estimee_min, l) ? `${L.duree} ${duree(t.duree_estimee_min, l)}` : null].filter(Boolean).join(', ');
  champ(L.prevu, quand || null);
  if (!versionPrestataire) {
    champ(L.equipe, t.equipe_id ? (l === 'nl' ? t.equipe_nom_nl : t.equipe_nom_fr) : null);
    champ(L.ouvriers, (t.ouvriers || []).map((o) => `${o.prenom} ${o.nom}`).join(', ') || null);
  }
  if (x.prestataire) {
    champ(L.prestataire, x.prestataire.nom);
    champ(L.reference, x.reference);
  }
  const contact = versionPrestataire
    ? (x.contactService ? [`${x.contactService.first_name || ''} ${x.contactService.last_name || ''}`.trim(), x.contactService.telephone, x.contactService.email].filter(Boolean).join(', ') : null)
    : (d.demandeur ? [`${d.demandeur.prenom || ''} ${d.demandeur.nom || ''}`.trim(), d.demandeur.telephone, d.demandeur.email].filter(Boolean).join(', ') : null);
  champ(versionPrestataire ? L.contactService : L.contact, contact);
  // RGPD-11 (0.25.0, point 2) : demandeur transmis au prestataire seulement sur choix du gestionnaire.
  if (versionPrestataire && x.avecDemandeur && d.demandeur) {
    champ(L.demandeur, [`${d.demandeur.prenom || ''} ${d.demandeur.nom || ''}`.trim(), d.demandeur.telephone].filter(Boolean).join(', '));
  }
  bloc(L.consignes, t.consignes);
  bloc(L.consignesDemande, d.consignes);
  bloc(L.description, d.description);
  // Règle 7 : mise en place de la réservation (disposition, consigne, éléments, plan).
  const mep = d.mise_en_place;
  if (mep) {
    doc.moveDown(0.4);
    doc.font('Helvetica-Bold').fontSize(11).fillColor(NOIR).text(propre(`${L.miseEnPlace} — ${L.reservation} ${mep.reservation_numero}`), gauche, doc.y, { width: largeur });
    doc.moveDown(0.15);
    champ(L.disposition, `${l === 'nl' ? mep.configuration_libelle_nl : mep.configuration_libelle_fr} (${mep.nombre} ${L.personnes})`);
    // Consigne et éléments déjà écrits dans les consignes de la tâche (tâche « installation ») : pas répétés.
    const deja = (t.consignes || '').toLowerCase();
    const consigne = l === 'nl' ? mep.consigne_nl : mep.consigne_fr;
    if (consigne && !deja.includes(consigne.toLowerCase())) { doc.font('Helvetica').fontSize(10).fillColor(NOIR).text(propre(consigne), gauche, doc.y, { width: largeur }); doc.moveDown(0.15); }
    const elements = (mep.installations || []).map((i) => (l === 'nl' ? i.libelle_nl : i.libelle_fr)).join(', ');
    if (elements && !deja.includes(elements.toLowerCase())) champ(L.aInstaller, elements);
    const plan = mep.has_plan ? require('./salles').planInterne(mep.salle_id, mep.configuration_id) : null;
    if (plan) {
      const hauteur = 200;
      if (doc.y > doc.page.height - doc.page.margins.bottom - hauteur - 10) doc.addPage();
      try {
        doc.image(plan.file, gauche, doc.y + 4, { fit: [largeur, hauteur], align: 'center' });
        doc.y += hauteur + 10;
      } catch (e) { console.error('[BON] plan illisible', mep.salle_id, mep.configuration_id, e.message); }
    }
  }
  // Zones à remplir à la main.
  doc.moveDown(0.6);
  if (doc.y > doc.page.height - doc.page.margins.bottom - 170) doc.addPage();
  const y0 = doc.y;
  doc.font('Helvetica-Bold').fontSize(10).fillColor(GRIS);
  doc.text(propre(`${L.arrivee} : ..................`), gauche, y0, { width: largeur / 2 });
  doc.text(propre(`${L.depart} : ..................`), gauche + largeur / 2, y0, { width: largeur / 2 });
  doc.moveDown(0.6);
  doc.text(propre(L.realise), gauche, doc.y, { width: largeur });
  const yl = doc.y + 4;
  doc.strokeColor(LIGNE).lineWidth(0.5);
  for (let i = 1; i <= 4; i += 1) doc.moveTo(gauche, yl + i * 18).lineTo(gauche + largeur, yl + i * 18).stroke();
  doc.y = yl + 4 * 18 + 10;
  doc.text(propre(t.signature && t.signature.exigee ? L.signatureLocal : L.signature), gauche, doc.y, { width: largeur });
  doc.rect(gauche, doc.y + 4, largeur / 2, 40).stroke();
  doc.y += 52;
  doc.fillColor(NOIR);
}

/** Document : en-tête commun, pied de page numéroté ; rend une promesse du contenu. */
function document(l, { titre, sousTitre, entite }, remplir) {
  const doc = new PDFDocument({ size: 'A4', margins: { top: 48, bottom: 56, left: 48, right: 48 }, bufferPages: true,
    info: { Title: propre(titre), Creator: 'GMAO', Producer: 'GMAO' } });
  const morceaux = [];
  doc.on('data', (c) => morceaux.push(c));
  const fini = new Promise((resolve, reject) => { doc.on('end', () => resolve(Buffer.concat(morceaux))); doc.on('error', reject); });
  const app = getSetting(l === 'nl' ? 'app.name_nl' : 'app.name_fr') || 'GMAO';
  const largeur = doc.page.width - 96;
  doc.font('Helvetica').fontSize(9).fillColor(GRIS).text(propre(`${app} — ${entite}`), 48, 48, { width: largeur });
  doc.font('Helvetica-Bold').fontSize(18).fillColor(NOIR).text(propre(titre), { width: largeur });
  if (sousTitre) doc.font('Helvetica').fontSize(11).text(propre(sousTitre), { width: largeur });
  doc.font('Helvetica').fontSize(9).fillColor(GRIS).text(propre(`${T[l].imprime} ${horodatage(l)}`), { width: largeur });
  doc.moveDown(0.8);
  doc.strokeColor(LIGNE).lineWidth(1).moveTo(48, doc.y).lineTo(48 + largeur, doc.y).stroke();
  doc.moveDown(0.8);
  remplir(doc);
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i += 1) {
    doc.switchToPage(pages.start + i);
    const bas = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.font('Helvetica').fontSize(8).fillColor(GRIS)
      .text(propre(`${titre} — ${T[l].page} ${i + 1} ${T[l].sur} ${pages.count}`), 48, doc.page.height - 36, { width: largeur, align: 'right', lineBreak: false });
    doc.page.margins.bottom = bas;
  }
  doc.end();
  return fini;
}

/* ---------- 0.33.0 (« démo », point 1) : bon d'une demande aux rubriques du bon 3P (règles 8 à 10). ---------- */

const FOND = '#e6e9ec';
const MARGE = 40;
const nomDe = (u) => (u ? `${u.first_name || ''} ${u.last_name || ''}`.trim() || null : null);
const partiesBxl = (sql, options) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Brussels', hourCycle: 'h23', ...options })
  .formatToParts(new Date(`${sql.replace(' ', 'T')}Z`)).map((x) => [x.type, x.value]));
/** Date et heure SQLite (UTC) : jj/mm/aaaa, heure de Bruxelles. */
function dateCourte(sql) {
  if (!sql) return null;
  const p = partiesBxl(sql, { day: '2-digit', month: '2-digit', year: 'numeric' });
  return `${p.day}/${p.month}/${p.year}`;
}
/** Date et heure SQLite (UTC) : hh:mm, heure de Bruxelles. */
function heureCourte(sql) {
  if (!sql) return null;
  const p = partiesBxl(sql, { hour: '2-digit', minute: '2-digit' });
  return `${p.hour}:${p.minute}`;
}
/** Date AAAA-MM-JJ en jj/mm/aaaa. */
const jjmmaaaa = (iso) => (iso ? iso.split('-').reverse().join('/') : null);

/** Règle 9 : matériel d'un prêt et lieux de stockage de ses articles (logistique d'un prêt). */
function materielDuPret(pretId, l) {
  if (!pretId) return null;
  const demandes = require('./demandes');
  const lignes = getDb().prepare(`SELECT a.nom_fr, a.nom_nl, a.lieu_stockage_id, COALESCE(pl.quantite_accordee, pl.quantite_demandee) AS quantite
    FROM pret_lignes pl JOIN materiel_articles a ON a.id = pl.article_id WHERE pl.pret_id = ? ORDER BY a.nom_fr`).all(pretId);
  const cache = new Map();
  const texte = lignes.filter((x) => x.quantite > 0).map((x) => {
    const lieu = x.lieu_stockage_id ? demandes.chemin(x.lieu_stockage_id, cache).map((c) => (l === 'nl' ? c.nom_nl : c.nom_fr)).join(' › ') : null;
    return `${x.quantite} × ${l === 'nl' ? x.nom_nl : x.nom_fr}${lieu ? ` (${lieu})` : ''}`;
  }).join(' ; ');
  return texte || null;
}

/** Règle 8 : données du bon d'une demande ; contrôle des droits et de la cloison. */
function donneesDemande(user, demandeId) {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  // Même portée que les interventions : 403 sans droit sur elles.
  taches.listInterventions(user, { vue: 'toutes', limit: 1 });
  const db = getDb();
  const d = db.prepare(`SELECT d.id, d.entite_id, d.numero, d.priorite, d.danger, d.lieu_id, d.description, d.consignes, d.date_souhaitee, d.created_at,
    d.demandeur_id, d.beneficiaire_id, d.beneficiaire_texte, d.qualifiee_par, d.pret_id, d.service_id,
    c.libelle_fr AS categorie_fr, c.libelle_nl AS categorie_nl, m.libelle_fr AS mere_fr, m.libelle_nl AS mere_nl
    FROM demandes d LEFT JOIN categories c ON c.id = d.categorie_id LEFT JOIN categories m ON m.id = c.parent_id WHERE d.id = ?`).get(demandeId);
  if (!d) throw new AppError(404, 'NOT_FOUND');
  if (d.entite_id !== user.entiteId) throw new AppError(403, 'FORBIDDEN');
  const service = peut(user, 'demandes:entite');
  const liste = [];
  for (const r of db.prepare("SELECT id FROM demande_taches WHERE demande_id = ? AND etat <> 'annulee' ORDER BY rang").all(d.id)) {
    if (!service && !taches.intervenant(user, r.id)) continue;
    liste.push(taches.intervention(user, r.id).tache);
  }
  if (!service && !liste.length) throw new AppError(404, 'NOT_FOUND');
  const demandes = require('./demandes');
  const chemin = d.lieu_id ? demandes.chemin(d.lieu_id) : [];
  const demandeur = db.prepare(`SELECT u.first_name, u.last_name, u.telephone, u.email, s.nom_fr AS service_fr, s.nom_nl AS service_nl
    FROM users u LEFT JOIN services s ON s.id = COALESCE(?, u.service_id) WHERE u.id = ?`).get(d.service_id, d.demandeur_id) || null;
  const beneficiaire = d.beneficiaire_id ? nomDe(db.prepare('SELECT first_name, last_name FROM users WHERE id = ?').get(d.beneficiaire_id)) : d.beneficiaire_texte;
  const gestionnaire = d.qualifiee_par ? nomDe(db.prepare('SELECT first_name, last_name FROM users WHERE id = ?').get(d.qualifiee_par)) : null;
  const equipes = [...new Set(liste.map((t) => t.equipe_id).filter(Boolean))];
  const chefs = [...new Set(equipes.map((id) => nomDe(db.prepare('SELECT u.first_name, u.last_name FROM equipes q JOIN users u ON u.id = q.chef_id WHERE q.id = ?').get(id)))
    .filter(Boolean))];
  const datees = liste.filter((t) => t.date_prevue).sort((a, b) => `${a.date_prevue} ${a.heure_debut || '99'}`.localeCompare(`${b.date_prevue} ${b.heure_debut || '99'}`));
  const finies = liste.length && liste.every((t) => t.etat === 'terminee' && t.fin_reelle);
  return {
    demande: d, taches: liste, chemin, adresse: adresseDu(chemin), acces: require('./lieux').accesDuChemin(chemin), demandeur, beneficiaire, gestionnaire, chefs,
    premiere: datees[0] || null, du: datees[0]?.date_prevue || null, au: datees.at(-1)?.date_prevue || null,
    execution: finies ? liste.map((t) => t.fin_reelle).sort().at(-1) : null,
    mep: require('./logistique-salles').miseEnPlaceDe(d.id),
  };
}

/** Règle 8 : écrit le bon d'une demande, page neuve comprise ; rend les pages qu'il occupe. */
function ecrireBonDemande(doc, b, l, { entite, app }) {
  const L = T[l];
  const d = b.demande;
  const G = MARGE;
  const W = doc.page.width - 2 * MARGE;
  const bas = () => doc.page.height - doc.page.margins.bottom;
  const place = (h) => { if (doc.y + h > bas()) doc.addPage(); };
  const debut = doc.bufferedPageRange().start + doc.bufferedPageRange().count - 1;
  // En-tête : entité, titre du bon 3P, numéro de dossier, danger, heure d'impression.
  doc.font('Helvetica').fontSize(8).fillColor(GRIS).text(propre(`${app} — ${entite}`), G, doc.page.margins.top, { width: W });
  const categorie = l === 'nl' ? d.categorie_nl : d.categorie_fr;
  const mere = l === 'nl' ? d.mere_nl : d.mere_fr;
  doc.font('Helvetica-Bold').fontSize(14).fillColor(NOIR).text(propre([L.bon3p, mere, categorie].filter(Boolean).join(' – ')), G, doc.y + 2, { width: W });
  doc.font('Helvetica-Bold').fontSize(11).text(propre(`${L.dossierCourt} ${d.numero}`), G, doc.y + 1, { width: W, continued: !!d.danger });
  if (d.danger) doc.fillColor('#b00020').text(propre(`   ${L.danger}`));
  doc.font('Helvetica').fontSize(8).fillColor(GRIS).text(propre(`${L.imprime} ${horodatage(l)}`), G, doc.y + 1, { width: W });
  doc.y += 4;
  const champ = (etiquette, valeur, x, w, y) => {
    doc.font('Helvetica-Bold').fontSize(9).fillColor(GRIS).text(`${propre(etiquette)} : `, x, y, { width: w, continued: true });
    doc.font('Helvetica').fillColor(NOIR).text(propre(valeur || L.sans), { width: w });
    return doc.y;
  };
  /** Une ligne de champs côte à côte (une, deux ou trois colonnes). */
  const ligne = (...paires) => {
    const y0 = doc.y;
    const w = W / paires.length;
    const fins = paires.map(([e, v], i) => champ(e, v, G + i * w, w - 8, y0));
    doc.y = Math.max(...fins) + 2;
  };
  const section = (titre, hauteurMin = 40) => {
    place(hauteurMin);
    const y = doc.y + 5;
    doc.rect(G, y, W, 15).fill(FOND);
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(NOIR).text(propre(titre), G + 5, y + 3.5, { width: W - 10, lineBreak: false });
    doc.y = y + 19;
  };
  const pointilles = (n) => {
    doc.strokeColor(LIGNE).lineWidth(0.5);
    for (let i = 0; i < n; i += 1) {
      place(18);
      doc.moveTo(G, doc.y + 15).lineTo(G + W, doc.y + 15).stroke();
      doc.y += 18;
    }
  };
  const quand = (t) => [t.date_prevue ? dateLongue(t.date_prevue, l) : null, t.heure_debut].filter(Boolean).join(', ');

  // Demande.
  section(L.sDemande);
  ligne([L.demandeLe, dateCourte(d.created_at)], [L.dossier, d.numero], [L.urgence, [d.priorite, d.danger ? L.danger : null].filter(Boolean).join(' — ') || null]);
  ligne([L.lieu, b.chemin.map((c) => `${l === 'nl' ? c.nom_nl : c.nom_fr} (${c.code})`).join(' › ') || null]);
  ligne([L.adresse, b.adresse], [L.rdv, b.premiere ? quand(b.premiere) : (d.date_souhaitee ? dateLongue(d.date_souhaitee, l) : null)]);

  // Objet et commentaire, avec la mise en place (règle 7).
  section(L.sObjet);
  ligne([L.objet, b.taches.length === 1 ? b.taches[0].titre : [categorie, b.taches.length ? `${b.taches.length} ${L.tachesN}` : null].filter(Boolean).join(', ')]);
  place(30);
  doc.font('Helvetica-Bold').fontSize(9).fillColor(GRIS).text(propre(L.commentaire), G, doc.y, { width: W });
  doc.font('Helvetica').fontSize(9).fillColor(NOIR).text(propre(d.description), G, doc.y, { width: W });
  doc.y += 2;
  const mep = b.mep;
  const consigneMep = mep ? (l === 'nl' ? mep.consigne_nl : mep.consigne_fr) : null;
  const elements = mep ? (mep.installations || []).map((i) => (l === 'nl' ? i.libelle_nl : i.libelle_fr)).join(', ') : '';
  if (mep) {
    // Plan à droite du texte de la mise en place, pour tenir sur une page.
    const plan = mep.has_plan ? require('./salles').planInterne(mep.salle_id, mep.configuration_id) : null;
    const hauteur = 130;
    const largeur = plan ? W / 2 - 8 : W;
    place(plan ? hauteur + 10 : 40);
    const y0 = doc.y + 4;
    if (plan) {
      try {
        doc.image(plan.file, G + W / 2, y0, { fit: [W / 2, hauteur], align: 'center', valign: 'top' });
      } catch (e) { console.error('[BON] plan illisible', mep.salle_id, mep.configuration_id, e.message); }
    }
    champ(`${L.miseEnPlace} — ${L.reservation} ${mep.reservation_numero}`, `${l === 'nl' ? mep.configuration_libelle_nl : mep.configuration_libelle_fr} (${mep.nombre} ${L.personnes})`, G, largeur, y0);
    if (consigneMep) doc.font('Helvetica').fontSize(9).fillColor(NOIR).text(propre(consigneMep), G, doc.y + 1, { width: largeur });
    // 0.33.0 (point 4) : ajustement du demandeur.
    const ajust = require('./logistique-salles').texteAjustement(mep.ajustement, l);
    if (ajust) champ(L.ajuste, ajust, G, largeur, doc.y + 1);
    if (elements) champ(L.aInstaller, elements, G, largeur, doc.y + 1);
    // 0.33.0 (point 2) : écran et ordinateur, par le service informatique (règle 7 de services/logistique-salles.js).
    if (mep.informatique) champ(L.informatique, L.informatiqueTexte, G, largeur, doc.y + 1);
    doc.y = Math.max(doc.y, plan ? y0 + hauteur : doc.y) + 3;
  }

  // Demandeur.
  section(L.sDemandeur);
  const p = b.demandeur || {};
  ligne([L.nom, nomDe(p)], [L.service, l === 'nl' ? p.service_nl : p.service_fr]);
  ligne([L.telephone, p.telephone], [L.courriel, p.email]);
  if (b.beneficiaire) ligne([L.beneficiaire, b.beneficiaire]);

  // Déroulement du dossier.
  section(L.sDeroulement);
  ligne([L.gestionnaire, b.gestionnaire], [L.chefEquipe, b.chefs.join(', ') || null]);
  ligne([L.planningDu, b.du ? jjmmaaaa(b.du) : null], [L.au, b.au ? jjmmaaaa(b.au) : null], [L.execution, b.execution ? dateCourte(b.execution) : '..................']);

  // Personnel et équipe : chaque tâche, puis une ligne par ouvrier à compléter à la main.
  section(L.sPersonnel, 90);
  if (!b.taches.length) { doc.font('Helvetica').fontSize(9).fillColor(NOIR).text(propre(L.aucuneTache), G, doc.y, { width: W }); doc.y += 2; }
  const cols = [G, G + W * 0.42, G + W * 0.62];
  for (const t of b.taches) {
    const noms = (t.ouvriers || []).map((o) => `${o.prenom} ${o.nom}`);
    // Une ligne vide de plus pour un ouvrier ajouté par le chef (trois lignes au moins sur le bon 3P).
    // 0.33.0 (point 3) : autant de lignes que d'ouvriers prévus, deux au moins sans personne.
    const prevus = t.ouvriers_prevus || 0;
    const lignes = noms.length ? [...noms, ...Array(Math.max(noms.length < 3 ? 1 : 0, prevus - noms.length)).fill('')] : Array(Math.max(2, prevus)).fill('');
    place(32 + lignes.length * 18);
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(NOIR).text(propre(`${L.tache.charAt(0).toUpperCase()}${L.tache.slice(1)} ${t.rang} — ${t.titre}`), G, doc.y + 2, { width: W });
    const reel = t.debut_reel && t.fin_reelle ? `${L.reel} ${heureCourte(t.debut_reel)}–${heureCourte(t.fin_reelle)}` : null;
    const echeance = t.echeance ? `${L.pretePour} ${dateLongue(t.echeance.slice(0, 10), l)} ${t.echeance.slice(11, 16)}` : null;
    const infos = [quand(t) || null, echeance, prevus > 1 ? `${prevus} ${L.ouvriersPrevus}` : null,
      duree(t.duree_estimee_min, l) ? `${L.duree} ${duree(t.duree_estimee_min, l)}` : null,
      l === 'nl' ? t.corps_metier_libelle_nl : t.corps_metier_libelle_fr, t.equipe_id ? `${L.equipe} ${l === 'nl' ? t.equipe_nom_nl : t.equipe_nom_fr}` : null, reel].filter(Boolean);
    if (infos.length) doc.font('Helvetica').fontSize(8.5).fillColor(GRIS).text(propre(infos.join(' · ')), G, doc.y, { width: W });
    const yh = doc.y + 3;
    doc.font('Helvetica-Bold').fontSize(8).fillColor(GRIS);
    [L.nom, L.heuresPrestees, L.remarques].forEach((x, i) => doc.text(propre(x), cols[i] + 2, yh, { width: (cols[i + 1] || G + W) - cols[i] - 4, lineBreak: false }));
    let y = yh + 11;
    doc.strokeColor(LIGNE).lineWidth(0.5).moveTo(G, y).lineTo(G + W, y).stroke();
    for (const nom of lignes) {
      doc.font('Helvetica').fontSize(9).fillColor(NOIR).text(propre(nom), cols[0] + 2, y + 5, { width: cols[1] - cols[0] - 4, lineBreak: false });
      if (reel) doc.fontSize(8).fillColor(GRIS).text(propre(reel), cols[1] + 2, y + 5.5, { width: cols[2] - cols[1] - 4, lineBreak: false });
      y += 18;
      doc.strokeColor(LIGNE).moveTo(G, y).lineTo(G + W, y).stroke();
      doc.moveTo(cols[1], y - 18).lineTo(cols[1], y).stroke();
      doc.moveTo(cols[2], y - 18).lineTo(cols[2], y).stroke();
    }
    doc.y = y + 4;
  }

  // Instructions : consignes de chaque tâche (sans répéter la mise en place), du service, lieu d'enlèvement, accès.
  section(L.sInstructions, 70);
  // 0.33.1 : les consignes de la tâche sont écrites dans la langue de la demande ; la mise en place n'est répétée dans
  // aucune des deux langues.
  const dejaDit = new Set(!mep ? [] : ['fr', 'nl'].flatMap((lg) => {
    const ajustLg = require('./logistique-salles').texteAjustement(mep.ajustement, lg);
    const elementsLg = (mep.installations || []).map((i) => (lg === 'nl' ? i.libelle_nl : i.libelle_fr)).join(', ');
    return [lg === 'nl' ? mep.consigne_nl : mep.consigne_fr, elementsLg ? `${T[lg].aInstaller} : ${elementsLg}` : null, ajustLg ? `${T[lg].ajuste} : ${ajustLg}` : null];
  }).filter(Boolean).map((x) => x.trim().toLowerCase()));
  const plusieurs = b.taches.length > 1;
  const pour = (t) => (plusieurs ? ` (${L.tache} ${t.rang})` : '');
  for (const t of b.taches) {
    const texte = (t.consignes || '').split('\n').map((x) => x.trim()).filter((x) => x && !dejaDit.has(x.toLowerCase())).join('\n');
    if (texte) ligne([`${L.consignes}${pour(t)}`, texte]);
  }
  if (d.consignes) ligne([L.consignesDemande, d.consignes]);
  const enlevements = b.taches.filter((t) => t.lieu_enlevement);
  for (const t of enlevements) ligne([`${L.enlevement}${pour(t)}`, t.lieu_enlevement]);
  if (!enlevements.length) {
    const pret = materielDuPret(d.pret_id, l);
    ligne(pret ? [L.enlevementPret, pret] : [L.enlevement, '..................................................']);
  }
  if (b.acces) ligne([L.acces, b.acces.texte]);
  // 0.33.1 (D1) : le bon tient sur une page tant que c'est possible. Les lignes à compléter à la main (deux au plus) et
  // la hauteur du cadre du feedback (62 pt, 44 au moins) cèdent la place avant que feedback et signature ne passent seuls
  // sur une deuxième page.
  const TETE_SECTION = 24;
  const reste = bas() - doc.y;
  const lignesMain = Math.max(0, Math.min(2, Math.floor((reste - TETE_SECTION - 68) / 18)));
  pointilles(lignesMain);
  const libre = bas() - doc.y - TETE_SECTION - 8;
  const cadre = libre >= 44 ? Math.min(62, libre) : 62; // sur une page nouvelle, le cadre reprend sa hauteur.

  // Feedback de la personne chargée des travaux, puis signature.
  const signatureLocal = b.taches.some((t) => t.signature && t.signature.exigee);
  section(L.sFeedback, TETE_SECTION + cadre + 6);
  const yf = doc.y + 2;
  const wf = W * 0.64;
  doc.strokeColor(LIGNE).lineWidth(0.8).rect(G, yf, wf, cadre).stroke();
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor(GRIS).text(propre(signatureLocal ? L.signatureLocal : L.signature), G + wf + 10, yf, { width: W - wf - 10 });
  const ys = Math.max(doc.y + 2, yf + 12);
  doc.rect(G + wf + 10, ys, W - wf - 10, yf + cadre - ys).stroke();
  doc.y = yf + cadre + 6;
  doc.fillColor(NOIR);
  const r = doc.bufferedPageRange();
  return { debut, fin: r.start + r.count - 1 };
}

/** Règles 8 et 2 : document de un ou plusieurs bons de demande, pied de page « N° — page x sur y » propre à chaque bon. */
function documentBons(l, { titre, entite, vide }, bons) {
  const doc = new PDFDocument({ size: 'A4', margins: { top: MARGE, bottom: 50, left: MARGE, right: MARGE }, bufferPages: true,
    info: { Title: propre(titre), Creator: 'GMAO', Producer: 'GMAO' } });
  const morceaux = [];
  doc.on('data', (c) => morceaux.push(c));
  const fini = new Promise((resolve, reject) => { doc.on('end', () => resolve(Buffer.concat(morceaux))); doc.on('error', reject); });
  const app = getSetting(l === 'nl' ? 'app.name_nl' : 'app.name_fr') || 'GMAO';
  const W = doc.page.width - 2 * MARGE;
  const plages = [];
  if (!bons.length) {
    doc.font('Helvetica').fontSize(8).fillColor(GRIS).text(propre(`${app} — ${entite}`), MARGE, MARGE, { width: W });
    doc.font('Helvetica-Bold').fontSize(16).fillColor(NOIR).text(propre(titre), { width: W });
    if (vide) doc.font('Helvetica').fontSize(11).text(propre(vide), { width: W });
  }
  bons.forEach((b, i) => {
    if (i > 0) doc.addPage();
    plages.push({ ...ecrireBonDemande(doc, b, l, { entite, app }), numero: b.demande.numero });
  });
  const pages = doc.bufferedPageRange();
  for (let i = pages.start; i < pages.start + pages.count; i += 1) {
    const plage = plages.find((x) => i >= x.debut && i <= x.fin);
    doc.switchToPage(i);
    const marge = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const texte = plage ? `${T[l].bon3p} ${T[l].dossierCourt} ${plage.numero} — ${T[l].page} ${i - plage.debut + 1} ${T[l].sur} ${plage.fin - plage.debut + 1}` : titre;
    doc.font('Helvetica').fontSize(8).fillColor(GRIS).text(propre(texte), MARGE, doc.page.height - 32, { width: W, align: 'right', lineBreak: false });
    doc.page.margins.bottom = marge;
  }
  doc.end();
  return fini;
}

/** Règles 8 et 10 : bon d'une demande. Rend { contenu, nom, langue }. */
async function bonDemande(user, demandeId, { langue } = {}, channel = 'api') {
  const b = donneesDemande(user, demandeId);
  const l = langueValide(langue) || (user.lang === 'nl' ? 'nl' : 'fr');
  const contenu = await documentBons(l, { titre: `${T[l].bon3p} ${b.demande.numero}`, entite: nomEntite(b.demande.entite_id, l) }, [b]);
  logAudit(user.id, 'demande.bon', 'demande', b.demande.id, { numero: b.demande.numero, langue: l, taches: b.taches.length }, channel, b.demande.entite_id);
  return { contenu, nom: `${b.demande.numero}-${l === 'nl' ? 'werkbon' : 'bon'}.pdf`, langue: l };
}

const langueValide = (v) => (v === 'nl' || v === 'fr' ? v : null);
const nomEntite = (entiteId, l) => {
  const e = getDb().prepare('SELECT nom_fr, nom_nl FROM entites WHERE id = ?').get(entiteId);
  return e ? (l === 'nl' ? e.nom_nl : e.nom_fr) : '';
};

/**
 * Règles 1, 3 et 5 : bon d'une tâche. Rend { contenu, nom, langue }. options.pourEnvoi (services/prestations.js) : bon
 * généré pour le courriel au prestataire, journalisé par l'envoi.
 */
async function bonTache(user, tacheId, { langue } = {}, channel = 'api', { pourEnvoi = false, avecDemandeur = false } = {}) {
  const t = taches.charger(user, tacheId);
  const versionPrestataire = !!t.prestataire_id && peut(user, 'demandes:entite');
  // Règle 1 (0.33.0) : hors version prestataire, le bon d'une tâche est celui de sa demande (droits de la tâche d'abord).
  if (!versionPrestataire && !pourEnvoi) {
    taches.intervention(user, tacheId);
    return bonDemande(user, t.demande_id, { langue }, channel);
  }
  const x = { ...donnees(user, tacheId, { versionPrestataire }), avecDemandeur: pourEnvoi && avecDemandeur };
  const l = langueValide(langue) || (x.prestataire ? x.prestataire.langue : null) || (user.lang === 'nl' ? 'nl' : 'fr');
  const contenu = await document(l, { titre: T[l].titre, sousTitre: null, entite: nomEntite(t.entite_id, l) }, (doc) => {
    ecrireTache(doc, x, l, { versionPrestataire, entete: true });
  });
  if (!pourEnvoi) {
    logAudit(user.id, 'tache.bon', 'tache', t.id, { numero: x.demande.numero, rang: t.rang, langue: l, prestataire: versionPrestataire ? 1 : 0 }, channel, t.entite_id);
  }
  return { contenu, nom: `${x.demande.numero}-${t.rang}-${l === 'nl' ? 'werkbon' : 'bon'}.pdf`, langue: l };
}

/** Règle 2 : tâches non annulées de l'ouvrier ce jour-là (directement ou par une de ses équipes), par heure. */
function tachesDuJour(entiteId, ouvrierId, date) {
  return getDb().prepare(`SELECT t.id FROM demande_taches t JOIN demandes d ON d.id = t.demande_id
    WHERE t.entite_id = ? AND t.date_prevue = ? AND t.etat <> 'annulee'
      AND (t.id IN (SELECT tache_id FROM tache_ouvriers WHERE user_id = ?) OR t.equipe_id IN (SELECT equipe_id FROM equipe_membres WHERE user_id = ?))
    ORDER BY t.heure_debut IS NULL, t.heure_debut, d.priorite IS NULL, d.priorite, d.numero, t.rang`).all(entiteId, date, ouvrierId, ouvrierId).map((r) => r.id);
}

/** Règle 2 (0.33.0) : demandes de la journée, dans l'ordre de leur première tâche du jour. */
function demandesDuJour(entiteId, date, ouvrierId) {
  const ids = ouvrierId ? tachesDuJour(entiteId, ouvrierId, date) : getDb().prepare(`SELECT t.id FROM demande_taches t JOIN demandes d ON d.id = t.demande_id
    WHERE t.entite_id = ? AND t.date_prevue = ? AND t.etat <> 'annulee'
    ORDER BY t.heure_debut IS NULL, t.heure_debut, d.priorite IS NULL, d.priorite, d.numero, t.rang`).all(entiteId, date).map((r) => r.id);
  const demandes = [];
  for (const id of ids) {
    const d = getDb().prepare('SELECT demande_id FROM demande_taches WHERE id = ?').get(id).demande_id;
    if (!demandes.includes(d)) demandes.push(d);
  }
  return demandes;
}

/** Règles 2 et 3 : pile des bons de la journée (un bon par demande). Rend { contenu, nom, langue, demandes }. */
async function bonDuJour(user, { date, ouvrier_id: ouvrierIdDemande, langue, tous } = {}, channel = 'api') {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  const jour = date || jourBruxelles();
  let o = null;
  if (tous) {
    taches.listInterventions(user, { vue: 'toutes', limit: 1 });
    if (!peut(user, 'demandes:entite')) throw new AppError(403, 'FORBIDDEN');
  } else {
    const ouvrierId = ouvrierIdDemande || user.id;
    // Même portée que les interventions (règle 15 de services/taches.js) : 403 sans droit, 404 hors de sa portée.
    taches.listInterventions(user, { vue: 'toutes', ouvrier_id: ouvrierId, limit: 1 });
    o = getDb().prepare('SELECT id, first_name, last_name, preferred_lang FROM users WHERE id = ?').get(ouvrierId);
    // Cloison (SEC-01) : une personne sans rôle actif dans l'entité active n'existe pas ici (son nom ne sort jamais).
    if (!o || !getDb().prepare('SELECT 1 FROM user_roles WHERE user_id = ? AND entite_id = ? AND is_active = 1').get(ouvrierId, user.entiteId)) {
      throw new AppError(404, 'NOT_FOUND');
    }
  }
  const l = langueValide(langue) || (o ? (o.preferred_lang === 'nl' ? 'nl' : 'fr') : (user.lang === 'nl' ? 'nl' : 'fr'));
  const ids = demandesDuJour(user.entiteId, jour, o ? o.id : null);
  const bons = ids.map((id) => donneesDemande(user, id));
  const qui = o ? ` — ${T[l].ouvrier} : ${o.first_name || ''} ${o.last_name || ''}` : '';
  const contenu = await documentBons(l, { titre: `${T[l].titrePile} ${dateLongue(jour, l)}${qui}`, entite: nomEntite(user.entiteId, l), vide: T[l].aucune }, bons);
  logAudit(user.id, 'tache.bon_du_jour', o ? 'user' : 'entite', o ? o.id : user.entiteId,
    { date: jour, ouvrier_id: o ? o.id : null, tous: o ? 0 : 1, langue: l, demandes: ids.length }, channel, user.entiteId);
  const suffixe = o ? (o.last_name || 'ouvrier').normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toLowerCase() || 'ouvrier' : (l === 'nl' ? 'allemaal' : 'tous');
  return { contenu, nom: `${jour}-${suffixe}-${l === 'nl' ? 'werkbonnen' : 'bons'}.pdf`, langue: l, demandes: ids.length };
}

// 0.31.0 (étape 26, point 2) : document, dateLongue et les couleurs servent aussi au bon de prêt (services/bon-pret.js).
module.exports = { bonTache, bonDuJour, bonDemande, propre, horodatage, T, document, dateLongue, NOIR, GRIS, LIGNE };
