/**
 * 0.35.0 (étape 27, point 2 ; DEM-04, GES-04, M-14, PAT-02 ; DV-240) : équipement concerné par une demande (dépôt et
 * qualification, même bâtiment que le lieu), « Moi aussi » qui met en tête le même équipement, historique d'un
 * équipement (avec ses sous-équipements) et d'un lieu (avec ce qu'il contient) : lignes, ordre, filtres, droits,
 * cloison, journal nommé, MCP identique à l'API, export.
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
let agent;
let agent2;
let respB;
const L = {};
const E = {};
let eclairage;
let chauffage;
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));

async function demande(c, body, attendu = 201) {
  const r = await c.post('/api/demandes', { categorie_id: chauffage.id, description: 'La chaudière fait un bruit anormal.', ...body });
  assert.equal(r.status, attendu, JSON.stringify(r.body));
  return r.body;
}

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.he@exemple.test', ea.id, [[ea.id, 'responsable']]);
  agent = await person(srv.base, admin, 'agent.he@exemple.test', ea.id);
  agent2 = await person(srv.base, admin, 'agent2.he@exemple.test', ea.id);
  respB = await person(srv.base, admin, 'respb.he@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const lieu = async (c, body) => { const r = await c.post('/api/lieux', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu')).body.data[0].id;
  L.site = await lieu(resp, { nature: 'site', code: 'HE', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' });
  L.bat = await lieu(resp, { nature: 'batiment', parent_id: L.site, code: 'HE-A', nom_fr: 'Hôtel communal', nom_nl: 'Gemeentehuis A' });
  L.chaufferie = await lieu(resp, { nature: 'local', parent_id: L.bat, code: 'HE-A-01', nom_fr: 'Chaufferie', nom_nl: 'Stookplaats', type_id: type });
  L.bureau = await lieu(resp, { nature: 'local', parent_id: L.bat, code: 'HE-A-02', nom_fr: 'Bureau 2', nom_nl: 'Kantoor 2', type_id: type });
  L.bat2 = await lieu(resp, { nature: 'batiment', parent_id: L.site, code: 'HE-B', nom_fr: 'Bibliothèque', nom_nl: 'Bibliotheek' });
  L.siteB = await lieu(respB, { nature: 'site', code: 'HEB', nom_fr: 'CPAS', nom_nl: 'OCMW' });
  L.batB = await lieu(respB, { nature: 'batiment', parent_id: L.siteB, code: 'HEB-A', nom_fr: 'Siège', nom_nl: 'Zetel' });
  const eq = async (c, body) => { const r = await c.post('/api/equipements', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  E.ch = await eq(resp, { code: 'CH-01', nom_fr: 'Chaudière', nom_nl: 'Ketel', lieu_id: L.chaufferie });
  E.br = await eq(resp, { code: 'CH-01-BR', nom_fr: 'Brûleur', nom_nl: 'Brander', parent_id: E.ch });
  E.lib = await eq(resp, { code: 'VMC-B', nom_fr: 'Ventilation', nom_nl: 'Ventilatie', lieu_id: L.bat2 });
  E.vieux = await eq(resp, { code: 'OLD', nom_fr: 'Ancien', nom_nl: 'Oud', lieu_id: L.chaufferie });
  assert.equal((await resp.del(`/api/equipements/${E.vieux}`, { motif: 'Démonté' })).status, 200);
  E.cpas = await eq(respB, { code: 'CH-01', nom_fr: 'Chaudière', nom_nl: 'Ketel', lieu_id: L.batB });
  chauffage = (await agent.get('/api/categories?niveau=nature&limit=200')).body.data[0];
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
});
after(() => srv.stop());

test('dépôt : équipement du même bâtiment admis (même depuis un autre local), noté et nommé au journal ; refus hors bâtiment, autre entité, désactivé', async () => {
  const d = (await demande(agent, { lieu_id: L.bureau, equipement_id: E.ch })).data;
  assert.equal(d.equipement_id, E.ch);
  assert.equal(d.equipement_code, 'CH-01');
  assert.equal(d.equipement_nom_nl, 'Ketel');
  const j = (await admin.get('/api/audit?action=demande.create&limit=200')).body.data.find((a) => a.entity_id === d.id);
  assert.equal(j.details.equipement_id, E.ch);
  assert.equal(j.noms.equipement_id.code, 'CH-01');
  assert.equal((await demande(agent, { lieu_id: L.bureau, equipement_id: E.lib }, 409)).code, 'EQUIPEMENT_HORS_BATIMENT');
  assert.equal((await demande(agent, { lieu_id: L.bureau, equipement_id: E.cpas }, 409)).code, 'EQUIPEMENT_INVALIDE');
  assert.equal((await demande(agent, { lieu_id: L.chaufferie, equipement_id: E.vieux }, 409)).code, 'EQUIPEMENT_INVALIDE');
  const sans = (await demande(agent, { lieu_id: L.bureau })).data;
  assert.equal(sans.equipement_id, null, 'sans équipement : rien ne change');
});

test('« Moi aussi » : la demande sur le même équipement passe en tête, marquée meme_equipement', async () => {
  await demande(agent2, { lieu_id: L.bureau, categorie_id: eclairage.id, description: 'Le néon du bureau clignote.' });
  const v = (await agent2.get(`/api/demandes/voisines?lieu_id=${L.chaufferie}&equipement_id=${E.ch}`)).body.data;
  assert.equal(v.demandes[0].equipement_id, undefined, 'l’identifiant de l’équipement n’est pas rendu à un autre agent');
  assert.equal(v.demandes[0].meme_equipement, 1);
  assert.equal(v.meme_equipement, 1);
  assert.ok(v.demandes.slice(1).every((d) => d.meme_equipement === 0));
  const sansEq = (await agent2.get(`/api/demandes/voisines?lieu_id=${L.chaufferie}`)).body.data;
  assert.ok(sansEq.demandes.every((d) => d.meme_equipement === 0));
});

test('qualification (GES-04) : équipement précisé, journal avant et après nommé ; lieu dans un autre bâtiment : équipement retiré, refusé s’il est envoyé', async () => {
  const d = (await demande(agent, { lieu_id: L.bureau })).data;
  const q = await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: chauffage.id, lieu_id: L.chaufferie, priorite: 'P2', motif_priorite: 'Essai', equipement_id: E.br });
  assert.equal(q.status, 200, JSON.stringify(q.body));
  assert.equal(q.body.data.equipement_code, 'CH-01-BR');
  const j = (await admin.get('/api/audit?action=demande.qualifier&limit=200')).body.data.find((a) => a.entity_id === d.id);
  assert.equal(j.details.avant.equipement_id, null);
  assert.equal(j.noms['apres.equipement_id'].code, 'CH-01-BR');
  const hors = await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: chauffage.id, lieu_id: L.bat2, priorite: 'P2', motif_priorite: 'Essai', equipement_id: E.br });
  assert.equal(hors.body.code, 'EQUIPEMENT_HORS_BATIMENT');
  const deplace = await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: chauffage.id, lieu_id: L.bat2, priorite: 'P2', motif_priorite: 'Essai' });
  assert.equal(deplace.status, 200, JSON.stringify(deplace.body));
  assert.equal(deplace.body.data.equipement_id, null, 'équipement d’un autre bâtiment retiré sans erreur');
  const garde = await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: chauffage.id, lieu_id: L.chaufferie, priorite: 'P2', motif_priorite: 'Essai', equipement_id: E.ch });
  assert.equal(garde.body.data.equipement_id, E.ch);
  const encore = await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: chauffage.id, lieu_id: L.bureau, priorite: 'P2', motif_priorite: 'Essai' });
  assert.equal(encore.body.data.equipement_id, E.ch, 'absent : gardé dans le même bâtiment');
});

test('historique d’un équipement (PAT-02) : demandes et tâches, ses sous-équipements compris, du plus récent au plus ancien ; filtres', async () => {
  const d = (await demande(agent, { lieu_id: L.chaufferie, equipement_id: E.br, description: 'Le brûleur se met en sécurité chaque matin.' })).data;
  assert.equal((await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: chauffage.id, lieu_id: L.chaufferie, priorite: 'P2', motif_priorite: 'Essai' })).status, 200);
  const t = await resp.post(`/api/demandes/${d.id}/taches`, { titre: 'Nettoyer le gicleur' });
  assert.equal(t.status, 201, JSON.stringify(t.body));
  getDb().prepare("UPDATE demande_taches SET date_prevue = '2099-01-15' WHERE id = ?").run(t.body.data.id);
  const h = (await resp.get(`/api/equipements/${E.ch}/historique`)).body;
  assert.equal(h.data[0].type, 'tache', 'la tâche prévue en 2099 est la plus récente');
  assert.equal(h.data[0].titre, 'Nettoyer le gicleur');
  assert.equal(h.data[0].numero, d.numero);
  const lignes = h.data.filter((l) => l.type === 'demande');
  assert.ok(lignes.some((l) => l.id === d.id && l.equipement_code === 'CH-01-BR'), 'demande du sous-équipement dans l’historique du principal');
  assert.ok(lignes.every((l) => !('description' in l) && l.extrait !== undefined), 'extrait seulement');
  assert.doesNotMatch(JSON.stringify(h.data), /agent\.he@|demandeur_id|first_name/, 'aucun nom de personne');
  const dates = h.data.map((l) => String(l.date));
  assert.deepEqual(dates, [...dates].sort().reverse());
  assert.ok((await resp.get(`/api/equipements/${E.br}/historique`)).body.data.every((l) => l.equipement_code === 'CH-01-BR'), 'le sous-équipement : ses seules lignes');
  assert.ok((await resp.get(`/api/equipements/${E.ch}/historique?type=demande`)).body.data.every((l) => l.type === 'demande'));
  assert.deepEqual((await resp.get(`/api/equipements/${E.ch}/historique?du=2099-01-01`)).body.data.map((l) => l.type), ['tache']);
  assert.ok(!(await resp.get(`/api/equipements/${E.ch}/historique?au=2098-12-31`)).body.data.some((l) => l.type === 'tache'));
  assert.equal((await resp.get(`/api/equipements/${E.lib}/historique`)).body.pagination.total, 0);
});

test('historique d’un lieu : tout ce qu’il contient ; droits (service technique) et cloison ; MCP identique ; export', async () => {
  const bat = (await resp.get(`/api/lieux/${L.bat}/historique`)).body;
  const bureau = (await resp.get(`/api/lieux/${L.bureau}/historique`)).body;
  assert.ok(bat.pagination.total > bureau.pagination.total && bureau.pagination.total > 0);
  assert.ok(bureau.data.every((l) => l.lieu_id === L.bureau));
  assert.equal((await agent.get(`/api/lieux/${L.bat}/historique`)).status, 403, 'un agent ne lit pas les demandes des autres');
  assert.equal((await agent.get(`/api/equipements/${E.ch}/historique`)).status, 403);
  assert.equal((await respB.get(`/api/lieux/${L.bat}/historique`)).status, 403);
  assert.equal((await respB.get(`/api/equipements/${E.ch}/historique`)).status, 403);
  assert.deepEqual((await tool(resp, 'get_historique_lieu', { id: L.bat })).data.rows, bat.data);
  assert.deepEqual((await tool(resp, 'get_historique_equipement', { id: E.ch, type: 'tache' })).data.rows,
    (await resp.get(`/api/equipements/${E.ch}/historique?type=tache`)).body.data);
  const r = await fetch(`${srv.base}/api/equipements/${E.ch}/historique/export?format=csv`, { headers: { Cookie: resp.cookie } });
  assert.equal(r.status, 200);
  const lignes = (await r.text()).replace(/^﻿/, '').trim().split('\r\n');
  assert.match(lignes[0], /^Date;Ligne;Demande;État;Priorité;Quoi;Lieu;Équipement;Description/);
  assert.ok(lignes.some((l) => l.startsWith('15/01/2099;Tâche;') && l.includes('Nettoyer le gicleur')));
  assert.equal(lignes.length, 1 + (await resp.get(`/api/equipements/${E.ch}/historique`)).body.pagination.total);
  const x = await fetch(`${srv.base}/api/lieux/${L.bat}/historique/export?format=xlsx`, { headers: { Cookie: agent.cookie } });
  assert.equal(x.status, 403);
});
