/**
 * Actions faites sans réseau et envoyées plus tard (0.24.0, étape 20, point 2 ; OUV-07) : heure du geste (X-Fait-Le) et
 * fenêtre admise, geste antérieur au début refusé, action rejouée jamais refaite (X-Action-Id), refus gardé et rendu de
 * nouveau, erreur du serveur non gardée, cloison entre personnes, en-têtes refusés hors des écritures des tâches,
 * migration 022_etape20, effacement des réponses gardées après 7 jours.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { startServer, setup, person } = require('./helpers');
const { png } = require('./fixtures');
const { getDb } = require('../src/database');
const horloge = require('../src/horloge');
const { lireFaitLe } = require('../src/routes/actions-appareil');

let srv;
let admin;
let ea;
let resp;
let o1;
let o2;
let agent;
let local;
let eclairage;

const jour = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + n * 86400000));
const ilya = (min) => new Date(Date.now() - min * 60000);
const sql = (d) => d.toISOString().replace('T', ' ').slice(0, 19);
const id = () => crypto.randomUUID();
const entetes = (cle, faitLe) => ({ headers: { ...(cle ? { 'X-Action-Id': cle } : {}), ...(faitLe ? { 'X-Fait-Le': faitLe.toISOString() } : {}) } });
const lignes = (userId) => getDb().prepare('SELECT cle, route, statut, fait_le FROM actions_appareil WHERE user_id = ? ORDER BY id').all(userId);
const journal = (action, eid) => getDb().prepare('SELECT details_json FROM audit_log WHERE action = ? AND entity_id = ? ORDER BY id').all(action, eid);

async function tacheAffectee(ouvriers = [o1.id]) {
  const d = (await agent.post('/api/demandes', { lieu_id: local, categorie_id: eclairage.id, description: 'La lampe du bureau ne s’allume plus.' })).body.data;
  assert.equal((await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: local, priorite: 'P2', motif_priorite: 'Essai' })).status, 200);
  const t = (await resp.post(`/api/demandes/${d.id}/taches`, { titre: 'Remplacer le tube' })).body.data;
  assert.equal((await resp.put(`/api/taches/${t.id}/affectation`, { ouvriers, date_prevue: jour(0) })).status, 200);
  return { d, t };
}

before(async () => {
  srv = await startServer();
  ({ admin, ea } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.aa@exemple.test', ea.id, [[ea.id, 'responsable']]);
  o1 = await person(srv.base, admin, 'o1.aa@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.aa@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.aa@exemple.test', ea.id);
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'AP', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  local = (await resp.post('/api/lieux', { nature: 'batiment', parent_id: site.id, code: 'AP-1', nom_fr: 'Bâtiment 1', nom_nl: 'Gebouw 1' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
});
after(() => srv.stop());

test('migration 022_etape20 : table des actions de l’appareil', () => {
  assert.ok(getDb().prepare("SELECT 1 FROM schema_migrations WHERE name = '022_etape20'").get());
  const cols = getDb().prepare('PRAGMA table_info(actions_appareil)').all().map((c) => c.name);
  assert.deepEqual(cols, ['id', 'user_id', 'cle', 'route', 'fait_le', 'statut', 'reponse_json', 'created_at']);
});

test('heure du geste : fenêtre de 72 heures en arrière et 2 minutes en avant ; format ISO seulement', () => {
  const maintenant = Date.parse('2026-12-03T10:00:00Z');
  assert.equal(lireFaitLe(undefined, maintenant), null);
  assert.equal(lireFaitLe('2026-12-03T09:00:00.000Z', maintenant).toISOString(), '2026-12-03T09:00:00.000Z');
  assert.ok(lireFaitLe('2026-11-30T10:30:00Z', maintenant), '71 h 30 en arrière : admis (week-end)');
  assert.ok(lireFaitLe('2026-12-03T10:01:30Z', maintenant), '90 s en avance : admis');
  for (const v of ['2026-11-30T09:59:00Z', '2026-12-03T10:03:00Z', 'hier', '1733220000000', '03/12/2026 09:00']) {
    assert.throws(() => lireFaitLe(v, maintenant), (e) => e.code === 'FAIT_LE', v);
  }
  // Hors d'une requête, l'heure du serveur.
  assert.equal(horloge.geste(), false);
  assert.ok(Math.abs(horloge.maintenant().getTime() - Date.now()) < 1000);
  const d = new Date('2026-12-03T08:00:00Z');
  assert.equal(horloge.avec(d, () => horloge.maintenant().toISOString()), d.toISOString());
  assert.equal(horloge.avec(null, () => horloge.geste()), false);
});

test('démarrer, pause, reprise, terminer sans réseau : chaque heure est celle du geste, pas celle de l’arrivée', async () => {
  const { t } = await tacheAffectee();
  const g = [ilya(90), ilya(60), ilya(45), ilya(10)];
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, entetes(id(), g[0]))).status, 200);
  assert.equal((await o1.post(`/api/taches/${t.id}/pause`, {}, entetes(id(), g[1]))).status, 200);
  assert.equal((await o1.post(`/api/taches/${t.id}/reprise`, {}, entetes(id(), g[2]))).status, 200);
  const r = await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee', compte_rendu: 'Tube remplacé.' }, entetes(id(), g[3]));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const db = getDb();
  const x = db.prepare('SELECT debut_reel, fin_reelle, compte_rendu_le FROM demande_taches WHERE id = ?').get(t.id);
  assert.deepEqual([x.debut_reel, x.fin_reelle], [sql(g[0]), sql(g[3])]);
  assert.equal(x.compte_rendu_le, sql(g[3]), 'compte rendu daté du geste');
  const p = db.prepare('SELECT debut, fin FROM tache_pauses WHERE tache_id = ?').get(t.id);
  assert.deepEqual([p.debut, p.fin], [sql(g[1]), sql(g[2])]);
  const f = (await o1.get(`/api/taches/${t.id}/intervention`)).body.data.tache;
  assert.equal(f.duree_travail_min, 65, '80 minutes moins 15 de pause');
  assert.equal(lignes(o1.id).length, 4);
  assert.ok(lignes(o1.id).every((l) => l.statut === 200 && l.fait_le));
});

test('mise en attente et reprise sans réseau : heures du geste', async () => {
  const { t } = await tacheAffectee();
  const motif = (await resp.get('/api/listes-valeurs?liste=motif_attente&limit=200')).body.data.find((v) => v.code === 'acces').id;
  await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, entetes(id(), ilya(50)));
  assert.equal((await o1.post(`/api/taches/${t.id}/attente`, { motif_id: motif }, entetes(id(), ilya(40)))).status, 200);
  assert.equal(getDb().prepare('SELECT attente_depuis FROM demande_taches WHERE id = ?').get(t.id).attente_depuis.slice(0, 16), sql(ilya(40)).slice(0, 16));
  assert.equal((await o1.post(`/api/taches/${t.id}/fin-attente`, {}, entetes(id(), ilya(20)))).status, 200);
  const p = getDb().prepare('SELECT debut, fin FROM tache_pauses WHERE tache_id = ?').get(t.id);
  assert.equal(p.debut.slice(0, 16), sql(ilya(40)).slice(0, 16));
  assert.equal(p.fin.slice(0, 16), sql(ilya(20)).slice(0, 16));
});

test('geste antérieur au début, à la pause ou à l’attente : refusé (GESTE_AVANT), rien n’est écrit', async () => {
  const { t } = await tacheAffectee();
  await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, entetes(id(), ilya(30)));
  let r = await o1.post(`/api/taches/${t.id}/pause`, {}, entetes(id(), ilya(40)));
  assert.equal(r.status, 409);
  assert.equal(r.body.code, 'GESTE_AVANT');
  assert.match(r.body.message, /heure du téléphone/);
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM tache_pauses WHERE tache_id = ?').get(t.id).n, 0);
  assert.equal((await o1.post(`/api/taches/${t.id}/pause`, {}, entetes(id(), ilya(20)))).status, 200);
  assert.equal((await o1.post(`/api/taches/${t.id}/reprise`, {}, entetes(id(), ilya(25)))).body.code, 'GESTE_AVANT');
  assert.equal((await o1.post(`/api/taches/${t.id}/reprise`, {}, entetes(id(), ilya(15)))).status, 200);
  r = await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee' }, entetes(id(), ilya(35)));
  assert.equal(r.body.code, 'GESTE_AVANT');
  assert.equal(getDb().prepare('SELECT etat FROM demande_taches WHERE id = ?').get(t.id).etat, 'en_cours');
  // Avec réseau (sans heure de geste), la règle ne joue pas : l'heure du serveur est toujours après le début.
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'terminee' })).status, 200);
});

test('heure hors fenêtre ou illisible : 400 FAIT_LE, avant toute écriture ni ligne gardée', async () => {
  const { t } = await tacheAffectee();
  for (const v of [new Date(Date.now() + 10 * 60000).toISOString(), new Date(Date.now() - 80 * 3600000).toISOString(), 'demain']) {
    const r = await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, { headers: { 'X-Action-Id': id(), 'X-Fait-Le': v } });
    assert.equal(r.status, 400, v);
    assert.equal(r.body.code, 'FAIT_LE');
  }
  assert.equal(getDb().prepare('SELECT etat FROM demande_taches WHERE id = ?').get(t.id).etat, 'a_faire');
  assert.equal(lignes(o1.id).filter((l) => l.statut === null).length, 0);
});

test('action renvoyée : réponse rendue de nouveau, jamais refaite (un seul passage, une seule pause, un seul journal)', async () => {
  const { t } = await tacheAffectee();
  const cle = id();
  const a = await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, entetes(cle, ilya(5)));
  const b = await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, entetes(cle, ilya(5)));
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.deepEqual(b.body, a.body);
  assert.equal(b.headers.get('x-action-rejouee'), '1');
  assert.equal(a.headers.get('x-action-rejouee'), null);
  assert.equal(journal('tache.etat', t.id).length, 1);
  const cp = id();
  await o1.post(`/api/taches/${t.id}/pause`, {}, entetes(cp, ilya(3)));
  const p2 = await o1.post(`/api/taches/${t.id}/pause`, {}, entetes(cp, ilya(3)));
  assert.equal(p2.status, 200, 'pas TACHE_DEJA_EN_PAUSE : la même action, rendue de nouveau');
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM tache_pauses WHERE tache_id = ?').get(t.id).n, 1);
});

test('refus gardé et rendu de nouveau ; tâche retirée entre-temps : le refus dit pourquoi', async () => {
  const { t } = await tacheAffectee();
  assert.equal((await resp.put(`/api/taches/${t.id}/affectation`, { ouvriers: [o2.id], date_prevue: jour(0) })).status, 200);
  const cle = id();
  const r = await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, entetes(cle, ilya(5)));
  assert.equal(r.status, 404, 'tâche retirée : plus la sienne, le serveur ne dit pas qu’elle existe');
  assert.ok(r.body.message);
  const r2 = await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, entetes(cle, ilya(5)));
  assert.deepEqual([r2.status, r2.body], [r.status, r.body]);
  assert.equal(lignes(o1.id).find((l) => l.cle === cle).statut, 404);
});

test('une erreur du serveur n’est pas gardée : l’action pourra être renvoyée', async () => {
  const { t } = await tacheAffectee();
  const taches = require('../src/services/taches');
  const avant = taches.pause;
  taches.pause = () => { throw new Error('panne'); };
  const cle = id();
  try {
    await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, entetes(id(), ilya(5)));
    const r = await o1.post(`/api/taches/${t.id}/pause`, {}, entetes(cle, ilya(2)));
    assert.equal(r.status, 500);
  } finally { taches.pause = avant; }
  assert.equal(lignes(o1.id).find((l) => l.cle === cle), undefined);
  assert.equal((await o1.post(`/api/taches/${t.id}/pause`, {}, entetes(cle, ilya(2)))).status, 200);
});

test('action en cours de traitement : 409 ACTION_EN_COURS', async () => {
  const { t } = await tacheAffectee();
  const cle = id();
  getDb().prepare('INSERT INTO actions_appareil (user_id, cle, route) VALUES (?, ?, ?)').run(o1.id, cle, 'POST /api/taches');
  const r = await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, entetes(cle, ilya(1)));
  assert.equal(r.status, 409);
  assert.equal(r.body.code, 'ACTION_EN_COURS');
});

test('cloison entre personnes : le même identifiant d’une autre personne ne rend jamais la réponse de la première', async () => {
  const { t } = await tacheAffectee();
  const cle = id();
  const a = await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, entetes(cle, ilya(3)));
  assert.equal(a.status, 200);
  const b = await o2.post(`/api/taches/${t.id}/pause`, {}, entetes(cle, ilya(2)));
  assert.equal(b.status, 404, 'traitée pour o2 (pas sa tâche), pas la réponse gardée pour o1');
  assert.equal(b.headers.get('x-action-rejouee'), null);
});

test('photo envoyée plus tard : identifiant d’action admis sur un formulaire multipart', async () => {
  const { t } = await tacheAffectee();
  await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, entetes(id(), ilya(5)));
  const cle = id();
  const envoyer = async () => {
    const body = new FormData();
    body.append('fichier', new Blob([png({ width: 40, height: 30 })], { type: 'image/png' }), 'photo.png');
    const res = await fetch(`${srv.base}/api/taches/${t.id}/photos?moment=avant`, { method: 'POST', headers: { Cookie: o1.cookie, 'X-CSRF-Token': o1.csrf, 'X-Action-Id': cle, 'X-Fait-Le': ilya(4).toISOString() }, body });
    return { status: res.status, rejouee: res.headers.get('x-action-rejouee') };
  };
  assert.deepEqual(await envoyer(), { status: 201, rejouee: null });
  assert.deepEqual(await envoyer(), { status: 201, rejouee: '1' });
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM tache_photos WHERE tache_id = ?').get(t.id).n, 1);
});

test('en-têtes refusés hors des écritures ; identifiant mal formé refusé ; sans en-têtes rien ne change', async () => {
  const { t } = await tacheAffectee();
  assert.equal((await o1.get(`/api/taches/${t.id}/intervention`, entetes(id(), ilya(1)))).status, 400);
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, { headers: { 'X-Action-Id': 'pas-un-uuid' } })).status, 400);
  assert.equal((await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' })).status, 200);
  assert.equal(lignes(o1.id).filter((l) => l.route.includes(String(t.id))).length, 0);
});

test('réponses gardées effacées après 7 jours', async () => {
  const db = getDb();
  db.prepare("INSERT INTO actions_appareil (user_id, cle, route, statut, reponse_json, created_at) VALUES (?, ?, 'x', 200, '{}', datetime('now', '-8 days'))").run(o1.id, id());
  const vieille = db.prepare("SELECT COUNT(*) AS n FROM actions_appareil WHERE created_at < datetime('now', '-7 days')").get().n;
  assert.equal(vieille, 1);
  const { t } = await tacheAffectee();
  await o1.post(`/api/taches/${t.id}/etat`, { etat: 'en_cours' }, entetes(id(), ilya(1)));
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM actions_appareil WHERE created_at < datetime('now', '-7 days')").get().n, 0);
});
