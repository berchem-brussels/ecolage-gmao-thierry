/**
 * Fiche fille (GES-10), matrice impact et urgence (PRI-05) et modèles de demandes fréquentes (DEM-14) ; version 0.26.0,
 * étape 21 B, point 1. Fille : au nom du demandeur de la mère, liens dans les deux sens, accusé de réception, états
 * refusés, droits, MCP. Matrice : priorité proposée, motif compté par rapport à elle, réglage de l'entité, ensemble ou
 * pas du tout, champs internes. Modèles : droits, catégorie admise, désactivation, journal sans texte, raccourcis
 * (modèles et demandes habituelles de la personne seule).
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');

let srv;
let admin;
let ea;
let gest;
let resp;
let agent;
let autre;
let lieu;
let lieu2;
let eclairage;
let plomberie;
let fuite;
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const notifs = (userId, evenement) => getDb().prepare('SELECT * FROM notifications WHERE user_id = ? AND evenement = ? ORDER BY id').all(userId, evenement);

async function deposer(c = agent, { l = lieu, cat = eclairage, danger = 0 } = {}) {
  const r = await c.post('/api/demandes', { lieu_id: l, categorie_id: cat.id, description: 'La lampe du couloir ne s’allume plus.', danger });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.data;
}
const qualifier = (d, corps) => gest.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: d.categorie_id, lieu_id: d.lieu_id, ...corps });

before(async () => {
  srv = await startServer();
  ({ admin, ea } = await setup(srv.base));
  gest = await person(srv.base, admin, 'gest.fmm@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  resp = await person(srv.base, admin, 'resp.fmm@exemple.test', ea.id, [[ea.id, 'responsable']]);
  agent = await person(srv.base, admin, 'agent.fmm@exemple.test', ea.id);
  autre = await person(srv.base, admin, 'autre.fmm@exemple.test', ea.id);
  lieu = (await gest.post('/api/lieux', { nature: 'site', code: 'FMM', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data.id;
  lieu2 = (await gest.post('/api/lieux', { nature: 'site', code: 'FMM2', nom_fr: 'Bibliothèque', nom_nl: 'Bibliotheek' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  plomberie = (await agent.get('/api/categories?niveau=domaine&q=plomberie')).body.data[0];
  fuite = (await agent.get('/api/categories?niveau=nature&q=fuite')).body.data[0];
});
after(() => srv.stop());

test('fiche fille : au nom du demandeur de la mère, liens dans les deux sens, accusé au demandeur, journal', async () => {
  const mere = await deposer();
  assert.equal((await qualifier(mere, { priorite: mere.priorite })).status, 200);
  const r = await gest.post(`/api/demandes/${mere.id}/fille`, { description: 'Remplacer aussi l’interrupteur abîmé, vu sur place.' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const f = r.body.data;
  assert.notEqual(f.numero, mere.numero);
  assert.deepEqual([f.demandeur_id, f.lieu_id, f.categorie_id, f.mere_id, f.mere_numero, f.etat, f.canal], [agent.id, lieu, eclairage.id, mere.id, mere.numero, 'a_qualifier', 'ecran']);
  assert.equal(getDb().prepare('SELECT created_by FROM demandes WHERE id = ?').get(f.id).created_by, gest.id);
  const m = (await gest.get(`/api/demandes/${mere.id}`)).body.data;
  assert.deepEqual(m.filles.map((x) => x.id), [f.id]);
  assert.equal(m.fille_possible, 1);
  assert.equal(m.etat, 'qualifiee', 'la mère ne change pas');
  // Le demandeur lit la fille, le lien vers sa mère, et a reçu l'accusé de réception.
  const vue = (await agent.get(`/api/demandes/${f.id}`)).body.data;
  assert.equal(vue.mere_numero, mere.numero);
  assert.equal(vue.fille_possible, 0);
  assert.equal(notifs(agent.id, 'demande.recue').filter((x) => x.objet_id === f.id).length, 1);
  assert.equal((await agent.get(`/api/demandes/${mere.id}`)).body.data.filles.length, 1);
  const j = JSON.parse(getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'demande.create' AND entity_id = ?").get(f.id).details_json);
  assert.equal(j.mere_id, mere.id);
  assert.equal(j.demandeur_id, undefined, 'pas un encodage');
  // Lieu et catégorie choisis ; le brouillon de la personne qui crée n'est pas touché.
  const f2 = (await gest.post(`/api/demandes/${mere.id}/fille`, { description: 'Fuite constatée dans les toilettes voisines.', lieu_id: lieu2, categorie_id: fuite.id })).body.data;
  assert.deepEqual([f2.lieu_id, f2.categorie_id], [lieu2, fuite.id]);
});

test('fiche fille : droits et états de la mère', async () => {
  const mere = await deposer();
  assert.equal((await agent.post(`/api/demandes/${mere.id}/fille`, { description: 'Une fille par le demandeur ?' })).status, 403);
  assert.equal((await gest.post(`/api/demandes/${mere.id}/fille`, { description: 'court' })).status, 400);
  assert.equal((await gest.post(`/api/demandes/${mere.id}/fille`, { description: 'Catégorie à préciser.', categorie_id: plomberie.id })).body.code, 'DEMANDE_CATEGORIE_A_PRECISER');
  assert.equal((await agent.post(`/api/demandes/${mere.id}/transitions`, { etat: 'annulee', commentaire: 'Plus nécessaire.' })).status, 200);
  const r = await gest.post(`/api/demandes/${mere.id}/fille`, { description: 'Travail complémentaire.' });
  assert.equal(r.body.code, 'FILLE_IMPOSSIBLE');
  assert.equal((await gest.get(`/api/demandes/${mere.id}`)).body.data.fille_possible, 0);
  // Par le MCP.
  const m2 = await deposer();
  const x = await tool(gest, 'create_demande_fille', { id: m2.id, description: 'Repeindre le mur après la réparation.' });
  assert.equal(x.data.mere_id, m2.id);
  assert.equal(getDb().prepare("SELECT channel FROM audit_log WHERE action = 'demande.create' AND entity_id = ?").get(x.data.id).channel, 'mcp');
});

test('matrice : priorité proposée par l’impact et l’urgence, motif compté par rapport à elle ; ensemble ou pas du tout', async () => {
  const d = await deposer();
  const fiche = (await gest.get(`/api/demandes/${d.id}`)).body.data;
  assert.equal(fiche.matrice.batiment.forte, 'P1');
  assert.equal(fiche.matrice.personne.faible, 'P4');
  assert.equal((await qualifier(d, { priorite: 'P1', impact: 'batiment' })).body.code, 'MATRICE_INCOMPLETE');
  assert.equal((await qualifier(d, { priorite: 'P3', impact: 'batiment', urgence: 'forte' })).body.code, 'MOTIF_PRIORITE_REQUIS');
  const r = await qualifier(d, { priorite: 'P1', impact: 'batiment', urgence: 'forte' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual([r.body.data.priorite, r.body.data.priorite_proposee, r.body.data.impact, r.body.data.urgence, r.body.data.motif_priorite], ['P1', 'P1', 'batiment', 'forte', null]);
  // Le demandeur ne lit ni l'impact ni l'urgence (champs internes).
  const vue = (await agent.get(`/api/demandes/${d.id}`)).body.data;
  assert.ok(!('impact' in vue) && !('urgence' in vue) && !('matrice' in vue));
  // Requalifiée sans impact ni urgence : ceux notés restent ; null les retire, la catégorie propose de nouveau.
  const r2 = await qualifier(d, { priorite: 'P2', motif_priorite: 'Un seul couloir' });
  assert.deepEqual([r2.body.data.impact, r2.body.data.priorite_proposee, r2.body.data.motif_priorite], ['batiment', 'P1', 'Un seul couloir']);
  const r3 = await qualifier(d, { priorite: eclairage.priorite_effective || 'P3', impact: null, urgence: null });
  assert.equal(r3.status, 200, JSON.stringify(r3.body));
  assert.deepEqual([r3.body.data.impact, r3.body.data.urgence], [null, null]);
  const j = JSON.parse(getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'demande.qualifier' AND entity_id = ? ORDER BY id DESC").get(d.id).details_json);
  assert.deepEqual([j.avant.impact, j.apres.impact], ['batiment', null]);
});

test('matrice : réglée par le responsable de l’entité ; un danger reste P1', async () => {
  assert.equal((await gest.put('/api/parametres-entite/matrice.personne_faible', { valeur: 'P2' })).status, 403);
  assert.equal((await resp.put('/api/parametres-entite/matrice.personne_faible', { valeur: 'P9' })).status, 400);
  assert.equal((await resp.put('/api/parametres-entite/matrice.personne_faible', { valeur: 'P2' })).status, 200);
  const d = await deposer();
  const r = await qualifier(d, { priorite: 'P2', impact: 'personne', urgence: 'faible' });
  assert.deepEqual([r.body.data.priorite_proposee, r.body.data.motif_priorite], ['P2', null]);
  const danger = await deposer(agent, { danger: 1 });
  assert.equal((await qualifier(danger, { priorite: 'P2', impact: 'personne', urgence: 'faible' })).body.code, 'MOTIF_PRIORITE_REQUIS', 'le danger propose P1');
  await resp.put('/api/parametres-entite/matrice.personne_faible', { valeur: 'P4' });
});

test('modèles de demandes : droits, catégorie admise, désactivation, journal sans texte', async () => {
  const corps = { titre_fr: 'Ampoule à remplacer', titre_nl: 'Lamp te vervangen', categorie_id: eclairage.id, description_fr: 'Ampoule grillée : ', description_nl: 'Lamp kapot: ' };
  assert.equal((await gest.post('/api/modeles-demande', corps)).status, 403);
  assert.equal((await agent.get('/api/modeles-demande')).status, 403);
  assert.equal((await resp.post('/api/modeles-demande', { ...corps, categorie_id: plomberie.id })).body.code, 'DEMANDE_CATEGORIE_A_PRECISER');
  const r = await resp.post('/api/modeles-demande', corps);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const m = r.body.data;
  assert.equal(m.categorie_libelle_fr, eclairage.libelle_fr);
  assert.deepEqual((await gest.get('/api/modeles-demande')).body.data.map((x) => x.id), [m.id], 'le gestionnaire lit');
  const j = JSON.parse(getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'modele_demande.create' AND entity_id = ?").get(m.id).details_json);
  assert.deepEqual(j, { titre_fr: 'Ampoule à remplacer', categorie_id: eclairage.id, description_fr: 1, description_nl: 1 });
  assert.equal((await resp.put(`/api/modeles-demande/${m.id}`, { description_fr: 'Autre texte' })).status, 200);
  const ju = JSON.parse(getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'modele_demande.update' AND entity_id = ?").get(m.id).details_json);
  assert.deepEqual(ju, { avant: { description_fr: 1 }, apres: { description_fr: 1 } }, 'aucun texte au journal');
  assert.ok((await agent.get('/api/demandes/raccourcis')).body.data.modeles.some((x) => x.id === m.id && x.description_nl === 'Lamp kapot:'));
  assert.equal((await resp.del(`/api/modeles-demande/${m.id}`, { motif: 'Plus utile' })).status, 200);
  assert.ok(!(await agent.get('/api/demandes/raccourcis')).body.data.modeles.some((x) => x.id === m.id), 'plus proposé');
  assert.equal((await resp.put(`/api/modeles-demande/${m.id}`, { is_active: 1 })).body.data.is_active, 1);
  // Par le MCP.
  assert.ok((await tool(gest, 'list_modeles_demande')).data.rows.some((x) => x.id === m.id));
});

test('raccourcis : demandes habituelles de la personne seule, deux fois au moins, catégorie et lieu admis', async () => {
  const agent2 = await person(srv.base, admin, 'agent2.fmm@exemple.test', ea.id);
  await deposer(agent2, { l: lieu2, cat: fuite });
  assert.deepEqual((await agent2.get('/api/demandes/raccourcis')).body.data.habituelles, [], 'une seule fois');
  await deposer(agent2, { l: lieu2, cat: fuite });
  await deposer(autre, { l: lieu, cat: eclairage });
  await deposer(autre, { l: lieu, cat: eclairage });
  const h = (await agent2.get('/api/demandes/raccourcis')).body.data.habituelles;
  assert.deepEqual(h.map((x) => [x.categorie_id, x.lieu_id, x.nombre]), [[fuite.id, lieu2, 2]], 'rien des demandes d’un autre agent');
  assert.equal(h[0].lieu_chemin.at(-1).nom_fr, 'Bibliothèque');
  // Lieu désactivé : plus proposé.
  assert.equal((await gest.del(`/api/lieux/${lieu2}`, { motif: 'Fermé' })).status, 200);
  assert.deepEqual((await agent2.get('/api/demandes/raccourcis')).body.data.habituelles, []);
  await gest.put(`/api/lieux/${lieu2}`, { is_active: 1 });
  assert.equal((await tool(agent2, 'get_raccourcis_demande')).data.habituelles.length, 1);
});

test('migration 024 : colonnes de la fille, de la matrice ; table des modèles', () => {
  const cols = getDb().prepare('PRAGMA table_info(demandes)').all().map((c) => c.name);
  for (const c of ['mere_id', 'impact', 'urgence']) assert.ok(cols.includes(c), c);
  assert.ok(getDb().prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'modeles_demande'").get());
});
