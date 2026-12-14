/**
 * Prêts de matériel (0.30.0, étape 25, points 3 et 4 ; MAT-03, MAT-09) : demande de prêt (période, retrait ou
 * livraison, bénéficiaire, lignes) limitée au disponible ; numéro par entité ; arbitrage des quantités par qui gère le
 * matériel (accord en partie, refus) ; annulation par le demandeur avant le début ou par le gestionnaire avec un motif ;
 * avis et courriels ; journal sans texte libre ; cloison ; MCP ; matériel commandé avec une réservation de salle et
 * annulé avec elle.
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
let agent;
let agent2;
let respB;
let local;
let localB;
let chaises;
let sono;
let chaisesB;
let salle;
let conf;

const call = async (c, name, args = {}) => JSON.parse((await c.mcp('tools/call', { name, arguments: args })).body.result.content[0].text);
const journal = (action, id) => getDb().prepare('SELECT details_json FROM audit_log WHERE action = ? AND entity_id = ? ORDER BY id').all(action, id).map((x) => JSON.parse(x.details_json));
const notifs = (userId, ev) => getDb().prepare('SELECT * FROM notifications WHERE user_id = ? AND evenement = ? ORDER BY id').all(userId, ev);
const courriels = (userId, ev) => getDb().prepare('SELECT * FROM courriels WHERE user_id = ? AND evenement = ? ORDER BY id').all(userId, ev);
/** Date AAAA-MM-JJ du prochain jour ISO voulu (1 = lundi), au moins n jours plus tard. */
function prochain(jour, n = 7) {
  let d = new Date(Date.now() + n * 86400000);
  while ((d.getUTCDay() || 7) !== jour) d = new Date(d.getTime() + 86400000);
  return d.toISOString().slice(0, 10);
}
const J = prochain(6, 10);
const corps = (extra = {}) => ({ debut: `${J} 09:00`, fin: `${J} 23:00`, objet: 'Fête de quartier', mode: 'retrait', lignes: [{ article_id: chaises.id, quantite: 60 }], ...extra });

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.pret@exemple.test', ea.id, [[ea.id, 'responsable']]);
  resa = await person(srv.base, admin, 'resa.pret@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  agent = await person(srv.base, admin, 'agent.pret@exemple.test', ea.id);
  agent2 = await person(srv.base, admin, 'agent2.pret@exemple.test', ea.id);
  respB = await person(srv.base, admin, 'resp.pretb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'PR', nom_fr: 'Parc', nom_nl: 'Park' })).body.data;
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  local = (await resp.post('/api/lieux', { nature: 'local', code: 'PR-1', nom_fr: 'Salle des fêtes', nom_nl: 'Feestzaal', parent_id: site.id, type_id: type })).body.data;
  localB = (await respB.post('/api/lieux', { nature: 'site', code: 'PB', nom_fr: 'Parc B', nom_nl: 'Park B' })).body.data;
  chaises = (await resa.post('/api/materiel', { code: 'CH', nom_fr: 'Chaise pliante', nom_nl: 'Klapstoel', suivi: 'quantite', quantite_totale: 100, preparation_h: 12, retour_h: 12 })).body.data;
  sono = (await resa.post('/api/materiel', { code: 'SO', nom_fr: 'Sono', nom_nl: 'Geluid', suivi: 'unite', unites: ['1', '2'] })).body.data;
  chaisesB = (await respB.post('/api/materiel', { code: 'CH', nom_fr: 'Chaise B', nom_nl: 'Stoel B', suivi: 'quantite', quantite_totale: 10 })).body.data;
  conf = Object.fromEntries((await resp.get('/api/listes-valeurs?liste=configuration_salle&limit=200')).body.data.map((v) => [v.code, v.id]));
  salle = (await resa.post('/api/salles', { lieu_id: local.id, mode_confirmation: 'immediate', capacites: [{ configuration_id: conf.banquet, capacite: 120 }],
    horaires: [1, 2, 3, 4, 5, 6, 7].map((jour) => ({ jour, debut: '07:00', fin: '23:59' })), duree_max_min: 1000 })).body.data;
  assert.ok(chaises && sono && chaisesB && salle, 'catalogue et salle prêts');
});
after(() => srv.stop());

let p1;
test('MAT-03 : demande de prêt : numéro de l’entité, en attente, gestionnaires avertis ; journal sans texte libre', async () => {
  const r = await agent.post('/api/prets', corps({ beneficiaire: 'tiers', beneficiaire_nom: 'Comité des fêtes', remarque: 'Accès par la grille' }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  p1 = r.body.data;
  assert.match(p1.numero, /^AA-PR-\d{4}-00001$/);
  assert.deepEqual([p1.etat, p1.mode, p1.lieu, p1.lignes[0].quantite_demandee, p1.lignes[0].quantite_accordee], ['en_attente', 'retrait', null, 60, null]);
  assert.equal(notifs(resa.id, 'pret.a_valider').length, 1);
  assert.equal(notifs(resp.id, 'pret.a_valider').length, 1, 'le responsable gère aussi le matériel');
  assert.equal(courriels(resa.id, 'pret.a_valider').length, 1);
  const j = journal('pret.create', p1.id)[0];
  assert.deepEqual([j.numero, j.mode, j.tiers, j.lignes], [p1.numero, 'retrait', 1, [[chaises.id, 60]]]);
  assert.ok(!JSON.stringify(j).includes('Comité') && !JSON.stringify(j).includes('grille') && !JSON.stringify(j).includes('quartier'));
  // La quantité demandée en attente est retenue.
  const d = (await agent2.get(`/api/materiel/${chaises.id}/disponibilite?debut=${J}%2010:00&fin=${J}%2012:00`)).body.data;
  assert.equal(d.disponible, 40);
});

test('MAT-02, MAT-03 : contrôles de la demande ; au-delà du disponible : refus avec le disponible de chaque article', async () => {
  const trop = await agent2.post('/api/prets', corps({ lignes: [{ article_id: chaises.id, quantite: 50 }, { article_id: sono.id, quantite: 1 }] }));
  assert.equal(trop.body.code, 'PRET_INDISPONIBLE');
  assert.deepEqual(trop.body.details.articles, [{ article_id: chaises.id, code: 'CH', demande: 50, disponible: 40 }]);
  assert.equal((await agent2.post('/api/prets', corps({ debut: '2020-01-01 10:00', fin: '2020-01-01 12:00' }))).body.code, 'PRET_PASSE');
  assert.equal((await agent2.post('/api/prets', corps({ fin: `${J} 08:00` }))).body.code, 'PERIODE_INVALIDE');
  assert.equal((await agent2.post('/api/prets', corps({ mode: 'livraison' }))).body.code, 'PRET_LIEU');
  assert.equal((await agent2.post('/api/prets', corps({ mode: 'livraison', lieu_id: localB.id }))).body.code, 'PRET_LIEU', 'lieu d’une autre entité');
  assert.equal((await agent2.post('/api/prets', corps({ beneficiaire: 'tiers' }))).body.code, 'PRET_BENEFICIAIRE');
  assert.equal((await agent2.post('/api/prets', corps({ lignes: [{ article_id: chaises.id, quantite: 1 }, { article_id: chaises.id, quantite: 2 }] }))).body.code, 'PRET_LIGNES');
  assert.equal((await agent2.post('/api/prets', corps({ lignes: [{ article_id: chaisesB.id, quantite: 1 }] }))).status, 403, 'article d’une autre entité');
  const loin = new Date(Date.now() + 80 * 86400000).toISOString().slice(0, 10);
  assert.equal((await agent2.post('/api/prets', corps({ fin: `${loin} 10:00` }))).body.code, 'PRET_DUREE');
  const ok = await agent2.post('/api/prets', corps({ mode: 'livraison', lieu_id: local.id, lignes: [{ article_id: chaises.id, quantite: 40 }, { article_id: sono.id, quantite: 2 }] }));
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  assert.equal(ok.body.data.lieu.code, 'PR-1');
  assert.equal((await agent2.post('/api/prets', corps({ lignes: [{ article_id: sono.id, quantite: 1 }] }))).body.code, 'PRET_INDISPONIBLE', 'les deux unités sont demandées');
});

test('MAT-03 : arbitrage : disponible sans ce prêt pour qui arbitre ; accord en partie, demandeur averti ; refus avec un motif', async () => {
  const vu = (await resa.get(`/api/prets/${p1.id}`)).body.data;
  assert.equal(vu.peut_decider, 1);
  assert.equal(vu.lignes[0].disponible, 60, '100 moins les 40 de l’autre prêt en attente');
  assert.equal((await agent.get(`/api/prets/${p1.id}`)).body.data.lignes[0].disponible, undefined);
  assert.equal((await agent.post(`/api/prets/${p1.id}/confirmer`, {})).body.code, 'FORBIDDEN');
  assert.equal((await resa.post(`/api/prets/${p1.id}/confirmer`, { lignes: [{ article_id: chaises.id, quantite_accordee: 70 }] })).body.code, 'PRET_QUANTITES');
  assert.equal((await resa.post(`/api/prets/${p1.id}/confirmer`, { lignes: [{ article_id: chaises.id, quantite_accordee: 0 }] })).body.code, 'PRET_QUANTITES');
  assert.equal((await resa.post(`/api/prets/${p1.id}/confirmer`, { lignes: [{ article_id: sono.id, quantite_accordee: 1 }] })).body.code, 'PRET_QUANTITES', 'article non demandé');
  const c = await resa.post(`/api/prets/${p1.id}/confirmer`, { lignes: [{ article_id: chaises.id, quantite_accordee: 45 }] });
  assert.equal(c.status, 200, JSON.stringify(c.body));
  assert.deepEqual([c.body.data.etat, c.body.data.lignes[0].quantite_accordee], ['confirmee', 45]);
  const n = notifs(agent.id, 'pret.confirmee');
  assert.deepEqual([n.length, n[0].variante], [1, 'reduite']);
  const m = courriels(agent.id, 'pret.confirmee')[0];
  assert.match(m.sujet, /accordé en partie/);
  assert.equal(notifs(resp.id, 'pret.a_valider').find((x) => x.objet_id === p1.id).lue_le !== null, true, 'alerte des autres marquée lue');
  assert.deepEqual(journal('pret.confirm', p1.id)[0], { numero: p1.numero, reduite: 1, lignes: [[chaises.id, 60, 45]] });
  assert.equal((await resa.post(`/api/prets/${p1.id}/confirmer`, {})).body.code, 'PRET_ETAT');
  // Accordé : la quantité accordée seule est retenue (100 − 45 − 40 en attente).
  assert.equal((await agent2.get(`/api/materiel/${chaises.id}/disponibilite?debut=${J}%2010:00&fin=${J}%2012:00`)).body.data.disponible, 15);
  const autre = (await agent2.get('/api/prets')).body.data[0];
  const r = await resa.post(`/api/prets/${autre.id}/refuser`, { motif: 'Matériel réservé au marché de Noël' });
  assert.equal(r.body.data.etat, 'refusee');
  assert.equal(notifs(agent2.id, 'pret.refusee').length, 1);
  assert.deepEqual(journal('pret.refuse', autre.id)[0], { numero: autre.numero, motif_donne: 1 });
  assert.equal((await agent2.get(`/api/materiel/${chaises.id}/disponibilite?debut=${J}%2010:00&fin=${J}%2012:00`)).body.data.disponible, 55, 'refus : matériel libéré');
});

test('MAT-03 : annulation : le demandeur avant le début ; le gestionnaire avec un motif, demandeur averti ; listes', async () => {
  const p = (await agent2.post('/api/prets', corps({ lignes: [{ article_id: chaises.id, quantite: 5 }] }))).body.data;
  assert.equal((await agent.post(`/api/prets/${p.id}/annuler`, {})).status, 404, 'le prêt d’un autre n’est pas lu');
  const a = await agent2.post(`/api/prets/${p.id}/annuler`, { motif: null });
  assert.equal(a.body.data.etat, 'annulee');
  assert.equal(notifs(agent2.id, 'pret.annulee').length, 0, 'personne n’est averti de sa propre action');
  assert.equal((await resa.post(`/api/prets/${p1.id}/annuler`, { motif: '  ' })).body.code, 'PRET_MOTIF');
  const g = await resa.post(`/api/prets/${p1.id}/annuler`, { motif: 'Fête reportée par le collège' });
  assert.equal(g.body.data.etat, 'annulee');
  assert.equal(notifs(agent.id, 'pret.annulee').length, 1);
  assert.deepEqual(journal('pret.cancel', p1.id)[0], { numero: p1.numero, motif_donne: 1, par: 'gestionnaire' });
  // Un prêt commencé : le demandeur ne l'annule plus.
  const db = getDb();
  const c = (await agent2.post('/api/prets', corps({ lignes: [{ article_id: chaises.id, quantite: 1 }] }))).body.data;
  db.prepare("UPDATE prets SET debut = '2020-01-01 10:00' WHERE id = ?").run(c.id);
  assert.equal((await agent2.post(`/api/prets/${c.id}/annuler`, {})).body.code, 'PRET_COMMENCE');
  assert.equal((await agent2.get(`/api/prets/${c.id}`)).body.data.peut_annuler, 0);
  assert.equal((await agent2.get('/api/prets?perimetre=entite')).body.code, 'FORBIDDEN');
  const aValider = (await resa.get('/api/prets?perimetre=a_valider')).body.data.map((x) => x.id);
  assert.ok(aValider.includes(c.id) && !aValider.includes(p1.id));
  assert.ok((await resa.get(`/api/prets?perimetre=entite&q=chaise`)).body.data.length >= 3, 'recherche par article');
});

test('cloison : le prêt d’une autre entité est refusé, par l’API et par le MCP', async () => {
  assert.equal((await respB.get(`/api/prets/${p1.id}`)).status, 403);
  assert.equal((await respB.post(`/api/prets/${p1.id}/refuser`, { motif: 'Piraté' })).status, 403);
  assert.ok(!(await respB.get('/api/prets?perimetre=entite')).body.data.some((x) => x.id === p1.id));
  assert.equal((await call(respB, 'get_pret', { id: p1.id })).code, 'FORBIDDEN');
});

test('MCP : demande, accord, annulation en deux appels', async () => {
  const c = await call(agent, 'create_pret', { debut: `${J} 09:00`, fin: `${J} 12:00`, objet: 'Réunion', mode: 'retrait', lignes: [{ article_id: sono.id, quantite: 1 }] });
  assert.equal(c.data.etat, 'en_attente', JSON.stringify(c));
  assert.equal((await call(resa, 'confirmer_pret', { id: c.data.id })).data.lignes[0].quantite_accordee, 1);
  assert.equal(notifs(agent.id, 'pret.confirmee').pop().variante, 'defaut');
  const p = await call(agent, 'prepare_annuler_pret', { id: c.data.id });
  assert.ok(p.data.confirmation_token, JSON.stringify(p));
  assert.equal((await call(agent, 'confirm_annuler_pret', { confirmation_token: p.data.confirmation_token })).data.etat, 'annulee');
  assert.equal(getDb().prepare("SELECT channel FROM audit_log WHERE action = 'pret.create' AND entity_id = ?").get(c.data.id).channel, 'mcp');
});

test('MAT-09 : matériel commandé avec une réservation de salle : prêt livré à la salle, sur le créneau ; annulé avec elle', async () => {
  const r = await agent.post('/api/reservations', { salle_id: salle.id, date: J, heure_debut: '18:00', heure_fin: '23:00', objet: 'Souper', nombre: 80,
    configuration_id: conf.banquet, materiel: [{ article_id: chaises.id, quantite: 30 }] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const pret = r.body.data.pret;
  assert.ok(pret, 'prêt joint');
  assert.equal(pret.etat, 'en_attente');
  const fiche = (await agent.get(`/api/prets/${pret.id}`)).body.data;
  assert.deepEqual([fiche.debut, fiche.fin, fiche.mode, fiche.lieu.id, fiche.reservation.numero], [`${J} 18:00`, `${J} 23:00`, 'livraison', local.id, r.body.data.numero]);
  assert.equal(journal('pret.create', pret.id)[0].reservation_id, r.body.data.id);
  // Trop de matériel : la réservation n'est pas enregistrée.
  const avant = getDb().prepare('SELECT COUNT(*) AS n FROM reservations').get().n;
  const refus = await agent2.post('/api/reservations', { salle_id: salle.id, date: prochain(6, 17), heure_debut: '10:00', heure_fin: '12:00', objet: 'Réunion', nombre: 10,
    configuration_id: conf.banquet, materiel: [{ article_id: chaises.id, quantite: 500 }] });
  assert.equal(refus.body.code, 'PRET_INDISPONIBLE');
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM reservations').get().n, avant, 'rien d’enregistré');
  assert.equal((await agent.post('/api/reservations/serie/apercu', { salle_id: salle.id, date: J, heure_debut: '08:00', heure_fin: '09:00', objet: 'X', nombre: 5,
    configuration_id: conf.banquet, materiel: [{ article_id: sono.id, quantite: 1 }], repetition: { frequence: 'hebdomadaire', jusqu_au: prochain(6, 30) } })).body.code, 'RESERVATION_MATERIEL_SERIE');
  // La réservation annulée annule son prêt ; le demandeur en est averti (variante « reservation »), sans courriel de qui agit.
  const a = await agent.post(`/api/reservations/${r.body.data.id}/annuler`, { motif: null });
  assert.equal(a.body.data.etat, 'annulee', JSON.stringify(a.body));
  assert.equal((await agent.get(`/api/prets/${pret.id}`)).body.data.etat, 'annulee');
  assert.equal(journal('pret.cancel', pret.id)[0].par, 'reservation');
  const n = notifs(agent.id, 'pret.annulee').pop();
  assert.equal(n.variante, 'reservation');
});

test('module « materiel » éteint : prêts refusés, réservation sans matériel acceptée, avec matériel refusée', async () => {
  await admin.put('/api/modules/materiel', { actif: 0 });
  try {
    assert.equal((await agent.get('/api/prets')).body.code, 'MODULE_DISABLED');
    const base = { salle_id: salle.id, date: prochain(6, 24), heure_debut: '10:00', heure_fin: '12:00', objet: 'Réunion', nombre: 10, configuration_id: conf.banquet };
    assert.equal((await agent.post('/api/reservations', { ...base, materiel: [{ article_id: chaises.id, quantite: 1 }] })).body.code, 'MODULE_DISABLED');
    const ok = await agent.post('/api/reservations', base);
    assert.equal(ok.status, 201, JSON.stringify(ok.body));
    assert.equal(ok.body.data.pret, null);
  } finally {
    await admin.put('/api/modules/materiel', { actif: 1 });
  }
});
