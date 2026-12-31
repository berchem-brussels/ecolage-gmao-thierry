/** Listes importables des réservations (0.38.0, étape 32, point 2 ; IMP-01) : salles et matériel de prêt. Voir types.js. */
const { getDb } = require('../database');
const S = require('../schemas');
const salles = require('../services/salles');
const materiel = require('../services/materiel');
const O = require('./outils');

const { texte, dit, refus, normaliser, sansVide } = O;

/* ---------- Salles ---------- */

/** « Réunion 20, Théâtre : 40 », ou un nombre seul avec la colonne « Configuration » → [{ configuration_id, capacite }]. */
function capacites(ctx, v) {
  const out = O.separer(v.capacites).map((x) => {
    const m = /^(.*?)[\s:=(-]*(\d+)\s*(?:pers(?:onnes|onen|\.)?|places?|plaatsen)?\)?$/i.exec(x);
    if (!m) throw refus('IMPORT_CAPACITE', `Capacité « ${x} » : écrivez la configuration et le nombre de personnes, par exemple « Réunion 20 ».`, `Capaciteit « ${x} »: schrijf de opstelling en het aantal personen, bijvoorbeeld « Vergadering 20 ».`);
    const nom = m[1].trim();
    const id = nom ? ctx.configurations.get(normaliser(nom)) : v.configuration;
    if (!id && nom) throw refus('IMPORT_CONFIGURATION', `Configuration « ${nom} » : elle n'est pas dans la liste de l'entité (écran Listes de valeurs).`, `Opstelling « ${nom} »: ze staat niet in de lijst van de entiteit (scherm Waardelijsten).`);
    if (!id) throw refus('IMPORT_SANS_CONFIGURATION', `Capacité « ${x} » : dites pour quelle configuration (colonne « Configuration »).`, `Capaciteit « ${x} »: zeg voor welke opstelling (kolom « Opstelling »).`);
    return { configuration_id: id, capacite: Number(m[2]) };
  });
  return out;
}

const salleType = {
  code: 'salles', permission: 'salles:gerer', module: 'salles', ecran: '/salles', nomme: 'lieu', doublon: dit('local', 'lokaal'),
  titre: dit('Salles à réserver', 'Te reserveren zalen'), fichier: dit('modele-salles', 'model-zalen'),
  champs: {
    lieu: { ...texte('Local (code ou nom)', 'Lokaal (code of naam)', ['salle', 'local', 'lieu', 'zaal', 'lokaal', 'plaats', 'code', 'nom', 'naam', 'code lieu']), requis: true, max: 500, aide: dit('Un local déjà présent dans « Patrimoine ». La salle reprend l’horaire d’ouverture de l’entité.', 'Een lokaal dat al in « Patrimonium » staat. De zaal neemt de openingsuren van de entiteit over.') },
    configuration: { type: 'liste', liste: 'configuration_salle', titre: dit('Configuration', 'Opstelling'), mots: ['disposition', 'opstelling zaal'], aide: dit('Utile quand la capacité est un nombre seul.', 'Nuttig als de capaciteit enkel een getal is.') },
    capacites: { ...texte('Capacité', 'Capaciteit', ['capacites', 'capaciteiten', 'nombre de places', 'places', 'plaatsen', 'nombre de personnes', 'aantal personen']), requis: true, max: 500, aide: dit('Un nombre, ou plusieurs configurations : « Réunion 20, Théâtre 40 ».', 'Een getal, of meerdere opstellingen: « Vergadering 20, Theater 40 ».') },
    equipements: { type: 'listes', liste: 'equipement_salle', titre: dit('Équipements de la salle', 'Uitrusting van de zaal'), mots: ['equipements', 'equipement', 'uitrusting', 'materiel'] },
    installations: { type: 'listes', liste: 'installation_salle', titre: dit('À installer sur demande', 'Op aanvraag te installeren'), mots: ['installations', 'installaties'] },
    pmr: { type: 'choix', valeurs: O.OUI_NON, titre: dit('Accessible aux personnes à mobilité réduite', 'Toegankelijk voor personen met beperkte mobiliteit'), mots: ['pmr', 'pbm', 'accessible', 'accessible pmr', 'toegankelijk'] },
    mode_confirmation: { type: 'choix', titre: dit('Confirmation', 'Bevestiging'), mots: ['mode', 'validation', 'goedkeuring'], valeurs: [
      { code: 'validation', fr: 'Après validation', nl: 'Na goedkeuring', mots: ['a valider', 'manuelle', 'validation'] }, { code: 'immediate', fr: 'Immédiate', nl: 'Onmiddellijk', mots: ['automatique', 'directe', 'automatisch'] }] },
    regles_fr: { ...texte('Règles en français', 'Regels in het Frans', ['regles', 'conditions', 'regles fr']), max: 2000, aide: dit('Dans les deux langues, ou dans aucune.', 'In beide talen, of in geen enkele.') },
    regles_nl: { ...texte('Règles en néerlandais', 'Regels in het Nederlands', ['regels', 'voorwaarden', 'regels nl']), max: 2000 },
  },
  exemples: [{ lieu: 'EX-B1-L01', capacites: 'Réunion 20, Théâtre 40', pmr: 'oui', mode_confirmation: 'validation' }],
  preparer: (user) => ({
    user, index: O.indexLieux(user.entiteId),
    configurations: new Map(getDb().prepare("SELECT id, code, libelle_fr, libelle_nl FROM listes_valeurs WHERE entite_id = ? AND liste = 'configuration_salle' AND is_active = 1").all(user.entiteId)
      .flatMap((c) => [c.libelle_nl, c.libelle_fr, c.code].map((k) => [normaliser(k), c.id]))),
  }),
  traiter(ctx, v) {
    const l = O.trouverLieu(ctx.index, v.lieu);
    if (l.nature !== 'local') throw refus('IMPORT_PAS_LOCAL', `« ${v.lieu} » n'est pas un local : une salle est un local de « Patrimoine ».`, `« ${v.lieu} » is geen lokaal: een zaal is een lokaal van « Patrimonium ».`);
    const x = getDb().prepare('SELECT id, is_active FROM salles WHERE lieu_id = ?').get(l.id);
    if (x) return { etat: 'present', id: x.id, code: l.code, actif: x.is_active };
    const { lieu, configuration, capacites: _c, pmr, ...reste } = v;
    const s = ctx.enregistrer(S.salleCreate, sansVide({ ...reste, lieu_id: l.id, capacites: capacites(ctx, v), pmr: O.ouiNon(pmr) }), (d) => salles.create(ctx.user, d, ctx.canal));
    return { etat: 'cree', id: s.id, code: l.code, avis: [] };
  },
};

/* ---------- Matériel ---------- */

const euros = (n) => (n === undefined ? undefined : Math.round(n * 100));

const materielType = {
  code: 'materiel', permission: 'materiel:gerer', module: 'materiel', ecran: '/materiel', champSchema: { bareme_manque_cents: 'bareme_manque', bareme_degat_cents: 'bareme_degat', lieu_stockage_id: 'lieu_stockage' },
  titre: dit('Matériel à prêter', 'Uit te lenen materiaal'), fichier: dit('modele-materiel', 'model-materiaal'),
  champs: {
    code: { ...texte('Code', 'Code', ['code article', 'reference', 'referentie', 'id', 'numero']), requis: true, max: 20 },
    nom_fr: { ...texte('Nom en français', 'Naam in het Frans', ['nom', 'nom fr', 'article', 'materiel', 'libelle', 'designation', 'denomination', 'naam fr']), requis: true, max: 120 },
    nom_nl: { ...texte('Nom en néerlandais', 'Naam in het Nederlands', ['nom nl', 'naam', 'naam nl', 'artikel', 'materiaal', 'libelle nl', 'benaming', 'omschrijving']), max: 120 },
    suivi: { type: 'choix', titre: dit('Suivi', 'Opvolging'), mots: ['type de suivi'], aide: dit('Vide : à l’unité si des numéros sont donnés, en quantité sinon.', 'Leeg: per eenheid als er nummers gegeven zijn, anders in hoeveelheid.'), valeurs: [
      { code: 'quantite', fr: 'En quantité', nl: 'In hoeveelheid', mots: ['quantite', 'hoeveelheid'] }, { code: 'unite', fr: 'À l’unité', nl: 'Per eenheid', mots: ['unite', 'eenheid', 'numerote', 'genummerd'] }] },
    quantite_totale: { type: 'nombre', titre: dit('Quantité', 'Hoeveelheid'), mots: ['quantite totale', 'nombre', 'aantal', 'qte', 'stock'] },
    unites: { ...texte('Numéros des unités', 'Nummers van de eenheden', ['unites', 'numeros', 'eenheden', 'nummers']), max: 2000, aide: dit('Séparés par une virgule : « 01, 02, 03 ».', 'Gescheiden door een komma: « 01, 02, 03 ».') },
    lieu_stockage: { ...texte('Lieu de stockage (code ou nom)', 'Opslagplaats (code of naam)', ['lieu de stockage', 'stockage', 'lieu', 'opslagplaats', 'plaats', 'emplacement', 'depot']), max: 500 },
    description_fr: { ...texte('Description en français', 'Beschrijving in het Frans', ['description', 'description fr']), max: 2000, aide: dit('Dans les deux langues, ou dans aucune.', 'In beide talen, of in geen enkele.') },
    description_nl: { ...texte('Description en néerlandais', 'Beschrijving in het Nederlands', ['beschrijving', 'description nl']), max: 2000 },
    conditions_fr: { ...texte('Conditions de prêt en français', 'Uitleenvoorwaarden in het Frans', ['conditions', 'conditions de pret']), max: 2000, aide: dit('Dans les deux langues, ou dans aucune.', 'In beide talen, of in geen enkele.') },
    conditions_nl: { ...texte('Conditions de prêt en néerlandais', 'Uitleenvoorwaarden in het Nederlands', ['voorwaarden', 'uitleenvoorwaarden']), max: 2000 },
    preparation_h: { type: 'nombre', titre: dit('Préparation (heures)', 'Voorbereiding (uren)'), mots: ['preparation', 'voorbereiding'] },
    retour_h: { type: 'nombre', titre: dit('Remise en ordre après retour (heures)', 'Nazicht na teruggave (uren)'), mots: ['retour', 'teruggave'] },
    bareme_manque: { type: 'nombre', titre: dit('Montant d’un manque (€)', 'Bedrag bij een tekort (€)'), mots: ['perte', 'manque', 'valeur de remplacement', 'verlies'] },
    bareme_degat: { type: 'nombre', titre: dit('Montant d’un dégât (€)', 'Bedrag bij schade (€)'), mots: ['degat', 'schade'] },
  },
  exemples: [
    { code: 'EX-CHAISE', nom_fr: 'Chaise pliante exemple', nom_nl: 'Voorbeeld klapstoel', suivi: 'quantite', quantite_totale: '120', lieu_stockage: 'EX-B1' },
    { code: 'EX-PROJ', nom_fr: 'Projecteur exemple', nom_nl: 'Voorbeeldprojector', suivi: 'unite', unites: '01, 02', bareme_manque: '450,00' },
  ],
  preparer: (user) => ({ user, index: O.indexLieux(user.entiteId), articles: new Map(getDb().prepare('SELECT id, code, is_active FROM materiel_articles WHERE entite_id = ?').all(user.entiteId).map((a) => [a.code.toLowerCase(), a])) }),
  traiter(ctx, v) {
    const x = ctx.articles.get(v.code.toLowerCase());
    if (x) return { etat: 'present', id: x.id, code: x.code, actif: x.is_active };
    const { suivi, unites, lieu_stockage: stockage, bareme_manque: manque, bareme_degat: degat, ...reste } = v;
    const numeros = O.separer(unites);
    if (new Set(numeros.map((n) => n.toLowerCase())).size !== numeros.length) throw refus('IMPORT_UNITE_DOUBLE', 'Un numéro d’unité est écrit deux fois.', 'Een nummer van een eenheid staat er twee keer.');
    const a = ctx.enregistrer(S.materielCreate, sansVide({
      ...reste, suivi: suivi || (numeros.length ? 'unite' : 'quantite'), ...(numeros.length && { unites: numeros }),
      lieu_stockage_id: stockage ? O.trouverLieu(ctx.index, stockage).id : undefined, bareme_manque_cents: euros(manque), bareme_degat_cents: euros(degat),
    }), (d) => materiel.create(ctx.user, d, ctx.canal));
    ctx.articles.set(a.code.toLowerCase(), { id: a.id, code: a.code, is_active: 1 });
    return { etat: 'cree', id: a.id, code: a.code, avis: [] };
  },
};

module.exports = { salles: salleType, materiel: materielType };
