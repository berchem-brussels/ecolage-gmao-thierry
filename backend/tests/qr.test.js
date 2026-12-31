/** 0.38.0 (étape 32, point 3 ; DEM-13, OUV-11, D-03) : lecture d'un code QR : ce qu'il ouvre, pour qui, et ce qu'il ne dit pas. */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person, client } = require('./helpers');
const { getDb } = require('../src/database');

let srv; let admin; let ea; let eb; let agent; let deux; let gest; let ouvrier; let respB; const id = {};
const lire = (c, quoi, n) => c.get(`/api/qr/${quoi}/${n}`);
const L = (v, i) => ({ ligne: i + 2, valeurs: v });

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  const resp = await person(srv.base, admin, 'resp@exemple.test', ea.id, [[ea.id, 'responsable']]);
  respB = await person(srv.base, admin, 'respb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  ouvrier = await person(srv.base, admin, 'ouvrier@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent@exemple.test', ea.id);
  deux = await person(srv.base, admin, 'deux@exemple.test', ea.id, [[eb.id, 'ouvrier']]);
  for (const [c, e, k] of [[resp, ea, 'a'], [respB, eb, 'b']]) {
    await c.post('/api/imports/lieux', { lignes: [{ nature: 'site', code: 'S', nom_fr: 'Site', nom_nl: 'Site' }, { nature: 'batiment', code: 'B1', nom_fr: 'Maison', nom_nl: 'Huis', dans: 'S' }, { nature: 'local', code: 'L1', nom_fr: 'Salle', nom_nl: 'Zaal', dans: 'B1', type: 'bureau' }].map(L) });
    await c.post('/api/imports/equipements', { lignes: [L({ code: 'CH1', nom_fr: 'Chaudière', nom_nl: 'Ketel', lieu: 'L1' }, 0)] });
    id[`l${k}`] = getDb().prepare("SELECT id FROM lieux WHERE entite_id = ? AND code = 'L1'").get(e.id).id;
    id[`e${k}`] = getDb().prepare("SELECT id FROM equipements WHERE entite_id = ? AND code = 'CH1'").get(e.id).id;
  }
});
after(() => srv.stop());

test('un demandeur : la demande déjà remplie, pour un lieu comme pour un équipement ; elle part avec les deux', async () => {
  const l = (await lire(agent, 'lieu', id.la)).body.data;
  assert.deepEqual([l.ouvre, l.demande, l.lieu.chemin.map((x) => x.code), l.entite.id], ['demande', 1, ['S', 'B1', 'L1'], ea.id]);
  const e = (await lire(agent, 'equipement', id.ea)).body.data;
  assert.deepEqual([e.ouvre, e.nom_nl, e.lieu.id], ['demande', 'Ketel', id.la]);
  assert.ok(!('numero_serie' in e) && !('acces' in e.lieu), 'ni numéro de série ni clé');
  const cat = getDb().prepare('SELECT c.id FROM categories c JOIN categories p ON p.id = c.parent_id WHERE c.entite_id = ? AND c.is_active = 1 AND p.is_active = 1 LIMIT 1').get(ea.id).id;
  const d = await agent.post('/api/demandes', { lieu_id: e.lieu.id, equipement_id: e.id, categorie_id: cat, description: 'La chaudière goutte au sol' });
  assert.equal(d.status, 201, JSON.stringify(d.body));
});

test('service technique : la fiche de l’équipement ; pour un lieu, la demande', async () => {
  for (const c of [ouvrier, gest]) {
    assert.equal((await lire(c, 'equipement', id.ea)).body.data.ouvre, 'fiche');
    assert.equal((await lire(c, 'lieu', id.la)).body.data.ouvre, 'demande');
  }
});

test('cloison : même réponse pour un numéro inconnu et pour l’autre entité ; rien sans connexion', async () => {
  const sans = async (x) => { const r = await x; return [r.status, r.body.code]; };
  const inconnu = await sans(lire(agent, 'lieu', 999999));
  assert.deepEqual(inconnu, [404, 'NOT_FOUND']);
  for (const [q, n] of [['lieu', id.lb], ['equipement', id.eb]]) assert.deepEqual(await sans(lire(agent, q, n)), inconnu);
  assert.equal((await lire(client(srv.base), 'lieu', id.la)).status, 401);
  for (const [q, n] of [['salle', 1], ['lieu', 0], ['lieu', 'x'], ['lieu', '1;2']]) assert.equal((await lire(agent, q, encodeURIComponent(n))).status, 400);
});

test('personne de deux entités : l’étiquette de l’autre se lit, avec les droits de cette autre entité', async () => {
  const active = (await deux.get('/api/auth/me')).body.data.entite_active_id;
  const autre = active === ea.id ? ['b', eb.id, 'fiche'] : ['a', ea.id, 'demande'];
  const e = (await lire(deux, 'equipement', id[`e${autre[0]}`])).body.data;
  assert.deepEqual([e.entite.id, e.ouvre], [autre[1], autre[2]]);
  assert.equal((await deux.get('/api/auth/me')).body.data.entite_active_id, active, 'lire ne change pas l’entité active');
});

test('module éteint et éléments retirés : rien ne s’ouvre à tort', async () => {
  await admin.put('/api/modules/patrimoine', { actif: 0 });
  assert.equal((await lire(ouvrier, 'equipement', id.ea)).body.data.ouvre, 'demande', 'sans fiche, la demande');
  await admin.put('/api/modules/patrimoine', { actif: 1 });
  getDb().prepare("UPDATE equipements SET is_active = 0, motif_desactivation = 'Démonté' WHERE id = ?").run(id.ea);
  for (const c of [agent, gest]) { const e = (await lire(c, 'equipement', id.ea)).body.data; assert.deepEqual([e.is_active, e.ouvre, e.demande], [0, null, 1]); }
  getDb().prepare("UPDATE lieux SET is_active = 0, motif_desactivation = 'Vendu' WHERE id = ?").run(id.la);
  const l = (await lire(agent, 'lieu', id.la)).body.data;
  assert.deepEqual([l.is_active, l.ouvre, l.demande], [0, null, 0]);
});

test('MCP : même réponse, même cloison', async () => {
  const m = async (args) => JSON.parse((await respB.mcp('tools/call', { name: 'lire_code_qr', arguments: args })).body.result.content[0].text);
  assert.equal((await m({ quoi: 'equipement', id: id.eb })).data.ouvre, 'fiche');
  const r = await respB.mcp('tools/call', { name: 'lire_code_qr', arguments: { quoi: 'lieu', id: id.la } });
  assert.ok(!JSON.stringify(r.body).includes('Salle'));
});

test('« Voir comme » : l’entité de la vue seule, avec le rôle vu', () => {
  const qr = require('../src/services/qr');
  const vu = { id: deux.id, entiteId: ea.id, roles: ['ouvrier'], vue: { acteurId: 1 } };
  assert.throws(() => qr.lire(vu, 'lieu', id.lb), (e) => e.status === 404);
  assert.equal(qr.lire(vu, 'lieu', id.la).entite.id, ea.id);
});
