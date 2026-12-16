/**
 * 0.34.0 (« Voir comme », point 1 ; DV-236) : hiérarchie Responsable → Gestionnaire technique → Chef d'équipe → Ouvrier,
 * personnes proposées (même entité ; pour le chef, les ouvriers de ses équipes), identité et seul rôle de la personne vue,
 * lecture seule (HTTP et base), changement d'entité refusé, vue abandonnée d'office, journal au nom de l'acteur réel,
 * cloison entre entités, routes hors MCP (E-17).
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const { collectRoutes } = require('../src/openapi');
const lectureSeule = require('../src/lecture-seule');

let srv;
let admin;
let ea;
let eb;
let resp;
let gest;
let chef;
let chef2;
let o1;
let o2;
let o3;
let agent;
let gestB;
let respAB;
let local;
let eclairage;
let tache;
let demande;

const journal = (action) => getDb().prepare('SELECT user_id, entity_id, entite_id, details_json FROM audit_log WHERE action = ? ORDER BY id').all(action)
  .map((x) => ({ user_id: x.user_id, entity_id: x.entity_id, entite_id: x.entite_id, ...JSON.parse(x.details_json || '{}') }));
const debuter = (c, cible, role) => c.post('/api/auth/vue', { user_id: cible.id, role });
const finir = (c) => c.post('/api/auth/vue/fin', {});

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.vc@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.vc@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  chef = await person(srv.base, admin, 'chef.vc@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  chef2 = await person(srv.base, admin, 'chef2.vc@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  o1 = await person(srv.base, admin, 'o1.vc@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.vc@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o3 = await person(srv.base, admin, 'o3.vc@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.vc@exemple.test', ea.id);
  gestB = await person(srv.base, admin, 'gestb.vc@exemple.test', eb.id, [[eb.id, 'gestionnaire']]);
  // Responsable dans les deux entités : ne voit que l'entité active.
  respAB = await person(srv.base, admin, 'respab.vc@exemple.test', ea.id, [[ea.id, 'responsable'], [eb.id, 'responsable']]);
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'VC', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  local = (await resp.post('/api/lieux', { nature: 'batiment', parent_id: site.id, code: 'VC-1', nom_fr: 'Bâtiment 1', nom_nl: 'Gebouw 1' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  assert.equal((await resp.post('/api/equipes', { code: 'ELEC', nom_fr: 'Électriciens', nom_nl: 'Elektriciens', chef_id: chef.id, membres: [o1.id, o3.id] })).status, 201);
  assert.equal((await resp.post('/api/equipes', { code: 'PLOM', nom_fr: 'Plombiers', nom_nl: 'Loodgieters', chef_id: chef2.id, membres: [o2.id] })).status, 201);
  demande = (await agent.post('/api/demandes', { lieu_id: local, categorie_id: eclairage.id, description: 'La lampe du bureau ne s’allume plus.' })).body.data;
  assert.equal((await resp.post(`/api/demandes/${demande.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: local, priorite: 'P2', motif_priorite: 'Essai' })).status, 200);
  tache = (await resp.post(`/api/demandes/${demande.id}/taches`, { titre: 'Remplacer le tube' })).body.data;
  const auj = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Brussels' });
  assert.equal((await resp.put(`/api/taches/${tache.id}/affectation`, { ouvriers: [o1.id], date_prevue: auj })).status, 200);
});
after(() => srv.stop());

test('profil : « voir_comme » vrai pour responsable, gestionnaire et chef ; faux pour ouvrier, demandeur et administrateur', async () => {
  for (const c of [resp, gest, chef]) assert.equal((await c.get('/api/auth/me')).body.data.voir_comme, true);
  for (const c of [o1, agent, admin]) assert.equal((await c.get('/api/auth/me')).body.data.voir_comme, false);
  assert.equal((await resp.get('/api/auth/me')).body.data.vue, null);
});

test('personnes proposées : le rôle juste en dessous, même entité, jamais soi-même ; le chef, les ouvriers de ses équipes', async () => {
  const ids = async (c) => (await c.get('/api/auth/vue/personnes')).body.data.map((p) => `${p.user_id}:${p.role}`);
  assert.deepEqual((await ids(resp)).sort(), [`${gest.id}:gestionnaire`].sort(), 'responsable → gestionnaires de l’entité (pas le gestionnaire de B)');
  assert.deepEqual((await ids(gest)).sort(), [`${chef.id}:chef_equipe`, `${chef2.id}:chef_equipe`].sort());
  assert.deepEqual((await ids(chef)).sort(), [`${o1.id}:ouvrier`, `${o3.id}:ouvrier`].sort(), 'chef → ouvriers de ses équipes seulement');
  const p = (await resp.get('/api/auth/vue/personnes')).body.data[0];
  assert.equal(p.label_fr, 'Gestionnaire technique');
  assert.equal(p.label_nl, 'Technisch beheerder');
  for (const c of [o1, agent, admin]) assert.equal((await c.get('/api/auth/vue/personnes')).status, 403);
});

test('une personne qui a aussi le rôle du dessous ne se voit jamais elle-même', async () => {
  const double = await person(srv.base, admin, 'double.vc@exemple.test', ea.id, [[ea.id, 'responsable'], [ea.id, 'gestionnaire']]);
  const liste = (await double.get('/api/auth/vue/personnes')).body.data.map((p) => p.user_id);
  assert.ok(liste.includes(gest.id) && liste.includes(chef.id), 'gestionnaires et chefs');
  assert.equal(liste.includes(double.id), false);
  assert.equal((await debuter(double, double, 'gestionnaire')).status, 403);
  assert.equal((await resp.get('/api/auth/vue/personnes')).body.data.some((p) => p.user_id === double.id), true, 'les autres la voient');
});

test('refus : saut de deux niveaux, autre entité, ouvrier d’une autre équipe, soi-même, rôle que la personne n’a pas', async () => {
  for (const [c, cible, role] of [[resp, chef, 'chef_equipe'], [resp, o1, 'ouvrier'], [resp, gestB, 'gestionnaire'], [chef, o2, 'ouvrier'],
    [gest, gest, 'gestionnaire'], [gest, o1, 'chef_equipe'], [respAB, gestB, 'gestionnaire'], [o1, o3, 'ouvrier'], [agent, o1, 'ouvrier']]) {
    const r = await debuter(c, cible, role);
    assert.equal(r.status, 403, `${role} ${JSON.stringify(r.body)}`);
  }
  assert.equal((await resp.post('/api/auth/vue', { user_id: gest.id })).status, 400, 'rôle obligatoire');
  assert.equal((await resp.post('/api/auth/vue', { user_id: gest.id, role: 'gestionnaire', x: 1 })).status, 400, 'aucun champ en plus');
  assert.equal((await resp.get('/api/auth/me')).body.data.vue, null, 'aucune vue ouverte par un refus');
});

test('le chef voit l’écran de son ouvrier : identité, seul rôle, sa journée ; journal au nom du chef', async () => {
  // Données propres à l'ouvrier, qui ne doivent pas passer dans la vue : téléphone, langue, changement de mot de passe imposé.
  assert.equal((await o1.put('/api/auth/telephone', { telephone: '0470 12 34 56' })).status, 200);
  assert.equal((await o1.put('/api/auth/preferences', { preferred_lang: 'nl' })).status, 200);
  getDb().prepare('UPDATE users SET must_change_password = 1 WHERE id = ?').run(o1.id);
  assert.equal((await debuter(chef, o1, 'ouvrier')).status, 200);
  const me = (await chef.get('/api/auth/me')).body.data;
  assert.equal(me.id, o1.id, 'identité de la personne vue');
  assert.deepEqual(me.entites.map((e) => e.roles), [['ouvrier']], 'le seul rôle vu, sans « demandeur »');
  assert.equal(me.vue.acteur.id, chef.id);
  assert.equal(me.vue.personne.id, o1.id);
  assert.equal(me.vue.role, 'ouvrier');
  assert.equal(me.voir_comme, false, 'pas de vue dans une vue');
  assert.deepEqual(me.nouveautes, []);
  assert.equal(me.must_change_password, 0);
  assert.equal(me.telephone, null, 'téléphone de la personne non rendu (minimisation)');
  assert.equal(me.preferred_lang, 'fr', 'le chef lit dans sa langue');
  getDb().prepare('UPDATE users SET must_change_password = 0 WHERE id = ?').run(o1.id);
  // La fiche d'intervention de l'ouvrier se lit comme lui la lit.
  const f = await chef.get(`/api/taches/${tache.id}/intervention`);
  assert.equal(f.status, 200, JSON.stringify(f.body));
  // Le rôle de demandeur n'est pas donné : une demande qui n'est pas la sienne ne se lit pas par la liste du service.
  assert.equal((await chef.get('/api/equipes')).status, 403, 'plus les droits du chef pendant la vue');
  const debut = journal('vue.debut').at(-1);
  assert.deepEqual([debut.user_id, debut.entity_id, debut.entite_id, debut.role], [chef.id, o1.id, ea.id, 'ouvrier']);
  const consult = journal('vue.consultation');
  assert.ok(consult.some((x) => x.user_id === chef.id && x.chemin === `/api/taches/${tache.id}/intervention`), 'consultation au nom du chef');
  assert.ok(!consult.some((x) => x.chemin === '/api/auth/me'));
  assert.equal((await finir(chef)).status, 200);
  const fin = journal('vue.fin').at(-1);
  assert.deepEqual([fin.user_id, fin.entity_id, fin.role], [chef.id, o1.id, 'ouvrier']);
  assert.ok(Number.isInteger(fin.duree_s));
  const apres = (await chef.get('/api/auth/me')).body.data;
  assert.equal(apres.id, chef.id);
  assert.equal(apres.vue, null);
  assert.equal((await chef.get('/api/equipes')).status, 200, 'droits du chef rendus');
});

test('droits pendant la vue : ce seul rôle, pas les autres rôles de la personne vue', async () => {
  const gv = await person(srv.base, admin, 'gv.vc@exemple.test', ea.id, [[ea.id, 'gestionnaire'], [ea.id, 'gestionnaire_reservations']]);
  assert.equal((await gv.get('/api/materiel/hors-service')).status, 200, 'la personne elle-même gère le matériel');
  assert.equal((await debuter(resp, gv, 'gestionnaire')).status, 200);
  try {
    const r = await resp.get('/api/materiel/hors-service');
    assert.equal(r.status, 403, 'le rôle de gestionnaire des réservations n’est pas donné pendant la vue');
    assert.equal((await resp.get('/api/demandes?limit=5')).status, 200, 'le rôle vu, oui');
  } finally {
    assert.equal((await finir(resp)).status, 200);
  }
});

test('lecture seule : toute écriture refusée (403 VUE_LECTURE_SEULE), même par jeton, sauf la fin de vue', async () => {
  assert.equal((await debuter(resp, gest, 'gestionnaire')).status, 200);
  const refus = [
    await resp.post('/api/demandes', { lieu_id: local, categorie_id: eclairage.id, description: 'Écrit pendant la vue' }),
    await resp.put(`/api/taches/${tache.id}/affectation`, { ouvriers: [o3.id] }),
    await resp.put('/api/auth/preferences', { theme: 'sombre' }),
    await resp.put('/api/auth/nouveautes', {}),
    await resp.put('/api/auth/telephone', { telephone: '0470 00 00 00' }),
    await resp.post('/api/auth/vue', { user_id: chef.id, role: 'chef_equipe' }),
    await resp.mcp('tools/list', {}),
  ];
  for (const r of refus) {
    assert.equal(r.status, 403, JSON.stringify(r.body));
    assert.equal(r.body.code, 'VUE_LECTURE_SEULE');
    assert.match(r.body.message, /lecture seule/);
  }
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM demandes WHERE description = 'Écrit pendant la vue'").get().n, 0);
  assert.equal(getDb().prepare('SELECT theme FROM users WHERE id = ?').get(gest.id).theme !== 'sombre', true);
  assert.equal((await resp.get('/api/auth/vue/personnes')).body.code, 'VUE_EN_COURS');
  assert.equal((await finir(resp)).status, 200);
  assert.equal((await finir(resp)).status, 200, 'fin sans vue : rien ne change');
});

test('lecture seule en base : pendant une vue, seule l’écriture du journal et de la session passe (seconde barrière)', () => {
  const db = getDb();
  lectureSeule.executer(1, () => {
    assert.throws(() => db.prepare("UPDATE users SET theme = 'sombre' WHERE id = ?").run(gest.id), (e) => e.code === 'VUE_LECTURE_SEULE');
    assert.throws(() => db.prepare('INSERT INTO notifications (user_id) VALUES (?)').run(gest.id), (e) => e.code === 'VUE_LECTURE_SEULE');
    assert.throws(() => db.transaction(() => 1)(), (e) => e.code === 'VUE_LECTURE_SEULE');
    assert.throws(() => db.exec('DELETE FROM equipes'), (e) => e.code === 'VUE_LECTURE_SEULE');
    assert.throws(() => db.prepare('DELETE FROM sessions WHERE user_id = ?').run(gest.id), (e) => e.code === 'VUE_LECTURE_SEULE');
    assert.ok(db.prepare('SELECT 1 AS x').get());
  });
  assert.equal(lectureSeule.active(), false);
});

test('chaque lecture sans paramètre d’adresse répond pendant la vue, pour chaque rôle vu (aucune écriture cachée)', async () => {
  const routes = collectRoutes(srv.app).filter((r) => r.method === 'GET' && !r.path.includes(':') && !/\/(export|openapi\.json)$/.test(r.path)
    && !r.path.startsWith('/api/affichage') && !r.path.startsWith('/api/auth/sso') && r.path !== '/api/auth/vue/personnes');
  assert.ok(routes.length > 40, `${routes.length} routes`);
  // Routes à paramètres : chaque paramètre remplacé par l'identifiant d'un objet existant de la ressource (sinon 1).
  const ids = { demandes: () => demande.id, taches: () => tache.id, lieux: () => local, categories: () => eclairage.id, users: () => o1.id, ouvriers: () => o1.id };
  const avecParam = collectRoutes(srv.app).filter((r) => r.method === 'GET' && r.path.includes(':') && !/\/(fichier|photo|bon|ical|export)$/.test(r.path)
    && !/\/(fichier|fichiers|signature|plans)\//.test(r.path) && !r.path.startsWith('/api/affichage'))
    .map((r) => ({ path: r.path.replace(/:[a-z_]+/g, () => String((ids[r.path.split('/')[2]] || (() => 1))())) }));
  routes.push(...avecParam);
  const fautes = [];
  for (const [c, cible, role] of [[resp, gest, 'gestionnaire'], [gest, chef, 'chef_equipe'], [chef, o1, 'ouvrier']]) {
    assert.equal((await debuter(c, cible, role)).status, 200);
    try {
      for (const r of routes) {
        const x = await c.get(r.path);
        if ((x.body && x.body.code === 'VUE_LECTURE_SEULE') || x.status >= 500) fautes.push(`${role} ${r.path} ${x.status} ${x.body && x.body.code}`);
      }
    } finally {
      assert.equal((await finir(c)).status, 200);
    }
  }
  assert.deepEqual(fautes, [], 'aucune lecture n’écrit ni n’échoue pendant la vue');
});

test('changement d’entité refusé pendant la vue ; la vue reste dans l’entité active', async () => {
  assert.equal((await respAB.get('/api/auth/me')).body.data.entite_active_id, ea.id);
  assert.equal((await debuter(respAB, gest, 'gestionnaire')).status, 200);
  const r = await respAB.put('/api/auth/entite', { entite_id: eb.id });
  assert.equal(r.status, 403);
  assert.equal(r.body.code, 'VUE_LECTURE_SEULE');
  const me = (await respAB.get('/api/auth/me')).body.data;
  assert.deepEqual(me.entites.map((e) => e.id), [ea.id], 'seule l’entité de la vue');
  assert.equal(me.entite_active_id, ea.id);
  // Cloison : une demande de l'autre entité reste refusée pendant la vue.
  const demandeB = getDb().prepare('SELECT id FROM demandes WHERE entite_id = ? LIMIT 1').get(eb.id);
  if (demandeB) assert.equal((await respAB.get(`/api/demandes/${demandeB.id}`)).status, 403);
  assert.equal((await finir(respAB)).status, 200);
  assert.equal((await respAB.put('/api/auth/entite', { entite_id: eb.id })).status, 200, 'permis après la vue');
  assert.equal((await respAB.get('/api/auth/vue/personnes')).body.data.some((p) => p.user_id === gest.id), false, 'entité B : pas les gestionnaires de A');
  assert.equal((await respAB.put('/api/auth/entite', { entite_id: ea.id })).status, 200);
});

test('vue abandonnée d’office : ouvrier sorti de l’équipe, rôle retiré, compte désactivé ; journal « vue.abandon »', async () => {
  // Ouvrier sorti des équipes du chef.
  assert.equal((await debuter(chef, o3, 'ouvrier')).status, 200);
  const eq = (await resp.get('/api/equipes')).body.data.find((q) => q.code === 'ELEC');
  assert.equal((await resp.put(`/api/equipes/${eq.id}`, { membres: [o1.id] })).status, 200);
  let me = (await chef.get('/api/auth/me')).body.data;
  assert.equal(me.id, chef.id, 'le chef retrouve son écran');
  assert.equal(me.vue, null);
  let ab = journal('vue.abandon').at(-1);
  assert.deepEqual([ab.user_id, ab.entity_id, ab.role], [chef.id, o3.id, 'ouvrier']);
  // Rôle de gestionnaire retiré à la personne vue.
  assert.equal((await debuter(resp, gest, 'gestionnaire')).status, 200);
  const role = (await admin.get(`/api/roles-utilisateurs?user_id=${gest.id}&limit=50`)).body.data.find((r) => r.role === 'gestionnaire' && r.entite_id === ea.id);
  assert.equal((await admin.del(`/api/roles-utilisateurs/${role.id}`, { motif: 'Essai de la vue' })).status, 200);
  me = (await resp.get('/api/auth/me')).body.data;
  assert.equal(me.id, resp.id);
  assert.equal(journal('vue.abandon').at(-1).entity_id, gest.id);
  // Compte de la personne vue désactivé.
  assert.equal((await debuter(chef, o1, 'ouvrier')).status, 200);
  assert.equal((await admin.del(`/api/users/${o1.id}`, { motif: 'Essai' })).status, 200);
  me = (await chef.get('/api/auth/me')).body.data;
  assert.equal(me.id, chef.id);
  ab = journal('vue.abandon').at(-1);
  assert.equal(ab.entity_id, o1.id);
});

test('déconnexion pendant la vue : fin de vue puis déconnexion, au nom de l’acteur réel', async () => {
  const g2 = await person(srv.base, admin, 'g2.vc@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  const r2 = await person(srv.base, admin, 'r2.vc@exemple.test', ea.id, [[ea.id, 'responsable']]);
  assert.equal((await debuter(r2, g2, 'gestionnaire')).status, 200);
  assert.equal((await r2.post('/api/auth/logout', {})).status, 200);
  assert.equal(journal('vue.fin').at(-1).user_id, r2.id);
  const lo = getDb().prepare("SELECT user_id FROM audit_log WHERE action = 'logout' ORDER BY id DESC LIMIT 1").get();
  assert.equal(lo.user_id, r2.id);
  assert.equal((await r2.get('/api/auth/me')).status, 401);
});

test('MCP : aucune route de la vue n’a d’outil (E-17) ; le profil MCP dit « voir_comme »', async () => {
  const { TOOLS } = require('../src/mcp');
  assert.equal(TOOLS.some((t) => /\/api\/auth\/vue/.test(t.route)), false);
  const r = await resp.mcp('tools/call', { name: 'get_profile', arguments: {} });
  assert.equal(JSON.parse(r.body.result.content[0].text).data.voir_comme, true);
});
