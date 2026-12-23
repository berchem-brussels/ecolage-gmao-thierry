/**
 * 0.36.0 (étapes 28 et 29, point 3 ; PRE-05, GES-01) : calendrier annuel des préventifs et compteur du tableau de bord.
 *   - GET /api/plans-preventifs/calendrier?annee= : une ligne par plan (bâtiment, cible, fréquence, qui, durée), douze mois ;
 *     dans chaque mois les fiches déjà créées (numéro, état, réalisée) et les échéances prévues, calculées depuis la
 *     prochaine échéance ; base « réalisation » : les échéances après la prochaine sont « estimées » ; plan suspendu ou
 *     annulé : ses fiches seulement. Charge par mois : somme des durées estimées, et nombre d'échéances sans durée.
 *   - Filtres bâtiment (ce lieu et ce qu'il contient) et corps de métier ; année de 2000 à 2100 ; service technique ;
 *     cloison ; MCP identique.
 *   - Tableau de bord : « prochaines échéances préventives » = plans actifs dont l'échéance tombe d'ici 30 jours
 *     (preventif_proche, preventif_jusqu_au) ; null si le module est éteint ; même total que la liste filtrée.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const preventif = require('../src/services/preventif');

let srv;
let admin;
let ea;
let eb;
let resp;
let gest;
let ouvrier;
let respB;
const L = {};
let corps;
let autreCorps;
let ventil;

const jourBxl = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(d);
const plusJours = (n) => { const d = new Date(`${jourBxl()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const annee = Number(jourBxl().slice(0, 4));
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.cal@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.cal@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  ouvrier = await person(srv.base, admin, 'ouv.cal@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  respB = await person(srv.base, admin, 'resp.calb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const lieu = async (body) => { const r = await resp.post('/api/lieux', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  L.site = await lieu({ nature: 'site', code: 'CL', nom_fr: 'Site', nom_nl: 'Site' });
  L.a = await lieu({ nature: 'batiment', parent_id: L.site, code: 'CL-A', nom_fr: 'Piscine', nom_nl: 'Zwembad' });
  L.aniv = await lieu({ nature: 'niveau', parent_id: L.a, code: 'CL-A-0', nom_fr: 'Rez', nom_nl: 'Gelijkvloers' });
  L.b = await lieu({ nature: 'batiment', parent_id: L.site, code: 'CL-B', nom_fr: 'Crèche', nom_nl: 'Kinderdagverblijf' });
  ventil = (await resp.get('/api/categories?niveau=nature&q=ventilation')).body.data[0];
  const corpsListe = (await resp.get('/api/listes-valeurs?liste=corps_metier&limit=50')).body.data;
  corps = corpsListe.find((v) => v.code === 'chauffage');
  autreCorps = corpsListe.find((v) => v.code !== 'chauffage');
  assert.ok(ventil && corps && autreCorps);
});
after(() => srv.stop());

const plan = async (extra) => {
  const r = await gest.post('/api/plans-preventifs', { lieu_id: L.a, titre: 'Plan', categorie_id: ventil.id, corps_metier_id: corps.id, frequence_nombre: 1,
    frequence_unite: 'mois', prochaine_echeance: plusJours(1), ...extra });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.data;
};

test('calendrier : fiches et échéances prévues par mois, estimées en base « réalisation », charge par mois', async () => {
  const anneeSuivante = annee + 1;
  const mensuel = await plan({ titre: 'Filtres de la piscine', lieu_id: L.aniv, prochaine_echeance: `${anneeSuivante}-01-15`, duree_estimee_min: 60 });
  const semestre = await plan({ titre: 'Contrôle semestriel', frequence_nombre: 6, base_calcul: 'realisation', prochaine_echeance: `${anneeSuivante}-03-10`, duree_estimee_min: 120 });
  const sansDuree = await plan({ titre: 'Sans durée', lieu_id: L.b, corps_metier_id: autreCorps.id, frequence_nombre: 1, frequence_unite: 'annee', prochaine_echeance: `${anneeSuivante}-05-20` });
  const r = await gest.get(`/api/plans-preventifs/calendrier?annee=${anneeSuivante}`);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const c = r.body.data;
  assert.equal(c.annee, anneeSuivante);
  const ligne = (id) => c.plans.find((p) => p.id === id);
  const m = ligne(mensuel.id);
  assert.equal(m.batiment_code, 'CL-A');
  assert.equal(m.mois.length, 12);
  assert.deepEqual(m.mois.map((x) => x.map((e) => e.jour)), Array.from({ length: 12 }, (_, i) => [`${anneeSuivante}-${String(i + 1).padStart(2, '0')}-15`]));
  assert.ok(m.mois.flat().every((e) => e.type === 'prevue' && e.estimee === false));
  const s = ligne(semestre.id);
  assert.deepEqual(s.mois.flat().map((e) => [e.jour, e.estimee]), [[`${anneeSuivante}-03-10`, false], [`${anneeSuivante}-09-10`, true]]);
  assert.equal(ligne(sansDuree.id).batiment_code, 'CL-B');
  assert.equal(c.charge.length, 12);
  assert.equal(c.charge[0].minutes, 60);
  assert.equal(c.charge[2].minutes, 60 + 120);
  assert.equal(c.charge[4].sans_duree, 1);
  assert.equal(c.charge[8].minutes, 60 + 120);
  const batiments = c.plans.map((p) => p.batiment_code);
  assert.deepEqual(batiments, [...batiments].sort(), 'regroupé par bâtiment');
});

test('fiches créées : numéro, état, réalisée ; plan suspendu : fiches seulement', async () => {
  const p = await plan({ titre: 'Avec fiche', frequence_unite: 'annee', prochaine_echeance: plusJours(3), duree_estimee_min: 30 });
  preventif.generer();
  const occ = getDb().prepare('SELECT * FROM preventif_occurrences WHERE plan_id = ?').get(p.id);
  await gest.put(`/api/plans-preventifs/${p.id}`, { etat: 'suspendu' });
  const anneeFiche = Number(occ.echeance.slice(0, 4));
  const c = (await gest.get(`/api/plans-preventifs/calendrier?annee=${anneeFiche}`)).body.data;
  const l = c.plans.find((x) => x.id === p.id);
  const entrees = l.mois.flat();
  assert.equal(entrees.length, 1, 'suspendu : pas de prévision');
  assert.equal(entrees[0].type, 'fiche');
  assert.equal(entrees[0].jour, occ.echeance);
  assert.equal(entrees[0].demande_id, occ.demande_id);
  assert.match(entrees[0].numero, /-DI-/);
  assert.equal(entrees[0].etat, 'qualifiee');
  assert.equal(entrees[0].realisee_le, null);
});

test('filtres, droits, cloison, année, MCP', async () => {
  const anneeSuivante = annee + 1;
  const b = (await gest.get(`/api/plans-preventifs/calendrier?annee=${anneeSuivante}&lieu_id=${L.b}`)).body.data;
  assert.ok(b.plans.length >= 1 && b.plans.every((p) => p.batiment_code === 'CL-B'));
  const a = (await gest.get(`/api/plans-preventifs/calendrier?annee=${anneeSuivante}&lieu_id=${L.a}`)).body.data;
  assert.ok(a.plans.length >= 2 && a.plans.every((p) => p.batiment_code === 'CL-A'), 'le bâtiment et ce qu’il contient');
  const k = (await gest.get(`/api/plans-preventifs/calendrier?annee=${anneeSuivante}&corps_metier_id=${autreCorps.id}`)).body.data;
  assert.ok(k.plans.length >= 1 && k.plans.every((p) => p.corps_metier_id === autreCorps.id));
  assert.equal((await gest.get('/api/plans-preventifs/calendrier?annee=1999')).status, 400);
  assert.equal((await gest.get('/api/plans-preventifs/calendrier')).status, 400, 'année obligatoire');
  assert.equal((await ouvrier.get(`/api/plans-preventifs/calendrier?annee=${annee}`)).status, 403);
  assert.equal((await respB.get(`/api/plans-preventifs/calendrier?annee=${anneeSuivante}&lieu_id=${L.a}`)).status, 403);
  const autre = (await respB.get(`/api/plans-preventifs/calendrier?annee=${anneeSuivante}`)).body.data;
  assert.ok(autre.plans.every((p) => p.entite_id === eb.id));
  const api = (await resp.get(`/api/plans-preventifs/calendrier?annee=${anneeSuivante}`)).body.data;
  assert.deepEqual((await tool(resp, 'get_calendrier_preventif', { annee: anneeSuivante })).data, api);
});

test('tableau de bord : prochaines échéances préventives d’ici 30 jours ; même total que la liste ; module éteint', async () => {
  await plan({ titre: 'Dans 10 jours', prochaine_echeance: plusJours(10) });
  await plan({ titre: 'Dans 45 jours', prochaine_echeance: plusJours(45) });
  const bord = (await gest.get('/api/demandes/tableau-bord')).body.data;
  assert.equal(bord.preventif_jusqu_au, plusJours(30));
  assert.equal(bord.jours_preventif, 30);
  const liste = await gest.get(`/api/plans-preventifs?echeance_avant=${bord.preventif_jusqu_au}&etat=actif&limit=1`);
  assert.equal(bord.preventif_proche, liste.body.pagination.total);
  assert.ok(bord.preventif_proche >= 1);
  const bordB = (await respB.get('/api/demandes/tableau-bord')).body.data;
  assert.equal(bordB.preventif_proche, 0, 'cloison');
  await admin.put('/api/modules/preventif', { actif: 0 });
  try {
    assert.equal((await gest.get('/api/demandes/tableau-bord')).body.data.preventif_proche, null);
  } finally { await admin.put('/api/modules/preventif', { actif: 1 }); }
});
