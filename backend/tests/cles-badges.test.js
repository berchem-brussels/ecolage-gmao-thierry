/**
 * 0.29.0 (étape 24, point 3) : clés et badges des salles (SAL-09) : inscrits par qui gère les salles, avec leur seul
 * numéro ; remis pour une réservation de leur salle à une personne de l'entité ; une remise ouverte par clé ; retour ;
 * retard signalé une fois (cloche et courriel à qui gère et à qui a la clé) ; fiche de la réservation ; export ; MCP ;
 * cloison entre entités ; journal sans nom de personne.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const cles = require('../src/services/cles-salles');
const { maintenantLocal } = require('../src/services/gardes');

let srv; let admin; let ea; let eb; let resa; let resp; let agent; let collegue; let agentB; let respB;
let conf; let salle; let autre; let reservation; let reservationAutre;

function prochain(jour, n = 7) {
  let d = new Date(Date.now() + n * 86400000);
  while ((d.getUTCDay() || 7) !== jour) d = new Date(d.getTime() + 86400000);
  return d.toISOString().slice(0, 10);
}
const MERCREDI = prochain(3, 20);
const SEMAINE = [1, 2, 3, 4, 5].map((jour) => ({ jour, debut: '08:00', fin: '18:00' }));
const call = async (c, name, args = {}) => JSON.parse((await c.mcp('tools/call', { name, arguments: args })).body.result.content[0].text);
const dansHeures = (h) => maintenantLocal(new Date(Date.now() + h * 3600000));

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resa = await person(srv.base, admin, 'resa.cle@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  resp = await person(srv.base, admin, 'resp.cle@exemple.test', ea.id, [[ea.id, 'responsable']]);
  agent = await person(srv.base, admin, 'agent.cle@exemple.test', ea.id);
  collegue = await person(srv.base, admin, 'collegue.cle@exemple.test', ea.id);
  agentB = await person(srv.base, admin, 'agent.cleb@exemple.test', eb.id);
  respB = await person(srv.base, admin, 'resp.cleb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'CL', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  const local = async (code, nom) => (await resp.post('/api/lieux', { nature: 'local', code, nom_fr: nom, nom_nl: `${nom} NL`, parent_id: site.id, type_id: type })).body.data;
  conf = Object.fromEntries((await resp.get('/api/listes-valeurs?liste=configuration_salle&limit=200')).body.data.map((v) => [v.code, v.id]));
  salle = (await resa.post('/api/salles', { lieu_id: (await local('CL-1', 'Salle Chêne')).id, capacites: [{ configuration_id: conf.reunion, capacite: 20 }],
    horaires: SEMAINE, mode_confirmation: 'immediate' })).body.data;
  autre = (await resa.post('/api/salles', { lieu_id: (await local('CL-2', 'Salle Tilleul')).id, capacites: [{ configuration_id: conf.reunion, capacite: 20 }],
    horaires: SEMAINE, mode_confirmation: 'immediate' })).body.data;
  const corps = (s) => ({ salle_id: s.id, date: MERCREDI, heure_debut: '10:00', heure_fin: '12:00', objet: 'Comité', nombre: 6, configuration_id: conf.reunion,
    beneficiaire: 'interne', services: [] });
  reservation = (await agent.post('/api/reservations', corps(salle))).body.data;
  reservationAutre = (await agent.post('/api/reservations', corps(autre))).body.data;
  assert.equal(reservation.etat, 'confirmee');
});
after(() => srv.stop());

let cle; let badge;
test('inscrire une clé et un badge : numéro seul, unique par type ; réservé à qui gère les salles ; cloison', async () => {
  const c = await resa.post('/api/salles/cles', { salle_id: salle.id, type: 'cle', numero: 'C-12' });
  assert.equal(c.status, 201, JSON.stringify(c.body));
  cle = c.body.data;
  assert.deepEqual(Object.keys(cle).filter((k) => /nom|prenom|email|titulaire/.test(k) && !/lieu_nom/.test(k)), [], 'aucune donnée de personne sur la clé');
  badge = (await resa.post('/api/salles/cles', { salle_id: salle.id, type: 'badge', numero: 'C-12' })).body.data;
  assert.ok(badge.id, 'même numéro, autre type : admis');
  assert.equal((await resa.post('/api/salles/cles', { salle_id: salle.id, type: 'cle', numero: 'C-12' })).body.code, 'CLE_NUMERO_PRIS');
  assert.equal((await resa.post('/api/salles/cles', { salle_id: salle.id, type: 'cle', numero: 'C-12', titulaire: 'X' })).status, 400, 'aucun autre champ');
  assert.equal((await agent.get('/api/salles/cles')).status, 403, 'un agent ne gère pas les clés');
  assert.equal((await respB.get(`/api/salles/cles/${cle.id}`)).status, 403);
  assert.equal((await respB.post('/api/salles/cles', { salle_id: salle.id, type: 'cle', numero: 'X' })).status, 403);
  assert.equal((await respB.get('/api/salles/cles')).body.data.length, 0);
  const u = await resa.put(`/api/salles/cles/${cle.id}`, { numero: 'C-12b' });
  assert.equal(u.body.data.numero, 'C-12b');
  assert.equal((await resa.get('/api/salles/cles?q=C-12b')).body.data.length, 1);
});

let remise;
test('remise : pour une réservation de sa salle, à une personne de l’entité, retour prévu à venir ; une remise ouverte par clé', async () => {
  const base = { cle_id: cle.id, reservation_id: reservation.id, retour_prevu_le: dansHeures(48) };
  assert.equal((await resa.post('/api/salles/remises', { ...base, retour_prevu_le: dansHeures(-2) })).body.code, 'CLE_RETOUR_PREVU');
  assert.equal((await resa.post('/api/salles/remises', { ...base, reservation_id: reservationAutre.id })).body.code, 'CLE_AUTRE_SALLE');
  assert.equal((await resa.post('/api/salles/remises', { ...base, user_id: agentB.id })).body.code, 'CLE_PERSONNE');
  assert.equal((await respB.post('/api/salles/remises', base)).status, 403);
  const r = await resa.post('/api/salles/remises', base);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  remise = r.body.data;
  assert.equal(remise.user_id, agent.id, 'par défaut, le demandeur');
  assert.equal(remise.etat, 'en_cours');
  assert.equal((await resa.post('/api/salles/remises', { ...base, user_id: collegue.id })).body.code, 'CLE_DEJA_REMISE');
  assert.equal((await resa.del(`/api/salles/cles/${cle.id}`, { motif: 'Perdue' })).body.code, 'CLE_REMISE');
  const liste = (await resa.get('/api/salles/cles')).body.data.find((k) => k.id === cle.id);
  assert.equal(liste.remise.id, remise.id);
  // Règle 5 : la fiche de la réservation montre la clé remise, au demandeur aussi.
  const fiche = (await agent.get(`/api/reservations/${reservation.id}`)).body.data;
  assert.deepEqual(fiche.cles.map((x) => [x.numero, x.etat]), [['C-12b', 'en_cours']]);
  // Badge remis au collègue (une autre personne que le demandeur).
  const b = await resa.post('/api/salles/remises', { cle_id: badge.id, reservation_id: reservation.id, user_id: collegue.id, retour_prevu_le: dansHeures(72) });
  assert.equal(b.body.data.user_id, collegue.id);
});

test('retard : signalé une seule fois, à qui gère et à qui a la clé ; liste « en retard » ; retour noté', async () => {
  getDb().prepare('UPDATE cle_remises SET remise_le = ?, retour_prevu_le = ? WHERE id = ?').run(dansHeures(-5), dansHeures(-1), remise.id);
  assert.equal(cles.verifierRetards(), 1);
  assert.equal(cles.verifierRetards(), 0, 'une seule fois');
  const avis = getDb().prepare("SELECT user_id, lien FROM notifications WHERE evenement = 'cle.retard' ORDER BY user_id").all();
  assert.deepEqual(avis.map((a) => a.user_id).sort(), [resa.id, resp.id, agent.id].sort());
  assert.ok(avis.find((a) => a.user_id === agent.id).lien.startsWith('/reservations?reservation='));
  assert.ok(avis.find((a) => a.user_id === resa.id).lien.startsWith('/cles?remise='));
  const c = getDb().prepare("SELECT sujet FROM courriels WHERE evenement = 'cle.retard' AND user_id = ?").get(agent.id);
  assert.match(c.sujet, /C-12b/);
  const enRetard = (await resa.get('/api/salles/remises?etat=en_retard')).body.data;
  assert.deepEqual(enRetard.map((m) => m.id), [remise.id]);
  assert.equal((await resa.get('/api/salles/remises?etat=en_cours')).body.data.length, 2);
  const rv = await resa.post(`/api/salles/remises/${remise.id}/retour`, {});
  assert.equal(rv.body.data.etat, 'rendue');
  assert.equal((await resa.post(`/api/salles/remises/${remise.id}/retour`, {})).body.code, 'CLE_DEJA_RENDUE');
  const j = getDb().prepare("SELECT details_json AS detail FROM audit_log WHERE action = 'cle.retour'").get();
  assert.equal(JSON.parse(j.detail).en_retard, 1);
  assert.equal((await respB.post(`/api/salles/remises/${remise.id}/retour`, {})).status, 403);
});

test('module « salles » éteint : aucun retard signalé', async () => {
  const b = getDb().prepare('SELECT id FROM cle_remises WHERE cle_id = ?').get(badge.id);
  getDb().prepare('UPDATE cle_remises SET remise_le = ?, retour_prevu_le = ? WHERE id = ?').run(dansHeures(-5), dansHeures(-1), b.id);
  const reglage = (v) => getDb().prepare("INSERT INTO app_settings (key, value) VALUES ('module.salles', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(v);
  reglage('0');
  try { assert.equal(cles.verifierRetards(), 0); } finally { reglage('1'); }
  assert.equal(cles.verifierRetards(), 1);
});

test('export des remises (CSV) ; journal sans nom de personne', async () => {
  const res = await fetch(`${srv.base}/api/salles/remises/export?etat=toutes&format=csv`, { headers: { Cookie: resa.cookie } });
  assert.equal(res.status, 200);
  const texte = await res.text();
  assert.match(texte, /Type;Clé ou badge;Salle;Réservation;Personne;Remise le;À rendre le;Rendue le;État/);
  assert.match(texte, /C-12b/);
  assert.match(texte, /Rendue/);
  assert.match(texte, /En retard/);
  assert.equal((await fetch(`${srv.base}/api/salles/remises/export?format=csv`, { headers: { Cookie: agent.cookie } })).status, 403);
  const details = getDb().prepare("SELECT details_json AS detail FROM audit_log WHERE action LIKE 'cle.%'").all().map((x) => x.detail).join(' ');
  assert.ok(!/Prénom|Nom|exemple\.test/.test(details), 'jamais le nom ni l’adresse de la personne');
});

test('MCP : inscrire, remettre, rendre, désactiver (en deux appels)', async () => {
  const k = await call(resa, 'create_cle_salle', { salle_id: autre.id, type: 'cle', numero: 'T-1' });
  assert.equal(k.data.numero, 'T-1');
  const m = await call(resa, 'create_remise_cle', { cle_id: k.data.id, reservation_id: reservationAutre.id, retour_prevu_le: dansHeures(24) });
  assert.equal(m.data.etat, 'en_cours');
  assert.equal((await call(resa, 'list_remises_cles', { reservation_id: reservationAutre.id })).data.rows.length, 1);
  assert.equal((await call(respB, 'get_remise_cle', { id: m.data.id })).code, 'FORBIDDEN');
  assert.equal((await call(resa, 'rendre_cle', { id: m.data.id })).data.etat, 'rendue');
  const p = await call(resa, 'prepare_deactivate_cle_salle', { id: k.data.id, motif: 'Remplacée' });
  assert.equal(p.data.cle.numero, 'T-1');
  const d = await call(resa, 'confirm_deactivate_cle_salle', { confirmation_token: p.data.confirmation_token });
  assert.equal(d.data.is_active, 0);
  assert.equal((await call(resa, 'create_remise_cle', { cle_id: k.data.id, reservation_id: reservationAutre.id, retour_prevu_le: dansHeures(24) })).code, 'CLE_INACTIVE');
});
