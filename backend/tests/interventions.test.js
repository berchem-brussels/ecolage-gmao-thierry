/**
 * Interventions de l'ouvrier et du chef d'équipe (0.22.0, étape 18, point 1 ; OUV-01, OUV-02, OUV-03, E-55, DV-209) :
 * GET /api/taches (jour, à venir, en retard, toutes), fiche d'intervention limitée, démarrer et terminer ses tâches,
 * chef d'équipe qui agit pour ses ouvriers (« pour » au journal), pièces jointes du demandeur, cloison, MCP.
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
let chef;
let o1;
let o2;
let o3;
let oB;
let agent;
let lieu;
let eclairage;
let equipe;
const t = {};
const d = {};

const jour = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + n * 86400000));
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const ids = (r) => r.body.data.map((x) => x.id);
const journal = (tacheId) => getDb().prepare("SELECT user_id, details_json FROM audit_log WHERE action = 'tache.etat' AND entity_id = ? ORDER BY id").all(tacheId)
  .map((x) => ({ user_id: x.user_id, ...JSON.parse(x.details_json) }));

async function deposerAvecPhoto(c) {
  const body = new FormData();
  body.append('fichier', new Blob([jpeg()], { type: 'image/jpeg' }), 'photo.jpg');
  const r = await fetch(`${srv.base}/api/demandes/brouillon/pieces`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body });
  assert.equal(r.status, 201);
  const dem = await c.post('/api/demandes', { lieu_id: lieu, categorie_id: eclairage.id, description: 'Le néon du couloir clignote près de la salle 12.' });
  assert.equal(dem.status, 201, JSON.stringify(dem.body));
  return dem.body.data;
}

async function qualifiee(c = agent) {
  const x = (await c.post('/api/demandes', { lieu_id: lieu, categorie_id: eclairage.id, description: 'La lampe du bureau ne s’allume plus.' })).body.data;
  assert.equal((await resp.post(`/api/demandes/${x.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: lieu, priorite: 'P2', motif_priorite: 'Essai', consignes: 'Couper le courant.' })).status, 200);
  return x;
}

async function tache(demande, titre, affectation) {
  const r = await resp.post(`/api/demandes/${demande.id}/taches`, { titre });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  if (affectation) assert.equal((await resp.put(`/api/taches/${r.body.data.id}/affectation`, affectation)).status, 200);
  return r.body.data;
}

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.int@exemple.test', ea.id, [[ea.id, 'responsable']]);
  chef = await person(srv.base, admin, 'chef.int@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  o1 = await person(srv.base, admin, 'o1.int@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.int@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o3 = await person(srv.base, admin, 'o3.int@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  oB = await person(srv.base, admin, 'ob.int@exemple.test', eb.id, [[eb.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.int@exemple.test', ea.id);
  lieu = (await resp.post('/api/lieux', { nature: 'site', code: 'IN', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  const e = await resp.post('/api/equipes', { code: 'ELEC', nom_fr: 'Électriciens', nom_nl: 'Elektriciens', chef_id: chef.id, membres: [o1.id, o2.id] });
  assert.equal(e.status, 201, JSON.stringify(e.body));
  equipe = e.body.data;
  d.photo = await deposerAvecPhoto(agent);
  assert.equal((await resp.post(`/api/demandes/${d.photo.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: lieu, priorite: 'P2', motif_priorite: 'Essai', consignes: 'Couper le courant.' })).status, 200);
  t.o1 = await tache(d.photo, 'Remplacer le néon', { ouvriers: [o1.id], date_prevue: jour(0), heure_debut: '10:00' });
  d.b = await qualifiee();
  t.equipe = await tache(d.b, 'Contrôler le tableau', { equipe_id: equipe.id, date_prevue: jour(0), heure_debut: '08:00' });
  t.o3 = await tache(d.b, 'Tâche d’un autre', { ouvriers: [o3.id], date_prevue: jour(0) });
  d.c = await qualifiee();
  t.avenir = await tache(d.c, 'Peindre le couloir', { ouvriers: [o1.id], date_prevue: jour(3) });
  t.sansDate = await tache(d.c, 'Ranger le dépôt', { ouvriers: [o1.id] });
  t.retard = await tache(d.c, 'Changer la serrure', { ouvriers: [o1.id], date_prevue: jour(0) });
  getDb().prepare('UPDATE demande_taches SET date_prevue = ? WHERE id = ?').run(jour(-2), t.retard.id);
  const aq = (await agent.post('/api/demandes', { lieu_id: lieu, categorie_id: eclairage.id, description: 'Prise arrachée dans la cuisine.' })).body.data;
  d.aq = aq;
  t.aq = await tache(aq, 'Remettre la prise', { ouvriers: [o1.id], date_prevue: jour(0) });
});
after(() => srv.stop());

test('ouvrier : « jour » donne ses tâches du jour, directes et de son équipe, par heure prévue ; pas celles des autres', async () => {
  const r = await o1.get('/api/taches?vue=jour');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(ids(r).filter((x) => [t.o1.id, t.equipe.id, t.o3.id].includes(x)), [t.equipe.id, t.o1.id], '08:00 avant 10:00 ; pas la tâche d’o3');
  assert.equal(r.body.meta.jour, jour(0));
  const ligne = r.body.data.find((x) => x.id === t.o1.id);
  assert.equal(ligne.demande_numero, d.photo.numero);
  assert.equal(ligne.priorite, 'P2');
  assert.equal(ligne.lieu_chemin.at(-1).nom_fr, 'Maison communale');
  assert.equal(ligne.a_moi, 1);
  assert.deepEqual(ligne.actions, ['en_cours', 'terminee']);
  assert.ok(!('consignes' in ligne) && !('description' in ligne), 'la liste reste courte');
  const aq = r.body.data.find((x) => x.id === t.aq.id);
  assert.deepEqual(aq.actions, [], 'demande « À qualifier » : rien à faire encore');
});

test('ouvrier : « à venir » (datées plus tard, puis sans date) et « en retard »', async () => {
  assert.deepEqual(ids(await o1.get('/api/taches?vue=a_venir')), [t.avenir.id, t.sansDate.id]);
  assert.deepEqual(ids(await o1.get('/api/taches?vue=en_retard')), [t.retard.id]);
  assert.equal((await o1.get('/api/taches?vue=demain')).status, 400);
});

test('chef d’équipe : les tâches de ses ouvriers et de son équipe ; filtre par ouvrier de son équipe seulement', async () => {
  const r = await chef.get('/api/taches?vue=jour');
  assert.equal(r.status, 200);
  assert.ok(ids(r).includes(t.o1.id) && ids(r).includes(t.equipe.id));
  assert.ok(!ids(r).includes(t.o3.id), 'o3 n’est pas de son équipe');
  assert.equal(r.body.data.find((x) => x.id === t.o1.id).a_moi, 0);
  assert.deepEqual(r.body.data.find((x) => x.id === t.o1.id).actions, ['en_cours', 'terminee']);
  const f = await chef.get(`/api/taches?vue=a_venir&ouvrier_id=${o1.id}`);
  assert.deepEqual(ids(f), [t.avenir.id, t.sansDate.id]);
  assert.equal((await chef.get(`/api/taches?ouvrier_id=${o3.id}`)).status, 404);
  assert.equal((await o1.get(`/api/taches?ouvrier_id=${o2.id}`)).status, 404, 'un ouvrier ne voit pas un collègue');
});

test('service technique : toute l’entité ; un agent sans rôle d’intervention : 403 ; l’autre entité : rien', async () => {
  const r = await resp.get('/api/taches?vue=jour');
  assert.ok([t.o1.id, t.equipe.id, t.o3.id].every((x) => ids(r).includes(x)));
  assert.deepEqual(r.body.data.find((x) => x.id === t.o1.id).actions.sort(), ['annulee', 'en_cours', 'terminee']);
  assert.equal((await agent.get('/api/taches')).status, 403);
  const b = await oB.get('/api/taches?vue=toutes');
  assert.equal(b.status, 200);
  assert.equal(b.body.data.length, 0);
});

test('fiche d’intervention : ce qu’il faut pour travailler, rien de plus ; 404 pour la tâche d’un autre, 403 hors entité', async () => {
  const r = await o1.get(`/api/taches/${t.o1.id}/intervention`);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const { tache: ta, demande: de } = r.body.data;
  assert.equal(ta.titre, 'Remplacer le néon');
  assert.equal(de.numero, d.photo.numero);
  assert.equal(de.description, 'Le néon du couloir clignote près de la salle 12.');
  assert.equal(de.consignes, 'Couper le courant.');
  assert.equal(de.demandeur.email, 'agent.int@exemple.test', 'contact du demandeur en un appui (OUV-02)');
  assert.equal(de.pieces.length, 1);
  assert.equal(de.lieu_chemin.at(-1).code, 'IN');
  for (const k of ['fil', 'messages', 'motif_priorite', 'taches', 'transitions', 'historique']) assert.ok(!(k in de), k);
  assert.equal((await chef.get(`/api/taches/${t.o1.id}/intervention`)).status, 200, 'le chef de l’ouvrier');
  assert.equal((await o1.get(`/api/taches/${t.o3.id}/intervention`)).status, 404);
  assert.equal((await chef.get(`/api/taches/${t.o3.id}/intervention`)).status, 404);
  assert.equal((await agent.get(`/api/taches/${t.o1.id}/intervention`)).status, 403);
  assert.equal((await oB.get(`/api/taches/${t.o1.id}/intervention`)).status, 403);
  assert.equal((await resp.get(`/api/taches/${t.o1.id}/intervention`)).status, 200, 'le service lit toute fiche');
  assert.equal((await o1.get(`/api/taches/${t.o1.id}`)).status, 403, 'la fiche complète de la tâche reste au service');
});

test('pièces jointes du demandeur : lues par l’ouvrier de la tâche, pas par un autre ouvrier', async () => {
  const p = (await o1.get(`/api/taches/${t.o1.id}/intervention`)).body.data.demande.pieces[0];
  assert.equal((await o1.get(`/api/pieces/${p.id}`)).status, 200);
  const f = await fetch(`${srv.base}/api/pieces/${p.id}/fichier`, { headers: { Cookie: o1.cookie } });
  assert.equal(f.status, 200);
  assert.equal(f.headers.get('content-type'), 'image/jpeg');
  assert.equal((await o3.get(`/api/pieces/${p.id}`)).status, 403);
  assert.equal((await chef.get(`/api/pieces/${p.id}`)).status, 200, 'le chef de l’ouvrier');
  // Une photo du fil (message public du demandeur) reste hors de la fiche d'intervention.
  const body = new FormData();
  body.append('fichier', new Blob([jpeg()], { type: 'image/jpeg' }), 'fil.jpg');
  const up = await fetch(`${srv.base}/api/demandes/${d.photo.id}/messages/pieces`, { method: 'POST', headers: { Cookie: agent.cookie, 'X-CSRF-Token': agent.csrf }, body });
  assert.equal(up.status, 201);
  const pf = (await up.json()).data.id;
  assert.equal((await agent.post(`/api/demandes/${d.photo.id}/messages`, {})).status, 201);
  assert.equal((await resp.get(`/api/pieces/${pf}`)).status, 200);
  assert.equal((await o1.get(`/api/pieces/${pf}`)).status, 403, 'pièce du fil : pas pour l’ouvrier');
  // 0.22.0 (point 8) : la liste des pièces de la fiche d'intervention ne cite pas non plus la pièce du fil (mutation survivante).
  const liste = (await o1.get(`/api/taches/${t.o1.id}/intervention`)).body.data.demande.pieces.map((x) => x.id);
  assert.ok(liste.length >= 1 && !liste.includes(pf), 'pièce du fil absente de la fiche d’intervention');
});

test('ouvrier : démarrer puis terminer sa tâche ; la demande suit par la table des passages ; ni annuler ni rouvrir', async () => {
  const s = await o1.post(`/api/taches/${t.o1.id}/etat`, { etat: 'en_cours' });
  assert.equal(s.status, 200, JSON.stringify(s.body));
  assert.equal(s.body.data.demande_etat, 'en_cours', 'la demande passe « En cours »');
  assert.ok(s.body.data.debut_reel);
  assert.ok(!('motif_annulation' in s.body.data), 'réponse au format de la fiche d’intervention');
  assert.equal((await o1.post(`/api/taches/${t.o1.id}/etat`, { etat: 'annulee', motif: 'Pas le temps.' })).status, 403);
  assert.equal((await o1.post(`/api/taches/${t.o1.id}/etat`, { etat: 'a_faire' })).status, 403);
  const f = await o1.post(`/api/taches/${t.o1.id}/etat`, { etat: 'terminee' });
  assert.equal(f.status, 200);
  assert.equal(f.body.data.demande_etat, 'terminee', 'dernière tâche : « Travaux terminés »');
  assert.equal((await o1.post(`/api/taches/${t.o1.id}/etat`, { etat: 'a_faire' })).status, 403, 'rouvrir reste au service');
  const j = journal(t.o1.id);
  assert.equal(j.at(-1).user_id, o1.id);
  assert.ok(!('pour_ouvriers' in j.at(-1)), 'il agit pour lui-même');
  const h = getDb().prepare("SELECT user_id FROM demande_historique WHERE demande_id = ? AND vers_etat = 'terminee'").get(d.photo.id);
  assert.equal(h.user_id, o1.id);
  assert.equal((await o1.post(`/api/taches/${t.o3.id}/etat`, { etat: 'en_cours' })).status, 404, 'tâche d’un autre');
  assert.equal(getDb().prepare('SELECT etat FROM demande_taches WHERE id = ?').get(t.o3.id).etat, 'a_faire', 'rien d’écrit');
  assert.equal((await o1.post(`/api/taches/${t.aq.id}/etat`, { etat: 'en_cours' })).body.code, 'DEMANDE_A_QUALIFIER');
});

test('chef d’équipe : agit pour ses ouvriers ou son équipe, noté « pour » au journal et nommé à la lecture', async () => {
  assert.equal((await chef.post(`/api/taches/${t.equipe.id}/etat`, { etat: 'en_cours' })).status, 200);
  let j = journal(t.equipe.id).at(-1);
  assert.equal(j.user_id, chef.id);
  assert.equal(j.pour_equipe_id, equipe.id);
  assert.deepEqual(j.pour_ouvriers, []);
  const debut = new Date(Date.now() - 2 * 3600000).toISOString();
  const fin = new Date(Date.now() - 3600000).toISOString();
  const r = await chef.post(`/api/taches/${t.avenir.id}/etat`, { etat: 'terminee', debut, fin });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  j = journal(t.avenir.id).at(-1);
  assert.deepEqual(j.pour_ouvriers, [o1.id]);
  assert.ok(!('pour_equipe_id' in j));
  const lu = (await admin.get('/api/audit?action=tache.etat&limit=200')).body.data.find((x) => x.entity_id === t.avenir.id);
  assert.ok(lu, 'ligne lue');
  assert.equal(lu.noms['pour_ouvriers.0'].id, o1.id, 'ouvrier nommé à la lecture');
  const le = (await admin.get('/api/audit?action=tache.etat&limit=200')).body.data.find((x) => x.entity_id === t.equipe.id);
  assert.equal(le.noms.pour_equipe_id.type, 'equipe', 'équipe nommée à la lecture');
  assert.equal((await chef.post(`/api/taches/${t.o3.id}/etat`, { etat: 'en_cours' })).status, 404);
  // 0.23.0 (étape 19, point 3 ; OUV-10) : le chef répartit les tâches de ses équipes (terrain-chef.test.js), jamais une autre.
  assert.equal((await chef.put(`/api/taches/${t.o3.id}/affectation`, { ouvriers: [o2.id] })).status, 404, 'tâche hors de ses équipes');
});

test('MCP : list_taches et get_intervention aux mêmes droits ; l’ouvrier démarre sa tâche en deux appels', async () => {
  const l = await tool(o1, 'list_taches', { vue: 'a_venir' });
  assert.deepEqual(l.data.rows.map((x) => x.id), [t.sansDate.id]);
  const f = await tool(o1, 'get_intervention', { id: t.sansDate.id });
  assert.equal(f.data.tache.titre, 'Ranger le dépôt');
  const refus = await o1.mcp('tools/call', { name: 'get_intervention', arguments: { id: t.o3.id } });
  assert.ok(refus.body.result.isError);
  const prep = await tool(o1, 'prepare_change_etat_tache', { id: t.sansDate.id, etat: 'en_cours' });
  assert.ok(prep.data || prep.confirmation_token || prep.token, JSON.stringify(prep));
});
