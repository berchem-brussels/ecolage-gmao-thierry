/**
 * 0.37.0 (étape 30, point 2 ; CTL-02, CTL-03) : échéancier des contrôles réglementaires, passages, rapports, remarques.
 *   - Contrôle : type actif, lieu ou équipement, un seul par type et par cible, référence par entité ; échéance corrigée avec
 *     une raison ; retrait et remise en route.
 *   - Passage : date, organisme, résultat et remarques cohérents ; échéance par la fréquence de la version du jour du
 *     contrôle ; date plus tardive justifiée ; annulation du dernier seulement, échéance d'avant rendue.
 *   - Rapport versionné, contrôlé, lu par le service seul. Remarque suivie jusqu'à sa levée, fiche d'intervention unique.
 *   - Alertes à 90, 30 et 7 jours puis échue, une fois chacune ; délais de l'entité ; rien si retiré, cible désactivée ou
 *     module éteint. Droits, journal sans texte de remarque, export, MCP.
 *   - Tableau de conformité (point 3, CTL-04) : tous les bâtiments, oubliés compris ; comptes, filtres, export en trois feuilles.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const controles = require('../src/services/controles');
const { echeanceSuivante } = require('../src/services/preventif');

let srv; let admin; let ea; let eb; let resp; let gest; let ouvrier; let agent; let respB;
const L = {}; const T = {}; let equip; let presta; let c1;
const U = '/api/controles';
const PDF = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n');
const jourBxl = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(d);
const plus = (n, base = jourBxl()) => new Date(Date.parse(`${base}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const tool = async (c, name, args = {}) => { const r = JSON.parse((await c.mcp('tools/call', { name, arguments: args })).body.result.content[0].text); return r.data ?? r; };
const journal = (action) => getDb().prepare('SELECT entity_id, details_json FROM audit_log WHERE action = ? ORDER BY id').all(action).map((x) => ({ id: x.entity_id, ...JSON.parse(x.details_json) }));
const notifs = (userId, id) => getDb().prepare("SELECT evenement, lien FROM notifications WHERE user_id = ? AND objet = 'controle' AND objet_id = ? ORDER BY id").all(userId, id);
const courriels = (userId, id) => getDb().prepare("SELECT sujet, corps FROM courriels WHERE user_id = ? AND objet = 'controle' AND objet_id = ? ORDER BY id").all(userId, id);
const creer = async (body, c = gest) => { const r = await c.post(U, body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data; };
const passer = (id, body, c = gest) => c.post(`${U}/${id}/passages`, { date_controle: jourBxl(), organisme: 'Vérif SA', resultat: 'conforme', ...body });
async function deposer(c, passageId, { contenu = PDF, type = 'application/pdf', nom = 'rapport confidentiel.pdf' } = {}) {
  const body = new FormData();
  body.append('fichier', new Blob([contenu], { type }), nom);
  const r = await fetch(`${srv.base}${U}/passages/${passageId}/rapports`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body });
  return { status: r.status, body: await r.json() };
}
const lire = (c, id) => fetch(`${srv.base}${U}/rapports/${id}/fichier`, { headers: { Cookie: c.cookie } });

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.ct@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.ct@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  ouvrier = await person(srv.base, admin, 'ouv.ct@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.ct@exemple.test', ea.id);
  respB = await person(srv.base, admin, 'resp.ctb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const lieu = async (body, c = resp) => { const r = await c.post('/api/lieux', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  L.site = await lieu({ nature: 'site', code: 'CT', nom_fr: 'Parc', nom_nl: 'Park' });
  L.bat = await lieu({ nature: 'batiment', parent_id: L.site, code: 'CT-A', nom_fr: 'Crèche', nom_nl: 'Kinderdagverblijf' });
  L.niv = await lieu({ nature: 'niveau', parent_id: L.bat, code: 'CT-A0', nom_fr: 'Rez', nom_nl: 'Gelijkvloers' });
  L.bat2 = await lieu({ nature: 'batiment', parent_id: L.site, code: 'CT-B', nom_fr: 'Dépôt', nom_nl: 'Depot' });
  L.siteB = await lieu({ nature: 'site', code: 'CTB', nom_fr: 'Autre', nom_nl: 'Ander' }, respB);
  const e = await resp.post('/api/equipements', { code: 'ASC-01', nom_fr: 'Ascenseur', nom_nl: 'Lift', lieu_id: L.niv });
  assert.equal(e.status, 201, JSON.stringify(e.body)); equip = e.body.data.id;
  const p = await resp.post('/api/prestataires', { nom: 'Contrôles réunis' }); assert.equal(p.status, 201, JSON.stringify(p.body)); presta = p.body.data.id;
  for (const x of (await resp.get('/api/types-controle?limit=200')).body.data) T[x.code] = x.id;
});
after(() => srv.stop());

test('création : cible unique, type actif, un seul par type et par cible, référence par entité ; site admis', async () => {
  c1 = await creer({ type_id: T['ASC-SEM'], equipement_id: equip, prestataire_id: presta, prochaine_echeance: plus(200) });
  assert.deepEqual([c1.reference, c1.lieu_id, c1.batiment_code, c1.etat, c1.jours_restants, c1.dernier_passage, c1.prestataire_nom, c1.frequence_nombre, c1.reference_validee],
    ['CR-0001', L.niv, 'CT-A', 'a_jour', 200, null, 'Contrôles réunis', 6, 0]);
  const dup = await gest.post(U, { type_id: T['ASC-SEM'], equipement_id: equip, prochaine_echeance: plus(1) });
  assert.deepEqual([dup.status, dup.body.code], [409, 'CTL_DUPLICATE']);
  const site = await creer({ type_id: T.JEUX, lieu_id: L.site, prochaine_echeance: plus(-1) });
  assert.deepEqual([site.reference, site.batiment_id, site.etat, site.frequence_nombre], ['CR-0002', null, 'echu', null]);
  for (const b of [{ lieu_id: L.bat, equipement_id: equip }, {}]) assert.equal((await gest.post(U, { type_id: T.LEGIO, prochaine_echeance: plus(1), ...b })).body.code, 'CTL_CIBLE');
  assert.equal((await gest.post(U, { type_id: T.LEGIO, lieu_id: L.siteB, prochaine_echeance: plus(1) })).status, 403);
  await resp.del(`/api/types-controle/${T.LEGIO}`, { motif: 'Essai' });
  assert.equal((await gest.post(U, { type_id: T.LEGIO, lieu_id: L.bat, prochaine_echeance: plus(1) })).body.code, 'CTL_TYPE_INACTIF');
  const typeB = (await respB.get('/api/types-controle?q=JEUX')).body.data[0].id;
  assert.equal((await creer({ type_id: typeB, lieu_id: L.siteB, prochaine_echeance: plus(1) }, respB)).reference, 'CR-0001');
});

test('droits : gestionnaire et responsable écrivent ; ouvrier et agent n’ont rien ; cloison ; module éteint', async () => {
  for (const c of [ouvrier, agent]) {
    assert.deepEqual([(await c.get(U)).status, (await c.get(`${U}/${c1.id}`)).status, (await c.get(`${U}/remarques`)).status, (await passer(c1.id, {}, c)).status], [403, 403, 403, 403]);
  }
  assert.equal((await respB.get(`${U}/${c1.id}`)).status, 403);
  await admin.put('/api/modules/controles', { actif: 0 });
  try {
    assert.equal((await passer(c1.id)).body.code, 'MODULE_DISABLED');
    assert.equal(controles.verifierEcheances(), 0);
  } finally { await admin.put('/api/modules/controles', { actif: 1 }); }
});

test('passage : date, organisme, résultat et remarques cohérents', async () => {
  const code = async (b) => (await passer(c1.id, b)).body.code;
  assert.equal(await code({ date_controle: plus(1) }), 'CTL_JOUR_FUTUR');
  assert.equal(await code({ organisme: null }), 'CTL_ORGANISME');
  assert.equal(await code({ prestataire_id: presta }), 'CTL_ORGANISME');
  assert.equal(await code({ remarques: [{ texte: 'X' }] }), 'CTL_REMARQUES');
  assert.equal(await code({ resultat: 'remarques' }), 'CTL_REMARQUES');
  assert.equal(await code({ resultat: 'non_conforme', remarques: [{ texte: '  ' }] }), 'VALIDATION');
  assert.equal(await code({ resultat: 'non_conforme', remarques: [{ texte: 'X', delai_le: plus(-1) }] }), 'CTL_REMARQUE_DELAI');
  assert.equal((await gest.get(`${U}/${c1.id}`)).body.data.passages.length, 0, 'rien écrit');
});

test('échéance suivante : fréquence de la version du jour du contrôle ; plus tôt libre, plus tard avec une raison', async () => {
  const jour = plus(-20);
  assert.equal((await passer(c1.id, { date_controle: jour, prochaine_echeance: jour })).body.code, 'CTL_PROCHAINE_AVANT');
  const tard = plus(1, echeanceSuivante(jour, 6, 'mois'));
  assert.equal((await passer(c1.id, { date_controle: jour, prochaine_echeance: tard })).body.code, 'CTL_PROCHAINE_RAISON');
  // Une version à venir ne s'applique pas à un contrôle d'avant sa date d'effet.
  assert.equal((await resp.post(`/api/types-controle/${T['ASC-SEM']}/versions`, { date_effet: plus(-10), frequence_nombre: 3 })).status, 201);
  const r = await passer(c1.id, { date_controle: jour, organisme: null, prestataire_id: presta, resultat: 'remarques', commentaire: 'RAS',
    remarques: [{ texte: 'Éclairage de cabine secret', delai_le: plus(-5) }, { texte: 'Porte palière' }] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const f = r.body.data;
  assert.equal(f.prochaine_echeance, echeanceSuivante(jour, 6, 'mois'));
  assert.deepEqual([f.passages[0].version_numero, f.passages[0].organisme, f.passages[0].resultat, f.remarques_ouvertes, f.dernier_passage.date_controle], [1, 'Contrôles réunis', 'remarques', 2, jour]);
  assert.equal((await passer(c1.id, { date_controle: plus(-21) })).body.code, 'CTL_ANTERIEUR');
  const r2 = (await passer(c1.id, { date_controle: plus(-2) })).body.data;
  assert.deepEqual([r2.prochaine_echeance, r2.passages[0].version_numero, r2.remarques_ouvertes], [echeanceSuivante(plus(-2), 3, 'mois'), 2, 2], 'nouvelle version ; les remarques restent ouvertes');
  // Sans fréquence légale : date obligatoire.
  const jeux = (await gest.get(`${U}?type_id=${T.JEUX}`)).body.data[0];
  assert.equal((await passer(jeux.id)).body.code, 'CTL_PROCHAINE');
  assert.equal((await passer(jeux.id, { prochaine_echeance: plus(100) })).body.data.prochaine_echeance, plus(100));
  const j = journal('controle.passage');
  assert.deepEqual([j[0].resultat, j[0].remarques], ['remarques', 2]);
  assert.doesNotMatch(JSON.stringify(j), /secret|RAS/);
});

test('annulation : le dernier passage seulement ; échéance d’avant rendue ; gardé lisible', async () => {
  const f = (await gest.get(`${U}/${c1.id}`)).body.data;
  const [dernier, premier] = f.passages;
  assert.equal((await gest.post(`${U}/passages/${premier.id}/annuler`, { motif: 'Erreur' })).body.code, 'CTL_DERNIER');
  assert.equal((await gest.post(`${U}/passages/${dernier.id}/annuler`, {})).status, 400);
  const a = (await gest.post(`${U}/passages/${dernier.id}/annuler`, { motif: 'Mauvais appareil' })).body.data;
  assert.deepEqual([a.prochaine_echeance, a.passages.length, a.passages[0].annule, a.passages[0].motif_annulation, a.dernier_passage.id], [premier.prochaine_echeance, 2, 1, 'Mauvais appareil', premier.id]);
  assert.equal((await gest.post(`${U}/passages/${dernier.id}/annuler`, { motif: 'Encore' })).body.code, 'CANCELLED');
  assert.equal((await deposer(gest, dernier.id)).body.code, 'CANCELLED');
});

test('rapport : contrôlé, versionné, lu par le service seul ; nom absent du journal', async () => {
  const p = (await gest.get(`${U}/${c1.id}`)).body.data.passages[1];
  assert.equal((await deposer(gest, p.id, { contenu: Buffer.from('<script>alert(1)</script>') })).status, 400);
  assert.equal((await deposer(ouvrier, p.id)).status, 403);
  assert.equal((await deposer(respB, p.id)).status, 403);
  assert.equal((await deposer(gest, p.id)).status, 201);
  const f = (await deposer(gest, p.id, { nom: 'corrigé.pdf' })).body.data;
  const [v2, v1] = f.passages[1].rapports;
  assert.deepEqual([v2.numero, v2.nom, v1.numero], [2, 'corrigé.pdf', 1]);
  assert.equal(v2.fichier, undefined);
  const r = await lire(gest, v1.id);
  assert.deepEqual([r.status, r.headers.get('content-type'), Buffer.compare(Buffer.from(await r.arrayBuffer()), PDF)], [200, 'application/pdf', 0]);
  assert.deepEqual([(await lire(agent, v1.id)).status, (await lire(respB, v1.id)).status, (await lire(gest, 9999)).status], [403, 403, 404]);
  assert.doesNotMatch(JSON.stringify(journal('controle.rapport')), /confidentiel|corrigé/);
});

test('remarques : ouvertes par délai, en retard ; levées et rouvertes avec une explication', async () => {
  const l = (await gest.get(`${U}/remarques`)).body.data;
  assert.deepEqual(l.map((r) => [r.ordre, r.en_retard, r.reference]), [[1, 1, 'CR-0001'], [2, 0, 'CR-0001']]);
  assert.equal((await gest.get(`${U}/remarques?en_retard=1`)).body.pagination.total, 1);
  assert.equal((await gest.get(`${U}/remarques?lieu_id=${L.bat}`)).body.pagination.total, 2, 'le lieu avec ce qu’il contient');
  assert.equal((await gest.get(`${U}/remarques?lieu_id=${L.bat2}`)).body.pagination.total, 0);
  const url = `${U}/remarques/${l[0].id}`;
  assert.equal((await gest.post(`${url}/lever`, {})).status, 400);
  assert.equal((await gest.post(`${url}/lever`, { explication: 'Fait', levee_le: plus(1) })).body.code, 'CTL_JOUR_FUTUR');
  assert.equal((await gest.post(`${url}/lever`, { explication: 'Fait', levee_le: plus(-21) })).body.code, 'CTL_REMARQUE_DELAI');
  assert.equal((await gest.post(`${url}/rouvrir`, { explication: 'X' })).body.code, 'CTL_REMARQUE_OUVERTE');
  const f = (await gest.post(`${url}/lever`, { explication: 'Tube remplacé' })).body.data;
  assert.deepEqual([f.remarques_ouvertes, f.passages[1].remarques[0].etat, f.passages[1].remarques[0].levee_le, f.passages[1].remarques[0].explication], [1, 'levee', jourBxl(), 'Tube remplacé']);
  assert.equal((await gest.post(`${url}/lever`, { explication: 'X' })).body.code, 'CTL_REMARQUE_LEVEE');
  assert.equal((await gest.get(`${U}/remarques?etat=levee`)).body.pagination.total, 1);
  assert.equal((await gest.post(`${url}/rouvrir`, { explication: 'Revenu' })).body.data.remarques_ouvertes, 2);
  assert.doesNotMatch(JSON.stringify([journal('controle.remarque_levee'), journal('controle.remarque_rouverte')]), /Tube|Revenu/);
});

test('fiche d’intervention d’une remarque : au lieu et sur l’équipement du contrôle, une seule ; la remarque reste ouverte', async () => {
  const r = (await gest.get(`${U}/remarques`)).body.data[0];
  const cats = getDb().prepare('SELECT id FROM categories WHERE entite_id = ? AND parent_id IS NOT NULL AND is_active = 1 ORDER BY id').all(ea.id);
  const d = await gest.post(`${U}/remarques/${r.id}/fiche`, { categorie_id: cats[0].id });
  assert.equal(d.status, 201, JSON.stringify(d.body));
  const dem = getDb().prepare('SELECT lieu_id, equipement_id, description FROM demandes WHERE id = ?').get(d.body.data.id);
  assert.deepEqual([dem.lieu_id, dem.equipement_id], [L.niv, equip]);
  assert.match(dem.description, /^Remarque du contrôle CR-0001 .*: Éclairage de cabine secret$/);
  assert.equal((await gest.post(`${U}/remarques/${r.id}/fiche`, { categorie_id: cats[0].id })).body.code, 'CTL_FICHE_EXISTE');
  const apres = (await gest.get(`${U}/remarques`)).body.data.find((x) => x.id === r.id);
  assert.deepEqual([apres.etat, apres.demande_numero], ['ouverte', d.body.data.numero]);
});

test('échéance corrigée avec une raison ; retrait motivé, remise en route sans doublon', async () => {
  const x = await creer({ type_id: T['INC-EXT'], lieu_id: L.bat, prochaine_echeance: plus(40) });
  assert.equal((await gest.put(`${U}/${x.id}`, { prochaine_echeance: plus(50) })).body.code, 'CTL_ECHEANCE_RAISON');
  assert.equal((await gest.put(`${U}/${x.id}`, { prochaine_echeance: plus(50), raison: 'Rendez-vous déplacé' })).body.data.prochaine_echeance, plus(50));
  assert.equal(journal('controle.update').at(-1).raison, 'Rendez-vous déplacé');
  const r = (await gest.del(`${U}/${x.id}`, { motif: 'Bâtiment vendu' })).body.data;
  assert.deepEqual([r.is_active, r.motif_desactivation], [0, 'Bâtiment vendu']);
  assert.equal((await passer(x.id)).body.code, 'CANCELLED');
  const y = await creer({ type_id: T['INC-EXT'], lieu_id: L.bat, prochaine_echeance: plus(3) });
  assert.equal((await gest.put(`${U}/${x.id}`, { is_active: 1 })).body.code, 'CTL_DUPLICATE');
  await gest.del(`${U}/${y.id}`, { motif: 'Doublon' });
  assert.equal((await gest.put(`${U}/${x.id}`, { is_active: 1 })).body.data.is_active, 1);
  assert.equal((await gest.get(`${U}?is_active=0`)).body.pagination.total, 1);
});

test('liste : filtres par état, lieu, remarques, échéance, recherche ; triée par échéance ; export', async () => {
  const refs = async (q) => (await gest.get(`${U}?${q}`)).body.data.map((x) => x.reference);
  assert.deepEqual(await refs('etat=proche'), ['CR-0003']);
  assert.deepEqual(await refs(`lieu_id=${L.bat}`), ['CR-0003', 'CR-0001']);
  assert.deepEqual(await refs('remarques=1'), ['CR-0001']);
  assert.deepEqual(await refs(`echeance_avant=${plus(60)}`), ['CR-0003']);
  assert.deepEqual(await refs('q=creche&famille=incendie'), ['CR-0003']);
  const t = await (await fetch(`${srv.base}${U}/export?format=csv&remarques=1`, { headers: { Cookie: gest.cookie } })).text();
  assert.match(t, /CR-0001/); assert.match(t, /Conforme avec remarques/); assert.doesNotMatch(t, /CR-0003/);
});

test('alertes : 90, 30, 7 jours puis échue, une fois chacune, au gestionnaire et au responsable ; délais de l’entité', async () => {
  const x = await creer({ type_id: T['ELEC-BT'], lieu_id: L.bat2, prochaine_echeance: plus(400) });
  const le = (reste) => controles.verifierEcheances(new Date(Date.parse(`${plus(400 - reste)}T11:00:00Z`)));
  const evs = (u = gest) => notifs(u.id, x.id).map((n) => n.evenement);
  le(91); assert.deepEqual(evs(), []);
  le(90); assert.deepEqual(evs(), ['controle.proche']);
  le(89); le(31); assert.equal(evs().length, 1, 'une fois par délai');
  le(30); le(7); le(0); assert.equal(evs().length, 3, 'le jour même : pas encore échu');
  le(-1); le(-2); assert.deepEqual(evs(), ['controle.proche', 'controle.proche', 'controle.proche', 'controle.echu']);
  assert.deepEqual(evs(resp), evs());
  assert.deepEqual([evs(ouvrier), evs(agent), evs(respB)], [[], [], []]);
  assert.equal(notifs(gest.id, x.id)[0].lien, `/controles?controle=${x.id}`);
  const m = courriels(gest.id, x.id);
  assert.equal(m.length, 4);
  assert.match(m[0].corps, /CT-B · Dépôt/); assert.match(m[0].sujet, new RegExp(plus(400).split('-').reverse().join('/')));
  // Plusieurs délais dus d'un coup : une seule alerte ; délai 0 : aucune à ce délai.
  const reglage = await resp.put('/api/parametres-entite/controles.alerte_troisieme_jours', { valeur: '0' });
  assert.equal(reglage.status, 200, JSON.stringify(reglage.body));
  const y = await creer({ type_id: T['ELEC-HT'], lieu_id: L.bat2, prochaine_echeance: plus(5) });
  controles.verifierEcheances(); controles.verifierEcheances();
  assert.equal(notifs(gest.id, y.id).length, 1);
  assert.equal(getDb().prepare('SELECT seuil FROM controle_alertes WHERE controle_id = ?').get(y.id).seuil, 30);
  // Cible désactivée ou contrôle retiré : rien.
  const z = await creer({ type_id: T['INC-DET'], lieu_id: L.bat2, prochaine_echeance: plus(5) });
  getDb().prepare('UPDATE lieux SET is_active = 0 WHERE id = ?').run(L.bat2);
  controles.verifierEcheances();
  assert.equal(notifs(gest.id, z.id).length, 0);
  getDb().prepare('UPDATE lieux SET is_active = 1 WHERE id = ?').run(L.bat2);
  await gest.del(`${U}/${z.id}`, { motif: 'Essai' });
  controles.verifierEcheances();
  assert.equal(notifs(gest.id, z.id).length, 0);
});

test('journal : équipement et organisme nommés, pas par leur identifiant', async () => {
  const l = (await admin.get('/api/audit?action=controle.create&limit=200')).body.data.find((x) => x.entity_id === c1.id);
  assert.deepEqual([l.noms.equipement_id.code, l.noms.prestataire_id.nom_fr], ['ASC-01', 'Contrôles réunis']);
});

test('double clic : le même jour ne s’enregistre pas deux fois ; possible après une annulation', async () => {
  const x = await creer({ type_id: T['LEV-TRI'], lieu_id: L.bat, prochaine_echeance: plus(9) });
  const jour = plus(-4);
  const r = await Promise.all([1, 2].map(() => passer(x.id, { date_controle: jour })));
  assert.deepEqual(r.map((y) => y.status).sort(), [201, 409]);
  assert.equal(r.find((y) => y.status === 409).body.code, 'CTL_DEJA');
  const f = (await gest.get(`${U}/${x.id}`)).body.data;
  assert.deepEqual([f.passages.length, f.prochaine_echeance], [1, echeanceSuivante(jour, 3, 'mois')]);
  await gest.post(`${U}/passages/${f.passages[0].id}/annuler`, { motif: 'Erreur' });
  assert.equal((await passer(x.id, { date_controle: jour })).status, 201);
  await gest.del(`${U}/${x.id}`, { motif: 'Fin de l’essai' });
});

test('équipement déplacé : son contrôle le suit, avec ses sous-équipements, dans la liste et le tableau', async () => {
  const eq = async (b) => { const r = await resp.post('/api/equipements', b); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  const pere = await eq({ code: 'DEP-1', nom_fr: 'Pont', nom_nl: 'Brug', lieu_id: L.bat });
  const fils = await eq({ code: 'DEP-2', nom_fr: 'Treuil', nom_nl: 'Lier', parent_id: pere });
  const ids = [];
  for (const e of [pere, fils]) ids.push((await creer({ type_id: T['LEV-AN'], equipement_id: e, prochaine_echeance: plus(200) })).id);
  assert.equal((await resp.put(`/api/equipements/${pere}`, { lieu_id: L.bat2 })).status, 200);
  for (const id of ids) assert.deepEqual(((x) => [x.lieu_code, x.batiment_code])((await gest.get(`${U}/${id}`)).body.data), ['CT-B', 'CT-B']);
  assert.deepEqual((await gest.get(`${U}?lieu_id=${L.bat2}&type_id=${T['LEV-AN']}`)).body.data.map((x) => x.id), ids);
  for (const id of ids) await gest.del(`${U}/${id}`, { motif: 'Fin de l’essai' });
});

test('MCP : suivre, enregistrer, lever, annuler en deux temps', async () => {
  const x = await tool(gest, 'create_controle', { type_id: T['LEV-AN'], lieu_id: L.bat, prochaine_echeance: plus(10) });
  const nc = { id: x.id, date_controle: jourBxl(), organisme: 'Vérif SA', resultat: 'non_conforme', remarques: [{ texte: 'Crochet usé' }] };
  assert.equal((await tool(gest, 'enregistrer_passage_controle', nc)).code, 'CTL_PROCHAINE_NON_CONFORME', 'jamais « à jour » pour un an sans date donnée');
  const p = await tool(gest, 'enregistrer_passage_controle', { ...nc, prochaine_echeance: plus(30) });
  assert.deepEqual([p.prochaine_echeance, p.etat], [plus(30), 'proche']);
  const r = (await tool(gest, 'list_remarques_controle')).find((y) => y.controle_id === x.id);
  assert.equal((await tool(gest, 'lever_remarque_controle', { id: r.id, explication: 'Remplacé' })).remarques_ouvertes, 0);
  const prep = await tool(gest, 'prepare_annuler_passage_controle', { id: p.passage_id, motif: 'Essai' });
  assert.equal((await gest.get(`${U}/${x.id}`)).body.data.passages[0].annule, 0);
  assert.equal((await tool(gest, 'confirm_annuler_passage_controle', { confirmation_token: prep.confirmation_token })).prochaine_echeance, plus(10));
  // Un passage annulé emporte ses remarques encore ouvertes.
  const q = (await passer(x.id, { resultat: 'remarques', remarques: [{ texte: 'Affichage' }] })).body.data;
  assert.equal(q.remarques_ouvertes, 1);
  assert.equal((await gest.post(`${U}/passages/${q.passage_id}/annuler`, { motif: 'Essai' })).body.data.remarques_ouvertes, 0);
  assert.ok(!(await tool(gest, 'list_remarques_controle')).some((y) => y.controle_id === x.id));
  assert.ok((await tool(gest, 'list_controles', { etat: 'proche' })).some((y) => y.id === x.id));
});

test('tableau de conformité : tous les bâtiments actifs, même sans contrôle ; comptes, filtres, cloison ; export en trois feuilles', async () => {
  const lieu = async (body) => { const r = await resp.post('/api/lieux', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  const vide = await lieu({ nature: 'batiment', parent_id: L.site, code: 'CT-V', nom_fr: 'Oublié', nom_nl: 'Vergeten' });
  const b = await lieu({ nature: 'batiment', parent_id: L.site, code: 'CT-C', nom_fr: 'École', nom_nl: 'School' });
  const niv = await lieu({ nature: 'niveau', parent_id: b, code: 'CT-C0', nom_fr: 'Rez', nom_nl: 'Gelijkvloers' });
  const typeLocal = (await resp.get('/api/listes-valeurs?liste=type_lieu')).body.data[0].id;
  const local = await lieu({ nature: 'local', type_id: typeLocal, parent_id: niv, code: 'CT-C1', nom_fr: 'Local', nom_nl: 'Lokaal' });
  await creer({ type_id: T['INC-EXT'], lieu_id: b, prochaine_echeance: plus(-3) });
  await creer({ type_id: T['ELEC-BT'], lieu_id: local, prochaine_echeance: plus(300) });
  const nc = await creer({ type_id: T['LEV-AN'], lieu_id: b, prochaine_echeance: plus(1) });
  assert.equal((await passer(nc.id, { date_controle: plus(-10), resultat: 'non_conforme', prochaine_echeance: plus(20), remarques: [{ texte: 'Frein à régler', delai_le: plus(-2) }, { texte: 'Plaque illisible' }] })).status, 201);
  const get = async (q = '') => (await gest.get(`${U}/conformite${q}`)).body.data;
  const t = await get();
  assert.equal(t.etabli_le, jourBxl());
  const c = t.lignes.find((x) => x.batiment_id === b);
  assert.deepEqual([c.total, c.a_jour, c.proches, c.echus, c.non_conformes, c.sans_resultat, c.remarques_ouvertes, c.remarques_en_retard, c.references_a_valider, c.prochaine_echeance, c.a_traiter],
    [3, 1, 1, 1, 1, 2, 2, 1, 3, plus(-3), 1], 'le contrôle d’un local compte dans son bâtiment');
  const v = t.lignes.find((x) => x.batiment_id === vide);
  assert.deepEqual([v.total, v.a_traiter, v.prochaine_echeance], [0, 1, null], 'le bâtiment oublié se voit');
  assert.equal(t.lignes.find((x) => x.batiment_id === null).total, 1, 'aire de jeux du site : hors bâtiment');
  assert.deepEqual(t.lignes.map((x) => x.batiment_code).filter(Boolean), ['CT-A', 'CT-B', 'CT-C', 'CT-V']);
  assert.equal(t.totaux.batiments, 4); assert.equal(t.totaux.sans_controle, 1);
  for (const k of ['total', 'echus', 'remarques_ouvertes']) assert.equal(t.totaux[k], t.lignes.reduce((n, x) => n + x[k], 0), k);
  assert.equal(t.totaux.total, (await gest.get(`${U}?limit=200`)).body.pagination.total);
  assert.deepEqual((await get(`?lieu_id=${b}`)).lignes.map((x) => x.batiment_code), ['CT-C']);
  const inc = await get('?famille=incendie');
  assert.deepEqual([inc.lignes.find((x) => x.batiment_id === b).total, inc.lignes.find((x) => x.batiment_id === L.bat2).total], [1, 0]);
  const tr = await get('?a_traiter=1');
  assert.ok(tr.lignes.length && tr.lignes.every((x) => x.a_traiter === 1) && tr.lignes.some((x) => x.batiment_id === vide));
  assert.equal(tr.totaux.batiments, tr.lignes.filter((x) => x.batiment_id).length);
  assert.deepEqual((await gest.get(`${U}?resultat=non_conforme`)).body.data.map((x) => x.id), [nc.id]);
  assert.equal((await gest.get(`${U}?resultat=aucun&lieu_id=${b}`)).body.pagination.total, 2);
  // Bâtiment désactivé sans contrôle : absent ; avec un contrôle : gardé et dit désactivé.
  await resp.del(`/api/lieux/${vide}`, { motif: 'Vendu' });
  getDb().prepare('UPDATE lieux SET is_active = 0 WHERE id = ?').run(b);
  const d = (await get()).lignes;
  assert.ok(!d.some((x) => x.batiment_id === vide));
  assert.equal(d.find((x) => x.batiment_id === b).is_active, 0);
  getDb().prepare('UPDATE lieux SET is_active = 1 WHERE id = ?').run(b);
  for (const x of [ouvrier, agent]) assert.equal((await x.get(`${U}/conformite`)).status, 403);
  assert.equal((await respB.get(`${U}/conformite?lieu_id=${b}`)).status, 403);
  assert.ok(!(await respB.get(`${U}/conformite`)).body.data.lignes.some((x) => /^CT-/.test(x.batiment_code || '')));
  assert.deepEqual(await tool(gest, 'get_conformite_batiments', { lieu_id: b }), await get(`?lieu_id=${b}`));
  const x = await fetch(`${srv.base}${U}/conformite/export?format=xlsx&lieu_id=${b}`, { headers: { Cookie: gest.cookie } });
  assert.match(x.headers.get('content-disposition'), /conformite-AA-/);
  const ExcelJS = require('exceljs');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(Buffer.from(await x.arrayBuffer()));
  assert.deepEqual(wb.worksheets.map((w) => [w.name, w.rowCount]), [['Par bâtiment', 2], ['Contrôles réglementaires', 4], ['Remarques à lever', 3]]);
  assert.ok(wb.worksheets[1].getColumn(11).values.includes('Vérif SA'), 'qui a fait le dernier contrôle');
  assert.equal(wb.worksheets[0].getRow(2).getCell(5).value, 1, 'un nombre, pas un texte');
  const csv = await (await fetch(`${srv.base}${U}/conformite/export?format=csv`, { headers: { Cookie: gest.cookie } })).text();
  assert.match(csv, /Hors bâtiment/); assert.doesNotMatch(csv, /Frein/);
});
