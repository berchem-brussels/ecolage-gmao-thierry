/**
 * Couche d'accès aux données : sql.js derrière l'interface prepare().get/all/run de SAGA.
 * sql.js est admis pour le maquettage ; la production passe sur PostgreSQL 16 par le pont de PILOT
 * (pg-handle.js), avec la même interface (standard v3.2, sections 5 et 7.1).
 * Aucun ORM. Toute valeur passe par un paramètre ?.
 */
const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const { DB_PATH } = require('./config');
// 0.34.0 (« Voir comme ») : aucune écriture en base pendant une vue, hors journal et session (seconde barrière).
const lectureSeule = require('./lecture-seule');

let rawDb = null;
let saveTimer = null;
let wrapped = null;

/** Écriture atomique : fichier temporaire puis renommage ; PRAGMA reposé après export() (piège SAGA 72-73). */
function saveNow() {
  if (!rawDb) return;
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmp = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmp, Buffer.from(rawDb.export()));
  fs.renameSync(tmp, DB_PATH);
  rawDb.run('PRAGMA foreign_keys = ON');
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 1000);
}

function createWrapper(raw) {
  let profondeur = 0;
  const norm = (params) => params.map((p) => (p === undefined ? null : p));
  const rows = (sql, params, first) => {
    let stmt;
    try {
      stmt = raw.prepare(sql);
      if (params.length) stmt.bind(norm(params));
      const out = [];
      while (stmt.step()) {
        const cols = stmt.getColumnNames();
        const vals = stmt.get();
        const row = {};
        cols.forEach((c, i) => { row[c] = vals[i]; });
        if (first) return row;
        out.push(row);
      }
      return first ? undefined : out;
    } finally {
      if (stmt) stmt.free();
    }
  };
  return {
    prepare(sql) {
      return {
        run(...params) {
          lectureSeule.controler(sql);
          raw.run(sql, norm(params));
          scheduleSave();
          const r = raw.exec('SELECT last_insert_rowid() AS id, changes() AS c');
          return { lastInsertRowid: r.length ? r[0].values[0][0] : 0, changes: r.length ? r[0].values[0][1] : 0 };
        },
        get(...params) { return rows(sql, params, true); },
        all(...params) { return rows(sql, params, false); },
      };
    },
    exec(sql) { lectureSeule.controler(sql); raw.run(sql); scheduleSave(); },
    // 0.38.0 (étape 32) : une transaction ouverte dans une autre devient un point de sauvegarde. Un import joue les services de
    // l'application, qui ont chacun la leur : une ligne refusée s'annule seule, une simulation annule tout. La première garde
    // BEGIN et COMMIT, comme avant.
    transaction(fn) {
      return (...args) => {
        lectureSeule.controler('BEGIN TRANSACTION');
        const dedans = profondeur > 0;
        raw.run(dedans ? `SAVEPOINT niveau_${profondeur}` : 'BEGIN TRANSACTION');
        profondeur += 1;
        let r;
        try {
          r = fn(...args);
        } catch (e) {
          profondeur -= 1;
          if (dedans) { raw.run(`ROLLBACK TO niveau_${profondeur}`); raw.run(`RELEASE niveau_${profondeur}`); } else raw.run('ROLLBACK');
          throw e;
        }
        profondeur -= 1;
        if (dedans) { raw.run(`RELEASE niveau_${profondeur}`); return r; }
        try { raw.run('COMMIT'); } catch (e) { raw.run('ROLLBACK'); throw e; }
        scheduleSave();
        return r;
      };
    },
  };
}

async function initDb() {
  const SQL = await initSqlJs();
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  rawDb = fs.existsSync(DB_PATH) ? new SQL.Database(fs.readFileSync(DB_PATH)) : new SQL.Database();
  rawDb.run('PRAGMA foreign_keys = ON');
  wrapped = createWrapper(rawDb);
  migrate();
  // Valeurs livrées des listes et arbre livré des catégories, pour chaque entité active ; chargé ici (et non en tête) pour éviter un cycle de modules.
  require('./services/listes-valeurs').seedAll();
  require('./services/categories').seedAll();
  require('./services/questions-categorie').seedAll();
  require('./services/priorites').seedAll();
  require('./services/calendrier').seedAll();
  // 0.14.0 : passages livrés du cycle de vie qui manqueraient, libellés livrés des états de chaque entité.
  require('./services/cycle').seedTransitions(wrapped);
  require('./services/cycle').seedAll();
  // 0.15.0 (point 4) : modèles de réponse livrés de chaque entité.
  require('./services/modeles-reponse').seedAll();
  saveNow();
  return wrapped;
}

function getDb() {
  if (!wrapped) throw new Error('Base non initialisée');
  return wrapped;
}

/**
 * Cloche, file des courriels, résumé quotidien : contrainte « objet IN (...) » élargie à un objet de plus (035, 038), tables
 * recopiées à l'identique (colonnes, index) ; aucune clé étrangère ne les désigne. « repere » : un objet déjà admis.
 */
function elargirObjet(db, repere, objet, numero) {
  for (const table of ['notifications', 'courriels', 'resume_elements']) {
    const t = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?").get(table);
    const nouveau = t.sql.replace(new RegExp(`(objet IN \\('demande'[^)]*'${repere}'[^)]*)\\)`), `$1, '${objet}')`);
    if (nouveau === t.sql) throw new Error(`Migration ${numero} : contrainte « objet » introuvable dans ${table}`);
    const index = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND sql IS NOT NULL").all(table).map((x) => x.sql);
    const colonnes = db.prepare('SELECT name FROM pragma_table_info(?)').all(table).map((c) => c.name).join(', ');
    rawDb.run(nouveau.replace(/^CREATE TABLE "?[a-z_]+"?/, `CREATE TABLE ${table}_${numero}`));
    rawDb.run(`INSERT INTO ${table}_${numero} (${colonnes}) SELECT ${colonnes} FROM ${table}`);
    rawDb.run(`DROP TABLE ${table}`);
    rawDb.run(`ALTER TABLE ${table}_${numero} RENAME TO ${table}`);
    for (const sql of index) rawDb.run(sql);
  }
}

/**
 * Migrations numérotées, rejouables, jamais destructrices (standard v3.2, section 7.2).
 * Une évolution du schéma = une entrée ajoutée en fin de liste. Aucun CREATE TABLE ailleurs.
 */
const MIGRATIONS = [
  // Socle de la GMAO (version 0.1.0) : entités (AC, CPAS ou autres) en données, comptes, rôles par entité,
  // sessions avec entité active, journal d'audit, paramètres. Les rôles métier sont déclarés dans config/roles.json.
  ['001_noyau', `
    CREATE TABLE entites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE CHECK (length(code) BETWEEN 2 AND 10),
      nom_fr TEXT NOT NULL CHECK (length(nom_fr) BETWEEN 1 AND 200),
      nom_nl TEXT NOT NULL CHECK (length(nom_nl) BETWEEN 1 AND 200),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      created_by INTEGER,
      updated_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      first_name TEXT NOT NULL,
      last_name TEXT NOT NULL,
      password_hash TEXT,
      user_role TEXT NOT NULL DEFAULT 'agent' CHECK (user_role IN ('agent', 'admin')),
      entite_id INTEGER REFERENCES entites(id) ON DELETE RESTRICT,
      preferred_lang TEXT NOT NULL DEFAULT 'fr' CHECK (preferred_lang IN ('fr', 'nl')),
      ui_mode TEXT NOT NULL DEFAULT 'simple' CHECK (ui_mode IN ('simple', 'complet')),
      theme TEXT NOT NULL DEFAULT 'clair' CHECK (theme IN ('clair', 'sombre')),
      must_change_password INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER,
      updated_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_users_entite ON users(entite_id);
    CREATE TABLE user_roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      role TEXT NOT NULL CHECK (role IN ('agent', 'valideur', 'ouvrier', 'chef_equipe', 'gestionnaire', 'responsable', 'gestionnaire_reservations', 'magasinier', 'gestionnaire_flotte', 'lecteur')),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_retrait TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_user_roles_user ON user_roles(user_id);
    CREATE INDEX idx_user_roles_entite ON user_roles(entite_id);
    CREATE UNIQUE INDEX uq_user_roles_actif ON user_roles(user_id, entite_id, role) WHERE is_active = 1;
    CREATE TABLE sessions (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      entite_id INTEGER REFERENCES entites(id) ON DELETE SET NULL,
      csrf_token TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL
    );
    CREATE INDEX idx_sessions_user ON sessions(user_id);
    CREATE INDEX idx_sessions_entite ON sessions(entite_id);
    CREATE TABLE audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      entity_type TEXT,
      entity_id INTEGER,
      channel TEXT NOT NULL DEFAULT 'api',
      details_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_audit_entity ON audit_log(entity_type, entity_id);
    CREATE INDEX idx_audit_user ON audit_log(user_id);
    CREATE TABLE app_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `],
  // Référentiel des lieux (version 0.2.0) : listes de valeurs par entité (REF-08), arbre site, bâtiment, niveau, local
  // par entité (REF-01, REF-02), photo d'un lieu. La liste admise pour « liste » vient de config/listes-valeurs.json :
  // aucune contrainte CHECK, pour qu'une liste nouvelle n'oblige pas à reconstruire la table.
  ['002_lieux', `
    CREATE TABLE listes_valeurs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      liste TEXT NOT NULL CHECK (length(liste) BETWEEN 2 AND 40),
      code TEXT NOT NULL CHECK (length(code) BETWEEN 2 AND 40),
      libelle_fr TEXT NOT NULL CHECK (length(libelle_fr) BETWEEN 1 AND 200),
      libelle_nl TEXT NOT NULL CHECK (length(libelle_nl) BETWEEN 1 AND 200),
      ordre INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, liste, code)
    );
    CREATE INDEX idx_listes_valeurs_entite ON listes_valeurs(entite_id, liste);
    CREATE TABLE lieux (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      parent_id INTEGER REFERENCES lieux(id) ON DELETE RESTRICT,
      nature TEXT NOT NULL CHECK (nature IN ('site', 'batiment', 'niveau', 'local')),
      code TEXT NOT NULL CHECK (length(code) BETWEEN 1 AND 30),
      nom_fr TEXT NOT NULL CHECK (length(nom_fr) BETWEEN 1 AND 200),
      nom_nl TEXT NOT NULL CHECK (length(nom_nl) BETWEEN 1 AND 200),
      type_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      adresse TEXT,
      code_postal TEXT,
      commune TEXT,
      surface_m2 REAL CHECK (surface_m2 IS NULL OR surface_m2 >= 0),
      statut TEXT NOT NULL DEFAULT 'en_service' CHECK (statut IN ('en_service', 'hors_service', 'cede')),
      photo_fichier TEXT,
      photo_type TEXT CHECK (photo_type IS NULL OR photo_type IN ('image/jpeg', 'image/png')),
      photo_octets INTEGER,
      photo_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, code)
    );
    CREATE INDEX idx_lieux_entite ON lieux(entite_id);
    CREATE INDEX idx_lieux_parent ON lieux(parent_id);
    CREATE INDEX idx_lieux_type ON lieux(type_id)
  `],
  // Paramètres, modules et journal (version 0.3.0) : paramètres métier par entité (ADM-03), entité concernée par une
  // ligne du journal d'audit (filtre de l'écran du journal), dernière note de version lue par chaque compte (E-07).
  // Les paramètres de l'instance et l'état des modules vivent dans app_settings, déjà présente.
  // Les comptes existants ont tous connu la 0.2.0, dernière version sans cette migration : ils verront la note de la 0.3.0.
  ['003_parametres', `
    CREATE TABLE parametres_entite (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      cle TEXT NOT NULL CHECK (length(cle) BETWEEN 3 AND 60),
      valeur TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, cle)
    );
    CREATE INDEX idx_parametres_entite ON parametres_entite(entite_id);
    ALTER TABLE audit_log ADD COLUMN entite_id INTEGER REFERENCES entites(id) ON DELETE SET NULL;
    CREATE INDEX idx_audit_entite ON audit_log(entite_id);
    CREATE INDEX idx_audit_date ON audit_log(created_at);
    ALTER TABLE users ADD COLUMN version_vue TEXT;
    UPDATE users SET version_vue = '0.2.0'
  `],
  // Référentiel des demandes (version 0.4.0) : catégories d'intervention en arbre domaine, nature par entité (REF-06) ;
  // priorités P1 à P4 et délais par entité, horaire par jour de la semaine, congés et fermetures (PRI-02). Les jours
  // fériés légaux se calculent chaque année : aucune table.
  // Les valeurs propres d'une nature (priorité, validation, délai) valent NULL quand elle reprend celles de son domaine.
  // Les icônes admises viennent de config/categories.json : aucune contrainte CHECK, pour qu'une icône nouvelle
  // n'oblige pas à reconstruire la table.
  ['004_referentiel_demandes', `
    CREATE TABLE categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      parent_id INTEGER REFERENCES categories(id) ON DELETE RESTRICT,
      code TEXT NOT NULL CHECK (length(code) BETWEEN 2 AND 40),
      libelle_fr TEXT NOT NULL CHECK (length(libelle_fr) BETWEEN 1 AND 200),
      libelle_nl TEXT NOT NULL CHECK (length(libelle_nl) BETWEEN 1 AND 200),
      icone TEXT NOT NULL DEFAULT 'autre' CHECK (length(icone) BETWEEN 2 AND 40),
      priorite_defaut TEXT CHECK (priorite_defaut IS NULL OR priorite_defaut IN ('P1', 'P2', 'P3', 'P4')),
      validation INTEGER CHECK (validation IS NULL OR validation IN (0, 1)),
      delai_fin_jours INTEGER CHECK (delai_fin_jours IS NULL OR delai_fin_jours BETWEEN 1 AND 365),
      ordre INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, code)
    );
    CREATE INDEX idx_categories_entite ON categories(entite_id);
    CREATE INDEX idx_categories_parent ON categories(parent_id);
    CREATE TABLE priorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      code TEXT NOT NULL CHECK (code IN ('P1', 'P2', 'P3', 'P4')),
      libelle_fr TEXT NOT NULL CHECK (length(libelle_fr) BETWEEN 1 AND 100),
      libelle_nl TEXT NOT NULL CHECK (length(libelle_nl) BETWEEN 1 AND 100),
      description_fr TEXT,
      description_nl TEXT,
      couleur TEXT NOT NULL DEFAULT 'default',
      unite TEXT NOT NULL CHECK (unite IN ('heures_calendaires', 'heures_ouvrables', 'jours_ouvrables')),
      prise_en_charge INTEGER NOT NULL CHECK (prise_en_charge >= 1),
      fin INTEGER CHECK (fin IS NULL OR fin >= prise_en_charge),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, code)
    );
    CREATE INDEX idx_priorites_entite ON priorites(entite_id);
    CREATE TABLE horaires (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      jour INTEGER NOT NULL CHECK (jour BETWEEN 1 AND 7),
      debut TEXT CHECK (debut IS NULL OR length(debut) = 5),
      fin TEXT CHECK (fin IS NULL OR length(fin) = 5),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, jour),
      CHECK ((debut IS NULL AND fin IS NULL) OR (debut IS NOT NULL AND fin IS NOT NULL AND debut < fin))
    );
    CREATE TABLE jours_non_ouvres (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      nature TEXT NOT NULL CHECK (nature IN ('conge', 'fermeture')),
      mois_jour TEXT CHECK (mois_jour IS NULL OR length(mois_jour) = 5),
      date_debut TEXT CHECK (date_debut IS NULL OR length(date_debut) = 10),
      date_fin TEXT CHECK (date_fin IS NULL OR length(date_fin) = 10),
      libelle_fr TEXT NOT NULL CHECK (length(libelle_fr) BETWEEN 1 AND 200),
      libelle_nl TEXT NOT NULL CHECK (length(libelle_nl) BETWEEN 1 AND 200),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK ((nature = 'conge' AND mois_jour IS NOT NULL AND date_debut IS NULL AND date_fin IS NULL)
        OR (nature = 'fermeture' AND mois_jour IS NULL AND date_debut IS NOT NULL AND date_fin IS NOT NULL AND date_debut <= date_fin))
    );
    CREATE INDEX idx_jours_non_ouvres_entite ON jours_non_ouvres(entite_id)
  `],
  // Demandes d'intervention (version 0.5.0) : demandes de l'agent (DEM-01 à 03, SUI-01), numérotation par entité,
  // par type et par année (NUM-01 à 05), lieu de travail habituel de chaque compte (REF-04, DV-42).
  // sequences : un compteur par entité, type et année (annee = 0 pour le compteur continu), tenu à jour dans les deux
  // modes pour qu'un changement de mode ne redonne jamais un numéro déjà attribué. Le numéro est unique par contrainte.
  // Une demande n'est jamais supprimée (CYC-05) : la table n'a pas de colonne is_active, l'annulation viendra à l'étape 9.
  // États : liste complète du cahier des charges (section 8.1) ; les transitions arrivent à l'étape 9 (CYC-01).
  // Étape JavaScript (nettoyerBase) : espaces de début et de fin retirés des textes déjà enregistrés (DV-37, DV-47).
  ['005_demandes', `
    CREATE TABLE sequences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      type TEXT NOT NULL CHECK (type IN ('demande')),
      annee INTEGER NOT NULL CHECK (annee = 0 OR annee BETWEEN 2000 AND 2999),
      dernier INTEGER NOT NULL DEFAULT 0 CHECK (dernier >= 0),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, type, annee)
    );
    CREATE TABLE demandes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      numero TEXT NOT NULL UNIQUE CHECK (length(numero) BETWEEN 5 AND 40),
      annee INTEGER NOT NULL CHECK (annee BETWEEN 2000 AND 2999),
      sequence INTEGER NOT NULL CHECK (sequence >= 1),
      lieu_id INTEGER NOT NULL REFERENCES lieux(id) ON DELETE RESTRICT,
      categorie_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      description TEXT NOT NULL CHECK (length(description) BETWEEN 10 AND 5000),
      langue TEXT NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'nl')),
      etat TEXT NOT NULL DEFAULT 'a_qualifier' CHECK (etat IN ('brouillon', 'en_validation', 'refusee_validation', 'a_qualifier', 'qualifiee', 'planifiee', 'en_cours', 'en_attente', 'externe', 'terminee', 'cloturee', 'rouverte', 'refusee', 'fusionnee', 'annulee')),
      priorite TEXT CHECK (priorite IS NULL OR priorite IN ('P1', 'P2', 'P3', 'P4')),
      canal TEXT NOT NULL DEFAULT 'ecran' CHECK (canal IN ('ecran', 'mcp', 'api', 'telephone', 'courriel', 'grc', 'preventif')),
      demandeur_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, annee, sequence)
    );
    CREATE INDEX idx_demandes_entite ON demandes(entite_id, etat);
    CREATE INDEX idx_demandes_demandeur ON demandes(demandeur_id);
    CREATE INDEX idx_demandes_lieu ON demandes(lieu_id);
    CREATE INDEX idx_demandes_categorie ON demandes(categorie_id);
    ALTER TABLE users ADD COLUMN lieu_habituel_id INTEGER REFERENCES lieux(id) ON DELETE SET NULL
  `, (db) => require('./nettoyage-espaces').nettoyerBase(db)],
  // Version 0.7.0 (étape 7) : formulaire de demande complet. Point 1 (DEM-04) : personnes qui suivent une demande
  // ouverte au même bâtiment (« Moi aussi »), avec la remarque éventuelle, lisible du seul service technique.
  // Point 2 (DEM-06) : case « Danger pour les personnes ou les biens ».
  // Point 3 (DEM-07, DEM-08) : bénéficiaire (un collègue, ou un texte pour un service ou une personne sans compte),
  // date souhaitée et créneau.
  // Point 4 (DEM-11) : brouillon du formulaire, un par personne et par entité, lu par elle seule, gardé 30 jours.
  ['006_demandes_formulaire', `
    CREATE TABLE demande_suiveurs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      remarque TEXT CHECK (remarque IS NULL OR length(remarque) BETWEEN 1 AND 5000),
      canal TEXT NOT NULL DEFAULT 'ecran' CHECK (canal IN ('ecran', 'mcp', 'api')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (demande_id, user_id)
    );
    CREATE INDEX idx_demande_suiveurs_user ON demande_suiveurs(user_id);
    ALTER TABLE demandes ADD COLUMN danger INTEGER NOT NULL DEFAULT 0 CHECK (danger IN (0, 1));
    ALTER TABLE demandes ADD COLUMN beneficiaire_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
    ALTER TABLE demandes ADD COLUMN beneficiaire_texte TEXT CHECK (beneficiaire_texte IS NULL OR length(beneficiaire_texte) BETWEEN 1 AND 200);
    ALTER TABLE demandes ADD COLUMN date_souhaitee TEXT CHECK (date_souhaitee IS NULL OR length(date_souhaitee) = 10);
    ALTER TABLE demandes ADD COLUMN creneau TEXT CHECK (creneau IS NULL OR length(creneau) BETWEEN 1 AND 200);
    CREATE INDEX idx_demandes_beneficiaire ON demandes(beneficiaire_id);
    CREATE TABLE brouillons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE CASCADE,
      contenu TEXT NOT NULL CHECK (length(contenu) BETWEEN 2 AND 20000),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, entite_id)
    );
    CREATE TABLE questions_categorie (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      categorie_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      question_fr TEXT NOT NULL CHECK (length(question_fr) BETWEEN 1 AND 200),
      question_nl TEXT NOT NULL CHECK (length(question_nl) BETWEEN 1 AND 200),
      type TEXT NOT NULL CHECK (type IN ('oui_non', 'choix')),
      reponses_json TEXT CHECK (reponses_json IS NULL OR length(reponses_json) BETWEEN 2 AND 4000),
      obligatoire INTEGER NOT NULL DEFAULT 0 CHECK (obligatoire IN (0, 1)),
      ordre INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL
    );
    CREATE INDEX idx_questions_categorie ON questions_categorie(categorie_id, is_active, ordre);
    CREATE TABLE demande_reponses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      question_id INTEGER NOT NULL REFERENCES questions_categorie(id) ON DELETE RESTRICT,
      question_fr TEXT NOT NULL,
      question_nl TEXT NOT NULL,
      valeur TEXT NOT NULL CHECK (valeur IN ('oui', 'non', '1', '2', '3', '4', '5', '6')),
      reponse_fr TEXT NOT NULL,
      reponse_nl TEXT NOT NULL,
      ordre INTEGER NOT NULL DEFAULT 0,
      UNIQUE (demande_id, question_id)
    )
  `],
  // Version 0.8.0 (étape 6) : pièces jointes des demandes (DEM-09, DEM-10 ; DV-83 à DV-85). Une pièce appartient au
  // brouillon de son auteur (demande_id NULL) puis à la demande envoyée ; elle se supprime réellement (RGPD-02) : ni
  // colonne is_active ni suppression logique. Le fichier est sur le disque (dossier pieces, nom généré par le serveur) ;
  // la table porte le nom affiché, nettoyé, et ce que le contrôle a mesuré.
  ['007_pieces_jointes', `
    CREATE TABLE pieces_jointes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      demande_id INTEGER REFERENCES demandes(id) ON DELETE RESTRICT,
      auteur_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      fichier TEXT NOT NULL UNIQUE CHECK (length(fichier) BETWEEN 36 AND 40),
      nom TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 120),
      type TEXT NOT NULL CHECK (type IN ('image/jpeg', 'image/png', 'application/pdf')),
      octets INTEGER NOT NULL CHECK (octets > 0),
      largeur INTEGER CHECK (largeur IS NULL OR largeur > 0),
      hauteur INTEGER CHECK (hauteur IS NULL OR hauteur > 0),
      canal TEXT NOT NULL DEFAULT 'ecran' CHECK (canal IN ('ecran', 'mcp', 'api')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_pieces_demande ON pieces_jointes(demande_id);
    CREATE INDEX idx_pieces_auteur ON pieces_jointes(auteur_id, entite_id, demande_id)
  `],
  // Version 0.9.0 (étape 8) : qualification par le gestionnaire (GES-04), priorité confirmée ou changée avec un motif
  // (PRI-01), échéances enregistrées sur la fiche (PRI-03), vues enregistrées de la liste du gestionnaire (GES-02).
  // Les échéances des demandes déjà en base sont calculées par l'étape JavaScript, sur le calendrier de leur entité ;
  // une échéance incalculable reste vide (date à convenir).
  ['008_qualification', `
    ALTER TABLE demandes ADD COLUMN priorite_proposee TEXT CHECK (priorite_proposee IS NULL OR priorite_proposee IN ('P1', 'P2', 'P3', 'P4'));
    ALTER TABLE demandes ADD COLUMN motif_priorite TEXT CHECK (motif_priorite IS NULL OR length(motif_priorite) BETWEEN 1 AND 500);
    ALTER TABLE demandes ADD COLUMN prise_en_charge_le TEXT;
    ALTER TABLE demandes ADD COLUMN echeance_le TEXT;
    ALTER TABLE demandes ADD COLUMN date_convenue TEXT;
    ALTER TABLE demandes ADD COLUMN duree_estimee_minutes INTEGER CHECK (duree_estimee_minutes IS NULL OR duree_estimee_minutes BETWEEN 15 AND 10080);
    ALTER TABLE demandes ADD COLUMN consignes TEXT CHECK (consignes IS NULL OR length(consignes) BETWEEN 1 AND 2000);
    ALTER TABLE demandes ADD COLUMN photos_visibles INTEGER NOT NULL DEFAULT 1 CHECK (photos_visibles IN (0, 1));
    ALTER TABLE demandes ADD COLUMN qualifiee_par INTEGER REFERENCES users(id) ON DELETE SET NULL;
    ALTER TABLE demandes ADD COLUMN qualifiee_le TEXT;
    UPDATE demandes SET priorite_proposee = priorite;
    CREATE INDEX idx_demandes_echeance ON demandes(entite_id, echeance_le);
    CREATE TABLE vues_demandes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      nom TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 60),
      filtres TEXT NOT NULL CHECK (length(filtres) BETWEEN 2 AND 2000),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, entite_id, nom)
    );
    CREATE INDEX idx_vues_user ON vues_demandes(user_id, entite_id)
  `, (db) => require('./services/qualification').completerEcheances(db)],
  // Connexion Microsoft compatible avec Portal (version 0.10.0, standard section 8.6) : partie connexion de la migration
  // 003_sso_tickets_aide du gabarit 1.3.0 (tickets en 0.11.0). Identifiant Microsoft (oid) gardé au premier passage,
  // accès de secours par mot de passe, état OpenID Connect gardé côté serveur avec le chemin de retour.
  // Le premier administrateur créé à l'installation reçoit l'accès de secours, comme dans l'assistant du gabarit.
  ['009_sso', `
    ALTER TABLE users ADD COLUMN oid TEXT;
    ALTER TABLE users ADD COLUMN is_admin_local INTEGER NOT NULL DEFAULT 0 CHECK (is_admin_local IN (0, 1));
    CREATE UNIQUE INDEX idx_users_oid ON users(oid);
    CREATE TABLE auth_pending (
      state TEXT PRIMARY KEY,
      nonce TEXT NOT NULL,
      verifier TEXT NOT NULL,
      next_path TEXT NOT NULL DEFAULT '/',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    UPDATE users SET is_admin_local = 1 WHERE id = (SELECT MIN(id) FROM users WHERE user_role = 'admin' AND is_demo = 0)
  `],
  // 0.11.0 (standard, section 13.5) : tables des tickets de la migration 003_sso_tickets_aide du gabarit 1.3.0, reprises
  // telles quelles, plus entite_id : entité active du demandeur au signalement, qui cloisonne la file métier (DV-97, DV-107).
  ['010_tickets', `
    CREATE TABLE tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      reference TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL CHECK (type IN ('incident', 'bug', 'question', 'wish')),
      title TEXT NOT NULL CHECK (length(title) BETWEEN 1 AND 200),
      description TEXT,
      expected TEXT,
      actual TEXT,
      queue TEXT NOT NULL CHECK (queue IN ('business', 'it')),
      impact INTEGER NOT NULL CHECK (impact IN (1, 2, 3)),
      urgency INTEGER NOT NULL CHECK (urgency IN (1, 2, 3)),
      priority TEXT NOT NULL CHECK (priority IN ('P1', 'P2', 'P3', 'P4')),
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'waiting_requester', 'resolved', 'rejected', 'cancelled', 'closed')),
      status_reason TEXT,
      resolution TEXT,
      wish_status TEXT CHECK (wish_status IS NULL OR wish_status IN ('study', 'planned', 'delivered', 'refused')),
      fixed_version TEXT,
      requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      assignee_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      entite_id INTEGER REFERENCES entites(id) ON DELETE RESTRICT,
      screen TEXT,
      context_json TEXT,
      screenshot TEXT,
      due_response_at TEXT,
      due_resolution_at TEXT,
      first_response_at TEXT,
      resolved_at TEXT,
      closed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_tickets_status ON tickets(status);
    CREATE INDEX idx_tickets_requester ON tickets(requester_id);
    CREATE INDEX idx_tickets_assignee ON tickets(assignee_id);
    CREATE INDEX idx_tickets_entite ON tickets(entite_id);
    CREATE TABLE ticket_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE RESTRICT,
      author_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      kind TEXT NOT NULL DEFAULT 'message' CHECK (kind IN ('message', 'event')),
      body TEXT NOT NULL,
      is_internal INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_ticket_messages_ticket ON ticket_messages(ticket_id);
    CREATE INDEX idx_ticket_messages_author ON ticket_messages(author_id)
  `],
  // 0.12.0 (standard, section 13.1) : FAQ locale, table help_faq du gabarit 1.3.0 plus entite_id (null : entrée commune
  // aux entités, écrite par l'administrateur ; sinon entrée d'une entité, écrite par son service technique), le ticket
  // d'origine quand une question métier résolue devient une entrée (section 13.5), et le motif de désactivation (CYC-05).
  ['011_faq', `
    CREATE TABLE help_faq (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER REFERENCES entites(id) ON DELETE RESTRICT,
      topic_id TEXT,
      question_fr TEXT NOT NULL CHECK (length(question_fr) BETWEEN 1 AND 300),
      question_nl TEXT NOT NULL CHECK (length(question_nl) BETWEEN 1 AND 300),
      answer_fr TEXT NOT NULL CHECK (length(answer_fr) BETWEEN 1 AND 4000),
      answer_nl TEXT NOT NULL CHECK (length(answer_nl) BETWEEN 1 AND 4000),
      source_ticket_id INTEGER REFERENCES tickets(id) ON DELETE RESTRICT,
      is_active INTEGER NOT NULL DEFAULT 1,
      motif_desactivation TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_help_faq_entite ON help_faq(entite_id);
    CREATE INDEX idx_help_faq_topic ON help_faq(topic_id);
    CREATE UNIQUE INDEX idx_help_faq_ticket ON help_faq(source_ticket_id) WHERE source_ticket_id IS NOT NULL
  `],
  // 0.14.0 (étape 9, cycle de vie ; CYC-01, CYC-02, CYC-04, CLO-01) : passages permis en données (copiés de
  // config/cycle-de-vie.json, pour toute l'instance), libellés des états vus par le demandeur et envoyés à la GRC par
  // entité, historique de chaque fiche (auteur, date, état précédent, motif, canal), état courant daté, cause de la
  // panne et compte rendu des travaux à la clôture ; attente qui suspend le délai et temps suspendu cumulé, en minutes
  // ouvrables et calendaires (PRI-03, DV-119) ; passages du demandeur (acteur, condition) et compléments de la
  // demande (SUI-05, point 5) ; avis à la clôture et début du décompte des délais, remis à la réouverture (SUI-06,
  // point 6). Étape JavaScript : passages livrés, puis historique des demandes
  // déjà déposées (réception, et qualification si elle a eu lieu), lu de la fiche.
  ['012_cycle_de_vie', `
    CREATE TABLE demande_transitions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      de_etat TEXT NOT NULL CHECK (length(de_etat) BETWEEN 2 AND 30),
      vers_etat TEXT NOT NULL CHECK (length(vers_etat) BETWEEN 2 AND 30),
      permission TEXT NOT NULL CHECK (length(permission) BETWEEN 3 AND 60),
      acteur TEXT NOT NULL DEFAULT 'service' CHECK (acteur IN ('service', 'demandeur')),
      condition TEXT CHECK (condition IS NULL OR condition IN ('jamais_en_cours', 'delai_reouverture')),
      via TEXT CHECK (via IS NULL OR via IN ('qualifier')),
      motif_liste TEXT CHECK (motif_liste IS NULL OR length(motif_liste) BETWEEN 2 AND 40),
      commentaire TEXT NOT NULL DEFAULT 'interdit' CHECK (commentaire IN ('interdit', 'facultatif', 'obligatoire')),
      commentaire_public INTEGER NOT NULL DEFAULT 0 CHECK (commentaire_public IN (0, 1)),
      compte_rendu INTEGER NOT NULL DEFAULT 0 CHECK (compte_rendu IN (0, 1)),
      ordre INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (de_etat, vers_etat, acteur)
    );
    CREATE TABLE demande_complements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      texte TEXT NOT NULL CHECK (length(texte) BETWEEN 1 AND 2000),
      langue TEXT NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'nl')),
      canal TEXT NOT NULL DEFAULT 'ecran' CHECK (canal IN ('ecran', 'api', 'mcp', 'grc')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_demande_complements_demande ON demande_complements(demande_id, id);
    CREATE TABLE demande_avis (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      note INTEGER NOT NULL CHECK (note BETWEEN 1 AND 5),
      commentaire TEXT CHECK (commentaire IS NULL OR length(commentaire) BETWEEN 1 AND 2000),
      canal TEXT NOT NULL DEFAULT 'ecran' CHECK (canal IN ('ecran', 'api', 'mcp', 'grc')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_demande_avis_demande ON demande_avis(demande_id, id);
    CREATE INDEX idx_demande_avis_entite ON demande_avis(entite_id, created_at);
    CREATE TABLE demande_etats (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      code TEXT NOT NULL CHECK (length(code) BETWEEN 2 AND 30),
      libelle_fr TEXT NOT NULL CHECK (length(libelle_fr) BETWEEN 1 AND 100),
      libelle_nl TEXT NOT NULL CHECK (length(libelle_nl) BETWEEN 1 AND 100),
      grc_fr TEXT NOT NULL CHECK (length(grc_fr) BETWEEN 1 AND 100),
      grc_nl TEXT NOT NULL CHECK (length(grc_nl) BETWEEN 1 AND 100),
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, code)
    );
    CREATE TABLE demande_historique (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      de_etat TEXT CHECK (de_etat IS NULL OR length(de_etat) BETWEEN 2 AND 30),
      vers_etat TEXT NOT NULL CHECK (length(vers_etat) BETWEEN 2 AND 30),
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      motif_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      commentaire TEXT CHECK (commentaire IS NULL OR length(commentaire) BETWEEN 1 AND 2000),
      commentaire_public INTEGER NOT NULL DEFAULT 0 CHECK (commentaire_public IN (0, 1)),
      canal TEXT NOT NULL DEFAULT 'ecran' CHECK (canal IN ('ecran', 'api', 'mcp', 'grc', 'systeme')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_demande_historique_demande ON demande_historique(demande_id, id);
    CREATE INDEX idx_demande_historique_entite ON demande_historique(entite_id, vers_etat);
    ALTER TABLE demandes ADD COLUMN etat_depuis TEXT;
    ALTER TABLE demandes ADD COLUMN cause_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT;
    ALTER TABLE demandes ADD COLUMN compte_rendu TEXT CHECK (compte_rendu IS NULL OR length(compte_rendu) BETWEEN 1 AND 5000);
    ALTER TABLE demandes ADD COLUMN attente_suspend INTEGER NOT NULL DEFAULT 0 CHECK (attente_suspend IN (0, 1));
    ALTER TABLE demandes ADD COLUMN suspendu_ouvrable_min INTEGER NOT NULL DEFAULT 0 CHECK (suspendu_ouvrable_min >= 0);
    ALTER TABLE demandes ADD COLUMN suspendu_calendaire_min INTEGER NOT NULL DEFAULT 0 CHECK (suspendu_calendaire_min >= 0);
    ALTER TABLE demandes ADD COLUMN decompte_depuis TEXT
  `, (db) => {
    // 0.16.0 : seulement les passages de la 0.14.0 ; ceux des versions suivantes (« depuis ») arrivent au démarrage,
    // après les migrations qui les admettent (acteur « valideur », 014).
    require('./services/cycle').seedTransitions(db, { initiaux: true });
    db.prepare(`INSERT INTO demande_historique (demande_id, entite_id, de_etat, vers_etat, user_id, canal, created_at)
      SELECT id, entite_id, NULL, 'a_qualifier', demandeur_id, CASE WHEN canal = 'mcp' THEN 'mcp' ELSE 'ecran' END, created_at FROM demandes`).run();
    db.prepare(`INSERT INTO demande_historique (demande_id, entite_id, de_etat, vers_etat, user_id, canal, created_at)
      SELECT id, entite_id, 'a_qualifier', 'qualifiee', qualifiee_par, 'ecran', qualifiee_le FROM demandes WHERE qualifiee_le IS NOT NULL`).run();
    db.prepare("UPDATE demandes SET etat_depuis = COALESCE(qualifiee_le, created_at)").run();
  }],
  // 0.15.0 (étape 10, point 1 ; SUI-04, SEC-02) : fil de messages d'une demande entre le demandeur (ou le bénéficiaire)
  // et le service technique, et commentaires internes du service (interne = 1, jamais rendus au demandeur). Un message
  // ne se modifie ni ne se supprime. auteur : rôle de l'auteur au moment de l'envoi. texte facultatif quand le message
  // porte des pièces. Pièces d'un message : pièces jointes de la demande avec message_id ; avant l'envoi, la pièce
  // attend son message (attente_message = 1), lue et retirée par son seul auteur. Point 2 : dernier message lu par
  // personne et par demande (demande_messages_lus), pour « non lu » et le compteur « Messages à lire ». Point 3 : collègues
  // du service mentionnés dans une note interne (demande_mentions) ; une mention est « à voir » tant que la personne n'a
  // pas lu le fil jusqu'à ce message. Point 4 : modèles de réponse au demandeur par entité (modeles_reponse, GES-09).
  // Point 5 (SUI-09) : source d'un suivi, « Moi aussi » (personne concernée, avec sa remarque) ou abonnement (suivre une
  // demande vue, sans remarque) ; les suivis déjà en base sont des « Moi aussi ».
  ['013_messages', `
    CREATE TABLE demande_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      auteur TEXT NOT NULL CHECK (auteur IN ('demandeur', 'beneficiaire', 'service')),
      interne INTEGER NOT NULL DEFAULT 0 CHECK (interne IN (0, 1)),
      texte TEXT CHECK (texte IS NULL OR length(texte) BETWEEN 1 AND 4000),
      langue TEXT NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'nl')),
      canal TEXT NOT NULL DEFAULT 'ecran' CHECK (canal IN ('ecran', 'api', 'mcp', 'grc')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (interne = 0 OR auteur = 'service')
    );
    CREATE INDEX idx_demande_messages_demande ON demande_messages(demande_id, id);
    CREATE INDEX idx_demande_messages_entite ON demande_messages(entite_id, created_at);
    ALTER TABLE pieces_jointes ADD COLUMN message_id INTEGER REFERENCES demande_messages(id) ON DELETE RESTRICT;
    ALTER TABLE pieces_jointes ADD COLUMN attente_message INTEGER NOT NULL DEFAULT 0 CHECK (attente_message IN (0, 1));
    CREATE INDEX idx_pieces_message ON pieces_jointes(message_id);
    CREATE TABLE demande_messages_lus (
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      dernier_id INTEGER NOT NULL DEFAULT 0 CHECK (dernier_id >= 0),
      lu_le TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (demande_id, user_id)
    );
    CREATE TABLE demande_mentions (
      message_id INTEGER NOT NULL REFERENCES demande_messages(id) ON DELETE RESTRICT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY (message_id, user_id)
    );
    CREATE INDEX idx_demande_mentions_user ON demande_mentions(user_id);
    CREATE TABLE modeles_reponse (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      code TEXT CHECK (code IS NULL OR length(code) BETWEEN 2 AND 40),
      titre_fr TEXT NOT NULL CHECK (length(titre_fr) BETWEEN 1 AND 100),
      titre_nl TEXT NOT NULL CHECK (length(titre_nl) BETWEEN 1 AND 100),
      texte_fr TEXT NOT NULL CHECK (length(texte_fr) BETWEEN 1 AND 4000),
      texte_nl TEXT NOT NULL CHECK (length(texte_nl) BETWEEN 1 AND 4000),
      ordre INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE UNIQUE INDEX idx_modeles_reponse_code ON modeles_reponse(entite_id, code) WHERE code IS NOT NULL;
    CREATE INDEX idx_modeles_reponse_entite ON modeles_reponse(entite_id, is_active, ordre);
    ALTER TABLE demande_suiveurs ADD COLUMN source TEXT NOT NULL DEFAULT 'moi_aussi' CHECK (source IN ('moi_aussi', 'abonnement'))
  `],
  // 0.16.0 (étape 11 ; DEM-15, ROL-04) : services de chaque entité, réglés par l'administrateur, avec leur valideur
  // (chef de service) et un suppléant pour une période ; service de chaque compte (dans son entité) ; service du
  // demandeur noté sur la demande au dépôt (le valideur de la demande se lit par lui). Passages du valideur : la table
  // des passages est recréée pour admettre l'acteur « valideur » (une contrainte CHECK ne se modifie pas en SQLite) ;
  // les passages en base, désactivés compris, sont recopiés tels quels, les nouveaux sont ajoutés au démarrage.
  // Étape 12 (même version) : passages faits par une route propre (via « fusionner », « decouper »), demande dans
  // laquelle une demande a été regroupée (GES-06, fusion) et demande d'origine d'une demande découpée.
  ['014_validation', `
    CREATE TABLE services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      code TEXT NOT NULL CHECK (length(code) BETWEEN 2 AND 30),
      nom_fr TEXT NOT NULL CHECK (length(nom_fr) BETWEEN 1 AND 150),
      nom_nl TEXT NOT NULL CHECK (length(nom_nl) BETWEEN 1 AND 150),
      valideur_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      suppleant_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      suppleant_du TEXT CHECK (suppleant_du IS NULL OR length(suppleant_du) = 10),
      suppleant_au TEXT CHECK (suppleant_au IS NULL OR length(suppleant_au) = 10),
      ordre INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, code),
      CHECK ((suppleant_id IS NULL AND suppleant_du IS NULL AND suppleant_au IS NULL)
        OR (suppleant_id IS NOT NULL AND suppleant_du IS NOT NULL AND suppleant_au IS NOT NULL AND suppleant_du <= suppleant_au))
    );
    CREATE INDEX idx_services_entite ON services(entite_id, is_active, ordre);
    ALTER TABLE users ADD COLUMN service_id INTEGER REFERENCES services(id) ON DELETE SET NULL;
    ALTER TABLE demandes ADD COLUMN service_id INTEGER REFERENCES services(id) ON DELETE RESTRICT;
    CREATE INDEX idx_demandes_service ON demandes(service_id, etat);
    ALTER TABLE demandes ADD COLUMN fusionnee_dans INTEGER REFERENCES demandes(id) ON DELETE RESTRICT;
    ALTER TABLE demandes ADD COLUMN issue_de INTEGER REFERENCES demandes(id) ON DELETE RESTRICT;
    CREATE INDEX idx_demandes_fusionnee ON demandes(fusionnee_dans);
    CREATE INDEX idx_demandes_issue ON demandes(issue_de);
    CREATE TABLE demande_transitions_014 (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      de_etat TEXT NOT NULL CHECK (length(de_etat) BETWEEN 2 AND 30),
      vers_etat TEXT NOT NULL CHECK (length(vers_etat) BETWEEN 2 AND 30),
      permission TEXT NOT NULL CHECK (length(permission) BETWEEN 3 AND 60),
      acteur TEXT NOT NULL DEFAULT 'service' CHECK (acteur IN ('service', 'demandeur', 'valideur')),
      condition TEXT CHECK (condition IS NULL OR condition IN ('jamais_en_cours', 'delai_reouverture')),
      via TEXT CHECK (via IS NULL OR via IN ('qualifier', 'fusionner', 'decouper')),
      motif_liste TEXT CHECK (motif_liste IS NULL OR length(motif_liste) BETWEEN 2 AND 40),
      commentaire TEXT NOT NULL DEFAULT 'interdit' CHECK (commentaire IN ('interdit', 'facultatif', 'obligatoire')),
      commentaire_public INTEGER NOT NULL DEFAULT 0 CHECK (commentaire_public IN (0, 1)),
      compte_rendu INTEGER NOT NULL DEFAULT 0 CHECK (compte_rendu IN (0, 1)),
      ordre INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (de_etat, vers_etat, acteur)
    );
    INSERT INTO demande_transitions_014 (id, de_etat, vers_etat, permission, acteur, condition, via, motif_liste, commentaire, commentaire_public, compte_rendu, ordre, is_active, created_at)
      SELECT id, de_etat, vers_etat, permission, acteur, condition, via, motif_liste, commentaire, commentaire_public, compte_rendu, ordre, is_active, created_at FROM demande_transitions;
    DROP TABLE demande_transitions;
    ALTER TABLE demande_transitions_014 RENAME TO demande_transitions
  `],
  // 0.17.0 (étape 13 ; NOT-01, NOT-02, NOT-06) : notifications de la cloche. Une ligne par personne et par événement,
  // dans l'entité de l'objet ; seulement des codes, un numéro et l'adresse de l'écran (aucun texte libre, aucun nom) ;
  // le texte se compose à la lecture depuis config/notifications.json. lue_le : NULL tant que la personne ne l'a pas lue.
  // Point 2 (NOT-02, NOT-04) : courriels, file d'envoi et journal de chaque envoi avec son résultat (standard, section 7,
  // « Règles communes ») ; en mode test, rien ne part : le courriel est retenu ici, lisible par l'administrateur.
  // Point 3 (NOT-04, LNG-05) : modèles de courriel de l'instance, un par événement ou variante, FR et NL ; les modèles
  // livrés (config/modeles-courriel.json) sont créés s'ils manquent, jamais remplacés.
  // Point 6 (PRI-03, E-35) : alertes d'échéance déjà envoyées, une par demande, type et échéance (une échéance qui
  // change refait une alerte).
  ['015_notifications', `
    CREATE TABLE notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      evenement TEXT NOT NULL CHECK (length(evenement) BETWEEN 3 AND 60),
      variante TEXT NOT NULL DEFAULT 'defaut' CHECK (length(variante) BETWEEN 2 AND 30),
      objet TEXT NOT NULL CHECK (objet IN ('demande', 'ticket', 'reservation', 'pret', 'controle')),
      objet_id INTEGER NOT NULL CHECK (objet_id >= 1),
      numero TEXT NOT NULL CHECK (length(numero) BETWEEN 1 AND 40),
      lien TEXT NOT NULL CHECK (substr(lien, 1, 1) = '/' AND length(lien) BETWEEN 1 AND 200),
      lue_le TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_notifications_user ON notifications(user_id, entite_id, lue_le, id);
    CREATE INDEX idx_notifications_created ON notifications(created_at);
    CREATE TABLE courriels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER REFERENCES entites(id) ON DELETE RESTRICT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      destinataire TEXT NOT NULL CHECK (length(destinataire) BETWEEN 3 AND 254),
      langue TEXT NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'nl')),
      evenement TEXT NOT NULL CHECK (length(evenement) BETWEEN 3 AND 60),
      objet TEXT CHECK (objet IS NULL OR objet IN ('demande', 'ticket', 'reservation', 'pret', 'controle')),
      objet_id INTEGER,
      numero TEXT CHECK (numero IS NULL OR length(numero) BETWEEN 1 AND 40),
      sujet TEXT NOT NULL CHECK (length(sujet) BETWEEN 1 AND 200),
      corps TEXT NOT NULL CHECK (length(corps) BETWEEN 1 AND 10000),
      mode TEXT NOT NULL CHECK (mode IN ('test', 'smtp')),
      etat TEXT NOT NULL CHECK (etat IN ('test', 'en_attente', 'envoye', 'echec')),
      essais INTEGER NOT NULL DEFAULT 0 CHECK (essais >= 0),
      prochain_essai TEXT,
      erreur TEXT CHECK (erreur IS NULL OR length(erreur) BETWEEN 1 AND 60),
      envoye_le TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK ((mode = 'test') = (etat = 'test'))
    );
    CREATE INDEX idx_courriels_etat ON courriels(etat, prochain_essai);
    CREATE INDEX idx_courriels_created ON courriels(created_at);
    CREATE TABLE modeles_courriel (
      code TEXT PRIMARY KEY CHECK (length(code) BETWEEN 3 AND 60),
      sujet_fr TEXT NOT NULL CHECK (length(sujet_fr) BETWEEN 1 AND 150),
      sujet_nl TEXT NOT NULL CHECK (length(sujet_nl) BETWEEN 1 AND 150),
      corps_fr TEXT NOT NULL CHECK (length(corps_fr) BETWEEN 1 AND 4000),
      corps_nl TEXT NOT NULL CHECK (length(corps_nl) BETWEEN 1 AND 4000),
      retabli INTEGER NOT NULL DEFAULT 0 CHECK (retabli IN (0, 1)),
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT
    );
    CREATE TABLE demande_alertes (
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      type TEXT NOT NULL CHECK (type IN ('proche', 'retard')),
      echeance_le TEXT NOT NULL CHECK (length(echeance_le) = 19),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (demande_id, type, echeance_le)
    )
  `, (db) => {
    // Retards déjà là au passage en 0.17.0 : notés comme signalés, sans avis (le tableau de bord les compte) ; seuls les
    // nouveaux retards font une alerte (services/avis.js, règle 8).
    require('./services/avis').rattraper(db);
  }],
  // 0.19.0 (étape 15, point 2 ; ROL-05, DV-28, DV-155) : équipes de l'entité, leurs membres et leur horaire, corps de
  // métier et compétences de chaque ouvrier. Un horaire d'équipe a au plus un créneau par jour (1 = lundi … 7 = dimanche,
  // heures de Bruxelles « HH:MM ») ; une équipe sans créneau suit l'horaire de l'entité. Profil d'un ouvrier propre à
  // chaque entité (les listes de valeurs le sont) ; corps de métier et compétences sont des valeurs de listes_valeurs
  // (listes corps_metier et competence), contrôlées par le service.
  // Point 4 (REF-06, GES-04) : corps de métier par défaut d'une catégorie (une nature sans le sien prend celui de son
  // domaine) et corps de métier noté à la qualification d'une demande. Étape JavaScript : sur une installation existante,
  // les catégories livrées reçoivent le corps de métier du catalogue (config/categories.json), seulement s'il est vide.
  // Point 3 (REF-07) : prestataires externes de l'entité, leurs coordonnées, la référence libre de leur marché ou contrat
  // de maintenance (EXT-03 : aucun échange avec 3P Procura) et leurs corps de métier. Numéro d'entreprise belge rangé
  // sous la forme 0123.456.789, unique dans l'entité quand il est donné.
  ['016_equipes_prestataires', `
    CREATE TABLE equipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      code TEXT NOT NULL CHECK (length(code) BETWEEN 2 AND 20),
      nom_fr TEXT NOT NULL CHECK (length(nom_fr) BETWEEN 1 AND 100),
      nom_nl TEXT NOT NULL CHECK (length(nom_nl) BETWEEN 1 AND 100),
      chef_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      ordre INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, code)
    );
    CREATE TABLE equipe_membres (
      equipe_id INTEGER NOT NULL REFERENCES equipes(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (equipe_id, user_id)
    );
    CREATE INDEX idx_equipe_membres_user ON equipe_membres(user_id);
    CREATE TABLE equipe_horaires (
      equipe_id INTEGER NOT NULL REFERENCES equipes(id) ON DELETE CASCADE,
      jour INTEGER NOT NULL CHECK (jour BETWEEN 1 AND 7),
      debut TEXT NOT NULL CHECK (length(debut) = 5 AND debut GLOB '[0-2][0-9]:[0-5][0-9]'),
      fin TEXT NOT NULL CHECK (length(fin) = 5 AND fin GLOB '[0-2][0-9]:[0-5][0-9]'),
      PRIMARY KEY (equipe_id, jour),
      CHECK (debut < fin)
    );
    CREATE TABLE ouvrier_profils (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      corps_metier_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, entite_id)
    );
    CREATE TABLE ouvrier_competences (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      valeur_id INTEGER NOT NULL REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      PRIMARY KEY (user_id, entite_id, valeur_id)
    );
    CREATE TABLE prestataires (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      nom TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 150),
      numero_entreprise TEXT CHECK (numero_entreprise IS NULL OR (length(numero_entreprise) = 12 AND numero_entreprise GLOB '[01][0-9][0-9][0-9].[0-9][0-9][0-9].[0-9][0-9][0-9]')),
      langue TEXT NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'nl')),
      contact_nom TEXT CHECK (contact_nom IS NULL OR length(contact_nom) <= 100),
      telephone TEXT CHECK (telephone IS NULL OR length(telephone) <= 30),
      courriel TEXT CHECK (courriel IS NULL OR length(courriel) BETWEEN 3 AND 254),
      adresse TEXT CHECK (adresse IS NULL OR length(adresse) <= 200),
      code_postal TEXT CHECK (code_postal IS NULL OR length(code_postal) <= 10),
      commune TEXT CHECK (commune IS NULL OR length(commune) <= 100),
      reference_marche TEXT CHECK (reference_marche IS NULL OR length(reference_marche) <= 100),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE UNIQUE INDEX idx_prestataires_numero ON prestataires(entite_id, numero_entreprise) WHERE numero_entreprise IS NOT NULL;
    CREATE TABLE prestataire_corps (
      prestataire_id INTEGER NOT NULL REFERENCES prestataires(id) ON DELETE CASCADE,
      valeur_id INTEGER NOT NULL REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      PRIMARY KEY (prestataire_id, valeur_id)
    );
    ALTER TABLE categories ADD COLUMN corps_metier_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT;
    ALTER TABLE demandes ADD COLUMN corps_metier_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT
  `, () => {
    const listes = require('./services/listes-valeurs');
    const categories = require('./services/categories');
    for (const e of wrapped.prepare('SELECT id FROM entites WHERE is_active = 1').all()) {
      listes.seedEntite(e.id);
      categories.corpsLivres(e.id);
    }
  }],
  // 0.20.0 (étape 16, point 1 ; CYC-03, GES-04, DV-160) : tâches (ordres de travail) d'une demande, numérotées dans la
  // demande ; corps de métier (liste corps_metier), durée estimée (comme à la qualification), état, motif d'annulation
  // ou état de la demande qui les a annulées en se fermant. Aucune suppression : une tâche s'annule.
  // Point 2 (PLA-01, DV-161) : affectation à une équipe (equipe_id) ou à un ou plusieurs ouvriers (tache_ouvriers), jamais
  // les deux ; date prévue (AAAA-MM-JJ) et heure de début (HH:MM, heure de Bruxelles, seulement avec une date). La table
  // des passages est refaite à l'identique (comme en 014) pour admettre via « affecter » (Qualifiée ↔ Planifiée, DV-161) ;
  // les passages nouveaux sont ajoutés au démarrage par seedTransitions, un passage désactivé en base restant désactivé.
  ['017_taches', `
    CREATE TABLE demande_taches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      rang INTEGER NOT NULL CHECK (rang >= 1),
      titre TEXT NOT NULL CHECK (length(titre) BETWEEN 3 AND 200),
      consignes TEXT CHECK (consignes IS NULL OR length(consignes) <= 2000),
      corps_metier_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      duree_estimee_min INTEGER CHECK (duree_estimee_min IS NULL OR duree_estimee_min BETWEEN 15 AND 10080),
      etat TEXT NOT NULL DEFAULT 'a_faire' CHECK (etat IN ('a_faire', 'en_cours', 'terminee', 'annulee')),
      motif_annulation TEXT CHECK (motif_annulation IS NULL OR length(motif_annulation) <= 500),
      annulation_auto TEXT,
      equipe_id INTEGER REFERENCES equipes(id) ON DELETE RESTRICT,
      date_prevue TEXT CHECK (date_prevue IS NULL OR (length(date_prevue) = 10 AND date_prevue GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')),
      heure_debut TEXT CHECK (heure_debut IS NULL OR (length(heure_debut) = 5 AND heure_debut GLOB '[0-2][0-9]:[0-5][0-9]')),
      etat_depuis TEXT NOT NULL DEFAULT (datetime('now')),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (demande_id, rang),
      CHECK (heure_debut IS NULL OR date_prevue IS NOT NULL)
    );
    CREATE INDEX idx_taches_entite_etat ON demande_taches(entite_id, etat);
    CREATE INDEX idx_taches_date ON demande_taches(entite_id, date_prevue);
    CREATE TABLE tache_ouvriers (
      tache_id INTEGER NOT NULL REFERENCES demande_taches(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (tache_id, user_id)
    );
    CREATE INDEX idx_tache_ouvriers_user ON tache_ouvriers(user_id);
    CREATE TABLE demande_transitions_017 (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      de_etat TEXT NOT NULL CHECK (length(de_etat) BETWEEN 2 AND 30),
      vers_etat TEXT NOT NULL CHECK (length(vers_etat) BETWEEN 2 AND 30),
      permission TEXT NOT NULL CHECK (length(permission) BETWEEN 3 AND 60),
      acteur TEXT NOT NULL DEFAULT 'service' CHECK (acteur IN ('service', 'demandeur', 'valideur')),
      condition TEXT CHECK (condition IS NULL OR condition IN ('jamais_en_cours', 'delai_reouverture')),
      via TEXT CHECK (via IS NULL OR via IN ('qualifier', 'fusionner', 'decouper', 'affecter')),
      motif_liste TEXT CHECK (motif_liste IS NULL OR length(motif_liste) BETWEEN 2 AND 40),
      commentaire TEXT NOT NULL DEFAULT 'interdit' CHECK (commentaire IN ('interdit', 'facultatif', 'obligatoire')),
      commentaire_public INTEGER NOT NULL DEFAULT 0 CHECK (commentaire_public IN (0, 1)),
      compte_rendu INTEGER NOT NULL DEFAULT 0 CHECK (compte_rendu IN (0, 1)),
      ordre INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (de_etat, vers_etat, acteur)
    );
    INSERT INTO demande_transitions_017 (id, de_etat, vers_etat, permission, acteur, condition, via, motif_liste, commentaire, commentaire_public, compte_rendu, ordre, is_active, created_at)
      SELECT id, de_etat, vers_etat, permission, acteur, condition, via, motif_liste, commentaire, commentaire_public, compte_rendu, ordre, is_active, created_at FROM demande_transitions;
    DROP TABLE demande_transitions;
    ALTER TABLE demande_transitions_017 RENAME TO demande_transitions
  `],
  // 0.21.0 (étape 17, point 5 ; SUI-03) : date prévue connue du demandeur, date d'avant et moment du changement.
  // 0.21.0 (étape 17, point 2 ; PLA-04) : indisponibilités des ouvriers (période, journée ou demi-journée, motif en liste
  // fermée, aucun texte libre ; voir services/indisponibilites.js).
  // 0.21.0 (étape 17, point 1 ; R5 de la recette de la 0.20.0, DV-164) : heures réelles d'une tâche, en UTC
  // (« AAAA-MM-JJ HH:MM:SS ») : début noté au démarrage, fin à la fin ; une tâche terminée sans avoir été démarrée reçoit
  // les deux heures saisies. Les tâches déjà terminées restent sans heure. Le contrôle « fin après début » est fait par le
  // service (une colonne ajoutée ne peut pas porter de contrainte sur deux colonnes).
  ['018_planning', `
    ALTER TABLE demande_taches ADD COLUMN debut_reel TEXT CHECK (debut_reel IS NULL OR (length(debut_reel) = 19 AND debut_reel GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9] [0-2][0-9]:[0-5][0-9]:[0-5][0-9]'));
    ALTER TABLE demande_taches ADD COLUMN fin_reelle TEXT CHECK (fin_reelle IS NULL OR (length(fin_reelle) = 19 AND fin_reelle GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9] [0-2][0-9]:[0-5][0-9]:[0-5][0-9]'));
    CREATE TABLE indisponibilites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      du TEXT NOT NULL CHECK (length(du) = 10 AND du GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      au TEXT NOT NULL CHECK (length(au) = 10 AND au GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      periode TEXT NOT NULL DEFAULT 'journee' CHECK (periode IN ('journee', 'matin', 'apres_midi')),
      motif TEXT NOT NULL CHECK (motif IN ('conge', 'formation', 'autre')),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (au >= du),
      CHECK (periode = 'journee' OR au = du)
    );
    CREATE INDEX idx_indispo_entite_dates ON indisponibilites(entite_id, du, au);
    CREATE INDEX idx_indispo_user ON indisponibilites(user_id, du);
    ALTER TABLE demandes ADD COLUMN date_prevue_connue TEXT;
    ALTER TABLE demandes ADD COLUMN date_prevue_avant TEXT;
    ALTER TABLE demandes ADD COLUMN date_prevue_modifiee_le TEXT
  `, (db) => {
    // 0.21.0 (point 5, SUI-03) : date prévue déjà connue du demandeur (première date des tâches ouvertes), pour qu'un
    // changement après la mise à jour soit dit comme tel ; aucune mention de modification pour les dates déjà là.
    db.prepare(`UPDATE demandes SET date_prevue_connue = (SELECT MIN(t.date_prevue) FROM demande_taches t
      WHERE t.demande_id = demandes.id AND t.etat IN ('a_faire', 'en_cours') AND t.date_prevue IS NOT NULL)`).run();
  }],
  // 0.22.0 (étape 18, point 2 ; OUV-02, OUV-03, DV-210) : pauses d'une tâche en cours ; accès et clé d'un lieu ; téléphone
  // facultatif d'un compte, saisi par la personne dans son profil.
  ['019_interventions', `
    CREATE TABLE tache_pauses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tache_id INTEGER NOT NULL REFERENCES demande_taches(id) ON DELETE CASCADE,
      debut TEXT NOT NULL CHECK (length(debut) = 19 AND debut GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9] [0-2][0-9]:[0-5][0-9]:[0-5][0-9]'),
      fin TEXT CHECK (fin IS NULL OR (length(fin) = 19 AND fin GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9] [0-2][0-9]:[0-5][0-9]:[0-5][0-9]')),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (fin IS NULL OR fin >= debut)
    );
    CREATE INDEX idx_tache_pauses_tache ON tache_pauses(tache_id, debut);
    ALTER TABLE lieux ADD COLUMN acces TEXT CHECK (acces IS NULL OR length(acces) BETWEEN 1 AND 500);
    ALTER TABLE users ADD COLUMN telephone TEXT CHECK (telephone IS NULL OR length(telephone) BETWEEN 1 AND 30);
    CREATE TABLE tache_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      tache_id INTEGER NOT NULL REFERENCES demande_taches(id) ON DELETE RESTRICT,
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      moment TEXT NOT NULL CHECK (moment IN ('avant', 'apres')),
      auteur_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      fichier TEXT NOT NULL UNIQUE CHECK (length(fichier) BETWEEN 36 AND 40),
      type TEXT NOT NULL CHECK (type IN ('image/jpeg', 'image/png')),
      octets INTEGER NOT NULL CHECK (octets > 0),
      largeur INTEGER CHECK (largeur IS NULL OR largeur > 0),
      hauteur INTEGER CHECK (hauteur IS NULL OR hauteur > 0),
      canal TEXT NOT NULL DEFAULT 'ecran' CHECK (canal IN ('ecran', 'mcp', 'api')),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_tache_photos_tache ON tache_photos(tache_id, moment, id);
    CREATE INDEX idx_tache_photos_demande ON tache_photos(demande_id)
  `],
  // Version 0.22.0 (étape 18, point 7 ; AID-01, standard section 13.2, M-06) : documents de référence de l'aide, déposés
  // par le responsable, visibles par rôle ; un fichier par langue (fr, nl ou fr_nl), chaque dépôt garde les précédents.
  ['020_documents', `
    CREATE TABLE documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      categorie_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      titre_fr TEXT NOT NULL CHECK (length(titre_fr) BETWEEN 1 AND 200),
      titre_nl TEXT NOT NULL CHECK (length(titre_nl) BETWEEN 1 AND 200),
      description_fr TEXT CHECK (description_fr IS NULL OR length(description_fr) BETWEEN 1 AND 1000),
      description_nl TEXT CHECK (description_nl IS NULL OR length(description_nl) BETWEEN 1 AND 1000),
      lien TEXT CHECK (lien IS NULL OR (length(lien) BETWEEN 9 AND 500 AND lien LIKE 'https://%')),
      roles TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(roles) AND json_type(roles) = 'array'),
      date_document TEXT CHECK (date_document IS NULL OR date_document GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT CHECK (motif_desactivation IS NULL OR length(motif_desactivation) BETWEEN 1 AND 500),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_documents_entite ON documents(entite_id, is_active);
    CREATE TABLE document_fichiers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER NOT NULL REFERENCES documents(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      langue TEXT NOT NULL CHECK (langue IN ('fr', 'nl', 'fr_nl')),
      fichier TEXT NOT NULL UNIQUE CHECK (length(fichier) BETWEEN 36 AND 40),
      nom TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 120),
      type TEXT NOT NULL CHECK (type IN ('image/jpeg', 'image/png', 'application/pdf')),
      octets INTEGER NOT NULL CHECK (octets > 0),
      canal TEXT NOT NULL DEFAULT 'ecran' CHECK (canal IN ('ecran', 'mcp', 'api')),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_document_fichiers_doc ON document_fichiers(document_id, langue, id)
  `],
  // Version 0.23.0 (étape 19, point 1 ; OUV-04, CLO-01) : compte rendu de l'intervenant sur la tâche (texte libre, jamais au
  // demandeur), qui l'a écrit en dernier, quand, et s'il agissait comme service technique (correction du gestionnaire).
  // Point 2 (OUV-05) : tâche mise en attente par l'intervenant, motif (liste « motif_attente »), depuis quand, commentaire.
  // Point 3 (OUV-08) : demande signalée sur place pendant une tâche (origine_tache_id).
  // Point 4 (OUV-09) : signature exigée par catégorie (NULL pour une nature : celle de son domaine ; un domaine la porte) ;
  // signature du responsable du local sur une tâche (une par tâche, image PNG sous un nom généré, nom du signataire).
  ['021_etape19', `
    ALTER TABLE demande_taches ADD COLUMN compte_rendu TEXT CHECK (compte_rendu IS NULL OR length(compte_rendu) BETWEEN 1 AND 2000);
    ALTER TABLE demande_taches ADD COLUMN compte_rendu_le TEXT;
    ALTER TABLE demande_taches ADD COLUMN compte_rendu_par INTEGER REFERENCES users(id) ON DELETE SET NULL;
    ALTER TABLE demande_taches ADD COLUMN compte_rendu_service INTEGER NOT NULL DEFAULT 0 CHECK (compte_rendu_service IN (0, 1));
    ALTER TABLE demande_taches ADD COLUMN attente_motif_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT;
    ALTER TABLE demande_taches ADD COLUMN attente_depuis TEXT;
    ALTER TABLE demande_taches ADD COLUMN attente_commentaire TEXT CHECK (attente_commentaire IS NULL OR length(attente_commentaire) BETWEEN 1 AND 500);
    ALTER TABLE demandes ADD COLUMN origine_tache_id INTEGER REFERENCES demande_taches(id) ON DELETE SET NULL;
    ALTER TABLE categories ADD COLUMN signature INTEGER CHECK (signature IS NULL OR signature IN (0, 1));
    UPDATE categories SET signature = 0 WHERE parent_id IS NULL;
    CREATE TABLE tache_signatures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      tache_id INTEGER NOT NULL UNIQUE REFERENCES demande_taches(id) ON DELETE RESTRICT,
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      signataire TEXT NOT NULL CHECK (length(signataire) BETWEEN 2 AND 120),
      auteur_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      fichier TEXT NOT NULL UNIQUE CHECK (length(fichier) BETWEEN 36 AND 40),
      octets INTEGER NOT NULL CHECK (octets > 0),
      largeur INTEGER CHECK (largeur IS NULL OR largeur > 0),
      hauteur INTEGER CHECK (hauteur IS NULL OR hauteur > 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_tache_signatures_demande ON tache_signatures(demande_id)
  `],
  // Version 0.24.0 (étape 20, point 2 ; OUV-07) : actions faites sans réseau sur le téléphone et envoyées plus tard ; une
  // ligne par personne et par identifiant d'action (X-Action-Id) avec la réponse rendue, pour qu'une action renvoyée ne
  // soit jamais refaite. Statut NULL pendant le traitement. Lignes effacées après 7 jours (routes/actions-appareil.js).
  ['022_etape20', `
    CREATE TABLE actions_appareil (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      cle TEXT NOT NULL CHECK (length(cle) = 36),
      route TEXT NOT NULL CHECK (length(route) BETWEEN 1 AND 200),
      fait_le TEXT,
      statut INTEGER CHECK (statut IS NULL OR statut BETWEEN 100 AND 599),
      reponse_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, cle)
    );
    CREATE INDEX idx_actions_appareil_date ON actions_appareil(created_at)
  `],
  // Version 0.25.0 (étape 21 A, point 1 ; EXT-01 à EXT-03, PLA-07) : tâche confiée à un prestataire de l'entité (jamais
  // avec une équipe ou des ouvriers), référence libre du bon de commande ou du marché (lien avec 3P Procura, EXT-03), coûts
  // prévu et réel en centimes ; rapports du prestataire joints à la tâche (PDF ou photo, chaque dépôt garde les précédents) ;
  // envois de la tâche au prestataire par courriel ; pièces jointes d'un courriel (bon de travail PDF généré, photos
  // choisies), en JSON : nom, type, octets, fichier, genere (1 : fichier créé pour ce courriel, effacé avec lui).
  // Point 2 (NOT-03, NOT-05, PLA-09, RGPD-11) : préférences de notification par personne et par événement (cloche,
  // courriel ; absence de ligne = tout reçu), résumé quotidien choisi par la personne et avis qui l'attendent ; gardes
  // (personne de garde de l'entité, début et fin en heure de Bruxelles « AAAA-MM-JJ HH:MM ») et demandes déjà signalées à
  // la garde ; envoi au prestataire avec ou sans le nom du demandeur (RGPD-11, sans par défaut).
  ['023_etape21a', `
    ALTER TABLE demande_taches ADD COLUMN prestataire_id INTEGER REFERENCES prestataires(id) ON DELETE RESTRICT;
    ALTER TABLE demande_taches ADD COLUMN prestation_reference TEXT CHECK (prestation_reference IS NULL OR length(prestation_reference) BETWEEN 1 AND 100);
    ALTER TABLE demande_taches ADD COLUMN cout_prevu_cents INTEGER CHECK (cout_prevu_cents IS NULL OR cout_prevu_cents BETWEEN 0 AND 1000000000);
    ALTER TABLE demande_taches ADD COLUMN cout_reel_cents INTEGER CHECK (cout_reel_cents IS NULL OR cout_reel_cents BETWEEN 0 AND 1000000000);
    CREATE INDEX idx_taches_prestataire ON demande_taches(prestataire_id);
    CREATE TABLE tache_rapports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      tache_id INTEGER NOT NULL REFERENCES demande_taches(id) ON DELETE RESTRICT,
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      prestataire_id INTEGER REFERENCES prestataires(id) ON DELETE SET NULL,
      fichier TEXT NOT NULL UNIQUE CHECK (length(fichier) BETWEEN 36 AND 40),
      nom TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 120),
      type TEXT NOT NULL CHECK (type IN ('image/jpeg', 'image/png', 'application/pdf')),
      octets INTEGER NOT NULL CHECK (octets > 0),
      canal TEXT NOT NULL DEFAULT 'ecran' CHECK (canal IN ('ecran', 'mcp', 'api')),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_tache_rapports_tache ON tache_rapports(tache_id, id);
    CREATE TABLE tache_envois (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      tache_id INTEGER NOT NULL REFERENCES demande_taches(id) ON DELETE RESTRICT,
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      prestataire_id INTEGER REFERENCES prestataires(id) ON DELETE SET NULL,
      destinataire TEXT NOT NULL CHECK (length(destinataire) BETWEEN 3 AND 254),
      langue TEXT NOT NULL CHECK (langue IN ('fr', 'nl')),
      photos INTEGER NOT NULL DEFAULT 0 CHECK (photos BETWEEN 0 AND 10),
      message_donne INTEGER NOT NULL DEFAULT 0 CHECK (message_donne IN (0, 1)),
      demandeur_transmis INTEGER NOT NULL DEFAULT 0 CHECK (demandeur_transmis IN (0, 1)),
      courriel_id INTEGER,
      mode TEXT NOT NULL CHECK (mode IN ('test', 'smtp')),
      canal TEXT NOT NULL DEFAULT 'ecran' CHECK (canal IN ('ecran', 'mcp', 'api')),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_tache_envois_tache ON tache_envois(tache_id, id);
    ALTER TABLE courriels ADD COLUMN pieces TEXT CHECK (pieces IS NULL OR json_valid(pieces));
    CREATE TABLE notification_preferences (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      evenement TEXT NOT NULL CHECK (length(evenement) BETWEEN 3 AND 60),
      cloche INTEGER NOT NULL DEFAULT 1 CHECK (cloche IN (0, 1)),
      courriel INTEGER NOT NULL DEFAULT 1 CHECK (courriel IN (0, 1)),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, evenement)
    );
    CREATE TABLE notification_reglages (
      user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      resume_quotidien INTEGER NOT NULL DEFAULT 0 CHECK (resume_quotidien IN (0, 1)),
      resume_dernier TEXT CHECK (resume_dernier IS NULL OR length(resume_dernier) = 10),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE resume_elements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      entite_id INTEGER REFERENCES entites(id) ON DELETE CASCADE,
      evenement TEXT NOT NULL CHECK (length(evenement) BETWEEN 3 AND 60),
      variante TEXT NOT NULL DEFAULT 'defaut' CHECK (length(variante) BETWEEN 1 AND 30),
      objet TEXT NOT NULL CHECK (objet IN ('demande', 'ticket')),
      objet_id INTEGER NOT NULL,
      numero TEXT NOT NULL CHECK (length(numero) BETWEEN 1 AND 40),
      lien TEXT NOT NULL CHECK (length(lien) BETWEEN 1 AND 200),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_resume_elements_user ON resume_elements(user_id, id);
    CREATE TABLE gardes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      debut TEXT NOT NULL CHECK (length(debut) = 16 AND debut GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9] [0-2][0-9]:[0-5][0-9]'),
      fin TEXT NOT NULL CHECK (length(fin) = 16 AND fin GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9] [0-2][0-9]:[0-5][0-9]'),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (fin > debut)
    );
    CREATE INDEX idx_gardes_entite ON gardes(entite_id, debut, fin);
    CREATE INDEX idx_gardes_user ON gardes(user_id, debut);
    CREATE TABLE garde_alertes (
      demande_id INTEGER PRIMARY KEY REFERENCES demandes(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      personnes INTEGER NOT NULL DEFAULT 0 CHECK (personnes >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `],
  // Version 0.26.0 (étape 21 B, point 0 ; PRI-04) : escalades au responsable d'une demande P1 ou P2 qui n'est pas prise
  // en charge dans son délai ; une ligne par demande et par échéance de prise en charge (une réouverture en refait une).
  // Au passage, les demandes déjà hors délai sont notées sans avis (pas de rafale le jour de la mise à jour).
  // Point 1 (GES-10, PRI-05, DEM-14) : fiche fille liée à sa mère (mere_id) ; impact et urgence notés à la qualification ;
  // modèles de demandes fréquentes par entité (titre, catégorie, début de description, FR et NL).
  ['024_etape21b', `
    ALTER TABLE demandes ADD COLUMN mere_id INTEGER REFERENCES demandes(id) ON DELETE RESTRICT;
    ALTER TABLE demandes ADD COLUMN impact TEXT CHECK (impact IS NULL OR impact IN ('personne', 'service', 'batiment'));
    ALTER TABLE demandes ADD COLUMN urgence TEXT CHECK (urgence IS NULL OR urgence IN ('faible', 'moyenne', 'forte'));
    CREATE INDEX idx_demandes_mere ON demandes(mere_id) WHERE mere_id IS NOT NULL;
    CREATE TABLE modeles_demande (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      titre_fr TEXT NOT NULL CHECK (length(titre_fr) BETWEEN 2 AND 80),
      titre_nl TEXT NOT NULL CHECK (length(titre_nl) BETWEEN 2 AND 80),
      categorie_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      description_fr TEXT CHECK (description_fr IS NULL OR length(description_fr) BETWEEN 1 AND 1000),
      description_nl TEXT CHECK (description_nl IS NULL OR length(description_nl) BETWEEN 1 AND 1000),
      ordre INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_modeles_demande_entite ON modeles_demande(entite_id, is_active, ordre);
    CREATE TABLE demande_escalades (
      demande_id INTEGER NOT NULL REFERENCES demandes(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      echeance_le TEXT NOT NULL CHECK (length(echeance_le) = 19),
      personnes INTEGER NOT NULL DEFAULT 0 CHECK (personnes >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (demande_id, echeance_le)
    )
  `, (db) => {
    require('./services/avis').rattraperEscalades(db);
  }],
  // Version 0.27.0 (étape 22, point 1 ; SAL-01, SAL-02) : salles réservables. Une salle est un local du patrimoine (son
  // nom et sa photo restent ceux du lieu) avec ses règles de réservation : confirmation immédiate ou validation (SAL-05),
  // accès des personnes à mobilité réduite, règles d'accès FR et NL, tampons avant et après (SAL-06), durée minimale et
  // maximale, délai de prévenance minimal (heures) et maximal (jours) (SAL-03), délai d'annulation (SAL-12). Capacité par
  // configuration et équipements : valeurs des listes « configuration_salle » et « equipement_salle » de l'entité.
  // Horaires d'ouverture : un créneau par jour de la semaine (jour absent : fermée ; fin « 24:00 » admise).
  // Point 2 (étape 23 ; SAL-03 à 06, 12, 13) : réservations numérotées par entité (type « RS »), un jour, heures de
  // Bruxelles ; occ_debut et occ_fin (« AAAA-MM-JJ HH:MM », tampons compris, 24:00 écrit 00:00 le lendemain) servent au
  // refus des doubles réservations ; bénéficiaire interne ou tiers (nom obligatoire) ; services liés demandés (liste
  // « service_salle », tâches à l'étape 24). Point 3 (SAL-04) : séries chaque semaine ou chaque mois (reservation_series),
  // une réservation numérotée par date retenue. resume_elements et sequences acceptent aussi les réservations (tables refaites, données gardées).
  ['025_salles', `
    CREATE TABLE salles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      lieu_id INTEGER NOT NULL UNIQUE REFERENCES lieux(id) ON DELETE RESTRICT,
      mode_confirmation TEXT NOT NULL DEFAULT 'validation' CHECK (mode_confirmation IN ('validation', 'immediate')),
      pmr INTEGER NOT NULL DEFAULT 0 CHECK (pmr IN (0, 1)),
      regles_fr TEXT CHECK (regles_fr IS NULL OR length(regles_fr) BETWEEN 1 AND 2000),
      regles_nl TEXT CHECK (regles_nl IS NULL OR length(regles_nl) BETWEEN 1 AND 2000),
      tampon_avant_min INTEGER NOT NULL DEFAULT 0 CHECK (tampon_avant_min BETWEEN 0 AND 240),
      tampon_apres_min INTEGER NOT NULL DEFAULT 0 CHECK (tampon_apres_min BETWEEN 0 AND 240),
      duree_min_min INTEGER NOT NULL DEFAULT 30 CHECK (duree_min_min BETWEEN 15 AND 1440),
      duree_max_min INTEGER NOT NULL DEFAULT 480 CHECK (duree_max_min BETWEEN 15 AND 1440),
      prevenance_min_h INTEGER NOT NULL DEFAULT 24 CHECK (prevenance_min_h BETWEEN 0 AND 720),
      prevenance_max_j INTEGER NOT NULL DEFAULT 180 CHECK (prevenance_max_j BETWEEN 1 AND 730),
      annulation_delai_h INTEGER NOT NULL DEFAULT 24 CHECK (annulation_delai_h BETWEEN 0 AND 720),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (duree_max_min >= duree_min_min)
    );
    CREATE INDEX idx_salles_entite ON salles(entite_id, is_active);
    CREATE TABLE salle_capacites (
      salle_id INTEGER NOT NULL REFERENCES salles(id) ON DELETE RESTRICT,
      configuration_id INTEGER NOT NULL REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      capacite INTEGER NOT NULL CHECK (capacite BETWEEN 1 AND 5000),
      PRIMARY KEY (salle_id, configuration_id)
    );
    CREATE TABLE salle_equipements (
      salle_id INTEGER NOT NULL REFERENCES salles(id) ON DELETE RESTRICT,
      valeur_id INTEGER NOT NULL REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      PRIMARY KEY (salle_id, valeur_id)
    );
    CREATE TABLE salle_horaires (
      salle_id INTEGER NOT NULL REFERENCES salles(id) ON DELETE RESTRICT,
      jour INTEGER NOT NULL CHECK (jour BETWEEN 1 AND 7),
      debut TEXT NOT NULL CHECK (length(debut) = 5),
      fin TEXT NOT NULL CHECK (length(fin) = 5),
      PRIMARY KEY (salle_id, jour),
      CHECK (fin > debut)
    );
    CREATE TABLE reservation_series (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      salle_id INTEGER NOT NULL REFERENCES salles(id) ON DELETE RESTRICT,
      demandeur_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      frequence TEXT NOT NULL CHECK (frequence IN ('hebdomadaire', 'mensuelle')),
      premier_jour TEXT NOT NULL CHECK (length(premier_jour) = 10),
      jusqu_au TEXT NOT NULL CHECK (length(jusqu_au) = 10),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (jusqu_au >= premier_jour)
    );
    CREATE TABLE reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      numero TEXT NOT NULL UNIQUE CHECK (length(numero) BETWEEN 5 AND 40),
      annee INTEGER NOT NULL CHECK (annee BETWEEN 2000 AND 2999),
      sequence INTEGER NOT NULL CHECK (sequence >= 1),
      salle_id INTEGER NOT NULL REFERENCES salles(id) ON DELETE RESTRICT,
      demandeur_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      date TEXT NOT NULL CHECK (length(date) = 10),
      heure_debut TEXT NOT NULL CHECK (length(heure_debut) = 5),
      heure_fin TEXT NOT NULL CHECK (length(heure_fin) = 5),
      occ_debut TEXT NOT NULL CHECK (length(occ_debut) = 16),
      occ_fin TEXT NOT NULL CHECK (length(occ_fin) = 16),
      objet TEXT NOT NULL CHECK (length(objet) BETWEEN 1 AND 200),
      nombre INTEGER NOT NULL CHECK (nombre BETWEEN 1 AND 5000),
      configuration_id INTEGER NOT NULL REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      beneficiaire TEXT NOT NULL DEFAULT 'interne' CHECK (beneficiaire IN ('interne', 'tiers')),
      beneficiaire_nom TEXT CHECK (beneficiaire_nom IS NULL OR length(beneficiaire_nom) BETWEEN 1 AND 200),
      beneficiaire_contact TEXT CHECK (beneficiaire_contact IS NULL OR length(beneficiaire_contact) BETWEEN 1 AND 200),
      services_remarque TEXT CHECK (services_remarque IS NULL OR length(services_remarque) BETWEEN 1 AND 1000),
      etat TEXT NOT NULL CHECK (etat IN ('en_attente', 'confirmee', 'refusee', 'annulee')),
      motif TEXT CHECK (motif IS NULL OR length(motif) BETWEEN 1 AND 500),
      decide_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      decide_le TEXT,
      annule_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      annule_le TEXT,
      serie_id INTEGER REFERENCES reservation_series(id) ON DELETE RESTRICT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, annee, sequence),
      CHECK (heure_fin > heure_debut),
      CHECK (occ_fin > occ_debut),
      CHECK (beneficiaire = 'interne' OR beneficiaire_nom IS NOT NULL)
    );
    CREATE INDEX idx_reservations_salle ON reservations(salle_id, etat, occ_debut);
    CREATE INDEX idx_reservations_demandeur ON reservations(demandeur_id, date);
    CREATE INDEX idx_reservations_entite ON reservations(entite_id, etat, date);
    CREATE INDEX idx_reservations_serie ON reservations(serie_id, date);
    CREATE TABLE reservation_services (
      reservation_id INTEGER NOT NULL REFERENCES reservations(id) ON DELETE RESTRICT,
      valeur_id INTEGER NOT NULL REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      PRIMARY KEY (reservation_id, valeur_id)
    );
    CREATE TABLE sequences_n (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      type TEXT NOT NULL CHECK (type IN ('demande', 'reservation')),
      annee INTEGER NOT NULL CHECK (annee = 0 OR annee BETWEEN 2000 AND 2999),
      dernier INTEGER NOT NULL DEFAULT 0 CHECK (dernier >= 0),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, type, annee)
    );
    INSERT INTO sequences_n (id, entite_id, type, annee, dernier, updated_at) SELECT id, entite_id, type, annee, dernier, updated_at FROM sequences;
    DROP TABLE sequences;
    ALTER TABLE sequences_n RENAME TO sequences;
    CREATE TABLE resume_elements_n (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      entite_id INTEGER REFERENCES entites(id) ON DELETE CASCADE,
      evenement TEXT NOT NULL CHECK (length(evenement) BETWEEN 3 AND 60),
      variante TEXT NOT NULL DEFAULT 'defaut' CHECK (length(variante) BETWEEN 1 AND 30),
      objet TEXT NOT NULL CHECK (objet IN ('demande', 'ticket', 'reservation')),
      objet_id INTEGER NOT NULL,
      numero TEXT NOT NULL CHECK (length(numero) BETWEEN 1 AND 40),
      lien TEXT NOT NULL CHECK (length(lien) BETWEEN 1 AND 200),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO resume_elements_n (id, user_id, entite_id, evenement, variante, objet, objet_id, numero, lien, created_at)
      SELECT id, user_id, entite_id, evenement, variante, objet, objet_id, numero, lien, created_at FROM resume_elements;
    DROP TABLE resume_elements;
    ALTER TABLE resume_elements_n RENAME TO resume_elements;
    CREATE INDEX idx_resume_elements_user ON resume_elements(user_id, id)
  `],
  // 0.28.0 (kit « menu, style et mode d'emploi » de Renaud, E-62, DV-224) : vue du menu gardée sur la fiche de la
  // personne, pour la retrouver sur un autre poste (« Par thèmes » ou « Par parcours ») ; vide : « Par thèmes ».
  ['026_menu_vue', `
    ALTER TABLE users ADD COLUMN ui_menu_view TEXT CHECK (ui_menu_view IS NULL OR ui_menu_view IN ('themes', 'journey'))
  `],
  // 0.29.0 (étape 24 ; SAL-07 à SAL-11, M365-06, SEC-04) : demande de logistique d'une réservation (services liés en
  // tâches), fermetures des salles, participants d'une réservation, jetons des flux iCalendar et des écrans d'affichage
  // (hachés, révocables, une salle), clés et badges et leurs remises.
  ['027_etape24', `
    ALTER TABLE demandes ADD COLUMN reservation_id INTEGER REFERENCES reservations(id) ON DELETE RESTRICT;
    CREATE UNIQUE INDEX idx_demandes_reservation ON demandes(reservation_id) WHERE reservation_id IS NOT NULL;
    CREATE TABLE salle_fermetures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      salle_id INTEGER REFERENCES salles(id) ON DELETE RESTRICT,
      du TEXT NOT NULL CHECK (length(du) = 10),
      au TEXT NOT NULL CHECK (length(au) = 10),
      heure_debut TEXT CHECK (heure_debut IS NULL OR length(heure_debut) = 5),
      heure_fin TEXT CHECK (heure_fin IS NULL OR length(heure_fin) = 5),
      motif_id INTEGER NOT NULL REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      levee_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      levee_le TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (au >= du),
      CHECK ((heure_debut IS NULL) = (heure_fin IS NULL)),
      CHECK (heure_fin IS NULL OR heure_fin > heure_debut)
    );
    CREATE INDEX idx_salle_fermetures ON salle_fermetures(entite_id, is_active, du, au);
    CREATE TABLE reservation_participants (
      reservation_id INTEGER NOT NULL REFERENCES reservations(id) ON DELETE RESTRICT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      PRIMARY KEY (reservation_id, user_id)
    );
    CREATE INDEX idx_reservation_participants_user ON reservation_participants(user_id);
    CREATE TABLE salle_jetons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      salle_id INTEGER NOT NULL REFERENCES salles(id) ON DELETE RESTRICT,
      type TEXT NOT NULL CHECK (type IN ('flux', 'ecran')),
      empreinte TEXT NOT NULL UNIQUE CHECK (length(empreinte) = 64),
      debut TEXT NOT NULL CHECK (length(debut) = 4),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      dernier_usage_le TEXT,
      revoque_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      revoque_le TEXT
    );
    CREATE INDEX idx_salle_jetons_salle ON salle_jetons(salle_id, type);
    CREATE TABLE salle_cles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      salle_id INTEGER NOT NULL REFERENCES salles(id) ON DELETE RESTRICT,
      type TEXT NOT NULL CHECK (type IN ('cle', 'badge')),
      numero TEXT NOT NULL CHECK (length(numero) BETWEEN 1 AND 30),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT CHECK (motif_desactivation IS NULL OR length(motif_desactivation) BETWEEN 1 AND 500),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, type, numero)
    );
    CREATE INDEX idx_salle_cles_salle ON salle_cles(salle_id, is_active);
    CREATE TABLE cle_remises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      cle_id INTEGER NOT NULL REFERENCES salle_cles(id) ON DELETE RESTRICT,
      reservation_id INTEGER REFERENCES reservations(id) ON DELETE RESTRICT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      remise_le TEXT NOT NULL CHECK (length(remise_le) = 16),
      retour_prevu_le TEXT NOT NULL CHECK (length(retour_prevu_le) = 16),
      retour_le TEXT CHECK (retour_le IS NULL OR length(retour_le) = 16),
      retard_signale_le TEXT,
      remise_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      retour_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (retour_prevu_le > remise_le)
    );
    CREATE INDEX idx_cle_remises_cle ON cle_remises(cle_id, retour_le);
    CREATE UNIQUE INDEX idx_cle_remises_ouverte ON cle_remises(cle_id) WHERE retour_le IS NULL
  `],
  // 0.30.0 (étape 25 ; MAT-01 à 03, 08, 09) : catalogue du matériel prêtable par entité (article suivi en quantité ou à
  // l'unité, numéros des unités, photo, lieu de stockage, temps de préparation et de retour), mises hors service liées
  // à une demande de réparation, demandes de prêt et leurs lignes (quantités demandées et accordées), prêt joint à une
  // réservation de salle ; compteur « pret » (AC-PR-2026-00001) ; résumé quotidien des prêts.
  ['028_etape25', `
    CREATE TABLE materiel_articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      code TEXT NOT NULL CHECK (length(code) BETWEEN 1 AND 20),
      nom_fr TEXT NOT NULL CHECK (length(nom_fr) BETWEEN 1 AND 120),
      nom_nl TEXT NOT NULL CHECK (length(nom_nl) BETWEEN 1 AND 120),
      description_fr TEXT CHECK (description_fr IS NULL OR length(description_fr) BETWEEN 1 AND 2000),
      description_nl TEXT CHECK (description_nl IS NULL OR length(description_nl) BETWEEN 1 AND 2000),
      conditions_fr TEXT CHECK (conditions_fr IS NULL OR length(conditions_fr) BETWEEN 1 AND 2000),
      conditions_nl TEXT CHECK (conditions_nl IS NULL OR length(conditions_nl) BETWEEN 1 AND 2000),
      suivi TEXT NOT NULL CHECK (suivi IN ('quantite', 'unite')),
      quantite_totale INTEGER CHECK (quantite_totale IS NULL OR quantite_totale BETWEEN 1 AND 100000),
      lieu_stockage_id INTEGER REFERENCES lieux(id) ON DELETE RESTRICT,
      preparation_h INTEGER NOT NULL DEFAULT 0 CHECK (preparation_h BETWEEN 0 AND 336),
      retour_h INTEGER NOT NULL DEFAULT 0 CHECK (retour_h BETWEEN 0 AND 336),
      photo_fichier TEXT,
      photo_type TEXT,
      photo_octets INTEGER,
      photo_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT CHECK (motif_desactivation IS NULL OR length(motif_desactivation) BETWEEN 1 AND 500),
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, code),
      CHECK ((suivi = 'quantite') = (quantite_totale IS NOT NULL)),
      CHECK ((description_fr IS NULL) = (description_nl IS NULL)),
      CHECK ((conditions_fr IS NULL) = (conditions_nl IS NULL))
    );
    CREATE INDEX idx_materiel_articles_entite ON materiel_articles(entite_id, is_active);
    CREATE TABLE materiel_unites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      article_id INTEGER NOT NULL REFERENCES materiel_articles(id) ON DELETE RESTRICT,
      numero TEXT NOT NULL CHECK (length(numero) BETWEEN 1 AND 30),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT CHECK (motif_desactivation IS NULL OR length(motif_desactivation) BETWEEN 1 AND 500),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (article_id, numero)
    );
    CREATE INDEX idx_materiel_unites_article ON materiel_unites(article_id, is_active);
    CREATE TABLE materiel_hors_service (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      article_id INTEGER NOT NULL REFERENCES materiel_articles(id) ON DELETE RESTRICT,
      unite_id INTEGER REFERENCES materiel_unites(id) ON DELETE RESTRICT,
      quantite INTEGER NOT NULL CHECK (quantite BETWEEN 1 AND 100000),
      demande_id INTEGER REFERENCES demandes(id) ON DELETE RESTRICT,
      motif TEXT NOT NULL CHECK (length(motif) BETWEEN 1 AND 500),
      depuis_le TEXT NOT NULL CHECK (length(depuis_le) = 16),
      fin_le TEXT CHECK (fin_le IS NULL OR length(fin_le) = 16),
      fin_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (unite_id IS NULL OR quantite = 1)
    );
    CREATE INDEX idx_materiel_hors_service_article ON materiel_hors_service(article_id, fin_le);
    CREATE INDEX idx_materiel_hors_service_demande ON materiel_hors_service(demande_id);
    CREATE TABLE prets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      numero TEXT NOT NULL UNIQUE CHECK (length(numero) BETWEEN 5 AND 40),
      annee INTEGER NOT NULL CHECK (annee BETWEEN 2000 AND 2999),
      sequence INTEGER NOT NULL CHECK (sequence >= 1),
      demandeur_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      debut TEXT NOT NULL CHECK (length(debut) = 16),
      fin TEXT NOT NULL CHECK (length(fin) = 16),
      objet TEXT NOT NULL CHECK (length(objet) BETWEEN 1 AND 200),
      mode TEXT NOT NULL CHECK (mode IN ('retrait', 'livraison')),
      lieu_id INTEGER REFERENCES lieux(id) ON DELETE RESTRICT,
      beneficiaire TEXT NOT NULL DEFAULT 'interne' CHECK (beneficiaire IN ('interne', 'tiers')),
      beneficiaire_nom TEXT CHECK (beneficiaire_nom IS NULL OR length(beneficiaire_nom) BETWEEN 1 AND 200),
      beneficiaire_contact TEXT CHECK (beneficiaire_contact IS NULL OR length(beneficiaire_contact) BETWEEN 1 AND 200),
      remarque TEXT CHECK (remarque IS NULL OR length(remarque) BETWEEN 1 AND 1000),
      etat TEXT NOT NULL CHECK (etat IN ('en_attente', 'confirmee', 'refusee', 'annulee')),
      motif TEXT CHECK (motif IS NULL OR length(motif) BETWEEN 1 AND 500),
      decide_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      decide_le TEXT,
      annule_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      annule_le TEXT,
      reservation_id INTEGER REFERENCES reservations(id) ON DELETE RESTRICT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, annee, sequence),
      CHECK (fin > debut),
      CHECK ((mode = 'livraison') = (lieu_id IS NOT NULL)),
      CHECK (beneficiaire = 'interne' OR beneficiaire_nom IS NOT NULL)
    );
    CREATE INDEX idx_prets_entite ON prets(entite_id, etat, debut);
    CREATE INDEX idx_prets_demandeur ON prets(demandeur_id, debut);
    CREATE UNIQUE INDEX idx_prets_reservation ON prets(reservation_id) WHERE reservation_id IS NOT NULL;
    CREATE TABLE pret_lignes (
      pret_id INTEGER NOT NULL REFERENCES prets(id) ON DELETE RESTRICT,
      article_id INTEGER NOT NULL REFERENCES materiel_articles(id) ON DELETE RESTRICT,
      quantite_demandee INTEGER NOT NULL CHECK (quantite_demandee BETWEEN 1 AND 100000),
      quantite_accordee INTEGER CHECK (quantite_accordee IS NULL OR quantite_accordee BETWEEN 0 AND quantite_demandee),
      PRIMARY KEY (pret_id, article_id)
    );
    CREATE INDEX idx_pret_lignes_article ON pret_lignes(article_id);
    CREATE TABLE sequences_n (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      type TEXT NOT NULL CHECK (type IN ('demande', 'reservation', 'pret')),
      annee INTEGER NOT NULL CHECK (annee = 0 OR annee BETWEEN 2000 AND 2999),
      dernier INTEGER NOT NULL DEFAULT 0 CHECK (dernier >= 0),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, type, annee)
    );
    INSERT INTO sequences_n (id, entite_id, type, annee, dernier, updated_at) SELECT id, entite_id, type, annee, dernier, updated_at FROM sequences;
    DROP TABLE sequences;
    ALTER TABLE sequences_n RENAME TO sequences;
    CREATE TABLE resume_elements_n (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      entite_id INTEGER REFERENCES entites(id) ON DELETE CASCADE,
      evenement TEXT NOT NULL CHECK (length(evenement) BETWEEN 3 AND 60),
      variante TEXT NOT NULL DEFAULT 'defaut' CHECK (length(variante) BETWEEN 1 AND 30),
      objet TEXT NOT NULL CHECK (objet IN ('demande', 'ticket', 'reservation', 'pret')),
      objet_id INTEGER NOT NULL,
      numero TEXT NOT NULL CHECK (length(numero) BETWEEN 1 AND 40),
      lien TEXT NOT NULL CHECK (length(lien) BETWEEN 1 AND 200),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    INSERT INTO resume_elements_n (id, user_id, entite_id, evenement, variante, objet, objet_id, numero, lien, created_at)
      SELECT id, user_id, entite_id, evenement, variante, objet, objet_id, numero, lien, created_at FROM resume_elements;
    DROP TABLE resume_elements;
    ALTER TABLE resume_elements_n RENAME TO resume_elements;
    CREATE INDEX idx_resume_elements_user ON resume_elements(user_id, id)
  `],
  // 0.31.0 (étape 26 ; MAT-04 à MAT-06, LNG-06) : sortie et retour du matériel prêté. Table des prêts refaite pour les
  // états « remis » et « rendu » (données recopiées à l'identique ; clés étrangères différées le temps de la migration,
  // la table des lignes la désignant) ; quantités sorties, manquantes et abîmées et montant chiffré par ligne ; unités
  // sorties et leur état au retour ; barème du manque et du dégât par article (centimes) ; mise hors service née d'un
  // retour ; signatures de la remise et du retour ; photos du retour ; demande de logistique d'un prêt (pret_id) ; rappel
  // de retour et retard signalés une fois.
  ['029_etape26', `
    PRAGMA defer_foreign_keys = ON;
    CREATE TABLE prets_copie_029 AS SELECT * FROM prets;
    CREATE TABLE prets_029 (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      numero TEXT NOT NULL UNIQUE CHECK (length(numero) BETWEEN 5 AND 40),
      annee INTEGER NOT NULL CHECK (annee BETWEEN 2000 AND 2999),
      sequence INTEGER NOT NULL CHECK (sequence >= 1),
      demandeur_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
      debut TEXT NOT NULL CHECK (length(debut) = 16),
      fin TEXT NOT NULL CHECK (length(fin) = 16),
      objet TEXT NOT NULL CHECK (length(objet) BETWEEN 1 AND 200),
      mode TEXT NOT NULL CHECK (mode IN ('retrait', 'livraison')),
      lieu_id INTEGER REFERENCES lieux(id) ON DELETE RESTRICT,
      beneficiaire TEXT NOT NULL DEFAULT 'interne' CHECK (beneficiaire IN ('interne', 'tiers')),
      beneficiaire_nom TEXT CHECK (beneficiaire_nom IS NULL OR length(beneficiaire_nom) BETWEEN 1 AND 200),
      beneficiaire_contact TEXT CHECK (beneficiaire_contact IS NULL OR length(beneficiaire_contact) BETWEEN 1 AND 200),
      remarque TEXT CHECK (remarque IS NULL OR length(remarque) BETWEEN 1 AND 1000),
      etat TEXT NOT NULL CHECK (etat IN ('en_attente', 'confirmee', 'remis', 'rendu', 'refusee', 'annulee')),
      motif TEXT CHECK (motif IS NULL OR length(motif) BETWEEN 1 AND 500),
      decide_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      decide_le TEXT,
      annule_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      annule_le TEXT,
      reservation_id INTEGER REFERENCES reservations(id) ON DELETE RESTRICT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      remis_le TEXT CHECK (remis_le IS NULL OR length(remis_le) = 16),
      remis_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      remis_a TEXT CHECK (remis_a IS NULL OR length(remis_a) BETWEEN 2 AND 120),
      rendu_le TEXT CHECK (rendu_le IS NULL OR length(rendu_le) = 16),
      rendu_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      rendu_remarque TEXT CHECK (rendu_remarque IS NULL OR length(rendu_remarque) BETWEEN 1 AND 1000),
      montant_cents INTEGER CHECK (montant_cents IS NULL OR montant_cents BETWEEN 0 AND 1000000000),
      rappel_retour_le TEXT,
      retard_signale_le TEXT,
      UNIQUE (entite_id, annee, sequence),
      CHECK (fin > debut),
      CHECK ((mode = 'livraison') = (lieu_id IS NOT NULL)),
      CHECK (beneficiaire = 'interne' OR beneficiaire_nom IS NOT NULL),
      CHECK ((etat IN ('remis', 'rendu')) = (remis_le IS NOT NULL)),
      CHECK ((etat = 'rendu') = (rendu_le IS NOT NULL))
    );
    DROP TABLE prets;
    ALTER TABLE prets_029 RENAME TO prets;
    INSERT INTO prets (id, entite_id, numero, annee, sequence, demandeur_id, debut, fin, objet, mode, lieu_id, beneficiaire, beneficiaire_nom, beneficiaire_contact,
      remarque, etat, motif, decide_par, decide_le, annule_par, annule_le, reservation_id, is_demo, created_at, updated_at)
      SELECT id, entite_id, numero, annee, sequence, demandeur_id, debut, fin, objet, mode, lieu_id, beneficiaire, beneficiaire_nom, beneficiaire_contact,
      remarque, etat, motif, decide_par, decide_le, annule_par, annule_le, reservation_id, is_demo, created_at, updated_at FROM prets_copie_029;
    DROP TABLE prets_copie_029;
    CREATE INDEX idx_prets_entite ON prets(entite_id, etat, debut);
    CREATE INDEX idx_prets_demandeur ON prets(demandeur_id, debut);
    CREATE UNIQUE INDEX idx_prets_reservation ON prets(reservation_id) WHERE reservation_id IS NOT NULL;
    ALTER TABLE pret_lignes ADD COLUMN quantite_sortie INTEGER CHECK (quantite_sortie IS NULL OR quantite_sortie BETWEEN 0 AND 100000);
    ALTER TABLE pret_lignes ADD COLUMN quantite_manquante INTEGER CHECK (quantite_manquante IS NULL OR quantite_manquante BETWEEN 0 AND 100000);
    ALTER TABLE pret_lignes ADD COLUMN quantite_abimee INTEGER CHECK (quantite_abimee IS NULL OR quantite_abimee BETWEEN 0 AND 100000);
    ALTER TABLE pret_lignes ADD COLUMN montant_cents INTEGER CHECK (montant_cents IS NULL OR montant_cents BETWEEN 0 AND 1000000000);
    CREATE TABLE pret_unites (
      pret_id INTEGER NOT NULL REFERENCES prets(id) ON DELETE RESTRICT,
      article_id INTEGER NOT NULL REFERENCES materiel_articles(id) ON DELETE RESTRICT,
      unite_id INTEGER NOT NULL REFERENCES materiel_unites(id) ON DELETE RESTRICT,
      etat_retour TEXT CHECK (etat_retour IS NULL OR etat_retour IN ('complet', 'manquant', 'abime')),
      PRIMARY KEY (pret_id, unite_id)
    );
    CREATE INDEX idx_pret_unites_unite ON pret_unites(unite_id);
    ALTER TABLE materiel_articles ADD COLUMN bareme_manque_cents INTEGER CHECK (bareme_manque_cents IS NULL OR bareme_manque_cents BETWEEN 0 AND 100000000);
    ALTER TABLE materiel_articles ADD COLUMN bareme_degat_cents INTEGER CHECK (bareme_degat_cents IS NULL OR bareme_degat_cents BETWEEN 0 AND 100000000);
    ALTER TABLE materiel_hors_service ADD COLUMN pret_id INTEGER REFERENCES prets(id) ON DELETE RESTRICT;
    CREATE INDEX idx_materiel_hors_service_pret ON materiel_hors_service(pret_id);
    ALTER TABLE demandes ADD COLUMN pret_id INTEGER REFERENCES prets(id) ON DELETE RESTRICT;
    CREATE UNIQUE INDEX idx_demandes_pret ON demandes(pret_id) WHERE pret_id IS NOT NULL;
    CREATE TABLE pret_signatures (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      pret_id INTEGER NOT NULL REFERENCES prets(id) ON DELETE RESTRICT,
      moment TEXT NOT NULL CHECK (moment IN ('remise', 'retour')),
      signataire TEXT NOT NULL CHECK (length(signataire) BETWEEN 2 AND 120),
      auteur_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      fichier TEXT NOT NULL CHECK (length(fichier) BETWEEN 5 AND 80),
      octets INTEGER NOT NULL CHECK (octets > 0),
      largeur INTEGER,
      hauteur INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (pret_id, moment)
    );
    CREATE TABLE pret_photos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      pret_id INTEGER NOT NULL REFERENCES prets(id) ON DELETE RESTRICT,
      article_id INTEGER REFERENCES materiel_articles(id) ON DELETE RESTRICT,
      fichier TEXT NOT NULL CHECK (length(fichier) BETWEEN 5 AND 80),
      type TEXT NOT NULL CHECK (type IN ('image/jpeg', 'image/png')),
      octets INTEGER NOT NULL CHECK (octets > 0),
      largeur INTEGER,
      hauteur INTEGER,
      auteur_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_pret_photos_pret ON pret_photos(pret_id)
  `],
  // 0.32.0 (étape 26 bis ; SAL-01, SAL-03, SAL-07) : mise en place des salles. Consigne FR et NL par configuration d'une
  // salle (colonnes de salle_capacites, les deux langues ou aucune) ; plan de la disposition (image JPEG ou PNG, un par
  // configuration) ; éléments à installer que la salle propose (liste « installation_salle » : écran, projecteur…) et
  // ceux que la réservation demande.
  ['030_etape26bis', `
    ALTER TABLE salle_capacites ADD COLUMN consigne_fr TEXT CHECK (consigne_fr IS NULL OR length(consigne_fr) BETWEEN 1 AND 1000);
    ALTER TABLE salle_capacites ADD COLUMN consigne_nl TEXT CHECK (consigne_nl IS NULL OR length(consigne_nl) BETWEEN 1 AND 1000);
    CREATE TABLE salle_plans (
      salle_id INTEGER NOT NULL REFERENCES salles(id) ON DELETE RESTRICT,
      configuration_id INTEGER NOT NULL REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      fichier TEXT NOT NULL CHECK (length(fichier) BETWEEN 5 AND 80),
      type TEXT NOT NULL CHECK (type IN ('image/jpeg', 'image/png')),
      octets INTEGER NOT NULL CHECK (octets > 0),
      auteur_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (salle_id, configuration_id)
    );
    CREATE TABLE salle_installations (
      salle_id INTEGER NOT NULL REFERENCES salles(id) ON DELETE RESTRICT,
      valeur_id INTEGER NOT NULL REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      PRIMARY KEY (salle_id, valeur_id)
    );
    CREATE TABLE reservation_installations (
      reservation_id INTEGER NOT NULL REFERENCES reservations(id) ON DELETE RESTRICT,
      valeur_id INTEGER NOT NULL REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      PRIMARY KEY (reservation_id, valeur_id)
    )
  `],
  // 0.33.0 (« démo », point 1) : bon de travail par demande aux rubriques du bon 3P ; lieu d'enlèvement du matériel
  // d'une tâche, saisi par le service (texte libre, 200 caractères au plus).
  // Point 3 : échéance d'une tâche (« prête pour », heure locale AAAA-MM-JJ HH:MM, sans heure imposée), nombre d'ouvriers
  // prévus, échéance déjà signalée au service (alerte d'une installation non affectée) ; durée d'installation d'une
  // configuration de salle (minutes).
  // Point 4 : disposition fixe d'une configuration (mariage) ; ajustement léger de la disposition par le demandeur
  // (nombre de tables et de chaises, public au fond, position de l'écran).
  ['031_demo', `
    ALTER TABLE demande_taches ADD COLUMN lieu_enlevement TEXT CHECK (lieu_enlevement IS NULL OR length(lieu_enlevement) BETWEEN 1 AND 200);
    ALTER TABLE demande_taches ADD COLUMN echeance TEXT CHECK (echeance IS NULL OR (length(echeance) = 16 AND echeance GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9] [0-2][0-9]:[0-5][0-9]'));
    ALTER TABLE demande_taches ADD COLUMN ouvriers_prevus INTEGER CHECK (ouvriers_prevus IS NULL OR ouvriers_prevus BETWEEN 1 AND 10);
    ALTER TABLE demande_taches ADD COLUMN echeance_signalee TEXT;
    ALTER TABLE salle_capacites ADD COLUMN duree_installation_min INTEGER CHECK (duree_installation_min IS NULL OR duree_installation_min BETWEEN 15 AND 1440);
    ALTER TABLE salle_capacites ADD COLUMN fixe INTEGER NOT NULL DEFAULT 0 CHECK (fixe IN (0, 1));
    ALTER TABLE reservations ADD COLUMN ajust_tables INTEGER CHECK (ajust_tables IS NULL OR ajust_tables BETWEEN 0 AND 200);
    ALTER TABLE reservations ADD COLUMN ajust_chaises INTEGER CHECK (ajust_chaises IS NULL OR ajust_chaises BETWEEN 0 AND 2000);
    ALTER TABLE reservations ADD COLUMN ajust_public INTEGER CHECK (ajust_public IS NULL OR ajust_public IN (0, 1));
    ALTER TABLE reservations ADD COLUMN ajust_ecran TEXT CHECK (ajust_ecran IS NULL OR ajust_ecran IN ('devant', 'fond', 'milieu', 'gauche', 'droite'))
  `],
  // 0.34.0 (« Voir comme », point 1 ; DV-236) : vue en lecture seule de l'écran d'une personne du rôle juste en dessous,
  // gardée sur la session de l'acteur : personne vue, rôle vu, début. La personne vue supprimée termine la vue.
  ['032_voir_comme', `
    ALTER TABLE sessions ADD COLUMN vue_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;
    ALTER TABLE sessions ADD COLUMN vue_role TEXT CHECK (vue_role IS NULL OR length(vue_role) BETWEEN 1 AND 40);
    ALTER TABLE sessions ADD COLUMN vue_debut TEXT
  `],
  // 0.35.0 (étape 27 A, point 1 ; REF-05, DV-239) : équipements en arbre, rangés sur un bâtiment, un niveau ou un local de
  // leur entité ; un sous-équipement (brûleur d'une chaudière) a un parent de la même entité et suit son lieu. Code court
  // unique dans l'entité ; catégorie de la liste « categorie_equipement » ; fournisseur : prestataire de l'entité ou texte
  // libre ; criticité et statut fixes ; une photo, effacée réellement quand elle est remplacée ; aucune suppression.
  // Point 2 (DEM-04, GES-04, M-14) : équipement concerné par une demande, facultatif.
  ['033_equipements', `
    CREATE TABLE equipements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      lieu_id INTEGER NOT NULL REFERENCES lieux(id) ON DELETE RESTRICT,
      parent_id INTEGER REFERENCES equipements(id) ON DELETE RESTRICT,
      code TEXT NOT NULL CHECK (length(code) BETWEEN 1 AND 30),
      nom_fr TEXT NOT NULL CHECK (length(nom_fr) BETWEEN 1 AND 200),
      nom_nl TEXT NOT NULL CHECK (length(nom_nl) BETWEEN 1 AND 200),
      categorie_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      marque TEXT CHECK (marque IS NULL OR length(marque) BETWEEN 1 AND 100),
      modele TEXT CHECK (modele IS NULL OR length(modele) BETWEEN 1 AND 100),
      numero_serie TEXT CHECK (numero_serie IS NULL OR length(numero_serie) BETWEEN 1 AND 100),
      mise_en_service TEXT CHECK (mise_en_service IS NULL OR (length(mise_en_service) = 10 AND mise_en_service GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')),
      garantie_fin TEXT CHECK (garantie_fin IS NULL OR (length(garantie_fin) = 10 AND garantie_fin GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')),
      fournisseur_id INTEGER REFERENCES prestataires(id) ON DELETE RESTRICT,
      fournisseur_texte TEXT CHECK (fournisseur_texte IS NULL OR length(fournisseur_texte) BETWEEN 1 AND 150),
      criticite TEXT NOT NULL DEFAULT 'moyenne' CHECK (criticite IN ('basse', 'moyenne', 'haute')),
      statut TEXT NOT NULL DEFAULT 'en_service' CHECK (statut IN ('en_service', 'hors_service', 'reforme')),
      photo_fichier TEXT,
      photo_type TEXT CHECK (photo_type IS NULL OR photo_type IN ('image/jpeg', 'image/png')),
      photo_octets INTEGER,
      photo_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, code)
    );
    CREATE INDEX idx_equipements_entite ON equipements(entite_id);
    CREATE INDEX idx_equipements_lieu ON equipements(lieu_id);
    CREATE INDEX idx_equipements_parent ON equipements(parent_id);
    ALTER TABLE demandes ADD COLUMN equipement_id INTEGER REFERENCES equipements(id) ON DELETE RESTRICT;
    CREATE INDEX idx_demandes_equipement ON demandes(equipement_id)
  `],
  // 0.35.0 (étape 27, point 3 ; PAT-01, SUI-10 ; DV-241) : fiche d'un bâtiment, une ligne au plus par bâtiment de lieux :
  // année de construction, cinq données techniques en texte libre, conciergerie (libellé et téléphone professionnel) ;
  // usages (liste « usage_batiment », plusieurs) ; responsables de bâtiment (comptes de l'entité), lus par « Mon bâtiment ».
  ['034_fiche_batiment', `
    CREATE TABLE batiment_fiches (
      lieu_id INTEGER PRIMARY KEY REFERENCES lieux(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      annee_construction INTEGER CHECK (annee_construction IS NULL OR annee_construction BETWEEN 1000 AND 2100),
      chauffage TEXT CHECK (chauffage IS NULL OR length(chauffage) BETWEEN 1 AND 1000),
      toiture TEXT CHECK (toiture IS NULL OR length(toiture) BETWEEN 1 AND 1000),
      eclairage TEXT CHECK (eclairage IS NULL OR length(eclairage) BETWEEN 1 AND 1000),
      ascenseurs TEXT CHECK (ascenseurs IS NULL OR length(ascenseurs) BETWEEN 1 AND 1000),
      alarme TEXT CHECK (alarme IS NULL OR length(alarme) BETWEEN 1 AND 1000),
      conciergerie_libelle TEXT CHECK (conciergerie_libelle IS NULL OR length(conciergerie_libelle) BETWEEN 1 AND 150),
      conciergerie_telephone TEXT CHECK (conciergerie_telephone IS NULL OR length(conciergerie_telephone) BETWEEN 1 AND 30),
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX idx_batiment_fiches_entite ON batiment_fiches(entite_id);
    CREATE TABLE batiment_usages (
      lieu_id INTEGER NOT NULL REFERENCES lieux(id) ON DELETE RESTRICT,
      valeur_id INTEGER NOT NULL REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      ordre INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (lieu_id, valeur_id)
    );
    CREATE TABLE batiment_responsables (
      lieu_id INTEGER NOT NULL REFERENCES lieux(id) ON DELETE RESTRICT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (lieu_id, user_id)
    );
    CREATE INDEX idx_batiment_responsables_user ON batiment_responsables(user_id)
  `],
  // 0.35.0 (étape 27, point 4 ; PAT-03 ; DV-242) : documents versionnés d'un bâtiment ou d'un équipement. Un document a une
  // référence propre à son entité (DOC-0001), un titre, une catégorie (liste « categorie_document_patrimoine ») et un délai
  // d'alerte ; chaque dépôt est une version numérotée avec sa date de validité ; rien ne se supprime. Alertes « proche » et
  // « échue » notées une fois par document, type et date. Étape JavaScript : l'objet « document_patrimoine » est admis par la cloche,
  // la file des courriels et le résumé quotidien (tables refaites à l'identique, contrainte élargie).
  ['035_documents_patrimoine', `
    CREATE TABLE patrimoine_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      reference TEXT NOT NULL CHECK (length(reference) BETWEEN 8 AND 20),
      lieu_id INTEGER REFERENCES lieux(id) ON DELETE RESTRICT,
      equipement_id INTEGER REFERENCES equipements(id) ON DELETE RESTRICT,
      titre TEXT NOT NULL CHECK (length(titre) BETWEEN 1 AND 200),
      categorie_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      alerte_jours INTEGER NOT NULL DEFAULT 30 CHECK (alerte_jours BETWEEN 0 AND 365),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, reference),
      CHECK ((lieu_id IS NULL) <> (equipement_id IS NULL))
    );
    CREATE INDEX idx_patrimoine_documents_lieu ON patrimoine_documents(lieu_id);
    CREATE INDEX idx_patrimoine_documents_equipement ON patrimoine_documents(equipement_id);
    CREATE TABLE patrimoine_document_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      document_id INTEGER NOT NULL REFERENCES patrimoine_documents(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      numero INTEGER NOT NULL CHECK (numero >= 1),
      fichier TEXT NOT NULL,
      nom TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 255),
      type TEXT NOT NULL CHECK (type IN ('application/pdf', 'image/jpeg', 'image/png')),
      octets INTEGER NOT NULL CHECK (octets >= 1),
      valide_jusqu_au TEXT CHECK (valide_jusqu_au IS NULL OR (length(valide_jusqu_au) = 10 AND valide_jusqu_au GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]')),
      canal TEXT NOT NULL DEFAULT 'ecran' CHECK (canal IN ('ecran', 'mcp', 'api')),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (document_id, numero)
    );
    CREATE TABLE patrimoine_document_alertes (
      document_id INTEGER NOT NULL REFERENCES patrimoine_documents(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('proche', 'echue')),
      echeance TEXT NOT NULL CHECK (length(echeance) = 10),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (document_id, type, echeance)
    )
  `, (db) => {
    elargirObjet(db, 'ticket', 'document_patrimoine', '035');
  }],
  // 0.35.0 (étape 27, point 6 ; PAT-07, M-11 ; DV-244) : plan pluriannuel d'entretien. Une action vise un bâtiment (et au
  // besoin un équipement de ce bâtiment), porte une référence propre à son entité (PPE-0001), une année, l'année initiale
  // (jamais changée : un report se lit), un titre, une nature (liste « nature_action_pluriannuelle »), un coût estimé en
  // euros entiers TVAC (facultatif), une priorité et un état ; rien ne s'efface (abandon avec motif).
  ['036_plan_pluriannuel', `
    CREATE TABLE plan_pluriannuel_actions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      reference TEXT NOT NULL CHECK (length(reference) BETWEEN 8 AND 20),
      lieu_id INTEGER NOT NULL REFERENCES lieux(id) ON DELETE RESTRICT,
      equipement_id INTEGER REFERENCES equipements(id) ON DELETE RESTRICT,
      annee INTEGER NOT NULL CHECK (annee BETWEEN 2000 AND 2100),
      annee_initiale INTEGER NOT NULL CHECK (annee_initiale BETWEEN 2000 AND 2100),
      titre TEXT NOT NULL CHECK (length(titre) BETWEEN 1 AND 200),
      description TEXT CHECK (description IS NULL OR length(description) BETWEEN 1 AND 2000),
      nature_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      cout_estime INTEGER CHECK (cout_estime IS NULL OR cout_estime BETWEEN 0 AND 99999999),
      priorite TEXT NOT NULL DEFAULT 'necessaire' CHECK (priorite IN ('obligatoire', 'necessaire', 'souhaitable')),
      etat TEXT NOT NULL DEFAULT 'prevue' CHECK (etat IN ('prevue', 'budgetee', 'en_cours', 'realisee', 'reportee', 'abandonnee')),
      motif_abandon TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, reference),
      CHECK ((etat = 'abandonnee') = (motif_abandon IS NOT NULL))
    );
    CREATE INDEX idx_plan_pluriannuel_entite_annee ON plan_pluriannuel_actions(entite_id, annee);
    CREATE INDEX idx_plan_pluriannuel_lieu ON plan_pluriannuel_actions(lieu_id);
    CREATE INDEX idx_plan_pluriannuel_equipement ON plan_pluriannuel_actions(equipement_id)
  `],
  // 0.36.0 (étapes 28 et 29 ; PRE-01 à PRE-06, TEC-04, GES-01) : plans préventifs, leur liste de contrôle et la trace de
  // chaque échéance générée (une fiche par plan et par échéance : la génération est idempotente).
  ['037_preventif', `
    CREATE TABLE plans_preventifs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      reference TEXT NOT NULL CHECK (length(reference) BETWEEN 7 AND 20),
      lieu_id INTEGER NOT NULL REFERENCES lieux(id) ON DELETE RESTRICT,
      equipement_id INTEGER REFERENCES equipements(id) ON DELETE RESTRICT,
      titre TEXT NOT NULL CHECK (length(titre) BETWEEN 3 AND 200),
      consignes TEXT CHECK (consignes IS NULL OR length(consignes) BETWEEN 1 AND 2000),
      categorie_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      priorite TEXT NOT NULL DEFAULT 'P3' CHECK (priorite IN ('P1', 'P2', 'P3', 'P4')),
      duree_estimee_min INTEGER CHECK (duree_estimee_min IS NULL OR duree_estimee_min BETWEEN 15 AND 10080),
      corps_metier_id INTEGER REFERENCES listes_valeurs(id) ON DELETE RESTRICT,
      prestataire_id INTEGER REFERENCES prestataires(id) ON DELETE RESTRICT,
      declencheur TEXT NOT NULL DEFAULT 'calendrier' CHECK (declencheur IN ('calendrier', 'compteur')),
      frequence_nombre INTEGER NOT NULL CHECK (frequence_nombre BETWEEN 1 AND 999),
      frequence_unite TEXT NOT NULL CHECK (frequence_unite IN ('jour', 'semaine', 'mois', 'annee')),
      base_calcul TEXT NOT NULL DEFAULT 'prevue' CHECK (base_calcul IN ('prevue', 'realisation')),
      prochaine_echeance TEXT NOT NULL CHECK (length(prochaine_echeance) = 10 AND prochaine_echeance GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      delai_generation_jours INTEGER NOT NULL DEFAULT 14 CHECK (delai_generation_jours BETWEEN 0 AND 365),
      etat TEXT NOT NULL DEFAULT 'actif' CHECK (etat IN ('actif', 'suspendu', 'annule')),
      motif_annulation TEXT CHECK (motif_annulation IS NULL OR length(motif_annulation) BETWEEN 1 AND 500),
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, reference),
      CHECK ((corps_metier_id IS NULL) <> (prestataire_id IS NULL)),
      CHECK ((etat = 'annule') = (motif_annulation IS NOT NULL))
    );
    CREATE INDEX idx_plans_preventifs_entite_echeance ON plans_preventifs(entite_id, etat, prochaine_echeance);
    CREATE INDEX idx_plans_preventifs_lieu ON plans_preventifs(lieu_id);
    CREATE INDEX idx_plans_preventifs_equipement ON plans_preventifs(equipement_id);
    CREATE TABLE plan_preventif_points (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_id INTEGER NOT NULL REFERENCES plans_preventifs(id) ON DELETE CASCADE,
      ordre INTEGER NOT NULL CHECK (ordre BETWEEN 1 AND 50),
      libelle TEXT NOT NULL CHECK (length(libelle) BETWEEN 1 AND 200),
      type TEXT NOT NULL CHECK (type IN ('case', 'mesure', 'conformite')),
      unite TEXT CHECK (unite IS NULL OR length(unite) BETWEEN 1 AND 20),
      valeur_min REAL,
      valeur_max REAL,
      UNIQUE (plan_id, ordre),
      CHECK (type = 'mesure' OR (unite IS NULL AND valeur_min IS NULL AND valeur_max IS NULL)),
      CHECK (valeur_min IS NULL OR valeur_max IS NULL OR valeur_min <= valeur_max)
    );
    CREATE TABLE preventif_occurrences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plan_id INTEGER NOT NULL REFERENCES plans_preventifs(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      echeance TEXT NOT NULL CHECK (length(echeance) = 10 AND echeance GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      demande_id INTEGER REFERENCES demandes(id) ON DELETE RESTRICT,
      tache_id INTEGER REFERENCES demande_taches(id) ON DELETE RESTRICT,
      realisee_le TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (plan_id, echeance)
    );
    CREATE INDEX idx_preventif_occurrences_demande ON preventif_occurrences(demande_id);
    CREATE INDEX idx_preventif_occurrences_tache ON preventif_occurrences(tache_id);
    -- Liste de contrôle copiée sur la tâche à la génération (PRE-04) : réponses de l'ouvrier au point 5.
    CREATE TABLE tache_controles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tache_id INTEGER NOT NULL REFERENCES demande_taches(id) ON DELETE CASCADE,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      ordre INTEGER NOT NULL CHECK (ordre BETWEEN 1 AND 50),
      libelle TEXT NOT NULL CHECK (length(libelle) BETWEEN 1 AND 200),
      type TEXT NOT NULL CHECK (type IN ('case', 'mesure', 'conformite')),
      unite TEXT CHECK (unite IS NULL OR length(unite) BETWEEN 1 AND 20),
      valeur_min REAL,
      valeur_max REAL,
      coche INTEGER CHECK (coche IS NULL OR coche IN (0, 1)),
      valeur REAL,
      conforme INTEGER CHECK (conforme IS NULL OR conforme IN (0, 1)),
      commentaire TEXT CHECK (commentaire IS NULL OR length(commentaire) BETWEEN 1 AND 500),
      repondu_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      repondu_le TEXT,
      demande_corrective_id INTEGER REFERENCES demandes(id) ON DELETE SET NULL,
      UNIQUE (tache_id, ordre)
    )
  `],
  // 0.37.0 (étapes 30 et 31). Point 1 (CTL-01, CTL-05) : types de contrôle réglementaire de chaque entité et leurs versions
  // datées (texte, article, fréquence, organisme) ; la liste livrée (config/types-controle.json) est posée partout.
  ['038_controles', `
    CREATE TABLE types_controle (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      code TEXT NOT NULL CHECK (length(code) BETWEEN 2 AND 20),
      famille TEXT NOT NULL,
      libelle_fr TEXT NOT NULL CHECK (length(libelle_fr) BETWEEN 1 AND 200),
      libelle_nl TEXT NOT NULL CHECK (length(libelle_nl) BETWEEN 1 AND 200),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, code),
      CHECK ((is_active = 0) = (motif_desactivation IS NOT NULL))
    );
    CREATE TABLE types_controle_versions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type_id INTEGER NOT NULL REFERENCES types_controle(id) ON DELETE RESTRICT,
      numero INTEGER NOT NULL CHECK (numero >= 1),
      date_effet TEXT CHECK (date_effet IS NULL OR date_effet GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      texte_fr TEXT NOT NULL CHECK (length(texte_fr) BETWEEN 1 AND 500),
      texte_nl TEXT NOT NULL CHECK (length(texte_nl) BETWEEN 1 AND 500),
      article TEXT CHECK (article IS NULL OR length(article) BETWEEN 1 AND 100),
      source_url TEXT CHECK (source_url IS NULL OR source_url LIKE 'https://%'),
      frequence_nombre INTEGER CHECK (frequence_nombre IS NULL OR frequence_nombre BETWEEN 1 AND 999),
      frequence_unite TEXT CHECK (frequence_unite IS NULL OR frequence_unite IN ('jour', 'semaine', 'mois', 'annee')),
      organisme_agree INTEGER NOT NULL DEFAULT 0 CHECK (organisme_agree IN (0, 1)),
      precision_fr TEXT CHECK (precision_fr IS NULL OR length(precision_fr) BETWEEN 1 AND 1000),
      precision_nl TEXT CHECK (precision_nl IS NULL OR length(precision_nl) BETWEEN 1 AND 1000),
      verifiee_le TEXT CHECK (verifiee_le IS NULL OR verifiee_le GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      validee_le TEXT CHECK (validee_le IS NULL OR validee_le GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (type_id, numero),
      CHECK ((frequence_nombre IS NULL) = (frequence_unite IS NULL)),
      CHECK ((precision_fr IS NULL) = (precision_nl IS NULL))
    );
    CREATE TABLE controles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      reference TEXT NOT NULL CHECK (length(reference) BETWEEN 7 AND 20),
      type_id INTEGER NOT NULL REFERENCES types_controle(id) ON DELETE RESTRICT,
      lieu_id INTEGER NOT NULL REFERENCES lieux(id) ON DELETE RESTRICT,
      equipement_id INTEGER REFERENCES equipements(id) ON DELETE RESTRICT,
      prestataire_id INTEGER REFERENCES prestataires(id) ON DELETE RESTRICT,
      prochaine_echeance TEXT NOT NULL CHECK (prochaine_echeance GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, reference),
      CHECK ((is_active = 0) = (motif_desactivation IS NOT NULL))
    );
    CREATE INDEX idx_controles_echeance ON controles(entite_id, prochaine_echeance);
    CREATE INDEX idx_controles_lieu ON controles(lieu_id);
    CREATE INDEX idx_controles_equipement ON controles(equipement_id);
    CREATE TABLE controle_passages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      controle_id INTEGER NOT NULL REFERENCES controles(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      version_id INTEGER REFERENCES types_controle_versions(id) ON DELETE RESTRICT,
      date_controle TEXT NOT NULL CHECK (date_controle GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      prestataire_id INTEGER REFERENCES prestataires(id) ON DELETE RESTRICT,
      organisme TEXT CHECK (organisme IS NULL OR length(organisme) BETWEEN 1 AND 150),
      resultat TEXT NOT NULL CHECK (resultat IN ('conforme', 'remarques', 'non_conforme')),
      commentaire TEXT CHECK (commentaire IS NULL OR length(commentaire) BETWEEN 1 AND 2000),
      prochaine_echeance TEXT NOT NULL CHECK (prochaine_echeance GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      raison_echeance TEXT CHECK (raison_echeance IS NULL OR length(raison_echeance) BETWEEN 1 AND 500),
      echeance_avant TEXT NOT NULL,
      annule INTEGER NOT NULL DEFAULT 0 CHECK (annule IN (0, 1)),
      motif_annulation TEXT,
      annule_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      annule_le TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK (prochaine_echeance > date_controle),
      CHECK ((prestataire_id IS NULL) <> (organisme IS NULL)),
      CHECK ((annule = 1) = (motif_annulation IS NOT NULL))
    );
    CREATE INDEX idx_controle_passages_controle ON controle_passages(controle_id, date_controle);
    CREATE TABLE controle_remarques (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      passage_id INTEGER NOT NULL REFERENCES controle_passages(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      ordre INTEGER NOT NULL CHECK (ordre >= 1),
      texte TEXT NOT NULL CHECK (length(texte) BETWEEN 1 AND 1000),
      delai_le TEXT CHECK (delai_le IS NULL OR delai_le GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      etat TEXT NOT NULL DEFAULT 'ouverte' CHECK (etat IN ('ouverte', 'levee')),
      levee_le TEXT CHECK (levee_le IS NULL OR levee_le GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      explication TEXT CHECK (explication IS NULL OR length(explication) BETWEEN 1 AND 1000),
      demande_id INTEGER REFERENCES demandes(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (passage_id, ordre),
      CHECK ((etat = 'levee') = (levee_le IS NOT NULL))
    );
    CREATE INDEX idx_controle_remarques_entite ON controle_remarques(entite_id, etat);
    CREATE TABLE controle_rapports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      passage_id INTEGER NOT NULL REFERENCES controle_passages(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      numero INTEGER NOT NULL CHECK (numero >= 1),
      fichier TEXT NOT NULL,
      nom TEXT NOT NULL CHECK (length(nom) BETWEEN 1 AND 255),
      type TEXT NOT NULL CHECK (type IN ('application/pdf', 'image/jpeg', 'image/png')),
      octets INTEGER NOT NULL CHECK (octets >= 1),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (passage_id, numero)
    );
    CREATE TABLE controle_alertes (
      controle_id INTEGER NOT NULL REFERENCES controles(id) ON DELETE CASCADE,
      seuil INTEGER NOT NULL CHECK (seuil >= 0),
      echeance TEXT NOT NULL CHECK (length(echeance) = 10),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (controle_id, seuil, echeance)
    )
  `, (db) => {
    const { seedEntite } = require('./services/types-controle');
    for (const e of db.prepare('SELECT id FROM entites').all()) seedEntite(e.id, db);
    elargirObjet(db, 'document_patrimoine', 'controle', '038');
    // D7 : plans préventifs d'un équipement déplacé sous la 0.36.0, remis à son lieu.
    db.prepare('UPDATE plans_preventifs SET lieu_id = (SELECT e.lieu_id FROM equipements e WHERE e.id = plans_preventifs.equipement_id) WHERE equipement_id IS NOT NULL').run();
  }],
  // 0.37.0 (étape 31, point 4 ; CPT-01 à CPT-04) : compteurs et relevés ; plan préventif déclenché par un compteur d'heures.
  ['039_compteurs', `
    CREATE TABLE compteurs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      reference TEXT NOT NULL CHECK (length(reference) BETWEEN 7 AND 20),
      type TEXT NOT NULL CHECK (type IN ('electricite', 'gaz', 'mazout', 'eau', 'heures')),
      unite TEXT NOT NULL CHECK (unite IN ('kWh', 'MWh', 'm³', 'L', 'h')),
      nom_fr TEXT NOT NULL CHECK (length(nom_fr) BETWEEN 1 AND 200),
      nom_nl TEXT NOT NULL CHECK (length(nom_nl) BETWEEN 1 AND 200),
      lieu_id INTEGER NOT NULL REFERENCES lieux(id) ON DELETE RESTRICT,
      equipement_id INTEGER REFERENCES equipements(id) ON DELETE RESTRICT,
      ean TEXT CHECK (ean IS NULL OR (length(ean) = 18 AND ean NOT GLOB '*[^0-9]*')),
      numero_serie TEXT CHECK (numero_serie IS NULL OR length(numero_serie) BETWEEN 1 AND 100),
      principal INTEGER NOT NULL DEFAULT 1 CHECK (principal IN (0, 1)),
      emplacement TEXT CHECK (emplacement IS NULL OR length(emplacement) BETWEEN 1 AND 300),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      motif_desactivation TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0, 1)),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (entite_id, reference),
      CHECK ((is_active = 0) = (motif_desactivation IS NOT NULL))
    );
    CREATE INDEX idx_compteurs_lieu ON compteurs(lieu_id);
    CREATE INDEX idx_compteurs_equipement ON compteurs(equipement_id);
    CREATE TABLE compteur_releves (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      compteur_id INTEGER NOT NULL REFERENCES compteurs(id) ON DELETE RESTRICT,
      entite_id INTEGER NOT NULL REFERENCES entites(id) ON DELETE RESTRICT,
      date_releve TEXT NOT NULL CHECK (date_releve GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]'),
      valeur REAL NOT NULL CHECK (valeur >= 0),
      valeur_fin REAL CHECK (valeur_fin IS NULL OR valeur_fin >= 0),
      remplacement INTEGER NOT NULL DEFAULT 0 CHECK (remplacement IN (0, 1)),
      numero_serie_avant TEXT,
      confirme INTEGER NOT NULL DEFAULT 0 CHECK (confirme IN (0, 1)),
      commentaire TEXT CHECK (commentaire IS NULL OR length(commentaire) BETWEEN 1 AND 500),
      annule INTEGER NOT NULL DEFAULT 0 CHECK (annule IN (0, 1)),
      motif_annulation TEXT,
      annule_par INTEGER REFERENCES users(id) ON DELETE SET NULL,
      annule_le TEXT,
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      CHECK ((remplacement = 1) = (valeur_fin IS NOT NULL)),
      CHECK ((annule = 1) = (motif_annulation IS NOT NULL))
    );
    CREATE INDEX idx_compteur_releves_compteur ON compteur_releves(compteur_id, date_releve);
    CREATE UNIQUE INDEX idx_compteur_releves_jour ON compteur_releves(compteur_id, date_releve) WHERE annule = 0 AND remplacement = 0;
    ALTER TABLE plans_preventifs ADD COLUMN compteur_id INTEGER REFERENCES compteurs(id) ON DELETE RESTRICT;
    ALTER TABLE plans_preventifs ADD COLUMN seuil_pas REAL CHECK (seuil_pas IS NULL OR seuil_pas > 0);
    ALTER TABLE plans_preventifs ADD COLUMN prochain_seuil REAL;
    ALTER TABLE plans_preventifs ADD COLUMN seuil_releve_id INTEGER REFERENCES compteur_releves(id) ON DELETE SET NULL;
    ALTER TABLE plans_preventifs ADD COLUMN seuil_avant REAL;
    ALTER TABLE preventif_occurrences ADD COLUMN seuil REAL;
    ALTER TABLE preventif_occurrences ADD COLUMN echeance_avant TEXT;
    CREATE INDEX idx_plans_preventifs_compteur ON plans_preventifs(compteur_id)
  `],
];

function migrate() {
  const db = wrapped;
  db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, applied_at TEXT DEFAULT (datetime('now')))");
  const isApplied = (name) => !!db.prepare('SELECT 1 FROM schema_migrations WHERE name = ?').get(name);
  // Une migration peut porter une étape JavaScript (troisième élément), jouée dans la même transaction après son SQL.
  for (const [name, sql, etape] of MIGRATIONS) {
    if (isApplied(name)) continue;
    db.transaction(() => {
      for (const stmt of sql.split(';').map((s) => s.trim()).filter(Boolean)) rawDb.run(stmt);
      if (etape) etape(db);
      db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(name);
    })();
    console.log(`[DB] Migration ${name} appliquée`);
  }
  saveNow();
}

/**
 * Clause SET à partir d'un corps déjà validé par un schéma ajv à additionalProperties:false.
 * Le schéma est la liste blanche des colonnes ; cette fonction ne contrôle que la forme du nom.
 */
function safeBuildUpdate(body, excludeKeys = ['id']) {
  const SAFE_COL = /^[a-z_][a-z0-9_]{0,63}$/i;
  const sets = [];
  const params = [];
  for (const [k, v] of Object.entries(body)) {
    if (excludeKeys.includes(k) || !SAFE_COL.test(k)) continue;
    sets.push(`${k} = ?`);
    params.push(v);
  }
  return { sets, params };
}

module.exports = { initDb, getDb, saveNow, safeBuildUpdate, MIGRATIONS };
