/**
 * Signature du responsable du local (0.23.0, étape 19, point 4 ; OUV-09 ; règle 22 de services/taches.js et
 * services/signatures-taches.js) : exigée par la catégorie (une nature reprend son domaine), l'intervenant ne termine pas
 * sans elle, le service n'est pas bloqué ; image PNG contrôlée, remplacée tant que la tâche est ouverte, figée ensuite ;
 * lue par le service et l'intervenant, jamais par le demandeur ; journal sans nom ni image.
 * Aussi : intervenant montré au demandeur (SUI-07, règle 23) et photos « après » seulement (SUI-08, photos-taches.test.js).
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, setup, person } = require('./helpers');
const { png, jpeg } = require('./fixtures');
const { getDb } = require('../src/database');
const { PIECES_DIR } = require('../src/config');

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

const NOM = 'Madame Signataire-Témoin';
const jour = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + n * 86400000));
const image = (buf = png({ width: 300, height: 120 })) => `data:image/png;base64,${buf.toString('base64')}`;
const fichierDe = (tacheId) => (getDb().prepare('SELECT fichier FROM tache_signatures WHERE tache_id = ?').get(tacheId) || {}).fichier;
const lireFichier = (c, tacheId) => fetch(`${srv.base}/api/taches/${tacheId}/signature/fichier`, { headers: { Cookie: c.cookie } });

async function tacheAffectee(ouvriers = [o1.id], extra = {}) {
  const d = (await agent.post('/api/demandes', { lieu_id: local, categorie_id: eclairage.id, description: 'La lampe du bureau ne s’allume plus.' })).body.data;
  assert.equal((await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: local, priorite: 'P2', motif_priorite: 'Essai' })).status, 200);
  const t = (await resp.post(`/api/demandes/${d.id}/taches`, { titre: 'Remplacer le tube' })).body.data;
  assert.equal((await resp.put(`/api/taches/${t.id}/affectation`, { ouvriers, date_prevue: jour(0), ...extra })).status, 200);
  return { d, t };
}

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.sg@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.sg@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  gestB = await person(srv.base, admin, 'gestb.sg@exemple.test', eb.id, [[eb.id, 'gestionnaire']]);
  chef = await person(srv.base, admin, 'chef.sg@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  o1 = await person(srv.base, admin, 'o1.sg@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.sg@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.sg@exemple.test', ea.id);
  getDb().prepare("UPDATE users SET first_name = 'Karim', last_name = 'Famillenom' WHERE id = ?").run(o1.id);
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'SG', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  local = (await resp.post('/api/lieux', { nature: 'batiment', parent_id: site.id, code: 'SG-1', nom_fr: 'Bâtiment 1', nom_nl: 'Gebouw 1' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  assert.equal((await resp.post('/api/equipes', { code: 'ELEC', nom_fr: 'Électriciens', nom_nl: 'Elektriciens', chef_id: chef.id, membres: [o1.id] })).status, 201);
});
after(() => srv.stop());

test('catégorie : un domaine porte « signature exigée » (non par défaut), une nature la reprend ou a la sienne', async () => {
  assert.equal(eclairage.signature, null);
  assert.equal(eclairage.signature_effective, 0, 'non exigée par défaut');
  const domaine = (await resp.get(`/api/categories/${eclairage.parent_id}`)).body.data;
  assert.equal(domaine.signature, 0);
  assert.equal((await resp.put(`/api/categories/${domaine.id}`, { signature: null })).body.code, 'CATEGORIE_DOMAINE');
  assert.equal((await resp.put(`/api/categories/${domaine.id}`, { signature: 1 })).status, 200);
  assert.equal((await resp.get(`/api/categories/${eclairage.id}`)).body.data.signature_effective, 1, 'la nature reprend son domaine');
  assert.equal((await resp.put(`/api/categories/${eclairage.id}`, { signature: 0 })).body.data.signature_effective, 0, 'la sienne l’emporte');
  assert.equal((await gest.put(`/api/categories/${eclairage.id}`, { signature: 1 })).status, 403, 'le responsable seulement');
  assert.equal((await resp.put(`/api/categories/${eclairage.id}`, { signature: null })).status, 200);
});

test('exigée : l’ouvrier ne termine pas sans elle ; il fait signer, termine, la signature est figée ; journal sans nom', async () => {
  const { t } = await tacheAffectee();
  const f0 = (await o1.get(`/api/taches/${t.id}/intervention`)).body.data.tache.signature;
  assert.deepEqual({ exigee: f0.exigee, donnee: f0.donnee, possible: f0.possible }, { exigee: 1, donnee: 0, possible: 1 });
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' })).status, 200);
  const refus = await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee' });
  assert.equal(refus.status, 409);
  assert.equal(refus.body.code, 'SIGNATURE_REQUISE');
  const s = await o1.post(`/api/taches/${t.id}/signature`, { signataire: `  ${NOM} `, image: image() });
  assert.equal(s.status, 200, JSON.stringify(s.body));
  assert.equal(s.body.data.donnee, 1);
  assert.equal(s.body.data.signataire, NOM);
  assert.equal(s.body.data.auteur_nom, undefined, 'l’ouvrier ne lit pas l’auteur');
  const disque = path.join(PIECES_DIR, fichierDe(t.id));
  assert.ok(fs.existsSync(disque));
  assert.ok(!fs.readFileSync(disque).includes(Buffer.from('AUTEUR-PERSONNEL')), 'métadonnées retirées');
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee' })).status, 200);
  const figee = await o1.post(`/api/taches/${t.id}/signature`, { signataire: NOM, image: image() });
  assert.equal(figee.status, 409);
  assert.equal(figee.body.code, 'SIGNATURE_FIGEE');
  assert.equal((await gest.post(`/api/taches/${t.id}/signature`, { signataire: NOM, image: image() })).body.code, 'SIGNATURE_FIGEE', 'figée pour le service aussi');
  const j = getDb().prepare("SELECT details_json, user_id FROM audit_log WHERE action = 'tache.signature' AND entity_id = ?").all(t.id);
  assert.equal(j.length, 1);
  assert.equal(j[0].user_id, o1.id);
  assert.doesNotMatch(j[0].details_json, /Signataire|Témoin|base64/);
  assert.equal(JSON.parse(j[0].details_json).remplacee, 0);
});

test('signer de nouveau remplace (ancien fichier effacé) ; image refusée si ce n’est pas un PNG ou trop lourde', async () => {
  const { t } = await tacheAffectee();
  assert.equal((await o1.post(`/api/taches/${t.id}/signature`, { signataire: NOM, image: image() })).status, 200);
  const premier = path.join(PIECES_DIR, fichierDe(t.id));
  const r = await o1.post(`/api/taches/${t.id}/signature`, { signataire: 'Autre Personne', image: image() });
  assert.equal(r.body.data.signataire, 'Autre Personne');
  assert.equal(fs.existsSync(premier), false, 'ancienne image effacée');
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM tache_signatures WHERE tache_id = ?').get(t.id).n, 1);
  assert.equal(JSON.parse(getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'tache.signature' AND entity_id = ? ORDER BY id DESC").get(t.id).details_json).remplacee, 1);
  const faux = await o1.post(`/api/taches/${t.id}/signature`, { signataire: NOM, image: `data:image/png;base64,${jpeg().toString('base64')}` });
  assert.equal(faux.status, 400);
  assert.equal(faux.body.code, 'FILE_TYPE');
  assert.equal((await o1.post(`/api/taches/${t.id}/signature`, { signataire: NOM, image: 'data:image/jpeg;base64,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' })).body.code, 'FILE_TYPE');
  const lourd = await o1.post(`/api/taches/${t.id}/signature`, { signataire: NOM, image: image(Buffer.concat([png(), Buffer.alloc(155000, 1)])) });
  assert.equal(lourd.status, 413);
  assert.equal((await o1.post(`/api/taches/${t.id}/signature`, { signataire: 'X', image: image() })).status, 400, 'nom de 2 caractères au moins');
});

test('le service n’est pas bloqué ; non exigée, la signature reste possible ; tâche en attente : pas de signature par l’ouvrier', async () => {
  const domaine = eclairage.parent_id;
  assert.equal((await resp.put(`/api/categories/${domaine}`, { signature: 1 })).status, 200);
  const { t } = await tacheAffectee();
  assert.equal((await gest.post(`/api/taches/${t.id}/etat`, { etat: 'terminee', debut: new Date(Date.now() - 3600000).toISOString(), fin: new Date().toISOString() })).status, 200);
  assert.equal((await resp.put(`/api/categories/${domaine}`, { signature: 0 })).status, 200);
  const { t: t2 } = await tacheAffectee();
  const f = (await o1.get(`/api/taches/${t2.id}/intervention`)).body.data.tache.signature;
  assert.deepEqual({ exigee: f.exigee, possible: f.possible }, { exigee: 0, possible: 1 });
  assert.equal((await o1.post(`/api/taches/${t2.id}/etat`, { etat: 'en_cours' })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t2.id}/etat`, { etat: 'terminee' })).status, 200, 'non exigée : termine sans');
  const { t: t3 } = await tacheAffectee();
  const motif = (await resp.get('/api/listes-valeurs?liste=motif_attente&limit=50')).body.data[0].id;
  assert.equal((await o1.post(`/api/taches/${t3.id}/attente`, { motif_id: motif })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t3.id}/signature`, { signataire: NOM, image: image() })).body.code, 'TACHE_EN_ATTENTE');
});

test('lecture : service et intervenant ; jamais le demandeur ; un autre ouvrier 404 ; autre entité 403', async () => {
  const { d, t } = await tacheAffectee();
  assert.equal((await o1.post(`/api/taches/${t.id}/signature`, { signataire: NOM, image: image() })).status, 200);
  assert.equal((await lireFichier(o1, t.id)).status, 200);
  const r = await lireFichier(resp, t.id);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/png');
  assert.equal(r.headers.get('cache-control'), 'private, no-store');
  const service = (await resp.get(`/api/demandes/${d.id}`)).body.data.taches.find((x) => x.id === t.id).signature;
  assert.equal(service.signataire, NOM);
  assert.equal(service.auteur_nom, 'Famillenom', 'le service lit qui a fait signer');
  assert.equal((await lireFichier(agent, t.id)).status, 403);
  const fiche = await agent.get(`/api/demandes/${d.id}`);
  assert.doesNotMatch(JSON.stringify(fiche.body), /Signataire-Témoin|signataire/, 'rien de la signature pour le demandeur');
  assert.equal((await lireFichier(o2, t.id)).status, 404);
  assert.equal((await o2.post(`/api/taches/${t.id}/signature`, { signataire: NOM, image: image() })).status, 404);
  assert.equal((await lireFichier(gestB, t.id)).status, 403);
  assert.equal((await gestB.post(`/api/taches/${t.id}/signature`, { signataire: NOM, image: image() })).status, 403);
  assert.equal((await agent.post(`/api/taches/${t.id}/signature`, { signataire: NOM, image: image() })).status, 403);
});

test('SUI-07 : le demandeur lit le nom de l’équipe par défaut, le prénom si l’entité le règle, jamais le nom de famille', async () => {
  const { d, t } = await tacheAffectee();
  const avant = (await agent.get(`/api/demandes/${d.id}`)).body.data;
  assert.deepEqual(avant.intervenants, [{ fr: 'Électriciens', nl: 'Elektriciens' }], 'équipe de l’ouvrier');
  assert.equal((await resp.put('/api/parametres-entite/demandes.intervenant_montre', { valeur: 'prenom' })).status, 200);
  const apres = (await agent.get(`/api/demandes/${d.id}`)).body.data;
  assert.deepEqual(apres.intervenants, [{ fr: 'Karim', nl: 'Karim' }]);
  assert.doesNotMatch(JSON.stringify(apres), /Famillenom/);
  // Une tâche confiée à l'équipe seule : son nom, même réglée sur le prénom.
  const { d: d2 } = await tacheAffectee([], { ouvriers: undefined, equipe_id: (await resp.get('/api/equipes')).body.data.find((e) => e.code === 'ELEC').id });
  assert.deepEqual((await agent.get(`/api/demandes/${d2.id}`)).body.data.intervenants, [{ fr: 'Électriciens', nl: 'Elektriciens' }]);
  // Une tâche annulée ne compte plus.
  assert.equal((await resp.post(`/api/taches/${t.id}/etat`, { etat: 'annulee', motif: 'Essai' })).status, 200);
  assert.deepEqual((await agent.get(`/api/demandes/${d.id}`)).body.data.intervenants, []);
  assert.equal((await resp.put('/api/parametres-entite/demandes.intervenant_montre', { valeur: 'equipe' })).status, 200);
});
