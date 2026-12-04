/**
 * Mise en attente motivée d'une tâche (0.23.0, étape 19, point 2 ; OUV-05 ; règle 19 de services/taches.js) : l'intervenant
 * ou le service met la tâche en attente avec un motif ; la demande passe « En attente » avec ce motif (délai suspendu selon
 * le motif) ; le service est averti ; la reprise remet la demande en route.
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
let gestB;
let chef;
let o1;
let o2;
let agent;
let local;
let eclairage;
let motifs;

const jour = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + n * 86400000));
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const journal = (action, id) => getDb().prepare('SELECT user_id, channel, details_json FROM audit_log WHERE action = ? AND entity_id = ? ORDER BY id').all(action, id)
  .map((x) => ({ user_id: x.user_id, channel: x.channel, ...JSON.parse(x.details_json) }));
const etatDemande = (id) => getDb().prepare('SELECT etat, attente_suspend FROM demandes WHERE id = ?').get(id);
const notifs = (userId, demandeId) => getDb().prepare("SELECT * FROM notifications WHERE user_id = ? AND objet_id = ? AND evenement = 'tache.attente'").all(userId, demandeId);
const courriels = (userId, demandeId) => getDb().prepare("SELECT * FROM courriels WHERE user_id = ? AND objet_id = ? AND evenement = 'tache.attente'").all(userId, demandeId);

async function tacheAffectee({ ouvriers = [o1.id], date = jour(0) } = {}) {
  const d = (await agent.post('/api/demandes', { lieu_id: local, categorie_id: eclairage.id, description: 'La lampe du bureau ne s’allume plus.' })).body.data;
  assert.equal((await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: local, priorite: 'P2', motif_priorite: 'Essai' })).status, 200);
  const t = (await resp.post(`/api/demandes/${d.id}/taches`, { titre: 'Remplacer le tube' })).body.data;
  assert.equal((await resp.put(`/api/taches/${t.id}/affectation`, { ouvriers, date_prevue: date })).status, 200);
  return { d, t };
}

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.at@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.at@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  gestB = await person(srv.base, admin, 'gestb.at@exemple.test', eb.id, [[eb.id, 'gestionnaire']]);
  chef = await person(srv.base, admin, 'chef.at@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  o1 = await person(srv.base, admin, 'o1.at@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.at@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.at@exemple.test', ea.id);
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'AT', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  local = (await resp.post('/api/lieux', { nature: 'batiment', parent_id: site.id, code: 'AT-1', nom_fr: 'Bâtiment 1', nom_nl: 'Gebouw 1' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  assert.equal((await resp.post('/api/equipes', { code: 'ELEC', nom_fr: 'Électriciens', nom_nl: 'Elektriciens', chef_id: chef.id, membres: [o1.id] })).status, 201);
  const liste = (await resp.get('/api/listes-valeurs?liste=motif_attente&limit=200')).body.data;
  motifs = Object.fromEntries(liste.map((v) => [v.code, v.id]));
});
after(() => srv.stop());

test('en cours, l’ouvrier met la tâche en attente : demande « En attente » avec le motif, délai suspendu, pause ouverte, service averti', async () => {
  const { d, t } = await tacheAffectee();
  const f0 = (await o1.get(`/api/taches/${t.id}/intervention`)).body.data.tache;
  assert.equal(f0.attente_possible, 1);
  assert.deepEqual(f0.motifs_attente.map((m) => m.code), ['piece', 'prestataire', 'acces', 'demandeur', 'budget']);
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' })).status, 200);
  const r = await o1.post(`/api/taches/${t.id}/attente`, { motif_id: motifs.acces, commentaire: 'Porte fermée, concierge absent.' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.en_attente, 1);
  assert.equal(r.body.data.attente_motif.code, 'acces');
  assert.equal(r.body.data.attente_commentaire, 'Porte fermée, concierge absent.');
  assert.deepEqual(r.body.data.actions, [], 'rien d’autre tant que la tâche attend');
  assert.equal(r.body.data.demande_etat, 'en_attente');
  assert.deepEqual(etatDemande(d.id), { etat: 'en_attente', attente_suspend: 1 }, 'accès impossible : délai suspendu');
  assert.ok(getDb().prepare('SELECT 1 FROM tache_pauses WHERE tache_id = ? AND fin IS NULL').get(t.id), 'temps arrêté par une pause ouverte');
  // Le demandeur lit « En attente » et le motif, jamais le commentaire ni la tâche.
  const h = (await agent.get(`/api/demandes/${d.id}/historique`)).body.data.at(-1);
  assert.equal(h.vers_etat, 'en_attente');
  assert.equal(h.motif_code, 'acces');
  assert.ok(!JSON.stringify((await agent.get(`/api/demandes/${d.id}`)).body).includes('concierge'));
  // Service averti (cloche et courriel), jamais l'auteur ; ni le motif ni le commentaire dans le courriel.
  for (const u of [resp, gest]) {
    assert.equal(notifs(u.id, d.id).length, 1, 'cloche');
    assert.equal(courriels(u.id, d.id).length, 1, 'courriel');
    assert.ok(!courriels(u.id, d.id)[0].corps.includes('concierge'));
  }
  assert.equal(notifs(o1.id, d.id).length + courriels(o1.id, d.id).length, 0);
  // Journal : motif, commentaire donné ; demande passée « pour » l'ouvrier, automatiquement.
  const j = journal('tache.attente', t.id).at(-1);
  assert.equal(j.motif_id, motifs.acces);
  assert.equal(j.commentaire_donne, 1);
  assert.ok(!JSON.stringify(j).includes('concierge'));
  const tr = journal('demande.transition', d.id).at(-1);
  assert.equal(tr.vers, 'en_attente');
  assert.equal(tr.auto, 'taches');
  assert.equal(tr.motif_id, motifs.acces);
  // Pendant l'attente : ni pause, ni reprise de pause, ni fin, ni deuxième attente.
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee' })).body.code, 'TACHE_EN_ATTENTE');
  assert.equal((await o1.post(`/api/taches/${t.id}/reprise`, {})).body.code, 'TACHE_EN_ATTENTE');
  assert.equal((await o1.post(`/api/taches/${t.id}/attente`, { motif_id: motifs.piece })).body.code, 'TACHE_DEJA_EN_ATTENTE');
  // Reprise : la pause se ferme, la demande repasse « En cours ».
  const rp = await o1.post(`/api/taches/${t.id}/fin-attente`, {});
  assert.equal(rp.status, 200, JSON.stringify(rp.body));
  assert.equal(rp.body.data.en_attente, 0);
  assert.equal(rp.body.data.demande_etat, 'en_cours');
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM tache_pauses WHERE tache_id = ? AND fin IS NULL').get(t.id).n, 0);
  assert.equal(journal('tache.fin_attente', t.id).length, 1);
  assert.equal((await o1.post(`/api/taches/${t.id}/fin-attente`, {})).body.code, 'TACHE_PAS_EN_ATTENTE');
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee' })).status, 200, 'reprise : elle se termine');
});

test('tâche à faire : pièce à commander, délai non suspendu ; reprise : « Planifiée » par la date', async () => {
  const { d, t } = await tacheAffectee({ date: jour(1) });
  assert.equal(etatDemande(d.id).etat, 'planifiee');
  const r = await o1.post(`/api/taches/${t.id}/attente`, { motif_id: motifs.piece });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(etatDemande(d.id), { etat: 'en_attente', attente_suspend: 0 });
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM tache_pauses WHERE tache_id = ?').get(t.id).n, 0, 'pas de pause sur une tâche à faire');
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' })).body.code, 'TACHE_EN_ATTENTE');
  const rp = await o1.post(`/api/taches/${t.id}/fin-attente`, {});
  assert.equal(rp.body.data.demande_etat, 'planifiee');
});

test('deux tâches en attente : la demande attend jusqu’à la reprise de la dernière ; demande déjà en attente : la tâche seule', async () => {
  const { d, t } = await tacheAffectee();
  const t2 = (await resp.post(`/api/demandes/${d.id}/taches`, { titre: 'Contrôler le tableau' })).body.data;
  assert.equal((await resp.put(`/api/taches/${t2.id}/affectation`, { ouvriers: [o1.id], date_prevue: jour(0) })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t.id}/attente`, { motif_id: motifs.piece })).status, 200);
  const r2 = await o1.post(`/api/taches/${t2.id}/attente`, { motif_id: motifs.prestataire });
  assert.equal(r2.status, 200, JSON.stringify(r2.body));
  assert.equal(r2.body.data.demande_passage_auto, null, 'déjà en attente');
  assert.equal(journal('demande.transition', d.id).filter((x) => x.vers === 'en_attente').length, 1);
  assert.equal((await o1.post(`/api/taches/${t.id}/fin-attente`, {})).body.data.demande_etat, 'en_attente', 'une autre tâche attend encore');
  assert.equal((await o1.post(`/api/taches/${t2.id}/fin-attente`, {})).body.data.demande_etat, 'planifiee');
});

test('le gestionnaire sort la demande de l’attente : l’attente des tâches est levée ; le service lève aussi l’attente par un passage', async () => {
  const { d, t } = await tacheAffectee();
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t.id}/attente`, { motif_id: motifs.demandeur })).status, 200);
  const tr = await gest.post(`/api/demandes/${d.id}/transitions`, { etat: 'en_cours' });
  assert.equal(tr.status, 200, JSON.stringify(tr.body));
  const f = (await o1.get(`/api/taches/${t.id}/intervention`)).body.data.tache;
  assert.equal(f.en_attente, 0);
  assert.equal(f.en_pause, 0, 'pause de l’attente fermée');
  assert.ok(f.actions.includes('terminee'));
  // Service : passage direct d'une tâche en attente.
  const { t: t2 } = await tacheAffectee();
  assert.equal((await o1.post(`/api/taches/${t2.id}/attente`, { motif_id: motifs.piece })).status, 200);
  const s = await resp.post(`/api/taches/${t2.id}/etat`, { etat: 'annulee', motif: 'Remplacée' });
  assert.equal(s.status, 200, JSON.stringify(s.body));
  assert.equal(s.body.data.en_attente, 0);
});

test('refus : demande à qualifier, tâche terminée, motif d’une autre liste ou désactivé, autre ouvrier, autre entité ; chef d’équipe « pour » ; MCP', async () => {
  const d = (await agent.post('/api/demandes', { lieu_id: local, categorie_id: eclairage.id, description: 'Prise arrachée dans le couloir.' })).body.data;
  const t = (await resp.post(`/api/demandes/${d.id}/taches`, { titre: 'Refixer la prise' })).body.data;
  assert.equal((await resp.put(`/api/taches/${t.id}/affectation`, { ouvriers: [o1.id] })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t.id}/attente`, { motif_id: motifs.piece })).body.code, 'DEMANDE_A_QUALIFIER');
  assert.equal((await o1.get(`/api/taches/${t.id}/intervention`)).body.data.tache.attente_possible, 0);
  const { t: t2 } = await tacheAffectee();
  const usure = (await resp.get('/api/listes-valeurs?liste=cause_panne&limit=200')).body.data.find((v) => v.code === 'usure').id;
  assert.equal((await o1.post(`/api/taches/${t2.id}/attente`, { motif_id: usure })).status, 409, 'valeur d’une autre liste');
  assert.equal((await o2.post(`/api/taches/${t2.id}/attente`, { motif_id: motifs.piece })).status, 404);
  assert.equal((await gestB.post(`/api/taches/${t2.id}/attente`, { motif_id: motifs.piece })).status, 403);
  const c = await chef.post(`/api/taches/${t2.id}/attente`, { motif_id: motifs.piece });
  assert.equal(c.status, 200, JSON.stringify(c.body));
  assert.deepEqual(journal('tache.attente', t2.id).at(-1).pour_ouvriers, [o1.id]);
  const m = await tool(o1, 'reprendre_apres_attente_tache', { id: t2.id });
  assert.equal(m.data.en_attente, 0);
  const m2 = await tool(o1, 'mettre_en_attente_tache', { id: t2.id, motif_id: motifs.acces });
  assert.equal(m2.data.attente_motif.code, 'acces');
  assert.equal(journal('tache.attente', t2.id).at(-1).channel, 'mcp');
  assert.equal((await o1.post(`/api/taches/${t2.id}/fin-attente`, {})).status, 200);
  assert.equal((await o1.post(`/api/taches/${t2.id}/etat`, { etat: 'terminee', debut: new Date(Date.now() - 3600000).toISOString(), fin: new Date().toISOString() })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t2.id}/attente`, { motif_id: motifs.piece })).body.code, 'TACHE_FERMEE');
  // Une valeur désactivée n'est plus admise ni proposée.
  const { t: t3 } = await tacheAffectee();
  assert.equal((await resp.del(`/api/listes-valeurs/${motifs.budget}`, { motif: 'Plus utilisé' })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t3.id}/attente`, { motif_id: motifs.budget })).status, 409);
  assert.ok(!(await o1.get(`/api/taches/${t3.id}/intervention`)).body.data.tache.motifs_attente.some((x) => x.code === 'budget'));
});

test('mise en attente par le gestionnaire : ses collègues sont avertis, pas lui', async () => {
  const { d, t } = await tacheAffectee();
  const r = await gest.post(`/api/taches/${t.id}/attente`, { motif_id: motifs.prestataire });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.demande_etat, 'en_attente');
  assert.equal(notifs(gest.id, d.id).length + courriels(gest.id, d.id).length, 0, 'pas d’avis de sa propre action');
  assert.equal(notifs(resp.id, d.id).length, 1);
});
