/**
 * Fiche de bâtiment complète et vue « Mon bâtiment » (cahier des charges PAT-01, SUI-10 ; 0.35.0, étape 27, point 3 ;
 * DV-241).
 *   1. Seul un lieu de nature « batiment » a une fiche (409 LIEU_PAS_BATIMENT) ; la fiche vide se lit sans erreur.
 *   2. Usages : valeurs de la liste « usage_batiment » de l'entité, plusieurs, dans l'ordre donné ; une valeur désactivée
 *      déjà portée reste admise (comme le type d'un lieu).
 *   3. Année de construction entre 1000 et l'année en cours (409 ANNEE_CONSTRUCTION au-delà).
 *   4. Données techniques (chauffage, toiture, éclairage, ascenseurs, alarme) : texte libre, 1000 caractères.
 *   5. Contacts : conciergerie (libellé et téléphone professionnel) et responsables de bâtiment, comptes actifs qui ont un
 *      rôle dans l'entité (409 RESPONSABLE_SANS_ROLE). Lus seulement par qui gère les lieux ou lit les demandes de
 *      l'entité (même règle que l'accès et la clé, DV-210) ; jamais l'adresse de courriel d'un responsable.
 *   6. Écriture : « lieux:gerer » et module Patrimoine actif (comme un lieu) ; bâtiment actif seulement (409 CANCELLED).
 *      Un champ absent ne change pas, null l'efface, un tableau remplace la liste entière.
 *   7. Journal « lieu.fiche_batiment » : champs changés (avant, après), usages avant et après, responsables ajoutés et
 *      retirés, nommés à la lecture ; le téléphone de la conciergerie n'y va jamais (seulement qu'elle a changé) ; rien
 *      sans changement.
 *   8. « Mon bâtiment » (SUI-10) : bâtiments actifs de l'entité active dont la personne est responsable ; pour chacun, les
 *      demandes ouvertes du bâtiment et de tout ce qu'il contient (sans brouillon), avec la première date prévue, et les
 *      interventions planifiées (tâches à faire ou en cours qui ont une date prévue). Aucun nom de demandeur, de
 *      bénéficiaire ni d'ouvrier ; l'équipe et le prestataire ne sont pas rendus non plus. Une intervention dont la date
 *      prévue est passée (jour de Bruxelles) porte « en_retard », de même qu'une demande dont la première date prévue est
 *      passée ; total_interventions ne compte que les interventions à venir, total_en_retard les autres (R1 de la recette
 *      de la 0.35.0, DV-246 ; 0.36.0, point 0).
 * Cloison (SEC-01) : un bâtiment d'une autre entité répond 403, par l'API comme par le MCP.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesWith } = require('../roles');
const { rolesIn } = require('../auth');
const lieux = require('./lieux');
const listes = require('./listes-valeurs');

const TEXTES = ['chauffage', 'toiture', 'eclairage', 'ascenseurs', 'alarme'];
const SCALAIRES = ['annee_construction', ...TEXTES, 'conciergerie_libelle'];
const MAX_LIGNES = 200;
const EXTRAIT = 80;
const extrait = (t) => (t && t.length > EXTRAIT ? `${t.slice(0, EXTRAIT - 1).trimEnd()}…` : t || '');

const jourBruxelles = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(date);

const voitContacts = (user) => user.roles.some((r) => rolesWith('lieux:gerer').includes(r) || rolesWith('demandes:entite').includes(r));

/** Texte vide ou fait d'espaces : null (règle 6). */
const net = (v) => (typeof v === 'string' ? (v.trim() ? v.trim() : null) : v);

function batiment(user, id) {
  const l = lieux.get(user, id);
  if (l.nature !== 'batiment') throw new AppError(409, 'LIEU_PAS_BATIMENT');
  return l;
}

function etat(lieuId) {
  const db = getDb();
  const f = db.prepare(`SELECT annee_construction, chauffage, toiture, eclairage, ascenseurs, alarme, conciergerie_libelle, conciergerie_telephone
    FROM batiment_fiches WHERE lieu_id = ?`).get(lieuId) || {};
  const vide = Object.fromEntries([...SCALAIRES, 'conciergerie_telephone'].map((k) => [k, f[k] ?? null]));
  const usages = db.prepare(`SELECT v.id, v.code, v.libelle_fr, v.libelle_nl, v.is_active FROM batiment_usages u
    JOIN listes_valeurs v ON v.id = u.valeur_id WHERE u.lieu_id = ? ORDER BY u.ordre, v.id`).all(lieuId);
  const responsables = db.prepare(`SELECT u.id, u.first_name, u.last_name FROM batiment_responsables r JOIN users u ON u.id = r.user_id
    WHERE r.lieu_id = ? ORDER BY u.last_name, u.first_name, u.id`).all(lieuId);
  return { ...vide, usages, responsables };
}

function fiche(user, id) {
  const l = batiment(user, id);
  const e = etat(l.id);
  const { conciergerie_libelle: cl, conciergerie_telephone: ct, responsables, ...reste } = e;
  const base = { lieu_id: l.id, code: l.code, nom_fr: l.nom_fr, nom_nl: l.nom_nl, ...reste };
  if (!voitContacts(user)) return base;
  return { ...base, conciergerie_libelle: cl, conciergerie_telephone: ct, responsables };
}

function majFiche(user, id, data, channel = 'api') {
  lieux.gestion(user);
  const l = batiment(user, id);
  if (!l.is_active) throw new AppError(409, 'CANCELLED');
  const entiteId = l.entite_id;
  const db = getDb();
  const avant = etat(l.id);
  const annee = new Date().getFullYear();
  if (data.annee_construction !== undefined && data.annee_construction !== null && data.annee_construction > annee) {
    throw new AppError(409, 'ANNEE_CONSTRUCTION');
  }
  const usagesAvant = avant.usages.map((u) => u.id);
  if (data.usages) for (const v of data.usages) listes.assertUsable(entiteId, 'usage_batiment', v, usagesAvant.includes(v) ? v : undefined);
  const respAvant = avant.responsables.map((p) => p.id);
  if (data.responsables) {
    for (const uid of data.responsables) {
      if (respAvant.includes(uid)) continue;
      const u = db.prepare('SELECT is_active FROM users WHERE id = ?').get(uid);
      if (!u || !u.is_active || !rolesIn(uid, entiteId).length) throw new AppError(409, 'RESPONSABLE_SANS_ROLE');
    }
  }

  // Changements (règle 7).
  const details = {};
  const apres = {};
  for (const k of SCALAIRES) {
    if (data[k] === undefined) continue;
    const v = net(data[k]);
    apres[k] = v;
    if (v !== avant[k]) details[k] = { avant: avant[k], apres: v };
  }
  let concierge = false;
  if (data.conciergerie_telephone !== undefined) {
    apres.conciergerie_telephone = net(data.conciergerie_telephone);
    concierge = apres.conciergerie_telephone !== avant.conciergerie_telephone;
  }
  if (details.conciergerie_libelle) concierge = true;
  if (details.conciergerie_libelle) delete details.conciergerie_libelle;
  if (concierge) details.conciergerie_modifiee = 1;
  const memeListe = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  const usagesChanges = data.usages && !memeListe(data.usages, usagesAvant);
  if (usagesChanges) details.usages = { avant: usagesAvant, apres: [...data.usages] };
  const ajoutes = data.responsables ? data.responsables.filter((x) => !respAvant.includes(x)) : [];
  const retires = data.responsables ? respAvant.filter((x) => !data.responsables.includes(x)) : [];
  if (ajoutes.length) details.responsables_ajoutes = ajoutes;
  if (retires.length) details.responsables_retires = retires;
  if (!Object.keys(details).length) return fiche(user, id);

  db.transaction(() => {
    const final = { ...Object.fromEntries([...SCALAIRES, 'conciergerie_telephone'].map((k) => [k, avant[k]])), ...apres };
    db.prepare(`INSERT INTO batiment_fiches (lieu_id, entite_id, annee_construction, chauffage, toiture, eclairage, ascenseurs, alarme, conciergerie_libelle, conciergerie_telephone, updated_by, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(lieu_id) DO UPDATE SET annee_construction = excluded.annee_construction, chauffage = excluded.chauffage, toiture = excluded.toiture,
        eclairage = excluded.eclairage, ascenseurs = excluded.ascenseurs, alarme = excluded.alarme, conciergerie_libelle = excluded.conciergerie_libelle,
        conciergerie_telephone = excluded.conciergerie_telephone, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
      .run(l.id, entiteId, final.annee_construction, ...TEXTES.map((k) => final[k]), final.conciergerie_libelle, final.conciergerie_telephone, user.id);
    if (usagesChanges) {
      db.prepare('DELETE FROM batiment_usages WHERE lieu_id = ?').run(l.id);
      data.usages.forEach((v, i) => db.prepare('INSERT INTO batiment_usages (lieu_id, valeur_id, ordre) VALUES (?, ?, ?)').run(l.id, v, i + 1));
    }
    for (const uid of retires) db.prepare('DELETE FROM batiment_responsables WHERE lieu_id = ? AND user_id = ?').run(l.id, uid);
    for (const uid of ajoutes) db.prepare('INSERT INTO batiment_responsables (lieu_id, user_id) VALUES (?, ?)').run(l.id, uid);
    db.prepare("UPDATE lieux SET updated_by = ?, updated_at = datetime('now') WHERE id = ?").run(user.id, l.id);
  })();
  logAudit(user.id, 'lieu.fiche_batiment', 'lieu', l.id, { code: l.code, ...details }, channel, user.entiteId);
  return fiche(user, id);
}

/** Nombre de bâtiments actifs de l'entité dont la personne est responsable (profil : menu « Mon bâtiment »). */
function nombreResponsable(userId, entiteId) {
  if (!entiteId) return 0;
  return getDb().prepare(`SELECT COUNT(*) AS n FROM batiment_responsables r JOIN lieux l ON l.id = r.lieu_id
    WHERE r.user_id = ? AND l.entite_id = ? AND l.is_active = 1 AND l.nature = 'batiment'`).get(userId, entiteId).n;
}

function lieuxSous(entiteId, racineId) {
  return getDb().prepare(`WITH RECURSIVE sous(id) AS (SELECT ? UNION ALL SELECT l.id FROM lieux l JOIN sous s ON l.parent_id = s.id WHERE l.entite_id = ?)
    SELECT id FROM sous`).all(racineId, entiteId).map((x) => x.id);
}

/** Règle 8 : vue « Mon bâtiment ». */
function monBatiment(user) {
  const entiteId = user.entiteId;
  if (!entiteId) return { batiments: [], total_demandes: 0, total_interventions: 0, total_en_retard: 0 };
  const db = getDb();
  const jour = jourBruxelles();
  const bats = db.prepare(`SELECT l.id, l.code, l.nom_fr, l.nom_nl, l.adresse, l.code_postal, l.commune FROM batiment_responsables r
    JOIN lieux l ON l.id = r.lieu_id WHERE r.user_id = ? AND l.entite_id = ? AND l.is_active = 1 AND l.nature = 'batiment' ORDER BY l.code`)
    .all(user.id, entiteId);
  const batiments = bats.map((b) => {
    const ids = JSON.stringify(lieuxSous(entiteId, b.id));
    const demandes = db.prepare(`SELECT d.id, d.numero, d.etat, d.priorite, d.danger, d.created_at, d.description, d.lieu_id,
        l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl, c.libelle_fr AS categorie_libelle_fr, c.libelle_nl AS categorie_libelle_nl,
        c.icone AS categorie_icone,
        (SELECT MIN(t.date_prevue) FROM demande_taches t WHERE t.demande_id = d.id AND t.etat IN ('a_faire', 'en_cours')) AS date_prevue
      FROM demandes d JOIN lieux l ON l.id = d.lieu_id JOIN categories c ON c.id = d.categorie_id
      WHERE d.entite_id = ? AND d.etat NOT IN ('brouillon', 'cloturee', 'refusee', 'refusee_validation', 'fusionnee', 'annulee') AND d.lieu_id IN (SELECT value FROM json_each(?))
      ORDER BY d.created_at DESC, d.id DESC LIMIT ?`).all(entiteId, ids, MAX_LIGNES)
      .map(({ description, ...d }) => ({ ...d, extrait: extrait(description), en_retard: !!d.date_prevue && d.date_prevue < jour }));
    const interventions = db.prepare(`SELECT t.id, t.demande_id, d.numero, t.titre, t.etat, t.date_prevue, t.heure_debut, d.lieu_id,
        l.code AS lieu_code, l.nom_fr AS lieu_nom_fr, l.nom_nl AS lieu_nom_nl
      FROM demande_taches t JOIN demandes d ON d.id = t.demande_id JOIN lieux l ON l.id = d.lieu_id
      WHERE d.entite_id = ? AND d.etat NOT IN ('brouillon', 'cloturee', 'refusee', 'refusee_validation', 'fusionnee', 'annulee') AND t.etat IN ('a_faire', 'en_cours') AND t.date_prevue IS NOT NULL
        AND d.lieu_id IN (SELECT value FROM json_each(?))
      ORDER BY t.date_prevue, COALESCE(t.heure_debut, '99:99'), t.id LIMIT ?`).all(entiteId, ids, MAX_LIGNES)
      .map((t) => ({ ...t, en_retard: t.date_prevue < jour }));
    return { ...b, demandes, interventions };
  });
  return {
    batiments,
    total_demandes: batiments.reduce((n, b) => n + b.demandes.length, 0),
    total_interventions: batiments.reduce((n, b) => n + b.interventions.filter((t) => !t.en_retard).length, 0),
    total_en_retard: batiments.reduce((n, b) => n + b.interventions.filter((t) => t.en_retard).length, 0),
  };
}

module.exports = { fiche, majFiche, monBatiment, nombreResponsable, TEXTES };
