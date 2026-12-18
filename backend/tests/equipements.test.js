/**
 * 0.35.0 (étape 27 A, point 1 ; REF-05, M-15, DV-239) : équipements en arbre (services/equipements.js).
 * Rangement sur un bâtiment, un niveau ou un local (jamais un site), sous-équipement qui suit le lieu de son parent,
 * trois niveaux au plus, boucle refusée, code unique dans l'entité, catégorie et fournisseur de l'entité, dates
 * cohérentes ; lecture pour toute personne de l'entité (actifs seulement), écriture pour qui gère les lieux, module
 * Patrimoine ; cloison entre entités ; désactivation et réactivation ; lieu qui porte un équipement actif ; recherche
 * sans accents dans le chemin du lieu ; garantie ; photo ; journal nommé ; MCP identique à l'API ; export.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { startServer, setup, person } = require('./helpers');
const { jpeg } = require('./fixtures');
const { getDb } = require('../src/database');
const { PHOTOS_DIR } = require('../src/config');

let srv;
let admin;
let ea;
let eb;
let gest;
let agent;
let gestB;
const L = {};
let categorie;
let autreCategorie;
let prestataire;
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const iso = (d) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' });
const dans = (jours) => iso(new Date(Date.now() + jours * 86400000));

async function creer(c, body, attendu = 201) {
  const r = await c.post('/api/equipements', body);
  assert.equal(r.status, attendu, JSON.stringify(r.body));
  return r.body.data;
}
const fichiers = () => (fs.existsSync(PHOTOS_DIR) ? fs.readdirSync(PHOTOS_DIR).filter((f) => !f.endsWith('.tmp')) : []);
async function upload(c, id, buf, type = 'image/jpeg') {
  const body = new FormData();
  body.append('fichier', new Blob([buf], { type }), 'photo');
  const res = await fetch(`${srv.base}/api/equipements/${id}/photo`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body });
  return { status: res.status, body: await res.json() };
}

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  gest = await person(srv.base, admin, 'gest.eq@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  agent = await person(srv.base, admin, 'agent.eq@exemple.test', ea.id);
  gestB = await person(srv.base, admin, 'gestb.eq@exemple.test', eb.id, [[eb.id, 'gestionnaire']]);
  const lieu = async (c, body) => { const r = await c.post('/api/lieux', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  const type = (await gest.get('/api/listes-valeurs?liste=type_lieu')).body.data[0].id;
  L.site = await lieu(gest, { nature: 'site', code: 'EQ', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' });
  L.bat = await lieu(gest, { nature: 'batiment', parent_id: L.site, code: 'EQ-A', nom_fr: 'Hôtel communal', nom_nl: 'Gemeentehuis A' });
  L.niv = await lieu(gest, { nature: 'niveau', parent_id: L.bat, code: 'EQ-A-SS', nom_fr: 'Sous-sol', nom_nl: 'Kelder' });
  L.chaufferie = await lieu(gest, { nature: 'local', parent_id: L.niv, code: 'EQ-A-SS-01', nom_fr: 'Chaufferie', nom_nl: 'Stookplaats', type_id: type });
  L.bat2 = await lieu(gest, { nature: 'batiment', parent_id: L.site, code: 'EQ-B', nom_fr: 'Bibliothèque', nom_nl: 'Bibliotheek' });
  L.siteB = await lieu(gestB, { nature: 'site', code: 'EQB', nom_fr: 'CPAS', nom_nl: 'OCMW' });
  L.batB = await lieu(gestB, { nature: 'batiment', parent_id: L.siteB, code: 'EQB-A', nom_fr: 'Siège', nom_nl: 'Zetel' });
  const cats = (await gest.get('/api/listes-valeurs?liste=categorie_equipement&limit=50')).body.data;
  categorie = cats.find((c) => c.code === 'chauffage');
  autreCategorie = cats.find((c) => c.code === 'ascenseur');
  assert.ok(categorie && autreCategorie, 'liste « categorie_equipement » livrée');
  const resp = await person(srv.base, admin, 'resp.eq@exemple.test', ea.id, [[ea.id, 'responsable']]);
  prestataire = (await resp.post('/api/prestataires', { nom: 'Chauffage Dupont' })).body.data;
});
after(() => srv.stop());

test('création : chaudière dans la chaufferie, brûleur qui prend le lieu de sa chaudière, journal nommé', async () => {
  const ch = await creer(gest, {
    code: 'CH-01', nom_fr: 'Chaudière principale', nom_nl: 'Hoofdketel', lieu_id: L.chaufferie, categorie_id: categorie.id,
    marque: 'Viessmann', modele: 'Vitocrossal 300', numero_serie: 'VX-123456', mise_en_service: '2015-10-01', garantie_fin: dans(200),
    fournisseur_id: prestataire.id, fournisseur_texte: 'ignoré', criticite: 'haute',
  });
  assert.equal(ch.lieu_id, L.chaufferie);
  assert.deepEqual(ch.chemin.map((l) => l.code), ['EQ', 'EQ-A', 'EQ-A-SS', 'EQ-A-SS-01']);
  assert.equal(ch.categorie_code, 'chauffage');
  assert.equal(ch.fournisseur_nom, 'Chauffage Dupont');
  assert.equal(ch.fournisseur_texte, null, 'le prestataire choisi efface le nom libre');
  assert.equal(ch.criticite, 'haute');
  assert.equal(ch.statut, 'en_service');
  assert.equal(ch.sous_garantie, 1);
  const br = await creer(gest, { code: 'CH-01-BR', nom_fr: 'Brûleur', nom_nl: 'Brander', parent_id: ch.id, lieu_id: L.bat2 });
  assert.equal(br.lieu_id, L.chaufferie, 'le sous-équipement suit le lieu de son parent');
  assert.deepEqual(br.parents.map((p) => p.code), ['CH-01']);
  const fiche = (await agent.get(`/api/equipements/${ch.id}`)).body.data;
  assert.deepEqual(fiche.sous_equipements.map((s) => s.code), ['CH-01-BR']);
  assert.equal(fiche.nb_sous_equipements, 1);
  const j = (await admin.get('/api/audit?action=equipement.create&limit=50')).body.data.find((a) => a.entity_id === ch.id);
  assert.equal(j.noms.lieu_id.code, 'EQ-A-SS-01');
  assert.equal(j.noms.categorie_id.type, 'valeur', 'catégorie d’équipement nommée comme valeur de liste, pas comme catégorie d’intervention');
  assert.equal(j.noms.categorie_id.code, 'chauffage');
  const jb = (await admin.get('/api/audit?action=equipement.create&limit=50')).body.data.find((a) => a.entity_id === br.id);
  assert.equal(jb.noms.parent_id.code, 'CH-01');
});

test('règles : site refusé, code unique dans l’entité (libre dans l’autre), dates, catégorie et fournisseur de l’entité', async () => {
  const site = await gest.post('/api/equipements', { code: 'X-1', nom_fr: 'X', nom_nl: 'X', lieu_id: L.site });
  assert.equal(site.body.code, 'EQUIPEMENT_LIEU_NATURE');
  assert.equal((await gest.post('/api/equipements', { code: 'X-1', nom_fr: 'X', nom_nl: 'X' })).status, 400, 'lieu ou parent exigé');
  assert.equal((await gest.post('/api/equipements', { code: 'CH-01', nom_fr: 'X', nom_nl: 'X', lieu_id: L.bat })).body.code, 'EQUIPEMENT_EXISTE');
  await creer(gestB, { code: 'CH-01', nom_fr: 'Chaudière', nom_nl: 'Ketel', lieu_id: L.batB });
  assert.equal((await gest.post('/api/equipements', { code: 'X-2', nom_fr: 'X', nom_nl: 'X', lieu_id: L.batB })).body.code, 'EQUIPEMENT_LIEU_INVALIDE');
  assert.equal((await gest.post('/api/equipements', { code: 'X-3', nom_fr: 'X', nom_nl: 'X', lieu_id: L.bat, mise_en_service: '2020-01-02', garantie_fin: '2020-01-01' })).body.code, 'EQUIPEMENT_DATES');
  const catB = (await gestB.get('/api/listes-valeurs?liste=categorie_equipement')).body.data[0];
  assert.equal((await gest.post('/api/equipements', { code: 'X-4', nom_fr: 'X', nom_nl: 'X', lieu_id: L.bat, categorie_id: catB.id })).body.code, 'VALEUR_INVALIDE');
  const type = (await gest.get('/api/listes-valeurs?liste=type_lieu')).body.data[0];
  assert.equal((await gest.post('/api/equipements', { code: 'X-5', nom_fr: 'X', nom_nl: 'X', lieu_id: L.bat, categorie_id: type.id })).body.code, 'VALEUR_INVALIDE', 'valeur d’une autre liste');
  const prestB = (await gestB.get('/api/prestataires')).status;
  assert.ok(prestB === 200 || prestB === 403);
  assert.equal((await gest.post('/api/equipements', { code: 'X-6', nom_fr: 'X', nom_nl: 'X', lieu_id: L.bat, fournisseur_id: 999999 })).body.code, 'FOURNISSEUR_INVALIDE');
  assert.equal((await gest.post('/api/equipements', { code: 'X-7', nom_fr: '   ', nom_nl: 'X', lieu_id: L.bat })).status, 400, 'nom fait d’espaces');
});

test('droits et cloison : l’agent lit sans écrire ; l’autre entité répond 403', async () => {
  const ch = (await gest.get('/api/equipements?q=CH-01')).body.data[0];
  assert.equal((await agent.get('/api/equipements')).status, 200);
  assert.equal((await agent.get(`/api/equipements/${ch.id}`)).status, 200);
  assert.equal((await agent.post('/api/equipements', { code: 'Y', nom_fr: 'Y', nom_nl: 'Y', lieu_id: L.bat })).status, 403);
  assert.equal((await agent.put(`/api/equipements/${ch.id}`, { nom_fr: 'Y' })).status, 403);
  assert.equal((await gestB.get(`/api/equipements/${ch.id}`)).status, 403);
  assert.equal((await gestB.put(`/api/equipements/${ch.id}`, { nom_fr: 'Y' })).status, 403);
  assert.ok((await gestB.get('/api/equipements')).body.data.every((e) => e.entite_id === eb.id));
  assert.equal((await tool(gestB, 'get_equipement', { id: ch.id })).code, 'FORBIDDEN');
});

test('déplacement : un lieu nouveau emmène les sous-équipements ; boucle et profondeur refusées ; sous-équipement attaché à son parent', async () => {
  const ch = (await gest.get('/api/equipements?q=CH-01&racines=1')).body.data[0];
  const br = (await gest.get(`/api/equipements?parent_id=${ch.id}`)).body.data[0];
  const piece = await creer(gest, { code: 'CH-01-BR-GI', nom_fr: 'Gicleur', nom_nl: 'Sproeier', parent_id: br.id });
  assert.equal((await gest.post('/api/equipements', { code: 'TROP', nom_fr: 'X', nom_nl: 'X', parent_id: piece.id })).body.code, 'EQUIPEMENT_PROFONDEUR');
  assert.equal((await gest.put(`/api/equipements/${ch.id}`, { parent_id: piece.id })).body.code, 'EQUIPEMENT_BOUCLE');
  assert.equal((await gest.put(`/api/equipements/${ch.id}`, { parent_id: ch.id })).body.code, 'EQUIPEMENT_BOUCLE');
  assert.equal((await gest.put(`/api/equipements/${br.id}`, { lieu_id: L.bat2 })).body.code, 'EQUIPEMENT_LIEU_PARENT');
  const m = await gest.put(`/api/equipements/${ch.id}`, { lieu_id: L.bat2 });
  assert.equal(m.status, 200, JSON.stringify(m.body));
  for (const id of [br.id, piece.id]) assert.equal((await gest.get(`/api/equipements/${id}`)).body.data.lieu_id, L.bat2);
  const j = (await admin.get('/api/audit?action=equipement.update&limit=50')).body.data.find((a) => a.entity_id === ch.id);
  assert.equal(j.details.sous_equipements_deplaces, 2);
  assert.equal(j.noms['avant.lieu_id'].code, 'EQ-A-SS-01');
  assert.equal(j.noms['apres.lieu_id'].code, 'EQ-B');
  assert.equal((await gest.put(`/api/equipements/${ch.id}`, { lieu_id: L.chaufferie })).status, 200);
  // Pièce détachée de son parent puis rattachée : elle prend le lieu du nouveau parent.
  const autre = await creer(gest, { code: 'ASC-01', nom_fr: 'Ascenseur', nom_nl: 'Lift', lieu_id: L.bat2, categorie_id: autreCategorie.id });
  const r = await gest.put(`/api/equipements/${piece.id}`, { parent_id: autre.id });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.lieu_id, L.bat2);
  assert.equal((await gest.put(`/api/equipements/${piece.id}`, { parent_id: br.id })).body.data.lieu_id, L.chaufferie);
});

test('désactivation : refusée avec un sous-équipement actif ; l’agent ne voit plus l’équipement désactivé ; réactivation sous conditions', async () => {
  const ch = (await gest.get('/api/equipements?q=CH-01&racines=1')).body.data[0];
  const br = (await gest.get(`/api/equipements?parent_id=${ch.id}`)).body.data[0];
  const gi = (await gest.get(`/api/equipements?parent_id=${br.id}`)).body.data[0];
  assert.equal((await gest.del(`/api/equipements/${br.id}`, { motif: 'Remplacé' })).body.code, 'EQUIPEMENT_ENFANTS');
  assert.equal((await gest.del(`/api/equipements/${gi.id}`, { motif: 'Usé' })).status, 200);
  const d = await gest.del(`/api/equipements/${br.id}`, { motif: 'Remplacé' });
  assert.equal(d.status, 200);
  assert.equal(d.body.data.is_active, 0);
  assert.equal(d.body.data.motif_desactivation, 'Remplacé');
  assert.equal((await agent.get(`/api/equipements/${br.id}`)).status, 404);
  assert.ok(!(await agent.get('/api/equipements?q=CH-01')).body.data.some((e) => e.id === br.id));
  assert.ok((await gest.get('/api/equipements?is_active=0')).body.data.some((e) => e.id === br.id));
  assert.equal((await gest.put(`/api/equipements/${gi.id}`, { is_active: 1 })).body.code, 'EQUIPEMENT_PARENT_INACTIF');
  const re = await gest.put(`/api/equipements/${br.id}`, { is_active: 1 });
  assert.equal(re.status, 200);
  assert.equal(re.body.data.motif_desactivation, null);
  assert.ok((await admin.get('/api/audit?action=equipement.reactivate&limit=50')).body.data.some((a) => a.entity_id === br.id));
  assert.equal((await gest.put(`/api/equipements/${gi.id}`, { is_active: 1 })).status, 200);
});

test('lieu qui porte un équipement actif : désactivation refusée (LIEU_EQUIPEMENTS)', async () => {
  const r = await gest.del(`/api/lieux/${L.bat2}`, { motif: 'Vendu' });
  assert.equal(r.status, 409);
  assert.equal(r.body.code, 'LIEU_EQUIPEMENTS');
});

test('recherche (M-15) : sans accents, dans le chemin du lieu ; filtre par bâtiment avec tout ce qu’il contient ; garantie', async () => {
  const codes = async (url) => (await agent.get(url)).body.data.map((e) => e.code).sort();
  // « bruleur » : le brûleur, sa pièce (par le nom de son parent) et la chaudière (catégorie « Chauffage (chaudière, brûleur…) »).
  assert.deepEqual(await codes('/api/equipements?q=bruleur'), ['CH-01', 'CH-01-BR', 'CH-01-BR-GI']);
  assert.deepEqual(await codes('/api/equipements?q=brander%20sproeier'), ['CH-01-BR-GI'], 'en néerlandais');
  assert.deepEqual(await codes('/api/equipements?q=vx-123456'), ['CH-01'], 'numéro de série');
  assert.deepEqual(await codes('/api/equipements?q=CHAUFFERIE%20vitocrossal'), ['CH-01']);
  assert.deepEqual(await codes('/api/equipements?q=hotel%20communal%20gicleur'), ['CH-01-BR-GI']);
  assert.deepEqual(await codes(`/api/equipements?lieu_id=${L.bat}`), ['CH-01', 'CH-01-BR', 'CH-01-BR-GI']);
  assert.deepEqual(await codes(`/api/equipements?lieu_id=${L.bat}&racines=1`), ['CH-01']);
  assert.deepEqual(await codes('/api/equipements?garantie=1'), ['CH-01']);
  assert.deepEqual(await codes(`/api/equipements?categorie_id=${autreCategorie.id}`), ['ASC-01']);
  const p = (await agent.get('/api/equipements?limit=2')).body;
  assert.equal(p.data.length, 2);
  assert.equal(p.pagination.total, 4);
});

test('photo : dépôt, lecture par le cookie, effacement réel ; refusée à l’agent', async () => {
  const ch = (await gest.get('/api/equipements?q=CH-01&racines=1')).body.data[0];
  assert.equal((await upload(agent, ch.id, jpeg())).status, 403);
  const avant = fichiers().length;
  const r = await upload(gest, ch.id, jpeg());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.has_photo, 1);
  assert.doesNotMatch(JSON.stringify(r.body), /photo_fichier|\.jpg/);
  assert.equal(fichiers().length, avant + 1);
  const res = await fetch(`${srv.base}/api/equipements/${ch.id}/photo`, { headers: { Cookie: agent.cookie } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/jpeg');
  const p = await tool(gest, 'prepare_delete_equipement_photo', { id: ch.id });
  assert.ok(p.data.confirmation_token, JSON.stringify(p));
  assert.equal((await tool(gest, 'confirm_delete_equipement_photo', { confirmation_token: p.data.confirmation_token })).data.has_photo, 0);
  assert.equal(fichiers().length, avant, 'fichier effacé du disque');
});

test('MCP : liste et fiche identiques à l’API ; création au canal mcp ; désactivation en deux appels', async () => {
  const api = (await agent.get('/api/equipements?q=chaudiere')).body.data;
  const mcp = await tool(agent, 'list_equipements', { q: 'chaudiere' });
  assert.deepEqual(mcp.data.rows, api);
  const ch = api.find((e) => e.code === 'CH-01');
  assert.deepEqual((await tool(agent, 'get_equipement', { id: ch.id })).data, (await agent.get(`/api/equipements/${ch.id}`)).body.data);
  const c = await tool(gest, 'create_equipement', { code: 'VMC-01', nom_fr: 'Groupe de ventilation', nom_nl: 'Ventilatiegroep', lieu_id: L.niv });
  assert.equal(c.data.code, 'VMC-01', JSON.stringify(c));
  assert.equal(getDb().prepare("SELECT channel FROM audit_log WHERE action = 'equipement.create' AND entity_id = ?").get(c.data.id).channel, 'mcp');
  assert.equal((await tool(agent, 'create_equipement', { code: 'NON', nom_fr: 'X', nom_nl: 'X', lieu_id: L.niv })).code, 'FORBIDDEN');
  const p = await tool(gest, 'prepare_deactivate_equipement', { id: c.data.id, motif: 'Démonté' });
  assert.equal(p.data.equipement.code, 'VMC-01', JSON.stringify(p));
  assert.equal((await tool(gest, 'confirm_deactivate_equipement', { confirmation_token: p.data.confirmation_token })).data.is_active, 0);
});

test('module Patrimoine éteint : écritures des équipements refusées, lecture ouverte, outils d’écriture retirés', async () => {
  const ch = (await gest.get('/api/equipements?q=CH-01&racines=1')).body.data[0];
  await admin.put('/api/modules/patrimoine', { actif: 0 });
  try {
    assert.equal((await gest.post('/api/equipements', { code: 'Z', nom_fr: 'Z', nom_nl: 'Z', lieu_id: L.bat })).body.code, 'MODULE_DISABLED');
    assert.equal((await gest.put(`/api/equipements/${ch.id}`, { nom_fr: 'Z' })).body.code, 'MODULE_DISABLED');
    assert.equal((await gest.del(`/api/equipements/${ch.id}`, { motif: 'Z' })).body.code, 'MODULE_DISABLED');
    assert.equal((await upload(gest, ch.id, jpeg())).body.code, 'MODULE_DISABLED');
    assert.equal((await agent.put(`/api/equipements/${ch.id}`, { nom_fr: 'Z' })).body.code, 'FORBIDDEN', 'rôle contrôlé avant le module');
    assert.equal((await agent.get('/api/equipements')).status, 200, 'liste lisible');
    const noms = (await gest.mcp('tools/list')).body.result.tools.map((t) => t.name);
    assert.ok(noms.includes('list_equipements') && noms.includes('get_equipement'));
    assert.ok(!noms.includes('create_equipement') && !noms.includes('update_equipement'));
  } finally {
    await admin.put('/api/modules/patrimoine', { actif: 1 });
  }
});

test('export Excel et CSV : mêmes lignes et mêmes filtres que la liste', async () => {
  const r = await fetch(`${srv.base}/api/equipements/export?format=csv&q=CH-01`, { headers: { Cookie: gest.cookie } });
  assert.equal(r.status, 200);
  const texte = (await r.text()).replace(/^﻿/, '');
  const lignes = texte.trim().split('\r\n');
  assert.match(lignes[0], /^Code;Nom;Catégorie;Lieu;Équipement principal;Marque/);
  assert.equal(lignes.length, 1 + (await gest.get('/api/equipements?q=CH-01&limit=200')).body.pagination.total);
  assert.ok(lignes.some((l) => l.startsWith('CH-01;Chaudière principale;Chauffage') && l.includes('EQ-A-SS-01 · Chaufferie') && l.includes('Haute')));
  const x = await fetch(`${srv.base}/api/equipements/export?format=xlsx`, { headers: { Cookie: agent.cookie } });
  assert.equal(x.status, 200);
  assert.match(x.headers.get('content-type'), /spreadsheetml/);
});
