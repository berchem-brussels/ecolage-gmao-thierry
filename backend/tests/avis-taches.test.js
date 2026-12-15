/**
 * Avis à l'ouvrier (0.22.0, étape 18, point 3 ; OUV-13, M-05) : tâche confiée, modifiée (date ou heure), retirée, annulée ;
 * ouvriers de la tâche, membres et chef de son équipe ; cloche et courriel (mode test) ; contenu minimal ; jamais l'auteur ;
 * une ligne par demande dans la cloche.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');

let srv;
let admin;
let ea;
let resp;
let chef;
let o1;
let o2;
let o3;
let agent;
let lieu;
let eclairage;
let equipe;

const jour = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + n * 86400000));
const fr = (iso) => iso.split('-').reverse().join('/');
const notifs = (userId, demandeId) => getDb().prepare("SELECT * FROM notifications WHERE user_id = ? AND objet_id = ? AND evenement = 'tache.affectation' ORDER BY id").all(userId, demandeId);
const courriels = (userId, demandeId) => getDb().prepare("SELECT * FROM courriels WHERE user_id = ? AND objet_id = ? AND evenement = 'tache.affectation' ORDER BY id").all(userId, demandeId);
const affecter = (t, corps) => resp.put(`/api/taches/${t.id}/affectation`, corps);

async function tache() {
  const d = (await agent.post('/api/demandes', { lieu_id: lieu, categorie_id: eclairage.id, description: 'Le néon du couloir clignote près de la salle 12.' })).body.data;
  assert.equal((await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: lieu, priorite: 'P2', motif_priorite: 'Essai', consignes: 'Couper le courant au tableau.' })).status, 200);
  const t = (await resp.post(`/api/demandes/${d.id}/taches`, { titre: 'Remplacer le néon', consignes: 'Échelle de 3 m.' })).body.data;
  return { d, t };
}

before(async () => {
  srv = await startServer();
  ({ admin, ea } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.at@exemple.test', ea.id, [[ea.id, 'responsable']]);
  chef = await person(srv.base, admin, 'chef.at@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  o1 = await person(srv.base, admin, 'o1.at@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.at@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o3 = await person(srv.base, admin, 'o3.at@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.at@exemple.test', ea.id);
  assert.equal((await o2.put('/api/auth/preferences', { preferred_lang: 'nl' })).status, 200);
  lieu = (await resp.post('/api/lieux', { nature: 'site', code: 'AT', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  equipe = (await resp.post('/api/equipes', { code: 'ELEC', nom_fr: 'Électriciens', nom_nl: 'Elektriciens', chef_id: chef.id, membres: [o2, o3].map((x) => x.id) })).body.data;
  assert.equal((await admin.put('/api/settings/courriel', { public_url: 'https://gmao.exemple.test' })).status, 200);
});
after(() => srv.stop());

test('tâche confiée : cloche et courriel à l’ouvrier, lien vers sa fiche d’intervention, date prévue ; ni description ni consignes ; rien pour l’auteur', async () => {
  const { d, t } = await tache();
  assert.equal((await affecter(t, { ouvriers: [o1.id], date_prevue: jour(2), heure_debut: '08:30' })).status, 200);
  const n = notifs(o1.id, d.id);
  assert.equal(n.length, 1);
  assert.equal(n[0].variante, 'defaut');
  assert.equal(n[0].lien, `/ma-journee?tache=${t.id}`);
  assert.equal(n[0].lue_le, null);
  const cloche = (await o1.get('/api/notifications')).body.data.find((x) => x.id === n[0].id);
  assert.equal(cloche.texte_fr, `Une tâche de la demande ${d.numero} vous est confiée.`);
  const c = courriels(o1.id, d.id);
  assert.equal(c.length, 1);
  assert.equal(c[0].sujet, `Tâche confiée : demande ${d.numero}`);
  // 0.22.0 : comparaison de texte, sans expression régulière (alerte CodeQL « Incomplete string escaping »).
  assert.ok(c[0].corps.includes(`Date prévue : ${fr(jour(2))} à 08:30`), c[0].corps);
  assert.match(c[0].corps, new RegExp(`https://gmao\\.exemple\\.test/ma-journee\\?tache=${t.id}`));
  for (const interdit of ['néon', 'Échelle', 'Couper']) assert.ok(!`${c[0].sujet} ${c[0].corps}`.includes(interdit), interdit);
  assert.equal(notifs(resp.id, d.id).length + courriels(resp.id, d.id).length, 0, 'pas d’avis de sa propre action');
  assert.equal(notifs(agent.id, d.id).length, 0, 'le demandeur ne reçoit jamais un avis de tâche');
});

test('tâche confiée à une équipe : membres et chef, chacun dans sa langue ; une personne hors de l’équipe : rien', async () => {
  const { d, t } = await tache();
  assert.equal((await affecter(t, { equipe_id: equipe.id })).status, 200);
  for (const u of [o2, o3, chef]) assert.equal(notifs(u.id, d.id).length, 1, u.id);
  assert.equal(notifs(o1.id, d.id).length, 0);
  const nl = courriels(o2.id, d.id)[0];
  assert.equal(nl.langue, 'nl');
  assert.equal(nl.sujet, `Taak toevertrouwd: aanvraag ${d.numero}`);
  assert.match(nl.corps, /Geplande datum: nog vast te leggen/, 'sans date : à fixer');
});

test('changement : nouvelle personne « confiée », personne retirée « retirée », personne gardée « modifiée » si la date change seulement', async () => {
  const { d, t } = await tache();
  await affecter(t, { ouvriers: [o1.id, o2.id], date_prevue: jour(2) });
  // Même date, ouvriers changés : o3 arrive, o2 part, o1 reste sans avis.
  await affecter(t, { ouvriers: [o1.id, o3.id], date_prevue: jour(2) });
  assert.deepEqual(notifs(o3.id, d.id).map((x) => x.variante), ['defaut']);
  assert.deepEqual(notifs(o2.id, d.id).map((x) => x.variante), ['retiree'], 'une ligne : « retirée » remplace « confiée » non lue');
  assert.deepEqual(courriels(o2.id, d.id).map((x) => x.sujet), [`Taak toevertrouwd: aanvraag ${d.numero}`, `Taak ingetrokken: aanvraag ${d.numero}`], 'chaque courriel part');
  assert.deepEqual(notifs(o1.id, d.id).map((x) => x.variante), ['defaut'], 'rien de nouveau pour o1');
  // La date change : o1 et o3 lisent « modifiée », une ligne chacun.
  await affecter(t, { ouvriers: [o1.id, o3.id], date_prevue: jour(4), heure_debut: '13:00' });
  for (const u of [o1, o3]) assert.deepEqual(notifs(u.id, d.id).map((x) => x.variante), ['modifiee'], u.id);
  assert.match(courriels(o1.id, d.id).at(-1).corps, /à 13:00/);
  // Une ligne déjà lue n'est pas remplacée.
  const lue = notifs(o1.id, d.id)[0];
  assert.equal((await o1.put(`/api/notifications/${lue.id}/lue`, {})).status, 200);
  await affecter(t, { ouvriers: [o1.id, o3.id], date_prevue: jour(5) });
  assert.equal(notifs(o1.id, d.id).length, 2);
  // La durée seule ne prévient personne.
  const avant = notifs(o3.id, d.id).length + courriels(o3.id, d.id).length;
  await affecter(t, { ouvriers: [o1.id, o3.id], date_prevue: jour(5), duree_estimee_min: 120 });
  assert.equal(notifs(o3.id, d.id).length + courriels(o3.id, d.id).length, avant);
});

test('annulation : à la main par le service ou par la fermeture de la demande, les personnes de la tâche sont prévenues', async () => {
  const { d, t } = await tache();
  await affecter(t, { ouvriers: [o1.id], date_prevue: jour(2) });
  assert.equal((await resp.post(`/api/taches/${t.id}/etat`, { etat: 'annulee', motif: 'Fait par un prestataire.' })).status, 200);
  assert.deepEqual(notifs(o1.id, d.id).map((x) => x.variante), ['annulee']);
  assert.ok(!courriels(o1.id, d.id).at(-1).corps.includes('prestataire'), 'jamais le motif');
  const autre = await tache();
  await affecter(autre.t, { equipe_id: equipe.id, date_prevue: jour(2) });
  // Le demandeur annule sa demande planifiée (jamais « en cours ») : les tâches ouvertes s'annulent, l'équipe est prévenue.
  const r = await agent.del(`/api/demandes/${autre.d.id}`, { motif: 'Réglé seul.' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  for (const u of [o2, o3, chef]) assert.deepEqual(notifs(u.id, autre.d.id).map((x) => x.variante), ['annulee'], u.id);
  assert.ok(courriels(o3.id, autre.d.id).every((c) => !c.corps.includes('Réglé')), 'jamais le motif');
});

test('catalogue : événement « tache.affectation » et ses quatre variantes en FR et NL, quatre modèles de courriel', async () => {
  const ev = (await o1.get('/api/notifications/evenements')).body.data.find((e) => e.code === 'tache.affectation');
  assert.ok(ev && ev.disponible === 1);
  assert.deepEqual(ev.variantes.map((v) => v.code).sort(), ['annulee', 'defaut', 'modifiee', 'retiree']);
  const m = require('../config/modeles-courriel.json').modeles.map((x) => x.code).filter((c) => c.startsWith('tache.'));
  // 0.23.0 (point 2 ; OUV-05) : plus le modèle de la tâche mise en attente, pour le service.
  // 0.33.0 (« démo », point 3) : installation d'une salle encore confiée à personne, au service.
  assert.deepEqual(m, ['tache.installation_non_affectee', 'tache.affectation', 'tache.affectation.modifiee', 'tache.affectation.retiree', 'tache.affectation.annulee', 'tache.attente']);
});
