/**
 * 0.35.0 (étape 27, point 5 ; PAT-04 ; DV-243) : plan d'un niveau déposé en image ou en PDF, consultable depuis la fiche
 * du local.
 *   - Le plan d'étage est un document versionné (point 4) qui vise un niveau : un document vise désormais un bâtiment,
 *     un niveau ou un équipement ; un site ou un local est refusé (409 DOCUMENT_LIEU). Sur un niveau, la catégorie
 *     « Plans » et un délai d'alerte de 0 sont pris par défaut (un plan n'a pas d'échéance).
 *   - GET /api/lieux/:id/plans-etage (outil MCP get_plans_etage) : pour un local, le niveau qui le contient et ses plans ;
 *     pour un niveau, ses propres plans. Seuls les plans en ligne qui ont une version sont rendus, avec leur version en
 *     cours (le fichier se lit par la route existante des versions). Un local sans niveau : niveau null, aucun plan. Un
 *     site ou un bâtiment : 409 LIEU_PAS_LOCAL.
 *   - Lecture comme les documents : service technique et ouvriers ; ni l'agent ni le lecteur ; cloison entre entités.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { png, pdf } = require('./fixtures');
const { getDb } = require('../src/database');

let srv;
let admin;
let ea;
let eb;
let resp;
let gest;
let ouvrier;
let agent;
let lecteur;
let respB;
const L = {};
let cats;
let plan;

const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const journal = (action) => getDb().prepare('SELECT entity_id, details_json FROM audit_log WHERE action = ? ORDER BY id').all(action)
  .map((x) => ({ id: x.entity_id, ...JSON.parse(x.details_json) }));

async function deposer(c, id, { contenu = pdf(), type = 'application/pdf', nom = 'plan rez.pdf' } = {}) {
  const body = new FormData();
  body.append('fichier', new Blob([contenu], { type }), nom);
  const res = await fetch(`${srv.base}/api/documents-patrimoine/${id}/versions`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body });
  return { status: res.status, body: await res.json() };
}

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.pe@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.pe@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  ouvrier = await person(srv.base, admin, 'ouv.pe@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.pe@exemple.test', ea.id);
  lecteur = await person(srv.base, admin, 'lecteur.pe@exemple.test', ea.id, [[ea.id, 'lecteur']]);
  respB = await person(srv.base, admin, 'resp.peb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const lieu = async (c, body) => { const r = await c.post('/api/lieux', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu')).body.data[0].id;
  const typeB = (await respB.get('/api/listes-valeurs?liste=type_lieu')).body.data[0].id;
  L.site = await lieu(resp, { nature: 'site', code: 'PE', nom_fr: 'Site', nom_nl: 'Site' });
  L.bat = await lieu(resp, { nature: 'batiment', parent_id: L.site, code: 'PE-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' });
  L.niv = await lieu(resp, { nature: 'niveau', parent_id: L.bat, code: 'PE-A-0', nom_fr: 'Rez-de-chaussée', nom_nl: 'Gelijkvloers' });
  L.niv1 = await lieu(resp, { nature: 'niveau', parent_id: L.bat, code: 'PE-A-1', nom_fr: 'Premier étage', nom_nl: 'Eerste verdieping' });
  L.local = await lieu(resp, { nature: 'local', parent_id: L.niv, code: 'PE-A-0-01', nom_fr: 'Accueil', nom_nl: 'Onthaal', type_id: type });
  L.localBat = await lieu(resp, { nature: 'local', parent_id: L.bat, code: 'PE-A-T', nom_fr: 'Toiture', nom_nl: 'Dak', type_id: type });
  L.siteB = await lieu(respB, { nature: 'site', code: 'PEB', nom_fr: 'CPAS', nom_nl: 'OCMW' });
  L.batB = await lieu(respB, { nature: 'batiment', parent_id: L.siteB, code: 'PEB-A', nom_fr: 'Siège', nom_nl: 'Zetel' });
  L.nivB = await lieu(respB, { nature: 'niveau', parent_id: L.batB, code: 'PEB-A-0', nom_fr: 'Rez', nom_nl: 'Gelijkvloers' });
  L.localB = await lieu(respB, { nature: 'local', parent_id: L.nivB, code: 'PEB-A-0-01', nom_fr: 'Bureau', nom_nl: 'Bureau', type_id: typeB });
  cats = (await resp.get('/api/listes-valeurs?liste=categorie_document_patrimoine&limit=200')).body.data;
});
after(() => srv.stop());

const cat = (code) => cats.find((v) => v.code === code).id;

test('document sur un niveau : accepté ; catégorie « Plans » et délai 0 par défaut ; cible « niveau » et bâtiment donné ; journal', async () => {
  const r = await gest.post('/api/documents-patrimoine', { lieu_id: L.niv, titre: 'Plan du rez-de-chaussée' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  plan = r.body.data;
  assert.equal(plan.cible, 'niveau');
  assert.equal(plan.lieu_id, L.niv);
  assert.equal(plan.batiment_id, L.bat);
  assert.equal(plan.categorie_id, cat('plan'));
  assert.equal(plan.alerte_jours, 0);
  assert.equal(plan.cible_code, 'PE-A-0');
  assert.equal(plan.version, null);
  const j = journal('document_patrimoine.create').find((x) => x.id === plan.id);
  assert.equal(j.lieu_id, L.niv);
  // Choix explicites gardés : catégorie vidée, délai donné.
  const autre = (await gest.post('/api/documents-patrimoine', { lieu_id: L.niv1, titre: 'Relevé', categorie_id: null, alerte_jours: 15 })).body.data;
  assert.equal(autre.categorie_id, null);
  assert.equal(autre.alerte_jours, 15);
  // Un bâtiment garde ses défauts du point 4 (aucune catégorie imposée, 30 jours).
  const bat = (await gest.post('/api/documents-patrimoine', { lieu_id: L.bat, titre: 'Attestation' })).body.data;
  assert.equal(bat.cible, 'batiment');
  assert.equal(bat.categorie_id, null);
  assert.equal(bat.alerte_jours, 30);
});

test('refus : un site ou un local n’a pas de document (DOCUMENT_LIEU) ; niveau de l’autre entité ; droits', async () => {
  for (const id of [L.site, L.local, L.localBat]) {
    const r = await gest.post('/api/documents-patrimoine', { lieu_id: id, titre: 'X' });
    assert.equal(r.status, 409);
    assert.equal(r.body.code, 'DOCUMENT_LIEU');
    assert.match(r.body.message, /niveau/);
  }
  assert.equal((await gest.post('/api/documents-patrimoine', { lieu_id: L.nivB, titre: 'X' })).status, 403);
  for (const c of [ouvrier, agent, lecteur]) assert.equal((await c.post('/api/documents-patrimoine', { lieu_id: L.niv, titre: 'X' })).status, 403);
  // La fiche de bâtiment reste réservée aux bâtiments.
  assert.equal((await resp.get(`/api/lieux/${L.niv}/fiche-batiment`)).body.code, 'LIEU_PAS_BATIMENT');
});

test('plan d’étage depuis un local : le niveau qui le contient et ses plans en ligne avec une version ; image et PDF', async () => {
  const vide = await ouvrier.get(`/api/lieux/${L.local}/plans-etage`);
  assert.equal(vide.status, 200, JSON.stringify(vide.body));
  assert.deepEqual(vide.body.data.plans, [], 'un plan sans fichier n’est pas montré');
  assert.equal(vide.body.data.niveau.id, L.niv);
  assert.equal((await deposer(gest, plan.id)).status, 201);
  const image = (await gest.post('/api/documents-patrimoine', { lieu_id: L.niv, titre: 'Plan d’évacuation' })).body.data;
  const v = await deposer(gest, image.id, { contenu: png({ width: 40, height: 30 }), type: 'image/png', nom: 'evacuation.png' });
  assert.equal(v.status, 201, JSON.stringify(v.body));
  const retire = (await gest.post('/api/documents-patrimoine', { lieu_id: L.niv, titre: 'Ancien plan' })).body.data;
  await deposer(gest, retire.id);
  assert.equal((await gest.del(`/api/documents-patrimoine/${retire.id}`, { motif: 'Remplacé' })).status, 200);

  const r = (await ouvrier.get(`/api/lieux/${L.local}/plans-etage`)).body.data;
  assert.equal(r.lieu_id, L.local);
  assert.deepEqual(r.niveau, { id: L.niv, code: 'PE-A-0', nom_fr: 'Rez-de-chaussée', nom_nl: 'Gelijkvloers', is_active: 1 });
  assert.deepEqual(r.plans.map((p) => p.titre), ['Plan d’évacuation', 'Plan du rez-de-chaussée'], 'tri par titre, retiré absent');
  const evac = r.plans[0];
  assert.equal(evac.version.type, 'image/png');
  assert.equal(evac.version.numero, 1);
  assert.equal(r.plans[1].version.type, 'application/pdf');
  assert.ok(!('motif_desactivation' in evac));
  // Le fichier de la version en cours se lit par la route existante, par l'ouvrier aussi.
  const f = await fetch(`${srv.base}/api/documents-patrimoine/versions/${evac.version.id}/fichier`, { headers: { Cookie: ouvrier.cookie } });
  assert.equal(f.status, 200);
  assert.equal(f.headers.get('content-type'), 'image/png');

  // Depuis le niveau lui-même : mêmes plans ; l'autre niveau n'a aucun plan avec fichier.
  const n = (await gest.get(`/api/lieux/${L.niv}/plans-etage`)).body.data;
  assert.equal(n.niveau.id, L.niv);
  assert.equal(n.plans.length, 2);
  assert.deepEqual((await gest.get(`/api/lieux/${L.niv1}/plans-etage`)).body.data.plans, []);
});

test('local sans niveau : aucun plan ; site ou bâtiment : LIEU_PAS_LOCAL ; lieu inconnu : 404', async () => {
  const r = await gest.get(`/api/lieux/${L.localBat}/plans-etage`);
  assert.equal(r.status, 200);
  assert.equal(r.body.data.niveau, null);
  assert.deepEqual(r.body.data.plans, []);
  for (const id of [L.site, L.bat]) {
    const x = await gest.get(`/api/lieux/${id}/plans-etage`);
    assert.equal(x.status, 409);
    assert.equal(x.body.code, 'LIEU_PAS_LOCAL');
  }
  assert.equal((await gest.get('/api/lieux/999999/plans-etage')).status, 404);
});

test('droits et cloison : ni l’agent ni le lecteur ; un local de l’autre entité est refusé', async () => {
  for (const c of [agent, lecteur]) assert.equal((await c.get(`/api/lieux/${L.local}/plans-etage`)).status, 403);
  assert.equal((await gest.get(`/api/lieux/${L.localB}/plans-etage`)).status, 403);
  assert.equal((await respB.get(`/api/lieux/${L.local}/plans-etage`)).status, 403);
  assert.equal((await respB.get(`/api/lieux/${L.localB}/plans-etage`)).status, 200);
});

test('un plan sans date de validité ne donne aucune alerte', async () => {
  const avant = getDb().prepare('SELECT COUNT(*) AS n FROM patrimoine_document_alertes WHERE document_id = ?').get(plan.id).n;
  require('../src/services/documents-patrimoine').verifierValidites();
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM patrimoine_document_alertes WHERE document_id = ?').get(plan.id).n, avant);
  assert.equal(avant, 0);
});

test('MCP : get_plans_etage rend la même chose que l’API ; create_document_patrimoine sur un niveau ; refus et cloison', async () => {
  const api = (await ouvrier.get(`/api/lieux/${L.local}/plans-etage`)).body.data;
  assert.deepEqual((await tool(ouvrier, 'get_plans_etage', { id: L.local })).data, api);
  assert.equal((await tool(gest, 'get_plans_etage', { id: L.bat })).code, 'LIEU_PAS_LOCAL');
  assert.equal((await tool(gest, 'get_plans_etage', { id: L.localB })).code, 'FORBIDDEN');
  assert.equal((await tool(agent, 'get_plans_etage', { id: L.local })).code, 'FORBIDDEN');
  const d = await tool(gest, 'create_document_patrimoine', { lieu_id: L.niv1, titre: 'Plan du premier étage' });
  assert.equal(d.data.cible, 'niveau', JSON.stringify(d));
  assert.equal(d.data.categorie_id, cat('plan'));
  assert.equal((await tool(gest, 'create_document_patrimoine', { lieu_id: L.local, titre: 'X' })).code, 'DOCUMENT_LIEU');
});
