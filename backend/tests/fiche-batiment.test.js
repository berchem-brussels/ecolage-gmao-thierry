/**
 * 0.35.0 (étape 27, point 3 ; PAT-01, SUI-10 ; DV-241) : fiche de bâtiment complète et vue « Mon bâtiment ».
 * Fiche : usages (liste « usage_batiment », plusieurs), année de construction, cinq données techniques en texte libre,
 * conciergerie (libellé et téléphone professionnel), responsables de bâtiment (comptes qui ont un rôle dans l'entité).
 * Lecture : toute personne de l'entité ; contacts (responsables, conciergerie) seulement pour qui gère les lieux ou lit
 * les demandes de l'entité. Écriture : « lieux:gerer ». Seulement un bâtiment actif. Journal : champs changés, usages et
 * responsables nommés à la lecture, téléphone jamais écrit au journal ; rien sans changement.
 * « Mon bâtiment » : bâtiments actifs dont la personne est responsable dans l'entité active ; demandes ouvertes du
 * bâtiment et de ce qu'il contient, interventions planifiées ; aucun nom de demandeur ni d'ouvrier. MCP identique.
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
let agent;
let chefBat;
let respB;
let autreB;
const L = {};
let usages;
let cat;
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.fb@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.fb@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  agent = await person(srv.base, admin, 'agent.fb@exemple.test', ea.id);
  chefBat = await person(srv.base, admin, 'chefbat.fb@exemple.test', ea.id);
  respB = await person(srv.base, admin, 'respb.fb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  autreB = await person(srv.base, admin, 'autreb.fb@exemple.test', eb.id);
  const lieu = async (c, body) => { const r = await c.post('/api/lieux', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu')).body.data[0].id;
  L.site = await lieu(resp, { nature: 'site', code: 'FB', nom_fr: 'Site', nom_nl: 'Site' });
  L.bat = await lieu(resp, { nature: 'batiment', parent_id: L.site, code: 'FB-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' });
  L.niv = await lieu(resp, { nature: 'niveau', parent_id: L.bat, code: 'FB-A-0', nom_fr: 'Rez', nom_nl: 'Gelijkvloers' });
  L.local = await lieu(resp, { nature: 'local', parent_id: L.niv, code: 'FB-A-0-01', nom_fr: 'Accueil', nom_nl: 'Onthaal', type_id: type });
  L.bat2 = await lieu(resp, { nature: 'batiment', parent_id: L.site, code: 'FB-B', nom_fr: 'Bibliothèque', nom_nl: 'Bibliotheek' });
  L.local2 = await lieu(resp, { nature: 'local', parent_id: L.bat2, code: 'FB-B-01', nom_fr: 'Salle de lecture', nom_nl: 'Leeszaal', type_id: type });
  L.siteB = await lieu(respB, { nature: 'site', code: 'FBB', nom_fr: 'CPAS', nom_nl: 'OCMW' });
  L.batB = await lieu(respB, { nature: 'batiment', parent_id: L.siteB, code: 'FBB-A', nom_fr: 'Siège', nom_nl: 'Zetel' });
  usages = (await resp.get('/api/listes-valeurs?liste=usage_batiment&limit=200')).body.data;
  cat = (await agent.get('/api/categories?niveau=nature&limit=200')).body.data[0];
});
after(() => srv.stop());

const COMPLETE = () => ({
  usages: [usages[0].id, usages[1].id], annee_construction: 1932,
  chauffage: 'Chaudière gaz à condensation (2015), deux circuits', toiture: 'Toiture plate, membrane EPDM refaite en 2019',
  eclairage: 'LED dans les bureaux, tubes au sous-sol', ascenseurs: 'Un ascenseur 8 personnes, contrôle trimestriel',
  alarme: 'Intrusion et incendie, centrale au rez', conciergerie_libelle: 'Loge du concierge, rez-de-chaussée',
  conciergerie_telephone: '02 464 04 00', responsables: [chefBat.id],
});

test('liste « usage_batiment » livrée en FR et NL dans chaque entité', async () => {
  assert.ok(usages.length >= 8, 'au moins huit usages livrés');
  assert.ok(usages.every((v) => v.libelle_fr && v.libelle_nl));
  assert.ok(usages.some((v) => v.code === 'ecole'));
  const b = (await respB.get('/api/listes-valeurs?liste=usage_batiment&limit=200')).body.data;
  assert.equal(b.length, usages.length);
  assert.ok(b.every((v) => v.entite_id === eb.id));
});

test('fiche vide d’abord ; complète ensuite (responsable) ; usages et responsables nommés ; relue telle quelle', async () => {
  const vide = await resp.get(`/api/lieux/${L.bat}/fiche-batiment`);
  assert.equal(vide.status, 200, JSON.stringify(vide.body));
  assert.deepEqual(vide.body.data.usages, []);
  assert.equal(vide.body.data.annee_construction, null);
  assert.equal(vide.body.data.chauffage, null);
  assert.deepEqual(vide.body.data.responsables, []);
  assert.equal(vide.body.data.conciergerie_telephone, null);
  const r = await resp.put(`/api/lieux/${L.bat}/fiche-batiment`, COMPLETE());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const f = r.body.data;
  assert.equal(f.lieu_id, L.bat);
  assert.deepEqual(f.usages.map((u) => u.id), [usages[0].id, usages[1].id]);
  assert.equal(f.usages[0].libelle_nl, usages[0].libelle_nl);
  assert.equal(f.annee_construction, 1932);
  assert.equal(f.toiture, 'Toiture plate, membrane EPDM refaite en 2019');
  assert.equal(f.conciergerie_telephone, '02 464 04 00');
  assert.deepEqual(f.responsables.map((p) => p.id), [chefBat.id]);
  assert.equal(f.responsables[0].first_name, 'Prénom');
  assert.equal(f.responsables[0].email, undefined, 'pas d’adresse de courriel sur la fiche');
  const relue = (await gest.get(`/api/lieux/${L.bat}/fiche-batiment`)).body.data;
  assert.deepEqual(relue, f);
});

test('un agent lit la fiche sans les contacts ; il ne l’écrit pas', async () => {
  const f = await agent.get(`/api/lieux/${L.bat}/fiche-batiment`);
  assert.equal(f.status, 200);
  assert.equal(f.body.data.annee_construction, 1932);
  assert.equal(f.body.data.usages.length, 2);
  assert.equal(f.body.data.responsables, undefined, 'responsables réservés au service');
  assert.equal(f.body.data.conciergerie_telephone, undefined);
  assert.equal(f.body.data.conciergerie_libelle, undefined);
  assert.equal((await agent.put(`/api/lieux/${L.bat}/fiche-batiment`, { annee_construction: 1990 })).status, 403);
});

test('refus : pas un bâtiment, année à venir, usage d’une autre liste ou d’une autre entité, responsable sans rôle dans l’entité', async () => {
  for (const id of [L.site, L.niv, L.local]) {
    assert.equal((await resp.get(`/api/lieux/${id}/fiche-batiment`)).body.code, 'LIEU_PAS_BATIMENT');
    assert.equal((await resp.put(`/api/lieux/${id}/fiche-batiment`, { annee_construction: 1990 })).body.code, 'LIEU_PAS_BATIMENT');
  }
  const futur = new Date().getFullYear() + 1;
  assert.equal((await resp.put(`/api/lieux/${L.bat}/fiche-batiment`, { annee_construction: futur })).body.code, 'ANNEE_CONSTRUCTION');
  assert.equal((await resp.put(`/api/lieux/${L.bat}/fiche-batiment`, { annee_construction: 999 })).status, 400);
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu')).body.data[0].id;
  assert.equal((await resp.put(`/api/lieux/${L.bat}/fiche-batiment`, { usages: [type] })).body.code, 'VALEUR_INVALIDE');
  const usageB = (await respB.get('/api/listes-valeurs?liste=usage_batiment')).body.data[0].id;
  assert.equal((await resp.put(`/api/lieux/${L.bat}/fiche-batiment`, { usages: [usageB] })).body.code, 'VALEUR_INVALIDE');
  assert.equal((await resp.put(`/api/lieux/${L.bat}/fiche-batiment`, { responsables: [autreB.id] })).body.code, 'RESPONSABLE_SANS_ROLE');
  assert.equal((await resp.put(`/api/lieux/${L.bat}/fiche-batiment`, { usages: [usages[0].id, usages[0].id] })).status, 400, 'doublon refusé');
  assert.equal((await resp.put(`/api/lieux/${L.bat}/fiche-batiment`, { conciergerie_telephone: 'appeler Jean' })).status, 400);
  const f = (await resp.get(`/api/lieux/${L.bat}/fiche-batiment`)).body.data;
  assert.equal(f.annee_construction, 1932, 'rien n’a changé');
  assert.deepEqual(f.responsables.map((p) => p.id), [chefBat.id]);
});

test('journal : champs changés, usages et responsables nommés, téléphone jamais écrit ; rien sans changement', async () => {
  const avant = (await admin.get('/api/audit?action=lieu.fiche_batiment&limit=200')).body.data.length;
  const r = await resp.put(`/api/lieux/${L.bat}/fiche-batiment`, { ...COMPLETE(), annee_construction: 1933, usages: [usages[2].id], responsables: [chefBat.id, agent.id], conciergerie_telephone: '02 464 04 01' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const lignes = (await admin.get('/api/audit?action=lieu.fiche_batiment&limit=200')).body.data;
  assert.equal(lignes.length, avant + 1);
  const j = lignes[0];
  assert.equal(j.entity_id, L.bat);
  assert.deepEqual(j.details.annee_construction, { avant: 1932, apres: 1933 });
  assert.deepEqual(j.details.usages, { avant: [usages[0].id, usages[1].id], apres: [usages[2].id] });
  assert.deepEqual(j.details.responsables_ajoutes, [agent.id]);
  assert.equal(j.details.conciergerie_modifiee, 1);
  assert.doesNotMatch(JSON.stringify(j.details), /464/, 'le téléphone ne va pas au journal');
  assert.equal(j.details.chauffage, undefined, 'champ inchangé absent');
  assert.equal(j.noms['usages.apres.0'].code, usages[2].code);
  assert.equal(j.noms['responsables_ajoutes.0'].id, agent.id);
  await resp.put(`/api/lieux/${L.bat}/fiche-batiment`, { ...COMPLETE(), annee_construction: 1933, usages: [usages[2].id], responsables: [chefBat.id, agent.id], conciergerie_telephone: '02 464 04 01' });
  assert.equal((await admin.get('/api/audit?action=lieu.fiche_batiment&limit=200')).body.data.length, avant + 1, 'rien sans changement');
  // Valeurs vidées : null efface, tableau vide retire tout.
  const v = (await resp.put(`/api/lieux/${L.bat}/fiche-batiment`, { alarme: null, responsables: [chefBat.id] })).body.data;
  assert.equal(v.alarme, null);
  assert.deepEqual(v.responsables.map((p) => p.id), [chefBat.id]);
  const retire = (await admin.get('/api/audit?action=lieu.fiche_batiment&limit=200')).body.data[0];
  assert.deepEqual(retire.details.responsables_retires, [agent.id]);
});

test('bâtiment désactivé : fiche lue, pas écrite ; absent de « Mon bâtiment »', async () => {
  const bat = (await resp.post('/api/lieux', { nature: 'batiment', parent_id: L.site, code: 'FB-X', nom_fr: 'Ancien dépôt', nom_nl: 'Oud depot' })).body.data.id;
  assert.equal((await resp.put(`/api/lieux/${bat}/fiche-batiment`, { responsables: [chefBat.id] })).status, 200);
  assert.ok((await chefBat.get('/api/lieux/mon-batiment')).body.data.batiments.some((b) => b.id === bat));
  assert.equal((await resp.del(`/api/lieux/${bat}`, { motif: 'Vendu' })).status, 200);
  assert.equal((await resp.get(`/api/lieux/${bat}/fiche-batiment`)).status, 200);
  assert.equal((await resp.put(`/api/lieux/${bat}/fiche-batiment`, { annee_construction: 1950 })).body.code, 'CANCELLED');
  assert.ok(!(await chefBat.get('/api/lieux/mon-batiment')).body.data.batiments.some((b) => b.id === bat));
});

test('« Mon bâtiment » : demandes ouvertes du bâtiment et de ce qu’il contient, interventions planifiées, aucun nom', async () => {
  const dep = async (lieuId, description) => {
    const r = await agent.post('/api/demandes', { categorie_id: cat.id, lieu_id: lieuId, description });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    return r.body.data.id;
  };
  const ouverte = await dep(L.local, 'La porte de l’accueil ne ferme plus.');
  const auBat = await dep(L.bat, 'Fuite dans la cage d’escalier.');
  const close = await dep(L.local, 'Ampoule changée depuis.');
  getDb().prepare("UPDATE demandes SET etat = 'cloturee' WHERE id = ?").run(close);
  const ailleurs = await dep(L.local2, 'Radiateur froid à la bibliothèque.');
  assert.equal((await resp.post(`/api/demandes/${ouverte}/qualifier`, { categorie_id: cat.id, lieu_id: L.local, priorite: 'P2', motif_priorite: 'Essai' })).status, 200);
  const t = await resp.post(`/api/demandes/${ouverte}/taches`, { titre: 'Régler la gâche électrique' });
  assert.equal(t.status, 201, JSON.stringify(t.body));
  getDb().prepare("UPDATE demande_taches SET date_prevue = '2099-03-02', heure_debut = '08:00' WHERE id = ?").run(t.body.data.id);
  const t2 = await resp.post(`/api/demandes/${ouverte}/taches`, { titre: 'Tâche annulée' });
  getDb().prepare("UPDATE demande_taches SET date_prevue = '2099-03-03', etat = 'annulee' WHERE id = ?").run(t2.body.data.id);

  const m = await chefBat.get('/api/lieux/mon-batiment');
  assert.equal(m.status, 200, JSON.stringify(m.body));
  const b = m.body.data.batiments.find((x) => x.id === L.bat);
  assert.ok(b, 'le bâtiment désigné');
  assert.ok(!m.body.data.batiments.some((x) => x.id === L.bat2), 'pas un autre bâtiment');
  const ids = b.demandes.map((d) => d.id);
  assert.ok(ids.includes(ouverte) && ids.includes(auBat));
  assert.ok(!ids.includes(close), 'demande clôturée absente');
  assert.ok(!ids.includes(ailleurs), 'demande d’un autre bâtiment absente');
  const d = b.demandes.find((x) => x.id === ouverte);
  assert.ok(d.numero && d.etat && d.lieu_code === 'FB-A-0-01' && d.categorie_libelle_fr && d.extrait);
  assert.equal(d.date_prevue, '2099-03-02');
  assert.deepEqual(b.interventions.map((x) => x.titre), ['Régler la gâche électrique']);
  assert.equal(b.interventions[0].date_prevue, '2099-03-02');
  assert.equal(b.interventions[0].numero, d.numero);
  const texte = JSON.stringify(m.body.data);
  for (const cle of ['demandeur', 'beneficiaire', 'ouvrier', 'first_name', 'last_name', 'email']) assert.ok(!texte.includes(cle), cle);
  assert.equal(m.body.data.total_demandes, b.demandes.length);
  assert.equal(b.interventions[0].en_retard, false, 'tâche future : pas en retard');
  assert.equal(d.en_retard, false);

  // R1 de la recette de la 0.35.0 (DV-246) : une tâche ouverte datée du passé est rendue « en retard », avant les prévues.
  const t3 = await resp.post(`/api/demandes/${ouverte}/taches`, { titre: 'Remplacer le ferme-porte' });
  getDb().prepare("UPDATE demande_taches SET date_prevue = '2020-01-06' WHERE id = ?").run(t3.body.data.id);
  const m2 = (await chefBat.get('/api/lieux/mon-batiment')).body.data;
  const b2 = m2.batiments.find((x) => x.id === L.bat);
  assert.deepEqual(b2.interventions.map((x) => [x.titre, x.en_retard]), [['Remplacer le ferme-porte', true], ['Régler la gâche électrique', false]]);
  assert.equal(b2.demandes.find((x) => x.id === ouverte).en_retard, true, 'première date prévue passée : demande en retard');
  assert.equal(m2.total_interventions, 1, 'le total ne compte que les interventions à venir');
  assert.equal(m2.total_en_retard, 1);
  getDb().prepare("UPDATE demande_taches SET etat = 'annulee' WHERE id = ?").run(t3.body.data.id);

  const rien = await agent.get('/api/lieux/mon-batiment');
  assert.equal(rien.status, 200);
  assert.deepEqual(rien.body.data.batiments, [], 'personne non désignée : rien');
  // Profil : nombre de bâtiments dont la personne est responsable dans l'entité active (menu « Mon bâtiment »).
  assert.equal((await chefBat.get('/api/auth/me')).body.data.batiments_responsable, 1);
  assert.equal((await agent.get('/api/auth/me')).body.data.batiments_responsable, 0);
});

test('cloison : fiche d’un bâtiment de l’autre entité refusée en lecture et en écriture ; « Mon bâtiment » dans l’entité active seulement', async () => {
  assert.equal((await resp.get(`/api/lieux/${L.batB}/fiche-batiment`)).status, 403);
  assert.equal((await resp.put(`/api/lieux/${L.batB}/fiche-batiment`, { annee_construction: 1990 })).status, 403);
  assert.equal((await respB.get(`/api/lieux/${L.bat}/fiche-batiment`)).status, 403);
  assert.equal((await tool(resp, 'get_fiche_batiment', { id: L.batB })).code, 'FORBIDDEN');
  assert.equal((await tool(resp, 'update_fiche_batiment', { id: L.batB, annee_construction: 1990 })).code, 'FORBIDDEN');
  assert.equal((await respB.get(`/api/lieux/${L.batB}/fiche-batiment`)).body.data.annee_construction, null);
});

test('MCP : mêmes réponses et mêmes règles que l’API', async () => {
  const api = (await resp.get(`/api/lieux/${L.bat}/fiche-batiment`)).body.data;
  const mcp = await tool(resp, 'get_fiche_batiment', { id: L.bat });
  assert.deepEqual(mcp.data, api);
  const maj = await tool(resp, 'update_fiche_batiment', { id: L.bat, eclairage: 'LED partout' });
  assert.equal(maj.data.eclairage, 'LED partout');
  const j = (await admin.get('/api/audit?action=lieu.fiche_batiment&limit=1')).body.data[0];
  assert.equal(j.channel, 'mcp');
  assert.equal((await tool(agent, 'update_fiche_batiment', { id: L.bat, eclairage: 'x' })).code, 'FORBIDDEN');
  const vue = await tool(chefBat, 'get_mon_batiment');
  assert.deepEqual(vue.data, (await chefBat.get('/api/lieux/mon-batiment')).body.data);
});

test('démonstration : fiches des bâtiments, valideur responsable du premier ; une fiche déjà remplie n’est jamais réécrite', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { spawnSync } = require('child_process');
  const { SOUS_PROCESSUS_MAX_MS } = require('./helpers');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gmao-demo-fiches-'));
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
  // --equipements seul (sans comptes) : fiches créées, sans responsable.
  const eq = run(['--equipements']);
  assert.equal(eq.status, 0, eq.stderr);
  assert.match(eq.stdout, /5 fiche\(s\) de bâtiment/);
  const q = (sql) => JSON.parse(run([sql], "require('./src/database').initDb().then((db) => console.log(JSON.stringify(db.prepare(process.argv[1]).all())))").stdout.trim().split('\n').pop());
  assert.equal(q('SELECT COUNT(*) AS n FROM batiment_responsables')[0].n, 0);
  // Fiche corrigée « à l'écran » : la commande complète ne la réécrit pas, mais désigne le valideur ailleurs que sur une fiche existante.
  run([], `require('./src/database').initDb().then((db) => { db.prepare("UPDATE batiment_fiches SET annee_construction = 1910 WHERE lieu_id = (SELECT id FROM lieux WHERE code = 'AC-B1')").run(); require('./src/database').saveNow(); })`);
  const r = run();
  assert.equal(r.status, 0, r.stderr);
  assert.equal(q("SELECT f.annee_construction AS a FROM batiment_fiches f JOIN lieux l ON l.id = f.lieu_id WHERE l.code = 'AC-B1'")[0].a, 1910);
  const fiches = q(`SELECT l.code, f.annee_construction, (SELECT group_concat(v.code, ',') FROM batiment_usages u JOIN listes_valeurs v ON v.id = u.valeur_id WHERE u.lieu_id = l.id) AS usages
    FROM batiment_fiches f JOIN lieux l ON l.id = f.lieu_id ORDER BY l.code`);
  assert.deepEqual(fiches.map((x) => x.code), ['AC-B1', 'AC-B2', 'AC-B3', 'CPAS-B1', 'CPAS-B2']);
  assert.ok(fiches.every((x) => x.annee_construction && x.usages));
  // Le valideur n'est désigné que sur une fiche créée par la commande complète : ici, les fiches existaient déjà.
  assert.equal(q('SELECT COUNT(*) AS n FROM batiment_responsables')[0].n, 0);
  // Base neuve, commande complète d'abord : valideur.<entité> responsable du premier bâtiment de chaque entité.
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'gmao-demo-fiches-'));
  env.DB_PATH = path.join(dir2, 'd.db');
  assert.equal(run([], `require('./src/database').initDb().then((db) => {
    const e1 = db.prepare("INSERT INTO entites (code, nom_fr, nom_nl) VALUES ('AC', 'A', 'A')").run().lastInsertRowid;
    db.prepare("INSERT INTO entites (code, nom_fr, nom_nl) VALUES ('CPAS', 'C', 'C')").run();
    db.prepare("INSERT INTO users (email, first_name, last_name, user_role, entite_id) VALUES ('x@exemple.test', 'x', 'x', 'admin', ?)").run(e1);
    require('./src/database').saveNow();
  })`).status, 0);
  assert.equal(run().status, 0);
  assert.deepEqual(q('SELECT l.code, u.email FROM batiment_responsables r JOIN lieux l ON l.id = r.lieu_id JOIN users u ON u.id = r.user_id ORDER BY l.code')
    .map((x) => `${x.code}:${x.email}`), ['AC-B1:valideur.ac@demo.invalid', 'CPAS-B1:valideur.cpas@demo.invalid']);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.rmSync(dir2, { recursive: true, force: true });
});
