/**
 * Bon de travail en PDF (cahier des charges PLA-07, EXT-02 ; version 0.25.0, étape 21 A, point 1). Par `pdfkit`
 * (standard, section 4.2 ; TEC-03), polices de base du PDF, aucun fichier ni service extérieur.
 *   1. Bon d'une tâche : GET /api/taches/:id/bon. Le service technique (« demandes:entite ») pour toute tâche de l'entité ;
 *      l'ouvrier ou le chef d'équipe à qui elle revient (règle 15 de services/taches.js). Autre entité 403 ; tâche de
 *      l'entité qui ne revient pas à l'intervenant 404.
 *   2. Bon de la journée d'un ouvrier : GET /api/taches/bon-du-jour?date=&ouvrier_id= ; tâches non annulées datées ce
 *      jour-là qui lui sont confiées, directement ou par une de ses équipes, par heure. Ouvrier : soi-même par défaut ; le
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

/** Règles 2 et 3 : bon de la journée d'un ouvrier. Rend { contenu, nom, langue, taches }. */
async function bonDuJour(user, { date, ouvrier_id: ouvrierIdDemande, langue } = {}, channel = 'api') {
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  const ouvrierId = ouvrierIdDemande || user.id;
  // Même portée que les interventions (règle 15 de services/taches.js) : 403 sans droit, 404 hors de sa portée.
  taches.listInterventions(user, { vue: 'toutes', ouvrier_id: ouvrierId, limit: 1 });
  const o = getDb().prepare('SELECT id, first_name, last_name, preferred_lang FROM users WHERE id = ?').get(ouvrierId);
  // Cloison (SEC-01) : une personne sans rôle actif dans l'entité active n'existe pas ici (son nom ne sort jamais).
  if (!o || !getDb().prepare('SELECT 1 FROM user_roles WHERE user_id = ? AND entite_id = ? AND is_active = 1').get(ouvrierId, user.entiteId)) {
    throw new AppError(404, 'NOT_FOUND');
  }
  const jour = date || jourBruxelles();
  const l = langueValide(langue) || (o.preferred_lang === 'nl' ? 'nl' : 'fr');
  const ids = tachesDuJour(user.entiteId, ouvrierId, jour);
  const liste = ids.map((id) => donnees(user, id, { versionPrestataire: false }));
  const contenu = await document(l, {
    titre: T[l].titreJour, sousTitre: `${T[l].ouvrier} : ${o.first_name || ''} ${o.last_name || ''} — ${dateLongue(jour, l)}`, entite: nomEntite(user.entiteId, l),
  }, (doc) => {
    if (!liste.length) doc.font('Helvetica').fontSize(11).fillColor(NOIR).text(propre(T[l].aucune));
    liste.forEach((x, i) => {
      if (i > 0) doc.addPage();
      ecrireTache(doc, x, l, { versionPrestataire: false, entete: true });
    });
  });
  logAudit(user.id, 'tache.bon_du_jour', 'user', ouvrierId, { date: jour, ouvrier_id: ouvrierId, langue: l, taches: ids.length }, channel, user.entiteId);
  return { contenu, nom: `${jour}-${(o.last_name || 'ouvrier').normalize('NFD').replace(/[^A-Za-z0-9]/g, '').toLowerCase() || 'ouvrier'}-${l === 'nl' ? 'werkbon' : 'bon'}.pdf`, langue: l, taches: ids.length };
}

// 0.31.0 (étape 26, point 2) : document, dateLongue et les couleurs servent aussi au bon de prêt (services/bon-pret.js).
module.exports = { bonTache, bonDuJour, propre, horodatage, T, document, dateLongue, NOIR, GRIS, LIGNE };
