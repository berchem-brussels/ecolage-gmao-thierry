/**
 * Documents de référence de l'aide (0.22.0, étape 18, point 7 ; AID-01, standard section 13.2) : gestion par le
 * responsable, visibilité par rôle (personne tant que ce n'est pas réglé), catégories en liste, fichier par langue avec
 * versions, téléchargement contrôlé, retrait avec motif et remise en ligne, journal sans contenu, cloison, MCP.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { jpeg } = require('./fixtures');
const { getDb } = require('../src/database');

let srv;
let admin;
let ea;
let eb;
let resp;
let gest;
let ouvrier;
let agent;
let respB;
let doc;

const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const journal = (action) => getDb().prepare('SELECT details_json FROM audit_log WHERE action = ? ORDER BY id').all(action).map((x) => JSON.parse(x.details_json));
const PDF = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n');

async function deposer(c, id, langue, { contenu = PDF, type = 'application/pdf', nom = 'procedure.pdf' } = {}) {
  const body = new FormData();
  body.append('fichier', new Blob([contenu], { type }), nom);
  const res = await fetch(`${srv.base}/api/documents/${id}/fichiers?langue=${langue}`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body });
  return { status: res.status, body: await res.json() };
}
const telecharger = (c, id) => fetch(`${srv.base}/api/documents/fichiers/${id}`, { headers: { Cookie: c.cookie } });

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.doc@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.doc@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  ouvrier = await person(srv.base, admin, 'ouv.doc@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.doc@exemple.test', ea.id);
  respB = await person(srv.base, admin, 'resp.docb@exemple.test', eb.id, [[eb.id, 'responsable']]);
});
after(() => srv.stop());

test('le responsable crée un document : titres FR et NL obligatoires, catégorie de la liste, rôles du catalogue, lien https', async () => {
  const cat = (await resp.get('/api/listes-valeurs?liste=categorie_document')).body.data.find((v) => v.code === 'securite');
  assert.ok(cat, 'catégories livrées');
  assert.equal((await resp.post('/api/documents', { titre_fr: 'Consignes', titre_nl: '' })).status, 400);
  assert.equal((await resp.post('/api/documents', { titre_fr: 'Consignes', titre_nl: 'Instructies', lien: 'http://exemple.test' })).body.code, 'LIEN_HTTPS');
  assert.equal((await resp.post('/api/documents', { titre_fr: 'Consignes', titre_nl: 'Instructies', roles: ['pirate'] })).body.code, 'ROLE_INCONNU');
  assert.equal((await gest.post('/api/documents', { titre_fr: 'Consignes', titre_nl: 'Instructies' })).status, 403, 'le gestionnaire lit, il ne gère pas');
  const r = await resp.post('/api/documents', { titre_fr: 'Consignes de sécurité', titre_nl: 'Veiligheidsinstructies', description_fr: 'À lire avant toute intervention.', categorie_id: cat.id });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  doc = r.body.data;
  assert.deepEqual(doc.roles, []);
  assert.equal(doc.categorie_code, 'securite');
  const j = journal('document.create').pop();
  assert.deepEqual(Object.keys(j).sort(), ['categorie_doc_id', 'lien_donne', 'roles', 'titre_fr', 'titre_nl']);
});

test('aucun rôle choisi : personne ne le voit sauf qui gère ; un rôle choisi : ce rôle seul', async () => {
  assert.deepEqual((await ouvrier.get('/api/documents')).body.data, []);
  assert.equal((await ouvrier.get(`/api/documents/${doc.id}`)).status, 404);
  assert.equal((await resp.get('/api/documents')).body.data.length, 1);
  const u = await resp.put(`/api/documents/${doc.id}`, { roles: ['ouvrier', 'chef_equipe'] });
  assert.equal(u.status, 200);
  assert.deepEqual(u.body.data.roles, ['chef_equipe', 'ouvrier']);
  const vu = (await ouvrier.get('/api/documents')).body.data;
  assert.equal(vu.length, 1);
  assert.equal('roles' in vu[0], false, 'les rôles restent à qui gère');
  assert.equal('versions' in vu[0], false);
  assert.deepEqual((await agent.get('/api/documents')).body.data, []);
  assert.equal((await respB.get(`/api/documents/${doc.id}`)).status, 403, 'autre entité');
  const j = journal('document.update').pop();
  assert.deepEqual(j, { avant: { roles: [] }, apres: { roles: ['chef_equipe', 'ouvrier'] } });
});

test('fichiers par langue : PDF ou photo contrôlés, versions gardées, le lecteur reçoit le dernier', async () => {
  assert.equal((await deposer(resp, doc.id, 'de')).status, 400);
  assert.equal((await deposer(resp, doc.id, 'fr', { contenu: Buffer.from('pas un pdf'), nom: 'x.pdf' })).status, 400);
  assert.equal((await deposer(ouvrier, doc.id, 'fr')).status, 403);
  const v1 = await deposer(resp, doc.id, 'fr');
  assert.equal(v1.status, 201, JSON.stringify(v1.body));
  const v2 = await deposer(resp, doc.id, 'fr', { contenu: jpeg(), type: 'image/jpeg', nom: 'affiche.jpg' });
  assert.equal(v2.status, 201);
  const nl = await deposer(resp, doc.id, 'nl');
  assert.equal(nl.body.data.fichiers.map((f) => f.langue).join(), 'fr,nl');
  assert.equal(nl.body.data.versions.length, 3);
  const courant = nl.body.data.fichiers.find((f) => f.langue === 'fr');
  assert.equal(courant.type, 'image/jpeg');
  const ancien = nl.body.data.versions.find((f) => f.langue === 'fr' && f.type === 'application/pdf');
  const lu = await telecharger(ouvrier, courant.id);
  assert.equal(lu.status, 200);
  assert.match(lu.headers.get('content-disposition'), /attachment/);
  assert.equal((await telecharger(ouvrier, ancien.id)).status, 404, 'version remplacée : pour qui gère');
  assert.equal((await telecharger(resp, ancien.id)).status, 200);
  assert.equal((await telecharger(agent, courant.id)).status, 404, 'rôle non choisi');
  assert.equal((await telecharger(respB, courant.id)).status, 403);
  const j = journal('document.fichier');
  assert.equal(j.length, 3);
  assert.deepEqual(Object.keys(j[0]).sort(), ['langue', 'octets', 'type']);
});

test('recherche dans les titres et descriptions ; filtre de catégorie', async () => {
  const autre = (await resp.post('/api/documents', { titre_fr: 'Horaire du dépôt', titre_nl: 'Uurrooster van het depot', roles: ['ouvrier'] })).body.data;
  assert.deepEqual((await ouvrier.get('/api/documents?q=intervention')).body.data.map((d) => d.id), [doc.id], 'description FR');
  assert.deepEqual((await ouvrier.get('/api/documents?q=uurrooster')).body.data.map((d) => d.id), [autre.id], 'titre NL');
  assert.deepEqual((await ouvrier.get(`/api/documents?categorie_id=${doc.categorie_id}`)).body.data.map((d) => d.id), [doc.id]);
  assert.equal((await ouvrier.get('/api/documents?q=%25')).body.data.length, 0, 'le % se cherche tel quel');
});

test('retrait avec motif, puis remise en ligne ; description jamais au journal', async () => {
  assert.equal((await resp.del(`/api/documents/${doc.id}`, {})).status, 400);
  const r = await resp.del(`/api/documents/${doc.id}`, { motif: 'Remplacé par la version 2027' });
  assert.equal(r.status, 200);
  assert.equal(r.body.data.is_active, 0);
  assert.equal((await ouvrier.get(`/api/documents/${doc.id}`)).status, 404);
  assert.equal((await resp.get('/api/documents')).body.data.some((d) => d.id === doc.id), false);
  assert.equal((await resp.get('/api/documents?inclure_inactifs=1')).body.data.some((d) => d.id === doc.id), true);
  assert.equal((await resp.put(`/api/documents/${doc.id}`, { titre_fr: 'X' })).body.code, 'CANCELLED');
  assert.equal((await deposer(resp, doc.id, 'fr')).body.code, 'CANCELLED', 'aucun fichier sur un document retiré');
  assert.equal((await resp.put(`/api/documents/${doc.id}`, { is_active: 1, description_fr: 'Texte libre modifié' })).status, 200);
  assert.equal((await ouvrier.get(`/api/documents/${doc.id}`)).status, 200);
  const j = journal('document.reactivate').pop();
  assert.equal(JSON.stringify(j).includes('Texte libre'), false);
  assert.equal(j.apres.description_modifiee, 1);
});

test('MCP : liste et fiche selon les mêmes droits ; création et retrait en deux appels ; aucun fichier', async () => {
  assert.equal((await tool(ouvrier, 'list_documents')).data.length, 2);
  assert.equal((await tool(agent, 'get_document', { id: doc.id })).code, 'NOT_FOUND');
  const c = await tool(resp, 'create_document', { titre_fr: 'Charte', titre_nl: 'Charter', roles: ['agent'] });
  assert.ok(c.data.id, JSON.stringify(c));
  assert.equal((await tool(agent, 'get_document', { id: c.data.id })).data.titre_nl, 'Charter');
  const prep = await tool(resp, 'prepare_deactivate_document', { id: c.data.id, motif: 'Essai' });
  assert.equal(prep.data.action, 'deactivate_document');
  const conf = await tool(resp, 'confirm_deactivate_document', { confirmation_token: prep.data.confirmation_token });
  assert.equal(conf.data.is_active, 0, JSON.stringify(conf));
  const outils = (await resp.mcp('tools/list', {})).body.result.tools.map((x) => x.name);
  assert.equal(outils.some((n) => /document/.test(n) && /(fichier|upload|telecharg)/.test(n)), false);
});
