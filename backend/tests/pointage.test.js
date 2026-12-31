/**
 * Pause, reprise et correction des heures d'une tâche (0.22.0, étape 18, point 2 ; OUV-03), accès et clé d'un lieu,
 * téléphone du profil (OUV-02, DV-210), migration 019 depuis une base de la 0.21.x.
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
let site;
let local;
let eclairage;
let equipe;

const jour = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + n * 86400000));
const sql = (date) => date.toISOString().replace('T', ' ').slice(0, 19);
const ilya = (min) => new Date(Date.now() - min * 60000);
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const journal = (action, id) => getDb().prepare('SELECT user_id, details_json FROM audit_log WHERE action = ? AND entity_id = ? ORDER BY id').all(action, id)
  .map((x) => ({ user_id: x.user_id, ...JSON.parse(x.details_json) }));

async function tacheAffectee(ouvriers = [o1.id], extra = {}) {
  const d = (await agent.post('/api/demandes', { lieu_id: local, categorie_id: eclairage.id, description: 'La lampe du bureau ne s’allume plus.' })).body.data;
  assert.equal((await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: local, priorite: 'P2', motif_priorite: 'Essai' })).status, 200);
  const t = (await resp.post(`/api/demandes/${d.id}/taches`, { titre: 'Remplacer le tube' })).body.data;
  assert.equal((await resp.put(`/api/taches/${t.id}/affectation`, { ouvriers, date_prevue: jour(0), ...extra })).status, 200);
  return { d, t };
}

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.pt@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gestB = await person(srv.base, admin, 'gestb.pt@exemple.test', eb.id, [[eb.id, 'gestionnaire']]);
  chef = await person(srv.base, admin, 'chef.pt@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  o1 = await person(srv.base, admin, 'o1.pt@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.pt@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.pt@exemple.test', ea.id);
  site = (await resp.post('/api/lieux', { nature: 'site', code: 'PT', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', acces: 'Clé au bureau de l’accueil.' })).body.data;
  const l = await resp.post('/api/lieux', { nature: 'batiment', parent_id: site.id, code: 'PT-1', nom_fr: 'Bâtiment 1', nom_nl: 'Gebouw 1' });
  assert.equal(l.status, 201, JSON.stringify(l.body));
  local = l.body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  equipe = (await resp.post('/api/equipes', { code: 'PEINT', nom_fr: 'Peintres', nom_nl: 'Schilders', chef_id: chef.id, membres: [o1.id] })).body.data;
});
after(() => srv.stop());

test('pause et reprise : la tâche reste en cours, dite en pause ; une seule pause ouverte ; temps travaillé sans les pauses', async () => {
  const { t } = await tacheAffectee();
  assert.equal((await o1.post(`/api/taches/${t.id}/pause`, {})).body.code, 'TACHE_PAS_EN_COURS');
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' })).status, 200);
  const p = await o1.post(`/api/taches/${t.id}/pause`, {});
  assert.equal(p.status, 200, JSON.stringify(p.body));
  assert.equal(p.body.data.etat, 'en_cours');
  assert.equal(p.body.data.en_pause, 1);
  assert.equal(p.body.data.pauses.length, 1);
  assert.equal((await o1.post(`/api/taches/${t.id}/pause`, {})).body.code, 'TACHE_DEJA_EN_PAUSE');
  const liste = (await o1.get('/api/taches?vue=jour')).body.data.find((x) => x.id === t.id);
  assert.equal(liste.en_pause, 1);
  const r = await o1.post(`/api/taches/${t.id}/reprise`, {});
  assert.equal(r.body.data.en_pause, 0);
  assert.equal((await o1.post(`/api/taches/${t.id}/reprise`, {})).body.code, 'TACHE_PAS_EN_PAUSE');
  // Temps travaillé : 60 minutes, dont une pause de 15 minutes, posées en base.
  const db = getDb();
  db.prepare('UPDATE demande_taches SET debut_reel = ? WHERE id = ?').run(sql(ilya(60)), t.id);
  db.prepare('UPDATE tache_pauses SET debut = ?, fin = ? WHERE tache_id = ?').run(sql(ilya(40)), sql(ilya(25)), t.id);
  const f = (await o1.get(`/api/taches/${t.id}/intervention`)).body.data.tache;
  assert.ok(f.duree_travail_min >= 44 && f.duree_travail_min <= 46, `${f.duree_travail_min}`);
  assert.equal(journal('tache.pause', t.id).length, 1);
  assert.equal(journal('tache.reprise', t.id).length, 1);
});

test('0.38.0 (point 0) : le temps affiché pendant le travail ne dépasse jamais celui de la tâche terminée à la même minute', async () => {
  const { t } = await tacheAffectee();
  await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' });
  // Commencée 5 secondes avant une minute pleine, regardée 50 secondes après : l'écran proposera cette minute pleine comme fin.
  const db = getDb();
  const minute = new Date(Math.floor(Date.now() / 60000) * 60000);
  db.prepare('UPDATE demande_taches SET debut_reel = ? WHERE id = ?').run(sql(new Date(minute.getTime() - 5000)), t.id);
  const taches = require('../src/services/taches');
  const lue = db.prepare('SELECT * FROM demande_taches WHERE id = ?').get(t.id);
  assert.equal(taches.temps(lue, new Date(minute.getTime() + 50000)).duree_travail_min, 0, 'avant : 1');
  assert.equal(taches.temps({ ...lue, etat: 'terminee', fin_reelle: sql(minute) }).duree_travail_min, 0);
  assert.equal(taches.temps(lue, new Date(minute.getTime() + 25 * 60000)).duree_travail_min, 25);
});

test('terminer pendant une pause ferme la pause ; remettre à faire efface les pauses avec les heures', async () => {
  const { t } = await tacheAffectee();
  await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' });
  await o1.post(`/api/taches/${t.id}/pause`, {});
  const f = await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee' });
  assert.equal(f.status, 200, JSON.stringify(f.body));
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM tache_pauses WHERE tache_id = ? AND fin IS NULL').get(t.id).n, 0);
  assert.equal(f.body.data.en_pause, 0);
  const { t: t2 } = await tacheAffectee();
  await o1.post(`/api/taches/${t2.id}/etat`, { etat: 'en_cours' });
  await o1.post(`/api/taches/${t2.id}/pause`, {});
  assert.equal((await resp.post(`/api/taches/${t2.id}/etat`, { etat: 'a_faire' })).status, 200);
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM tache_pauses WHERE tache_id = ?').get(t2.id).n, 0, 'remettre à faire efface les pauses');
});

test('chef d’équipe : pause et reprise pour son ouvrier, « pour » au journal ; un autre ouvrier : 404 ; l’autre entité : 403', async () => {
  const { t } = await tacheAffectee();
  await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' });
  assert.equal((await chef.post(`/api/taches/${t.id}/pause`, {})).status, 200);
  assert.deepEqual(journal('tache.pause', t.id).at(-1).pour_ouvriers, [o1.id]);
  assert.equal((await o2.post(`/api/taches/${t.id}/reprise`, {})).status, 404);
  assert.equal((await agent.post(`/api/taches/${t.id}/reprise`, {})).status, 403);
  assert.equal((await gestB.post(`/api/taches/${t.id}/reprise`, {})).status, 403);
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM tache_pauses WHERE tache_id = ? AND fin IS NULL').get(t.id).n, 1, 'rien d’écrit');
  assert.equal((await chef.post(`/api/taches/${t.id}/reprise`, {})).status, 200);
});

test('correction des heures : l’ouvrier le jour même, contrôles des heures et des pauses ; journal avant et après', async () => {
  const { t } = await tacheAffectee();
  await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' });
  await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee' });
  const debut = ilya(90).toISOString();
  const fin = ilya(30).toISOString();
  const r = await o1.put(`/api/taches/${t.id}/heures`, { debut, fin });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.debut_reel, sql(new Date(debut)));
  assert.equal(r.body.data.fin_reelle, sql(new Date(fin)));
  const j = journal('tache.heures', t.id).at(-1);
  assert.deepEqual(Object.keys(j.avant).sort(), ['debut_reel', 'fin_reelle']);
  assert.equal(j.apres.fin_reelle, sql(new Date(fin)));
  assert.equal((await o1.put(`/api/taches/${t.id}/heures`, { fin: ilya(95).toISOString() })).body.code, 'TACHE_FIN_AVANT_DEBUT');
  assert.equal((await o1.put(`/api/taches/${t.id}/heures`, { fin: new Date(Date.now() + 3600000).toISOString() })).body.code, 'TACHE_HEURE_FUTURE');
  // Une pause hors des nouvelles heures est refusée.
  getDb().prepare('INSERT INTO tache_pauses (tache_id, debut, fin) VALUES (?, ?, ?)').run(t.id, sql(ilya(80)), sql(ilya(70)));
  assert.equal((await o1.put(`/api/taches/${t.id}/heures`, { debut: ilya(75).toISOString() })).body.code, 'TACHE_PAUSE_HORS_HEURES');
  // Le lendemain (fin d'hier) : l'ouvrier ne corrige plus, le gestionnaire si.
  getDb().prepare('UPDATE demande_taches SET debut_reel = ?, fin_reelle = ? WHERE id = ?').run(`${jour(-1)} 07:00:00`, `${jour(-1)} 09:00:00`, t.id);
  getDb().prepare('DELETE FROM tache_pauses WHERE tache_id = ?').run(t.id);
  const hier = await o1.put(`/api/taches/${t.id}/heures`, { fin: `${jour(-1)}T09:30:00Z` });
  assert.equal(hier.status, 403);
  assert.equal(hier.body.code, 'HEURES_JOUR_MEME');
  assert.equal((await chef.put(`/api/taches/${t.id}/heures`, { fin: `${jour(-1)}T09:30:00Z` })).body.code, 'HEURES_JOUR_MEME');
  const g = await resp.put(`/api/taches/${t.id}/heures`, { fin: `${jour(-1)}T09:30:00Z` });
  assert.equal(g.status, 200, JSON.stringify(g.body));
  assert.equal(g.body.data.fin_reelle, `${jour(-1)} 09:30:00`);
  assert.deepEqual(journal('tache.heures', t.id).at(-1).avant, { fin_reelle: `${jour(-1)} 09:00:00` }, 'seul le champ changé');
});

test('correction des heures : tâche à faire ou annulée refusée ; tâche en cours : début seulement', async () => {
  const { t } = await tacheAffectee();
  assert.equal((await o1.put(`/api/taches/${t.id}/heures`, { debut: ilya(10).toISOString() })).body.code, 'TACHE_HEURES_ETAT');
  await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' });
  assert.equal((await o1.put(`/api/taches/${t.id}/heures`, { fin: ilya(1).toISOString() })).body.code, 'TACHE_HEURES_INUTILES');
  const r = await o1.put(`/api/taches/${t.id}/heures`, { debut: ilya(20).toISOString() });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(Math.abs(new Date(`${r.body.data.debut_reel.replace(' ', 'T')}Z`) - ilya(20)) < 60000);
});

test('accès et clé : lus par le service et sur la fiche d’intervention (le plus proche du local), pas par un agent ; jamais le texte au journal', async () => {
  const { t } = await tacheAffectee();
  assert.equal((await agent.get(`/api/lieux/${site.id}`)).body.data.acces, undefined, 'un agent ne lit pas l’accès');
  assert.equal((await resp.get(`/api/lieux/${site.id}`)).body.data.acces, 'Clé au bureau de l’accueil.');
  let a = (await o1.get(`/api/taches/${t.id}/intervention`)).body.data.demande.acces;
  assert.deepEqual([a.texte, a.code, a.du_lieu], ['Clé au bureau de l’accueil.', 'PT', 0], 'repris du site');
  assert.equal((await resp.put(`/api/lieux/${local}`, { acces: 'Badge à demander à M. Dupont, poste 1234.' })).status, 200);
  a = (await o1.get(`/api/taches/${t.id}/intervention`)).body.data.demande.acces;
  assert.deepEqual([a.texte, a.du_lieu], ['Badge à demander à M. Dupont, poste 1234.', 1]);
  const lignes = getDb().prepare("SELECT details_json FROM audit_log WHERE entity_type = 'lieu' AND entity_id IN (?, ?)").all(site.id, local).map((x) => x.details_json).join(' ');
  assert.ok(!lignes.includes('Badge') && !lignes.includes('Clé au'), 'le texte ne va jamais au journal');
  assert.ok(lignes.includes('"acces_modifie":1') && lignes.includes('"acces_donne":1'));
  assert.equal((await resp.put(`/api/lieux/${local}`, { acces: '' })).body.data.acces, null, 'vide : retiré');
  assert.equal((await o1.put(`/api/lieux/${local}`, { acces: 'Piraté' })).status, 403);
});

test('téléphone du profil : saisi par la personne, lu sur la fiche d’intervention et par le service ; jamais au journal', async () => {
  const { d, t } = await tacheAffectee();
  const r = await agent.put('/api/auth/telephone', { telephone: ' +32 2 123 45 67 ' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.telephone, '+32 2 123 45 67');
  assert.equal((await agent.put('/api/auth/telephone', { telephone: 'appelez-moi' })).status, 400);
  assert.equal((await o1.get(`/api/taches/${t.id}/intervention`)).body.data.demande.demandeur.telephone, '+32 2 123 45 67');
  assert.equal((await resp.get(`/api/demandes/${d.id}`)).body.data.demandeur_telephone, '+32 2 123 45 67');
  assert.equal((await agent.get(`/api/demandes/${d.id}`)).body.data.demandeur_telephone, undefined, 'pas sur la fiche du demandeur');
  const j = getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'user.telephone' AND user_id = ?").all(agent.id).map((x) => x.details_json);
  assert.deepEqual(j, ['{"telephone_donne":1}']);
  assert.equal((await agent.put('/api/auth/telephone', { telephone: null })).body.data.telephone, null);
  const m = await tool(agent, 'set_telephone', { telephone: '0470 12 34 56' });
  assert.equal(m.data.telephone, '0470 12 34 56');
});

test('MCP : pause, reprise et correction des heures aux mêmes droits', async () => {
  const { t } = await tacheAffectee();
  await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' });
  assert.equal((await tool(o1, 'pause_tache', { id: t.id })).data.en_pause, 1);
  assert.equal((await tool(o1, 'reprendre_tache', { id: t.id })).data.en_pause, 0);
  const refus = await o2.mcp('tools/call', { name: 'pause_tache', arguments: { id: t.id } });
  assert.ok(refus.body.result.isError);
  const c = await tool(o1, 'corriger_heures_tache', { id: t.id, debut: ilya(30).toISOString() });
  assert.ok(c.data.debut_reel);
});

test('migration 019 depuis une base de la 0.21.x : tables et colonnes nouvelles, données gardées ; contrôles de la base', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { spawnSync } = require('child_process');
  // 0.35.0 (point 3) : un sous-processus figé à sa sortie (vu 2 fois sur ~500 lancements sous Node 20) échoue en deux minutes
  // au lieu de bloquer la suite et le travail « tests » de GitHub jusqu'à son délai.
  const { SOUS_PROCESSUS_MAX_MS } = require('./helpers');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gmao-019-'));
  const env = { PATH: process.env.PATH, NODE_ENV: 'test', APP_TEST_MODE: '1', DB_PATH: path.join(dir, 'd.db') };
  const run = (code) => spawnSync(process.execPath, ['-e', code], { cwd: path.join(__dirname, '..'), env, encoding: 'utf8', timeout: SOUS_PROCESSUS_MAX_MS });
  const prep = run(`
    const initSqlJs = require('sql.js'); const fs = require('fs');
    const { MIGRATIONS } = require('./src/database');
    initSqlJs().then((SQL) => {
      const db = new SQL.Database();
      db.run("CREATE TABLE schema_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, applied_at TEXT DEFAULT (datetime('now')))");
      for (const [name, sql] of MIGRATIONS.slice(0, 18)) { for (const s of sql.split(';').map((x) => x.trim()).filter(Boolean)) db.run(s); db.run('INSERT INTO schema_migrations (name) VALUES (?)', [name]); }
      db.run("INSERT INTO entites (code, nom_fr, nom_nl) VALUES ('AC', 'A', 'A')");
      db.run("INSERT INTO users (email, first_name, last_name, user_role, entite_id) VALUES ('a@exemple.test', 'A', 'A', 'agent', 1)");
      db.run("INSERT INTO lieux (entite_id, nature, code, nom_fr, nom_nl) VALUES (1, 'site', 'S', 'Site', 'Site')");
      fs.writeFileSync(process.env.DB_PATH, Buffer.from(db.export()));
    });`);
  assert.equal(prep.status, 0, prep.stderr);
  const lire = `require('./src/database').initDb().then((d) => console.log(JSON.stringify({
    migrations: d.prepare('SELECT name FROM schema_migrations ORDER BY id').all().map((m) => m.name),
    lieux: d.prepare('PRAGMA table_info(lieux)').all().map((c) => c.name),
    users: d.prepare('PRAGMA table_info(users)').all().map((c) => c.name),
    pauses: d.prepare('PRAGMA table_info(tache_pauses)').all().map((c) => c.name),
    lieu: d.prepare('SELECT code, nom_fr, acces FROM lieux').get(),
    user: d.prepare('SELECT email, telephone FROM users').get() })))`;
  const out = run(lire);
  assert.equal(out.status, 0, out.stderr);
  assert.match(out.stdout, /\[DB\] Migration 019_interventions appliquée/);
  const r = JSON.parse(out.stdout.trim().split('\n').pop());
  assert.equal(r.migrations.at(-1), '039_compteurs');
  assert.ok(r.lieux.includes('acces') && r.users.includes('telephone'));
  assert.deepEqual(r.pauses, ['id', 'tache_id', 'debut', 'fin', 'created_by', 'created_at']);
  assert.deepEqual(r.lieu, { code: 'S', nom_fr: 'Site', acces: null });
  assert.deepEqual(r.user, { email: 'a@exemple.test', telephone: null });
  const encore = run(lire);
  assert.doesNotMatch(encore.stdout, /Migration 019_interventions appliquée/, 'pas de relance');
  const mal = run(`require('./src/database').initDb().then((d) => { try { d.prepare("UPDATE users SET telephone = '${'1'.repeat(31)}'").run(); console.log('accepte'); } catch { console.log('refuse'); } })`);
  assert.match(mal.stdout, /refuse/);
});
