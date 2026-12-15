/**
 * Mise en place des salles (0.32.0, étape 26 bis ; SAL-01, SAL-03, SAL-07) : consigne FR et NL et plan par
 * configuration d'une salle ; éléments que la salle peut faire installer (liste « installation_salle ») ; éléments
 * demandés à la réservation (proposés par la salle seulement ; ils demandent le service « installation ») ; plan lu par
 * toute personne de l'entité, déposé et effacé par qui gère les salles ; cloison ; journal ; MCP.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, setup, person } = require('./helpers');
const { jpeg } = require('./fixtures');
const { getDb } = require('../src/database');
const { PHOTOS_DIR } = require('../src/config');

let srv;
let admin;
let ea;
let eb;
let resa;
let resp;
let agent;
let ouvrier;
let gestTech;
let respB;
let conf;
let inst;
let serv;
let salle;
let salleB;
let confB;

function prochain(jour, n = 7) {
  let d = new Date(Date.now() + n * 86400000);
  while ((d.getUTCDay() || 7) !== jour) d = new Date(d.getTime() + 86400000);
  return d.toISOString().slice(0, 10);
}
const MERCREDI = prochain(3);
const valeurs = async (c, liste) => Object.fromEntries((await c.get(`/api/listes-valeurs?liste=${liste}&limit=200`)).body.data.map((v) => [v.code, v.id]));
const call = async (c, name, args = {}) => JSON.parse((await c.mcp('tools/call', { name, arguments: args })).body.result.content[0].text);
const journal = (action, id) => getDb().prepare('SELECT details_json FROM audit_log WHERE action = ? AND entity_id = ? ORDER BY id').all(action, id).map((x) => JSON.parse(x.details_json));
const SEMAINE = [1, 2, 3, 4, 5].map((jour) => ({ jour, debut: '08:00', fin: '18:00' }));
const planDb = (salleId, configurationId) => getDb().prepare('SELECT fichier FROM salle_plans WHERE salle_id = ? AND configuration_id = ?').get(salleId, configurationId);
async function deposer(c, salleId, configurationId, buf = jpeg()) {
  const fd = new FormData();
  fd.append('fichier', new Blob([buf], { type: 'image/jpeg' }), 'plan.jpg');
  const r = await fetch(`${srv.base}/api/salles/${salleId}/plans/${configurationId}`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body: fd });
  return { status: r.status, body: await r.json() };
}
const lire = (c, salleId, configurationId) => fetch(`${srv.base}/api/salles/${salleId}/plans/${configurationId}`, { headers: { Cookie: c.cookie } });

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resa = await person(srv.base, admin, 'resa.mep@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  resp = await person(srv.base, admin, 'resp.mep@exemple.test', ea.id, [[ea.id, 'responsable']]);
  agent = await person(srv.base, admin, 'agent.mep@exemple.test', ea.id);
  ouvrier = await person(srv.base, admin, 'ouvrier.mep@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  gestTech = await person(srv.base, admin, 'gest.mep@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  respB = await person(srv.base, admin, 'resp.mepb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'MP', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  const local = (await resp.post('/api/lieux', { nature: 'local', code: 'MP-1', nom_fr: 'Salle du conseil', nom_nl: 'Raadzaal', parent_id: site.id, type_id: type })).body.data;
  conf = await valeurs(resp, 'configuration_salle');
  inst = await valeurs(resp, 'installation_salle');
  serv = await valeurs(resp, 'service_salle');
  const r = await resa.post('/api/salles', { lieu_id: local.id, horaires: SEMAINE, mode_confirmation: 'immediate',
    capacites: [{ configuration_id: conf.reunion, capacite: 20, consigne_fr: 'Tables en U, 20 chaises.', consigne_nl: 'Tafels in U-vorm, 20 stoelen.' },
      { configuration_id: conf.theatre, capacite: 40 }],
    installations: [inst.ecran, inst.projecteur, inst.micro] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  salle = r.body.data;
  const typeB = (await respB.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  const siteB = (await respB.post('/api/lieux', { nature: 'site', code: 'MB', nom_fr: 'Centre', nom_nl: 'Centrum' })).body.data;
  const lB = (await respB.post('/api/lieux', { nature: 'local', code: 'MB-1', nom_fr: 'Salle B', nom_nl: 'Zaal B', parent_id: siteB.id, type_id: typeB })).body.data;
  confB = await valeurs(respB, 'configuration_salle');
  salleB = (await respB.post('/api/salles', { lieu_id: lB.id, capacites: [{ configuration_id: confB.reunion, capacite: 10 }], horaires: SEMAINE })).body.data;
});
after(() => srv.stop());

test('migration 030 et liste « installation_salle » livrée dans chaque entité', async () => {
  const db = getDb();
  assert.ok(db.prepare("SELECT 1 FROM schema_migrations WHERE name = '030_etape26bis'").get());
  for (const t of ['salle_plans', 'salle_installations', 'reservation_installations']) assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t), t);
  const cols = db.prepare('PRAGMA table_info(salle_capacites)').all().map((c) => c.name);
  assert.ok(cols.includes('consigne_fr') && cols.includes('consigne_nl'));
  assert.deepEqual(Object.keys(inst), ['ecran', 'projecteur', 'micro', 'pupitre', 'sono']);
  assert.equal(Object.keys(await valeurs(respB, 'installation_salle')).length, 5, 'autre entité aussi');
});

test('fiche de la salle : consignes par configuration, éléments proposés, sans plan au départ', async () => {
  const f = (await agent.get(`/api/salles/${salle.id}`)).body.data;
  const reunion = f.capacites.find((c) => c.configuration_id === conf.reunion);
  assert.equal(reunion.consigne_fr, 'Tables en U, 20 chaises.');
  assert.equal(reunion.consigne_nl, 'Tafels in U-vorm, 20 stoelen.');
  assert.equal(reunion.has_plan, 0);
  assert.equal(f.capacites.find((c) => c.configuration_id === conf.theatre).consigne_fr, null);
  assert.deepEqual(f.installations.map((i) => i.code), ['ecran', 'projecteur', 'micro']);
});

test('contrôles : consigne dans une seule langue refusée ; élément d’une autre liste refusé', async () => {
  const une = await resa.put(`/api/salles/${salle.id}`, { capacites: [{ configuration_id: conf.reunion, capacite: 20, consigne_fr: 'Seulement en français', consigne_nl: '  ' }] });
  assert.equal(une.status, 409);
  assert.equal(une.body.code, 'SALLE_CONSIGNE_LANGUES');
  assert.equal(une.body.details.configuration_id, conf.reunion);
  const autre = await resa.put(`/api/salles/${salle.id}`, { installations: [conf.banquet] });
  assert.equal(autre.status, 409);
  const f = (await agent.get(`/api/salles/${salle.id}`)).body.data;
  assert.equal(f.capacites.length, 2, 'rien changé');
  assert.equal(f.installations.length, 3);
});

test('modification des capacités sans consigne : la consigne écrite est gardée ; avec consigne vide : effacée', async () => {
  let f = (await resa.put(`/api/salles/${salle.id}`, { capacites: [{ configuration_id: conf.reunion, capacite: 22 }, { configuration_id: conf.theatre, capacite: 40 }] })).body.data;
  assert.equal(f.capacites.find((c) => c.configuration_id === conf.reunion).consigne_fr, 'Tables en U, 20 chaises.');
  assert.equal(f.capacites.find((c) => c.configuration_id === conf.reunion).capacite, 22);
  f = (await resa.put(`/api/salles/${salle.id}`, { capacites: [{ configuration_id: conf.reunion, capacite: 20, consigne_fr: 'Tables en U, 20 chaises.', consigne_nl: 'Tafels in U-vorm, 20 stoelen.' },
    { configuration_id: conf.theatre, capacite: 40, consigne_fr: 'Chaises en rangs, allée centrale.', consigne_nl: 'Stoelen in rijen, middengang.' }] })).body.data;
  assert.equal(f.capacites.find((c) => c.configuration_id === conf.theatre).consigne_nl, 'Stoelen in rijen, middengang.');
  assert.ok(journal('salle.update', salle.id).some((d) => d.capacites), 'journal des capacités');
});

test('plan : refusé au demandeur, déposé par qui gère, lu par tous les rôles de l’entité, journal', async () => {
  assert.equal((await deposer(agent, salle.id, conf.reunion)).status, 403);
  const r = await deposer(resa, salle.id, conf.reunion);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.capacites.find((c) => c.configuration_id === conf.reunion).has_plan, 1);
  for (const c of [agent, ouvrier, resp]) {
    const f = await lire(c, salle.id, conf.reunion);
    assert.equal(f.status, 200);
    assert.equal(f.headers.get('content-type'), 'image/jpeg');
    assert.equal(f.headers.get('cache-control'), 'private, no-store');
  }
  assert.match(planDb(salle.id, conf.reunion).fichier, /^[a-f0-9]{32}\.jpg$/);
  assert.equal((await lire(agent, salle.id, conf.theatre)).status, 404, 'configuration sans plan');
  assert.equal((await lire(agent, salle.id, conf.banquet)).status, 404, 'configuration absente de la salle');
  assert.equal((await deposer(resa, salle.id, conf.banquet)).status, 404, 'dépôt sur une configuration absente');
  const j = journal('salle.plan.set', salle.id);
  assert.equal(j.length, 1);
  assert.equal(j[0].configuration_id, conf.reunion);
  assert.equal(j[0].type, 'image/jpeg');
});

test('plan : un fichier qui n’est pas une image est refusé ; remplacer efface l’ancien fichier', async () => {
  const fd = new FormData();
  fd.append('fichier', new Blob([Buffer.from('pas une image, du texte')], { type: 'image/jpeg' }), 'plan.jpg');
  const faux = await fetch(`${srv.base}/api/salles/${salle.id}/plans/${conf.reunion}`, { method: 'POST', headers: { Cookie: resa.cookie, 'X-CSRF-Token': resa.csrf }, body: fd });
  assert.equal(faux.status, 400);
  const avant = planDb(salle.id, conf.reunion).fichier;
  assert.equal((await deposer(resa, salle.id, conf.reunion)).status, 200);
  const apres = planDb(salle.id, conf.reunion).fichier;
  assert.notEqual(apres, avant);
  assert.equal(fs.existsSync(path.join(PHOTOS_DIR, avant)), false, 'ancien fichier effacé');
  assert.equal(fs.existsSync(path.join(PHOTOS_DIR, apres)), true);
  assert.equal(journal('salle.plan.replace', salle.id).length, 1);
});

test('cloison : le plan d’une salle de l’autre entité n’est ni lu, ni déposé, ni effacé', async () => {
  const r = await deposer(respB, salleB.id, confB.reunion);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await lire(resp, salleB.id, confB.reunion)).status, 403);
  assert.equal((await deposer(resp, salleB.id, confB.reunion)).status, 403);
  assert.equal((await resp.del(`/api/salles/${salleB.id}/plans/${confB.reunion}`)).status, 403);
  assert.equal((await call(resp, 'prepare_delete_plan_salle', { id: salleB.id, configuration_id: confB.reunion })).code, 'FORBIDDEN');
  assert.ok(planDb(salleB.id, confB.reunion), 'plan de l’autre entité intact');
});

test('réservation : éléments proposés par la salle, service « installation » ajouté, mise en place rendue', async () => {
  const r = await agent.post('/api/reservations', { salle_id: salle.id, date: MERCREDI, heure_debut: '10:00', heure_fin: '12:00', objet: 'Commission', nombre: 15,
    configuration_id: conf.reunion, installations: [inst.ecran, inst.micro], services_remarque: 'Micro sur la table du président.' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const d = r.body.data;
  assert.deepEqual(d.installations.map((i) => i.code), ['ecran', 'micro']);
  assert.deepEqual(d.services.map((s) => s.code), ['installation'], 'service « installation » ajouté');
  assert.equal(d.mise_en_place.consigne_fr, 'Tables en U, 20 chaises.');
  assert.equal(d.mise_en_place.consigne_nl, 'Tafels in U-vorm, 20 stoelen.');
  assert.equal(d.mise_en_place.has_plan, 1);
  assert.equal(journal('reservation.create', d.id)[0].installations, 2);
  const lue = (await agent.get(`/api/reservations/${d.id}`)).body.data;
  assert.deepEqual(lue.installations.map((i) => i.code), ['ecran', 'micro']);
  // Sans éléments : aucun service ajouté.
  const sans = await agent.post('/api/reservations', { salle_id: salle.id, date: MERCREDI, heure_debut: '14:00', heure_fin: '15:00', objet: 'Point', nombre: 5,
    configuration_id: conf.theatre });
  assert.equal(sans.status, 201);
  assert.deepEqual(sans.body.data.services, []);
  assert.deepEqual(sans.body.data.installations, []);
  assert.equal(sans.body.data.mise_en_place.consigne_fr, 'Chaises en rangs, allée centrale.');
  assert.equal(sans.body.data.mise_en_place.has_plan, 0);
});

test('réservation : un élément que la salle ne propose pas, ou retiré de la liste, est refusé', async () => {
  const base = { salle_id: salle.id, date: MERCREDI, heure_debut: '16:00', heure_fin: '17:00', objet: 'Essai', nombre: 5, configuration_id: conf.reunion };
  const pas = await agent.post('/api/reservations', { ...base, installations: [inst.pupitre] });
  assert.equal(pas.status, 409);
  assert.equal(pas.body.code, 'RESERVATION_INSTALLATION');
  assert.equal(pas.body.details.valeur_id, inst.pupitre);
  const v = (await resp.get(`/api/listes-valeurs/${inst.projecteur}`)).body.data;
  assert.equal((await resp.del(`/api/listes-valeurs/${inst.projecteur}`, { motif: 'Hors service' })).status, 200);
  const retire = await agent.post('/api/reservations', { ...base, installations: [inst.projecteur] });
  assert.equal(retire.body.code, 'RESERVATION_INSTALLATION');
  await resp.put(`/api/listes-valeurs/${inst.projecteur}`, { libelle_fr: v.libelle_fr, libelle_nl: v.libelle_nl, is_active: 1 });
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM reservations WHERE objet = 'Essai'").get().n, 0);
});

test('logistique : description, consigne de la tâche « installation », fiche d’intervention et bon de travail avec le plan', async () => {
  const db = getDb();
  const resaId = db.prepare("SELECT id FROM reservations WHERE objet = 'Commission'").get().id;
  const d = db.prepare('SELECT id, numero, description FROM demandes WHERE reservation_id = ?').get(resaId);
  assert.ok(d, 'demande de logistique créée à la confirmation');
  assert.match(d.description, /Disposition : Réunion \(15 personnes\)\. À installer : écran de présentation, micro\.$/);
  const t = db.prepare('SELECT id, titre, consignes FROM demande_taches WHERE demande_id = ? ORDER BY rang').all(d.id);
  assert.equal(t.length, 1);
  assert.match(t[0].titre, /^Installation de la salle/);
  assert.equal(t[0].consignes, 'Tables en U, 20 chaises.\nÀ installer : écran de présentation, micro\nMicro sur la table du président.');
  const f = (await gestTech.get(`/api/taches/${t[0].id}/intervention`)).body.data;
  assert.equal(f.demande.mise_en_place.configuration_libelle_fr, 'Réunion');
  assert.equal(f.demande.mise_en_place.consigne_nl, 'Tafels in U-vorm, 20 stoelen.');
  assert.equal(f.demande.mise_en_place.has_plan, 1);
  assert.deepEqual(f.demande.mise_en_place.installations.map((i) => i.code), ['ecran', 'micro']);
  const bon = await fetch(`${srv.base}/api/taches/${t[0].id}/bon`, { headers: { Cookie: gestTech.cookie } });
  assert.equal(bon.status, 200);
  const pdf = Buffer.from(await bon.arrayBuffer()).toString('latin1');
  assert.ok(pdf.startsWith('%PDF'));
  assert.equal((pdf.match(/\/Subtype \/Image/g) || []).length, 1, 'plan imprimé sur le bon');
  // Une demande ordinaire n'a pas de mise en place.
  const autre = db.prepare('SELECT id FROM demande_taches WHERE demande_id <> ? LIMIT 1').get(d.id);
  if (autre) assert.equal((await gestTech.get(`/api/taches/${autre.id}/intervention`)).body.data.demande.mise_en_place, null);
});

// 0.33.0 (« démo », point 2) : l'écran et l'ordinateur sont installés par le service informatique, jamais par les ouvriers.
/** Texte d'un PDF de pdfkit (opérateurs TJ, polices de base en Windows-1252). */
function textePdf(buf) {
  const zlib = require('zlib');
  const s = buf.toString('latin1');
  const morceaux = [];
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(s))) {
    const fin = s.indexOf('endstream', m.index + m[0].length);
    let data;
    try { data = zlib.inflateSync(Buffer.from(s.slice(m.index + m[0].length, fin), 'latin1')); } catch (e) { continue; }
    for (const tj of data.toString('latin1').matchAll(/\[([^\]]*)\]\s*TJ/g)) {
      morceaux.push(Buffer.concat([...tj[1].matchAll(/<([0-9a-fA-F]*)>/g)].map((h) => Buffer.from(h[1], 'hex'))).toString('latin1'));
    }
  }
  return morceaux.join(' ');
}
test('écran et ordinateur : service « informatique » sans tâche ; dit sur la demande, la fiche et le bon ; seul, aucune demande de logistique', async () => {
  const db = getDb();
  assert.ok(serv.informatique, 'service livré dans la liste de l’entité');
  const r = await agent.post('/api/reservations', { salle_id: salle.id, date: MERCREDI, heure_debut: '13:00', heure_fin: '13:45', objet: 'Avec écran', nombre: 6,
    configuration_id: conf.reunion, services: [serv.installation, serv.informatique] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual(r.body.data.services.map((x) => x.code).sort(), ['informatique', 'installation']);
  const d = db.prepare('SELECT id, description FROM demandes WHERE reservation_id = ?').get(r.body.data.id);
  assert.ok(d, 'demande de logistique pour l’installation');
  assert.match(d.description, /Écran et ordinateur : par le service informatique, à la demande du demandeur\.$/);
  const t = db.prepare('SELECT id, titre FROM demande_taches WHERE demande_id = ?').all(d.id);
  assert.equal(t.length, 1, 'aucune tâche pour l’écran et l’ordinateur');
  assert.match(t[0].titre, /^Installation de la salle/);
  const f = (await gestTech.get(`/api/taches/${t[0].id}/intervention`)).body.data;
  assert.equal(f.demande.mise_en_place.informatique, 1);
  const bon = await fetch(`${srv.base}/api/demandes/${d.id}/bon`, { headers: { Cookie: gestTech.cookie } });
  assert.equal(bon.status, 200);
  const texte = textePdf(Buffer.from(await bon.arrayBuffer()));
  assert.ok(texte.includes('installés par le service informatique'), texte);
  // Seul : ni demande de logistique, ni tâche.
  const seul = await agent.post('/api/reservations', { salle_id: salle.id, date: MERCREDI, heure_debut: '16:00', heure_fin: '17:00', objet: 'Écran seul', nombre: 4,
    configuration_id: conf.reunion, services: [serv.informatique] });
  assert.equal(seul.status, 201, JSON.stringify(seul.body));
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM demandes WHERE reservation_id = ?').get(seul.body.data.id).n, 0);
  assert.equal(require('../src/services/logistique-salles').generer(), 0, 'le contrôle des alertes n’en crée pas non plus');
  // Sans le service, la fiche le dit aussi (0).
  const autre = db.prepare("SELECT d.id FROM demandes d JOIN reservations r ON r.id = d.reservation_id WHERE r.objet = 'Commission'").get();
  const tAutre = db.prepare('SELECT id FROM demande_taches WHERE demande_id = ? LIMIT 1').get(autre.id);
  assert.equal((await gestTech.get(`/api/taches/${tAutre.id}/intervention`)).body.data.demande.mise_en_place.informatique, 0);
});

test('MCP : réservation avec éléments à installer ; plan effacé en deux appels', async () => {
  const r = await call(agent, 'create_reservation', { salle_id: salle.id, date: MERCREDI, heure_debut: '08:00', heure_fin: '09:00', objet: 'Par MCP', nombre: 4,
    configuration_id: conf.reunion, installations: [inst.ecran] });
  assert.deepEqual(r.data.installations.map((i) => i.code), ['ecran']);
  assert.equal((await call(agent, 'prepare_delete_plan_salle', { id: salle.id, configuration_id: conf.reunion })).code, 'FORBIDDEN');
  const p = await call(resa, 'prepare_delete_plan_salle', { id: salle.id, configuration_id: conf.reunion });
  assert.ok(p.data, JSON.stringify(p));
  assert.equal(p.data.configuration.id, conf.reunion);
  const fichier = planDb(salle.id, conf.reunion).fichier;
  const c = await call(resa, 'confirm_delete_plan_salle', { confirmation_token: p.data.confirmation_token });
  assert.equal(c.data.capacites.find((x) => x.configuration_id === conf.reunion).has_plan, 0);
  assert.equal(fs.existsSync(path.join(PHOTOS_DIR, fichier)), false);
  assert.equal(journal('salle.plan.delete', salle.id).length, 1);
  assert.equal((await call(resa, 'prepare_delete_plan_salle', { id: salle.id, configuration_id: conf.reunion })).code, 'NO_PHOTO');
});

test('configuration retirée de la salle : son plan est effacé (ligne et fichier)', async () => {
  assert.equal((await deposer(resa, salle.id, conf.theatre)).status, 200);
  const fichier = planDb(salle.id, conf.theatre).fichier;
  const f = (await resa.put(`/api/salles/${salle.id}`, { capacites: [{ configuration_id: conf.reunion, capacite: 20 }] })).body.data;
  assert.equal(f.capacites.length, 1);
  assert.equal(planDb(salle.id, conf.theatre), undefined);
  assert.equal(fs.existsSync(path.join(PHOTOS_DIR, fichier)), false);
  assert.deepEqual(journal('salle.update', salle.id).at(-1).plans_retires, [conf.theatre]);
});
