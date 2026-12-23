/**
 * 0.36.0 (étapes 28 et 29, point 5 ; PRE-04) : listes de contrôle d'une tâche préventive.
 *   - Lecture (intervenant, service ; personne d'autre) : points copiés à la génération, réponses, « non_conforme »
 *     (case « pas fait », « non conforme », mesure hors des bornes), « hors_bornes », fiche corrective liée.
 *   - Réponses de l'intervenant ou du service, tâche à faire ou en cours, par lots partiels ; le type du point décide de
 *     la réponse admise ; null efface ; journal sans le contenu ; X-Action-Id : jamais appliquée deux fois.
 *   - « Terminée » refusée tant qu'un point n'a pas de réponse (CONTROLES_INCOMPLETS), pour tous ; sans liste : rien.
 *   - Fiche corrective d'un point non conforme : signalement depuis la tâche (lieu et catégorie de la fiche préventive),
 *     description qui cite le point, le plan et la fiche ; une seule par point ; refus sur un point conforme.
 *   - Intervention (« Ma journée ») : rend la liste ; MCP identique ; cloison.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const preventif = require('../src/services/preventif');

let srv;
let admin;
let ea;
let eb;
let gest;
let ouv;
let ouv2;
let agent;
let respB;
let plan;
let tache;
let demandeId;
let ventil;

const jourBxl = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(d);
const plusJours = (n) => { const d = new Date(`${jourBxl()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const journal = (action) => getDb().prepare('SELECT entity_id, details_json FROM audit_log WHERE action = ? ORDER BY id').all(action)
  .map((x) => ({ id: x.entity_id, ...JSON.parse(x.details_json) }));

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  gest = await person(srv.base, admin, 'gest.ctl@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  ouv = await person(srv.base, admin, 'ouv.ctl@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  ouv2 = await person(srv.base, admin, 'ouv2.ctl@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.ctl@exemple.test', ea.id);
  respB = await person(srv.base, admin, 'resp.ctlb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const site = (await gest.post('/api/lieux', { nature: 'site', code: 'CT', nom_fr: 'Site', nom_nl: 'Site' })).body.data.id;
  const bat = (await gest.post('/api/lieux', { nature: 'batiment', parent_id: site, code: 'CT-A', nom_fr: 'Salle de sport', nom_nl: 'Sporthal' })).body.data.id;
  ventil = (await gest.get('/api/categories?niveau=nature&q=ventilation')).body.data[0];
  const corps = (await gest.get('/api/listes-valeurs?liste=corps_metier&q=chauffage')).body.data[0];
  const r = await gest.post('/api/plans-preventifs', { lieu_id: bat, titre: 'Contrôle de la ventilation', categorie_id: ventil.id, corps_metier_id: corps.id,
    frequence_nombre: 1, frequence_unite: 'annee', prochaine_echeance: plusJours(2), points: [
      { libelle: 'Filtres remplacés', type: 'case' },
      { libelle: 'Débit d’air', type: 'mesure', unite: 'm³/h', valeur_min: 400, valeur_max: 600 },
      { libelle: 'Courroie', type: 'conformite' },
    ] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  plan = r.body.data;
  preventif.generer();
  const o = getDb().prepare('SELECT * FROM preventif_occurrences WHERE plan_id = ?').get(plan.id);
  demandeId = o.demande_id;
  tache = o.tache_id;
  assert.equal((await gest.put(`/api/taches/${tache}/affectation`, { ouvriers: [ouv.id], date_prevue: jourBxl() })).status, 200);
});
after(() => srv.stop());

test('lecture : points copiés, sans réponse ; intervenant et service ; personne d’autre ; cloison', async () => {
  const r = await ouv.get(`/api/taches/${tache}/controles`);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.data.points.map((p) => [p.ordre, p.libelle, p.type, p.unite, p.valeur_min, p.valeur_max, p.repondu, p.non_conforme]), [
    [1, 'Filtres remplacés', 'case', null, null, null, false, false],
    [2, 'Débit d’air', 'mesure', 'm³/h', 400, 600, false, false],
    [3, 'Courroie', 'conformite', null, null, null, false, false],
  ]);
  assert.deepEqual([r.body.data.total, r.body.data.repondus, r.body.data.complete], [3, 0, false]);
  assert.equal((await gest.get(`/api/taches/${tache}/controles`)).status, 200);
  assert.equal((await ouv2.get(`/api/taches/${tache}/controles`)).status, 404, 'pas son intervention');
  assert.equal((await agent.get(`/api/taches/${tache}/controles`)).status, 403);
  assert.equal((await respB.get(`/api/taches/${tache}/controles`)).status, 403);
  const i = await ouv.get(`/api/taches/${tache}/intervention`);
  assert.equal(i.body.data.tache.controles.total, 3, '« Ma journée » rend la liste');
});

test('réponses : lot partiel, type du point, hors bornes, effacement, journal sans contenu, jamais deux fois', async () => {
  const code = async (body) => { const r = await ouv.put(`/api/taches/${tache}/controles`, body); return [r.status, r.body.code]; };
  assert.deepEqual(await code({ reponses: [{ ordre: 9, coche: 1 }] }), [409, 'CONTROLE_INCONNU']);
  assert.deepEqual(await code({ reponses: [{ ordre: 1, valeur: 3 }] }), [409, 'CONTROLE_REPONSE']);
  assert.deepEqual(await code({ reponses: [{ ordre: 2, conforme: 1 }] }), [409, 'CONTROLE_REPONSE']);
  assert.deepEqual(await code({ reponses: [{ ordre: 3, coche: 1 }] }), [409, 'CONTROLE_REPONSE']);
  assert.equal((await code({ reponses: [] }))[0], 400);
  const id = randomUUID();
  const r = await ouv.put(`/api/taches/${tache}/controles`, { reponses: [{ ordre: 1, coche: 1 }, { ordre: 2, valeur: 350, commentaire: 'Grille encrassée' }] },
    { headers: { 'X-Action-Id': id } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const p = r.body.data.points;
  assert.deepEqual([p[0].coche, p[0].repondu, p[0].non_conforme], [1, true, false]);
  assert.deepEqual([p[1].valeur, p[1].hors_bornes, p[1].non_conforme, p[1].commentaire], [350, true, true, 'Grille encrassée']);
  assert.equal(p[1].repondu_par, ouv.id);
  assert.deepEqual([r.body.data.repondus, r.body.data.complete, r.body.data.non_conformes], [2, false, 1]);
  const j = journal('tache.controles').pop();
  assert.deepEqual(j, { id: tache, numero: getDb().prepare('SELECT numero FROM demandes WHERE id = ?').get(demandeId).numero, ordres: [1, 2], repondus: 2, non_conformes: 1 });
  assert.ok(!JSON.stringify(j).includes('Grille'), 'le commentaire ne va pas au journal');
  const n = journal('tache.controles').length;
  const rejoue = await ouv.put(`/api/taches/${tache}/controles`, { reponses: [{ ordre: 1, coche: 1 }, { ordre: 2, valeur: 350, commentaire: 'Grille encrassée' }] },
    { headers: { 'X-Action-Id': id } });
  assert.equal(rejoue.headers.get('x-action-rejouee'), '1');
  assert.equal(journal('tache.controles').length, n, 'rejouée, pas refaite');
  const efface = await ouv.put(`/api/taches/${tache}/controles`, { reponses: [{ ordre: 1, coche: null }] });
  assert.equal(efface.body.data.points[0].repondu, false);
  assert.equal(efface.body.data.points[0].repondu_par, null);
  await ouv.put(`/api/taches/${tache}/controles`, { reponses: [{ ordre: 1, coche: 0 }] });
  assert.equal((await ouv.get(`/api/taches/${tache}/controles`)).body.data.points[0].non_conforme, true, 'case « pas fait »');
  assert.equal((await ouv2.put(`/api/taches/${tache}/controles`, { reponses: [{ ordre: 3, conforme: 1 }] })).status, 404);
  assert.equal((await respB.put(`/api/taches/${tache}/controles`, { reponses: [{ ordre: 3, conforme: 1 }] })).status, 403);
});

test('fiche corrective : point non conforme seulement, une fois, liée ; description qui cite le point', async () => {
  assert.deepEqual([(await ouv.post(`/api/taches/${tache}/controles/3/corrective`, {})).body.code], ['CONTROLE_CONFORME'], 'sans réponse');
  const r = await ouv.post(`/api/taches/${tache}/controles/2/corrective`, {});
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.match(r.body.data.numero, /-DI-/);
  const d = getDb().prepare('SELECT * FROM demandes WHERE id = ?').get(r.body.data.id);
  assert.equal(d.origine_tache_id, tache);
  assert.equal(d.categorie_id, ventil.id);
  assert.equal(d.lieu_id, getDb().prepare('SELECT lieu_id FROM demandes WHERE id = ?').get(demandeId).lieu_id);
  assert.match(d.description, /Débit d’air/);
  assert.match(d.description, new RegExp(plan.reference));
  assert.match(d.description, /350 m³\/h/);
  assert.match(d.description, /Grille encrassée/);
  const l = (await ouv.get(`/api/taches/${tache}/controles`)).body.data.points[1];
  assert.deepEqual([l.demande_corrective_id, l.demande_corrective_numero], [d.id, d.numero]);
  assert.equal((await ouv.post(`/api/taches/${tache}/controles/2/corrective`, {})).body.code, 'CONTROLE_CORRECTIVE_EXISTE');
  assert.equal((await ouv.post(`/api/taches/${tache}/controles/9/corrective`, {})).body.code, 'CONTROLE_INCONNU');
  assert.equal((await respB.post(`/api/taches/${tache}/controles/1/corrective`, {})).status, 403);
});

test('« Terminée » refusée tant qu’un point n’a pas de réponse ; puis acceptée ; liste figée ensuite', async () => {
  assert.equal((await ouv.post(`/api/taches/${tache}/etat`, { etat: 'en_cours' })).status, 200);
  const r = await ouv.post(`/api/taches/${tache}/etat`, { etat: 'terminee' });
  assert.deepEqual([r.status, r.body.code], [409, 'CONTROLES_INCOMPLETS']);
  assert.equal((await gest.post(`/api/taches/${tache}/etat`, { etat: 'terminee' })).body.code, 'CONTROLES_INCOMPLETS', 'pour le service aussi');
  assert.equal((await ouv.put(`/api/taches/${tache}/controles`, { reponses: [{ ordre: 3, conforme: 1 }] })).status, 200);
  const f = await ouv.post(`/api/taches/${tache}/etat`, { etat: 'terminee' });
  assert.equal(f.status, 200, JSON.stringify(f.body));
  assert.equal((await ouv.put(`/api/taches/${tache}/controles`, { reponses: [{ ordre: 3, conforme: 0 }] })).body.code, 'TACHE_FERMEE');
});

test('tâche sans liste : « Terminée » comme avant ; MCP identique', async () => {
  const lieu = getDb().prepare('SELECT lieu_id FROM demandes WHERE id = ?').get(demandeId).lieu_id;
  const d = (await gest.post('/api/demandes', { lieu_id: lieu, categorie_id: ventil.id, description: 'Fenêtre qui ne ferme plus correctement.' })).body.data;
  const q = await gest.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: ventil.id, lieu_id: lieu, priorite: 'P3' });
  assert.equal(q.status, 200, JSON.stringify(q.body));
  const t = (await gest.post(`/api/demandes/${d.id}/taches`, { titre: 'Régler la fenêtre' })).body.data;
  assert.deepEqual((await gest.get(`/api/taches/${t.id}/controles`)).body.data, { points: [], total: 0, repondus: 0, non_conformes: 0, complete: true });
  assert.equal((await gest.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' })).status, 200);
  const fin = await gest.post(`/api/taches/${t.id}/etat`, { etat: 'terminee' });
  assert.equal(fin.status, 200, JSON.stringify(fin.body));
  const api = (await gest.get(`/api/taches/${tache}/controles`)).body.data;
  assert.deepEqual((await tool(gest, 'get_controles_tache', { id: tache })).data, api);
  assert.equal((await tool(respB, 'get_controles_tache', { id: tache })).code, 'FORBIDDEN');
});
