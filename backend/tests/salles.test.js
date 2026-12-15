/**
 * Salles réservables (0.27.0, étape 22, point 1 ; SAL-01, SAL-02) : un local devient une salle avec ses capacités,
 * équipements, horaires et règles ; lecture par toute personne de l'entité, gestion par « salles:gerer » ; cloison ;
 * recherche d'un créneau (ouverture, durée, prévenance, capacité, équipements, PMR) ; semaine ; journal ; module éteint ;
 * outils MCP.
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
let resa;
let gest;
let agent;
let agentB;
let respB;
let batiment;
let locaux;
let localB;
let conf;
let equip;
let salle;

const local = (d) => require('../src/services/gardes').maintenantLocal(d);
/** Date AAAA-MM-JJ du prochain jour ISO voulu (1 = lundi), au moins n jours plus tard. */
function prochain(jour, n = 7) {
  let d = new Date(Date.now() + n * 86400000);
  while ((d.getUTCDay() || 7) !== jour) d = new Date(d.getTime() + 86400000);
  return d.toISOString().slice(0, 10);
}
const valeurs = async (c, liste) => Object.fromEntries((await c.get(`/api/listes-valeurs?liste=${liste}&limit=200`)).body.data.map((v) => [v.code, v.id]));
const call = async (c, name, args = {}) => JSON.parse((await c.mcp('tools/call', { name, arguments: args })).body.result.content[0].text);

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.sal@exemple.test', ea.id, [[ea.id, 'responsable']]);
  resa = await person(srv.base, admin, 'resa.sal@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  gest = await person(srv.base, admin, 'gest.sal@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  agent = await person(srv.base, admin, 'agent.sal@exemple.test', ea.id);
  agentB = await person(srv.base, admin, 'agent.salb@exemple.test', eb.id);
  respB = await person(srv.base, admin, 'resp.salb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'SA', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  batiment = (await resp.post('/api/lieux', { nature: 'batiment', code: 'SA-B1', nom_fr: 'Bâtiment Alcyons', nom_nl: 'Gebouw Alcyons', parent_id: site.id })).body.data;
  const salleReunion = (await resp.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  locaux = [];
  for (const [code, fr, nl] of [['SA-101', 'Salle du conseil', 'Raadzaal'], ['SA-102', 'Salle des mariages', 'Trouwzaal'], ['SA-103', 'Réfectoire', 'Refter']]) {
    locaux.push((await resp.post('/api/lieux', { nature: 'local', code, nom_fr: fr, nom_nl: nl, parent_id: batiment.id, type_id: salleReunion })).body.data);
  }
  const siteB = (await respB.post('/api/lieux', { nature: 'site', code: 'SB', nom_fr: 'Centre', nom_nl: 'Centrum' })).body.data;
  const typeB = (await respB.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  localB = (await respB.post('/api/lieux', { nature: 'local', code: 'SB-1', nom_fr: 'Salle B', nom_nl: 'Zaal B', parent_id: siteB.id, type_id: typeB })).body.data;
  assert.ok(locaux.every(Boolean) && localB, 'locaux créés');
  conf = await valeurs(resp, 'configuration_salle');
  equip = await valeurs(resp, 'equipement_salle');
});
after(() => srv.stop());

test('migration 025 et listes livrées : tables des salles, configurations et équipements dans chaque entité', async () => {
  const db = getDb();
  for (const t of ['salles', 'salle_capacites', 'salle_equipements', 'salle_horaires']) assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t), t);
  assert.ok(db.prepare("SELECT 1 FROM schema_migrations WHERE name = '025_salles'").get());
  assert.deepEqual(Object.keys(conf), ['reunion', 'theatre', 'classe', 'banquet', 'debout']);
  assert.ok(equip.ecran && equip.visio && equip.cuisine);
  assert.ok(Object.keys(await valeurs(respB, 'configuration_salle')).length === 5, 'autre entité aussi');
  const m = (await agent.get('/api/modules')).body.data.find((x) => x.code === 'salles');
  assert.equal(m.disponible, true);
  assert.equal(m.actif, true);
  assert.ok(m.ferme_fr && m.ferme_nl);
});

test('création : gestionnaire des réservations et responsable ; refus du demandeur et du gestionnaire ; contrôles', async () => {
  const corps = { lieu_id: locaux[0].id, capacites: [{ configuration_id: conf.reunion, capacite: 20 }, { configuration_id: conf.theatre, capacite: 60 }],
    equipements: [equip.ecran, equip.visio], pmr: 1, regles_fr: 'Clé à l’accueil.', regles_nl: 'Sleutel aan het onthaal.' };
  assert.equal((await agent.post('/api/salles', corps)).body.code, 'FORBIDDEN');
  assert.equal((await gest.post('/api/salles', corps)).body.code, 'FORBIDDEN');
  assert.equal((await resa.post('/api/salles', { ...corps, capacites: [] })).status, 400);
  assert.equal((await resa.post('/api/salles', { ...corps, lieu_id: batiment.id })).body.code, 'SALLE_LIEU_INVALIDE', 'un bâtiment n’est pas un local');
  assert.equal((await resa.post('/api/salles', { ...corps, lieu_id: localB.id })).body.code, 'SALLE_LIEU_INVALIDE', 'local de l’autre entité');
  assert.equal((await resa.post('/api/salles', { ...corps, duree_min_min: 120, duree_max_min: 60 })).body.code, 'SALLE_DUREES');
  assert.equal((await resa.post('/api/salles', { ...corps, regles_nl: null })).body.code, 'SALLE_REGLES_LANGUES');
  assert.equal((await resa.post('/api/salles', { ...corps, capacites: [{ configuration_id: conf.reunion, capacite: 5 }, { configuration_id: conf.reunion, capacite: 9 }] })).body.code, 'SALLE_CONFIGURATION_DOUBLE');
  assert.equal((await resa.post('/api/salles', { ...corps, horaires: [{ jour: 1, debut: '18:00', fin: '08:00' }] })).body.code, 'SALLE_HORAIRE_INVALIDE');
  const confB = await valeurs(respB, 'configuration_salle');
  assert.equal((await resa.post('/api/salles', { ...corps, capacites: [{ configuration_id: confB.reunion, capacite: 5 }] })).body.code, 'VALEUR_INVALIDE');
  const r = await resa.post('/api/salles', corps);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  salle = r.body.data;
  assert.equal(salle.lieu.code, 'SA-101');
  assert.deepEqual(salle.chemin.map((l) => l.code), ['SA', 'SA-B1', 'SA-101']);
  assert.equal(salle.capacite_max, 60);
  assert.deepEqual(salle.equipements.map((e) => e.code).sort(), ['ecran', 'visio']);
  assert.equal(salle.mode_confirmation, 'validation', 'validation par défaut');
  assert.equal(salle.prevenance_min_h, 24);
  // Sans horaire envoyé : celui de l'entité, jours ouverts seulement.
  const entite = getDb().prepare('SELECT jour, debut, fin FROM horaires WHERE entite_id = ? AND debut IS NOT NULL ORDER BY jour').all(ea.id);
  assert.deepEqual(salle.horaires, entite);
  assert.equal((await resp.post('/api/salles', corps)).body.code, 'SALLE_EXISTE');
  const j = JSON.parse(getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'salle.create' AND entity_id = ?").get(salle.id).details_json);
  assert.equal(j.code, 'SA-101');
  assert.equal(j.horaires_entite, 1);
  assert.ok(!JSON.stringify(j).includes('Clé à'), 'pas de texte libre au journal à la création');
});

test('lecture : toute personne de l’entité ; cloison ; salle désactivée lue par qui gère seulement', async () => {
  assert.equal((await agent.get(`/api/salles/${salle.id}`)).status, 200);
  assert.equal((await agent.get('/api/salles')).body.data.length, 1);
  assert.equal((await agentB.get(`/api/salles/${salle.id}`)).body.code, 'FORBIDDEN');
  assert.equal((await agentB.get('/api/salles')).body.data.length, 0);
  const deux = await resp.post('/api/salles', { lieu_id: locaux[1].id, capacites: [{ configuration_id: conf.banquet, capacite: 80 }], equipements: [equip.cuisine],
    horaires: [{ jour: 6, debut: '10:00', fin: '24:00' }], mode_confirmation: 'immediate', duree_min_min: 60, duree_max_min: 720 });
  assert.equal(deux.status, 201, JSON.stringify(deux.body));
  assert.equal((await resp.del(`/api/salles/${deux.body.data.id}`, { motif: 'Travaux de toiture' })).body.data.is_active, 0);
  assert.equal((await agent.get(`/api/salles/${deux.body.data.id}`)).status, 404, 'désactivée : invisible au demandeur');
  assert.equal((await agent.get('/api/salles')).body.data.length, 1);
  assert.equal((await resa.get('/api/salles')).body.data.length, 2, 'visible à qui gère');
  assert.equal((await resa.get('/api/salles?is_active=0')).body.data[0].motif_desactivation, 'Travaux de toiture');
  const r = await resa.put(`/api/salles/${deux.body.data.id}`, { is_active: 1 });
  assert.equal(r.body.data.is_active, 1);
  assert.equal(r.body.data.motif_desactivation, null);
});

test('liste : filtres texte (sans accents, nom du bâtiment), configuration et capacité, équipements, PMR', async () => {
  const codes = async (url) => (await agent.get(url)).body.data.map((s) => s.lieu.code).sort();
  assert.deepEqual(await codes('/api/salles?q=alcyons%20conseil'), ['SA-101']);
  assert.deepEqual(await codes('/api/salles?q=MARIAGES'), ['SA-102']);
  assert.deepEqual(await codes('/api/salles?q=visioconference'), ['SA-101'], 'équipement trouvé sans accent');
  assert.deepEqual(await codes('/api/salles?capacite_min=70'), ['SA-102']);
  assert.deepEqual(await codes(`/api/salles?configuration_id=${conf.theatre}&capacite_min=50`), ['SA-101']);
  assert.deepEqual(await codes(`/api/salles?configuration_id=${conf.reunion}&capacite_min=50`), []);
  assert.deepEqual(await codes(`/api/salles?equipements=${equip.ecran},${equip.visio}`), ['SA-101']);
  assert.deepEqual(await codes(`/api/salles?equipements=${equip.ecran},${equip.cuisine}`), [], 'tous les équipements exigés');
  assert.deepEqual(await codes('/api/salles?pmr=1'), ['SA-101']);
  assert.equal((await agent.get('/api/salles?equipements=1,x')).status, 400);
});

test('recherche d’un créneau : ouverture, durée, prévenance, capacité retenue ; créneau passé ou inversé refusé', async () => {
  const mercredi = prochain(3);
  const samedi = prochain(6);
  const ch = async (q) => (await agent.get(`/api/salles/recherche?${q}`)).body;
  let r = await ch(`date=${mercredi}&debut=10:00&fin=12:00&personnes=15`);
  assert.deepEqual(r.data.map((s) => s.lieu.code), ['SA-101'], 'SA-102 n’ouvre que le samedi');
  assert.equal(r.data[0].capacite_retenue, 60);
  assert.equal(r.data[0].places_libres, 45);
  assert.deepEqual(r.meta.creneau, { date: mercredi, debut: '10:00', fin: '12:00' });
  r = await ch(`date=${mercredi}&debut=10:00&fin=12:00&personnes=15&configuration_id=${conf.reunion}`);
  assert.equal(r.data[0].capacite_retenue, 20);
  assert.equal((await ch(`date=${mercredi}&debut=10:00&fin=12:00&personnes=25&configuration_id=${conf.reunion}`)).data.length, 0);
  assert.equal((await ch(`date=${mercredi}&debut=10:00&fin=10:15`)).data.length, 0, 'plus court que la durée minimale (30 min)');
  assert.equal((await ch(`date=${mercredi}&debut=06:00&fin=08:00`)).data.length, 0, 'avant l’ouverture');
  assert.deepEqual((await ch(`date=${samedi}&debut=20:00&fin=24:00`)).data.map((s) => s.lieu.code), ['SA-102'], 'jusqu’à minuit le samedi');
  assert.deepEqual((await ch(`date=${samedi}&debut=20:00&fin=24:00&equipements=${equip.cuisine}&personnes=80`)).data.map((s) => s.lieu.code), ['SA-102']);
  // Prévenance : demain avant 24 h refusé ; au-delà du délai maximal refusé.
  const salleRef = (await resa.get(`/api/salles/${salle.id}`)).body.data;
  const demain = local(new Date(Date.now() + 2 * 3600000)).slice(0, 10);
  const svc = require('../src/services/salles');
  const ouvert = { ...salleRef, horaires: [1, 2, 3, 4, 5, 6, 7].map((jour) => ({ jour, debut: '00:00', fin: '24:00' })) };
  const proche = local(new Date(Date.now() + 3 * 3600000));
  assert.ok(svc.motifsRefus(ouvert, { date: proche.slice(0, 10), debut: proche.slice(11), fin: '24:00' }).includes('prevenance_min'), demain);
  const loin = svc.plusJours(local(new Date()).slice(0, 10), 200);
  assert.ok(svc.motifsRefus(ouvert, { date: loin, debut: '10:00', fin: '12:00' }).includes('prevenance_max'));
  assert.deepEqual(svc.motifsRefus(ouvert, { date: mercredi, debut: '10:00', fin: '12:00' }), []);
  assert.equal((await agent.get(`/api/salles/recherche?date=2020-01-06&debut=10:00&fin=12:00`)).body.code, 'CRENEAU_PASSE');
  assert.equal((await agent.get(`/api/salles/recherche?date=${mercredi}&debut=12:00&fin=10:00`)).body.code, 'CRENEAU_INVALIDE');
  assert.equal((await agent.get(`/api/salles/recherche?date=${mercredi}&debut=10:00`)).status, 400);
});

test('semaine : du lundi au dimanche de la date, ouverture de chaque jour', async () => {
  const mercredi = prochain(3);
  const r = await agent.get(`/api/salles/${salle.id}/semaine?du=${mercredi}`);
  assert.equal(r.status, 200);
  const s = r.body.data;
  assert.equal(new Date(`${s.du}T12:00:00Z`).getUTCDay(), 1, 'lundi');
  assert.equal(s.jours.length, 7);
  assert.equal(s.jours[6].date, s.au);
  assert.ok(s.jours.some((j) => j.date === mercredi));
  const entite = new Map(getDb().prepare('SELECT jour, debut, fin FROM horaires WHERE entite_id = ?').all(ea.id).map((h) => [h.jour, h.debut ? { debut: h.debut, fin: h.fin } : null]));
  for (const j of s.jours) assert.deepEqual(j.ouverture, entite.get(j.jour), String(j.jour));
  for (const j of s.jours) assert.deepEqual(j.occupations, []);
  assert.equal((await agentB.get(`/api/salles/${salle.id}/semaine`)).body.code, 'FORBIDDEN');
});

test('modification : listes remplacées, journal des changements ; désactivation par le MCP en deux appels', async () => {
  const r = await resa.put(`/api/salles/${salle.id}`, { capacites: [{ configuration_id: conf.reunion, capacite: 24 }], horaires: [{ jour: 1, debut: '08:00', fin: '22:00' }],
    tampon_apres_min: 30, regles_fr: null, regles_nl: null });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.capacite_max, 24);
  assert.deepEqual(r.body.data.horaires, [{ jour: 1, debut: '08:00', fin: '22:00' }]);
  assert.deepEqual(r.body.data.equipements.map((e) => e.code).sort(), ['ecran', 'visio'], 'liste non envoyée gardée');
  const j = JSON.parse(getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'salle.update' AND entity_id = ? ORDER BY id DESC").get(salle.id).details_json);
  assert.deepEqual(j.apres.tampon_apres_min, 30);
  assert.deepEqual(j.capacites.apres, [{ configuration_id: conf.reunion, capacite: 24, consigne_fr: null, consigne_nl: null, duree_installation_min: null, fixe: 0 }],
    '0.32.0 : consignes au journal comme les règles ; 0.33.0 : durée d’installation et disposition fixe aussi');
  assert.ok(j.horaires);
  assert.ok(!j.equipements);
  assert.equal((await resa.put(`/api/salles/${salle.id}`, { duree_max_min: 20 })).body.code, 'SALLE_DUREES', 'contrôlé avec la fiche en base (30 min)');
  assert.equal((await resa.put(`/api/salles/${salle.id}`, { regles_fr: 'Seulement en FR' })).body.code, 'SALLE_REGLES_LANGUES');
  assert.equal((await agent.put(`/api/salles/${salle.id}`, { pmr: 0 })).body.code, 'FORBIDDEN');
  assert.equal((await respB.put(`/api/salles/${salle.id}`, { pmr: 0 })).body.code, 'FORBIDDEN', 'cloison');
  const p = await call(resa, 'prepare_deactivate_salle', { id: salle.id, motif: 'Essai MCP' });
  assert.equal(p.data.salle.lieu.code, 'SA-101');
  const c = await call(resa, 'confirm_deactivate_salle', { confirmation_token: p.data.confirmation_token });
  assert.equal(c.data.is_active, 0);
  assert.equal(getDb().prepare("SELECT channel FROM audit_log WHERE action = 'salle.deactivate' AND entity_id = ?").get(salle.id).channel, 'mcp');
  assert.equal((await call(resa, 'update_salle', { id: salle.id, is_active: 1 })).data.is_active, 1);
});

test('MCP : liste, recherche, fiche et semaine, mêmes règles que l’API', async () => {
  const mercredi = prochain(3);
  assert.equal((await call(agent, 'list_salles', { q: 'conseil' })).data.rows[0].id, salle.id);
  const r = await call(agent, 'rechercher_salles', { date: mercredi, debut: '10:00', fin: '12:00' });
  assert.ok(r.data.rows.some((s) => s.id === salle.id) || r.data.rows.length === 0);
  assert.equal(r.data.creneau.date, mercredi);
  assert.equal((await call(agent, 'get_salle', { id: salle.id })).data.lieu.code, 'SA-101');
  assert.equal((await call(agent, 'get_semaine_salle', { id: salle.id, du: mercredi })).data.jours.length, 7);
  assert.equal((await call(agent, 'create_salle', { lieu_id: locaux[2].id, capacites: [{ configuration_id: conf.reunion, capacite: 8 }] })).code, 'FORBIDDEN');
  const c = await call(resa, 'create_salle', { lieu_id: locaux[2].id, capacites: [{ configuration_id: conf.reunion, capacite: 8 }] });
  assert.equal(c.data.lieu.code, 'SA-103');
});

test('module « salles » éteint : tout refusé, lecture comprise, le rôle d’abord ; outils retirés ; rallumé', async () => {
  assert.equal((await admin.put('/api/modules/salles', { actif: 0 })).status, 200);
  try {
    assert.equal((await agent.get('/api/salles')).body.code, 'MODULE_DISABLED');
    assert.equal((await agent.get(`/api/salles/${salle.id}/semaine`)).body.code, 'MODULE_DISABLED');
    assert.equal((await resa.put(`/api/salles/${salle.id}`, { pmr: 0 })).body.code, 'MODULE_DISABLED');
    assert.equal((await agent.post('/api/salles', { lieu_id: locaux[2].id, capacites: [{ configuration_id: conf.reunion, capacite: 8 }] })).body.code, 'FORBIDDEN', 'rôle avant module (API-04)');
    const noms = (await resa.mcp('tools/list', {})).body.result.tools.map((t) => t.name);
    for (const n of ['list_salles', 'rechercher_salles', 'get_salle', 'get_semaine_salle', 'create_salle', 'update_salle', 'prepare_deactivate_salle']) assert.ok(!noms.includes(n), n);
    assert.equal((await call(agent, 'list_salles')).code, 'MODULE_DISABLED');
  } finally {
    assert.equal((await admin.put('/api/modules/salles', { actif: 1 })).status, 200);
  }
  assert.equal((await agent.get('/api/salles')).status, 200);
});

test('0.28.0 (CodeQL) : heure ou date reçue en tableau ou mal formée refusée (400), par l’API et par le service', async () => {
  const mercredi = prochain(3);
  for (const q of [`date=${mercredi}&debut=10:00&debut=11:00&fin=12:00`, `date=${mercredi}&date=${mercredi}&debut=10:00&fin=12:00`, `date=${mercredi}&debut=10:00&fin=12:00&fin=13:00`]) {
    assert.equal((await agent.get(`/api/salles/recherche?${q}`)).status, 400, q);
  }
  const svc = require('../src/services/salles');
  const resa = require('../src/services/reservations');
  const code = (f) => { try { f(); return null; } catch (e) { return `${e.status} ${e.code}`; } };
  assert.equal(code(() => svc.controlerCreneau({ date: mercredi, debut: ['10:00', '11:00'], fin: '12:00' })), '400 VALIDATION');
  assert.equal(code(() => svc.controlerCreneau({ date: [mercredi], debut: '10:00', fin: '12:00' })), '400 VALIDATION');
  assert.equal(code(() => svc.controlerCreneau({ date: mercredi, debut: '10:00', fin: '25:00' })), '400 VALIDATION');
  assert.equal(code(() => resa.decaler(mercredi, ['10:00'], 30)), '400 VALIDATION');
  assert.equal(code(() => resa.decaler(`${mercredi}x`, '10:00', 30)), '400 VALIDATION');
  assert.equal(resa.decaler(mercredi, '23:30', 60), `${svc.plusJours(mercredi, 1)} 00:30`);
  assert.equal(code(() => svc.controlerCreneau({ date: mercredi, debut: '10:00', fin: '24:00' })), null, 'minuit admis en fin');
});
