/**
 * Outils communs aux listes importables (0.38.0, étape 32) : descriptions de champs, refus en deux langues, et façons de retrouver ce
 * qu'une cellule désigne (lieu, équipement, compteur, prestataire, personne). Tout se cherche dans l'entité de l'import seulement ;
 * un nom porté par plusieurs éléments est refusé, jamais deviné.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { normaliser } = require('../services/lieux');

const texte = (fr, nl, mots = []) => ({ type: 'texte', titre: { fr, nl }, mots });
const dit = (fr, nl) => ({ fr, nl });
const refus = (code, fr, nl) => new AppError(409, code, undefined, { fr, nl });

/** Tous les lieux de l'entité, cherchables par code et par nom ; un lieu créé s'y ajoute. */
function indexLieux(entiteId) {
  const parId = new Map();
  const parCode = new Map();
  const parNom = new Map();
  const ajouter = (l) => {
    const x = { id: l.id, parent_id: l.parent_id, nature: l.nature, code: l.code, nom_fr: l.nom_fr, nom_nl: l.nom_nl, is_active: l.is_active, nfr: normaliser(l.nom_fr), nnl: normaliser(l.nom_nl) };
    parId.set(x.id, x);
    parCode.set(x.code.toLowerCase(), x);
    for (const n of new Set([x.nfr, x.nnl])) parNom.set(n, [...(parNom.get(n) || []), x]);
  };
  for (const l of getDb().prepare('SELECT id, parent_id, nature, code, nom_fr, nom_nl, is_active FROM lieux WHERE entite_id = ?').all(entiteId)) ajouter(l);
  return { parId, parCode, parNom, ajouter };
}

/** « AC-B1 · Maison communale › Rez-de-chaussée » → ['AC-B1', 'Rez-de-chaussée'] : la forme de nos exports se relit. */
const morceaux = (s) => String(s).split(/\s*[›>]\s*/).map((x) => x.split(' · ')[0].trim()).filter(Boolean);
const designe = (l, m) => l.code.toLowerCase() === m.toLowerCase() || l.nfr === normaliser(m) || l.nnl === normaliser(m);

/** Lieu actif désigné par son code, son nom ou son chemin ; refus clair s'il manque ou s'il y en a plusieurs. */
function trouverLieu(index, dans, natures) {
  const m = morceaux(dans);
  const dernier = m[m.length - 1] || '';
  const exact = index.parCode.get(dernier.toLowerCase());
  const suite = (l) => {
    let i = m.length - 2;
    for (let p = index.parId.get(l.parent_id), k = 0; i >= 0 && p && k < 6; k += 1, p = index.parId.get(p.parent_id)) if (designe(p, m[i])) i -= 1;
    return i < 0;
  };
  const candidats = (exact ? [exact] : index.parNom.get(normaliser(dernier)) || []).filter((l) => suite(l) && (!natures || natures.includes(l.nature)));
  const actifs = candidats.filter((l) => l.is_active);
  if (actifs.length === 1) return actifs[0];
  if (actifs.length > 1) {
    throw refus('IMPORT_LIEU_PLUSIEURS', `Plusieurs lieux s'appellent « ${dernier} » (${actifs.slice(0, 4).map((l) => l.code).join(', ')}) : écrivez le code, ou le chemin « Bâtiment > Niveau ».`,
      `Meerdere plaatsen heten « ${dernier} » (${actifs.slice(0, 4).map((l) => l.code).join(', ')}): schrijf de code, of het pad « Gebouw > Verdieping ».`);
  }
  if (candidats.length) throw refus('IMPORT_LIEU_INACTIF', `Le lieu « ${dernier} » est désactivé.`, `De plaats « ${dernier} » is gedeactiveerd.`);
  if (exact) throw refus('IMPORT_LIEU_NATURE', `« ${dernier} » ne peut pas contenir cette ligne : un bâtiment va sous un site, un niveau sous un bâtiment, un local sous un niveau, un bâtiment ou un site.`, `« ${dernier} » kan deze regel niet bevatten: een gebouw komt onder een site, een verdieping onder een gebouw, een lokaal onder een verdieping, een gebouw of een site.`);
  throw refus('IMPORT_LIEU_ABSENT', `Le lieu « ${dans} » n'existe ni dans l'application ni dans le fichier.`, `De plaats « ${dans} » bestaat noch in de toepassing noch in het bestand.`);
}

const OUI_NON = [{ code: 'oui', fr: 'Oui', nl: 'Ja', mots: ['1', 'x', 'vrai', 'true', 'o', 'y', 'yes', 'j'] }, { code: 'non', fr: 'Non', nl: 'Nee', mots: ['0', 'faux', 'false', 'n', 'no'] }];
const ouiNon = (v) => (v === undefined ? undefined : v === 'oui' ? 1 : 0);
/** Plusieurs valeurs dans une cellule : virgule, point-virgule ou retour à la ligne. */
const separer = (s) => String(s ?? '').split(/[,;\r\n]+/).map((x) => x.trim()).filter(Boolean);
const chiffres = (s) => String(s ?? '').replace(/\D/g, '');
/** Retire les clés sans valeur : une colonne vide laisse la valeur habituelle du service. */
const sansVide = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/** Éléments cherchables par plusieurs clés ; `actif` décide lesquels se choisissent. */
function indexPar(rows, cles) {
  const m = new Map();
  for (const r of rows) for (const k of new Set(cles(r).filter(Boolean))) m.set(k, [...(m.get(k) || []), r]);
  return m;
}
/** Un seul élément actif pour cette clé, sinon un refus qui dit pourquoi. */
function unSeul(trouves, s, quoi, montrer) {
  const actifs = (trouves || []).filter((x) => x.is_active);
  if (actifs.length === 1) return actifs[0];
  if (actifs.length > 1) {
    const l = actifs.slice(0, 4).map(montrer).join(', ');
    throw refus('IMPORT_PLUSIEURS', `${quoi.fr} « ${s} » : plusieurs correspondent (${l}). Soyez plus précis.`, `${quoi.nl} « ${s} »: meerdere komen overeen (${l}). Wees preciezer.`);
  }
  if (trouves && trouves.length) throw refus('IMPORT_INACTIF', `${quoi.fr} « ${s} » : désactivé dans l'application.`, `${quoi.nl} « ${s} »: gedeactiveerd in de toepassing.`);
  throw refus('IMPORT_ABSENT', `${quoi.fr} « ${s} » : introuvable dans l'application.`, `${quoi.nl} « ${s} »: niet gevonden in de toepassing.`);
}

const indexEquipements = (entiteId) => indexPar(getDb().prepare('SELECT id, code, nom_fr, nom_nl, lieu_id, is_active FROM equipements WHERE entite_id = ?').all(entiteId),
  (e) => [`c:${e.code.toLowerCase()}`, `n:${normaliser(e.nom_fr)}`, `n:${normaliser(e.nom_nl)}`]);
function trouverEquipement(index, s) {
  const x = morceaux(s)[0] || s;
  return unSeul(index.get(`c:${x.toLowerCase()}`) || index.get(`n:${normaliser(x)}`), s, dit('Équipement', 'Uitrusting'), (e) => e.code);
}

/** Lieu ou équipement visé par une ligne ; donnés tous les deux, ils doivent se correspondre. */
function cibleDe(ctx, v) {
  if (v.equipement) {
    const e = trouverEquipement(ctx.equipements, v.equipement);
    if (v.lieu && trouverLieu(ctx.index, v.lieu).id !== e.lieu_id) {
      const l = ctx.index.parId.get(e.lieu_id);
      throw refus('IMPORT_LIEU_EQUIPEMENT', `Le lieu « ${v.lieu} » n'est pas celui de l'équipement ${e.code} (${l ? l.code : ''}) : corrigez l'un ou l'autre, ou videz le lieu.`,
        `De plaats « ${v.lieu} » is niet die van de uitrusting ${e.code} (${l ? l.code : ''}): verbeter een van beide, of maak de plaats leeg.`);
    }
    return { equipement_id: e.id };
  }
  if (!v.lieu) throw refus('IMPORT_SANS_CIBLE', 'Donnez un lieu ou un équipement.', 'Geef een plaats of een uitrusting op.');
  return { lieu_id: trouverLieu(ctx.index, v.lieu).id };
}
const memeCible = (x, c) => (c.equipement_id ? x.equipement_id === c.equipement_id : x.equipement_id === null && x.lieu_id === c.lieu_id);
const CHAMPS_CIBLE = {
  lieu: { ...texte('Lieu (code ou nom)', 'Plaats (code of naam)', ['lieu', 'plaats', 'local', 'lokaal', 'batiment', 'gebouw', 'code lieu', 'site', 'localisation', 'locatie']), max: 500, aide: dit('Un lieu ou un équipement.', 'Een plaats of een uitrusting.') },
  equipement: { ...texte('Équipement (code ou nom)', 'Uitrusting (code of naam)', ['equipement', 'uitrusting', 'code equipement', 'installation', 'appareil', 'toestel']), max: 200 },
};

const indexPrestataires = (entiteId) => indexPar(getDb().prepare('SELECT id, nom, numero_entreprise, is_active FROM prestataires WHERE entite_id = ?').all(entiteId),
  (p) => [`n:${normaliser(p.nom)}`, p.numero_entreprise && `e:${chiffres(p.numero_entreprise)}`]);
const trouverPrestataire = (index, s) => unSeul(index.get(`n:${normaliser(s)}`) || index.get(`e:${chiffres(s)}`), s, dit('Prestataire', 'Aannemer'), (p) => p.numero_entreprise || p.nom);

/** Personnes actives qui ont un rôle dans l'entité, par courriel ou par nom complet, dans les deux sens. */
const indexPersonnes = (entiteId) => indexPar(getDb().prepare(`SELECT DISTINCT u.id, u.email, u.first_name, u.last_name, u.is_active FROM users u JOIN user_roles r ON r.user_id = u.id
  WHERE r.entite_id = ? AND r.is_active = 1 AND u.is_active = 1`).all(entiteId),
(u) => [`m:${u.email.toLowerCase()}`, `n:${normaliser(`${u.first_name} ${u.last_name}`)}`, `n:${normaliser(`${u.last_name} ${u.first_name}`)}`]);
const trouverPersonne = (index, s) => unSeul(index.get(`m:${s.toLowerCase()}`) || index.get(`n:${normaliser(s)}`), s, dit('Agent', 'Medewerker'), (u) => u.email);

const indexCompteurs = (entiteId) => indexPar(getDb().prepare('SELECT id, reference, nom_fr, nom_nl, ean, numero_serie, is_active FROM compteurs WHERE entite_id = ?').all(entiteId),
  (c) => [`r:${c.reference.toLowerCase()}`, c.ean && `e:${c.ean}`, c.numero_serie && `s:${normaliser(c.numero_serie)}`, `n:${normaliser(c.nom_fr)}`, `n:${normaliser(c.nom_nl)}`]);
function trouverCompteur(index, s) {
  const trouves = index.get(`r:${s.toLowerCase()}`) || index.get(`e:${s.replace(/[\s.]/g, '')}`) || index.get(`s:${normaliser(s)}`) || index.get(`n:${normaliser(s)}`);
  return unSeul(trouves, s, dit('Compteur', 'Meter'), (c) => c.reference);
}

module.exports = {
  normaliser, texte, dit, refus, indexLieux, trouverLieu, morceaux, OUI_NON, ouiNon, separer, chiffres, sansVide, indexPar, unSeul, indexEquipements, trouverEquipement, cibleDe, memeCible,
  CHAMPS_CIBLE, indexPrestataires, trouverPrestataire, indexPersonnes, trouverPersonne, indexCompteurs, trouverCompteur,
};
