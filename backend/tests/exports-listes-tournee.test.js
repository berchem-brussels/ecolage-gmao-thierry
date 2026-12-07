/**
 * Exports des autres listes (IMP-03, M-16) et tournée par bâtiment (PLA-08, M-09) ; version 0.26.0, étape 21 B, point 2.
 * Exports : dix listes, deux formats, mêmes droits, même cloison et mêmes filtres que la liste, motif des absences pour qui
 * gère seulement, journal sans contenu. Tournée : bâtiment de chaque tâche non planifiée, enchaînement des heures,
 * contrôles, refus tâche par tâche, conflits rendus, cloison, journal de chaque affectation, MCP en deux appels.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const { AppError } = require('../src/envelope');

const LUNDI = '2099-06-08';
let srv;
let admin;
let ea;
let eb;
let gest;
let resp;
let gestB;
let chef;
let agent;
let o1;
let o2;
let site;
let batiment;
let local;
let siteSeul;
let siteB;
let categorie;
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));

async function telecharger(c, url) {
  const res = await fetch(srv.base + url, { headers: { Cookie: c.cookie } });
  return { status: res.status, headers: res.headers, buffer: Buffer.from(await res.arrayBuffer()) };
}
const lignesCsv = (buf) => buf.toString('utf8').replace(/^﻿/, '').split('\r\n').filter(Boolean);
async function feuille(buf) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf);
  const rows = [];
  wb.worksheets[0].eachRow((r) => rows.push(r.values.slice(1).map((v) => (v === null || v === undefined ? '' : String(v)))));
  return rows;
}
/** Demande qualifiée avec ses tâches (titre, durée) sur un lieu : rend les tâches créées. */
async function demandeAvecTaches(lieuId, taches, { c = gest, cat = categorie } = {}) {
  const d = (await c.post('/api/demandes', { lieu_id: lieuId, categorie_id: cat.id, description: 'Plusieurs travaux à prévoir.' })).body.data;
  const q = await c.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: cat.id, lieu_id: lieuId, priorite: 'P3', motif_priorite: 'Essai' });
  assert.equal(q.status, 200, JSON.stringify(q.body));
  const out = [];
  for (const [titre, duree] of taches) {
    const r = await c.post(`/api/demandes/${d.id}/taches`, { titre, ...(duree ? { duree_estimee_min: duree } : {}) });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    out.push(r.body.data);
  }
  return out;
}
async function cree(c, url, body) {
  const r = await c.post(url, body);
  assert.equal(r.status, 201, `${url} : ${JSON.stringify(r.body)}`);
  return r.body.data.id;
}
const affectation = (id) => getDb().prepare(`SELECT date_prevue, heure_debut, equipe_id,
  (SELECT group_concat(user_id) FROM tache_ouvriers WHERE tache_id = t.id) AS ouvriers FROM demande_taches t WHERE id = ?`).get(id);

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  gest = await person(srv.base, admin, 'gest.tr@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  resp = await person(srv.base, admin, 'resp.tr@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gestB = await person(srv.base, admin, 'gestb.tr@exemple.test', eb.id, [[eb.id, 'gestionnaire']]);
  chef = await person(srv.base, admin, 'chef.tr@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  agent = await person(srv.base, admin, 'agent.tr@exemple.test', ea.id);
  o1 = await person(srv.base, admin, 'o1.tr@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.tr@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  site = await cree(gest, '/api/lieux', { nature: 'site', code: 'TR', nom_fr: 'Site des Alcyons', nom_nl: 'Site Alcyons' });
  batiment = await cree(gest, '/api/lieux', { nature: 'batiment', parent_id: site, code: 'TR-1', nom_fr: 'École 1', nom_nl: 'School 1' });
  local = await cree(gest, '/api/lieux', { nature: 'local', parent_id: batiment, code: 'TR-121', nom_fr: 'Classe 21', nom_nl: 'Klas 21', type_id: (await gest.get('/api/listes-valeurs?liste=type_lieu')).body.data[0].id });
  siteSeul = await cree(gest, '/api/lieux', { nature: 'site', code: 'PK', nom_fr: 'Parc', nom_nl: 'Park' });
  siteB = await cree(gestB, '/api/lieux', { nature: 'site', code: 'TRB', nom_fr: 'Site B', nom_nl: 'Site B' });
  categorie = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  assert.equal((await resp.post('/api/equipes', { code: 'BAT', nom_fr: 'Bâtiment', nom_nl: 'Gebouw', chef_id: chef.id, membres: [o1.id, chef.id] })).status, 201);
  assert.equal((await gest.post('/api/indisponibilites', { user_id: o2.id, du: LUNDI, au: LUNDI, motif: 'formation' })).status, 201);
  assert.equal((await resp.post('/api/prestataires', { nom: 'Électricité Dupont', langue: 'fr', courriel: 'contact@dupont.test' })).status, 201);
});
after(() => srv.stop());

test('exports : dix listes, chaque format, colonnes et lignes de la liste, nom de fichier', async () => {
  const datee = (await demandeAvecTaches(local, [['Peindre le mur', 60]]))[0];
  assert.equal((await gest.put(`/api/taches/${datee.id}/affectation`, { ouvriers: [o1.id], date_prevue: LUNDI, heure_debut: '08:00' })).status, 200);
  const cas = [
    { url: '/api/lieux/export', qui: gest, fichier: 'patrimoine-AA', titres: 11, lignes: 4 },
    { url: '/api/equipes/export', qui: gest, fichier: 'equipes-AA', titres: 5, lignes: 1 },
    { url: '/api/ouvriers/export', qui: gest, fichier: 'ouvriers-AA', titres: 5, lignes: 3 },
    { url: '/api/prestataires/export', qui: gest, fichier: 'prestataires-AA', titres: 11, lignes: 1 },
    { url: '/api/indisponibilites/export', qui: gest, fichier: 'absences-AA', titres: 5, lignes: 1 },
    { url: `/api/planning/export?du=${LUNDI}&au=${LUNDI}`, qui: gest, fichier: 'planning-AA', titres: 11, lignes: 1 },
    { url: '/api/categories/export?niveau=domaine', qui: agent, fichier: 'categories-AA', titres: 8 },
    { url: '/api/users/export?entite_id=' + eb.id, qui: admin, fichier: 'utilisateurs', titres: 10, lignes: 1 },
    { url: '/api/services/export', qui: admin, fichier: 'services', titres: 7, lignes: 0 },
    { url: '/api/audit/export?action=lieu.create', qui: admin, fichier: 'journal', titres: 7, lignes: 5 },
  ];
  for (const c of cas) {
    for (const format of ['csv', 'xlsx']) {
      const r = await telecharger(c.qui, `${c.url}${c.url.includes('?') ? '&' : '?'}format=${format}`);
      assert.equal(r.status, 200, `${c.url} en ${format} : ${r.buffer.toString('utf8').slice(0, 200)}`);
      assert.match(r.headers.get('content-disposition'), new RegExp(`filename="${c.fichier}(-[A-Z]{2})?-\\d{4}-\\d{2}-\\d{2}\\.${format}"`), c.url);
      const rows = format === 'csv' ? lignesCsv(r.buffer).map((l) => l.split(';')) : await feuille(r.buffer);
      assert.equal(rows[0].length, c.titres, `${c.url} en ${format} : colonnes ${rows[0]}`);
      if (c.lignes !== undefined) assert.equal(rows.length, c.lignes + 1, `${c.url} en ${format} : lignes`);
      assert.equal(r.headers.get('x-export-lignes'), String(rows.length - 1));
    }
  }
  // Contenus : chemin du lieu, ouvrier et équipe du planning.
  const lieux = lignesCsv((await telecharger(gest, '/api/lieux/export?format=csv')).buffer);
  assert.ok(lieux.some((l) => l.startsWith('TR-121;Classe 21;Local;TR · Site des Alcyons › TR-1 · École 1;')), lieux.join('\n'));
  const planning = lignesCsv((await telecharger(gest, `/api/planning/export?format=csv&du=${LUNDI}&au=${LUNDI}`)).buffer);
  assert.equal(planning[0], 'Date;Heure;Durée (min);Demande;Tâche;État;Priorité;Lieu;Équipe;Ouvriers;Corps de métier');
  assert.match(planning[1], /^08\/06\/2099;08:00;60;AA-.*;Peindre le mur;À faire;P3;TR-121 · Classe 21;;/);
});

test('exports : filtres de la liste, cloison, néerlandais', async () => {
  const batiments = lignesCsv((await telecharger(gest, '/api/lieux/export?format=csv&nature=batiment')).buffer);
  assert.equal(batiments.length, 2);
  assert.match(batiments[1], /^TR-1;/);
  const deB = lignesCsv((await telecharger(gestB, '/api/lieux/export?format=csv')).buffer);
  assert.equal(deB.length, 2, 'BB ne voit que son lieu');
  assert.match(deB[1], /^TRB;/);
  getDb().prepare("UPDATE users SET preferred_lang = 'nl' WHERE id = ?").run(gestB.id);
  const nl = lignesCsv((await telecharger(gestB, '/api/lieux/export?format=csv')).buffer);
  assert.match(nl[0], /^Code;Naam;Aard;In;/);
  assert.match(nl[1], /;Site;/);
});

test('exports : droits de la liste (agent, chef d’équipe, administrateur)', async () => {
  for (const url of ['/api/equipes/export', '/api/ouvriers/export', '/api/prestataires/export', '/api/indisponibilites/export', '/api/planning/export']) {
    assert.equal((await telecharger(agent, `${url}?format=csv`)).status, 403, url);
  }
  assert.equal((await telecharger(gest, '/api/users/export?format=csv')).status, 403, 'utilisateurs : administrateur');
  assert.equal((await telecharger(gest, '/api/audit/export?format=csv')).status, 403, 'journal : administrateur');
  assert.equal((await telecharger(gest, '/api/services/export?format=csv')).status, 403, 'services : administrateur');
  assert.equal((await gest.get('/api/equipes/export?format=csv&limit=10')).status, 400, 'pas de pagination');
  assert.equal((await gest.get('/api/equipes/export')).status, 400, 'format obligatoire');
});

test('exports : le motif d’une absence pour qui gère, jamais pour le chef d’équipe', async () => {
  const g = lignesCsv((await telecharger(gest, '/api/indisponibilites/export?format=csv')).buffer);
  assert.equal(g[0], 'Personne;Du;Au;Période;Motif');
  assert.match(g[1], /;08\/06\/2099;08\/06\/2099;Journée entière;Formation$/);
  const c = lignesCsv((await telecharger(chef, '/api/indisponibilites/export?format=csv')).buffer);
  assert.equal(c[0], 'Personne;Du;Au;Période');
  assert.ok(!/Formation/.test(c.join('\n')));
});

test('exports : journal export.liste sans contenu', async () => {
  await telecharger(gest, '/api/prestataires/export?format=xlsx');
  const l = getDb().prepare("SELECT details_json, entite_id FROM audit_log WHERE action = 'export.liste' ORDER BY id DESC LIMIT 1").get();
  assert.deepEqual(JSON.parse(l.details_json), { liste: 'prestataires', format: 'xlsx', lignes: 1 });
  assert.equal(l.entite_id, ea.id);
  assert.ok(!/Dupont/.test(getDb().prepare("SELECT group_concat(details_json) AS t FROM audit_log WHERE action = 'export.liste'").get().t));
});

test('planning : chaque tâche non planifiée porte son bâtiment (bâtiment parent, à défaut le site, sinon rien)', async () => {
  await demandeAvecTaches(local, [['Contrôler les radiateurs', 30]]);
  await demandeAvecTaches(siteSeul, [['Tailler la haie', 120]]);
  const p = (await gest.get(`/api/planning?du=${LUNDI}&au=${LUNDI}`)).body.data;
  const radiateurs = p.non_planifiees.find((t) => t.titre === 'Contrôler les radiateurs');
  assert.deepEqual(radiateurs.batiment, { id: batiment, code: 'TR-1', nom_fr: 'École 1', nom_nl: 'School 1' });
  assert.equal(p.non_planifiees.find((t) => t.titre === 'Tailler la haie').batiment.id, siteSeul);
});

test('tournée : les tâches du bâtiment à un ouvrier, heures enchaînées par la durée, journal de chaque affectation', async () => {
  // Remet à zéro les tâches non planifiées de l'école pour un essai lisible.
  getDb().prepare("UPDATE demande_taches SET etat = 'annulee' WHERE date_prevue IS NULL AND entite_id = ?").run(ea.id);
  const [a, b, c] = await demandeAvecTaches(local, [['Changer le néon', 60], ['Vérifier la prise', null], ['Fixer la porte', 30]]);
  const avant = getDb().prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'tache.affecter'").get().n;
  const r = await gest.post('/api/planning/tournee', { batiment_id: batiment, ouvrier_id: o1.id, date_prevue: LUNDI, heure_debut: '08:00' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.reussies, 3);
  assert.deepEqual(r.body.data.resultats.map((x) => [x.titre, x.heure_debut]), [['Changer le néon', '08:00'], ['Vérifier la prise', '09:00'], ['Fixer la porte', '09:00']]);
  for (const t of [a, b, c]) assert.equal(affectation(t.id).ouvriers, String(o1.id));
  assert.equal(affectation(c.id).date_prevue, LUNDI);
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'tache.affecter'").get().n, avant + 3);
  // Plus rien à planifier dans ce bâtiment.
  assert.equal((await gest.post('/api/planning/tournee', { batiment_id: batiment, ouvrier_id: o1.id, date_prevue: LUNDI })).body.code, 'TOURNEE_VIDE');
});

test('tournée : tâches choisies dans l’ordre donné, sans heure ; conflits de l’ouvrier rendus (absent ce jour-là)', async () => {
  const [a, b] = await demandeAvecTaches(local, [['Réparer le store', 45], ['Remplacer la poignée', 15]]);
  const r = await gest.post('/api/planning/tournee', { batiment_id: batiment, ouvrier_id: o2.id, date_prevue: LUNDI, tache_ids: [b.id, a.id] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.data.resultats.map((x) => [x.tache_id, x.heure_debut]), [[b.id, null], [a.id, null]]);
  assert.deepEqual(r.body.data.conflits.map((x) => [x.ouvrier_id, x.conflits]), [[o2.id, ['absent']]], 'jamais bloquant');
  assert.equal(affectation(a.id).heure_debut, null);
});

test('tournée : une tâche refusée n’arrête pas les autres', async () => {
  const [a, b] = await demandeAvecTaches(local, [['Déboucher l’évier', 30], ['Changer le joint', 30]]);
  const taches = require('../src/services/taches');
  const original = taches.affecter;
  taches.affecter = (user, id, ...reste) => {
    if (id === a.id) throw new AppError(409, 'TACHE_FERMEE', { etat: 'terminee' });
    return original(user, id, ...reste);
  };
  try {
    const r = await gest.post('/api/planning/tournee', { batiment_id: batiment, ouvrier_id: o1.id, date_prevue: LUNDI, heure_debut: '13:00' });
    assert.equal(r.status, 200);
    const [ra, rb] = r.body.data.resultats;
    assert.equal(ra.ok, 0);
    assert.equal(ra.code, 'TACHE_FERMEE');
    assert.ok(ra.message.length > 10);
    assert.deepEqual([rb.ok, rb.heure_debut], [1, '13:00'], 'la tâche refusée ne décale pas la suivante');
    assert.equal(r.body.data.reussies, 1);
    assert.equal(affectation(a.id).date_prevue, null);
  } finally {
    taches.affecter = original;
  }
  getDb().prepare("UPDATE demande_taches SET etat = 'annulee' WHERE id IN (?, ?)").run(a.id, b.id);
});

test('tournée : contrôles (droits, ouvrier, date passée, tâche hors bâtiment) et cloison', async () => {
  const [a] = await demandeAvecTaches(local, [['Graisser les charnières', 15]]);
  const [h] = await demandeAvecTaches(siteSeul, [['Ramasser les feuilles', 60]]);
  const corps = { batiment_id: batiment, ouvrier_id: o1.id, date_prevue: LUNDI };
  assert.equal((await agent.post('/api/planning/tournee', corps)).status, 403);
  assert.equal((await chef.post('/api/planning/tournee', corps)).status, 403, 'chef d’équipe : répartition tâche par tâche');
  assert.equal((await gest.post('/api/planning/tournee', { ...corps, ouvrier_id: agent.id })).body.code, 'OUVRIER_INVALIDE');
  assert.equal((await gest.post('/api/planning/tournee', { ...corps, date_prevue: '2020-01-06' })).body.code, 'DATE_PASSEE');
  assert.equal((await gest.post('/api/planning/tournee', { ...corps, tache_ids: [h.id] })).body.code, 'TACHE_HORS_TOURNEE');
  assert.equal((await gest.post('/api/planning/tournee', { ...corps, tache_ids: [a.id, a.id] })).status, 400);
  // Cloison : le gestionnaire de BB ne planifie pas un bâtiment ni une tâche de AA, et n'apprend rien de plus.
  const oB = await person(srv.base, admin, 'ob.tr@exemple.test', eb.id, [[eb.id, 'ouvrier']]);
  const rB = await gestB.post('/api/planning/tournee', { batiment_id: batiment, ouvrier_id: oB.id, date_prevue: LUNDI, tache_ids: [a.id] });
  assert.equal(rB.body.code, 'TOURNEE_VIDE');
  assert.equal((await gestB.post('/api/planning/tournee', { batiment_id: siteB, ouvrier_id: o1.id, date_prevue: LUNDI })).body.code, 'OUVRIER_INVALIDE');
  assert.equal(affectation(a.id).date_prevue, null);
});

test('tournée par le MCP : prepare décrit, confirm exécute', async () => {
  getDb().prepare("UPDATE demande_taches SET etat = 'annulee' WHERE date_prevue IS NULL AND entite_id = ?").run(ea.id);
  const [a] = await demandeAvecTaches(local, [['Nettoyer la gouttière', 90]]);
  const p = await tool(gest, 'prepare_planifier_tournee', { batiment_id: batiment, ouvrier_id: o1.id, date_prevue: LUNDI, heure_debut: '10:00' });
  assert.equal(p.data.batiment.code, 'TR-1');
  assert.deepEqual(p.data.taches.map((t) => t.tache_id), [a.id]);
  assert.match(p.data.ouvrier, /\S+ \S+/);
  assert.equal(affectation(a.id).date_prevue, null, 'prepare n’écrit rien');
  const c = await tool(gest, 'confirm_planifier_tournee', { confirmation_token: p.data.confirmation_token });
  assert.equal(c.data.reussies, 1, JSON.stringify(c));
  assert.deepEqual([affectation(a.id).date_prevue, affectation(a.id).heure_debut], [LUNDI, '10:00']);
  assert.equal(getDb().prepare("SELECT channel FROM audit_log WHERE action = 'tache.affecter' AND entity_id = ? ORDER BY id DESC LIMIT 1").get(a.id).channel, 'mcp');
  assert.equal((await tool(agent, 'prepare_planifier_tournee', { batiment_id: batiment, ouvrier_id: o1.id, date_prevue: LUNDI })).code, 'FORBIDDEN');
});
