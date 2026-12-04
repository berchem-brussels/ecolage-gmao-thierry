/**
 * Demande signalée sur place (0.23.0, étape 19, point 3 ; OUV-08 ; règle 20 de services/taches.js) et répartition des
 * tâches par le chef d'équipe (OUV-10 ; règle 21).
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
let gestB;
let chef;
let o1;
let o2;
let o3;
let agent;
let local;
let autreLieu;
let eclairage;
let amenagement;
let equipe;

const jour = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + n * 86400000));
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const journal = (action, id) => getDb().prepare('SELECT user_id, details_json FROM audit_log WHERE action = ? AND entity_id = ? ORDER BY id').all(action, id)
  .map((x) => ({ user_id: x.user_id, ...JSON.parse(x.details_json) }));
const TEXTE = 'Fuite au robinet du local voisin, goutte à goutte.';

async function tacheAffectee({ ouvriers = [o1.id], equipeId, date = jour(0) } = {}) {
  const d = (await agent.post('/api/demandes', { lieu_id: local, categorie_id: eclairage.id, description: 'La lampe du bureau ne s’allume plus.' })).body.data;
  assert.equal((await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: local, priorite: 'P2', motif_priorite: 'Essai' })).status, 200);
  const t = (await resp.post(`/api/demandes/${d.id}/taches`, { titre: 'Remplacer le tube' })).body.data;
  const aff = equipeId ? { equipe_id: equipeId, date_prevue: date } : { ouvriers, date_prevue: date };
  assert.equal((await resp.put(`/api/taches/${t.id}/affectation`, aff)).status, 200);
  return { d, t };
}

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.tc@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gestB = await person(srv.base, admin, 'gestb.tc@exemple.test', eb.id, [[eb.id, 'gestionnaire']]);
  chef = await person(srv.base, admin, 'chef.tc@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  o1 = await person(srv.base, admin, 'o1.tc@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.tc@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o3 = await person(srv.base, admin, 'o3.tc@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.tc@exemple.test', ea.id);
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'TC', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  local = (await resp.post('/api/lieux', { nature: 'batiment', parent_id: site.id, code: 'TC-1', nom_fr: 'Bâtiment 1', nom_nl: 'Gebouw 1' })).body.data.id;
  autreLieu = (await resp.post('/api/lieux', { nature: 'batiment', parent_id: site.id, code: 'TC-2', nom_fr: 'Bâtiment 2', nom_nl: 'Gebouw 2' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  amenagement = (await agent.get('/api/categories?limit=200')).body.data.find((c) => c.validation_effective === 1 && c.parent_id);
  equipe = (await resp.post('/api/equipes', { code: 'ELEC', nom_fr: 'Électriciens', nom_nl: 'Elektriciens', chef_id: chef.id, membres: [o1.id, o2.id] })).body.data;
});
after(() => srv.stop());

test('OUV-08 : l’ouvrier signale un autre problème : sa demande, au lieu de l’intervention, « À qualifier », origine notée, service averti', async () => {
  const { d, t } = await tacheAffectee();
  // Brouillon du formulaire de l'ouvrier : jamais touché.
  assert.equal((await o1.put('/api/demandes/brouillon', { contenu: { description: 'Brouillon à garder' } })).status, 200);
  const r = await o1.post(`/api/taches/${t.id}/demande`, { description: TEXTE, categorie_id: eclairage.id });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.data.etat, 'a_qualifier');
  assert.equal(r.body.data.tache_id, null);
  const n = getDb().prepare('SELECT demandeur_id, lieu_id, origine_tache_id, canal FROM demandes WHERE id = ?').get(r.body.data.id);
  assert.deepEqual(n, { demandeur_id: o1.id, lieu_id: local, origine_tache_id: t.id, canal: 'ecran' });
  assert.equal((await o1.get('/api/demandes/brouillon')).body.data?.contenu?.description, 'Brouillon à garder');
  const f = (await resp.get(`/api/demandes/${r.body.data.id}`)).body.data;
  assert.deepEqual(f.origine, { tache_id: t.id, rang: 1, demande_id: d.id, numero: d.numero });
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND objet_id = ? AND evenement = 'demande.nouvelle'").get(resp.id, r.body.data.id).n, 1);
  assert.equal(journal('demande.create', r.body.data.id)[0].origine_tache_id, t.id);
  // L'ouvrier la retrouve dans « Mes demandes » ; un autre lieu se choisit.
  assert.ok((await o1.get('/api/demandes?perimetre=miennes')).body.data.some((x) => x.id === r.body.data.id));
  const r2 = await o1.post(`/api/taches/${t.id}/demande`, { description: TEXTE, categorie_id: eclairage.id, lieu_id: autreLieu });
  assert.equal(getDb().prepare('SELECT lieu_id FROM demandes WHERE id = ?').get(r2.body.data.id).lieu_id, autreLieu);
});

test('OUV-08 : réglage « déjà qualifiée » : qualifiée d’office, tâche du jour à son auteur, « Planifiée » ; catégorie à valider : chef de service', async () => {
  const p = await resp.put('/api/parametres-entite/demandes.terrain_qualifiee', { valeur: 'qualifiee' });
  assert.equal(p.status, 200, JSON.stringify(p.body));
  try {
    const { t } = await tacheAffectee();
    const r = await o1.post(`/api/taches/${t.id}/demande`, { description: TEXTE, categorie_id: eclairage.id });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal(r.body.data.etat, 'planifiee');
    const nt = getDb().prepare('SELECT titre, date_prevue, etat FROM demande_taches WHERE id = ?').get(r.body.data.tache_id);
    assert.deepEqual(nt, { titre: TEXTE, date_prevue: jour(0), etat: 'a_faire' });
    assert.deepEqual(getDb().prepare('SELECT user_id FROM tache_ouvriers WHERE tache_id = ?').all(r.body.data.tache_id).map((x) => x.user_id), [o1.id]);
    assert.equal(journal('demande.qualifier', r.body.data.id)[0].auto, 'terrain');
    assert.ok((await o1.get('/api/taches?vue=jour')).body.data.some((x) => x.id === r.body.data.tache_id), 'dans sa journée');
    // Une catégorie soumise à validation suit son circuit (agent sans service : directement au service, sans qualification d'office si validée).
    if (amenagement) {
      const r2 = await o1.post(`/api/taches/${t.id}/demande`, { description: TEXTE, categorie_id: amenagement.id });
      assert.equal(r2.status, 201, JSON.stringify(r2.body));
      assert.ok(['a_qualifier', 'en_validation', 'planifiee'].includes(r2.body.data.etat));
    }
    // Par le service : jamais de qualification d'office (il qualifie lui-même).
    const r3 = await resp.post(`/api/taches/${t.id}/demande`, { description: TEXTE, categorie_id: eclairage.id });
    assert.equal(r3.body.data.etat, 'a_qualifier');
  } finally {
    await resp.del('/api/parametres-entite/demandes.terrain_qualifiee');
  }
});

test('OUV-08 : refus : tâche d’un autre (404), autre entité (403), description trop courte (400), tâche annulée (409) ; MCP', async () => {
  const { t } = await tacheAffectee();
  assert.equal((await o3.post(`/api/taches/${t.id}/demande`, { description: TEXTE, categorie_id: eclairage.id })).status, 404);
  assert.equal((await gestB.post(`/api/taches/${t.id}/demande`, { description: TEXTE, categorie_id: eclairage.id })).status, 403);
  assert.equal((await o1.post(`/api/taches/${t.id}/demande`, { description: 'Court', categorie_id: eclairage.id })).status, 400);
  const m = await tool(o1, 'signaler_depuis_tache', { id: t.id, description: TEXTE, categorie_id: eclairage.id });
  assert.ok(m.data.numero);
  assert.equal((await resp.post(`/api/taches/${t.id}/etat`, { etat: 'annulee', motif: 'Doublon' })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t.id}/demande`, { description: TEXTE, categorie_id: eclairage.id })).body.code, 'TACHE_FERMEE');
});

test('OUV-10 : le chef répartit une tâche de son équipe entre ses membres, la déplace ; « Planifiée » ; avis aux personnes', async () => {
  const { d, t } = await tacheAffectee({ equipeId: equipe.id, date: jour(1) });
  const f = (await chef.get(`/api/taches/${t.id}/intervention`)).body.data.tache;
  assert.deepEqual(f.repartition.equipes.map((q) => q.id), [equipe.id]);
  assert.deepEqual(f.repartition.membres.map((m) => m.id).sort(), [chef.id, o1.id, o2.id].sort());
  const r = await chef.put(`/api/taches/${t.id}/affectation`, { ouvriers: [o2.id], date_prevue: jour(2), heure_debut: '09:00' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.data.ouvriers.map((o) => o.id), [o2.id]);
  assert.equal(r.body.data.demande_etat, 'planifiee');
  assert.equal(journal('tache.affecter', t.id).at(-1).user_id, chef.id);
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND objet_id = ? AND evenement = 'tache.affectation'").get(o2.id, d.id).n >= 1, true);
  // Planning : la tâche est déplaçable par le chef.
  const pl = (await chef.get(`/api/planning?du=${jour(0)}&au=${jour(6)}`)).body.data;
  assert.ok(pl.repartissables.includes(t.id));
  assert.equal((await resp.get(`/api/planning?du=${jour(0)}&au=${jour(6)}`)).body.data.repartissables, null);
  assert.deepEqual((await o1.get(`/api/taches/${t.id}/intervention`)).status, 404, 'o1 n’a plus la tâche');
  // Retour à l'équipe.
  assert.equal((await chef.put(`/api/taches/${t.id}/affectation`, { equipe_id: equipe.id, date_prevue: jour(2) })).status, 200);
  // Tâche de l'équipe sans date : le chef la date, la demande passe « Planifiée » pour lui (passage de la table).
  const { d: d2, t: t2 } = await tacheAffectee({ equipeId: equipe.id, date: null });
  assert.equal(getDb().prepare('SELECT etat FROM demandes WHERE id = ?').get(d2.id).etat, 'qualifiee');
  const r2 = await chef.put(`/api/taches/${t2.id}/affectation`, { ouvriers: [o1.id], date_prevue: jour(1) });
  assert.equal(r2.body.data.demande_etat, 'planifiee', JSON.stringify(r2.body));
});

test('OUV-10 : refus : hors de ses équipes, « personne », durée, tâche d’une autre équipe ; l’ouvrier n’affecte pas', async () => {
  const { t } = await tacheAffectee();
  assert.equal((await chef.put(`/api/taches/${t.id}/affectation`, { ouvriers: [o3.id], date_prevue: jour(1) })).body.code, 'OUVRIER_HORS_EQUIPE');
  assert.equal((await chef.put(`/api/taches/${t.id}/affectation`, {})).body.code, 'AFFECTATION_REQUISE');
  assert.equal((await chef.put(`/api/taches/${t.id}/affectation`, { ouvriers: [o1.id], date_prevue: jour(1), duree_estimee_min: 600 })).status, 403);
  assert.equal((await chef.put(`/api/taches/${t.id}/affectation`, { ouvriers: [o2.id, chef.id], date_prevue: jour(1) })).status, 200, 'membre et lui-même');
  const { t: t3 } = await tacheAffectee({ ouvriers: [o3.id] });
  assert.equal((await chef.put(`/api/taches/${t3.id}/affectation`, { ouvriers: [o1.id] })).status, 404, 'tâche hors de ses équipes');
  assert.equal((await chef.get(`/api/taches/${t3.id}/intervention`)).status, 404);
  assert.equal((await o1.put(`/api/taches/${t.id}/affectation`, { ouvriers: [o2.id] })).status, 403, 'un ouvrier ne répartit pas');
  assert.equal((await o2.get(`/api/taches/${t.id}/intervention`)).body.data.tache.repartition, null);
});
