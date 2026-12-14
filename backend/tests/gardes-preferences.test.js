/**
 * Garde (PLA-09), préférences de notification (NOT-03) et résumé quotidien (NOT-05) ; version 0.25.0, étape 21 A,
 * point 2. Gardes : personnes admises, chevauchement, droits de lecture et d'écriture, suppression journalisée.
 * Alerte de garde : priorité absolue hors des heures de service, une fois, avis verrouillé ; rien dans les heures.
 * Préférences : cloche et courriel coupés par événement, verrous du catalogue. Résumé : avis gardés, un courriel par jour
 * après l'heure prévue, avis verrouillés toujours immédiats.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');

let srv;
let admin;
let ea;
let resp;
let gest;
let chef;
let o1;
let o2;
let agent;
let lieu;
let eclairage;

const notifs = (userId, evenement) => getDb().prepare('SELECT * FROM notifications WHERE user_id = ? AND evenement = ? ORDER BY id').all(userId, evenement);
const courriels = (userId, evenement) => getDb().prepare('SELECT * FROM courriels WHERE user_id = ? AND evenement = ? ORDER BY id').all(userId, evenement);
const local = (date) => require('../src/services/gardes').maintenantLocal(date);
const dans = (minutes) => local(new Date(Date.now() + minutes * 60000));
/** Horaire de l'entité : tous les jours fermés (hors des heures de service à tout moment) ; rend de quoi le rétablir. */
async function fermerTout() {
  const avant = (await resp.get('/api/horaires')).body.data;
  for (let jour = 1; jour <= 7; jour += 1) assert.equal((await resp.put(`/api/horaires/${jour}`, { debut: null, fin: null })).status, 200);
  return async () => {
    for (const h of avant) assert.equal((await resp.put(`/api/horaires/${h.jour}`, { debut: h.debut, fin: h.fin })).status, 200);
  };
}
const deposer = async (danger = 0) => (await agent.post('/api/demandes', { lieu_id: lieu, categorie_id: eclairage.id, description: 'Fuite d’eau importante au plafond de la salle 3.', danger })).body.data;

before(async () => {
  srv = await startServer();
  ({ admin, ea } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.gp@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.gp@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  chef = await person(srv.base, admin, 'chef.gp@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  o1 = await person(srv.base, admin, 'o1.gp@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.gp@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.gp@exemple.test', ea.id);
  lieu = (await resp.post('/api/lieux', { nature: 'site', code: 'GP', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
});
after(() => srv.stop());

test('gardes : personnes admises, chevauchement de la même personne refusé, plusieurs personnes en même temps, 31 jours au plus', async () => {
  assert.equal((await resp.post('/api/gardes', { user_id: agent.id, debut: '2099-01-02 18:00', fin: '2099-01-05 07:00' })).body.code, 'GARDE_PERSONNE_INVALIDE');
  const a = await resp.post('/api/gardes', { user_id: o1.id, debut: '2099-01-02 18:00', fin: '2099-01-05 07:00' });
  assert.equal(a.status, 201, JSON.stringify(a.body));
  assert.equal((await resp.post('/api/gardes', { user_id: o1.id, debut: '2099-01-04 18:00', fin: '2099-01-06 07:00' })).body.code, 'GARDE_CHEVAUCHEMENT');
  assert.equal((await resp.post('/api/gardes', { user_id: o2.id, debut: '2099-01-04 18:00', fin: '2099-01-06 07:00' })).status, 201, 'une autre personne en même temps');
  assert.equal((await resp.post('/api/gardes', { user_id: gest.id, debut: '2099-01-05 07:00', fin: '2099-01-05 08:00' })).status, 201, 'un gestionnaire peut être de garde');
  assert.equal((await resp.post('/api/gardes', { user_id: o1.id, debut: '2099-01-05 07:00', fin: '2099-01-05 07:00' })).body.code, 'GARDE_DATES');
  assert.equal((await resp.post('/api/gardes', { user_id: o1.id, debut: '2099-02-01 00:00', fin: '2099-03-05 00:00' })).body.code, 'GARDE_TROP_LONGUE');
  assert.equal((await resp.post('/api/gardes', { user_id: o1.id, debut: '2099-02-01 25:00', fin: '2099-02-02 00:00' })).status, 400);
  assert.equal((await o1.post('/api/gardes', { user_id: o1.id, debut: '2099-04-01 18:00', fin: '2099-04-02 07:00' })).status, 403);
  assert.equal((await chef.post('/api/gardes', { user_id: o1.id, debut: '2099-04-01 18:00', fin: '2099-04-02 07:00' })).status, 403);
  // Lecture : le service et le chef d'équipe voient toutes les gardes, l'ouvrier les siennes.
  const tout = (await chef.get('/api/gardes?du=2099-01-01&au=2099-01-31')).body.data;
  assert.equal(tout.length, 3);
  const miennes = (await o1.get('/api/gardes?du=2099-01-01&au=2099-01-31')).body.data;
  assert.deepEqual(miennes.map((g) => g.user_id), [o1.id]);
  assert.equal((await o1.get(`/api/gardes/${tout.find((g) => g.user_id === o2.id).id}`)).status, 404, 'la garde d’un autre n’existe pas pour lui');
  // Modification, suppression réelle, journal.
  assert.equal((await gest.put(`/api/gardes/${a.body.data.id}`, { fin: '2099-01-05 08:00' })).body.data.fin, '2099-01-05 08:00');
  assert.equal((await gest.del(`/api/gardes/${a.body.data.id}`)).status, 200);
  assert.equal((await gest.get(`/api/gardes/${a.body.data.id}`)).status, 404);
  const actions = getDb().prepare("SELECT action FROM audit_log WHERE entity_type = 'garde' AND entity_id = ? ORDER BY id").all(a.body.data.id).map((x) => x.action);
  assert.deepEqual(actions, ['garde.create', 'garde.update', 'garde.delete']);
});

test('alerte de garde : danger hors des heures de service, aux personnes de garde à cet instant, une seule fois, avis verrouillé', async () => {
  const retablir = await fermerTout();
  try {
    const g = await resp.post('/api/gardes', { user_id: o2.id, debut: dans(-60), fin: dans(120) });
    assert.equal(g.status, 201, JSON.stringify(g.body));
    const d = await deposer(1);
    const n = notifs(o2.id, 'demande.garde');
    assert.equal(n.length, 1);
    assert.equal(n[0].objet_id, d.id);
    assert.equal(n[0].lien, '/ma-journee', 'un ouvrier ne lit pas la fiche du service');
    assert.equal(courriels(o2.id, 'demande.garde').length, 1);
    assert.equal(notifs(o1.id, 'demande.garde').length, 0, 'pas de garde : rien');
    // Qualifiée P1 ensuite : pas de seconde alerte.
    assert.equal((await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: lieu, priorite: 'P1', motif_priorite: 'Fuite' })).status, 200);
    assert.equal(notifs(o2.id, 'demande.garde').length, 1);
    // Une demande sans danger, qualifiée P1 hors des heures : alerte.
    const d2 = await deposer(0);
    assert.equal(notifs(o2.id, 'demande.garde').filter((x) => x.objet_id === d2.id).length, 0, 'sans danger, pas à l’arrivée');
    assert.equal((await resp.post(`/api/demandes/${d2.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: lieu, priorite: 'P1', motif_priorite: 'Fuite' })).status, 200);
    assert.equal(notifs(o2.id, 'demande.garde').filter((x) => x.objet_id === d2.id).length, 1);
    // Préférences : l'alerte de garde ne se coupe pas ; même avec la cloche coupée par erreur en base, elle arrive.
    assert.equal((await o2.put('/api/notifications/preferences', { preferences: [{ evenement: 'demande.garde', cloche: 0 }] })).body.code, 'NOTIFICATION_VERROUILLEE');
    getDb().prepare("INSERT INTO notification_preferences (user_id, evenement, cloche, courriel) VALUES (?, 'demande.garde', 0, 0)").run(o2.id);
    const d3 = await deposer(1);
    assert.equal(notifs(o2.id, 'demande.garde').filter((x) => x.objet_id === d3.id).length, 1);
    assert.equal(courriels(o2.id, 'demande.garde').filter((x) => x.objet_id === d3.id).length, 1);
  } finally {
    await retablir();
  }
});

test('alerte de garde : rien dans les heures de service ; personne de garde : alerte notée sans avis', () => {
  const avis = require('../src/services/avis');
  const db = getDb();
  const d = db.prepare("SELECT id FROM demandes WHERE entite_id = ? AND id NOT IN (SELECT demande_id FROM garde_alertes) ORDER BY id LIMIT 1").get(ea.id)
    || db.prepare('SELECT id FROM demandes ORDER BY id DESC LIMIT 1').get();
  db.prepare('DELETE FROM garde_alertes WHERE demande_id = ?').run(d.id);
  // Mercredi 9 décembre 2026, 10:00 à Bruxelles (09:00 UTC) : jour ouvrable, dans l'horaire livré.
  assert.equal(avis.garde(db, { demandeId: d.id, maintenant: new Date('2026-12-09T09:00:00Z') }), null);
  assert.equal(db.prepare('SELECT 1 FROM garde_alertes WHERE demande_id = ?').get(d.id), undefined);
  // Dimanche 13 décembre 2026, 03:00 : hors des heures, personne de garde.
  assert.equal(avis.garde(db, { demandeId: d.id, maintenant: new Date('2026-12-13T02:00:00Z') }), 0);
  assert.equal(db.prepare('SELECT personnes FROM garde_alertes WHERE demande_id = ?').get(d.id).personnes, 0);
  assert.equal(avis.garde(db, { demandeId: d.id, maintenant: new Date('2026-12-13T02:00:00Z') }), null, 'une seule fois');
});

test('préférences : tout reçu par défaut ; cloche ou courriel coupé par événement ; variante danger toujours ; événement inconnu refusé', async () => {
  const p = (await gest.get('/api/notifications/preferences')).body.data;
  assert.ok(p.evenements.every((e) => e.cloche === 1 && e.courriel === 1));
  assert.equal(p.evenements.find((e) => e.code === 'demande.garde').verrouille, 1);
  assert.deepEqual(p.evenements.find((e) => e.code === 'demande.nouvelle').variantes_verrouillees, ['danger']);
  assert.equal(p.resume_quotidien, 0);
  assert.equal((await gest.put('/api/notifications/preferences', { preferences: [{ evenement: 'demande.inconnue', cloche: 0 }] })).body.code, 'NOTIFICATION_INCONNUE');
  const r = await gest.put('/api/notifications/preferences', { preferences: [{ evenement: 'demande.nouvelle', courriel: 0 }] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.data.evenements.filter((e) => e.code === 'demande.nouvelle').map((e) => [e.cloche, e.courriel]), [[1, 0]]);
  const avant = courriels(gest.id, 'demande.nouvelle').length;
  await deposer(0);
  assert.equal(courriels(gest.id, 'demande.nouvelle').length, avant, 'courriel coupé');
  const cloches = notifs(gest.id, 'demande.nouvelle').length;
  assert.equal((await gest.put('/api/notifications/preferences', { preferences: [{ evenement: 'demande.nouvelle', cloche: 0 }] })).status, 200);
  await deposer(0);
  assert.equal(notifs(gest.id, 'demande.nouvelle').length, cloches, 'cloche coupée');
  // Danger : la variante verrouillée arrive malgré tout, cloche et courriel.
  await deposer(1);
  assert.equal(notifs(gest.id, 'demande.nouvelle').length, cloches + 1);
  assert.equal(notifs(gest.id, 'demande.nouvelle').at(-1).variante, 'danger');
  assert.equal(courriels(gest.id, 'demande.nouvelle').length, avant + 1);
  // Le responsable, qui n'a rien coupé, reçoit tout.
  assert.ok(courriels(resp.id, 'demande.nouvelle').length >= 3);
  const j = JSON.parse(getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'notification.preferences' AND user_id = ? ORDER BY id DESC").get(gest.id).details_json);
  assert.deepEqual(j, { evenements: [{ evenement: 'demande.nouvelle', cloche: 0, courriel: 0 }] });
  // Par le MCP.
  const call = async (name, args) => JSON.parse((await gest.mcp('tools/call', { name, arguments: args })).body.result.content[0].text);
  assert.equal((await call('get_preferences_notification', {})).data.evenements.find((e) => e.code === 'demande.nouvelle').cloche, 0);
  assert.equal((await call('set_preferences_notification', { preferences: [{ evenement: 'demande.nouvelle', cloche: 1, courriel: 1 }] })).data.evenements.find((e) => e.code === 'demande.nouvelle').courriel, 1);
});

test('préférences (0.27.0, R1) : seuls les avis des rôles de la personne, toutes ses entités réunies ; un autre avis refusé', async () => {
  const codes = async (c) => (await c.get('/api/notifications/preferences')).body.data.evenements.map((e) => e.code);
  // 0.27.0 (étape 23) : avis des réservations au demandeur (module « salles » allumé).
  const DEMANDEUR = ['demande.recue', 'demande.validee', 'demande.refusee_validation', 'demande.etat', 'demande.date_prevue', 'demande.message', 'ticket.cree', 'ticket.reponse',
    'reservation.confirmee', 'reservation.refusee', 'reservation.annulee',
    // 0.29.0 (étape 24, point 2 ; SAL-08) : invitation d'un participant.
    'reservation.invitation',
    // 0.30.0 (étape 25, point 3) : avis des prêts de matériel au demandeur (module « materiel » allumé).
    'pret.confirmee', 'pret.refusee', 'pret.annulee',
    // 0.31.0 (étape 26) : rappel de retour et retour enregistré.
    'materiel.rappel_retour', 'pret.rendu'];
  const SERVICE = ['demande.nouvelle', 'demande.mention', 'demande.echeance_proche', 'demande.retard', 'demande.escalade', 'tache.attente'];
  const a = await codes(agent);
  assert.deepEqual([...a].sort(), [...DEMANDEUR].sort(), 'le demandeur ne voit que les avis du demandeur');
  assert.equal((await agent.put('/api/notifications/preferences', { preferences: [{ evenement: 'demande.nouvelle', cloche: 0 }] })).body.code, 'NOTIFICATION_INCONNUE');
  const o = await codes(o1);
  assert.ok(o.includes('tache.affectation') && o.includes('demande.garde'), 'ouvrier : tâches et garde');
  assert.ok(!SERVICE.some((c) => o.includes(c)) && !o.includes('demande.validation_demandee'), 'ouvrier : rien du service ni du valideur');
  const g = await codes(gest);
  assert.ok(SERVICE.every((c) => g.includes(c)) && g.includes('demande.garde'), 'gestionnaire : avis du service');
  assert.ok(!g.includes('tache.affectation') && !g.includes('demande.validation_demandee'));
  // Un rôle dans l'autre entité compte : valideur au CPAS, l'agent voit les avis du valideur ; rôle retiré, ils partent,
  // mais son choix reste en base.
  const eb = getDb().prepare('SELECT id FROM entites WHERE id <> ? ORDER BY id').get(ea.id);
  const r = await admin.post('/api/roles-utilisateurs', { user_id: agent.id, entite_id: eb.id, role: 'valideur' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.ok((await codes(agent)).includes('demande.validation_demandee'));
  assert.equal((await agent.put('/api/notifications/preferences', { preferences: [{ evenement: 'demande.validation_demandee', courriel: 0 }] })).status, 200);
  assert.equal((await admin.del(`/api/roles-utilisateurs/${r.body.data.id}`, { motif: 'Essai de la 0.27.0' })).status, 200);
  assert.deepEqual([...(await codes(agent))].sort(), [...DEMANDEUR].sort());
  assert.equal(getDb().prepare("SELECT courriel FROM notification_preferences WHERE user_id = ? AND evenement = 'demande.validation_demandee'").get(agent.id).courriel, 0);
  // Chaque événement disponible restreint porte des permissions du catalogue des rôles.
  const perms = new Set(require('../config/roles.json').roles.flatMap((x) => x.permissions));
  for (const e of require('../config/notifications.json').evenements.filter((x) => x.pour)) {
    assert.ok(e.pour.length && e.pour.every((p) => perms.has(p)), e.code);
  }
});

test('résumé quotidien : courriels gardés, un seul courriel par jour après l’heure prévue, dans la langue de la personne ; avis verrouillés immédiats', async () => {
  const prefs = require('../src/services/preferences-notification');
  assert.equal((await resp.put('/api/auth/preferences', { preferred_lang: 'nl' })).status, 200);
  assert.equal((await resp.put('/api/notifications/preferences', { resume_quotidien: 1 })).body.data.resume_quotidien, 1);
  const avant = courriels(resp.id, 'demande.nouvelle').length;
  const d = await deposer(0);
  assert.equal(courriels(resp.id, 'demande.nouvelle').length, avant, 'pas de courriel unitaire');
  assert.equal(notifs(resp.id, 'demande.nouvelle').at(-1).objet_id, d.id, 'la cloche, elle, arrive');
  assert.equal((await resp.get('/api/notifications/preferences')).body.data.en_attente, 1);
  await deposer(1);
  assert.equal(courriels(resp.id, 'demande.nouvelle').length, avant + 1, 'danger : courriel immédiat');
  assert.equal((await resp.get('/api/notifications/preferences')).body.data.en_attente, 1);
  // Avant l'heure : rien ; après : un résumé ; une seconde fois le même jour : rien.
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date());
  /** Instant où il est hhmm à Bruxelles aujourd'hui (décalage lu, été comme hiver). */
  const bruxelles = (hhmm) => {
    const essai = Date.parse(`${jour}T${hhmm}:00Z`);
    const lu = Date.parse(`${local(new Date(essai)).replace(' ', 'T')}:00Z`);
    return new Date(essai - (lu - essai));
  };
  assert.equal(prefs.envoyerResumes(bruxelles('06:30')), 0);
  assert.equal(prefs.envoyerResumes(bruxelles('07:15')), 1);
  const r = courriels(resp.id, 'resume.quotidien');
  assert.equal(r.length, 1);
  assert.equal(r[0].langue, 'nl');
  assert.ok(r[0].sujet.startsWith('Overzicht van uw meldingen'), r[0].sujet);
  assert.ok(r[0].corps.includes(d.numero) && r[0].corps.includes(`/demandes-entite?demande=${d.id}`), r[0].corps);
  assert.ok(!r[0].corps.includes('Fuite'), 'jamais la description (NOT-06)');
  assert.equal((await resp.get('/api/notifications/preferences')).body.data.en_attente, 0);
  await deposer(0);
  assert.equal(prefs.envoyerResumes(bruxelles('09:00')), 0, 'un seul résumé par jour');
  assert.equal((await resp.get('/api/notifications/preferences')).body.data.en_attente, 1, 'attend le résumé de demain');
  await resp.put('/api/notifications/preferences', { resume_quotidien: 0 });
});

test('migration 023 : tables des préférences, du résumé et des gardes', () => {
  const db = getDb();
  for (const t of ['notification_preferences', 'notification_reglages', 'resume_elements', 'gardes', 'garde_alertes']) {
    assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t), t);
  }
  assert.ok(db.prepare('PRAGMA table_info(tache_envois)').all().some((c) => c.name === 'demandeur_transmis'));
});
