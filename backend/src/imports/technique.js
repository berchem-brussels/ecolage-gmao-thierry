/**
 * Listes importables du service technique (0.38.0, étape 32, point 2 ; IMP-01) : prestataires, compteurs, relevés, contrôles
 * périodiques, plans préventifs. Voir types.js.
 */
const { getDb } = require('../database');
const S = require('../schemas');
const O = require('./outils');

const { texte, dit, refus, normaliser, sansVide } = O;

/* ---------- Prestataires ---------- */

const prestataireType = {
  code: 'prestataires', permission: 'prestataires:gerer', module: null, ecran: '/equipes?onglet=prestataires', nomme: 'nom', doublon: dit('prestataire', 'aannemer'),
  titre: dit('Prestataires externes', 'Externe aannemers'), fichier: dit('modele-prestataires', 'model-aannemers'),
  champs: {
    nom: { ...texte('Nom', 'Naam', ['prestataire', 'societe', 'entreprise', 'fournisseur', 'raison sociale', 'dienstverlener', 'firma', 'bedrijf', 'leverancier']), requis: true, max: 150 },
    numero_entreprise: { ...texte('Numéro d’entreprise', 'Ondernemingsnummer', ['bce', 'kbo', 'numero bce', 'tva', 'btw', 'n tva', 'numero de tva']), max: 20, aide: dit('Dix chiffres, avec ou sans « BE ».', 'Tien cijfers, met of zonder « BE ».') },
    langue: { type: 'choix', titre: dit('Langue', 'Taal'), mots: ['langue de contact'], valeurs: [{ code: 'fr', fr: 'Français', nl: 'Frans', mots: ['f'] }, { code: 'nl', fr: 'Néerlandais', nl: 'Nederlands', mots: ['n'] }] },
    corps_metier: { type: 'listes', liste: 'corps_metier', titre: dit('Corps de métier', 'Vakgebieden'), mots: ['metier', 'metiers', 'specialite', 'vakgebied', 'activite'] },
    contact_nom: { ...texte('Personne de contact', 'Contactpersoon', ['contact', 'nom du contact']), max: 100 },
    telephone: { ...texte('Téléphone', 'Telefoon', ['tel', 'gsm', 'telephone', 'telefoonnummer']), max: 30 },
    courriel: { ...texte('Courriel', 'E-mail', ['email', 'mail', 'adresse mail', 'e mail']), max: 254 },
    adresse: { ...texte('Adresse', 'Adres', ['rue', 'straat']), max: 200 },
    code_postal: { ...texte('Code postal', 'Postcode', ['cp']), max: 10 },
    commune: { ...texte('Commune', 'Gemeente', ['ville', 'localite', 'stad']), max: 100 },
    reference_marche: { ...texte('Référence du marché', 'Referentie van de opdracht', ['marche', 'contrat', 'opdracht', 'reference marche']), max: 100 },
  },
  exemples: [{ nom: 'Société exemple', numero_entreprise: '0123.456.749', langue: 'fr', contact_nom: 'Prénom Nom', telephone: '02 000 00 00', courriel: 'contact@exemple.be' }],
  preparer: (user) => ({ user, prestataires: O.indexPrestataires(user.entiteId) }),
  traiter(ctx, v) {
    const numero = v.numero_entreprise && v.numero_entreprise.replace(/^\s*be\s*/i, '');
    const parNumero = numero && (ctx.prestataires.get(`e:${O.chiffres(numero)}`) || [])[0];
    // Même nom : c'est lui, sauf si les deux ont un numéro et qu'il diffère.
    const parNom = (ctx.prestataires.get(`n:${normaliser(v.nom)}`) || []).find((p) => !numero || !p.numero_entreprise);
    const x = parNumero || parNom;
    if (x) {
      const avis = numero && !x.numero_entreprise ? [dit('Déjà là sans numéro d’entreprise : ajoutez-le sur sa fiche.', 'Bestaat al zonder ondernemingsnummer: voeg het toe op de fiche.')] : [];
      return { etat: 'present', id: x.id, code: x.numero_entreprise, actif: x.is_active, avis };
    }
    const p = ctx.enregistrer(S.prestataireCreate, sansVide({ ...v, numero_entreprise: numero || undefined }), (d) => require('../services/prestataires').create(ctx.user, d, ctx.canal));
    const e = { id: p.id, nom: p.nom, numero_entreprise: p.numero_entreprise, is_active: 1 };
    for (const k of [`n:${normaliser(p.nom)}`, ...(p.numero_entreprise ? [`e:${O.chiffres(p.numero_entreprise)}`] : [])]) ctx.prestataires.set(k, [...(ctx.prestataires.get(k) || []), e]);
    return { etat: 'cree', id: p.id, code: p.numero_entreprise, avis: [] };
  },
};

/* ---------- Compteurs ---------- */

const compteurType = {
  code: 'compteurs', permission: 'compteurs:gerer', module: 'compteurs', ecran: '/compteurs', doublon: dit('compteur', 'meter'),
  titre: dit('Compteurs', 'Meters'), fichier: dit('modele-compteurs', 'model-meters'),
  champs: {
    type: { type: 'choix', requis: true, titre: dit('Type', 'Soort'), mots: ['energie', 'type de compteur', 'fluide', 'soort meter'], valeurs: [
      { code: 'electricite', fr: 'Électricité', nl: 'Elektriciteit', mots: ['elec', 'elektrisch'] }, { code: 'gaz', fr: 'Gaz', nl: 'Gas', mots: ['gaz naturel', 'aardgas'] }, { code: 'mazout', fr: 'Mazout', nl: 'Stookolie', mots: ['fioul'] },
      { code: 'eau', fr: 'Eau', nl: 'Water', mots: [] }, { code: 'heures', fr: 'Heures de marche', nl: 'Draaiuren', mots: ['heures', 'uren'] }] },
    unite: { type: 'choix', titre: dit('Unité', 'Eenheid'), mots: ['unites'], aide: dit('Vide : kWh pour l’électricité, m³ pour le gaz et l’eau, L pour le mazout, h pour les heures.', 'Leeg: kWh voor elektriciteit, m³ voor gas en water, L voor stookolie, h voor draaiuren.'), valeurs: [
      { code: 'kWh', fr: 'kWh', nl: 'kWh', mots: [] }, { code: 'MWh', fr: 'MWh', nl: 'MWh', mots: [] }, { code: 'm³', fr: 'm³', nl: 'm³', mots: ['m3'] }, { code: 'L', fr: 'L', nl: 'L', mots: ['litre', 'litres', 'liter'] }, { code: 'h', fr: 'h', nl: 'h', mots: ['heure', 'heures', 'uur', 'uren'] }] },
    nom_fr: { ...texte('Nom en français', 'Naam in het Frans', ['nom', 'nom fr', 'compteur', 'libelle', 'designation', 'naam fr']), requis: true, max: 200 },
    nom_nl: { ...texte('Nom en néerlandais', 'Naam in het Nederlands', ['nom nl', 'naam', 'naam nl', 'meter', 'libelle nl', 'benaming', 'omschrijving']), max: 200 },
    ...O.CHAMPS_CIBLE,
    ean: { ...texte('Code EAN', 'EAN-code', ['ean', 'numero ean']), max: 30, aide: dit('18 chiffres. Dans Excel, mettez la colonne au format Texte : sinon les derniers chiffres se perdent.', '18 cijfers. Zet de kolom in Excel in tekstformaat: anders gaan de laatste cijfers verloren.') },
    numero_serie: { ...texte('Numéro du compteur', 'Meternummer', ['numero de serie', 'n de serie', 'serienummer', 'n compteur', 'no compteur']), max: 100 },
    principal: { type: 'choix', valeurs: O.OUI_NON, titre: dit('Compte dans la consommation du bâtiment', 'Telt mee in het verbruik van het gebouw'), mots: ['principal', 'compteur principal', 'hoofdmeter'], aide: dit('Non pour un sous-compteur. Vide : oui pour un lieu, non pour un équipement.', 'Nee voor een tussenmeter. Leeg: ja voor een plaats, nee voor een uitrusting.') },
    emplacement: { ...texte('Où le trouver', 'Waar te vinden', ['emplacement', 'endroit', 'locatie meter', 'ligging']), max: 300 },
  },
  exemples: [{ type: 'electricite', unite: 'kWh', nom_fr: 'Compteur général exemple', nom_nl: 'Voorbeeld hoofdmeter', lieu: 'EX-B1', principal: 'oui', emplacement: 'Cave, à gauche' }],
  preparer: (user) => ({
    user, index: O.indexLieux(user.entiteId), equipements: O.indexEquipements(user.entiteId),
    compteurs: getDb().prepare('SELECT id, reference, type, lieu_id, equipement_id, nom_fr, nom_nl, ean, is_active FROM compteurs WHERE entite_id = ? ORDER BY is_active DESC, id').all(user.entiteId),
  }),
  traiter(ctx, v) {
    const cible = O.cibleDe(ctx, v);
    const ean = v.ean ? v.ean.replace(/[\s.]/g, '') : null;
    const x = (ean && ctx.compteurs.find((c) => c.ean === ean)) || ctx.compteurs.find((c) => c.type === v.type && O.memeCible(c, cible) && (!ean || !c.ean)
      && [c.nom_fr, c.nom_nl].map(normaliser).includes(normaliser(v.nom_fr)));
    if (x) {
      return { etat: 'present', id: x.id, code: x.reference, actif: x.is_active, avis: ean && !x.ean ? [dit('Déjà là sans code EAN : ajoutez-le sur sa fiche.', 'Bestaat al zonder EAN-code: voeg die toe op de fiche.')] : [] };
    }
    const { lieu, equipement, ...reste } = v;
    const habituelle = { electricite: 'kWh', gaz: 'm³', mazout: 'L', eau: 'm³', heures: 'h' }[v.type];
    const c = ctx.enregistrer(S.compteurCreate, sansVide({ ...reste, unite: v.unite || habituelle, principal: O.ouiNon(v.principal), ...cible }), (d) => require('../services/compteurs').create(ctx.user, d, ctx.canal));
    ctx.compteurs.push({ id: c.id, reference: c.reference, type: c.type, lieu_id: c.lieu_id, equipement_id: c.equipement_id ?? null, nom_fr: c.nom_fr, nom_nl: c.nom_nl, ean: c.ean, is_active: 1 });
    return { etat: 'cree', id: c.id, code: c.reference, avis: [] };
  },
};

/* ---------- Relevés ---------- */

const releveType = {
  code: 'releves', permission: 'compteurs:gerer', module: 'compteurs', ecran: '/compteurs', nomme: 'compteur', doublon: dit('compteur et même jour', 'meter en zelfde dag'), champSchema: { date_releve: 'date' },
  titre: dit('Relevés de compteurs', 'Meterstanden'), fichier: dit('modele-releves', 'model-meterstanden'),
  champs: {
    compteur: { ...texte('Compteur', 'Meter', ['reference', 'reference compteur', 'ean', 'code ean', 'numero du compteur', 'numero de serie', 'nom', 'naam', 'meternummer']), requis: true, max: 200, aide: dit('Sa référence (CP-0001), son code EAN, son numéro ou son nom.', 'Zijn referentie (CP-0001), EAN-code, nummer of naam.') },
    date: { type: 'date', requis: true, titre: dit('Date du relevé', 'Datum van de opname'), mots: ['date', 'datum', 'jour', 'dag'] },
    valeur: { type: 'nombre', requis: true, titre: dit('Index', 'Stand'), mots: ['valeur', 'releve', 'meterstand', 'index compteur', 'waarde'] },
    confirme: { type: 'choix', valeurs: O.OUI_NON, titre: dit('Index vérifié', 'Stand nagekeken'), mots: ['confirme', 'verifie', 'bevestigd'], aide: dit('Oui : accepte une consommation bien plus forte que d’habitude.', 'Ja: aanvaardt een verbruik dat veel hoger ligt dan gewoonlijk.') },
    commentaire: { ...texte('Commentaire', 'Opmerking', ['remarque', 'commentaires', 'opmerkingen']), max: 500 },
  },
  exemples: [{ compteur: 'CP-0001', date: '31/12/2025', valeur: '12345,6' }],
  preparer: (user) => ({ user, compteurs: O.indexCompteurs(user.entiteId) }),
  // Du plus ancien au plus récent, quel que soit l'ordre du fichier : chaque index se compare au précédent.
  ordre: (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0),
  traiter(ctx, v) {
    const c = O.trouverCompteur(ctx.compteurs, v.compteur);
    const memes = getDb().prepare('SELECT id, valeur, valeur_fin, annule FROM compteur_releves WHERE compteur_id = ? AND date_releve = ? ORDER BY annule, id').all(c.id, v.date);
    const egal = (r) => [r.valeur, r.valeur_fin].some((x) => x !== null && Math.abs(x - v.valeur) < 0.0005);
    const x = memes.find((r) => !r.annule);
    if (x && egal(x)) return { etat: 'present', id: x.id, code: c.reference, actif: 1 };
    if (x) throw refus('IMPORT_AUTRE_INDEX', `Un autre index est déjà noté ce jour-là pour ${c.reference} (${String(x.valeur).replace('.', ',')}) : il reste tel quel.`, `Voor ${c.reference} is die dag al een andere stand genoteerd (${String(x.valeur).replace('.', ',')}): die blijft zoals ze is.`);
    const annule = memes.find(egal);
    if (annule) return { etat: 'present', id: annule.id, code: c.reference, actif: 1, avis: [dit('Ce relevé a été annulé dans l’application : il le reste.', 'Deze opname is geannuleerd in de toepassing: dat blijft zo.')] };
    const r = ctx.enregistrer(S.compteurReleve, sansVide({ valeur: v.valeur, date_releve: v.date, commentaire: v.commentaire, confirme: v.confirme === 'oui' ? 1 : undefined }), (d) => require('../services/compteurs').relever(ctx.user, c.id, d, ctx.canal));
    return { etat: 'cree', id: r.releve_id, code: c.reference, avis: r.fiches.map((f) => dit(`Le seuil du plan ${f.plan} est atteint : une fiche préventive est créée.`, `De drempel van plan ${f.plan} is bereikt: er wordt een preventieve fiche aangemaakt.`)) };
  },
};

/* ---------- Contrôles périodiques ---------- */

const controleType = {
  code: 'controles', permission: 'controles:gerer', module: 'controles', ecran: '/controles', nomme: 'type_controle', doublon: dit('contrôle au même endroit', 'keuring op dezelfde plek'),
  champSchema: { type_id: 'type_controle', prestataire_id: 'prestataire' },
  titre: dit('Contrôles périodiques', 'Periodieke keuringen'), fichier: dit('modele-controles', 'model-keuringen'),
  champs: {
    type_controle: { ...texte('Type de contrôle', 'Soort keuring', ['controle', 'type', 'keuring', 'soort', 'code']), requis: true, max: 200, aide: dit('Le code ou le nom d’un type de l’écran « Types de contrôle ».', 'De code of de naam van een soort uit het scherm « Soorten keuringen ».') },
    ...O.CHAMPS_CIBLE,
    prochaine_echeance: { type: 'date', requis: true, titre: dit('Prochaine échéance', 'Volgende vervaldag'), mots: ['echeance', 'prochain controle', 'a faire avant', 'vervaldag', 'volgende keuring'] },
    prestataire: { ...texte('Organisme (nom ou numéro d’entreprise)', 'Instelling (naam of ondernemingsnummer)', ['organisme', 'prestataire', 'instelling', 'dienstverlener', 'organisme de controle']), max: 150, aide: dit('Un prestataire déjà dans l’application.', 'Een aannemer die al in de toepassing staat.') },
  },
  exemples: [{ type_controle: 'Code ou nom du type', lieu: 'EX-B1', prochaine_echeance: '30/06/2027' }],
  preparer: (user) => ({
    user, index: O.indexLieux(user.entiteId), equipements: O.indexEquipements(user.entiteId), prestataires: O.indexPrestataires(user.entiteId),
    types: O.indexPar(getDb().prepare('SELECT id, code, libelle_fr, libelle_nl, is_active FROM types_controle WHERE entite_id = ?').all(user.entiteId), (t) => [`c:${t.code.toLowerCase()}`, `n:${normaliser(t.libelle_fr)}`, `n:${normaliser(t.libelle_nl)}`]),
  }),
  traiter(ctx, v) {
    const s = v.type_controle;
    const type = O.unSeul(ctx.types.get(`c:${s.toLowerCase()}`) || ctx.types.get(`n:${normaliser(s)}`), s, dit('Type de contrôle', 'Soort keuring'), (t) => t.code);
    const cible = O.cibleDe(ctx, v);
    const x = getDb().prepare('SELECT id, reference, lieu_id, equipement_id, is_active FROM controles WHERE entite_id = ? AND type_id = ? ORDER BY is_active DESC, id DESC').all(ctx.user.entiteId, type.id).find((c) => O.memeCible(c, cible));
    if (x) return { etat: 'present', id: x.id, code: x.reference, actif: x.is_active };
    const c = ctx.enregistrer(S.controleCreate, sansVide({ type_id: type.id, ...cible, prochaine_echeance: v.prochaine_echeance, prestataire_id: v.prestataire ? O.trouverPrestataire(ctx.prestataires, v.prestataire).id : undefined }),
      (d) => require('../services/controles').create(ctx.user, d, ctx.canal));
    return { etat: 'cree', id: c.id, code: c.reference, avis: [] };
  },
};

/* ---------- Plans préventifs ---------- */

/** Catégories de demande, par code, par nom, ou par « Domaine > Nature » ; un nom présent dans deux domaines demande le domaine. */
function indexCategories(entiteId) {
  const rows = getDb().prepare(`SELECT c.id, c.code, c.libelle_fr, c.libelle_nl, c.is_active, p.code AS p_code, p.libelle_fr AS p_fr, p.libelle_nl AS p_nl
    FROM categories c LEFT JOIN categories p ON p.id = c.parent_id WHERE c.entite_id = ?`).all(entiteId);
  return O.indexPar(rows, (c) => {
    const noms = [c.libelle_fr, c.libelle_nl].map(normaliser);
    const parents = c.p_code ? [c.p_code, c.p_fr, c.p_nl].map(normaliser) : [];
    return [`c:${c.code.toLowerCase()}`, ...noms.map((n) => `n:${n}`), ...parents.flatMap((p) => [normaliser(c.code), ...noms].map((n) => `p:${p}>${n}`))];
  });
}
function trouverCategorie(index, s) {
  const m = O.morceaux(s);
  const trouves = m.length > 1 ? index.get(`p:${normaliser(m[m.length - 2])}>${normaliser(m[m.length - 1])}`) : index.get(`c:${s.toLowerCase()}`) || index.get(`n:${normaliser(s)}`);
  return O.unSeul(trouves, s, dit('Catégorie', 'Categorie'), (c) => (c.p_fr ? `${c.p_fr} > ${c.libelle_fr}` : c.libelle_fr));
}

const planType = {
  code: 'plans_preventifs', permission: 'preventif:gerer', module: 'preventif', ecran: '/preventif', nomme: 'titre', doublon: dit('plan au même endroit', 'plan op dezelfde plek'),
  champSchema: { categorie_id: 'categorie', corps_metier_id: 'corps_metier', prestataire_id: 'prestataire' },
  titre: dit('Plans préventifs', 'Preventieve plannen'), fichier: dit('modele-plans-preventifs', 'model-preventieve-plannen'),
  champs: {
    titre: { ...texte('Travail à faire', 'Uit te voeren werk', ['titre', 'plan', 'travail', 'intervention', 'titel', 'werk', 'entretien', 'onderhoud']), requis: true, max: 200 },
    ...O.CHAMPS_CIBLE,
    categorie: { ...texte('Catégorie de demande', 'Categorie van aanvraag', ['categorie', 'nature', 'domaine']), requis: true, max: 420, aide: dit('Son nom, ou « Domaine > Nature ».', 'De naam, of « Domein > Aard ».') },
    frequence_nombre: { type: 'nombre', requis: true, titre: dit('Tous les (nombre)', 'Om de (aantal)'), mots: ['frequence', 'frequentie', 'tous les', 'periodicite', 'nombre'] },
    frequence_unite: { type: 'choix', requis: true, titre: dit('Période', 'Periode'), mots: ['unite', 'unite de frequence', 'eenheid'], valeurs: [
      { code: 'jour', fr: 'Jour', nl: 'Dag', mots: ['jours', 'dagen'] }, { code: 'semaine', fr: 'Semaine', nl: 'Week', mots: ['semaines', 'weken'] }, { code: 'mois', fr: 'Mois', nl: 'Maand', mots: ['maanden'] }, { code: 'annee', fr: 'Année', nl: 'Jaar', mots: ['annees', 'an', 'ans', 'jaren'] }] },
    prochaine_echeance: { type: 'date', requis: true, titre: dit('Prochaine échéance', 'Volgende vervaldag'), mots: ['echeance', 'prochaine date', 'vervaldag', 'date', 'datum'], aide: dit('Aujourd’hui ou plus tard.', 'Vandaag of later.') },
    corps_metier: { type: 'liste', liste: 'corps_metier', titre: dit('Corps de métier', 'Vakgebied'), mots: ['metier', 'vak'], aide: dit('Un corps de métier ou un prestataire, l’un des deux.', 'Een vakgebied of een aannemer, een van beide.') },
    prestataire: { ...texte('Prestataire (nom ou numéro d’entreprise)', 'Aannemer (naam of ondernemingsnummer)', ['prestataire', 'dienstverlener', 'societe', 'firma', 'entreprise']), max: 150 },
    priorite: { type: 'choix', titre: dit('Priorité', 'Prioriteit'), mots: ['urgence'], valeurs: ['P1', 'P2', 'P3', 'P4'].map((p) => ({ code: p, fr: p, nl: p, mots: [p.slice(1)] })) },
    duree_estimee_min: { type: 'nombre', titre: dit('Durée estimée (minutes)', 'Geschatte duur (minuten)'), mots: ['duree', 'duree estimee', 'duur'] },
    delai_generation_jours: { type: 'nombre', titre: dit('Créer la fiche combien de jours avant', 'Fiche hoeveel dagen vooraf aanmaken'), mots: ['delai', 'jours avant', 'dagen vooraf'] },
    base_calcul: { type: 'choix', titre: dit('Échéance suivante comptée depuis', 'Volgende vervaldag geteld vanaf'), mots: ['base de calcul', 'base'], valeurs: [
      { code: 'prevue', fr: 'La date prévue', nl: 'De geplande datum', mots: ['prevue', 'gepland'] }, { code: 'realisation', fr: 'La date de réalisation', nl: 'De datum van uitvoering', mots: ['realisation', 'uitvoering'] }] },
    consignes: { ...texte('Consignes', 'Instructies', ['description', 'instructions', 'beschrijving']), max: 2000 },
    points: { ...texte('Points à cocher', 'Af te vinken punten', ['points', 'points de controle', 'checklist', 'controlepunten']), max: 5000, aide: dit('Séparés par un point-virgule ou un retour à la ligne. Les points à mesurer s’ajoutent à l’écran.', 'Gescheiden door een puntkomma of een nieuwe regel. Te meten punten voegt u op het scherm toe.') },
    compteur: { ...texte('Compteur d’heures', 'Urenmeter', ['compteur', 'meter']), max: 200, aide: dit('Seulement pour un plan qui suit les heures de marche.', 'Enkel voor een plan dat de draaiuren volgt.') },
    seuil_pas: { type: 'nombre', titre: dit('Toutes les … heures', 'Om de … uren'), mots: ['heures', 'uren', 'seuil', 'drempel'] },
    prochain_seuil: { type: 'nombre', titre: dit('Prochain seuil (heures)', 'Volgende drempel (uren)'), mots: ['prochain seuil', 'volgende drempel'] },
  },
  exemples: [{ titre: 'Entretien annuel exemple', equipement: 'EX-CH-01', categorie: 'Nom de la catégorie', frequence_nombre: '1', frequence_unite: 'annee', prochaine_echeance: '15/09/2027', corps_metier: 'chauffage', points: 'Nettoyer le filtre ; Vérifier la pression' }],
  preparer: (user) => ({
    user, index: O.indexLieux(user.entiteId), equipements: O.indexEquipements(user.entiteId), prestataires: O.indexPrestataires(user.entiteId), compteurs: O.indexCompteurs(user.entiteId), categories: indexCategories(user.entiteId),
  }),
  traiter(ctx, v) {
    const cible = O.cibleDe(ctx, v);
    const x = getDb().prepare("SELECT id, reference, titre, lieu_id, equipement_id, etat FROM plans_preventifs WHERE entite_id = ? ORDER BY etat = 'actif' DESC, id DESC").all(ctx.user.entiteId)
      .find((p) => O.memeCible(p, cible) && normaliser(p.titre) === normaliser(v.titre));
    if (x) return { etat: 'present', id: x.id, code: x.reference, actif: x.etat === 'actif' ? 1 : 0 };
    const { lieu, equipement, categorie, corps_metier: corps, prestataire, points, compteur, seuil_pas: pas, prochain_seuil: seuil, ...reste } = v;
    if (!compteur && (pas !== undefined || seuil !== undefined)) throw refus('IMPORT_SANS_COMPTEUR', 'Un seuil d’heures demande un compteur d’heures (colonne « Compteur d’heures »).', 'Een drempel in uren vraagt een urenmeter (kolom « Urenmeter »).');
    const p = ctx.enregistrer(S.planPreventifCreate, sansVide({
      ...reste, ...cible, categorie_id: trouverCategorie(ctx.categories, categorie).id, corps_metier_id: corps, prestataire_id: prestataire ? O.trouverPrestataire(ctx.prestataires, prestataire).id : undefined,
      ...(points && { points: points.split(/[;\r\n]+/).map((l) => l.trim()).filter(Boolean).map((libelle) => ({ libelle, type: 'case' })) }),
      ...(compteur && { declencheur: 'compteur', compteur_id: O.trouverCompteur(ctx.compteurs, compteur).id, seuil_pas: pas, prochain_seuil: seuil }),
    }), (d) => require('../services/preventif').create(ctx.user, d, ctx.canal));
    return { etat: 'cree', id: p.id, code: p.reference, avis: [] };
  },
};

module.exports = { prestataires: prestataireType, compteurs: compteurType, releves: releveType, controles: controleType, plans_preventifs: planType };
