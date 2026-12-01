/**
 * Rôle Lecteur (0.22.0, point 0 ; audit M-17, ROL-02, section 5.2 du cahier des charges) : lecture seule des demandes de
 * l'entité active (liste, fiche avec ses champs internes, tâches, fil avec les notes internes, historique, tableau de
 * bord), sans aucune écriture métier ; jamais une autre entité ; pas mentionnable dans une note interne (il n'est pas
 * du service technique).
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');

let srv;
let admin;
let ea;
let eb;
let gest;
let agent;
let lecteur;
let lecteurB;
let lieu;
let eclairage;
let d;
let tache;

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  gest = await person(srv.base, admin, 'gest.lecteur@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  agent = await person(srv.base, admin, 'agent.lecteur@exemple.test', ea.id);
  lecteur = await person(srv.base, admin, 'lecteur@exemple.test', ea.id, [[ea.id, 'lecteur']]);
  lecteurB = await person(srv.base, admin, 'lecteur.b@exemple.test', eb.id, [[eb.id, 'lecteur']]);
  lieu = (await gest.post('/api/lieux', { nature: 'site', code: 'LC', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  d = (await agent.post('/api/demandes', { lieu_id: lieu, categorie_id: eclairage.id, description: 'Le néon du couloir clignote près de la salle 12.' })).body.data;
  const q = await gest.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: lieu, priorite: 'P1', motif_priorite: 'Essai', consignes: 'Prendre l’échelle.' });
  assert.equal(q.status, 200, JSON.stringify(q.body));
  tache = (await gest.post(`/api/demandes/${d.id}/taches`, { titre: 'Remplacer le tube' })).body.data;
  assert.ok(tache && tache.id);
  assert.equal((await gest.post(`/api/demandes/${d.id}/messages`, { texte: 'Nous passons jeudi.' })).status, 201);
  assert.equal((await gest.post(`/api/demandes/${d.id}/messages`, { texte: 'Note pour le service.', interne: true })).status, 201);
});
after(() => srv.stop());

test('le rôle livré porte « demandes:entite » et aucune permission d’écriture du service', async () => {
  const r = (await admin.get('/api/roles')).body.data.find((x) => x.code === 'lecteur');
  assert.ok(r.permissions.includes('demandes:entite'));
  for (const p of ['demandes:traiter', 'demandes:qualifier', 'pieces:supprimer', 'equipes:lire', 'indisponibilites:gerer', 'faq:gerer']) {
    assert.ok(!r.permissions.includes(p), p);
  }
});

test('lit la liste de l’entité, la fiche avec ses champs internes, les tâches, le fil avec les notes internes, l’historique et le tableau de bord', async () => {
  const l = await lecteur.get('/api/demandes?perimetre=entite');
  assert.equal(l.status, 200);
  assert.ok(l.body.data.some((x) => x.id === d.id));
  const f = await lecteur.get(`/api/demandes/${d.id}`);
  assert.equal(f.status, 200);
  assert.equal(f.body.data.consignes, 'Prendre l’échelle.', 'champ interne du service');
  assert.ok(f.body.data.taches.some((x) => x.id === tache.id));
  assert.deepEqual(f.body.data.transitions, [], 'aucun passage proposé');
  assert.equal(f.body.data.taches_modifiables, 0);
  assert.equal(f.body.data.decoupable, 0);
  assert.deepEqual(f.body.data.fil, { lecture: 1, ecriture: 0, interne: 0 });
  const m = await lecteur.get(`/api/demandes/${d.id}/messages`);
  assert.equal(m.status, 200);
  assert.ok(m.body.data.some((x) => x.interne === 1), 'note interne lue');
  assert.equal((await lecteur.get(`/api/demandes/${d.id}/taches`)).status, 200);
  assert.equal((await lecteur.get(`/api/demandes/${d.id}/historique`)).status, 200);
  assert.equal((await lecteur.get('/api/demandes/tableau-bord')).status, 200);
});

test('aucune écriture : qualification, passage, tâche, affectation, message, note, regroupement, découpage, encodage', async () => {
  const refus = [
    await lecteur.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: lieu, priorite: 'P2', motif_priorite: 'Essai' }),
    await lecteur.post(`/api/demandes/${d.id}/transitions`, { etat: 'en_cours' }),
    await lecteur.post(`/api/demandes/${d.id}/taches`, { titre: 'Autre tâche' }),
    await lecteur.put(`/api/taches/${tache.id}`, { titre: 'Changé' }),
    await lecteur.post(`/api/taches/${tache.id}/etat`, { etat: 'en_cours' }),
    await lecteur.put(`/api/taches/${tache.id}/affectation`, { ouvriers: [] }),
    await lecteur.post(`/api/demandes/${d.id}/messages`, { texte: 'Je passe par là.' }),
    await lecteur.post(`/api/demandes/${d.id}/messages`, { texte: 'Note du lecteur.', interne: true }),
    await lecteur.post(`/api/demandes/${d.id}/fusionner`, { principale_id: d.id }),
    await lecteur.post(`/api/demandes/${d.id}/decouper`, { parties: [{ description: 'Une partie du problème.' }] }),
    await lecteur.post('/api/demandes', { lieu_id: lieu, categorie_id: eclairage.id, description: 'Encodée par le lecteur.', demandeur_id: agent.id, canal: 'telephone' }),
  ];
  for (const [i, r] of refus.entries()) assert.equal(r.status, 403, `écriture ${i} : ${r.status} ${JSON.stringify(r.body)}`);
  const f = (await gest.get(`/api/demandes/${d.id}`)).body.data;
  assert.equal(f.etat, 'qualifiee');
  assert.equal(f.priorite, 'P1');
  assert.equal(f.taches.length, 1);
});

test('pas mentionnable dans une note interne : il n’est pas du service technique', async () => {
  const m = await gest.get(`/api/demandes/${d.id}/messages/mentionnables`);
  assert.equal(m.status, 200);
  assert.ok(!m.body.data.some((x) => x.user_id === lecteur.id));
  const r = await gest.post(`/api/demandes/${d.id}/messages`, { texte: 'Pour info.', interne: true, mentions: [lecteur.id] });
  assert.equal(r.status, 409);
  assert.equal(r.body.code, 'MENTION_INVALIDE');
});

test('cloison : le lecteur d’une autre entité ne lit rien de celle-ci', async () => {
  assert.equal((await lecteurB.get(`/api/demandes/${d.id}`)).status, 403);
  assert.equal((await lecteurB.get(`/api/demandes/${d.id}/messages`)).status, 403);
  assert.equal((await lecteurB.get(`/api/demandes/${d.id}/taches`)).status, 403);
  const l = await lecteurB.get('/api/demandes?perimetre=entite');
  assert.equal(l.status, 200);
  assert.ok(!l.body.data.some((x) => x.id === d.id));
});

test('MCP : mêmes droits (lecture de la fiche, écriture refusée)', async () => {
  const appel = (name, args) => lecteur.post('/api/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
  const g = await appel('get_demande', { id: d.id });
  assert.equal(g.status, 200);
  assert.ok(!g.body.result.isError, JSON.stringify(g.body));
  const w = await appel('create_tache', { id: d.id, titre: 'Par le MCP' });
  assert.equal(w.status, 200);
  assert.ok(w.body.result.isError, 'écriture refusée');
});
