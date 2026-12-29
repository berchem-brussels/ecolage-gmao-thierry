/**
 * Export des listes en Excel et en CSV (0.18.0, point 2 ; cahier des charges IMP-03 ; standard, section 13.4 « Exports »).
 * Décision du 17/11/2026 (DV-149, « le plus simple ») : un module, trois listes (demandes de la personne ou de l'entité,
 * demandes à valider, tickets), lues par les fonctions de liste existantes : mêmes droits, même cloison, mêmes filtres.
 *   - Excel par `exceljs` (stack, TEC-03) : une feuille, ligne de titres en gras et figée, filtre automatique ;
 *   - CSV en UTF-8 avec BOM, séparateur « ; » (Excel en français et en néerlandais), fins de ligne CRLF ; une cellule qui
 *     commence par = + - @ ou une tabulation est précédée d'une apostrophe (pas de formule exécutée à l'ouverture).
 * Au-delà de EXPORT_MAX lignes, l'export est refusé (EXPORT_TROP) : on n'envoie jamais un fichier tronqué sans le dire.
 * Chaque export s'inscrit au journal (export.liste : liste, format, nombre de lignes ; jamais le contenu, DV-116).
 * Colonnes dans la langue de la personne ; dates à l'heure de Bruxelles, « JJ/MM/AAAA HH:MM ».
 * Libellés des états du service et des tickets : copie des libellés de l'interface (i18n.ts), FR et NL.
 * 0.26.0 (étape 21 B, point 2 ; IMP-03, M-16) : dix listes de plus, même règle (lues par leurs fonctions de liste, avec
 * leurs droits, leur cloison et leurs filtres) : patrimoine (lieux), équipes, ouvriers, prestataires, absences
 * (indisponibilités ; le motif n'y est que pour qui le voit dans la liste), planning (tâches datées de la période),
 * journal, utilisateurs, catégories, services. Aucune n'a de colonne de plus que ce que montre sa liste.
 */
const ExcelJS = require('exceljs');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { getDb } = require('../database');
const cycleDeVie = require('../../config/cycle-de-vie.json');

const EXPORT_MAX = 5000;
const FORMATS = ['xlsx', 'csv'];
const LISTES = ['demandes_miennes', 'demandes_entite', 'demandes_a_valider', 'tickets',
  'lieux', 'equipes', 'ouvriers', 'prestataires', 'indisponibilites', 'planning', 'journal', 'utilisateurs', 'categories', 'services', 'reservations', 'remises_cles',
  // 0.35.0 (étape 27, points 1 et 2 ; REF-05, PAT-02) : équipements ; historique d'un équipement ou d'un lieu.
  'equipements', 'historique',
  // Point 6 (PAT-07) : plan pluriannuel d'entretien, pour le budget.
  'plan_pluriannuel',
  // 0.36.0 (étapes 28 et 29, point 1 ; PRE-01) : plans préventifs.
  'plans_preventifs',
  // 0.37.0 (étape 30, point 1 ; CTL-01) : types de contrôle, à relire avec le conseiller en prévention.
  'types_controle',
  // 0.37.0 (étape 30, point 2 ; CTL-02) : échéancier des contrôles.
  'controles',
  // Point 3 (CTL-04) : tableau de conformité et ses remarques ouvertes, pour le conseiller en prévention.
  'conformite', 'remarques_controle',
  // Étape 31 (CPT-01, CPT-03) : compteurs ; consommation par mois d'une année.
  'compteurs', 'consommations'];

// 0.27.0 (étape 23, point 2) : états des réservations ; « interne » : bénéficiaire, le service du demandeur.
const ETAT_RESERVATION = {
  en_attente: ['À valider', 'Goed te keuren'], confirmee: ['Confirmée', 'Bevestigd'], refusee: ['Refusée', 'Geweigerd'], annulee: ['Annulée', 'Geannuleerd'],
  interne: ['Son service', 'Eigen dienst'],
};

const ETAT_SERVICE = {
  brouillon: ['Brouillon', 'Ontwerp'], en_validation: ['En validation', 'Ter goedkeuring'],
  refusee_validation: ['Refusée par le valideur', 'Geweigerd door de goedkeurder'], a_qualifier: ['À qualifier', 'Te kwalificeren'],
  qualifiee: ['Qualifiée', 'Gekwalificeerd'], planifiee: ['Planifiée', 'Gepland'], en_cours: ['En cours', 'Bezig'],
  en_attente: ['En attente', 'In wacht'], externe: ['Confiée à une entreprise extérieure', 'Toevertrouwd aan een externe firma'],
  terminee: ['Terminée', 'Beëindigd'], cloturee: ['Clôturée', 'Afgesloten'], rouverte: ['Rouverte', 'Heropend'],
  refusee: ['Refusée', 'Geweigerd'], fusionnee: ['Fusionnée', 'Samengevoegd'], annulee: ['Annulée', 'Geannuleerd'],
};
const TICKET_TYPE = { incident: ['Incident', 'Incident'], bug: ['Bug', 'Bug'], question: ['Question métier', 'Functionele vraag'], wish: ['Souhait', 'Wens'] };
const TICKET_STATUT = {
  new: ['Nouveau', 'Nieuw'], in_progress: ['Pris en charge', 'In behandeling'], waiting_requester: ['En attente du demandeur', 'Wacht op aanvrager'],
  resolved: ['Résolu', 'Opgelost'], rejected: ['Rejeté', 'Afgewezen'], cancelled: ['Annulé', 'Geannuleerd'], closed: ['Clos', 'Afgesloten'],
};
const TICKET_FILE = { business: ['Métier', 'Functioneel'], it: ['IT', 'IT'] };
const NATURE = { site: ['Site', 'Site'], batiment: ['Bâtiment', 'Gebouw'], niveau: ['Niveau', 'Verdieping'], local: ['Local', 'Lokaal'] };
const STATUT_LIEU = { en_service: ['En service', 'In gebruik'], hors_service: ['Hors service', 'Buiten gebruik'], cede: ['Cédé', 'Overgedragen'] };
// 0.35.0 (étape 27 A, point 1 ; REF-05) : statut et criticité d'un équipement.
const STATUT_EQUIPEMENT = { en_service: ['En service', 'In gebruik'], hors_service: ['Hors service', 'Buiten gebruik'], reforme: ['Réformé', 'Afgedankt'] };
const CRITICITE = { basse: ['Basse', 'Laag'], moyenne: ['Moyenne', 'Gemiddeld'], haute: ['Haute', 'Hoog'] };
// Point 6 (PAT-07) : priorité et état d'une action du plan pluriannuel.
const PRIORITE_PLAN = { obligatoire: ['Obligatoire', 'Verplicht'], necessaire: ['Nécessaire', 'Nodig'], souhaitable: ['Souhaitable', 'Wenselijk'] };
const ETAT_PLAN = {
  prevue: ['Prévue', 'Gepland'], budgetee: ['Budgétée', 'Begroot'], en_cours: ['En cours', 'Bezig'], realisee: ['Réalisée', 'Uitgevoerd'],
  reportee: ['Reportée', 'Uitgesteld'], abandonnee: ['Abandonnée', 'Opgegeven'],
};
// 0.36.0 (point 1) : état et fréquence d'un plan préventif.
// 0.37.0 (étape 30, point 2) : état d'une échéance de contrôle, résultat d'un passage.
const ETAT_CONTROLE = { a_jour: ['À jour', 'In orde'], proche: ['Bientôt échu', 'Vervalt binnenkort'], echu: ['Échu', 'Vervallen'] };
const RESULTAT_CONTROLE = { conforme: ['Conforme', 'Conform'], remarques: ['Conforme avec remarques', 'Conform met opmerkingen'], non_conforme: ['Non conforme', 'Niet conform'] };
const ETAT_PREVENTIF = { actif: ['Actif', 'Actief'], suspendu: ['Suspendu', 'Opgeschort'], annule: ['Annulé', 'Geannuleerd'] };
const UNITE_FREQUENCE = {
  jour: [['Tous les jours', 'Tous les {n} jours'], ['Elke dag', 'Om de {n} dagen']], semaine: [['Toutes les semaines', 'Toutes les {n} semaines'], ['Elke week', 'Om de {n} weken']],
  mois: [['Tous les mois', 'Tous les {n} mois'], ['Elke maand', 'Om de {n} maanden']], annee: [['Tous les ans', 'Tous les {n} ans'], ['Elk jaar', 'Om de {n} jaar']],
};
const frequence = (r, lang) => {
  const u = UNITE_FREQUENCE[r.frequence_unite];
  if (!u) return '';
  const [un, plusieurs] = u[lang === 'nl' ? 1 : 0];
  return r.frequence_nombre === 1 ? un : plusieurs.replace('{n}', String(r.frequence_nombre));
};
const LIGNE_HISTORIQUE = { demande: ['Demande', 'Aanvraag'], tache: ['Tâche', 'Taak'] };
const PERIODE = { journee: ['Journée entière', 'Hele dag'], matin: ['Matin', 'Voormiddag'], apres_midi: ['Après-midi', 'Namiddag'] };
const MOTIF_ABSENCE = { conge: ['Congé', 'Verlof'], formation: ['Formation', 'Opleiding'], autre: ['Autre absence', 'Andere afwezigheid'] };
const ETAT_TACHE = { a_faire: ['À faire', 'Te doen'], en_cours: ['En cours', 'Bezig'], terminee: ['Terminée', 'Beëindigd'], annulee: ['Annulée', 'Geannuleerd'] };
const OUI_NON = { 1: ['Oui', 'Ja'], 0: ['Non', 'Nee'] };
const NIVEAU = { domaine: ['Domaine', 'Domein'], nature: ['Nature', 'Soort'] };
const COL = {
  // 0.35.0 (étape 27 A, point 1 ; REF-05) : équipements.
  equipement_parent: ['Équipement principal', 'Hoofduitrusting'], marque: ['Marque', 'Merk'], modele: ['Modèle', 'Model'],
  numero_serie: ['Numéro de série', 'Serienummer'], mise_en_service: ['Mise en service', 'Ingebruikname'], garantie_fin: ['Garantie jusqu’au', 'Waarborg tot'],
  fournisseur: ['Fournisseur', 'Leverancier'], criticite: ['Criticité', 'Kriticiteit'],
  // 0.36.0 (point 1) : plans préventifs.
  prochaine_echeance: ['Prochaine échéance', 'Volgende vervaldag'], generation: ['Fiche générée le', 'Fiche aangemaakt op'],
  fait_par: ['Fait par', 'Uitgevoerd door'], frequence: ['Fréquence', 'Frequentie'],
  // 0.37.0 (point 3 ; CTL-04) : tableau de conformité.
  suivis: ['Contrôles suivis', 'Opgevolgde keuringen'], a_jour: ['À jour', 'In orde'], proches: ['Bientôt échus', 'Vervallen binnenkort'], echus: ['Échus', 'Vervallen'],
  non_conformes: ['Non conformes au dernier contrôle', 'Niet conform bij de laatste keuring'], sans_resultat: ['Sans résultat enregistré', 'Zonder geregistreerd resultaat'],
  remarques_en_retard: ['dont en retard', 'waarvan te laat'], references_a_valider: ['Références légales à valider', 'Goed te keuren wettelijke verwijzingen'],
  remarque: ['Remarque', 'Opmerking'], delai_remarque: ['À régler avant le', 'Te regelen voor'], en_retard: ['En retard', 'Te laat'], date_controle: ['Date du contrôle', 'Datum van de keuring'],
  // 0.37.0 (point 2 ; CTL-02) : échéancier des contrôles.
  type_controle: ['Contrôle', 'Keuring'], organisme: ['Organisme habituel', 'Gebruikelijk organisme'], dernier_controle: ['Dernier contrôle', 'Laatste keuring'],
  resultat: ['Résultat', 'Resultaat'], remarques_ouvertes: ['Remarques ouvertes', 'Openstaande opmerkingen'], reference_validee: ['Référence légale validée', 'Wettelijke verwijzing goedgekeurd'],
  // 0.37.0 (point 1 ; CTL-01) : types de contrôle réglementaire.
  famille: ['Famille', 'Familie'], texte_legal: ['Texte légal', 'Wettekst'], article: ['Article', 'Artikel'], organisme_agree: ['Agrément requis', 'Erkenning vereist'],
  precision: ['Précision', 'Verduidelijking'], date_effet: ['Date d’effet', 'Ingangsdatum'], verifiee_le: ['Lue à la source le', 'In de bron gelezen op'],
  validee_le: ['Validée par le conseiller en prévention le', 'Goedgekeurd door de preventieadviseur op'], source: ['Source', 'Bron'],
  // Point 6 (PAT-07) : plan pluriannuel.
  annee: ['Année', 'Jaar'], batiment: ['Bâtiment', 'Gebouw'], nature_action: ['Nature', 'Soort'],
  cout_estime: ['Coût estimé TVAC (€)', 'Geraamde kost incl. btw (€)'], annee_initiale: ['Année initiale', 'Oorspronkelijk jaar'],
  // Point 2 (PAT-02) : historique.
  ligne: ['Ligne', 'Regel'], quoi: ['Quoi', 'Wat'], cloture: ['Clôturée le', 'Afgesloten op'], cause: ['Cause de la panne', 'Oorzaak van het defect'],
  cout_reel: ['Coût réel (€)', 'Werkelijke kost (€)'], equipement: ['Équipement', 'Uitrusting'],
  // 0.29.0 (étape 24, point 3) : clés et badges remis.
  cle: ['Clé ou badge', 'Sleutel of badge'], reservation: ['Réservation', 'Reservatie'], remise_le: ['Remise le', 'Uitgegeven op'],
  retour_prevu_le: ['À rendre le', 'Terug te brengen op'], retour_le: ['Rendue le', 'Teruggebracht op'],
  // 0.27.0 (étape 23, point 2) : réservations de salles.
  salle: ['Salle', 'Zaal'], debut: ['Début', 'Begin'], fin: ['Fin', 'Einde'], nombre: ['Personnes', 'Personen'], configuration: ['Configuration', 'Opstelling'],
  beneficiaire: ['Bénéficiaire', 'Begunstigde'], services_lies: ['Services liés', 'Bijhorende diensten'],
  numero: ['Numéro', 'Nummer'], depose: ['Déposée le', 'Ingediend op'], etat: ['État', 'Status'], priorite: ['Priorité', 'Prioriteit'],
  categorie: ['Catégorie', 'Categorie'], lieu: ['Lieu', 'Plaats'], demandeur: ['Demandeur', 'Aanvrager'], echeance: ['Échéance', 'Termijn'],
  description: ['Description', 'Beschrijving'], reference: ['Référence', 'Referentie'], type: ['Type', 'Type'], titre: ['Titre', 'Titel'],
  statut: ['Statut', 'Status'], file: ['File', 'Wachtrij'], attribue: ['Attribué à', 'Toegewezen aan'], cree: ['Créé le', 'Aangemaakt op'],
  maj: ['Mis à jour le', 'Bijgewerkt op'],
  code: ['Code', 'Code'], nom: ['Nom', 'Naam'], nature: ['Nature', 'Aard'], dans: ['Dans', 'In'], adresse: ['Adresse', 'Adres'],
  code_postal: ['Code postal', 'Postcode'], commune: ['Commune', 'Gemeente'], surface: ['Surface (m²)', 'Oppervlakte (m²)'],
  actif: ['Actif', 'Actief'], chef: ["Chef d'équipe", 'Ploegleider'], membres: ['Membres', 'Leden'], prenom: ['Prénom', 'Voornaam'],
  corps: ['Corps de métier', 'Vakgebied'], competences: ['Compétences', 'Vaardigheden'], equipes: ['Équipes', 'Ploegen'],
  numero_entreprise: ["Numéro d'entreprise", 'Ondernemingsnummer'], langue: ['Langue', 'Taal'], contact: ['Contact', 'Contactpersoon'],
  telephone: ['Téléphone', 'Telefoon'], courriel: ['Courriel', 'E-mail'], marche: ['Référence du marché', 'Referentie van de opdracht'],
  personne: ['Personne', 'Persoon'], du: ['Du', 'Van'], au: ['Au', 'Tot'], periode: ['Période', 'Periode'], motif: ['Motif', 'Reden'],
  date: ['Date', 'Datum'], heure: ['Heure', 'Uur'], duree: ['Durée (min)', 'Duur (min)'], demande: ['Demande', 'Aanvraag'],
  tache: ['Tâche', 'Taak'], equipe: ['Équipe', 'Ploeg'], ouvriers: ['Ouvriers', 'Arbeiders'], quand: ['Date et heure', 'Datum en uur'],
  action: ['Action', 'Actie'], objet: ['Objet', 'Object'], utilisateur: ['Personne', 'Persoon'], canal: ['Canal', 'Kanaal'],
  entite: ['Entité', 'Entiteit'], details: ['Détails', 'Details'], admin: ['Administrateur', 'Beheerder'], roles: ['Rôles', 'Rollen'],
  service: ['Service', 'Dienst'], microsoft: ['Compte Microsoft', 'Microsoft-account'], niveau: ['Niveau', 'Niveau'],
  libelle: ['Libellé', 'Benaming'], parent: ['Domaine', 'Domein'], validation: ['Validation', 'Goedkeuring'],
  type_compteur: ['Type', 'Type'], ean: ['Code EAN', 'EAN-code'], unite: ['Unité', 'Eenheid'], principal: ['Compté au bâtiment', 'Meegeteld voor het gebouw'], dernier_index: ['Dernier index', 'Laatste stand'],
  releve_le: ['Relevé le', 'Opgenomen op'], mois_incomplets: ['Mois incomplets', 'Onvolledige maanden'], seuil_compteur: ['Compteur', 'Urenteller'], prochain_seuil: ['Prochain seuil (h)', 'Volgende drempel (u)'],
  delai: ['Délai (jours)', 'Termijn (dagen)'], valideur: ['Valideur', 'Goedkeurder'], suppleant: ['Suppléant', 'Plaatsvervanger'],
};
const NOM_FICHIER = {
  demandes_miennes: 'mes-demandes', demandes_entite: 'demandes-entite', demandes_a_valider: 'demandes-a-valider', tickets: 'tickets',
  lieux: 'patrimoine', equipes: 'equipes', ouvriers: 'ouvriers', prestataires: 'prestataires', indisponibilites: 'absences',
  planning: 'planning', journal: 'journal', utilisateurs: 'utilisateurs', categories: 'categories', services: 'services', reservations: 'reservations', remises_cles: 'cles-remises',
  equipements: 'equipements', historique: 'historique', plan_pluriannuel: 'plan-pluriannuel', plans_preventifs: 'plans-preventifs', types_controle: 'types-controle', controles: 'controles', conformite: 'conformite', remarques_controle: 'remarques-controles', compteurs: 'compteurs', consommations: 'consommations',
};
const TITRE = {
  demandes_miennes: ['Mes demandes', 'Mijn aanvragen'], demandes_entite: ["Demandes de l'entité", 'Aanvragen van de entiteit'],
  demandes_a_valider: ['Demandes à valider', 'Goed te keuren aanvragen'], tickets: ['Tickets', 'Tickets'], lieux: ['Patrimoine', 'Patrimonium'],
  equipes: ['Équipes', 'Ploegen'], ouvriers: ['Ouvriers', 'Arbeiders'], prestataires: ['Prestataires', 'Aannemers'],
  indisponibilites: ['Absences', 'Afwezigheden'], planning: ['Planning', 'Planning'], journal: ['Journal', 'Logboek'],
  utilisateurs: ['Utilisateurs', 'Gebruikers'], categories: ['Catégories', 'Categorieën'], services: ['Services', 'Diensten'],
  reservations: ['Réservations de salles', 'Zaalreservaties'], remises_cles: ['Clés et badges remis', 'Uitgegeven sleutels en badges'],
  equipements: ['Équipements', 'Uitrustingen'], historique: ['Historique', 'Geschiedenis'],
  plan_pluriannuel: ['Plan pluriannuel', 'Meerjarenplan'],
  plans_preventifs: ['Plans préventifs', 'Preventieve plannen'],
  types_controle: ['Types de contrôle', 'Soorten keuringen'],
  controles: ['Contrôles réglementaires', 'Wettelijke keuringen'],
  conformite: ['Par bâtiment', 'Per gebouw'], remarques_controle: ['Remarques à lever', 'Op te lossen opmerkingen'],
  compteurs: ['Compteurs', 'Meters'], consommations: ['Consommations', 'Verbruik'],
};
const TYPE_COMPTEUR = { electricite: ['Électricité', 'Elektriciteit'], gaz: ['Gaz', 'Gas'], mazout: ['Mazout', 'Stookolie'], eau: ['Eau', 'Water'], heures: ['Heures de fonctionnement', 'Draaiuren'] };
const MOIS = [['Janvier', 'Januari'], ['Février', 'Februari'], ['Mars', 'Maart'], ['Avril', 'April'], ['Mai', 'Mei'], ['Juin', 'Juni'], ['Juillet', 'Juli'], ['Août', 'Augustus'],
  ['Septembre', 'September'], ['Octobre', 'Oktober'], ['Novembre', 'November'], ['Décembre', 'December']];
// 0.29.0 (étape 24, point 3 ; SAL-09) : clés et badges remis.
const TYPE_CLE = { cle: ['Clé', 'Sleutel'], badge: ['Badge', 'Badge'] };
const ETAT_REMISE = { en_cours: ['Remise', 'Uitgegeven'], en_retard: ['En retard', 'Te laat'], rendue: ['Rendue', 'Teruggebracht'] };

const i = (lang) => (lang === 'nl' ? 1 : 0);
const lib = (table, code, lang) => (table[code] ? table[code][i(lang)] : (code || ''));

/** « 2026-11-17 09:05:00 » (UTC, SQLite) → « 17/11/2026 10:05 » à Bruxelles ; vide si absent. */
function dateLocale(sql) {
  if (!sql) return '';
  const d = new Date(`${String(sql).replace(' ', 'T')}${/[zZ]|[+-]\d\d:?\d\d$/.test(sql) ? '' : 'Z'}`);
  if (Number.isNaN(d.getTime())) return String(sql);
  const p = Object.fromEntries(new Intl.DateTimeFormat('fr-BE', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} ${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
}

/** « 2026-12-07 » → « 07/12/2026 » ; vide si absent. */
const jour = (d) => (d ? `${String(d).slice(8, 10)}/${String(d).slice(5, 7)}/${String(d).slice(0, 4)}` : '');

/** Cellule CSV : guillemets doublés, apostrophe devant une formule possible. */
function celluleCsv(v) {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function csv(colonnes, lignes, lang) {
  const out = [colonnes.map((c) => celluleCsv(c.titre[i(lang)])).join(';')];
  for (const l of lignes) out.push(colonnes.map((c) => celluleCsv(c.valeur(l))).join(';'));
  return Buffer.from(`\uFEFF${out.join('\r\n')}\r\n`, 'utf8');
}

function feuille(wb, colonnes, lignes, lang, titreFeuille) {
  const ws = wb.addWorksheet(titreFeuille.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = colonnes.map((c) => ({ header: c.titre[i(lang)], key: c.cle, width: c.largeur || 18 }));
  for (const l of lignes) ws.addRow(Object.fromEntries(colonnes.map((c) => [c.cle, c.valeur(l) ?? ''])));
  ws.getRow(1).font = { bold: true };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: colonnes.length } };
  // 0.19.0 (défaut 1 de la recette de la 0.18.0) : exceljs lève une erreur pour une clé absente (tickets) ; la colonne
  // Description ne se met en forme que dans les listes qui l'ont.
  if (colonnes.some((c) => c.cle === 'description')) {
    ws.getColumn('description').eachCell((cell) => { cell.alignment = { wrapText: true, vertical: 'top' }; });
  }
}

/** Une feuille par liste ({ colonnes, lignes, titre }) ; la première est celle de l'export, les suivantes la détaillent (0.37.0). */
async function xlsx(feuilles, lang) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'GMAO';
  for (const { colonnes, lignes, titre } of feuilles) feuille(wb, colonnes, lignes, lang, titre);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

/** Colonnes de chaque liste ; une colonne reçoit la ligne telle que la rend la fonction de liste. */
function colonnes(liste, lang, options = {}) {
  const nomLieu = (r) => `${r.lieu_code || ''} · ${lang === 'nl' ? r.lieu_nom_nl : r.lieu_nom_fr}`;
  const cat = (r) => (lang === 'nl' ? r.categorie_libelle_nl : r.categorie_libelle_fr) || '';
  const personne = (p, n) => [p, n].filter(Boolean).join(' ');
  const c = (cle, valeur, largeur) => ({ cle, titre: COL[cle], valeur, largeur });
  const etatDemandeur = (r) => (lang === 'nl' ? r.etat_libelle_nl : r.etat_libelle_fr) || (cycleDeVie.etats[r.etat] || {})[lang] || r.etat;
  if (liste === 'demandes_miennes') {
    return [c('numero', (r) => r.numero, 20), c('depose', (r) => dateLocale(r.created_at), 17), c('etat', etatDemandeur, 30),
      c('categorie', cat, 28), c('lieu', nomLieu, 36), c('description', (r) => r.description, 60)];
  }
  if (liste === 'demandes_entite') {
    return [c('numero', (r) => r.numero, 20), c('depose', (r) => dateLocale(r.created_at), 17), c('etat', (r) => lib(ETAT_SERVICE, r.etat, lang), 22),
      c('priorite', (r) => r.priorite || '', 9), c('categorie', cat, 28), c('lieu', nomLieu, 36),
      c('demandeur', (r) => personne(r.demandeur_prenom, r.demandeur_nom), 24), c('echeance', (r) => dateLocale(r.echeance_le), 17),
      c('description', (r) => r.description, 60)];
  }
  if (liste === 'demandes_a_valider') {
    return [c('numero', (r) => r.numero, 20), c('depose', (r) => dateLocale(r.created_at), 17), c('categorie', cat, 28), c('lieu', nomLieu, 36),
      c('demandeur', (r) => personne(r.demandeur_prenom, r.demandeur_nom), 24), c('description', (r) => r.description, 60)];
  }
  const nom = (r, prefixe = '') => (lang === 'nl' ? r[`${prefixe}nom_nl`] : r[`${prefixe}nom_fr`]) || '';
  const libelle = (v) => (v ? (lang === 'nl' ? v.libelle_nl : v.libelle_fr) : '');
  const ouiNon = (v) => lib(OUI_NON, v ? 1 : 0, lang);
  if (liste === 'lieux') {
    return [c('code', (r) => r.code, 14), c('nom', (r) => nom(r), 32), c('nature', (r) => lib(NATURE, r.nature, lang), 12),
      c('dans', (r) => (r.chemin || []).slice(0, -1).map((p) => `${p.code} · ${nom(p)}`).join(' › '), 40),
      c('type', (r) => (lang === 'nl' ? r.type_libelle_nl : r.type_libelle_fr) || '', 18), c('adresse', (r) => r.adresse || '', 30),
      c('code_postal', (r) => r.code_postal || '', 10), c('commune', (r) => r.commune || '', 18), c('surface', (r) => r.surface_m2 ?? '', 10),
      c('statut', (r) => lib(STATUT_LIEU, r.statut, lang), 14), c('actif', (r) => ouiNon(r.is_active), 8)];
  }
  if (liste === 'equipes') {
    return [c('code', (r) => r.code, 12), c('nom', (r) => nom(r), 28), c('chef', (r) => personne(r.chef_prenom, r.chef_nom), 24),
      c('membres', (r) => r.nb_membres ?? '', 10), c('actif', (r) => ouiNon(r.is_active), 8)];
  }
  if (liste === 'ouvriers') {
    return [c('nom', (r) => r.nom, 20), c('prenom', (r) => r.prenom, 18), c('corps', (r) => libelle(r.corps_metier), 22),
      c('competences', (r) => (r.competences || []).map(libelle).join(', '), 40), c('equipes', (r) => (r.equipes || []).map((q) => nom(q)).join(', '), 30)];
  }
  if (liste === 'historique') {
    const quand = (r) => (String(r.date).length > 10 ? dateLocale(r.date) : jour(r.date));
    return [c('date', quand, 17), c('ligne', (r) => lib(LIGNE_HISTORIQUE, r.type, lang), 12), c('demande', (r) => r.numero, 20),
      c('etat', (r) => (r.type === 'tache' ? lib(ETAT_TACHE, r.etat, lang) : lib(ETAT_SERVICE, r.etat, lang)), 20), c('priorite', (r) => r.priorite || '', 9),
      c('quoi', (r) => (r.type === 'tache' ? r.titre || '' : (lang === 'nl' ? r.categorie_libelle_nl : r.categorie_libelle_fr) || ''), 30),
      c('lieu', nomLieu, 32), c('equipement', (r) => (r.equipement_code ? `${r.equipement_code} · ${nom(r, 'equipement_')}` : ''), 28),
      c('description', (r) => r.extrait || '', 50), c('cloture', (r) => dateLocale(r.cloturee_le), 17),
      c('cause', (r) => (lang === 'nl' ? r.cause_libelle_nl : r.cause_libelle_fr) || '', 22),
      c('cout_reel', (r) => (r.cout_reel_cents === null || r.cout_reel_cents === undefined ? '' : (r.cout_reel_cents / 100).toFixed(2)), 12)];
  }
  if (liste === 'plan_pluriannuel') {
    // Montant en nombre (Excel le somme) ; vide quand l'action est « à chiffrer ».
    return [c('annee', (r) => r.annee, 8), c('reference', (r) => r.reference, 12), c('batiment', (r) => `${r.batiment_code} · ${nom(r, 'batiment_')}`, 32),
      c('equipement', (r) => (r.equipement_code ? `${r.equipement_code} · ${nom(r, 'equipement_')}` : ''), 26), c('titre', (r) => r.titre, 40),
      c('nature_action', (r) => (lang === 'nl' ? r.nature_libelle_nl : r.nature_libelle_fr) || '', 24), c('priorite', (r) => lib(PRIORITE_PLAN, r.priorite, lang), 13),
      c('etat', (r) => lib(ETAT_PLAN, r.etat, lang), 12), c('cout_estime', (r) => (r.cout_estime === null ? '' : r.cout_estime), 18),
      c('annee_initiale', (r) => r.annee_initiale, 10)];
  }
  if (liste === 'plans_preventifs') {
    return [c('prochaine_echeance', (r) => jour(r.prochaine_echeance), 13), c('generation', (r) => jour(r.generation_le), 13), c('reference', (r) => r.reference, 10),
      c('titre', (r) => r.titre, 40), c('lieu', (r) => `${r.lieu_code} · ${nom(r, 'lieu_')}`, 32),
      c('equipement', (r) => (r.equipement_code ? `${r.equipement_code} · ${nom(r, 'equipement_')}` : ''), 26),
      c('categorie', (r) => (lang === 'nl' ? r.categorie_libelle_nl : r.categorie_libelle_fr) || '', 24),
      c('fait_par', (r) => r.prestataire_nom || (lang === 'nl' ? r.corps_metier_libelle_nl : r.corps_metier_libelle_fr) || '', 26),
      c('frequence', (r) => frequence(r, lang), 20),
      c('seuil_compteur', (r) => (r.compteur_id ? `${r.compteur_reference} · ${lang === 'nl' ? 'om de' : 'toutes les'} ${r.seuil_pas} ${lang === 'nl' ? 'u' : 'h'}` : ''), 26), c('prochain_seuil', (r) => r.prochain_seuil ?? '', 14),
      c('priorite', (r) => r.priorite, 9), c('etat', (r) => lib(ETAT_PREVENTIF, r.etat, lang), 11)];
  }
  if (liste === 'compteurs' || liste === 'consommations') {
    const debut = [c('reference', (r) => r.reference, 10), c('nom', (r) => nom(r), 32), c('type_compteur', (r) => lib(TYPE_COMPTEUR, r.type, lang), 22),
      c('batiment', (r) => (r.batiment_code ? `${r.batiment_code} · ${nom(r, 'batiment_')}` : ''), 30), c('lieu', (r) => `${r.lieu_code} · ${nom(r, 'lieu_')}`, 30),
      c('equipement', (r) => (r.equipement_code ? `${r.equipement_code} · ${nom(r, 'equipement_')}` : ''), 26)];
    if (liste === 'compteurs') {
      return [...debut, c('ean', (r) => r.ean || '', 22), c('numero_serie', (r) => r.numero_serie || '', 18), c('unite', (r) => r.unite, 8), c('principal', (r) => ouiNon(r.principal), 12),
        c('dernier_index', (r) => (r.dernier_releve ? r.dernier_releve.valeur : ''), 14), c('releve_le', (r) => jour(r.dernier_releve && r.dernier_releve.date_releve), 13), c('actif', (r) => ouiNon(r.is_active), 8)];
    }
    // Quantités en nombre ; vide sans relevé qui couvre le mois ; un mois en partie couvert est nommé dans « Mois incomplets ».
    return [...debut, c('unite', (r) => r.unite, 8), ...MOIS.map((m, k) => ({ cle: `mois_${k + 1}`, titre: m, valeur: (r) => r.mois[k].quantite ?? '', largeur: 12 })),
      { cle: 'total', titre: [`Total ${options.annee}`, `Totaal ${options.annee}`], valeur: (r) => r.total ?? '', largeur: 14 },
      { cle: 'total_precedent', titre: [`Total ${options.annee - 1}`, `Totaal ${options.annee - 1}`], valeur: (r) => r.total_precedent ?? '', largeur: 14 },
      c('mois_incomplets', (r) => r.mois.filter((m) => m.couvert && !m.complet).map((m) => MOIS[m.mois - 1][i(lang)]).join(', '), 30)];
  }
  if (liste === 'conformite') {
    const n = (cle, l = 12) => c(cle, (r) => r[cle], l);
    return [c('batiment', (r) => (r.batiment_id ? `${r.batiment_code} · ${nom(r, 'batiment_')}` : lang === 'nl' ? 'Buiten gebouw' : 'Hors bâtiment'), 36), c('suivis', (r) => r.total, 12), n('a_jour'), n('proches'), n('echus'),
      n('non_conformes', 18), n('sans_resultat', 16), n('remarques_ouvertes'), n('remarques_en_retard'), c('prochaine_echeance', (r) => jour(r.prochaine_echeance), 13), n('references_a_valider', 16)];
  }
  if (liste === 'remarques_controle') {
    return [c('remarque', (r) => r.texte, 60), c('delai_remarque', (r) => jour(r.delai_le), 14), c('en_retard', (r) => ouiNon(r.en_retard), 10), c('reference', (r) => r.reference, 10),
      c('type_controle', (r) => (lang === 'nl' ? r.type_libelle_nl : r.type_libelle_fr), 44), c('date_controle', (r) => jour(r.date_controle), 13), c('lieu', (r) => `${r.lieu_code} · ${nom(r, 'lieu_')}`, 30),
      c('equipement', (r) => (r.equipement_code ? `${r.equipement_code} · ${nom(r, 'equipement_')}` : ''), 26), c('demande', (r) => r.demande_numero || '', 20)];
  }
  if (liste === 'controles') {
    return [c('prochaine_echeance', (r) => jour(r.prochaine_echeance), 13), c('etat', (r) => lib(ETAT_CONTROLE, r.etat, lang), 14), c('reference', (r) => r.reference, 10),
      c('type_controle', (r) => (lang === 'nl' ? r.type_libelle_nl : r.type_libelle_fr), 44), c('batiment', (r) => (r.batiment_code ? `${r.batiment_code} · ${nom(r, 'batiment_')}` : ''), 30),
      c('lieu', (r) => `${r.lieu_code} · ${nom(r, 'lieu_')}`, 30), c('equipement', (r) => (r.equipement_code ? `${r.equipement_code} · ${nom(r, 'equipement_')}` : ''), 26),
      c('organisme', (r) => r.prestataire_nom || '', 26), c('frequence', (r) => (r.frequence_nombre ? frequence(r, lang) : lang === 'nl' ? 'Niet vastgelegd' : 'Non fixée'), 18),
      c('dernier_controle', (r) => jour(r.dernier_passage && r.dernier_passage.date_controle), 13), c('fait_par', (r) => (r.dernier_passage && r.dernier_passage.organisme) || '', 26), c('resultat', (r) => (r.dernier_passage ? lib(RESULTAT_CONTROLE, r.dernier_passage.resultat, lang) : ''), 24),
      c('remarques_ouvertes', (r) => r.remarques_ouvertes, 11), c('reference_validee', (r) => ouiNon(r.reference_validee), 12)];
  }
  if (liste === 'types_controle') {
    const familles = require('../../config/types-controle.json').familles;
    const v = (r) => r.version || {};
    return [c('famille', (r) => { const f = familles.find((x) => x.code === r.famille); return f ? f[lang === 'nl' ? 'libelle_nl' : 'libelle_fr'] : r.famille; }, 24),
      c('code', (r) => r.code, 12), c('libelle', (r) => (lang === 'nl' ? r.libelle_nl : r.libelle_fr), 50),
      c('texte_legal', (r) => (lang === 'nl' ? v(r).texte_nl : v(r).texte_fr) || '', 60), c('article', (r) => v(r).article || '', 16),
      c('frequence', (r) => (v(r).frequence_nombre ? frequence(v(r), lang) : lang === 'nl' ? 'Niet vastgelegd' : 'Non fixée'), 18),
      c('organisme_agree', (r) => ouiNon(v(r).organisme_agree), 16), c('precision', (r) => (lang === 'nl' ? v(r).precision_nl : v(r).precision_fr) || '', 60),
      c('date_effet', (r) => jour(v(r).date_effet), 13), c('verifiee_le', (r) => jour(v(r).verifiee_le), 16), c('validee_le', (r) => jour(v(r).validee_le), 16),
      c('source', (r) => v(r).source_url || '', 50)];
  }
  if (liste === 'equipements') {
    return [c('code', (r) => r.code, 14), c('nom', (r) => nom(r), 30), c('categorie', cat, 26),
      c('lieu', (r) => (r.chemin || []).map((p) => `${p.code} · ${nom(p)}`).join(' › '), 44),
      c('equipement_parent', (r) => (r.parent_code ? `${r.parent_code} · ${nom(r, 'parent_')}` : ''), 26),
      c('marque', (r) => r.marque || '', 16), c('modele', (r) => r.modele || '', 16), c('numero_serie', (r) => r.numero_serie || '', 18),
      c('mise_en_service', (r) => jour(r.mise_en_service), 13), c('garantie_fin', (r) => jour(r.garantie_fin), 13),
      c('fournisseur', (r) => r.fournisseur_nom || r.fournisseur_texte || '', 24), c('criticite', (r) => lib(CRITICITE, r.criticite, lang), 11),
      c('statut', (r) => lib(STATUT_EQUIPEMENT, r.statut, lang), 14), c('actif', (r) => ouiNon(r.is_active), 8)];
  }
  if (liste === 'prestataires') {
    return [c('nom', (r) => r.nom, 30), c('numero_entreprise', (r) => r.numero_entreprise || '', 16), c('langue', (r) => (r.langue || '').toUpperCase(), 8),
      c('contact', (r) => r.contact_nom || '', 22), c('telephone', (r) => r.telephone || '', 16), c('courriel', (r) => r.courriel || '', 28),
      c('adresse', (r) => r.adresse || '', 28), c('code_postal', (r) => r.code_postal || '', 10), c('commune', (r) => r.commune || '', 18),
      c('marche', (r) => r.reference_marche || '', 20), c('actif', (r) => ouiNon(r.is_active), 8)];
  }
  if (liste === 'indisponibilites') {
    // Règle 3 des indisponibilités : le motif n'est dans la ligne que pour qui gère ; la colonne n'existe pas sinon.
    const motif = (r) => lib(MOTIF_ABSENCE, r.motif, lang);
    return [c('personne', (r) => personne(r.prenom, r.nom), 26), c('du', (r) => jour(r.du), 12), c('au', (r) => jour(r.au), 12),
      c('periode', (r) => lib(PERIODE, r.periode, lang), 16), ...(options.motif ? [c('motif', motif, 40)] : [])];
  }
  if (liste === 'planning') {
    return [c('date', (r) => jour(r.date_prevue), 12), c('heure', (r) => r.heure_debut || '', 8), c('duree', (r) => r.duree_estimee_min ?? '', 10),
      c('demande', (r) => r.numero, 20), c('tache', (r) => r.titre || '', 32), c('etat', (r) => lib(ETAT_TACHE, r.etat, lang), 12),
      c('priorite', (r) => r.priorite || '', 9), c('lieu', nomLieu, 36), c('equipe', (r) => nom(r, 'equipe_'), 22),
      c('ouvriers', (r) => r.ouvriers_noms || '', 30), c('corps', (r) => (lang === 'nl' ? r.corps_metier_libelle_nl : r.corps_metier_libelle_fr) || '', 20)];
  }
  if (liste === 'journal') {
    return [c('quand', (r) => dateLocale(r.created_at), 17), c('action', (r) => r.action, 28),
      c('objet', (r) => (r.entity_type ? `${r.entity_type}${r.entity_id ? ` #${r.entity_id}` : ''}` : ''), 18),
      c('utilisateur', (r) => personne(r.user_first_name, r.user_last_name) || r.user_email || '', 24), c('canal', (r) => r.channel || '', 8),
      c('entite', (r) => r.entite_code || '', 8), c('details', (r) => (r.details ? JSON.stringify(r.details) : ''), 60)];
  }
  if (liste === 'utilisateurs') {
    return [c('nom', (r) => r.last_name, 20), c('prenom', (r) => r.first_name, 18), c('courriel', (r) => r.email, 30),
      c('entite', (r) => r.entite_code || '', 8), c('service', (r) => (lang === 'nl' ? r.service_nom_nl : r.service_nom_fr) || '', 24), c('langue', (r) => (r.preferred_lang || '').toUpperCase(), 8),
      c('roles', (r) => (r.roles || []).map((x) => `${x.entite_code} : ${x.role}`).join(', '), 36), c('admin', (r) => ouiNon(r.user_role === 'admin'), 10),
      c('microsoft', (r) => ouiNon(r.microsoft), 12), c('actif', (r) => ouiNon(r.is_active), 8)];
  }
  if (liste === 'categories') {
    return [c('niveau', (r) => lib(NIVEAU, r.niveau, lang), 10), c('parent', (r) => (lang === 'nl' ? r.parent_libelle_nl : r.parent_libelle_fr) || '', 26),
      c('code', (r) => r.code, 16), c('libelle', (r) => (lang === 'nl' ? r.libelle_nl : r.libelle_fr), 32), c('priorite', (r) => r.priorite_effective || '', 9),
      c('validation', (r) => ouiNon(r.validation_effective), 11), c('delai', (r) => r.delai_fin_jours_effectif ?? '', 12), c('actif', (r) => ouiNon(r.is_active), 8)];
  }
  if (liste === 'reservations') {
    // Le contact d'un tiers n'est pas exporté (donnée personnelle, lue sur la fiche) ; le nom de l'association l'est.
    return [c('numero', (r) => r.numero, 18), c('date', (r) => jour(r.date), 12), c('debut', (r) => r.heure_debut, 8), c('fin', (r) => r.heure_fin, 8),
      c('salle', (r) => `${r.lieu_code} · ${lang === 'nl' ? r.lieu_nom_nl : r.lieu_nom_fr}`, 30), c('objet', (r) => r.objet, 30), c('nombre', (r) => r.nombre, 10),
      c('configuration', (r) => (lang === 'nl' ? r.configuration_libelle_nl : r.configuration_libelle_fr), 16), c('etat', (r) => lib(ETAT_RESERVATION, r.etat, lang), 14),
      c('demandeur', (r) => personne(r.demandeur_prenom, r.demandeur_nom), 22),
      c('beneficiaire', (r) => (r.beneficiaire === 'tiers' ? r.beneficiaire_nom : lib(ETAT_RESERVATION, 'interne', lang)), 24),
      c('services_lies', (r) => (r.services || []).map((s) => (lang === 'nl' ? s.libelle_nl : s.libelle_fr)).join(', '), 30)];
  }
  if (liste === 'remises_cles') {
    // Heures déjà à Bruxelles (« AAAA-MM-JJ HH:MM ») ; la personne est celle qui a la clé (ce que montre la liste).
    const quand = (s) => (s ? `${jour(s.slice(0, 10))} ${s.slice(11, 16)}` : '');
    return [c('type', (r) => lib(TYPE_CLE, r.type, lang), 9), c('cle', (r) => r.numero, 14), c('salle', (r) => nomLieu(r), 30),
      c('reservation', (r) => `${r.reservation_numero} · ${jour(r.reservation_date)} ${r.reservation_debut}–${r.reservation_fin}`, 36),
      c('personne', (r) => personne(r.personne_prenom, r.personne_nom), 22), c('remise_le', (r) => quand(r.remise_le), 17),
      c('retour_prevu_le', (r) => quand(r.retour_prevu_le), 17), c('retour_le', (r) => quand(r.retour_le), 17), c('etat', (r) => lib(ETAT_REMISE, r.etat, lang), 12)];
  }
  if (liste === 'services') {
    return [c('entite', (r) => r.entite_code || '', 8), c('code', (r) => r.code, 12), c('nom', (r) => nom(r), 30),
      c('valideur', (r) => personne(r.valideur_prenom, r.valideur_nom), 24),
      c('suppleant', (r) => [personne(r.suppleant_prenom, r.suppleant_nom), r.suppleant_du ? `${jour(r.suppleant_du)} – ${jour(r.suppleant_au)}` : ''].filter(Boolean).join(' '), 32),
      c('membres', (r) => r.nb_membres ?? '', 10), c('actif', (r) => ouiNon(r.is_active), 8)];
  }
  return [c('reference', (r) => r.reference, 18), c('type', (r) => lib(TICKET_TYPE, r.type, lang), 18), c('titre', (r) => r.title, 50),
    c('priorite', (r) => r.priority, 9), c('statut', (r) => lib(TICKET_STATUT, r.status, lang), 24), c('file', (r) => lib(TICKET_FILE, r.queue, lang), 12),
    c('demandeur', (r) => r.requester_name || '', 24), c('attribue', (r) => r.assignee_name || '', 24),
    c('cree', (r) => dateLocale(r.created_at), 17), c('maj', (r) => dateLocale(r.updated_at), 17)];
}

/**
 * Produit le fichier d'une liste. lire(limit) rend { rows, pagination } de la fonction de liste ; le total est lu d'abord
 * (limit 1) pour refuser un export trop grand sans charger les lignes.
 * options : { motif } pour les absences (colonne Motif pour qui gère, règle 3 des indisponibilités).
 * Rend { buffer, type, fichier, lignes }.
 */
async function produire(user, { liste, format, lang = 'fr', lire, canal = 'api', options = {}, feuilles = [] }) {
  if (!LISTES.includes(liste)) throw new AppError(400, 'VALIDATION');
  if (!FORMATS.includes(format)) throw new AppError(400, 'VALIDATION');
  const total = lire(1).pagination.total;
  if (total > EXPORT_MAX) throw new AppError(400, 'EXPORT_TROP');
  // Feuilles de détail (Excel seulement) : même plafond de lignes chacune ; le CSV ne porte que la première liste.
  if (format === 'xlsx' && feuilles.some((f) => f.lire(1).pagination.total > EXPORT_MAX)) throw new AppError(400, 'EXPORT_TROP');
  const { rows } = lire(Math.max(total, 1));
  const cols = colonnes(liste, lang, options);
  const titre = TITRE[liste][i(lang)];
  const buffer = format === 'csv' ? csv(cols, rows, lang) : await xlsx([{ colonnes: cols, lignes: rows, titre },
    ...feuilles.map((f) => ({ colonnes: colonnes(f.liste, lang), lignes: f.lire(EXPORT_MAX).rows, titre: TITRE[f.liste][i(lang)] }))], lang);
  // Entité active (absente pour un administrateur sans rôle dans une entité, qui exporte ses tickets).
  const entiteId = user.entiteId || null;
  const code = entiteId ? getDb().prepare('SELECT code FROM entites WHERE id = ?').get(entiteId)?.code || '' : '';
  const jour = new Date().toISOString().slice(0, 10);
  const fichier = `${NOM_FICHIER[liste]}${code ? `-${code}` : ''}-${jour}.${format}`;
  logAudit(user.id, 'export.liste', null, null, { liste, format, lignes: rows.length }, canal, entiteId);
  return {
    buffer, fichier, lignes: rows.length,
    type: format === 'csv' ? 'text/csv; charset=utf-8' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
}

/** Envoie le fichier en pièce à télécharger. */
function envoyer(res, f) {
  res.setHeader('Content-Type', f.type);
  res.setHeader('Content-Disposition', `attachment; filename="${f.fichier}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Export-Lignes', String(f.lignes));
  res.send(f.buffer);
}

module.exports = { produire, envoyer, EXPORT_MAX, FORMATS, LISTES, ETAT_SERVICE, celluleCsv, dateLocale };
