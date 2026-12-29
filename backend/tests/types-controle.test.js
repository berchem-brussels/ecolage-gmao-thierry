/**
 * 0.37.0 (étape 30, point 1 ; CTL-01, CTL-05) : types de contrôle réglementaire en données.
 *   - Liste livrée dans chaque entité (les neuf familles du cahier des charges), une seule fois ; rien n'est validé d'avance.
 *   - Versions datées : jamais modifiées ni effacées ; version applicable à une date passée, aujourd'hui et à venir.
 *   - Lecture à la source et validation du conseiller en prévention notées sur une version, perdues à la suivante.
 *   - Droits (responsable seul), module, journal, export, MCP.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const types = require('../src/services/types-controle');

let srv; let admin; let ea; let eb; let resp; let gest; let ouvrier; let agent; let respB;
const U = '/api/types-controle';
const jourBxl = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(d);
const plusJours = (n) => { const d = new Date(`${jourBxl()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args })).data;
const journal = (action) => getDb().prepare('SELECT entity_id, details_json FROM audit_log WHERE action = ? ORDER BY id').all(action).map((x) => ({ id: x.entity_id, ...JSON.parse(x.details_json) }));
const trouver = async (code, c = resp) => (await c.get(`${U}?q=${code}&limit=200`)).body.data.find((x) => x.code === code);
const NOUVEAU = { code: 'PORTE-AUTO', famille: 'autre', libelle_fr: 'Porte automatique', libelle_nl: 'Automatische deur', texte_fr: 'Texte fictif', texte_nl: 'Fictieve tekst',
  article: '1', frequence_nombre: 1, frequence_unite: 'annee', date_effet: '2020-01-01' };

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.tc@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.tc@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  ouvrier = await person(srv.base, admin, 'ouv.tc@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.tc@exemple.test', ea.id);
  respB = await person(srv.base, admin, 'resp.tcb@exemple.test', eb.id, [[eb.id, 'responsable']]);
});
after(() => srv.stop());

test('liste livrée dans chaque entité, une seule fois ; neuf familles ; aucune validation livrée', async () => {
  const a = (await resp.get(`${U}?limit=200`)).body.data;
  const b = (await respB.get(`${U}?limit=200`)).body.data;
  assert.equal(a.length, types.CATALOGUE.types.length);
  assert.deepEqual(a.map((x) => x.code), b.map((x) => x.code));
  assert.ok(a.every((x) => !b.some((y) => y.id === x.id)), 'chaque entité a les siens');
  assert.deepEqual([...new Set(a.map((x) => x.famille))], types.FAMILLES.filter((f) => f !== 'autre'));
  assert.ok(a.every((x) => x.version.numero === 1 && x.version.validee_le === null && x.version.texte_fr && x.version.texte_nl));
  assert.equal(types.seedEntite(ea.id), 0, 'rien de plus au second passage');
});

test('filtres : famille, recherche sans accents, à vérifier, à valider', async () => {
  assert.deepEqual((await resp.get(`${U}?famille=levage`)).body.data.map((x) => x.code), ['LEV-AN', 'LEV-TRI']);
  assert.deepEqual((await resp.get(`${U}?q=eclairage de securite`)).body.data.map((x) => x.code), ['ECL-SEC']);
  const av = (await resp.get(`${U}?a_verifier=1&limit=200`)).body.data;
  assert.ok(av.length && av.every((x) => x.version.verifiee_le === null));
  const v = (await resp.get(`${U}?a_verifier=0&limit=200`)).body.data;
  assert.ok(v.length && v.every((x) => x.version.verifiee_le));
  assert.equal((await resp.get(`${U}?a_valider=0`)).body.pagination.total, 0);
  assert.equal((await resp.get(`${U}?famille=inconnue`)).status, 400);
});

test('droits : service technique lit, responsable écrit, module éteint fermé', async () => {
  const { id } = await trouver('ELEC-BT');
  assert.equal((await gest.get(`${U}/${id}`)).status, 200);
  for (const c of [ouvrier, agent]) assert.deepEqual([(await c.get(U)).status, (await c.get(`${U}/${id}`)).status, (await c.get(`${U}/export?format=csv`)).status], [403, 403, 403]);
  for (const c of [gest, ouvrier, agent]) {
    assert.equal((await c.post(U, NOUVEAU)).status, 403);
    assert.equal((await c.post(`${U}/${id}/relecture`, { numero: 1, validee_le: jourBxl() })).status, 403);
  }
  assert.equal((await respB.get(`${U}/${id}`)).status, 403);
  await admin.put('/api/modules/controles', { actif: 0 });
  try { assert.equal((await resp.post(U, NOUVEAU)).body.code, 'MODULE_DISABLED'); } finally { await admin.put('/api/modules/controles', { actif: 1 }); }
});

test('création : code unique dans l’entité, fréquence entière ou vide, textes dans les deux langues, adresse https', async () => {
  const r = await resp.post(U, NOUVEAU);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual([r.body.data.version.numero, r.body.data.version.frequence_nombre, r.body.data.versions.length], [1, 1, 1]);
  assert.equal((await resp.post(U, NOUVEAU)).body.code, 'TYPE_CONTROLE_DUPLICATE');
  assert.equal((await respB.post(U, NOUVEAU)).status, 201, 'le même code dans l’autre entité');
  assert.equal((await resp.post(U, { ...NOUVEAU, code: 'X-1', frequence_unite: null })).body.code, 'TYPE_CONTROLE_FREQUENCE');
  assert.equal((await resp.post(U, { ...NOUVEAU, code: 'X-1', verifiee_le: plusJours(1) })).body.code, 'TYPE_CONTROLE_JOUR_FUTUR');
  assert.equal((await resp.post(U, { ...NOUVEAU, code: 'X-1', precision_fr: 'Seulement en français' })).status, 400);
  const { texte_nl: _, ...sansNl } = NOUVEAU;
  assert.equal((await resp.post(U, { ...sansNl, code: 'X-1' })).status, 400);
  for (const source_url of ['http://exemple.test', 'javascript:alert(1)', 'https://exemple.test/"><script>']) assert.equal((await resp.post(U, { ...NOUVEAU, code: 'X-1', source_url })).status, 400, source_url);
  assert.equal(journal('type_controle.create').filter((x) => x.id === r.body.data.id).length, 1);
});

test('versions : l’ancienne reste, la date ne recule pas, version applicable à une date passée, présente et future', async () => {
  const { id } = await trouver('PORTE-AUTO');
  assert.equal((await resp.post(`${U}/${id}/versions`, { date_effet: '2019-12-31', article: '2' })).body.code, 'TYPE_CONTROLE_DATE');
  assert.equal((await resp.post(`${U}/${id}/versions`, { date_effet: '2021-01-01' })).body.code, 'TYPE_CONTROLE_IDENTIQUE');
  const v2 = await resp.post(`${U}/${id}/versions`, { date_effet: '2023-01-01', article: '2', frequence_nombre: 6, frequence_unite: 'mois' });
  assert.equal(v2.status, 201, JSON.stringify(v2.body));
  const v3 = await resp.post(`${U}/${id}/versions`, { date_effet: plusJours(30), frequence_nombre: 3 });
  assert.equal(v3.status, 201);
  const f = v3.body.data;
  assert.deepEqual(f.versions.map((v) => [v.numero, v.article, v.frequence_nombre, v.frequence_unite]), [[3, '2', 3, 'mois'], [2, '2', 6, 'mois'], [1, '1', 1, 'annee']]);
  assert.deepEqual([f.version.numero, f.prochaine_version_le], [2, plusJours(30)]);
  const au = async (le) => (await gest.get(`${U}/${id}?le=${le}`)).body.data.version?.numero ?? null;
  assert.deepEqual([await au('2019-06-01'), await au('2022-12-31'), await au('2023-01-01'), await au(plusJours(30))], [null, 1, 2, 3], 'résultat de l’époque');
  assert.deepEqual(journal('type_controle.version').filter((x) => x.id === id).map((x) => [x.version, x.avant.article ?? null, x.apres.article ?? null]), [[2, '1', '2'], [3, null, null]]);
});

test('relecture : notée, retirée, jamais future, jamais reprise par la version suivante', async () => {
  const { id } = await trouver('ASC-AN');
  assert.equal((await resp.post(`${U}/${id}/relecture`, { numero: 1, validee_le: plusJours(1) })).body.code, 'TYPE_CONTROLE_JOUR_FUTUR');
  assert.equal((await resp.post(`${U}/${id}/relecture`, { numero: 9, validee_le: jourBxl() })).status, 404);
  assert.equal((await resp.post(`${U}/${id}/relecture`, { numero: 1 })).status, 400);
  const r = await resp.post(`${U}/${id}/relecture`, { numero: 1, verifiee_le: '2026-12-01', validee_le: '2026-12-02' });
  assert.deepEqual([r.body.data.version.verifiee_le, r.body.data.version.validee_le], ['2026-12-01', '2026-12-02']);
  const n = journal('type_controle.relecture').length;
  await resp.post(`${U}/${id}/relecture`, { numero: 1, validee_le: '2026-12-02' });
  assert.equal(journal('type_controle.relecture').length, n, 'rien au journal sans changement');
  const s = (await resp.post(`${U}/${id}/versions`, { date_effet: '2026-12-10', article: '6 bis' })).body.data;
  assert.deepEqual([s.version.numero, s.version.verifiee_le, s.version.validee_le, s.versions[1].validee_le], [2, null, null, '2026-12-02']);
  assert.equal((await resp.post(`${U}/${id}/relecture`, { numero: 1, validee_le: null })).body.data.versions[1].validee_le, null);
});

test('libellés, désactivation motivée, remise en route ; un type inactif ne se modifie pas', async () => {
  const { id } = await trouver('LEGIO');
  assert.equal((await resp.put(`${U}/${id}`, { libelle_fr: ' Légionelle (douches) ' })).body.data.libelle_fr, 'Légionelle (douches)');
  assert.equal((await resp.put(`${U}/${id}`, { frequence_nombre: 1 })).status, 400, 'les données légales passent par une version');
  assert.equal((await resp.del(`${U}/${id}`, {})).status, 400);
  assert.equal((await resp.del(`${U}/${id}`, { motif: 'Sans objet ici' })).body.data.is_active, 0);
  assert.equal(await trouver('LEGIO'), undefined);
  assert.equal((await resp.get(`${U}?is_active=0`)).body.data[0].motif_desactivation, 'Sans objet ici');
  for (const r of [await resp.put(`${U}/${id}`, { libelle_fr: 'X' }), await resp.post(`${U}/${id}/versions`, { date_effet: '2027-01-01', article: '1' }), await resp.del(`${U}/${id}`, { motif: 'Encore' })]) assert.equal(r.body.code, 'CANCELLED');
  const f = (await resp.put(`${U}/${id}`, { is_active: 1 })).body.data;
  assert.deepEqual([f.is_active, f.motif_desactivation], [1, null]);
});

test('export Excel et CSV : textes, fréquence non fixée dite, relectures ; FR et NL', async () => {
  const r = await fetch(`${srv.base}${U}/export?format=csv&famille=aires_jeux`, { headers: { Cookie: resp.cookie } });
  const t = await r.text();
  assert.equal(r.status, 200);
  assert.match(t, /Texte légal/);
  assert.match(t, /Non fixée/);
  assert.match(t, /28\/12\/2026/);
  const x = await fetch(`${srv.base}${U}/export?format=xlsx`, { headers: { Cookie: resp.cookie } });
  assert.equal(x.status, 200);
  assert.equal(Buffer.from(await x.arrayBuffer()).subarray(0, 2).toString(), 'PK');
});

test('MCP : même liste, mêmes refus, désactivation en deux temps', async () => {
  assert.equal((await tool(resp, 'list_types_controle', { famille: 'chauffage' })).length, 4);
  const cree = await tool(resp, 'create_type_controle', { ...NOUVEAU, code: 'MCP-1' });
  assert.equal((await tool(resp, 'ajouter_version_type_controle', { id: cree.id, date_effet: '2024-01-01', article: '3' })).version.numero, 2);
  assert.equal((await tool(resp, 'get_type_controle', { id: cree.id, le: '2022-01-01' })).version.numero, 1);
  assert.equal((await tool(resp, 'noter_relecture_type_controle', { id: cree.id, numero: 2, validee_le: '2026-01-05' })).version.validee_le, '2026-01-05');
  const p = await tool(resp, 'prepare_deactivate_type_controle', { id: cree.id, motif: 'Essai' });
  assert.equal((await resp.get(`${U}/${cree.id}`)).body.data.is_active, 1);
  assert.equal((await tool(resp, 'confirm_deactivate_type_controle', { confirmation_token: p.confirmation_token })).is_active, 0);
});
