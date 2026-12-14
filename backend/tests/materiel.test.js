/**
 * Matériel prêtable (0.30.0, étape 25, points 1 et 2 ; MAT-01, MAT-02, MAT-08) : catalogue par entité, suivi en
 * quantité ou à l'unité, lecture par toute personne de l'entité, gestion par « materiel:gerer » ; photo ; cloison ;
 * disponibilité calculée par le serveur (prêts qui se chevauchent, temps de préparation et de retour) ; calendrier ;
 * hors service lié à une demande de réparation ; journal sans texte libre ; module éteint ; outils MCP.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { jpeg } = require('./fixtures');
const { getDb } = require('../src/database');

let srv;
let admin;
let ea;
let eb;
let resp;
let resa;
let gest;
let agent;
let respB;
let depot;
let depotB;
let chaises;
let sono;
let categorie;

const call = async (c, name, args = {}) => JSON.parse((await c.mcp('tools/call', { name, arguments: args })).body.result.content[0].text);
const journal = (action, id) => getDb().prepare('SELECT details_json FROM audit_log WHERE action = ? AND entity_id = ? ORDER BY id').all(action, id).map((x) => JSON.parse(x.details_json));
/** Jour AAAA-MM-JJ dans n jours. */
const jour = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
let seq = 0;
/** Prêt écrit en base (le service des prêts vient au point 3) : état, période et lignes. */
function pretEnBase(user, etat, debut, fin, lignes) {
  seq += 1;
  const db = getDb();
  const r = db.prepare(`INSERT INTO prets (entite_id, numero, annee, sequence, demandeur_id, debut, fin, objet, mode, etat) VALUES (?, ?, 2026, ?, ?, ?, ?, 'Fête', 'retrait', ?)`)
    .run(ea.id, `AA-PR-T-${seq}`, 900 + seq, user.id, debut, fin, etat);
  for (const [articleId, demandee, accordee] of lignes) db.prepare('INSERT INTO pret_lignes (pret_id, article_id, quantite_demandee, quantite_accordee) VALUES (?, ?, ?, ?)').run(r.lastInsertRowid, articleId, demandee, accordee ?? null);
  return r.lastInsertRowid;
}
async function upload(c, id, buf) {
  const fd = new FormData();
  fd.append('fichier', new Blob([buf], { type: 'image/jpeg' }), 'chaise.jpg');
  const r = await fetch(`${srv.base}/api/materiel/${id}/photo`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body: fd });
  return { status: r.status, body: await r.json() };
}

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.mat@exemple.test', ea.id, [[ea.id, 'responsable']]);
  resa = await person(srv.base, admin, 'resa.mat@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  gest = await person(srv.base, admin, 'gest.mat@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  agent = await person(srv.base, admin, 'agent.mat@exemple.test', ea.id);
  respB = await person(srv.base, admin, 'resp.matb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'MA', nom_fr: 'Dépôt communal', nom_nl: 'Gemeentelijke opslagplaats' })).body.data;
  depot = (await resp.post('/api/lieux', { nature: 'batiment', code: 'MA-B1', nom_fr: 'Hangar', nom_nl: 'Loods', parent_id: site.id })).body.data;
  depotB = (await respB.post('/api/lieux', { nature: 'site', code: 'MB', nom_fr: 'Dépôt B', nom_nl: 'Opslag B' })).body.data;
  categorie = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
});
after(() => srv.stop());

test('migration 028 : tables du matériel et des prêts ; module « materiel » disponible et actif', async () => {
  const db = getDb();
  for (const t of ['materiel_articles', 'materiel_unites', 'materiel_hors_service', 'prets', 'pret_lignes']) assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t), t);
  assert.ok(db.prepare("SELECT 1 FROM schema_migrations WHERE name = '028_etape25'").get());
  const m = (await agent.get('/api/modules')).body.data.find((x) => x.code === 'materiel');
  assert.deepEqual([m.disponible, m.actif], [true, true]);
});

test('MAT-01 : création par le gestionnaire des réservations et le responsable ; refus du demandeur et du gestionnaire technique ; contrôles', async () => {
  const corps = { code: 'CH-01', nom_fr: 'Chaise pliante', nom_nl: 'Klapstoel', suivi: 'quantite', quantite_totale: 120, lieu_stockage_id: depot.id,
    description_fr: 'Chaise en bois.', description_nl: 'Houten stoel.', conditions_fr: 'Rendre propre.', conditions_nl: 'Proper terugbrengen.', preparation_h: 24, retour_h: 12 };
  assert.equal((await agent.post('/api/materiel', corps)).body.code, 'FORBIDDEN');
  assert.equal((await gest.post('/api/materiel', corps)).body.code, 'FORBIDDEN', 'le gestionnaire technique ne gère pas le matériel');
  const r = await resa.post('/api/materiel', corps);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  chaises = r.body.data;
  assert.deepEqual([chaises.quantite, chaises.hors_service, chaises.en_service, chaises.stockage.code], [120, 0, 120, 'MA-B1']);
  assert.equal((await resp.post('/api/materiel', { ...corps, nom_fr: 'Autre' })).body.code, 'MATERIEL_CODE_PRIS');
  assert.equal((await resp.post('/api/materiel', { ...corps, code: 'X1', description_nl: null })).body.code, 'MATERIEL_TEXTES_LANGUES');
  assert.equal((await resp.post('/api/materiel', { ...corps, code: 'X2', quantite_totale: null })).body.code, 'MATERIEL_QUANTITE');
  assert.equal((await resp.post('/api/materiel', { ...corps, code: 'X3', lieu_stockage_id: depotB.id })).body.code, 'MATERIEL_LIEU_INVALIDE', 'lieu d’une autre entité');
  assert.equal((await resp.post('/api/materiel', { ...corps, code: 'X4', suivi: 'unite' })).body.code, 'MATERIEL_QUANTITE', 'à l’unité : pas de quantité totale');
  const s = await resp.post('/api/materiel', { code: 'SO-01', nom_fr: 'Sono portable', nom_nl: 'Draagbare geluidsinstallatie', suivi: 'unite', unites: ['S1', 'S2', 'S3'], retour_h: 2 });
  assert.equal(s.status, 201, JSON.stringify(s.body));
  sono = s.body.data;
  assert.deepEqual([sono.quantite, sono.unites.map((u) => u.numero)], [3, ['S1', 'S2', 'S3']]);
  const j = journal('materiel.create', chaises.id)[0];
  assert.deepEqual([j.code, j.suivi, j.quantite], ['CH-01', 'quantite', 120]);
});

test('MAT-01 : lecture par toute personne de l’entité ; recherche sans accents ; désactivé lu par qui gère seulement', async () => {
  const l = await agent.get('/api/materiel?q=chaise');
  assert.equal(l.status, 200);
  assert.deepEqual(l.body.data.map((a) => a.code), ['CH-01']);
  assert.deepEqual((await agent.get('/api/materiel?q=hangar')).body.data.map((a) => a.code), ['CH-01'], 'lieu de stockage cherché');
  assert.deepEqual((await agent.get('/api/materiel?q=geluid')).body.data.map((a) => a.code), ['SO-01'], 'nom NL');
  const x = (await resp.post('/api/materiel', { code: 'TB-01', nom_fr: 'Table', nom_nl: 'Tafel', suivi: 'quantite', quantite_totale: 10 })).body.data;
  const d = await resp.del(`/api/materiel/${x.id}`, { motif: 'Remplacées par le modèle 2026' });
  assert.equal(d.body.data.is_active, 0);
  assert.ok(!(await agent.get('/api/materiel')).body.data.some((a) => a.id === x.id), 'désactivé caché au demandeur');
  assert.equal((await agent.get(`/api/materiel/${x.id}`)).status, 404);
  assert.ok((await resa.get('/api/materiel?is_active=0')).body.data.some((a) => a.id === x.id));
  assert.deepEqual(journal('materiel.deactivate', x.id)[0], { code: 'TB-01', motif_donne: 1 }, 'jamais le texte du motif');
  const re = await resa.put(`/api/materiel/${x.id}`, { is_active: 1 });
  assert.deepEqual([re.body.data.is_active, re.body.data.motif_desactivation], [1, null]);
});

test('MAT-01 : modification ; suivi fixe ; textes libres masqués au journal ; unités ajoutées, corrigées, désactivées', async () => {
  const u = await resa.put(`/api/materiel/${chaises.id}`, { nom_fr: 'Chaise pliante en bois', conditions_fr: 'Rendre propre et sèche.' });
  assert.equal(u.status, 200, JSON.stringify(u.body));
  assert.equal(u.body.data.nom_fr, 'Chaise pliante en bois');
  const j = journal('materiel.update', chaises.id).pop();
  assert.equal(j.apres.conditions_fr, 1, 'présence seulement');
  assert.ok(!JSON.stringify(j).includes('sèche'));
  assert.equal((await resa.put(`/api/materiel/${chaises.id}`, { suivi: 'unite' })).body.code, 'MATERIEL_SUIVI_FIXE');
  assert.equal((await resa.post(`/api/materiel/${chaises.id}/unites`, { numero: 'Z' })).body.code, 'MATERIEL_SUIVI_QUANTITE');
  const a = await resa.post(`/api/materiel/${sono.id}/unites`, { numero: 'S4' });
  assert.equal(a.status, 201);
  assert.equal(a.body.data.quantite, 4);
  assert.equal((await resa.post(`/api/materiel/${sono.id}/unites`, { numero: 'S4' })).body.code, 'MATERIEL_UNITE_PRISE');
  const s4 = a.body.data.unites.find((x) => x.numero === 'S4');
  assert.equal((await resa.put(`/api/materiel/unites/${s4.id}`, { numero: 'S1' })).body.code, 'MATERIEL_UNITE_PRISE');
  assert.equal((await resa.put(`/api/materiel/unites/${s4.id}`, { numero: 'S-4' })).body.data.unites.some((x) => x.numero === 'S-4'), true);
  const d = await resa.del(`/api/materiel/unites/${s4.id}`, { motif: 'Perdue' });
  assert.equal(d.body.data.quantite, 3);
  assert.ok(!(await agent.get(`/api/materiel/${sono.id}`)).body.data.unites.some((x) => x.id === s4.id), 'unité désactivée cachée au demandeur');
});

test('MAT-01 : photo déposée, lue, effacée ; refus du demandeur', async () => {
  assert.equal((await upload(agent, chaises.id, jpeg())).status, 403);
  const r = await upload(resa, chaises.id, jpeg());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.has_photo, 1);
  const f = await fetch(`${srv.base}/api/materiel/${chaises.id}/photo`, { headers: { Cookie: agent.cookie } });
  assert.equal(f.status, 200);
  assert.equal(f.headers.get('content-type'), 'image/jpeg');
  const fichier = getDb().prepare('SELECT photo_fichier FROM materiel_articles WHERE id = ?').get(chaises.id).photo_fichier;
  assert.match(fichier, /^[a-f0-9]{32}\.jpg$/);
  assert.equal((await resa.del(`/api/materiel/${chaises.id}/photo`)).body.data.has_photo, 0);
  assert.equal((await fetch(`${srv.base}/api/materiel/${chaises.id}/photo`, { headers: { Cookie: agent.cookie } })).status, 404);
  assert.ok(journal('materiel.photo.set', chaises.id).length && journal('materiel.photo.delete', chaises.id).length);
});

test('MAT-02 : disponibilité calculée par le serveur : prêts qui se chevauchent, préparation et retour compris', async () => {
  const j = jour(20);
  const j1 = jour(21);
  const p1 = pretEnBase(agent, 'confirmee', `${j} 10:00`, `${j} 18:00`, [[chaises.id, 60, 50]]);
  pretEnBase(agent, 'en_attente', `${j} 14:00`, `${j1} 10:00`, [[chaises.id, 30]]);
  pretEnBase(agent, 'refusee', `${j} 10:00`, `${j} 18:00`, [[chaises.id, 100]]);
  pretEnBase(agent, 'en_attente', `${jour(30)} 10:00`, `${jour(30)} 12:00`, [[chaises.id, 100]]);
  const d = await agent.get(`/api/materiel/${chaises.id}/disponibilite?debut=${j}%2009:00&fin=${j}%2012:00`);
  assert.equal(d.status, 200, JSON.stringify(d.body));
  // Confirmé : quantité accordée (50) ; en attente : quantité demandée (30) ; ensemble de 14:00 à 18:00 : 80.
  assert.deepEqual([d.body.data.total, d.body.data.prete, d.body.data.disponible], [120, 80, 40]);
  assert.deepEqual(d.body.data.prets, [], 'le demandeur ne voit pas les prêts des autres');
  const g = (await resa.get(`/api/materiel/${chaises.id}/disponibilite?debut=${j}%2009:00&fin=${j}%2012:00`)).body.data;
  assert.equal(g.prets.length, 2);
  // Fin le surlendemain à 6:00 : avec 24 h de préparation, la période commence la veille (refus du prêt du jour exclu) ;
  // sans chevauchement : le prêt du jour finit à 18:00 + 12 h de retour = 6:00 le lendemain.
  const tard = (await agent.get(`/api/materiel/${chaises.id}/disponibilite?debut=${jour(23)}%2009:00&fin=${jour(23)}%2012:00`)).body.data;
  assert.deepEqual([tard.prete, tard.disponible], [0, 120]);
  const lendemain = (await agent.get(`/api/materiel/${chaises.id}/disponibilite?debut=${jour(22)}%2009:00&fin=${jour(22)}%2010:00`)).body.data;
  assert.equal(lendemain.prete, 30, 'préparation de 24 h : la période élargie touche le prêt en attente qui finit le jour 21 à 10:00 (+12 h)');
  const liste = (await agent.get(`/api/materiel?debut=${j}%2009:00&fin=${j}%2012:00`)).body;
  assert.equal(liste.data.find((a) => a.id === chaises.id).disponible, 40);
  assert.equal((await agent.get(`/api/materiel/${chaises.id}/disponibilite?debut=${j}%2012:00&fin=${j}%2009:00`)).body.code, 'PERIODE_INVALIDE');
  assert.equal((await agent.get(`/api/materiel/${chaises.id}/disponibilite?debut=${j}&fin=${j}`)).status, 400);
  // Paramètre répété (tableau) : refusé par l'API, et par le service appelé directement, même un tableau d'une seule
  // valeur que le motif de l'heure accepterait une fois converti en texte (alerte CodeQL, 0.31.0).
  assert.equal((await agent.get(`/api/materiel/${chaises.id}/disponibilite?debut=${j}%2009:00&debut=${j}%2010:00&fin=${j}%2012:00`)).status, 400);
  assert.equal((await agent.get(`/api/materiel?debut=${j}%2009:00&debut=${j}%2010:00&fin=${j}%2012:00`)).status, 400);
  const materiel = require('../src/services/materiel');
  const u = { id: resa.id, entiteId: chaises.entite_id, roles: ['gestionnaire_reservations'], role: 'agent' };
  assert.throws(() => materiel.disponibilite(u, chaises.id, { debut: [`${j} 09:00`], fin: `${j} 12:00` }), (e) => e.status === 400);
  assert.throws(() => materiel.decalerH([`${j} 09:00`], 0), (e) => e.status === 400, 'décalage d’une heure qui n’est pas un texte');
  assert.equal(materiel.decalerH(`${j} 09:00`, 2), `${j} 11:00`);
  const cal = (await agent.get(`/api/materiel/${chaises.id}/calendrier?du=${j}`)).body.data;
  assert.equal(cal.jours.length, 14);
  assert.deepEqual([cal.jours[0].prete, cal.jours[0].disponible], [80, 40]);
  // Une quantité totale qui ferait manquer un prêt à venir est refusée.
  const q = await resa.put(`/api/materiel/${chaises.id}`, { quantite_totale: 90 });
  assert.equal(q.body.code, 'MATERIEL_PRETS_DEPASSES', JSON.stringify(q.body));
  assert.equal((await resa.del(`/api/materiel/${chaises.id}`, { motif: 'Essai' })).body.code, 'MATERIEL_PRETE');
  getDb().prepare("UPDATE prets SET etat = 'annulee' WHERE id = ?").run(p1);
});

test('MAT-08 : hors service lié à une demande de réparation ; exclu de la disponibilité jusqu’à la fin des travaux ; remise en service', async () => {
  const demande = await agent.post('/api/demandes', { lieu_id: depot.id, categorie_id: categorie.id, description: 'Trois chaises cassées à réparer.' });
  assert.equal(demande.status, 201, JSON.stringify(demande.body));
  assert.equal((await agent.post(`/api/materiel/${chaises.id}/hors-service`, { quantite: 3, motif: 'Cassées' })).body.code, 'FORBIDDEN');
  const h = await resa.post(`/api/materiel/${chaises.id}/hors-service`, { quantite: 3, motif: 'Pieds cassés', demande_id: demande.body.data.id });
  assert.equal(h.status, 201, JSON.stringify(h.body));
  assert.deepEqual([h.body.data.etat, h.body.data.demande_numero], ['en_cours', demande.body.data.numero]);
  const f = (await agent.get(`/api/materiel/${chaises.id}`)).body.data;
  assert.deepEqual([f.quantite, f.hors_service, f.en_service], [120, 3, 117]);
  assert.deepEqual(f.hors_service_en_cours, [], 'le détail reste à qui gère le matériel');
  const d = (await agent.get(`/api/materiel/${chaises.id}/disponibilite?debut=${jour(40)}%2009:00&fin=${jour(40)}%2012:00`)).body.data;
  assert.deepEqual([d.hors_service, d.disponible], [3, 117]);
  assert.deepEqual(journal('materiel.hors_service', h.body.data.id)[0], { article_id: chaises.id, quantite: 3, unite_id: null, demande_id: demande.body.data.id, motif_donne: 1 });
  // La demande passe « Travaux terminés » : le matériel revient dans la disponibilité.
  getDb().prepare("UPDATE demandes SET etat = 'terminee' WHERE id = ?").run(demande.body.data.id);
  assert.equal((await agent.get(`/api/materiel/${chaises.id}`)).body.data.hors_service, 0);
  assert.equal((await resa.get(`/api/materiel/hors-service/${h.body.data.id}`)).body.data.etat, 'reparee');
  assert.equal((await resa.post(`/api/materiel/hors-service/${h.body.data.id}/remise`, {})).body.code, 'MATERIEL_HS_FINI');
  // À l'unité : une unité, une seule fois ; remise en service à la main.
  const s2 = sono.unites.find((u) => u.numero === 'S2');
  const hu = await resa.post(`/api/materiel/${sono.id}/hors-service`, { unite_id: s2.id, motif: 'Haut-parleur grésille' });
  assert.equal(hu.status, 201, JSON.stringify(hu.body));
  assert.equal((await resa.post(`/api/materiel/${sono.id}/hors-service`, { unite_id: s2.id, motif: 'Encore' })).body.code, 'MATERIEL_HS_DEJA');
  assert.equal((await resa.post(`/api/materiel/${sono.id}/hors-service`, { quantite: 2, motif: 'Sans unité' })).body.code, 'MATERIEL_HS_UNITE');
  assert.equal((await resa.get(`/api/materiel/${sono.id}`)).body.data.unites.find((u) => u.id === s2.id).hors_service, 1);
  assert.equal((await resa.get('/api/materiel/hors-service')).body.data.length, 1, 'en cours : la sono seulement');
  const r = await resa.post(`/api/materiel/hors-service/${hu.body.data.id}/remise`, {});
  assert.equal(r.body.data.etat, 'remise');
  assert.equal((await resa.get('/api/materiel/hors-service?etat=toutes')).body.data.length, 2);
  assert.equal((await resa.post(`/api/materiel/${chaises.id}/hors-service`, { quantite: 500, motif: 'Trop' })).body.code, 'MATERIEL_HS_QUANTITE');
  const autreEntite = (await respB.post('/api/lieux', { nature: 'batiment', code: 'MB-1', nom_fr: 'B', nom_nl: 'B', parent_id: depotB.id })).body.data;
  assert.ok(autreEntite);
});

test('MAT-08 : une mise hors service qui ferait manquer un prêt déjà accordé est refusée', async () => {
  const j = jour(50);
  const p = pretEnBase(agent, 'confirmee', `${j} 10:00`, `${j} 12:00`, [[sono.id, 3, 3]]);
  const s1 = sono.unites.find((u) => u.numero === 'S1');
  const r = await resa.post(`/api/materiel/${sono.id}/hors-service`, { unite_id: s1.id, motif: 'Panne' });
  assert.equal(r.body.code, 'MATERIEL_HS_PRETS', JSON.stringify(r.body));
  assert.deepEqual(r.body.details.prets, [getDb().prepare('SELECT numero FROM prets WHERE id = ?').get(p).numero]);
  getDb().prepare("UPDATE prets SET etat = 'annulee' WHERE id = ?").run(p);
});

test('MAT-02 : deux prêts qui se suivent sans se chevaucher comptent pour la pointe, pas pour leur somme', async () => {
  const j = jour(60);
  // Sono : 3 unités actives, retour de 2 h, sans préparation. 10:00-12:00 occupe jusqu'à 14:00 ; 14:00-16:00 commence là.
  const a = pretEnBase(agent, 'confirmee', `${j} 10:00`, `${j} 12:00`, [[sono.id, 2, 2]]);
  const b = pretEnBase(agent, 'en_attente', `${j} 14:00`, `${j} 16:00`, [[sono.id, 2]]);
  const d = (await agent.get(`/api/materiel/${sono.id}/disponibilite?debut=${j}%2009:00&fin=${j}%2018:00`)).body.data;
  assert.deepEqual([d.total, d.prete, d.disponible], [3, 2, 1], JSON.stringify(d));
  getDb().prepare("UPDATE prets SET etat = 'annulee' WHERE id IN (?, ?)").run(a, b);
});

test('cloison : l’article, l’unité et la mise hors service d’une autre entité sont refusés', async () => {
  assert.equal((await respB.get(`/api/materiel/${chaises.id}`)).status, 403);
  assert.ok(!(await respB.get('/api/materiel')).body.data.some((a) => a.id === chaises.id));
  assert.equal((await respB.put(`/api/materiel/${chaises.id}`, { nom_fr: 'Piraté' })).status, 403);
  assert.equal((await respB.del(`/api/materiel/unites/${sono.unites[0].id}`, { motif: 'Piraté' })).status, 403);
  assert.equal((await respB.get(`/api/materiel/${chaises.id}/disponibilite?debut=${jour(5)}%2010:00&fin=${jour(5)}%2011:00`)).status, 403);
  assert.equal((await call(respB, 'get_materiel', { id: chaises.id })).code, 'FORBIDDEN');
});

test('MCP : création, lecture, disponibilité ; désactivation en deux appels ; module éteint : 403 et outils retirés', async () => {
  const c = await call(resa, 'create_materiel', { code: 'BA-01', nom_fr: 'Barrière Nadar', nom_nl: 'Nadarhek', suivi: 'quantite', quantite_totale: 40 });
  assert.equal(c.data.code, 'BA-01');
  assert.equal(getDb().prepare("SELECT channel FROM audit_log WHERE action = 'materiel.create' AND entity_id = ?").get(c.data.id).channel, 'mcp');
  const d = await call(agent, 'get_disponibilite_materiel', { id: c.data.id, debut: `${jour(9)} 08:00`, fin: `${jour(9)} 20:00` });
  assert.equal(d.data.disponible, 40);
  const p = await call(resa, 'prepare_deactivate_materiel', { id: c.data.id, motif: 'Réformées' });
  assert.ok(p.data.confirmation_token, JSON.stringify(p));
  assert.equal((await call(resa, 'confirm_deactivate_materiel', { confirmation_token: p.data.confirmation_token })).data.is_active, 0);
  await admin.put('/api/modules/materiel', { actif: 0 });
  try {
    assert.equal((await agent.get('/api/materiel')).body.code, 'MODULE_DISABLED');
    assert.equal((await resa.post('/api/materiel', { code: 'Z', nom_fr: 'Z', nom_nl: 'Z', suivi: 'quantite', quantite_totale: 1 })).body.code, 'MODULE_DISABLED');
    const noms = (await agent.mcp('tools/list')).body.result.tools.map((t) => t.name);
    for (const n of ['list_materiel', 'get_materiel', 'get_disponibilite_materiel']) assert.ok(!noms.includes(n), n);
  } finally {
    await admin.put('/api/modules/materiel', { actif: 1 });
  }
});
