/**
 * Réservations de salles (0.27.0, étape 23, point 2 ; SAL-03 à 06, 12, 13) : création (règles, capacité, bénéficiaire
 * tiers, services liés, numéro par entité), confirmation immédiate ou validation, refus des doubles réservations
 * (tampons compris), recherche et semaine qui en tiennent compte, décision, annulation (délai, gestionnaire avec motif),
 * avis et courriels, cloison, journal sans texte libre, export, MCP, module éteint.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');

let srv;
let admin;
let ea;
let eb;
let resa;
let resp;
let agent;
let agent2;
let agentB;
let respB;
let conf;
let serv;
let immediate;
let avalider;
let salleB;
let confB;

/** Date AAAA-MM-JJ du prochain jour ISO voulu (1 = lundi), au moins n jours plus tard. */
function prochain(jour, n = 7) {
  let d = new Date(Date.now() + n * 86400000);
  while ((d.getUTCDay() || 7) !== jour) d = new Date(d.getTime() + 86400000);
  return d.toISOString().slice(0, 10);
}
const MERCREDI = prochain(3);
const JEUDI = prochain(4);
const valeurs = async (c, liste) => Object.fromEntries((await c.get(`/api/listes-valeurs?liste=${liste}&limit=200`)).body.data.map((v) => [v.code, v.id]));
const call = async (c, name, args = {}) => JSON.parse((await c.mcp('tools/call', { name, arguments: args })).body.result.content[0].text);
const SEMAINE = [1, 2, 3, 4, 5].map((jour) => ({ jour, debut: '08:00', fin: '18:00' }));
const corps = (salle, extra = {}) => ({ salle_id: salle.id, date: MERCREDI, heure_debut: '10:00', heure_fin: '12:00', objet: 'Réunion de service', nombre: 8,
  configuration_id: conf.reunion, ...extra });
const notifs = (userId, ev) => getDb().prepare('SELECT * FROM notifications WHERE user_id = ? AND evenement = ? ORDER BY id').all(userId, ev);
const courriels = (userId, ev) => getDb().prepare('SELECT * FROM courriels WHERE user_id = ? AND evenement = ? ORDER BY id').all(userId, ev);

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resa = await person(srv.base, admin, 'resa.res@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  resp = await person(srv.base, admin, 'resp.res@exemple.test', ea.id, [[ea.id, 'responsable']]);
  agent = await person(srv.base, admin, 'agent.res@exemple.test', ea.id);
  agent2 = await person(srv.base, admin, 'agent2.res@exemple.test', ea.id);
  agentB = await person(srv.base, admin, 'agent.resb@exemple.test', eb.id);
  respB = await person(srv.base, admin, 'resp.resb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'RS', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  const l1 = (await resp.post('/api/lieux', { nature: 'local', code: 'RS-1', nom_fr: 'Salle Alpha', nom_nl: 'Zaal Alpha', parent_id: site.id, type_id: type })).body.data;
  const l2 = (await resp.post('/api/lieux', { nature: 'local', code: 'RS-2', nom_fr: 'Salle Bêta', nom_nl: 'Zaal Bèta', parent_id: site.id, type_id: type })).body.data;
  conf = await valeurs(resp, 'configuration_salle');
  serv = await valeurs(resp, 'service_salle');
  immediate = (await resa.post('/api/salles', { lieu_id: l1.id, capacites: [{ configuration_id: conf.reunion, capacite: 12 }, { configuration_id: conf.theatre, capacite: 40 }],
    horaires: SEMAINE, mode_confirmation: 'immediate', tampon_apres_min: 30, annulation_delai_h: 24 })).body.data;
  avalider = (await resa.post('/api/salles', { lieu_id: l2.id, capacites: [{ configuration_id: conf.reunion, capacite: 30 }], horaires: SEMAINE, annulation_delai_h: 720 })).body.data;
  assert.ok(immediate && avalider, 'salles créées');
  const typeB = (await respB.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  const siteB = (await respB.post('/api/lieux', { nature: 'site', code: 'RB', nom_fr: 'Centre', nom_nl: 'Centrum' })).body.data;
  const lB = (await respB.post('/api/lieux', { nature: 'local', code: 'RB-1', nom_fr: 'Salle B', nom_nl: 'Zaal B', parent_id: siteB.id, type_id: typeB })).body.data;
  confB = await valeurs(respB, 'configuration_salle');
  salleB = (await respB.post('/api/salles', { lieu_id: lB.id, capacites: [{ configuration_id: confB.reunion, capacite: 10 }], horaires: SEMAINE, mode_confirmation: 'immediate' })).body.data;
});
after(() => srv.stop());

let r1;
test('salle à confirmation immédiate : confirmée, numéro RS de l’entité, services liés, rien à valider', async () => {
  const r = await agent.post('/api/reservations', corps(immediate, { services: [serv.installation, serv.cles], services_remarque: 'Tables en U.' }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  r1 = r.body.data;
  assert.equal(r1.etat, 'confirmee');
  const code = getDb().prepare('SELECT code FROM entites WHERE id = ?').get(ea.id).code;
  assert.match(r1.numero, new RegExp(`^${code}-RS-\\d{4}-00001$`));
  assert.deepEqual(r1.services.map((s) => s.code).sort(), ['cles', 'installation']);
  assert.equal(r1.beneficiaire, 'interne');
  assert.equal(r1.peut_annuler, 1);
  assert.equal(r1.peut_decider, 0);
  assert.equal(notifs(resa.id, 'reservation.a_valider').length, 0);
  const j = JSON.parse(getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'reservation.create' AND entity_id = ?").get(r1.id).details_json);
  assert.equal(j.numero, r1.numero);
  assert.ok(!JSON.stringify(j).includes('Réunion de service') && !JSON.stringify(j).includes('Tables'), 'pas de texte libre au journal');
});

test('règles du créneau, configuration, capacité, bénéficiaire tiers ; refus clairs', async () => {
  const samedi = prochain(6);
  const r = await agent.post('/api/reservations', corps(immediate, { date: samedi }));
  assert.equal(r.body.code, 'RESERVATION_HORS_REGLES');
  assert.deepEqual(r.body.details.motifs, ['fermee']);
  assert.deepEqual((await agent.post('/api/reservations', corps(immediate, { heure_fin: '10:15' }))).body.details.motifs, ['duree']);
  assert.equal((await agent.post('/api/reservations', corps(immediate, { date: '2020-01-08' }))).body.code, 'CRENEAU_PASSE');
  assert.equal((await agent.post('/api/reservations', corps(immediate, { configuration_id: conf.banquet }))).body.code, 'RESERVATION_CONFIGURATION');
  const cap = await agent.post('/api/reservations', corps(immediate, { nombre: 13, heure_debut: '14:00', heure_fin: '15:00' }));
  assert.equal(cap.body.code, 'RESERVATION_CAPACITE');
  assert.equal(cap.body.details.capacite, 12);
  assert.equal((await agent.post('/api/reservations', corps(immediate, { beneficiaire: 'tiers', beneficiaire_nom: '  ', heure_debut: '14:00', heure_fin: '15:00' }))).body.code, 'RESERVATION_BENEFICIAIRE');
  assert.equal((await agent.post('/api/reservations', corps(immediate, { objet: '' }))).status, 400);
  const confB2 = await valeurs(respB, 'service_salle');
  assert.equal((await agent.post('/api/reservations', corps(immediate, { services: [confB2.cles], heure_debut: '14:00', heure_fin: '15:00' }))).body.code, 'VALEUR_INVALIDE');
  assert.equal((await agent.post('/api/reservations', corps(salleB))).body.code, 'FORBIDDEN', 'salle de l’autre entité');
  const t = await agent2.post('/api/reservations', corps(immediate, { nombre: 35, configuration_id: conf.theatre, heure_debut: '15:00', heure_fin: '17:00',
    beneficiaire: 'tiers', beneficiaire_nom: 'Club de photo', beneficiaire_contact: 'contact@club.exemple' }));
  assert.equal(t.status, 201, JSON.stringify(t.body));
  assert.equal(t.body.data.beneficiaire_nom, 'Club de photo');
  const j = getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'reservation.create' AND entity_id = ?").get(t.body.data.id).details_json;
  assert.ok(!j.includes('Club') && !j.includes('contact@'), 'bénéficiaire hors du journal');
  assert.equal(JSON.parse(j).tiers, 1);
});

test('aucune double réservation : chevauchement et tampon après refusés, sans dire par qui ; un autre jour passe', async () => {
  const c = await agent2.post('/api/reservations', corps(immediate, { heure_debut: '11:00', heure_fin: '13:00' }));
  assert.equal(c.body.code, 'RESERVATION_CONFLIT');
  assert.deepEqual(c.body.details.occupe, [{ date: MERCREDI, debut: '10:00', fin: '12:00' }]);
  assert.ok(!JSON.stringify(c.body).includes('agent.res'), 'personne nommée');
  // Rangement de 30 min après 12:00 : 12:15 est encore pris, 12:30 est libre.
  assert.equal((await agent2.post('/api/reservations', corps(immediate, { heure_debut: '12:15', heure_fin: '13:00' }))).body.code, 'RESERVATION_CONFLIT');
  const ok = await agent2.post('/api/reservations', corps(immediate, { heure_debut: '12:30', heure_fin: '13:30' }));
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  assert.equal((await agent2.post('/api/reservations', corps(immediate, { date: JEUDI }))).status, 201);
});

test('recherche et semaine tiennent compte des réservations ; détails au demandeur et au gestionnaire seulement', async () => {
  const ids = async (q) => (await agent2.get(`/api/salles/recherche?${q}`)).body.data.map((s) => s.id);
  assert.ok(!(await ids(`date=${MERCREDI}&debut=10:30&fin=11:30`)).includes(immediate.id), 'occupée');
  assert.ok((await ids(`date=${MERCREDI}&debut=10:30&fin=11:30`)).includes(avalider.id));
  assert.ok((await ids(`date=${MERCREDI}&debut=08:00&fin=09:30`)).includes(immediate.id));
  const jour = async (c) => (await c.get(`/api/salles/${immediate.id}/semaine?du=${MERCREDI}`)).body.data.jours.find((j) => j.date === MERCREDI).occupations;
  const vue2 = await jour(agent2);
  const mienne = vue2.find((o) => o.debut === '12:30');
  assert.equal(mienne.mienne, 1);
  assert.ok(mienne.numero);
  const autre = vue2.find((o) => o.debut === '10:00');
  assert.deepEqual(Object.keys(autre).sort(), ['date', 'debut', 'fin'], 'heures seulement pour une réservation d’autrui');
  assert.ok((await jour(resa)).every((o) => o.numero && o.objet), 'tout pour qui gère');
});

let r2;
test('salle à validation : en attente, avis et courriel aux gestionnaires ; confirmer ou refuser, demandeur averti', async () => {
  const r = await agent.post('/api/reservations', corps(avalider, { nombre: 20 }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  r2 = r.body.data;
  assert.equal(r2.etat, 'en_attente');
  for (const g of [resa, resp]) {
    assert.equal(notifs(g.id, 'reservation.a_valider').length, 1);
    const m = courriels(g.id, 'reservation.a_valider');
    assert.equal(m.length, 1);
    assert.match(m[0].corps, /Créneau : le \d\d\/\d\d\/\d{4} de 10:00 à 12:00/);
    assert.match(m[0].corps, /RS-2 · Salle Bêta/);
  }
  assert.equal(notifs(agent2.id, 'reservation.a_valider').length, 0);
  assert.equal((await agent2.post('/api/reservations', corps(avalider, { heure_debut: '11:00', heure_fin: '11:45' }))).body.code, 'RESERVATION_CONFLIT', 'une réservation en attente bloque aussi');
  assert.equal((await agent.post(`/api/reservations/${r2.id}/confirmer`)).body.code, 'FORBIDDEN');
  assert.equal((await resa.get(`/api/reservations/${r2.id}`)).body.data.peut_decider, 1);
  const c = await resa.post(`/api/reservations/${r2.id}/confirmer`);
  assert.equal(c.body.data.etat, 'confirmee');
  assert.equal(notifs(agent.id, 'reservation.confirmee').length, 1);
  assert.match(courriels(agent.id, 'reservation.confirmee')[0].sujet, /confirmée/);
  assert.ok(notifs(resp.id, 'reservation.a_valider').every((n) => n.lue_le), 'alerte des autres marquée lue');
  assert.equal((await resa.post(`/api/reservations/${r2.id}/refuser`, { motif: 'Trop tard' })).body.code, 'RESERVATION_ETAT');
  // Refus avec motif : créneau libéré.
  const r3 = (await agent2.post('/api/reservations', corps(avalider, { date: JEUDI }))).body.data;
  assert.equal((await resa.post(`/api/reservations/${r3.id}/refuser`, {})).status, 400);
  const f = await resa.post(`/api/reservations/${r3.id}/refuser`, { motif: 'Salle prise par le collège.' });
  assert.equal(f.body.data.etat, 'refusee');
  assert.equal(f.body.data.motif, 'Salle prise par le collège.');
  assert.equal(notifs(agent2.id, 'reservation.refusee').length, 1);
  assert.equal((await agent.post('/api/reservations', corps(avalider, { date: JEUDI }))).status, 201, 'créneau libéré');
});

test('annulation : le demandeur dans le délai ; hors délai refusé ; le gestionnaire avec motif, demandeur averti ; créneau libéré', async () => {
  // Salle immédiate, délai 24 h : la réservation de mercredi est annulable par son demandeur.
  assert.equal((await agent2.post(`/api/reservations/${r1.id}/annuler`, {})).status, 404, 'réservation d’autrui invisible');
  const a = await agent.post(`/api/reservations/${r1.id}/annuler`, {});
  assert.equal(a.body.data.etat, 'annulee');
  assert.equal(notifs(agent.id, 'reservation.annulee').length, 0, 'personne n’est averti de sa propre action');
  assert.equal((await agent2.post('/api/reservations', corps(immediate, { heure_debut: '10:00', heure_fin: '12:00' }))).status, 201, 'créneau libéré');
  // Salle à validation, délai 720 h (30 jours) : mercredi prochain est déjà trop proche.
  const h = await agent.post(`/api/reservations/${r2.id}/annuler`, {});
  assert.equal(h.body.code, 'RESERVATION_DELAI_ANNULATION');
  assert.ok(h.body.details.jusqu_au < `${MERCREDI} 10:00`);
  assert.equal((await agent.get(`/api/reservations/${r2.id}`)).body.data.peut_annuler, 0);
  assert.equal((await resa.post(`/api/reservations/${r2.id}/annuler`, {})).body.code, 'RESERVATION_MOTIF');
  const g = await resa.post(`/api/reservations/${r2.id}/annuler`, { motif: 'Fuite de toiture.' });
  assert.equal(g.body.data.etat, 'annulee');
  assert.equal(notifs(agent.id, 'reservation.annulee').length, 1);
  assert.equal(courriels(agent.id, 'reservation.annulee').length, 1);
  assert.equal(JSON.parse(getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'reservation.cancel' AND entity_id = ?").get(r2.id).details_json).par, 'gestionnaire');
  assert.equal((await agent.post(`/api/reservations/${r2.id}/annuler`, {})).body.code, 'RESERVATION_ETAT');
});

test('listes : les miennes pour tous, l’entité et « à valider » pour qui gère ; cloison ; filtres', async () => {
  const mes = (await agent.get('/api/reservations')).body.data;
  assert.ok(mes.length >= 2 && mes.every((r) => r.demandeur.id === agent.id));
  assert.equal((await agent.get('/api/reservations?perimetre=entite')).body.code, 'FORBIDDEN');
  const ent = (await resa.get('/api/reservations?perimetre=entite&limit=200')).body;
  assert.ok(ent.data.length > mes.length);
  assert.equal((await resa.get(`/api/reservations?perimetre=entite&salle_id=${avalider.id}&etat=refusee`)).body.data.length, 1);
  assert.ok((await resa.get('/api/reservations?perimetre=entite&q=photo')).body.data.every((r) => r.beneficiaire_nom === 'Club de photo'));
  const enAttente = (await agent2.post('/api/reservations', corps(avalider, { heure_debut: '14:00', heure_fin: '15:00' }))).body.data;
  const av = (await resa.get('/api/reservations?perimetre=a_valider')).body.data;
  assert.ok(av.some((r) => r.id === enAttente.id) && av.every((r) => r.etat === 'en_attente' && r.peut_decider === 1));
  assert.equal((await agentB.get(`/api/reservations/${enAttente.id}`)).body.code, 'FORBIDDEN');
  assert.equal((await respB.get('/api/reservations?perimetre=entite')).body.data.length, 0);
  // Numérotation propre à l'autre entité.
  const b = await agentB.post('/api/reservations', { salle_id: salleB.id, date: MERCREDI, heure_debut: '10:00', heure_fin: '11:00', objet: 'Réunion', nombre: 4, configuration_id: confB.reunion });
  assert.equal(b.status, 201, JSON.stringify(b.body));
  assert.match(b.body.data.numero, /-RS-\d{4}-00001$/);
});

test('export de la liste (qui gère) : numéro, salle, état, bénéficiaire ; jamais le contact d’un tiers', async () => {
  const res = await fetch(`${srv.base}/api/reservations/export?perimetre=entite&format=csv`, { headers: { Cookie: resa.cookie } });
  assert.equal(res.status, 200);
  const texte = await res.text();
  assert.match(texte, /Numéro;Date;Début;Fin;Salle/);
  assert.match(texte, /Club de photo/);
  assert.ok(!texte.includes('contact@club'), 'contact non exporté');
  assert.match(texte, /Confirmée|Annulée/);
  assert.equal((await fetch(`${srv.base}/api/reservations/export?perimetre=entite&format=csv`, { headers: { Cookie: agent.cookie } })).status, 403);
});

test('MCP : rechercher puis réserver, annuler en deux appels ; module éteint : tout refusé', async () => {
  const libre = await call(agent2, 'rechercher_salles', { date: JEUDI, debut: '16:00', fin: '17:00', personnes: 5 });
  assert.ok(libre.data.rows.some((s) => s.id === immediate.id));
  const c = await call(agent2, 'create_reservation', corps(immediate, { date: JEUDI, heure_debut: '16:00', heure_fin: '17:00', nombre: 5 }));
  assert.equal(c.data.etat, 'confirmee');
  assert.equal(getDb().prepare("SELECT channel FROM audit_log WHERE action = 'reservation.create' AND entity_id = ?").get(c.data.id).channel, 'mcp');
  const p = await call(agent2, 'prepare_annuler_reservation', { id: c.data.id });
  assert.equal(p.data.reservation.numero, c.data.numero);
  assert.equal((await call(agent2, 'confirm_annuler_reservation', { confirmation_token: p.data.confirmation_token })).data.etat, 'annulee');
  assert.equal((await admin.put('/api/modules/salles', { actif: 0 })).status, 200);
  try {
    assert.equal((await agent.get('/api/reservations')).body.code, 'MODULE_DISABLED');
    assert.equal((await agent.post('/api/reservations', corps(immediate, { date: JEUDI, heure_debut: '08:00', heure_fin: '09:00' }))).body.code, 'MODULE_DISABLED');
    const noms = (await agent.mcp('tools/list', {})).body.result.tools.map((t) => t.name);
    assert.ok(!noms.includes('create_reservation') && !noms.includes('list_reservations'));
    assert.ok(!(await agent.get('/api/notifications/preferences')).body.data.evenements.some((e) => e.code.startsWith('reservation.')), 'avis retirés avec le module');
  } finally {
    assert.equal((await admin.put('/api/modules/salles', { actif: 1 })).status, 200);
  }
  const prefs = (await resa.get('/api/notifications/preferences')).body.data.evenements.map((e) => e.code);
  assert.ok(prefs.includes('reservation.a_valider') && prefs.includes('reservation.confirmee'));
  assert.ok(!(await agent.get('/api/notifications/preferences')).body.data.evenements.some((e) => e.code === 'reservation.a_valider'), 'pas pour le demandeur');
});

// 0.27.0 (point 3 ; SAL-04) : séries.
test('séries : dates hebdomadaires et mensuelles, changement d’heure sans effet, bornes (366 jours, 52 dates)', () => {
  const { datesSerie } = require('../src/services/reservations');
  // Passage à l'heure d'été le 28/03/2027 : la date du mercredi suivant reste un mercredi, l'heure murale ne bouge pas.
  assert.deepEqual(datesSerie('2027-03-17', 'hebdomadaire', '2027-04-07'), ['2027-03-17', '2027-03-24', '2027-03-31', '2027-04-07']);
  assert.deepEqual(datesSerie('2027-10-20', 'hebdomadaire', '2027-11-03'), ['2027-10-20', '2027-10-27', '2027-11-03'], 'retour à l’heure d’hiver le 31/10');
  assert.deepEqual(datesSerie('2027-01-31', 'mensuelle', '2027-06-30'), ['2027-01-31', '2027-03-31', '2027-05-31'], 'mois sans 31 sautés');
  assert.deepEqual(datesSerie('2027-01-15', 'mensuelle', '2027-03-15'), ['2027-01-15', '2027-02-15', '2027-03-15']);
  assert.throws(() => datesSerie('2027-01-15', 'hebdomadaire', '2027-01-08'), (e) => e.code === 'SERIE_DATES');
  assert.throws(() => datesSerie('2027-01-01', 'hebdomadaire', '2028-01-05'), (e) => e.code === 'SERIE_DATES', 'plus de 366 jours');
  assert.throws(() => datesSerie('2027-01-01', 'hebdomadaire', '2027-12-31'), (e) => e.code === 'SERIE_TROP_LONGUE' && e.details.dates === 53);
});

test('série : aperçu des dates en conflit avant confirmation, dates écartées, un numéro par date ; série vide refusée', async () => {
  const premier = prochain(2, 14);
  const troisieme = require('../src/services/reservations').decaler(premier, '00:00', 14 * 1440).slice(0, 10);
  assert.equal((await agent.post('/api/reservations', corps(immediate, { date: troisieme, heure_debut: '14:00', heure_fin: '15:00' }))).status, 201);
  const serie = corps(immediate, { date: premier, heure_debut: '14:00', heure_fin: '16:00', objet: 'Cours de néerlandais', repetition: { frequence: 'hebdomadaire', jusqu_au: require('../src/services/reservations').decaler(premier, '00:00', 21 * 1440).slice(0, 10) } });
  const a = await agent2.post('/api/reservations/serie/apercu', serie);
  assert.equal(a.status, 200, JSON.stringify(a.body));
  assert.equal(a.body.data.dates.length, 4);
  assert.deepEqual(a.body.data.dates.map((d) => d.motifs.join(',')), ['', '', 'occupee', '']);
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM reservations WHERE objet = ?').get('Cours de néerlandais').n, 0, 'l’aperçu n’enregistre rien');
  const s = await agent2.post('/api/reservations/serie', serie);
  assert.equal(s.status, 201, JSON.stringify(s.body));
  assert.equal(s.body.data.creees.length, 3);
  assert.deepEqual(s.body.data.ecartees.map((d) => d.date), [troisieme]);
  assert.equal(new Set(s.body.data.creees.map((r) => r.numero)).size, 3);
  assert.ok(s.body.data.creees.every((r) => r.serie_id === s.body.data.serie.id && r.heure_debut === '14:00' && r.serie_frequence === 'hebdomadaire'));
  assert.ok(getDb().prepare("SELECT 1 FROM audit_log WHERE action = 'reservation.serie' AND entity_id = ?").get(s.body.data.serie.id));
  // Série au jour où la salle est fermée : rien de possible.
  const samedi = prochain(6, 14);
  const v = await agent2.post('/api/reservations/serie', { ...serie, date: samedi, repetition: { frequence: 'hebdomadaire', jusqu_au: require('../src/services/reservations').decaler(samedi, '00:00', 14 * 1440).slice(0, 10) } });
  assert.equal(v.body.code, 'SERIE_VIDE');
  assert.ok(v.body.details.dates.every((d) => d.motifs.includes('fermee')));
  // Annuler la série depuis la deuxième date : la première reste.
  const [r1s, r2s] = s.body.data.creees;
  const an = await agent2.post(`/api/reservations/${r2s.id}/annuler`, { serie: 1 });
  assert.equal(an.body.data.traitees, 2);
  assert.equal((await agent2.get(`/api/reservations/${r1s.id}`)).body.data.etat, 'confirmee');
});

test('série à valider : un seul avis aux gestionnaires ; confirmer la série confirme les suivantes, un seul avis au demandeur', async () => {
  const premier = prochain(1, 14);
  const avant = notifs(resa.id, 'reservation.a_valider').length;
  const avantD = notifs(agent2.id, 'reservation.confirmee').length;
  const s = await agent2.post('/api/reservations/serie', corps(avalider, { date: premier, heure_debut: '08:00', heure_fin: '09:00',
    repetition: { frequence: 'hebdomadaire', jusqu_au: require('../src/services/reservations').decaler(premier, '00:00', 14 * 1440).slice(0, 10) } }));
  assert.equal(s.status, 201, JSON.stringify(s.body));
  assert.ok(s.body.data.creees.every((r) => r.etat === 'en_attente'));
  assert.equal(notifs(resa.id, 'reservation.a_valider').length, avant + 1);
  const c = await resa.post(`/api/reservations/${s.body.data.creees[0].id}/confirmer`, { serie: 1 });
  assert.equal(c.body.data.traitees, 3);
  for (const r of s.body.data.creees) assert.equal((await agent2.get(`/api/reservations/${r.id}`)).body.data.etat, 'confirmee');
  assert.equal(notifs(agent2.id, 'reservation.confirmee').length, avantD + 1);
  // Le demandeur ne peut annuler (délai de 720 h) : refusé ; le gestionnaire annule la série avec un motif.
  assert.equal((await agent2.post(`/api/reservations/${s.body.data.creees[0].id}/annuler`, { serie: 1 })).body.code, 'RESERVATION_DELAI_ANNULATION');
  const avantA = notifs(agent2.id, 'reservation.annulee').length;
  const g = await resa.post(`/api/reservations/${s.body.data.creees[0].id}/annuler`, { serie: 1, motif: 'Salle fermée pour travaux.' });
  assert.equal(g.body.data.traitees, 3);
  assert.equal(notifs(agent2.id, 'reservation.annulee').length, avantA + 1, 'un seul avis pour la série');
});

test('« Mes réservations » à venir : la prochaine d’abord ; tout l’historique : la plus récente d’abord', async () => {
  const a = (await agent2.get('/api/reservations?perimetre=miennes&a_venir=1&limit=200')).body.data.map((r) => `${r.date} ${r.heure_debut}`);
  assert.ok(a.length >= 3);
  assert.deepEqual(a, [...a].sort(), 'à venir : croissant');
  const h = (await agent2.get('/api/reservations?perimetre=miennes&limit=200')).body.data.map((r) => `${r.date} ${r.heure_debut}`);
  assert.deepEqual(h, [...h].sort().reverse(), 'historique : décroissant');
});
