/**
 * 0.37.1 : jeu de démonstration prêt à montrer (src/demo/scenario.js, DV-264) et limite de connexions (V1).
 *   - Toute table de la base est rangée : vidée ou gardée. Une migration qui en ajoute une sans la ranger casse ce test.
 *   - Refus sans comptes, puis sans --remplacer ; avec --remplacer, les anciennes demandes et leurs fichiers partent, les
 *     comptes, mots de passe, rôles, réglages, lieux et le journal restent ; aucun courriel en file, aucun geste refusé.
 *   - Chargé un samedi, un jour férié et en août : mêmes fiches, une demande en retard au plus.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { SOUS_PROCESSUS_MAX_MS } = require('./helpers');

const RACINE = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gmao-scenario-'));
const env = { PATH: process.env.PATH, NODE_ENV: 'test', APP_TEST_MODE: '1', DB_PATH: path.join(dir, 'd.db'), DEMO_ALLOWED: '1' };
const PIECES = path.join(dir, 'pieces');
const lancer = (args, plus = {}) => spawnSync(process.execPath, args, { cwd: RACINE, env: { ...env, ...plus }, encoding: 'utf8', timeout: SOUS_PROCESSUS_MAX_MS });
const demo = (...args) => lancer(['src/demo.js', ...args]);
const q = (sql) => JSON.parse(lancer(['-e', "require('./src/database').initDb().then((db) => console.log(JSON.stringify(db.prepare(process.argv[1]).all())))", sql]).stdout.trim().split('\n').pop());

test('chaque table de la base est rangée, une seule fois, parmi les tables vidées ou gardées', () => {
  const { MOUVEMENTS, GARDEES } = require('../src/demo/scenario');
  const toutes = q("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").map((t) => t.name).sort();
  assert.deepEqual([...MOUVEMENTS, ...GARDEES].sort(), toutes);
  for (const t of ['audit_log', 'users', 'user_roles', 'app_settings', 'parametres_entite', 'lieux', 'tickets', 'documents', 'patrimoine_documents']) assert.ok(GARDEES.includes(t), t);
});

test('refus sans comptes, puis sans --remplacer ; remplacement sans toucher aux comptes, au patrimoine ni au journal', () => {
  const install = lancer(['-e', `require('./src/database').initDb().then((db) => {
    const e1 = db.prepare("INSERT INTO entites (code, nom_fr, nom_nl) VALUES ('AC', 'A', 'A')").run().lastInsertRowid;
    db.prepare("INSERT INTO entites (code, nom_fr, nom_nl) VALUES ('CPAS', 'C', 'C')").run();
    db.prepare("INSERT INTO users (email, first_name, last_name, user_role, entite_id) VALUES ('x@exemple.test', 'x', 'x', 'admin', ?)").run(e1);
    require('./src/services/listes-valeurs').seedAll(); require('./src/services/categories').seedAll(); require('./src/services/priorites').seedAll();
    require('./src/services/calendrier').seedAll(); require('./src/services/cycle').seedAll();
    require('./src/database').saveNow();
  })`]);
  assert.equal(install.status, 0, install.stderr);
  const sans = demo('--scenario');
  assert.equal(sans.status, 1);
  assert.match(sans.stderr, /comptes de démonstration absents \(AC, CPAS\)/);
  assert.equal(demo().status, 0);
  const un = demo('--scenario');
  assert.equal(un.status, 0, un.stderr);
  assert.match(un.stdout, /Créé : 24 demande\(s\), 6 réservation\(s\) et 4 prêt\(s\)/);
  assert.doesNotMatch(un.stdout, /Non créé/);
  const refus = demo('--scenario');
  assert.equal(refus.status, 1);
  assert.match(refus.stderr, /ajoutez --remplacer/);

  // Une trace de recette, avec son fichier, et ce qui doit rester.
  fs.mkdirSync(PIECES, { recursive: true });
  fs.writeFileSync(path.join(PIECES, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg'), 'x');
  fs.writeFileSync(path.join(PIECES, 'autre.pdf'), 'x');
  const trace = lancer(['-e', `require('./src/database').initDb().then((db) => {
    const d = db.prepare('SELECT id, entite_id, demandeur_id FROM demandes LIMIT 1').get();
    db.prepare("UPDATE demandes SET description = 'Recette 0.16.1' WHERE id = ?").run(d.id);
    db.prepare("INSERT INTO pieces_jointes (entite_id, demande_id, auteur_id, fichier, nom, type, octets) VALUES (?, ?, ?, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg', 'r.jpg', 'image/jpeg', 1)").run(d.entite_id, d.id, d.demandeur_id);
    db.prepare("UPDATE lieux SET photo_fichier = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb.jpg' WHERE code = 'AC-B1'").run();
    db.prepare("UPDATE users SET ui_mode = 'complet' WHERE is_demo = 1").run();
    db.prepare("INSERT INTO patrimoine_documents (entite_id, reference, lieu_id, titre) SELECT entite_id, 'DOC-0099', id, 'Plan (recette)' FROM lieux WHERE code = 'AC-B1'").run();
    require('./src/database').saveNow();
  })`]);
  assert.equal(trace.status, 0, trace.stderr);
  const GARDE = `SELECT (SELECT COUNT(*) || group_concat(password_hash) FROM users) AS comptes, (SELECT COUNT(*) FROM user_roles) AS roles, (SELECT COUNT(*) FROM lieux) AS lieux,
    (SELECT photo_fichier FROM lieux WHERE code = 'AC-B1') AS photo, (SELECT COUNT(*) FROM equipements) AS equipements, (SELECT COUNT(*) FROM salles) AS salles,
    (SELECT COUNT(*) FROM categories) AS categories, (SELECT COUNT(*) FROM materiel_articles) AS articles`;
  const avant = q(GARDE);
  const journal = q('SELECT COUNT(*) AS n FROM audit_log')[0].n;
  const deux = demo('--scenario', '--remplacer');
  assert.equal(deux.status, 0, deux.stderr);
  assert.match(deux.stdout, /Effacé : 24 demande\(s\), 6 réservation\(s\), 4 prêt\(s\), 8 plan\(s\) préventif\(s\), 7 compteur\(s\), 7 contrôle\(s\) et 1 fichier\(s\)/);
  assert.deepEqual(q(GARDE), avant);
  assert.ok(q('SELECT COUNT(*) AS n FROM audit_log')[0].n > journal, 'le journal s’allonge, il ne se vide jamais');
  assert.deepEqual(fs.readdirSync(PIECES).filter((f) => !f.endsWith('.png')), ['autre.pdf'], 'le fichier de recette est parti, les autres restent, aucune invitation orpheline');
  assert.deepEqual(q("SELECT COUNT(*) AS n FROM demandes WHERE description LIKE '%Recette%'"), [{ n: 0 }]);
  assert.deepEqual(q('SELECT (SELECT COUNT(*) FROM courriels) AS courriels, (SELECT COUNT(*) FROM pragma_foreign_key_check) AS orphelins'), [{ courriels: 0, orphelins: 0 }]);
  assert.deepEqual(q("SELECT DISTINCT version_vue AS v FROM users WHERE is_demo = 1"), [{ v: require('../package.json').version }]);
  // 0.38.0 (point 0) : comptes de démonstration en « Simple » ; document de bâtiment laissé par une recette, gardé et nommé.
  assert.deepEqual(q('SELECT DISTINCT ui_mode AS m FROM users WHERE is_demo = 1'), [{ m: 'simple' }]);
  assert.match(deux.stdout, /document\(s\) de bâtiment ou d’équipement hors démonstration \(DOC-0099 Plan \(recette\)\)/);
  const etats = q("SELECT DISTINCT etat FROM demandes WHERE entite_id = 1").map((e) => e.etat).sort();
  assert.deepEqual(etats, ['a_qualifier', 'cloturee', 'en_attente', 'en_cours', 'en_validation', 'externe', 'planifiee', 'terminee']);
});

test('chargé un samedi soir, un jour férié, un vendredi et en août : rien de refusé, une demande en retard au plus', () => {
  const horloge = path.join(dir, 'horloge.js');
  fs.writeFileSync(horloge, `const V = Date; const dec = V.parse(process.env.QUAND) - V.now();
    globalThis.Date = class extends V { constructor(...a) { if (a.length) super(...a); else super(V.now() + dec); } static now() { return V.now() + dec; } };`);
  for (const quand of ['2027-01-02T20:00:00+01:00', '2027-01-01T09:00:00+01:00', '2027-01-15T10:00:00+01:00', '2027-08-16T09:00:00+02:00']) {
    const r = lancer(['-r', horloge, 'src/demo.js', '--scenario', '--remplacer'], { QUAND: quand });
    assert.equal(r.status, 0, `${quand} ${r.stderr}`);
    assert.doesNotMatch(r.stdout, /Non créé/, `${quand} ${r.stdout}`);
    const sql = new Date(quand).toISOString().slice(0, 19).replace('T', ' ');
    const retard = q(`SELECT numero FROM demandes WHERE etat IN ('a_qualifier', 'qualifiee', 'planifiee', 'en_cours') AND (echeance_le < '${sql}' OR (etat = 'a_qualifier' AND prise_en_charge_le < '${sql}'))`);
    assert.ok(retard.length <= 1, `${quand} ${JSON.stringify(retard)}`);
  }
});

test('connexion : la seizième en un quart d’heure est refusée (standard), en disant combien de minutes attendre', async () => {
  const port = 34000 + Math.floor(Math.random() * 2000);
  const p = spawn(process.execPath, ['src/index.js'], { cwd: RACINE, env: { PATH: process.env.PATH, NODE_ENV: 'test', DB_PATH: path.join(dir, 'l.db'), PORT: String(port) }, stdio: 'ignore' });
  try {
    const essai = (langue = 'fr') => fetch(`http://127.0.0.1:${port}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept-Language': langue }, body: '{"email":"x@exemple.test","password":"y"}' });
    for (let i = 0; i < 100; i += 1) { try { await fetch(`http://127.0.0.1:${port}/api/version`); break; } catch (e) { await new Promise((r) => { setTimeout(r, 100); }); } }
    for (let i = 1; i <= 15; i += 1) assert.equal((await essai()).status, 401, `essai ${i}`);
    const r = await essai();
    assert.equal(r.status, 429);
    const b = await r.json();
    assert.equal(b.code, 'TOO_MANY');
    assert.match(b.message, /^Trop de connexions depuis ce poste en un quart d’heure\. Réessayez dans 1[45] minute\(s\)\.$/);
    assert.match((await (await essai('nl')).json()).message, /^Te veel aanmeldingen/);
  } finally { p.kill(); }
});
