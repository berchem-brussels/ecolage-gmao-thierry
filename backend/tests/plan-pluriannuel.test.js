/**
 * 0.35.0 (étape 27, point 6 ; PAT-07, M-11 ; DV-244) : plan pluriannuel d'entretien par bâtiment.
 *   - Une action prévue vise un bâtiment de l'entité (jamais un site, un niveau ou un local : PLAN_PAS_BATIMENT), et au
 *     besoin un équipement de ce bâtiment (EQUIPEMENT_HORS_BATIMENT) ; référence PPE-0001 propre à l'entité ; année de
 *     l'année en cours à neuf ans plus tard (ANNEE_PLAN) ; titre ; description ; nature (liste « nature_action_pluriannuelle ») ;
 *     coût estimé en euros entiers TVAC, facultatif (« à chiffrer ») ; priorité obligatoire, nécessaire ou souhaitable ;
 *     état prévue, budgétée, en cours, réalisée, reportée ou abandonnée.
 *   - Reporter une action, c'est lui donner une année plus tardive : une action prévue ou budgétée passe « reportée »,
 *     l'année initiale reste. Abandon avec motif, jamais d'effacement ; remise en état possible.
 *   - Lecture : service technique (lieux:gerer, demandes:traiter) ; écriture : lieux:gerer et module Patrimoine actif.
 *   - Synthèse par bâtiment et par année (année en cours et neuf suivantes), sans les actions abandonnées ; export Excel
 *     et CSV pour le budget ; journal ; MCP identique ; cloison entre entités.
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
let gest;
let ouvrier;
let chef;
let agent;
let lecteur;
let respB;
const L = {};
const E = {};
let natures;
let toiture;
let chaudiere;

const A = Number(new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' }).slice(0, 4));
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const journal = (action) => getDb().prepare('SELECT entity_id, details_json FROM audit_log WHERE action = ? ORDER BY id').all(action)
  .map((x) => ({ id: x.entity_id, ...JSON.parse(x.details_json) }));
const nature = (code) => natures.find((v) => v.code === code).id;

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.pp@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.pp@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  ouvrier = await person(srv.base, admin, 'ouv.pp@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  chef = await person(srv.base, admin, 'chef.pp@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  agent = await person(srv.base, admin, 'agent.pp@exemple.test', ea.id);
  lecteur = await person(srv.base, admin, 'lecteur.pp@exemple.test', ea.id, [[ea.id, 'lecteur']]);
  respB = await person(srv.base, admin, 'resp.ppb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const lieu = async (c, body) => { const r = await c.post('/api/lieux', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu')).body.data[0].id;
  L.site = await lieu(resp, { nature: 'site', code: 'PP', nom_fr: 'Site', nom_nl: 'Site' });
  L.bat = await lieu(resp, { nature: 'batiment', parent_id: L.site, code: 'PP-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' });
  L.niv = await lieu(resp, { nature: 'niveau', parent_id: L.bat, code: 'PP-A-0', nom_fr: 'Rez', nom_nl: 'Gelijkvloers' });
  L.local = await lieu(resp, { nature: 'local', parent_id: L.niv, code: 'PP-A-0-01', nom_fr: 'Chaufferie', nom_nl: 'Stookplaats', type_id: type });
  L.bat2 = await lieu(resp, { nature: 'batiment', parent_id: L.site, code: 'PP-B', nom_fr: 'Bibliothèque', nom_nl: 'Bibliotheek' });
  L.local2 = await lieu(resp, { nature: 'local', parent_id: L.bat2, code: 'PP-B-01', nom_fr: 'Salle de lecture', nom_nl: 'Leeszaal', type_id: type });
  L.siteB = await lieu(respB, { nature: 'site', code: 'PPB', nom_fr: 'CPAS', nom_nl: 'OCMW' });
  L.batB = await lieu(respB, { nature: 'batiment', parent_id: L.siteB, code: 'PPB-A', nom_fr: 'Siège', nom_nl: 'Zetel' });
  const eq = async (body) => { const r = await resp.post('/api/equipements', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  E.ch = await eq({ code: 'CH-PP', nom_fr: 'Chaudière', nom_nl: 'Ketel', lieu_id: L.local });
  E.clim = await eq({ code: 'CL-PP', nom_fr: 'Climatisation', nom_nl: 'Airco', lieu_id: L.local2 });
  natures = (await resp.get('/api/listes-valeurs?liste=nature_action_pluriannuelle&limit=200')).body.data;
});
after(() => srv.stop());

test('liste « nature_action_pluriannuelle » livrée en FR et NL dans chaque entité', async () => {
  const codes = ['entretien', 'remplacement', 'conformite', 'renovation', 'etude', 'autre'];
  assert.deepEqual(natures.map((v) => v.code).sort(), [...codes].sort());
  assert.ok(natures.every((v) => v.libelle_fr && v.libelle_nl));
  const b = (await respB.get('/api/listes-valeurs?liste=nature_action_pluriannuelle&limit=200')).body.data;
  assert.deepEqual(b.map((v) => v.code).sort(), [...codes].sort());
});

test('création : référence propre à l’entité, défauts, équipement du bâtiment, journal', async () => {
  const r = await gest.post('/api/plan-pluriannuel', { lieu_id: L.bat, annee: A + 2, titre: 'Réfection de la toiture', description: 'Membrane et isolation',
    nature_id: nature('renovation'), cout_estime: 185000, priorite: 'obligatoire' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  toiture = r.body.data;
  assert.match(toiture.reference, /^PPE-\d{4}$/);
  assert.equal(toiture.lieu_id, L.bat);
  assert.equal(toiture.batiment_code, 'PP-A');
  assert.equal(toiture.batiment_nom_fr, 'Maison communale');
  assert.equal(toiture.annee, A + 2);
  assert.equal(toiture.annee_initiale, A + 2);
  assert.equal(toiture.cout_estime, 185000);
  assert.equal(toiture.priorite, 'obligatoire');
  assert.equal(toiture.etat, 'prevue');
  assert.equal(toiture.nature_code, 'renovation');
  assert.equal(toiture.equipement_id, null);
  const j = journal('action_pluriannuelle.create').pop();
  assert.deepEqual(j, { id: toiture.id, reference: toiture.reference, lieu_id: L.bat, equipement_id: null, annee: A + 2, titre: 'Réfection de la toiture',
    nature_valeur_id: nature('renovation'), cout_estime: 185000, priorite: 'obligatoire' });
  const c = await resp.post('/api/plan-pluriannuel', { lieu_id: L.bat, equipement_id: E.ch, annee: A, titre: 'Remplacement du brûleur', nature_id: nature('remplacement') });
  assert.equal(c.status, 201, JSON.stringify(c.body));
  chaudiere = c.body.data;
  assert.equal(chaudiere.priorite, 'necessaire', 'priorité par défaut');
  assert.equal(chaudiere.cout_estime, null, 'coût à chiffrer');
  assert.equal(chaudiere.equipement_code, 'CH-PP');
  assert.equal(Number(chaudiere.reference.slice(4)), Number(toiture.reference.slice(4)) + 1);
  const b = await respB.post('/api/plan-pluriannuel', { lieu_id: L.batB, annee: A + 1, titre: 'Peinture', cout_estime: 12000 });
  assert.equal(b.status, 201, JSON.stringify(b.body));
  assert.equal(b.body.data.reference, 'PPE-0001', 'numérotation propre à l’autre entité');
});

test('refus : cible, année, équipement, nature, coût, titre, droits', async () => {
  const base = { annee: A, titre: 'X' };
  for (const id of [L.site, L.niv, L.local]) assert.equal((await gest.post('/api/plan-pluriannuel', { ...base, lieu_id: id })).body.code, 'PLAN_PAS_BATIMENT');
  assert.equal((await gest.post('/api/plan-pluriannuel', { ...base, lieu_id: L.batB })).status, 403, 'bâtiment de l’autre entité');
  assert.equal((await gest.post('/api/plan-pluriannuel', { ...base, lieu_id: 999999 })).status, 404);
  assert.equal((await gest.post('/api/plan-pluriannuel', { titre: 'X', lieu_id: L.bat })).status, 400, 'année obligatoire');
  for (const annee of [A - 1, A + 10]) assert.equal((await gest.post('/api/plan-pluriannuel', { ...base, lieu_id: L.bat, annee })).body.code, 'ANNEE_PLAN', String(annee));
  assert.equal((await gest.post('/api/plan-pluriannuel', { ...base, lieu_id: L.bat, equipement_id: E.clim })).body.code, 'EQUIPEMENT_HORS_BATIMENT');
  assert.equal((await gest.post('/api/plan-pluriannuel', { ...base, lieu_id: L.bat, equipement_id: 999999 })).status, 404);
  const usage = (await gest.get('/api/listes-valeurs?liste=usage_batiment')).body.data[0].id;
  assert.equal((await gest.post('/api/plan-pluriannuel', { ...base, lieu_id: L.bat, nature_id: usage })).body.code, 'VALEUR_INVALIDE');
  for (const cout of [-1, 100000000, 12.5]) assert.equal((await gest.post('/api/plan-pluriannuel', { ...base, lieu_id: L.bat, cout_estime: cout })).status, 400, String(cout));
  assert.equal((await gest.post('/api/plan-pluriannuel', { ...base, lieu_id: L.bat, priorite: 'urgente' })).status, 400);
  assert.equal((await gest.post('/api/plan-pluriannuel', { ...base, lieu_id: L.bat, etat: 'realisee' })).status, 400, 'une action naît prévue');
  assert.equal((await gest.post('/api/plan-pluriannuel', { ...base, lieu_id: L.bat, titre: '   ' })).status, 400, 'titre fait d’espaces');
  for (const c of [ouvrier, chef, agent, lecteur]) assert.equal((await c.post('/api/plan-pluriannuel', { ...base, lieu_id: L.bat })).status, 403);
});

test('lecture : service technique seulement ; filtres ; ordre année, priorité, bâtiment ; cloison', async () => {
  const s = await gest.post('/api/plan-pluriannuel', { lieu_id: L.bat2, annee: A, titre: 'Étude acoustique', nature_id: nature('etude'), cout_estime: 4500, priorite: 'souhaitable' });
  assert.equal(s.status, 201);
  const o = await gest.post('/api/plan-pluriannuel', { lieu_id: L.bat2, annee: A, titre: 'Mise en conformité électrique', nature_id: nature('conformite'), cout_estime: 22000, priorite: 'obligatoire' });
  const ids = async (c, q = '') => (await c.get(`/api/plan-pluriannuel${q}`)).body.data.map((x) => x.id);
  for (const c of [resp, gest]) {
    const l = await c.get('/api/plan-pluriannuel');
    assert.equal(l.status, 200, JSON.stringify(l.body));
    assert.ok(l.body.data.every((x) => x.entite_id === ea.id));
  }
  assert.deepEqual(await ids(gest), [o.body.data.id, chaudiere.id, s.body.data.id, toiture.id], 'année, puis obligatoire avant nécessaire avant souhaitable');
  assert.deepEqual(await ids(gest, `?annee=${A + 2}`), [toiture.id]);
  assert.deepEqual(await ids(gest, `?lieu_id=${L.bat2}`), [o.body.data.id, s.body.data.id]);
  assert.deepEqual(await ids(gest, '?priorite=obligatoire'), [o.body.data.id, toiture.id]);
  assert.deepEqual(await ids(gest, `?nature_id=${nature('etude')}`), [s.body.data.id]);
  assert.deepEqual(await ids(gest, `?equipement_id=${E.ch}`), [chaudiere.id]);
  assert.deepEqual(await ids(gest, '?etat=prevue'), await ids(gest));
  assert.equal((await gest.get(`/api/plan-pluriannuel/${toiture.id}`)).body.data.titre, 'Réfection de la toiture');
  for (const c of [ouvrier, chef, agent, lecteur]) {
    assert.equal((await c.get('/api/plan-pluriannuel')).status, 403);
    assert.equal((await c.get(`/api/plan-pluriannuel/${toiture.id}`)).status, 403);
    assert.equal((await c.get('/api/plan-pluriannuel/synthese')).status, 403);
  }
  assert.equal((await respB.get(`/api/plan-pluriannuel/${toiture.id}`)).status, 403);
  assert.equal((await respB.get(`/api/plan-pluriannuel?lieu_id=${L.bat}`)).status, 403);
  assert.equal((await respB.get(`/api/plan-pluriannuel?equipement_id=${E.ch}`)).status, 403);
  assert.ok((await respB.get('/api/plan-pluriannuel')).body.data.every((x) => x.entite_id === eb.id));
  assert.equal((await gest.get('/api/plan-pluriannuel/999999')).status, 404);
});

test('modification : champs changés au journal ; reporter fait passer « reportée » et garde l’année initiale ; la cible ne change pas', async () => {
  const avant = journal('action_pluriannuelle.update').length;
  const r = await resp.put(`/api/plan-pluriannuel/${toiture.id}`, { cout_estime: 192500, etat: 'budgetee', description: null });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.etat, 'budgetee');
  assert.equal(r.body.data.description, null);
  const j = journal('action_pluriannuelle.update').pop();
  assert.deepEqual(j, { id: toiture.id, avant: { cout_estime: 185000, etat: 'prevue', description: 'Membrane et isolation' }, apres: { cout_estime: 192500, etat: 'budgetee', description: null } });
  const rep = await gest.put(`/api/plan-pluriannuel/${toiture.id}`, { annee: A + 4 });
  assert.equal(rep.body.data.annee, A + 4);
  assert.equal(rep.body.data.etat, 'reportee', 'budgétée puis reportée');
  assert.equal(rep.body.data.annee_initiale, A + 2);
  assert.deepEqual(journal('action_pluriannuelle.update').pop(), { id: toiture.id, avant: { annee: A + 2, etat: 'budgetee' }, apres: { annee: A + 4, etat: 'reportee' } });
  const tot = await gest.put(`/api/plan-pluriannuel/${chaudiere.id}`, { annee: A + 1, etat: 'budgetee' });
  assert.equal(tot.body.data.etat, 'budgetee', 'un état donné avec l’année l’emporte');
  const anticipe = await gest.put(`/api/plan-pluriannuel/${chaudiere.id}`, { annee: A });
  assert.equal(anticipe.body.data.etat, 'budgetee', 'avancer une action ne la reporte pas');
  await gest.put(`/api/plan-pluriannuel/${chaudiere.id}`, { annee: A });
  assert.equal(journal('action_pluriannuelle.update').length, avant + 4, 'rien sans changement');
  assert.equal((await gest.put(`/api/plan-pluriannuel/${chaudiere.id}`, { annee: A + 10 })).body.code, 'ANNEE_PLAN');
  assert.equal((await gest.put(`/api/plan-pluriannuel/${chaudiere.id}`, { equipement_id: E.clim })).body.code, 'EQUIPEMENT_HORS_BATIMENT');
  assert.equal((await gest.put(`/api/plan-pluriannuel/${chaudiere.id}`, { equipement_id: null })).body.data.equipement_id, null);
  assert.equal((await gest.put(`/api/plan-pluriannuel/${chaudiere.id}`, { lieu_id: L.bat2 })).status, 400, 'le bâtiment ne change pas');
  assert.equal((await gest.put(`/api/plan-pluriannuel/${chaudiere.id}`, { etat: 'abandonnee' })).status, 400, 'abandon par DELETE avec motif');
  assert.equal((await ouvrier.put(`/api/plan-pluriannuel/${toiture.id}`, { titre: 'Y' })).status, 403);
  assert.equal((await respB.put(`/api/plan-pluriannuel/${toiture.id}`, { titre: 'Y' })).status, 403);
});

test('abandon avec motif, caché par défaut, puis remise en état ; rien n’est effacé', async () => {
  const x = (await gest.post('/api/plan-pluriannuel', { lieu_id: L.bat2, annee: A + 3, titre: 'Ravalement', cout_estime: 60000 })).body.data;
  assert.equal((await gest.del(`/api/plan-pluriannuel/${x.id}`, { motif: '' })).status, 400);
  assert.equal((await ouvrier.del(`/api/plan-pluriannuel/${x.id}`, { motif: 'x' })).status, 403);
  const r = await gest.del(`/api/plan-pluriannuel/${x.id}`, { motif: 'Bâtiment vendu' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.etat, 'abandonnee');
  assert.equal(r.body.data.motif_abandon, 'Bâtiment vendu');
  assert.deepEqual(journal('action_pluriannuelle.deactivate').pop(), { id: x.id, etat: 'prevue', motif_abandon: 'Bâtiment vendu' });
  assert.ok(!(await gest.get('/api/plan-pluriannuel')).body.data.some((a) => a.id === x.id));
  assert.deepEqual((await gest.get('/api/plan-pluriannuel?etat=abandonnee')).body.data.map((a) => a.id), [x.id]);
  assert.equal((await gest.get(`/api/plan-pluriannuel/${x.id}`)).body.data.etat, 'abandonnee');
  assert.equal((await gest.put(`/api/plan-pluriannuel/${x.id}`, { titre: 'Y' })).body.code, 'CANCELLED');
  assert.equal((await gest.del(`/api/plan-pluriannuel/${x.id}`, { motif: 'encore' })).body.code, 'CANCELLED');
  const back = await gest.put(`/api/plan-pluriannuel/${x.id}`, { etat: 'prevue' });
  assert.equal(back.status, 200, JSON.stringify(back.body));
  assert.equal(back.body.data.etat, 'prevue');
  assert.equal(back.body.data.motif_abandon, null);
  assert.deepEqual(journal('action_pluriannuelle.reactivate').pop(), { id: x.id, reference: x.reference, etat: 'prevue' });
  await gest.del(`/api/plan-pluriannuel/${x.id}`, { motif: 'Bâtiment vendu' });
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM plan_pluriannuel_actions WHERE id = ?').get(x.id).n, 1);
});

test('synthèse : montants par bâtiment et par année (année en cours et neuf suivantes), sans les abandonnées ; « à chiffrer » compté', async () => {
  const r = await gest.get('/api/plan-pluriannuel/synthese');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const s = r.body.data;
  assert.deepEqual(s.annees, Array.from({ length: 10 }, (_, k) => A + k));
  const bat = s.batiments.find((b) => b.lieu_id === L.bat);
  const bat2 = s.batiments.find((b) => b.lieu_id === L.bat2);
  assert.equal(bat.code, 'PP-A');
  assert.equal(bat.montants[A + 4], 192500);
  assert.equal(bat.total, 192500);
  assert.equal(bat.a_chiffrer, 1, 'la chaudière n’a pas de coût');
  assert.equal(bat2.montants[A], 26500);
  assert.equal(bat2.total, 26500, 'le ravalement abandonné ne compte pas');
  assert.equal(s.totaux[A], 26500);
  assert.equal(s.totaux[A + 4], 192500);
  assert.equal(s.total, 219000);
  assert.equal(s.a_chiffrer, 1);
  assert.deepEqual(s.batiments.map((b) => b.code), ['PP-A', 'PP-B'], 'bâtiments par code');
  const o = (await gest.get('/api/plan-pluriannuel/synthese?priorite=obligatoire')).body.data;
  assert.equal(o.total, 214500);
  assert.equal((await gest.get('/api/plan-pluriannuel/synthese?etat=prevue')).body.data.total, 26500);
  const sb = (await respB.get('/api/plan-pluriannuel/synthese')).body.data;
  assert.deepEqual(sb.batiments.map((b) => b.lieu_id), [L.batB]);
  assert.equal(sb.total, 12000);
});

test('export Excel et CSV pour le budget : colonnes, montants en nombre, droits, journal sans contenu', async () => {
  const csv = await fetch(`${srv.base}/api/plan-pluriannuel/export?format=csv`, { headers: { Cookie: gest.cookie } });
  assert.equal(csv.status, 200);
  assert.match(csv.headers.get('content-disposition'), /plan-pluriannuel-.*\.csv/);
  const t = (await csv.text()).replace(/^\uFEFF/, '');
  const lignes = t.trim().split('\r\n');
  assert.equal(lignes[0], 'Année;Référence;Bâtiment;Équipement;Titre;Nature;Priorité;État;Coût estimé TVAC (€);Année initiale');
  assert.equal(lignes.length, 5, 'quatre actions, sans l’abandonnée');
  assert.ok(lignes.some((l) => l.includes('PP-A · Maison communale') && l.includes('Réfection de la toiture') && l.includes(';Obligatoire;Reportée;192500;')), t);
  assert.ok(lignes.some((l) => l.includes('Remplacement du brûleur') && /;Budgétée;;\d{4}$/.test(l)), 'coût vide quand il est à chiffrer');
  const x = await fetch(`${srv.base}/api/plan-pluriannuel/export?format=xlsx&annee=${A + 4}`, { headers: { Cookie: resp.cookie } });
  assert.equal(x.status, 200);
  assert.equal(x.headers.get('x-export-lignes'), '1');
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(await x.arrayBuffer()));
  const ws = wb.worksheets[0];
  assert.equal(typeof ws.getRow(2).getCell(9).value, 'number', 'montant en nombre dans Excel');
  assert.equal(ws.getRow(2).getCell(9).value, 192500);
  assert.equal((await fetch(`${srv.base}/api/plan-pluriannuel/export?format=csv`, { headers: { Cookie: ouvrier.cookie } })).status, 403);
  assert.equal((await fetch(`${srv.base}/api/plan-pluriannuel/export?format=pdf`, { headers: { Cookie: gest.cookie } })).status, 400);
  const j = getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'export.liste' ORDER BY id DESC LIMIT 1").get();
  assert.deepEqual(JSON.parse(j.details_json), { liste: 'plan_pluriannuel', format: 'xlsx', lignes: 1 });
});

test('module Patrimoine éteint : écriture refusée, lecture gardée', async () => {
  await admin.put('/api/modules/patrimoine', { actif: 0 });
  try {
    assert.equal((await gest.post('/api/plan-pluriannuel', { lieu_id: L.bat, annee: A, titre: 'Z' })).body.code, 'MODULE_DISABLED');
    assert.equal((await gest.put(`/api/plan-pluriannuel/${toiture.id}`, { titre: 'Z' })).body.code, 'MODULE_DISABLED');
    assert.equal((await gest.get(`/api/plan-pluriannuel/${toiture.id}`)).status, 200, 'la lecture reste');
  } finally {
    await admin.put('/api/modules/patrimoine', { actif: 1 });
  }
});

test('MCP : mêmes règles que l’API (lister, lire, synthèse, créer, modifier, abandonner en deux temps), cloison', async () => {
  const l = await tool(gest, 'list_actions_pluriannuelles', { lieu_id: L.bat });
  assert.deepEqual(l.data.map((x) => x.id).sort(), [chaudiere.id, toiture.id].sort(), JSON.stringify(l));
  assert.equal((await tool(resp, 'get_action_pluriannuelle', { id: toiture.id })).data.etat, 'reportee');
  assert.equal((await tool(gest, 'get_synthese_plan_pluriannuel', {})).data.total, 219000);
  assert.equal((await tool(ouvrier, 'list_actions_pluriannuelles', {})).code, 'FORBIDDEN');
  assert.equal((await tool(respB, 'get_action_pluriannuelle', { id: toiture.id })).code, 'FORBIDDEN');
  const c = await tool(gest, 'create_action_pluriannuelle', { lieu_id: L.bat, annee: A + 5, titre: 'Remplacement des châssis', nature_id: nature('remplacement'), cout_estime: 75000 });
  assert.match(c.data.reference, /^PPE-\d{4}$/, JSON.stringify(c));
  assert.equal(journal('action_pluriannuelle.create').pop().titre, 'Remplacement des châssis');
  assert.equal((await tool(gest, 'create_action_pluriannuelle', { lieu_id: L.local, annee: A, titre: 'X' })).code, 'PLAN_PAS_BATIMENT');
  assert.equal((await tool(respB, 'create_action_pluriannuelle', { lieu_id: L.bat, annee: A, titre: 'X' })).code, 'FORBIDDEN');
  const u = await tool(gest, 'update_action_pluriannuelle', { id: c.data.id, annee: A + 6 });
  assert.equal(u.data.etat, 'reportee', JSON.stringify(u));
  const p = await tool(gest, 'prepare_deactivate_action_pluriannuelle', { id: c.data.id, motif: 'Doublon' });
  assert.equal(p.data.action, 'deactivate_action_pluriannuelle', JSON.stringify(p));
  const conf = await tool(gest, 'confirm_deactivate_action_pluriannuelle', { confirmation_token: p.data.confirmation_token });
  assert.equal(conf.data.etat, 'abandonnee', JSON.stringify(conf));
  assert.equal(journal('action_pluriannuelle.deactivate').pop().motif_abandon, 'Doublon');
});

test('démonstration : une douzaine d’actions sur les bâtiments de démonstration ; jamais réécrites ; --retirer les abandonne, la commande suivante les remet', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { spawnSync } = require('child_process');
  const { SOUS_PROCESSUS_MAX_MS } = require('./helpers');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gmao-demo-plan-'));
  const env = { PATH: process.env.PATH, NODE_ENV: 'test', APP_TEST_MODE: '1', DB_PATH: path.join(dir, 'd.db'), DEMO_ALLOWED: '1' };
  const run = (args = [], code = '') => spawnSync(process.execPath, code ? ['-e', code, ...args] : ['src/demo.js', ...args],
    { cwd: path.join(__dirname, '..'), env, encoding: 'utf8', timeout: SOUS_PROCESSUS_MAX_MS });
  const install = run([], `require('./src/database').initDb().then((db) => {
    const e1 = db.prepare("INSERT INTO entites (code, nom_fr, nom_nl) VALUES ('AC', 'A', 'A')").run().lastInsertRowid;
    db.prepare("INSERT INTO entites (code, nom_fr, nom_nl) VALUES ('CPAS', 'C', 'C')").run();
    db.prepare("INSERT INTO users (email, first_name, last_name, user_role, entite_id) VALUES ('x@exemple.test', 'x', 'x', 'admin', ?)").run(e1);
    require('./src/database').saveNow();
  })`);
  assert.equal(install.status, 0, install.stderr);
  const q = (sql) => JSON.parse(run([sql], "require('./src/database').initDb().then((db) => console.log(JSON.stringify(db.prepare(process.argv[1]).all())))").stdout.trim().split('\n').pop());
  const eq = run(['--equipements']);
  assert.equal(eq.status, 0, eq.stderr);
  assert.match(eq.stdout, /12 action\(s\) du plan pluriannuel/);
  const actions = q(`SELECT a.reference, l.code AS batiment, e.code AS equipement, a.annee, a.annee_initiale, a.cout_estime, a.etat, a.is_demo, v.code AS nature
    FROM plan_pluriannuel_actions a JOIN lieux l ON l.id = a.lieu_id LEFT JOIN equipements e ON e.id = a.equipement_id
    LEFT JOIN listes_valeurs v ON v.id = a.nature_id ORDER BY a.entite_id, a.reference`);
  assert.equal(actions.length, 12);
  assert.ok(actions.every((a) => a.is_demo === 1 && a.nature && a.annee === a.annee_initiale && a.annee >= A && a.annee <= A + 4));
  assert.deepEqual([...new Set(actions.map((a) => a.batiment))].sort(), ['AC-B1', 'AC-B2', 'AC-B3', 'CPAS-B1', 'CPAS-B2']);
  assert.equal(actions.filter((a) => a.cout_estime === null).length, 1, 'une action à chiffrer');
  assert.ok(actions.some((a) => a.equipement === 'AC-CH-01'), 'la chaudière de démonstration');
  assert.deepEqual(actions.filter((a) => a.batiment.startsWith('AC')).map((a) => a.reference), ['PPE-0001', 'PPE-0002', 'PPE-0003', 'PPE-0004', 'PPE-0005', 'PPE-0006', 'PPE-0007', 'PPE-0008']);
  run([], `require('./src/database').initDb().then((db) => { db.prepare("UPDATE plan_pluriannuel_actions SET cout_estime = 99 WHERE reference = 'PPE-0001'").run(); require('./src/database').saveNow(); })`);
  const again = run(['--equipements']);
  assert.match(again.stdout, /0 action\(s\) du plan pluriannuel/);
  assert.equal(q("SELECT cout_estime FROM plan_pluriannuel_actions a JOIN entites e ON e.id = a.entite_id WHERE e.code = 'AC' AND reference = 'PPE-0001'")[0].cout_estime, 99, 'jamais réécrite');
  assert.equal(run(['--retirer']).status, 0);
  assert.deepEqual(q('SELECT DISTINCT etat FROM plan_pluriannuel_actions'), [{ etat: 'abandonnee' }]);
  assert.equal(run(['--equipements']).status, 0);
  assert.deepEqual(q('SELECT COUNT(*) AS n FROM plan_pluriannuel_actions WHERE etat = \'abandonnee\' OR motif_abandon IS NOT NULL'), [{ n: 0 }]);
  assert.equal(q('SELECT COUNT(*) AS n FROM plan_pluriannuel_actions')[0].n, 12, 'rien de créé en double');
});
