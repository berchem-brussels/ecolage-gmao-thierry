/**
 * Compte rendu d'une tâche (0.23.0, étape 19, point 1 ; OUV-04, CLO-01 ; règle 18 de services/taches.js) : écrit par
 * l'intervenant (le jour même pour une tâche terminée), corrigé par le service, jamais lu par le demandeur ni envoyé dans
 * une notification ou un courriel ; journal sans le texte.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');

let srv;
let admin;
let ea;
let eb;
let resp;
let gestB;
let chef;
let o1;
let o2;
let agent;
let lecteur;
let local;
let eclairage;

const TEXTE = 'Tube fluorescent remplacé ; le starter était grillé. Prévoir un contrôle du ballast.';
const jour = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + n * 86400000));
const sql = (date) => date.toISOString().replace('T', ' ').slice(0, 19);
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const journal = (id) => getDb().prepare("SELECT user_id, details_json FROM audit_log WHERE action = 'tache.compte_rendu' AND entity_id = ? ORDER BY id").all(id)
  .map((x) => ({ user_id: x.user_id, ...JSON.parse(x.details_json) }));
const valeur = async (c, liste, code) => (await c.get(`/api/listes-valeurs?liste=${liste}&limit=200`)).body.data.find((v) => v.code === code).id;

async function tacheAffectee(ouvriers = [o1.id]) {
  const d = (await agent.post('/api/demandes', { lieu_id: local, categorie_id: eclairage.id, description: 'La lampe du bureau ne s’allume plus.' })).body.data;
  assert.equal((await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: local, priorite: 'P2', motif_priorite: 'Essai' })).status, 200);
  const t = (await resp.post(`/api/demandes/${d.id}/taches`, { titre: 'Remplacer le tube' })).body.data;
  assert.equal((await resp.put(`/api/taches/${t.id}/affectation`, { ouvriers, date_prevue: jour(0) })).status, 200);
  return { d, t };
}

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.cr@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gestB = await person(srv.base, admin, 'gestb.cr@exemple.test', eb.id, [[eb.id, 'gestionnaire']]);
  chef = await person(srv.base, admin, 'chef.cr@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  o1 = await person(srv.base, admin, 'o1.cr@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.cr@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.cr@exemple.test', ea.id);
  lecteur = await person(srv.base, admin, 'lecteur.cr@exemple.test', ea.id, [[ea.id, 'lecteur']]);
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'CR', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  local = (await resp.post('/api/lieux', { nature: 'batiment', parent_id: site.id, code: 'CR-1', nom_fr: 'Bâtiment 1', nom_nl: 'Gebouw 1' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  assert.equal((await resp.post('/api/equipes', { code: 'ELEC', nom_fr: 'Électriciens', nom_nl: 'Elektriciens', chef_id: chef.id, membres: [o1.id] })).status, 201);
});
after(() => srv.stop());

test('l’intervenant écrit le compte rendu ; le service le lit avec son auteur ; le journal note la longueur, jamais le texte', async () => {
  const { d, t } = await tacheAffectee();
  const f0 = (await o1.get(`/api/taches/${t.id}/intervention`)).body.data.tache;
  assert.equal(f0.compte_rendu, null);
  assert.equal(f0.compte_rendu_modifiable, 1, 'tâche à faire : modifiable');
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' })).status, 200);
  const r = await o1.put(`/api/taches/${t.id}/compte-rendu`, { compte_rendu: `  ${TEXTE}  ` });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.compte_rendu, TEXTE, 'espaces des bords retirés');
  assert.equal(r.body.data.compte_rendu_service, 0);
  assert.ok(r.body.data.compte_rendu_le);
  assert.equal(r.body.data.compte_rendu_par_nom, undefined, 'la fiche d’intervention ne nomme pas l’auteur');
  const s = (await resp.get(`/api/taches/${t.id}`)).body.data;
  assert.equal(s.compte_rendu, TEXTE);
  assert.equal(s.compte_rendu_par, o1.id);
  assert.equal(s.compte_rendu_modifiable, 1);
  const fiche = (await resp.get(`/api/demandes/${d.id}`)).body.data;
  assert.equal(fiche.taches.find((x) => x.id === t.id).compte_rendu, TEXTE, 'sur la fiche du service');
  const j = journal(t.id);
  assert.equal(j.length, 1);
  assert.equal(j[0].user_id, o1.id);
  assert.equal(j[0].compte_rendu_longueur, TEXTE.length);
  assert.equal(j[0].rang, 1);
  const brut = getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'tache.compte_rendu' AND entity_id = ?").get(t.id).details_json;
  assert.ok(!brut.includes('starter'), 'jamais le texte au journal');
  // Même texte : rien n'est écrit.
  assert.equal((await o1.put(`/api/taches/${t.id}/compte-rendu`, { compte_rendu: TEXTE })).status, 200);
  assert.equal(journal(t.id).length, 1);
});

test('jamais au demandeur : ni sur sa fiche, ni par l’API, ni dans une notification ou un courriel', async () => {
  const { d, t } = await tacheAffectee();
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee', debut: new Date(Date.now() - 3600000).toISOString(), fin: new Date().toISOString(), compte_rendu: TEXTE })).status, 200);
  const brut = JSON.stringify((await agent.get(`/api/demandes/${d.id}`)).body);
  assert.equal(JSON.parse(brut).data.id, d.id);
  assert.ok(!brut.includes('starter') && !brut.includes('compte_rendu'), 'fiche du demandeur sans compte rendu');
  const mes = JSON.stringify((await agent.get('/api/demandes?perimetre=miennes')).body);
  assert.ok(!mes.includes('starter'));
  assert.equal((await agent.get(`/api/taches/${t.id}`)).status, 403);
  const p = await agent.put(`/api/taches/${t.id}/compte-rendu`, { compte_rendu: 'Piraté' });
  assert.ok([403, 404].includes(p.status), String(p.status));
  const notifs = JSON.stringify(getDb().prepare('SELECT * FROM notifications').all());
  const courriels = JSON.stringify(getDb().prepare('SELECT * FROM courriels').all());
  assert.ok(!notifs.includes('starter') && !courriels.includes('starter'), 'aucun avis ne porte le texte');
  const mcp = await tool(agent, 'get_demande', { id: d.id });
  assert.equal(mcp.data.id, d.id, 'le demandeur lit bien sa demande par le MCP');
  assert.ok(!JSON.stringify(mcp).includes('starter'), 'MCP du demandeur sans compte rendu');
});

test('avec « Terminer » seulement ; un autre passage refuse le compte rendu', async () => {
  const { t } = await tacheAffectee();
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours', compte_rendu: 'Trop tôt' })).body.code, 'TACHE_COMPTE_RENDU_INUTILE');
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' })).status, 200);
  const f = await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee', compte_rendu: TEXTE });
  assert.equal(f.status, 200, JSON.stringify(f.body));
  assert.equal(f.body.data.compte_rendu, TEXTE);
  assert.equal(f.body.data.compte_rendu_modifiable, 1, 'terminée aujourd’hui : encore modifiable');
  assert.equal(journal(t.id).length, 1);
  // Terminer sans compte rendu ne touche pas celui qui est déjà écrit.
  const { t: t2 } = await tacheAffectee();
  assert.equal((await o1.put(`/api/taches/${t2.id}/compte-rendu`, { compte_rendu: TEXTE })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t2.id}/etat`, { etat: 'en_cours' })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t2.id}/etat`, { etat: 'terminee' })).body.data.compte_rendu, TEXTE);
});

test('tâche terminée un autre jour : l’intervenant ne l’écrit plus ; le service le corrige, dit « par le service »', async () => {
  const { t } = await tacheAffectee();
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee', compte_rendu: TEXTE })).status, 200);
  const hier = new Date(Date.now() - 26 * 3600000);
  getDb().prepare('UPDATE demande_taches SET debut_reel = ?, fin_reelle = ? WHERE id = ?').run(sql(new Date(hier.getTime() - 3600000)), sql(hier), t.id);
  const f = (await o1.get(`/api/taches/${t.id}/intervention`)).body.data.tache;
  assert.equal(f.compte_rendu_modifiable, 0);
  assert.equal((await o1.put(`/api/taches/${t.id}/compte-rendu`, { compte_rendu: 'Ajout' })).body.code, 'COMPTE_RENDU_JOUR_MEME');
  const c = await resp.put(`/api/taches/${t.id}/compte-rendu`, { compte_rendu: `${TEXTE} Corrigé.` });
  assert.equal(c.status, 200, JSON.stringify(c.body));
  assert.equal(c.body.data.compte_rendu_service, 1);
  assert.equal(c.body.data.compte_rendu_par, resp.id);
  const f2 = (await o1.get(`/api/taches/${t.id}/intervention`)).body.data.tache;
  assert.equal(f2.compte_rendu, `${TEXTE} Corrigé.`, 'l’intervenant lit la correction');
  assert.equal(f2.compte_rendu_service, 1, '« corrigé par le service »');
  // Vide : retiré ; longueur 0 au journal.
  const v = await resp.put(`/api/taches/${t.id}/compte-rendu`, { compte_rendu: '   ' });
  assert.equal(v.body.data.compte_rendu, null);
  assert.equal(v.body.data.compte_rendu_le, null);
  assert.equal(v.body.data.compte_rendu_service, 0);
  assert.equal(journal(t.id).at(-1).compte_rendu_longueur, 0);
});

test('tâche annulée, demande fermée : refusé ; trop long : refusé', async () => {
  const { t } = await tacheAffectee();
  assert.equal((await resp.put(`/api/taches/${t.id}/compte-rendu`, { compte_rendu: 'x'.repeat(2001) })).status, 400);
  assert.equal((await resp.post(`/api/taches/${t.id}/etat`, { etat: 'annulee', motif: 'Doublon' })).status, 200);
  assert.equal((await resp.put(`/api/taches/${t.id}/compte-rendu`, { compte_rendu: TEXTE })).body.code, 'TACHE_FERMEE');
  const { d, t: t2 } = await tacheAffectee();
  assert.equal((await o1.post(`/api/taches/${t2.id}/etat`, { etat: 'en_cours' })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t2.id}/etat`, { etat: 'terminee', compte_rendu: TEXTE })).status, 200);
  const usure = await valeur(resp, 'cause_panne', 'usure');
  assert.equal((await resp.post(`/api/demandes/${d.id}/transitions`, { etat: 'cloturee', motif_id: usure })).status, 200);
  assert.equal((await resp.put(`/api/taches/${t2.id}/compte-rendu`, { compte_rendu: 'Après coup' })).body.code, 'COMPTE_RENDU_FIGE');
  assert.equal((await resp.get(`/api/taches/${t2.id}`)).body.data.compte_rendu_modifiable, 0);
  assert.equal((await o1.get(`/api/taches/${t2.id}/intervention`)).body.data.tache.compte_rendu_modifiable, 0);
});

test('qui peut écrire : autre ouvrier 404, lecteur 403, autre entité 403 ; chef d’équipe « pour » son ouvrier ; MCP', async () => {
  const { t } = await tacheAffectee();
  assert.equal((await o2.put(`/api/taches/${t.id}/compte-rendu`, { compte_rendu: TEXTE })).status, 404);
  assert.equal((await lecteur.put(`/api/taches/${t.id}/compte-rendu`, { compte_rendu: TEXTE })).status, 403);
  assert.equal((await lecteur.get(`/api/taches/${t.id}`)).body.data.compte_rendu_modifiable, 0, 'le lecteur lit sans écrire');
  assert.equal((await gestB.put(`/api/taches/${t.id}/compte-rendu`, { compte_rendu: TEXTE })).status, 403);
  const c = await chef.put(`/api/taches/${t.id}/compte-rendu`, { compte_rendu: TEXTE });
  assert.equal(c.status, 200, JSON.stringify(c.body));
  assert.equal(c.body.data.compte_rendu_service, 0, 'le chef agit comme intervenant');
  assert.deepEqual(journal(t.id).at(-1).pour_ouvriers, [o1.id]);
  const m = await tool(o1, 'set_compte_rendu_tache', { id: t.id, compte_rendu: 'Par le MCP.' });
  assert.equal(m.data.compte_rendu, 'Par le MCP.');
  assert.equal(getDb().prepare("SELECT channel FROM audit_log WHERE action = 'tache.compte_rendu' AND entity_id = ? ORDER BY id DESC").get(t.id).channel, 'mcp');
});

test('migration 021 depuis une base de la 0.22.x : colonnes du compte rendu ajoutées, tâches gardées ; contrôle de la longueur en base', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { spawnSync } = require('child_process');
  // 0.35.0 (point 3) : un sous-processus figé à sa sortie (vu 2 fois sur ~500 lancements sous Node 20) échoue en deux minutes
  // au lieu de bloquer la suite et le travail « tests » de GitHub jusqu'à son délai.
  const { SOUS_PROCESSUS_MAX_MS } = require('./helpers');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gmao-021-'));
  const env = { PATH: process.env.PATH, NODE_ENV: 'test', APP_TEST_MODE: '1', DB_PATH: path.join(dir, 'd.db') };
  const run = (code) => spawnSync(process.execPath, ['-e', code], { cwd: path.join(__dirname, '..'), env, encoding: 'utf8', timeout: SOUS_PROCESSUS_MAX_MS });
  const prep = run(`
    const initSqlJs = require('sql.js'); const fs = require('fs');
    const { MIGRATIONS } = require('./src/database');
    initSqlJs().then((SQL) => {
      const db = new SQL.Database();
      db.run("CREATE TABLE schema_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, applied_at TEXT DEFAULT (datetime('now')))");
      for (const [name, sql] of MIGRATIONS.slice(0, 20)) { for (const s of sql.split(';').map((x) => x.trim()).filter(Boolean)) db.run(s); db.run('INSERT INTO schema_migrations (name) VALUES (?)', [name]); }
      db.run("INSERT INTO entites (code, nom_fr, nom_nl) VALUES ('AC', 'A', 'A')");
      db.run("INSERT INTO demande_taches (demande_id, entite_id, rang, titre) VALUES (1, 1, 1, 'Tâche de la 0.22')");
      db.run("INSERT INTO categories (entite_id, code, libelle_fr, libelle_nl, priorite_defaut, validation) VALUES (1, 'DOM', 'D', 'D', 'P3', 0)");
      db.run("INSERT INTO categories (entite_id, parent_id, code, libelle_fr, libelle_nl) VALUES (1, 1, 'NAT', 'N', 'N')");
      fs.writeFileSync(process.env.DB_PATH, Buffer.from(db.export()));
    });`);
  assert.equal(prep.status, 0, prep.stderr);
  const lire = `require('./src/database').initDb().then((d) => console.log(JSON.stringify({
    migrations: d.prepare('SELECT name FROM schema_migrations ORDER BY id').all().map((m) => m.name),
    tache: d.prepare('SELECT titre, compte_rendu, compte_rendu_le, compte_rendu_par, compte_rendu_service FROM demande_taches').get(),
    signatures: d.prepare("SELECT code, signature FROM categories WHERE code IN ('DOM', 'NAT') ORDER BY id").all(),
    table: d.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name = 'tache_signatures'").get().n })))`;
  const out = run(lire);
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /\[DB\] Migration 021_etape19 appliquée/);
  const r = JSON.parse(out.stdout.trim().split('\n').pop());
  assert.equal(r.migrations.at(-1), '036_plan_pluriannuel');
  assert.deepEqual(r.tache, { titre: 'Tâche de la 0.22', compte_rendu: null, compte_rendu_le: null, compte_rendu_par: null, compte_rendu_service: 0 });
  // Point 4 (OUV-09) : un domaine porte « signature non exigée », une nature la reprend de son domaine ; table des signatures.
  assert.deepEqual(r.signatures, [{ code: 'DOM', signature: 0 }, { code: 'NAT', signature: null }]);
  assert.equal(r.table, 1);
  assert.doesNotMatch(run(lire).stdout, /Migration 021_etape19 appliquée/, 'pas de relance');
  const mal = run(`require('./src/database').initDb().then((d) => { try { d.prepare("UPDATE demande_taches SET compte_rendu = '${'x'.repeat(2001)}'").run(); console.log('accepte'); } catch { console.log('refuse'); } })`);
  assert.match(mal.stdout, /refuse/);
});
