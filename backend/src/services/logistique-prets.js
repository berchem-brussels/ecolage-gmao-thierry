/**
 * Logistique des prêts de matériel (cahier des charges MAT-04 ; version 0.31.0, étape 26, point 1).
 *   1. Un prêt accordé (« confirmee ») reçoit une demande de logistique pour le service technique, au plus tôt 14 jours
 *      avant son début (DELAI_JOURS, comme la logistique des salles) : tout de suite à l'accord quand il est proche, sinon
 *      par le contrôle des alertes de 15 minutes (services/avis.js ; aucun minuteur de plus, E-53). Une seule demande par
 *      prêt, jamais recréée, même annulée par le service (demandes.pret_id, unique).
 *   2. La demande est au nom du demandeur du prêt, sur le lieu de livraison (livraison) ou le lieu de stockage du premier
 *      article qui en a un (retrait ; sans lieu, rien n'est créé et le journal du conteneur le dit), dans la catégorie
 *      « Aménagement d'un local », comme la logistique des salles (à défaut « Déménagement de bureau » ; sans l'une ni
 *      l'autre, active, rien n'est créé ; une demande se dépose toujours dans une nature, pas dans un domaine). Elle arrive « À qualifier » sans passer par le chef de service (le prêt est déjà accordé) et le service
 *      technique en est averti comme de toute demande nouvelle (services/avis.js, règle 9).
 *   3. Tâches datées et à l'heure de Bruxelles, corps de métier « Manutention » s'il est actif dans l'entité :
 *        - Préparation : finie à la livraison (livraison) ou au début (retrait) ; durée = temps de préparation le plus
 *          long des articles accordés, de 30 minutes à 4 heures ;
 *        - Livraison (livraison seulement) : une heure avant le début, une heure ;
 *        - Reprise (livraison seulement) : à la fin, une heure ;
 *        - Contrôle et rangement : à la fin (après la reprise en livraison) ; durée = temps de retour le plus long, de
 *          30 minutes à 4 heures.
 *      0.31.1 (R1 de la recette de la 0.31.0) : préparation et rangement tombent dans l'horaire de l'entité (jours ouvrés,
      hors jours fériés, congés et fermetures) : la préparation dans la dernière plage ouvrée qui la finit avant la
      livraison ou le début (la veille s'il le faut), le rangement dans la première plage ouvrée après la fin ou la reprise
      (le jour ouvré suivant s'il le faut), jamais coupés en deux ; sans plage dans les 14 jours, l'heure d'avant. Livraison
      et reprise restent à l'heure du prêt (le matériel doit être là).
      Une tâche qui tomberait dans le passé (prêt accordé tard) part au prochain quart d'heure. La remarque du prêt
 *      devient la consigne de chaque tâche ; le matériel accordé est cité dans la description. Le service technique les
 *      affecte ensuite (planning, ouvriers proposés) ; elles ne démarrent qu'après la qualification.
 *   4. Prêt annulé (par le demandeur, par qui gère, par sa réservation) : la demande de logistique encore ouverte passe
 *      « Annulée » (passage du service, système, commentaire qui cite le prêt) et ses tâches ouvertes avec elle.
 *   5. Journal : demande créée (avec pret_id), tâches créées (auto « pret »), passage automatique.
 */
const { getDb } = require('../database');
const { logAudit } = require('../audit');

const DELAI_JOURS = 14;
const SYSTEME = { id: null, roles: [], lang: 'fr', entiteId: null };
const TITRES = {
  preparation: { fr: 'Préparation du matériel', nl: 'Voorbereiding van het materiaal' },
  livraison: { fr: 'Livraison du matériel', nl: 'Levering van het materiaal' },
  reprise: { fr: 'Reprise du matériel', nl: 'Ophaling van het materiaal' },
  rangement: { fr: 'Contrôle et rangement du matériel', nl: 'Controle en opbergen van het materiaal' },
};

const local = (d) => require('./gardes').maintenantLocal(d);
const plusJours = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
/** Décale une heure locale « AAAA-MM-JJ HH:MM » de n minutes (heure murale). */
const decalerMin = (m, minutes) => require('./reservations').decaler(m.slice(0, 10), m.slice(11, 16), minutes);
const borne = (min, bas, haut) => Math.max(bas, Math.min(haut, min));

/** Prochain quart d'heure après maintenant (heure locale). */
function prochainQuart(maintenant) {
  const now = local(maintenant);
  const m = Number(now.slice(14, 16));
  return decalerMin(now, 15 - (m % 15));
}

function pret(db, id) {
  return db.prepare(`SELECT p.id, p.entite_id, p.numero, p.debut, p.fin, p.etat, p.mode, p.lieu_id, p.demandeur_id, p.remarque, u.preferred_lang,
    l.code AS lieu_code, l.nom_fr, l.nom_nl FROM prets p JOIN users u ON u.id = p.demandeur_id LEFT JOIN lieux l ON l.id = p.lieu_id WHERE p.id = ?`).get(id);
}
const lignesAccordees = (db, id) => db.prepare(`SELECT g.article_id, g.quantite_accordee, a.code, a.nom_fr, a.nom_nl, a.preparation_h, a.retour_h, a.lieu_stockage_id
  FROM pret_lignes g JOIN materiel_articles a ON a.id = g.article_id WHERE g.pret_id = ? AND g.quantite_accordee > 0 ORDER BY a.code`).all(id);

const hhmm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const minutesDe = (m) => Number(m.slice(11, 13)) * 60 + Number(m.slice(14, 16));
const jourIso = (date) => ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;
const PORTEE_JOURS = 14;

/** 0.31.1 : plage ouvrée d'une entité à une date { o, c } (minutes), ou null (jour non ouvré, férié, congé, fermeture). */
function plages(entiteId) {
  const calendrier = require('./calendrier');
  const { horaires } = calendrier.charger(entiteId);
  return (date) => {
    const h = horaires.get(jourIso(date));
    if (!h || calendrier.jourNonOuvre(entiteId, date)) return null;
    return h;
  };
}

/** 0.31.1 : début de la dernière plage ouvrée de « duree » minutes qui finit au plus tard à « limite » ; null sinon. */
function placerAvant(plage, limite, duree) {
  for (let i = 0; i <= PORTEE_JOURS; i += 1) {
    const date = plusJours(limite.slice(0, 10), -i);
    const h = plage(date);
    if (!h) continue;
    const fin = i === 0 ? Math.min(h.c, minutesDe(limite)) : h.c;
    if (fin - h.o >= duree) return `${date} ${hhmm(fin - duree)}`;
  }
  return null;
}

/** 0.31.1 : début de la première plage ouvrée de « duree » minutes qui commence au plus tôt à « depart » ; null sinon. */
function placerApres(plage, depart, duree) {
  for (let i = 0; i <= PORTEE_JOURS; i += 1) {
    const date = plusJours(depart.slice(0, 10), i);
    const h = plage(date);
    if (!h) continue;
    const debut = i === 0 ? Math.max(h.o, minutesDe(depart)) : h.o;
    if (debut + duree <= h.c) return `${date} ${hhmm(debut)}`;
  }
  return null;
}

/** Règle 3 : tâches du prêt, chacune { cle, debut (heure locale), duree }. */
function plan(p, lignes, maintenant = new Date()) {
  const prep = borne(Math.max(0, ...lignes.map((l) => l.preparation_h)) * 60, 30, 240);
  const retour = borne(Math.max(0, ...lignes.map((l) => l.retour_h)) * 60, 30, 240);
  const livraison = p.mode === 'livraison';
  const remise = livraison ? decalerMin(p.debut, -60) : p.debut;
  const finUsage = livraison ? decalerMin(p.fin, 60) : p.fin;
  const plage = plages(p.entite_id);
  const now = local(maintenant);
  // Préparation : dans l'horaire, finie avant la remise ; si la seule plage possible est passée, au plus tôt maintenant.
  let debutPrep = placerAvant(plage, remise, prep);
  if (!debutPrep || debutPrep < now) debutPrep = placerApres(plage, now > remise ? remise : now, prep);
  if (!debutPrep || decalerMin(debutPrep, prep) > remise) debutPrep = decalerMin(remise, -prep);
  const taches = [{ cle: 'preparation', debut: debutPrep, duree: prep }];
  if (livraison) taches.push({ cle: 'livraison', debut: remise, duree: 60 }, { cle: 'reprise', debut: p.fin, duree: 60 });
  taches.push({ cle: 'rangement', debut: placerApres(plage, finUsage > now ? finUsage : now, retour) || finUsage, duree: retour });
  const plusTot = prochainQuart(maintenant);
  return taches.map((t) => (t.debut < now ? { ...t, debut: plusTot } : t));
}

/** Règle 2 : catégorie de la demande de logistique dans l'entité (nature), active ; null sinon. */
function categorie(db, entiteId) {
  return db.prepare(`SELECT id FROM categories WHERE entite_id = ? AND is_active = 1 AND code IN ('amenagement_local', 'demenagement')
    ORDER BY CASE code WHEN 'amenagement_local' THEN 0 ELSE 1 END LIMIT 1`).get(entiteId)?.id ?? null;
}
const manutention = (db, entiteId) => db.prepare(`SELECT id FROM listes_valeurs WHERE entite_id = ? AND liste = 'corps_metier' AND code = 'manutention'
  AND is_active = 1`).get(entiteId)?.id ?? null;

/** Règle 2 : lieu de la demande : livraison, sinon stockage du premier article qui en a un (actif) ; null sinon. */
function lieuDe(db, p, lignes) {
  if (p.mode === 'livraison') return p.lieu_id;
  for (const l of lignes) {
    if (!l.lieu_stockage_id) continue;
    const x = db.prepare('SELECT id FROM lieux WHERE id = ? AND entite_id = ? AND is_active = 1').get(l.lieu_stockage_id, p.entite_id);
    if (x) return x.id;
  }
  return null;
}

/** Règle 1 : le prêt attend-il encore sa demande de logistique ? */
function aGenerer(db, p, maintenant) {
  if (!p || p.etat !== 'confirmee') return false;
  const aujourdhui = local(maintenant).slice(0, 10);
  if (p.debut.slice(0, 10) > plusJours(aujourdhui, DELAI_JOURS)) return false;
  if (p.fin <= local(maintenant)) return false;
  if (db.prepare('SELECT 1 FROM demandes WHERE pret_id = ?').get(p.id)) return false;
  return lignesAccordees(db, p.id).length > 0;
}

const f = (m) => `${m.slice(8, 10)}/${m.slice(5, 7)}/${m.slice(0, 4)} ${m.slice(11, 16)}`;

/**
 * Règles 1 à 3 : crée la demande de logistique d'un prêt et ses tâches, s'il en attend une. Hors de toute transaction
 * (la création d'une demande ouvre la sienne) ; rend l'identifiant de la demande ou null.
 */
function genererPour(pretId, maintenant = new Date()) {
  const db = getDb();
  const p = pret(db, pretId);
  if (!aGenerer(db, p, maintenant)) return null;
  const lignes = lignesAccordees(db, p.id);
  const categorieId = categorie(db, p.entite_id);
  if (!categorieId) { console.error(`[LOGISTIQUE] ${p.numero} : aucune catégorie « Aménagement » active, demande non créée`); return null; }
  const lieuId = lieuDe(db, p, lignes);
  if (!lieuId) { console.error(`[LOGISTIQUE] ${p.numero} : ni lieu de livraison ni lieu de stockage, demande non créée`); return null; }
  const lang = p.preferred_lang === 'nl' ? 'nl' : 'fr';
  const materiel = lignes.map((l) => `${l.quantite_accordee} × ${lang === 'nl' ? l.nom_nl : l.nom_fr}`).join(', ');
  const remise = p.mode === 'livraison'
    ? `${lang === 'nl' ? 'levering' : 'livraison'} : ${p.lieu_code} · ${lang === 'nl' ? p.nom_nl : p.nom_fr}`
    : lang === 'nl' ? 'afhaling in de opslagplaats' : 'retrait au lieu de stockage';
  const description = lang === 'nl'
    ? `Logistiek van uitlening ${p.numero} (van ${f(p.debut)} tot ${f(p.fin)}, ${remise}): ${materiel}.`
    : `Logistique du prêt ${p.numero} (du ${f(p.debut)} au ${f(p.fin)}, ${remise}) : ${materiel}.`;
  const taches = require('./taches');
  const etapes = plan(p, lignes, maintenant);
  const apres = (tx, demandeId) => {
    const numero = tx.prepare('SELECT numero FROM demandes WHERE id = ?').get(demandeId).numero;
    const corps = manutention(tx, p.entite_id);
    const consignes = p.remarque ? p.remarque.slice(0, 2000) : null;
    etapes.forEach((e, i) => {
      const titre = `${TITRES[e.cle][lang]} · ${p.numero}`.slice(0, 200);
      const t = tx.prepare(`INSERT INTO demande_taches (demande_id, entite_id, rang, titre, consignes, corps_metier_id, duree_estimee_min, date_prevue, heure_debut, created_by, updated_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)`).run(demandeId, p.entite_id, i + 1, titre, consignes, corps, e.duree, e.debut.slice(0, 10), e.debut.slice(11, 16));
      logAudit(null, 'tache.create', 'tache', t.lastInsertRowid, { numero, rang: i + 1, titre_longueur: titre.length, consignes_donnees: consignes ? 1 : 0,
        corps_metier_id: corps, duree_estimee_min: e.duree, date_prevue: e.debut.slice(0, 10), auto: 'pret' }, 'systeme', p.entite_id);
    });
    taches.suivreDate(tx, SYSTEME, demandeId, 'systeme');
  };
  return require('./demandes').create({ ...SYSTEME, entiteId: p.entite_id }, { lieu_id: lieuId, categorie_id: categorieId, description: description.slice(0, 2000), langue: lang },
    'systeme', { pret: { id: p.id, entiteId: p.entite_id, demandeurId: p.demandeur_id, apres } });
}

/** Règle 1 : passage du contrôle des alertes ; rend le nombre de demandes créées. Chaque prêt à part. */
function generer(maintenant = new Date()) {
  const modules = require('../modules');
  if (!modules.estActif('materiel') || !modules.estActif('demandes')) return 0;
  const db = getDb();
  const aujourdhui = local(maintenant).slice(0, 10);
  const ids = db.prepare(`SELECT p.id FROM prets p WHERE p.etat = 'confirmee' AND substr(p.debut, 1, 10) <= ? AND p.fin > ?
    AND NOT EXISTS (SELECT 1 FROM demandes d WHERE d.pret_id = p.id) ORDER BY p.debut`).all(plusJours(aujourdhui, DELAI_JOURS), local(maintenant)).map((x) => x.id);
  let n = 0;
  for (const id of ids) {
    try { if (genererPour(id, maintenant)) n += 1; } catch (e) { console.error('[LOGISTIQUE]', id, e.message); }
  }
  return n;
}

/** Après l'accord d'un prêt : demande créée tout de suite s'il est proche ; une erreur n'annule rien. */
function apresAccord(id, maintenant = new Date()) {
  try { return genererPour(id, maintenant); } catch (e) { console.error('[LOGISTIQUE]', id, e.message); return null; }
}

/**
 * Règle 4 : dans la transaction qui annule le prêt, sa demande de logistique encore ouverte passe « Annulée » (passage du
 * service actif dans la table), ses tâches ouvertes avec elle. Rend l'état d'arrivée ou null.
 */
function annulerPour(db, pretId) {
  const cycle = require('./cycle');
  const { COLONNES_TRANSITION } = cycle;
  const d = db.prepare(`SELECT d.id, d.entite_id, d.numero, d.etat, d.demandeur_id, d.beneficiaire_id, d.priorite, d.categorie_id, d.prise_en_charge_le,
    d.echeance_le, d.date_convenue, d.etat_depuis, d.attente_suspend, d.service_id, d.langue, p.numero AS pret_numero
    FROM demandes d JOIN prets p ON p.id = d.pret_id WHERE d.pret_id = ?`).get(pretId);
  if (!d) return null;
  const t = db.prepare(`SELECT ${COLONNES_TRANSITION} FROM demande_transitions WHERE de_etat = ? AND vers_etat = 'annulee' AND acteur = 'service' AND is_active = 1
    AND via IS NULL`).get(d.etat);
  if (!t) return null;
  const commentaire = d.langue === 'nl' ? `Uitlening ${d.pret_numero} geannuleerd.` : `Prêt de matériel ${d.pret_numero} annulé.`;
  cycle.executer(db, SYSTEME, d, t, { commentaire, auto: 'pret' }, 'systeme');
  return 'annulee';
}

/** Demande de logistique d'un prêt (numéro et état), pour sa fiche ; null sans demande. */
const demandeDe = (pretId) => getDb().prepare('SELECT id, numero, etat FROM demandes WHERE pret_id = ?').get(pretId) || null;

// 0.33.0 (point 3) : plages ouvrées aussi pour l'échéance de l'installation d'une salle (services/logistique-salles.js).
module.exports = { genererPour, generer, apresAccord, annulerPour, demandeDe, plan, plages, placerAvant, placerApres, DELAI_JOURS, TITRES };
