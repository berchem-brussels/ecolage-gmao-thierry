/**
 * Photos avant et après d'une tâche (0.22.0, étape 18, point 5 bis ; OUV-04, DV-211) : dépôt par l'intervenant ou le
 * service, moment obligatoire, photos seulement, plafond par tâche réglable, jour même pour l'ouvrier sur une tâche
 * terminée, lecture par le demandeur selon « photos_visibles », suppression réelle, journal sans contenu, MCP.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, setup, person } = require('./helpers');
const { jpeg } = require('./fixtures');
const { getDb } = require('../src/database');
const { PIECES_DIR } = require('../src/config');

let srv;
let admin;
let ea;
let resp;
let gest;
let o1;
let o2;
let agent;
let lieu;
let eclairage;
let demande;
let tache;

const jour = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + n * 86400000));
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const regler = (cle, valeur) => resp.put(`/api/parametres-entite/${cle}`, { valeur });
const journal = (action) => getDb().prepare('SELECT details_json FROM audit_log WHERE action = ? ORDER BY id').all(action).map((x) => JSON.parse(x.details_json));
const fichierDe = (id) => getDb().prepare('SELECT fichier FROM tache_photos WHERE id = ?').get(id);

async function deposer(c, tacheId, moment = 'avant', { blob, nom = 'photo.jpg' } = {}) {
  const body = new FormData();
  body.append('fichier', blob || new Blob([jpeg()], { type: 'image/jpeg' }), nom);
  const q = moment === null ? '' : `?moment=${moment}`;
  const res = await fetch(`${srv.base}/api/taches/${tacheId}/photos${q}`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body });
  return { status: res.status, body: await res.json() };
}

async function nouvelleTache(affectation = { ouvriers: [o1.id], date_prevue: jour(0) }) {
  const dem = (await agent.post('/api/demandes', { lieu_id: lieu, categorie_id: eclairage.id, description: 'La lampe du hall ne s’allume plus.' })).body.data;
  assert.equal((await resp.post(`/api/demandes/${dem.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: lieu, priorite: 'P2', motif_priorite: 'Essai' })).status, 200);
  const t = (await resp.post(`/api/demandes/${dem.id}/taches`, { titre: 'Remplacer la lampe' })).body.data;
  assert.equal((await resp.put(`/api/taches/${t.id}/affectation`, affectation)).status, 200);
  return { dem, t };
}

before(async () => {
  srv = await startServer();
  ({ admin, ea } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.ph@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.ph@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  o1 = await person(srv.base, admin, 'o1.ph@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.ph@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.ph@exemple.test', ea.id);
  lieu = (await resp.post('/api/lieux', { nature: 'site', code: 'PH', nom_fr: 'Dépôt', nom_nl: 'Depot' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  ({ dem: demande, t: tache } = await nouvelleTache());
});
after(() => srv.stop());

test('l’ouvrier de la tâche dépose une photo « avant » : liste, fichier lisible, journal sans contenu ni nom de fichier', async () => {
  const r = await deposer(o1, tache.id, 'avant');
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.data.photos.length, 1);
  const p = r.body.data.photos[0];
  assert.equal(p.moment, 'avant');
  assert.equal(p.auteur_id, o1.id);
  assert.equal(p.peut_supprimer, 1);
  assert.equal(r.body.data.plafond, 5);
  assert.equal(r.body.data.peut_ajouter, 1);
  assert.equal('fichier' in p, false, 'le nom sur le disque ne sort jamais');
  const f = await fetch(`${srv.base}/api/taches/photos/${p.id}/fichier`, { headers: { Cookie: o1.cookie } });
  assert.equal(f.status, 200);
  assert.equal(f.headers.get('content-type'), 'image/jpeg');
  assert.match(f.headers.get('content-disposition'), /attachment/);
  const j = journal('tache.photo').pop();
  assert.deepEqual(Object.keys(j).sort(), ['moment', 'numero', 'octets', 'rang']);
  assert.equal(j.moment, 'avant');
});

test('moment obligatoire et contrôlé ; photos seulement ; autre ouvrier : la tâche n’existe pas pour lui', async () => {
  assert.equal((await deposer(o1, tache.id, null)).status, 400);
  assert.equal((await deposer(o1, tache.id, 'pendant')).status, 400);
  const pdf = await deposer(o1, tache.id, 'apres', { blob: new Blob([Buffer.from('%PDF-1.4\n%%EOF')], { type: 'application/pdf' }), nom: 'x.pdf' });
  assert.equal(pdf.status, 400);
  const faux = await deposer(o1, tache.id, 'apres', { blob: new Blob([Buffer.from('pas une image')], { type: 'image/jpeg' }) });
  assert.equal(faux.status, 400, 'type lu sur les premiers octets');
  assert.equal((await deposer(o2, tache.id, 'avant')).status, 404);
  assert.equal((await o2.get(`/api/taches/${tache.id}/photos`)).status, 404);
  const p = (await gest.get(`/api/taches/${tache.id}/photos`)).body.data.photos[0];
  assert.equal((await fetch(`${srv.base}/api/taches/photos/${p.id}/fichier`, { headers: { Cookie: o2.cookie } })).status, 403);
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM tache_photos WHERE tache_id = ?').get(tache.id).n, 1, 'rien d’écrit');
});

test('plafond par tâche réglable : atteint → 409 PHOTOS_PLAFOND ; 0 ferme le dépôt, les photos restent', async () => {
  assert.equal((await regler('pieces.photos_tache_max', '2')).status, 200);
  assert.equal((await deposer(o1, tache.id, 'apres')).status, 201);
  const trop = await deposer(o1, tache.id, 'apres');
  assert.equal(trop.status, 409);
  assert.equal(trop.body.code, 'PHOTOS_PLAFOND');
  assert.equal((await o1.get(`/api/taches/${tache.id}/photos`)).body.data.peut_ajouter, 0);
  assert.equal((await regler('pieces.photos_tache_max', '0')).status, 200);
  const ferme = await deposer(gest, tache.id, 'avant');
  assert.equal(ferme.body.code, 'PHOTOS_FERMEES');
  assert.equal((await gest.get(`/api/taches/${tache.id}/photos`)).body.data.photos.length, 2);
  assert.equal((await resp.del('/api/parametres-entite/pieces.photos_tache_max')).status, 200);
});

test('tâche terminée : l’ouvrier ajoute le jour même, pas le lendemain ; le service toujours ; tâche annulée ou demande clôturée : refus', async () => {
  const { t } = await nouvelleTache();
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' })).status, 200);
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee' })).status, 200);
  assert.equal((await deposer(o1, t.id, 'apres')).status, 201, 'le jour même');
  getDb().prepare("UPDATE demande_taches SET fin_reelle = datetime('now', '-2 days'), debut_reel = datetime('now', '-2 days', '-1 hour') WHERE id = ?").run(t.id);
  const tard = await deposer(o1, t.id, 'apres');
  assert.equal(tard.status, 403);
  assert.equal(tard.body.code, 'PHOTOS_JOUR_MEME');
  const sienne = (await o1.get(`/api/taches/${t.id}/photos`)).body.data.photos[0];
  assert.equal(sienne.peut_supprimer, 0, 'il ne retire plus non plus');
  assert.equal((await o1.del(`/api/taches/photos/${sienne.id}`)).status, 403);
  assert.equal((await deposer(gest, t.id, 'apres')).status, 201, 'le service sans limite de jour');
  const { t: t2 } = await nouvelleTache();
  assert.equal((await resp.post(`/api/taches/${t2.id}/etat`, { etat: 'annulee', motif: 'Doublon' })).status, 200);
  const annulee = await deposer(gest, t2.id, 'avant');
  assert.equal(annulee.status, 409);
  assert.equal(annulee.body.code, 'TACHE_ANNULEE');
  // Demande clôturée : plus aucun dépôt, même par le service.
  const { dem: d3, t: t3 } = await nouvelleTache();
  getDb().prepare("UPDATE demandes SET etat = 'cloturee' WHERE id = ?").run(d3.id);
  const fermee = await deposer(gest, t3.id, 'apres');
  assert.equal(fermee.status, 409);
  assert.equal(fermee.body.code, 'DEMANDE_FERMEE');
});

test('demandeur : photos « après » seulement (SUI-08), sans l’auteur ; masquées, ni liste ni fichier', async () => {
  const vues = await agent.get(`/api/demandes/${demande.id}/photos-taches`);
  assert.equal(vues.status, 200);
  assert.equal(vues.body.data.visibles_demandeur, 1);
  for (const p of vues.body.data.photos) {
    assert.equal('auteur_id' in p, false);
    assert.equal('auteur_nom' in p, false);
    assert.equal(p.peut_supprimer, 0);
  }
  assert.deepEqual(vues.body.data.photos.map((p) => p.moment), ['apres'], 'jamais la photo « avant »');
  const service = (await gest.get(`/api/demandes/${demande.id}/photos-taches`)).body.data.photos;
  const avant = service.find((p) => p.moment === 'avant').id;
  assert.equal((await fetch(`${srv.base}/api/taches/photos/${avant}/fichier`, { headers: { Cookie: agent.cookie } })).status, 403, 'fichier « avant » refusé au demandeur');
  const id = vues.body.data.photos[0].id;
  assert.equal((await fetch(`${srv.base}/api/taches/photos/${id}/fichier`, { headers: { Cookie: agent.cookie } })).status, 200);
  assert.equal((await agent.get(`/api/taches/${tache.id}/photos`)).status, 403, 'la liste par tâche reste au service et aux intervenants');
  getDb().prepare('UPDATE demandes SET photos_visibles = 0 WHERE id = ?').run(demande.id);
  const cachees = await agent.get(`/api/demandes/${demande.id}/photos-taches`);
  assert.deepEqual(cachees.body.data.photos, []);
  assert.equal(cachees.body.data.visibles_demandeur, 0);
  assert.equal((await fetch(`${srv.base}/api/taches/photos/${id}/fichier`, { headers: { Cookie: agent.cookie } })).status, 403);
  assert.equal((await gest.get(`/api/demandes/${demande.id}/photos-taches`)).body.data.photos.length, 2, 'le service les voit toujours');
  getDb().prepare('UPDATE demandes SET photos_visibles = 1 WHERE id = ?').run(demande.id);
  const autre = await person(srv.base, admin, 'autre.ph@exemple.test', ea.id);
  assert.equal((await autre.get(`/api/demandes/${demande.id}/photos-taches`)).status, 403);
});

test('suppression réelle : l’auteur le jour même, pas la photo d’un autre ; le gestionnaire toujours ; fichier effacé', async () => {
  const { t } = await nouvelleTache();
  const mienne = (await deposer(o1, t.id, 'avant')).body.data.photos[0];
  const duService = (await deposer(gest, t.id, 'avant')).body.data.photos.find((p) => p.auteur_id === gest.id);
  assert.equal((await o1.get(`/api/taches/${t.id}/photos`)).body.data.photos.find((p) => p.id === duService.id).peut_supprimer, 0);
  assert.equal((await o1.del(`/api/taches/photos/${duService.id}`)).status, 403);
  const disque = path.join(PIECES_DIR, fichierDe(mienne.id).fichier);
  assert.ok(fs.existsSync(disque));
  assert.equal((await o1.del(`/api/taches/photos/${mienne.id}`)).status, 200);
  assert.equal(fs.existsSync(disque), false, 'fichier effacé du disque');
  assert.equal(fichierDe(mienne.id), undefined);
  assert.equal((await gest.del(`/api/taches/photos/${duService.id}`)).status, 200);
  const j = journal('tache.photo_supprimee');
  assert.equal(j.length, 2);
  assert.deepEqual(Object.keys(j[0]).sort(), ['moment', 'numero', 'octets', 'rang']);
});

test('MCP : liste par tâche et par demande ; suppression en deux appels ; aucun dépôt', async () => {
  const { t } = await nouvelleTache();
  const p = (await deposer(o1, t.id, 'avant')).body.data.photos[0];
  const l = await tool(o1, 'list_photos_tache', { id: t.id });
  assert.deepEqual(l.data.photos.map((x) => x.id), [p.id]);
  assert.equal((await tool(gest, 'list_photos_demande', { id: t.demande_id })).data.photos.length, 1);
  assert.equal((await tool(o2, 'list_photos_tache', { id: t.id })).code, 'NOT_FOUND');
  const prep = await tool(gest, 'prepare_delete_photo_tache', { id: p.id });
  assert.equal(prep.data.action, 'delete_photo_tache');
  assert.equal(fichierDe(p.id) !== undefined, true, 'rien effacé à la préparation');
  const conf = await tool(gest, 'confirm_delete_photo_tache', { id: p.id, confirmation_token: prep.data.confirmation_token });
  assert.equal(conf.data.supprime, 1, JSON.stringify(conf));
  const outils = (await o1.mcp('tools/list', {})).body.result.tools.map((x) => x.name);
  assert.equal(outils.some((n) => /photo/.test(n) && /(add|create|upload|depos)/.test(n)), false);
});
