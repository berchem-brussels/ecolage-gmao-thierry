/**
 * 0.29.0 (étape 24, point 2) : participants et invitations iCalendar (SAL-03, SAL-08, M365-06 : fichier .ics joint aux
 * courriels, au demandeur et aux participants ; annulation qui retire le rendez-vous ; « Ajouter à mon agenda ») ; jetons
 * des flux d'agenda et des écrans d'affichage (SAL-08, SAL-10, SEC-04 : aléatoires, hachés, montrés une fois, révocables,
 * une salle, lecture seule, sans objet ni nom) ; fichier iCalendar (heure de Bruxelles, échappement, lignes repliées).
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, setup, person, client } = require('./helpers');
const { getDb } = require('../src/database');
const { PIECES_DIR } = require('../src/config');
const ical = require('../src/services/icalendar');

let srv; let admin; let ea; let eb; let resa; let resp; let agent; let invite1; let invite2; let agentB; let respB;
let conf; let immediate; let avalider; let salleB;

function prochain(jour, n = 7) {
  let d = new Date(Date.now() + n * 86400000);
  while ((d.getUTCDay() || 7) !== jour) d = new Date(d.getTime() + 86400000);
  return d.toISOString().slice(0, 10);
}
const MARDI = prochain(2, 20);
const valeurs = async (c, liste) => Object.fromEntries((await c.get(`/api/listes-valeurs?liste=${liste}&limit=200`)).body.data.map((v) => [v.code, v.id]));
const call = async (c, name, args = {}) => JSON.parse((await c.mcp('tools/call', { name, arguments: args })).body.result.content[0].text);
const SEMAINE = [1, 2, 3, 4, 5].map((jour) => ({ jour, debut: '08:00', fin: '18:00' }));
const corps = (salle, extra = {}) => ({ salle_id: salle.id, date: MARDI, heure_debut: '10:00', heure_fin: '11:30', objet: 'Comité; budget, 2027', nombre: 6,
  configuration_id: conf.reunion, ...extra });
const courriels = (userId, ev) => getDb().prepare('SELECT * FROM courriels WHERE user_id = ? AND evenement = ? ORDER BY id').all(userId, ev);
const ics = (c) => {
  const p = JSON.parse(c.pieces || '[]').find((x) => x.type === 'text/calendar');
  return p ? fs.readFileSync(path.join(PIECES_DIR, p.fichier), 'utf8') : null;
};

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resa = await person(srv.base, admin, 'resa.inv@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  resp = await person(srv.base, admin, 'resp.inv@exemple.test', ea.id, [[ea.id, 'responsable']]);
  agent = await person(srv.base, admin, 'agent.inv@exemple.test', ea.id);
  invite1 = await person(srv.base, admin, 'invite1.inv@exemple.test', ea.id);
  invite2 = await person(srv.base, admin, 'invite2.inv@exemple.test', ea.id);
  agentB = await person(srv.base, admin, 'agent.invb@exemple.test', eb.id);
  respB = await person(srv.base, admin, 'resp.invb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'IV', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  const local = async (code, nom) => (await resp.post('/api/lieux', { nature: 'local', code, nom_fr: nom, nom_nl: `${nom} NL`, parent_id: site.id, type_id: type })).body.data;
  conf = await valeurs(resp, 'configuration_salle');
  immediate = (await resa.post('/api/salles', { lieu_id: (await local('IV-1', 'Salle Écureuil, côté jardin')).id, capacites: [{ configuration_id: conf.reunion, capacite: 20 }],
    horaires: SEMAINE, mode_confirmation: 'immediate' })).body.data;
  avalider = (await resa.post('/api/salles', { lieu_id: (await local('IV-2', 'Salle Bouleau')).id, capacites: [{ configuration_id: conf.reunion, capacite: 20 }], horaires: SEMAINE })).body.data;
  const typeB = (await respB.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  const siteB = (await respB.post('/api/lieux', { nature: 'site', code: 'IB', nom_fr: 'Centre', nom_nl: 'Centrum' })).body.data;
  const lB = (await respB.post('/api/lieux', { nature: 'local', code: 'IB-1', nom_fr: 'Salle B', nom_nl: 'Zaal B', parent_id: siteB.id, type_id: typeB })).body.data;
  const confB = await valeurs(respB, 'configuration_salle');
  salleB = (await respB.post('/api/salles', { lieu_id: lB.id, capacites: [{ configuration_id: confB.reunion, capacite: 10 }], horaires: SEMAINE, mode_confirmation: 'immediate' })).body.data;
  assert.ok(immediate && avalider && salleB);
});
after(() => srv.stop());

test('fichier iCalendar : heure de Bruxelles, fin à minuit, textes échappés, lignes de 75 octets au plus, CRLF', () => {
  const texte = ical.calendrier([{ uid: 'AA-RS-2026-00001@gmao', date: '2026-12-31', debut: '22:00', fin: '24:00', resume: 'Réveillon; fête, été\nsuite',
    lieu: 'Salle « Écureuil » '.repeat(8), statut: 'CONFIRMED' }]);
  assert.ok(texte.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(texte.includes('BEGIN:VTIMEZONE\r\nTZID:Europe/Brussels'));
  assert.ok(texte.includes('DTSTART;TZID=Europe/Brussels:20261231T220000'));
  assert.ok(texte.includes('DTEND;TZID=Europe/Brussels:20270101T000000'), 'fin à 24:00 : minuit le lendemain');
  assert.ok(texte.includes('SUMMARY:Réveillon\\; fête\\, été\\nsuite'));
  for (const l of texte.split('\r\n')) assert.ok(Buffer.byteLength(l, 'utf8') <= 75, `ligne trop longue : ${l}`);
  assert.ok(!/[^\r]\n/.test(texte), 'fins de ligne CRLF seulement');
  const deplie = texte.replace(/\r\n /g, '');
  assert.ok(deplie.includes(`LOCATION:${'Salle « Écureuil » '.repeat(8)}`), 'repli sans perte ni caractère coupé');
});

let r1;
test('participants : collègues de l’entité seulement ; gardés et montrés au demandeur', async () => {
  assert.equal((await agent.post('/api/reservations', corps(immediate, { participants: [agentB.id] }))).body.code, 'PARTICIPANT_INVALIDE');
  const r = await agent.post('/api/reservations', corps(immediate, { participants: [invite1.id, invite2.id, agent.id] }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  r1 = r.body.data;
  assert.deepEqual(r1.participants.map((p) => p.id).sort(), [agent.id, invite1.id, invite2.id].sort());
  const j = JSON.parse(getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'reservation.create' AND entity_id = ?").get(r1.id).details_json);
  assert.equal(j.participants, 3, 'le journal compte, sans nommer');
});

test('SAL-08 : confirmée tout de suite : invitation .ics aux participants (cloche et courriel) et au demandeur (courriel)', async () => {
  for (const u of [invite1, invite2]) {
    assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND evenement = 'reservation.invitation' AND objet_id = ?").get(u.id, r1.id).n, 1);
    const c = courriels(u.id, 'reservation.invitation');
    assert.equal(c.length, 1);
    assert.match(c[0].sujet, new RegExp(r1.numero));
    const f = ics(c[0]);
    assert.ok(f, 'fichier joint');
    assert.ok(f.includes(`UID:${r1.numero}@gmao`));
    assert.ok(f.includes(`DTSTART;TZID=Europe/Brussels:${MARDI.replace(/-/g, '')}T100000`));
    assert.ok(f.includes('SUMMARY:Comité\\; budget\\, 2027'));
    assert.ok(f.includes('STATUS:CONFIRMED'));
    assert.ok(!f.includes('@exemple.test'), 'aucune adresse dans le fichier');
  }
  const d = courriels(agent.id, 'reservation.invitation');
  assert.equal(d.length, 1, 'le demandeur reçoit son fichier par courriel');
  assert.ok(ics(d[0]));
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND evenement = 'reservation.invitation'").get(agent.id).n, 0, 'pas de cloche pour sa propre action');
});

test('« Ajouter à mon agenda » : fichier .ics pour le demandeur et qui gère ; personne d’autre', async () => {
  const r = await fetch(`${srv.base}/api/reservations/${r1.id}/ical`, { headers: { Cookie: agent.cookie } });
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /^text\/calendar/);
  assert.match(r.headers.get('content-disposition'), /attachment; filename=".*\.ics"/);
  assert.ok((await r.text()).includes(`UID:${r1.numero}@gmao`));
  assert.equal((await fetch(`${srv.base}/api/reservations/${r1.id}/ical`, { headers: { Cookie: resa.cookie } })).status, 200);
  assert.equal((await fetch(`${srv.base}/api/reservations/${r1.id}/ical`, { headers: { Cookie: invite1.cookie } })).status, 404);
  assert.equal((await fetch(`${srv.base}/api/reservations/${r1.id}/ical`, { headers: { Cookie: respB.cookie } })).status, 403);
});

test('SAL-08 : salle à validation : rien en attente ; à la confirmation, le fichier est joint à l’avis du demandeur et les participants sont invités', async () => {
  const r = await agent.post('/api/reservations', corps(avalider, { participants: [invite1.id] }));
  assert.equal(r.body.data.etat, 'en_attente');
  const avant = courriels(invite1.id, 'reservation.invitation').length;
  await resa.post(`/api/reservations/${r.body.data.id}/confirmer`, {});
  assert.equal(courriels(invite1.id, 'reservation.invitation').length, avant + 1);
  const conf2 = courriels(agent.id, 'reservation.confirmee').at(-1);
  assert.ok(ics(conf2), 'fichier joint à « confirmée »');
});

test('SAL-08 : annulation d’une réservation confirmée : les participants reçoivent le retrait du rendez-vous', async () => {
  const avant = courriels(invite2.id, 'reservation.invitation').length;
  await agent.post(`/api/reservations/${r1.id}/annuler`, { motif: null });
  const c = courriels(invite2.id, 'reservation.invitation');
  assert.equal(c.length, avant + 1);
  assert.match(c.at(-1).sujet, /annulée/);
  const f = ics(c.at(-1));
  assert.ok(f.includes('STATUS:CANCELLED') && f.includes('SEQUENCE:1') && f.includes(`UID:${r1.numero}@gmao`));
});

let flux; let ecran;
test('SEC-04 : jeton créé par qui gère, montré une fois, haché en base ; cloison ; un agent ne le peut pas', async () => {
  assert.equal((await agent.post(`/api/salles/${immediate.id}/jetons`, { type: 'flux' })).status, 403);
  assert.equal((await respB.post(`/api/salles/${immediate.id}/jetons`, { type: 'flux' })).status, 403);
  const f = await resa.post(`/api/salles/${immediate.id}/jetons`, { type: 'flux' });
  assert.equal(f.status, 201, JSON.stringify(f.body));
  flux = f.body.data;
  assert.match(flux.jeton, /^[A-Za-z0-9_-]{32}$/);
  assert.equal(flux.adresse, `/api/affichage/${flux.jeton}/salle.ics`);
  ecran = (await resa.post(`/api/salles/${immediate.id}/jetons`, { type: 'ecran' })).body.data;
  assert.equal(ecran.adresse, `/affichage/${ecran.jeton}`);
  const liste = (await resa.get(`/api/salles/${immediate.id}/jetons`)).body.data;
  assert.equal(liste.length, 2);
  assert.ok(liste.every((j) => !('jeton' in j) && !('empreinte' in j)), 'jamais rendu ensuite');
  const ligne = getDb().prepare('SELECT * FROM salle_jetons WHERE id = ?').get(flux.id);
  assert.ok(!Object.values(ligne).some((v) => String(v).includes(flux.jeton)), 'le jeton n’est pas en base');
  assert.equal(ligne.debut, flux.jeton.slice(0, 4));
  const j = getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'salle.jeton'").all().map((x) => x.details_json).join(' ');
  assert.ok(!j.includes(flux.jeton) && !j.includes(ecran.jeton), 'ni au journal');
  assert.equal((await respB.get(`/api/salles/${immediate.id}/jetons`)).status, 403);
});

test('SAL-08 : flux d’agenda public, sans session : « Réservé » et fermetures, ni objet, ni numéro, ni nom ; NL', async () => {
  const r2 = await agent.post('/api/reservations', corps(immediate, { heure_debut: '14:00', heure_fin: '15:00' }));
  assert.equal(r2.status, 201);
  const motif = (await valeurs(resa, 'motif_fermeture_salle')).travaux;
  await resa.post('/api/salles/fermetures', { salle_id: immediate.id, du: prochain(4, 20), au: prochain(4, 20), motif_id: motif });
  const anonyme = client(srv.base);
  const r = await fetch(`${srv.base}${flux.adresse}`);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /^text\/calendar/);
  const texte = await r.text();
  assert.ok(texte.includes('X-WR-CALNAME:Salle Écureuil\\, côté jardin (IV-1)'));
  assert.ok(texte.includes('SUMMARY:Réservé'));
  assert.ok(texte.includes('SUMMARY:Fermée (Travaux)'));
  assert.ok(!texte.includes('Comité') && !texte.includes(r2.body.data.numero) && !texte.includes('agent.inv'), 'rien de personnel');
  assert.ok((await (await fetch(`${srv.base}${flux.adresse}?lang=nl`)).text()).includes('SUMMARY:Gereserveerd'));
  assert.equal((await anonyme.get(`/api/affichage/${ecran.jeton}/salle.ics`)).status, 404, 'un jeton d’écran ne lit pas le flux');
  assert.equal((await anonyme.get(`/api/affichage/${'x'.repeat(32)}/salle.ics`)).status, 404);
});

test('SAL-10 : écran d’affichage public : occupation du jour, heures seulement ; autre type refusé', async () => {
  const aujourdhui = require('../src/services/gardes').maintenantLocal().slice(0, 10);
  getDb().prepare(`INSERT INTO reservations (entite_id, numero, annee, sequence, salle_id, demandeur_id, date, heure_debut, heure_fin, occ_debut, occ_fin, objet, nombre, configuration_id, etat)
    VALUES (?, 'TEST-RS-1', 2026, 9001, ?, ?, ?, '00:00', '24:00', ?, ?, 'Objet secret', 2, ?, 'confirmee')`)
    .run(ea.id, immediate.id, agent.id, aujourdhui, `${aujourdhui} 00:00`, `${aujourdhui} 24:00`, conf.reunion);
  const anonyme = client(srv.base);
  const e = await anonyme.get(`/api/affichage/${ecran.jeton}`);
  assert.equal(e.status, 200, JSON.stringify(e.body));
  assert.equal(e.body.data.salle.code, 'IV-1');
  assert.equal(e.body.data.occupee, 1);
  assert.equal(e.body.data.jusqua, '24:00');
  assert.deepEqual(Object.keys(e.body.data.occupations[0]).sort(), ['debut', 'etat', 'fin']);
  assert.ok(!JSON.stringify(e.body).includes('Objet secret') && !JSON.stringify(e.body).includes('TEST-RS-1'));
  assert.equal((await anonyme.get(`/api/affichage/${flux.jeton}`)).status, 404, 'un jeton de flux n’ouvre pas l’écran');
});

test('révocation : tout de suite 404 ; salle désactivée ou module éteint : 404 ; MCP', async () => {
  const anonyme = client(srv.base);
  const prep = await call(resa, 'prepare_revoquer_jeton_salle', { id: flux.id });
  assert.ok(JSON.stringify(prep).includes(flux.jeton.slice(0, 4)));
  assert.ok(!JSON.stringify(prep).includes(flux.jeton), 'le résumé ne montre pas le jeton');
  const rv = await resa.del(`/api/salles/jetons/${flux.id}`);
  assert.equal(rv.body.data.actif, 0);
  assert.equal((await anonyme.get(flux.adresse)).status, 404);
  assert.equal((await resa.del(`/api/salles/jetons/${flux.id}`)).body.code, 'JETON_REVOQUE');
  assert.equal((await respB.del(`/api/salles/jetons/${ecran.id}`)).status, 403, 'cloison');
  await admin.put('/api/modules/salles', { actif: 0 });
  assert.equal((await anonyme.get(`/api/affichage/${ecran.jeton}`)).status, 404);
  await admin.put('/api/modules/salles', { actif: 1 });
  assert.equal((await anonyme.get(`/api/affichage/${ecran.jeton}`)).status, 200);
  const m = await call(resa, 'create_jeton_salle', { id: avalider.id, type: 'ecran' });
  assert.match(m.data.jeton, /^[A-Za-z0-9_-]{32}$/);
  assert.equal((await call(resa, 'list_jetons_salle', { id: avalider.id })).data.length, 1);
  await resa.del(`/api/salles/${avalider.id}`, { motif: 'Travaux longs' });
  assert.equal((await anonyme.get(m.data.adresse.replace(/^\/affichage/, '/api/affichage'))).status, 404, 'salle désactivée');
});
