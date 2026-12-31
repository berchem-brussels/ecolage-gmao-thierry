/**
 * Listes que l'application sait importer (0.38.0, étape 32 ; IMP-01, IMP-02). Les lieux et les équipements sont ici ; les salles et le matériel
 * dans reservations.js, le service technique dans technique.js, l'organisation dans organisation.js, les outils communs dans outils.js.
 * Chaque liste dit : le droit et le module de son écran, ses champs (titres FR et NL, mots reconnus dans un en-tête, type), et
 * comment une ligne se rattache et s'enregistre. L'écriture passe toujours par le service de l'écran (lieux.create…) : mêmes
 * règles, même journal ; aucune ligne ne s'écrit en SQL ici.
 *
 * Champs : type texte, nombre, date, choix (valeurs fixes), liste (liste de valeurs de l'entité) ou listes (plusieurs valeurs). `requis` : colonne sans
 * laquelle rien ne s'importe (une valeur « si la case est vide » suffit).
 * preparer(user) → contexte tenu à jour ligne après ligne ; attend(ctx, v, enAttente) → vrai si la ligne dépend d'une autre pas
 * encore traitée (facultatif) ; ordre(a, b) → ordre de traitement (facultatif) ; traiter(ctx, v) → { etat: 'present' } ou { etat: 'cree' }, ou AppError.
 * Facultatifs : nomme (champ montré comme nom dans le rapport), doublon (ce qui fait d'une ligne le double d'une autre), admin (liste
 * de l'administrateur, sans rôle dans l'entité), rattache (l'import complète des fiches au lieu d'en créer), champSchema
 * (clé du schéma de création → champ de l'import, pour nommer la colonne fautive).
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const S = require('../schemas');
const lieux = require('../services/lieux');
const equipements = require('../services/equipements');

const { normaliser, texte, dit, refus, indexLieux, trouverLieu, morceaux } = require('./outils');

const LIEUX_MAX = 5000;

/* ---------- Lieux ---------- */

const NATURES = [
  { code: 'site', fr: 'Site', nl: 'Site', mots: ['terrain', 'domaine'] },
  { code: 'batiment', fr: 'Bâtiment', nl: 'Gebouw', mots: ['immeuble', 'building'] },
  { code: 'niveau', fr: 'Niveau', nl: 'Verdieping', mots: ['etage', 'niveau etage', 'floor'] },
  { code: 'local', fr: 'Local', nl: 'Lokaal', mots: ['piece', 'salle', 'room', 'ruimte'] },
];
const STATUTS_LIEU = [
  { code: 'en_service', fr: 'En service', nl: 'In gebruik', mots: ['actif', 'actief'] },
  { code: 'hors_service', fr: 'Hors service', nl: 'Buiten gebruik', mots: [] },
  { code: 'cede', fr: 'Cédé', nl: 'Afgestaan', mots: ['vendu', 'verkocht'] },
];
const LETTRE = { site: 'S', batiment: 'B', niveau: 'N', local: 'L' };

/** Code donné à un lieu qui n'en a pas : code du parent, lettre de la nature et premier numéro libre (« AC-B1-L07 »). */
function codeLibre(ctx, nature, parent) {
  const debut = parent ? `${parent.code}-${LETTRE[nature]}` : LETTRE[nature];
  const cle = debut.toLowerCase();
  for (let n = ctx.numeros.get(cle) || 1; n < 10000; n += 1) {
    const code = `${debut}${String(n).padStart(2, '0')}`;
    if (ctx.index.parCode.has(code.toLowerCase()) || ctx.codesDuFichier.has(code.toLowerCase())) continue;
    ctx.numeros.set(cle, n + 1);
    if (code.length > 30) throw refus('IMPORT_CODE_LONG', 'Le code calculé dépasse 30 caractères : donnez un code à cette ligne.', 'De berekende code is langer dan 30 tekens: geef deze regel een code.');
    return code;
  }
  throw new AppError(500, 'INTERNAL');
}

const lieuType = {
  code: 'lieux', permission: 'lieux:gerer', module: 'patrimoine', ecran: '/patrimoine',
  titre: dit('Lieux (sites, bâtiments, niveaux, locaux)', 'Plaatsen (sites, gebouwen, verdiepingen, lokalen)'),
  fichier: dit('modele-lieux', 'model-plaatsen'),
  champs: {
    nature: { type: 'choix', valeurs: NATURES, requis: true, titre: dit('Nature', 'Aard'), mots: ['nature du lieu', 'soort lieu', 'niveau de lieu'] },
    code: { ...texte('Code', 'Code', ['code lieu', 'code court', 'reference', 'referentie', 'id', 'numero']), max: 30, aide: dit('Vide : l’application en donne un.', 'Leeg: de toepassing geeft er een.') },
    nom_fr: { ...texte('Nom en français', 'Naam in het Frans', ['nom', 'nom fr', 'libelle', 'libelle fr', 'denomination', 'designation', 'lieu', 'naam fr', 'omschrijving fr']), requis: true, max: 200 },
    nom_nl: { ...texte('Nom en néerlandais', 'Naam in het Nederlands', ['nom nl', 'naam', 'naam nl', 'libelle nl', 'benaming', 'omschrijving', 'omschrijving nl']), max: 200 },
    dans: { ...texte('Dans (code ou nom du lieu parent)', 'In (code of naam van de bovenliggende plaats)', ['dans', 'in', 'parent', 'lieu parent', 'code parent', 'batiment', 'gebouw', 'site', 'bovenliggend']), max: 500, aide: dit('Vide pour un site. Un chemin « Bâtiment > Niveau » est admis.', 'Leeg voor een site. Een pad « Gebouw > Verdieping » mag.') },
    type: { type: 'liste', liste: 'type_lieu', titre: dit('Type de lieu', 'Soort plaats'), mots: ['type', 'soort', 'usage', 'gebruik', 'fonction', 'functie'], aide: dit('Obligatoire pour un local.', 'Verplicht voor een lokaal.') },
    adresse: { ...texte('Adresse', 'Adres', ['rue', 'straat', 'adresse complete']), max: 200 },
    code_postal: { ...texte('Code postal', 'Postcode', ['cp']), max: 10 },
    commune: { ...texte('Commune', 'Gemeente', ['ville', 'localite', 'stad', 'plaatsnaam']), max: 100 },
    surface_m2: { type: 'nombre', titre: dit('Surface (m²)', 'Oppervlakte (m²)'), mots: ['surface', 'superficie', 'm2', 'oppervlakte'] },
    statut: { type: 'choix', valeurs: STATUTS_LIEU, titre: dit('Statut', 'Status'), mots: ['etat', 'staat'] },
    acces: { ...texte('Accès et clé', 'Toegang en sleutel', ['acces', 'cle', 'toegang', 'sleutel']), max: 500 },
  },
  exemples: [
    { nature: 'site', code: 'EX-S1', nom_fr: 'Site exemple', nom_nl: 'Voorbeeldsite', adresse: 'Rue de l’Exemple 1', code_postal: '1000', commune: 'Bruxelles' },
    { nature: 'batiment', code: 'EX-B1', nom_fr: 'Bâtiment exemple', nom_nl: 'Voorbeeldgebouw', dans: 'EX-S1' },
    { nature: 'niveau', code: 'EX-B1-R0', nom_fr: 'Rez-de-chaussée', nom_nl: 'Gelijkvloers', dans: 'EX-B1' },
    { nature: 'local', nom_fr: 'Bureau 12', nom_nl: 'Kantoor 12', dans: 'EX-B1-R0', type: 'bureau', surface_m2: '18,5' },
  ],
  preparer: (user, lignes) => ({
    user, index: indexLieux(user.entiteId), numeros: new Map(),
    codesDuFichier: new Set(lignes.map((l) => (l.v.code || '').toLowerCase()).filter(Boolean)),
  }),
  parent: (v) => v.dans,
  /** Une ligne attend celle qui crée son parent, dans n'importe quel ordre du fichier. */
  attend(ctx, v, enAttente) {
    if (!v.dans || v.nature === 'site') return false;
    const m = morceaux(v.dans);
    const dernier = (m[m.length - 1] || '').toLowerCase();
    if (ctx.index.parCode.has(dernier)) return false;
    if (enAttente.codes.has(dernier)) return true;
    if (ctx.codesDuFichier.has(dernier)) return false;
    return (enAttente.noms.get(normaliser(dernier)) || 0) > (normaliser(dernier) === normaliser(v.nom_fr) || normaliser(dernier) === normaliser(v.nom_nl) ? 1 : 0);
  },
  traiter(ctx, v) {
    const { index } = ctx;
    const admis = lieux.PARENTS[v.nature];
    if (v.code && index.parCode.has(v.code.toLowerCase())) {
      const x = index.parCode.get(v.code.toLowerCase());
      if (x.nature !== v.nature) throw refus('IMPORT_AUTRE_NATURE', `Le code ${x.code} est déjà celui d'un autre lieu : ${x.nom_fr}.`, `De code ${x.code} is al die van een andere plaats: ${x.nom_nl}.`);
      return { etat: 'present', id: x.id, code: x.code, actif: x.is_active };
    }
    if (!admis.length && v.dans) throw refus('IMPORT_SITE_PARENT', 'Un site ne se range sous aucun lieu : videz la colonne « Dans ».', 'Een site komt onder geen enkele plaats: maak de kolom « In » leeg.');
    if (admis.length && !v.dans) throw refus('IMPORT_SANS_PARENT', 'Dites dans quel lieu il se trouve (colonne « Dans »).', 'Zeg in welke plaats het zich bevindt (kolom « In »).');
    const parent = admis.length ? trouverLieu(index, v.dans, admis) : null;
    const memes = (index.parNom.get(normaliser(v.nom_fr)) || []).filter((l) => l.nature === v.nature && l.parent_id === (parent ? parent.id : null));
    // Sans code, le nom sous le même parent tient lieu de clé : rejouer le fichier ne crée rien (IMP-02).
    if (!v.code && memes.length) return { etat: 'present', id: memes[0].id, code: memes[0].code, actif: memes[0].is_active, sans_code: true };
    if (index.parId.size >= LIEUX_MAX) throw refus('IMPORT_LIEUX_MAX', `L'entité a déjà ${LIEUX_MAX} lieux, le maximum de l'écran Patrimoine.`, `De entiteit heeft al ${LIEUX_MAX} plaatsen, het maximum van het scherm Patrimonium.`);
    const { dans, type, code, ...reste } = v;
    const l = ctx.enregistrer(S.lieuCreate, { ...reste, code: code || codeLibre(ctx, v.nature, parent), ...(parent && { parent_id: parent.id }), ...(type && { type_id: type }) },
      (data) => lieux.create(ctx.user, data, ctx.canal));
    index.ajouter(l);
    const avis = code && memes.length ? [dit(`Un lieu du même nom existe déjà au même endroit (${memes[0].code}).`, `Er bestaat al een plaats met dezelfde naam op dezelfde plek (${memes[0].code}).`)] : [];
    return { etat: 'cree', id: l.id, code: l.code, avis: code ? avis : [dit(`Code donné : ${l.code}.`, `Toegekende code: ${l.code}.`)] };
  },
};

/* ---------- Équipements ---------- */

const equipementType = {
  code: 'equipements', permission: 'lieux:gerer', module: 'patrimoine', ecran: '/equipements',
  titre: dit('Équipements', 'Uitrustingen'), fichier: dit('modele-equipements', 'model-uitrustingen'),
  champs: {
    code: { ...texte('Code', 'Code', ['code equipement', 'reference', 'referentie', 'id', 'numero', 'inventaire', 'numero d inventaire']), requis: true, max: 30 },
    nom_fr: { ...texte('Nom en français', 'Naam in het Frans', ['nom', 'nom fr', 'libelle', 'libelle fr', 'designation', 'denomination', 'equipement', 'naam fr']), requis: true, max: 200 },
    nom_nl: { ...texte('Nom en néerlandais', 'Naam in het Nederlands', ['nom nl', 'naam', 'naam nl', 'libelle nl', 'benaming', 'omschrijving', 'uitrusting']), max: 200 },
    lieu: { ...texte('Lieu (code ou nom)', 'Plaats (code of naam)', ['lieu', 'plaats', 'local', 'lokaal', 'batiment', 'gebouw', 'code lieu', 'emplacement', 'localisation', 'locatie']), max: 500, aide: dit('Inutile pour un sous-équipement : il suit son équipement principal.', 'Niet nodig voor een onderdeel: het volgt zijn hoofduitrusting.') },
    principal: { ...texte('Équipement principal (code)', 'Hoofduitrusting (code)', ['equipement principal', 'parent', 'code parent', 'hoofduitrusting']), max: 30 },
    categorie: { type: 'liste', liste: 'categorie_equipement', titre: dit('Catégorie', 'Categorie'), mots: ['type', 'famille', 'soort', 'familie'] },
    marque: { ...texte('Marque', 'Merk', ['fabricant', 'fabrikant']), max: 100 },
    modele: { ...texte('Modèle', 'Model', []), max: 100 },
    numero_serie: { ...texte('Numéro de série', 'Serienummer', ['n de serie', 'no serie', 'serie', 'serial']), max: 100 },
    mise_en_service: { type: 'date', titre: dit('Mise en service', 'Ingebruikname'), mots: ['date de mise en service', 'installation', 'date installation', 'datum ingebruikname'] },
    garantie_fin: { type: 'date', titre: dit('Fin de garantie', 'Einde garantie'), mots: ['garantie', 'garantie jusqu au', 'waarborg'] },
    fournisseur: { ...texte('Fournisseur', 'Leverancier', ['prestataire', 'aannemer', 'installateur']), max: 150 },
    criticite: { type: 'choix', titre: dit('Criticité', 'Kritikaliteit'), mots: ['importance'], valeurs: [
      { code: 'basse', fr: 'Basse', nl: 'Laag', mots: ['faible'] }, { code: 'moyenne', fr: 'Moyenne', nl: 'Gemiddeld', mots: ['normale'] }, { code: 'haute', fr: 'Haute', nl: 'Hoog', mots: ['elevee', 'critique'] }] },
    statut: { type: 'choix', titre: dit('Statut', 'Status'), mots: ['etat', 'staat'], valeurs: [
      { code: 'en_service', fr: 'En service', nl: 'In gebruik', mots: ['actif', 'actief'] }, { code: 'hors_service', fr: 'Hors service', nl: 'Buiten gebruik', mots: [] }, { code: 'reforme', fr: 'Réformé', nl: 'Afgeschreven', mots: ['afgevoerd'] }] },
  },
  exemples: [
    { code: 'EX-CH-01', nom_fr: 'Chaudière exemple', nom_nl: 'Voorbeeldketel', lieu: 'EX-B1', marque: 'Marque', modele: 'M100', numero_serie: 'SN-001', mise_en_service: '15/09/2021', garantie_fin: '14/09/2026', criticite: 'haute' },
    { code: 'EX-CH-01-BR', nom_fr: 'Brûleur exemple', nom_nl: 'Voorbeeldbrander', principal: 'EX-CH-01' },
  ],
  preparer(user, lignes) {
    const parCode = new Map(getDb().prepare('SELECT id, code, is_active FROM equipements WHERE entite_id = ?').all(user.entiteId).map((e) => [e.code.toLowerCase(), e]));
    const prestataires = new Map(getDb().prepare('SELECT id, nom FROM prestataires WHERE entite_id = ? AND is_active = 1').all(user.entiteId).map((p) => [normaliser(p.nom), p.id]));
    return { user, index: indexLieux(user.entiteId), parCode, prestataires, codesDuFichier: new Set(lignes.map((l) => (l.v.code || '').toLowerCase()).filter(Boolean)) };
  },
  parent: (v) => v.principal,
  attend: (ctx, v, enAttente) => !!v.principal && !ctx.parCode.has(v.principal.toLowerCase()) && enAttente.codes.has(v.principal.toLowerCase()),
  traiter(ctx, v) {
    const x = ctx.parCode.get(v.code.toLowerCase());
    if (x) return { etat: 'present', id: x.id, code: x.code, actif: x.is_active };
    const parent = v.principal ? ctx.parCode.get(v.principal.toLowerCase()) : null;
    if (v.principal && !parent) throw refus('IMPORT_PRINCIPAL_ABSENT', `L'équipement principal « ${v.principal} » n'existe ni dans l'application ni dans le fichier.`, `De hoofduitrusting « ${v.principal} » bestaat noch in de toepassing noch in het bestand.`);
    if (!parent && !v.lieu) throw refus('IMPORT_SANS_LIEU', 'Dites dans quel lieu il se trouve (colonne « Lieu »).', 'Zeg in welke plaats het zich bevindt (kolom « Plaats »).');
    const lieu = v.lieu ? trouverLieu(ctx.index, v.lieu) : null;
    const { principal, lieu: _l, categorie, fournisseur, ...reste } = v;
    const connu = fournisseur ? ctx.prestataires.get(normaliser(fournisseur)) : null;
    const e = ctx.enregistrer(S.equipementCreate, {
      ...reste, ...(parent ? { parent_id: parent.id } : { lieu_id: lieu.id }), ...(categorie && { categorie_id: categorie }),
      ...(connu ? { fournisseur_id: connu } : fournisseur ? { fournisseur_texte: fournisseur } : {}),
    }, (data) => {
      const cree = equipements.create(ctx.user, data, ctx.canal);
      // Un sous-équipement suit son équipement principal : un autre lieu écrit dans le fichier serait perdu sans le dire.
      if (parent && lieu && cree.lieu_id !== lieu.id) throw refus('IMPORT_LIEU_PRINCIPAL', `Le lieu « ${v.lieu} » n'est pas celui de l'équipement principal (${cree.lieu_code}) : corrigez l'un ou l'autre.`, `De plaats « ${v.lieu} » is niet die van de hoofduitrusting (${cree.lieu_code}): verbeter een van beide.`);
      return cree;
    });
    ctx.parCode.set(e.code.toLowerCase(), { id: e.id, code: e.code, is_active: 1 });
    return { etat: 'cree', id: e.id, code: e.code, avis: [] };
  },
};

const TYPES = { lieux: lieuType, equipements: equipementType, ...require('./reservations'), ...require('./technique'), ...require('./organisation') };

module.exports = { TYPES };
