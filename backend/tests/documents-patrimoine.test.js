/**
 * 0.35.0 (étape 27, point 4 ; PAT-03, PAT-01, REF-05 ; DV-242) : documents versionnés d'un bâtiment ou d'un équipement.
 *   - Un document porte une référence DOC-0001 propre à l'entité, un titre, une catégorie de la liste
 *     « categorie_document_patrimoine » et un délai d'alerte (30 jours par défaut, 0 à 365) ; il vise un bâtiment ou un
 *     équipement de l'entité, jamais les deux, jamais un site ou un local (un niveau porte ses plans d'étage depuis le point 5).
 *   - Chaque dépôt crée la version suivante (PDF, JPEG, PNG contrôlés) avec sa date de validité facultative ; la dernière
 *     fait foi ; les anciennes restent consultables par tout lecteur ; rien ne se supprime (retrait avec motif).
 *   - Lecture : service technique et ouvriers (lieux:gerer, demandes:traiter, interventions:realiser) ; écriture :
 *     lieux:gerer et module Patrimoine actif.
 *   - Alertes « validité proche » et « échue » : une fois par document, type et date ; une date corrigée en refait une ;
 *     cloche et courriel à qui gère les lieux de l'entité ; rien pour un document retiré ou un module éteint.
 *   - Journal sans nom de fichier ; MCP identique (fichiers hors MCP, E-17) ; cloison entre entités.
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
let gest;
let ouvrier;
let agent;
let lecteur;
let respB;
const L = {};
let equip;
let cats;
let doc;
let docEq;

const PDF = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n');
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const journal = (action) => getDb().prepare('SELECT entity_id, details_json FROM audit_log WHERE action = ? ORDER BY id').all(action)
  .map((x) => ({ id: x.entity_id, ...JSON.parse(x.details_json) }));
const service = () => require('../src/services/documents-patrimoine');
const notifs = (userId, documentId) => getDb().prepare("SELECT * FROM notifications WHERE user_id = ? AND objet = 'document_patrimoine' AND objet_id = ? ORDER BY id")
  .all(userId, documentId);
const courriels = (userId, documentId) => getDb().prepare("SELECT * FROM courriels WHERE user_id = ? AND objet = 'document_patrimoine' AND objet_id = ? ORDER BY id")
  .all(userId, documentId);

/** Date de Bruxelles « AAAA-MM-JJ » décalée de n jours. */
const jour = (n, base = new Date()) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(base).map((x) => [x.type, x.value]));
  return new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)) + n * 86400000).toISOString().slice(0, 10);
};

async function deposer(c, id, { contenu = PDF, type = 'application/pdf', nom = 'attestation chaudière.pdf', validite } = {}) {
  const body = new FormData();
  body.append('fichier', new Blob([contenu], { type }), nom);
  const q = validite !== undefined ? `?valide_jusqu_au=${encodeURIComponent(validite)}` : '';
  const res = await fetch(`${srv.base}/api/documents-patrimoine/${id}/versions${q}`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body });
  return { status: res.status, body: await res.json() };
}
const telecharger = (c, versionId) => fetch(`${srv.base}/api/documents-patrimoine/versions/${versionId}/fichier`, { headers: { Cookie: c.cookie } });

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.dp@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.dp@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  ouvrier = await person(srv.base, admin, 'ouv.dp@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.dp@exemple.test', ea.id);
  lecteur = await person(srv.base, admin, 'lecteur.dp@exemple.test', ea.id, [[ea.id, 'lecteur']]);
  respB = await person(srv.base, admin, 'resp.dpb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const lieu = async (c, body) => { const r = await c.post('/api/lieux', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu')).body.data[0].id;
  L.site = await lieu(resp, { nature: 'site', code: 'DP', nom_fr: 'Site', nom_nl: 'Site' });
  L.bat = await lieu(resp, { nature: 'batiment', parent_id: L.site, code: 'DP-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' });
  L.niv = await lieu(resp, { nature: 'niveau', parent_id: L.bat, code: 'DP-A-0', nom_fr: 'Rez', nom_nl: 'Gelijkvloers' });
  L.local = await lieu(resp, { nature: 'local', parent_id: L.niv, code: 'DP-A-0-01', nom_fr: 'Chaufferie', nom_nl: 'Stookplaats', type_id: type });
  L.bat2 = await lieu(resp, { nature: 'batiment', parent_id: L.site, code: 'DP-B', nom_fr: 'Bibliothèque', nom_nl: 'Bibliotheek' });
  L.siteB = await lieu(respB, { nature: 'site', code: 'DPB', nom_fr: 'CPAS', nom_nl: 'OCMW' });
  L.batB = await lieu(respB, { nature: 'batiment', parent_id: L.siteB, code: 'DPB-A', nom_fr: 'Siège', nom_nl: 'Zetel' });
  const e = await resp.post('/api/equipements', { code: 'CH-DP', nom_fr: 'Chaudière', nom_nl: 'Ketel', lieu_id: L.local });
  assert.equal(e.status, 201, JSON.stringify(e.body));
  equip = e.body.data;
  cats = (await resp.get('/api/listes-valeurs?liste=categorie_document_patrimoine&limit=200')).body.data;
});
after(() => srv.stop());

const cat = (code) => cats.find((v) => v.code === code).id;

test('liste « categorie_document_patrimoine » livrée en FR et NL dans chaque entité', async () => {
  assert.deepEqual(cats.map((v) => v.code), ['plan', 'attestation', 'certificat', 'diu', 'rapport', 'notice', 'autre']);
  assert.ok(cats.every((v) => v.libelle_fr && v.libelle_nl && v.entite_id === ea.id));
  const b = (await respB.get('/api/listes-valeurs?liste=categorie_document_patrimoine&limit=200')).body.data;
  assert.equal(b.length, 7);
  assert.ok(b.every((v) => v.entite_id === eb.id));
});

test('création sur un bâtiment : référence de l’entité, délai d’alerte par défaut, aucune version ; journal', async () => {
  const r = await gest.post('/api/documents-patrimoine', { lieu_id: L.bat, titre: 'Attestation d’entretien de la chaudière', categorie_id: cat('attestation') });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  doc = r.body.data;
  assert.match(doc.reference, /^DOC-\d{4}$/);
  assert.equal(doc.lieu_id, L.bat);
  assert.equal(doc.equipement_id, null);
  assert.equal(doc.cible_code, 'DP-A');
  assert.equal(doc.alerte_jours, 30);
  assert.equal(doc.categorie_code, 'attestation');
  assert.deepEqual(doc.versions, []);
  assert.equal(doc.version, null);
  assert.equal(doc.validite, 'sans');
  const j = journal('document_patrimoine.create').pop();
  assert.equal(j.id, doc.id);
  assert.deepEqual(j, { id: doc.id, reference: doc.reference, titre: 'Attestation d’entretien de la chaudière', lieu_id: L.bat, equipement_id: null, categorie_doc_id: cat('attestation'), alerte_jours: 30 });
  // Référence suivante dans la même entité ; l'autre entité recommence à 1.
  const r2 = await resp.post('/api/documents-patrimoine', { equipement_id: equip.id, titre: 'Notice du brûleur', categorie_id: cat('notice'), alerte_jours: 0 });
  assert.equal(r2.status, 201, JSON.stringify(r2.body));
  docEq = r2.body.data;
  assert.equal(Number(docEq.reference.slice(4)), Number(doc.reference.slice(4)) + 1);
  assert.equal(docEq.cible_code, 'CH-DP');
  assert.equal(docEq.batiment_id, L.bat, 'bâtiment de l’équipement donné');
  const b = await respB.post('/api/documents-patrimoine', { lieu_id: L.batB, titre: 'Plans', categorie_id: null });
  assert.equal(b.status, 201, JSON.stringify(b.body));
  assert.equal(b.body.data.reference, 'DOC-0001');
});

test('refus à la création : cible absente ou double, pas un bâtiment, autre entité, catégorie invalide, délai hors bornes, droits', async () => {
  const base = { titre: 'X' };
  assert.equal((await gest.post('/api/documents-patrimoine', base)).body.code, 'DOCUMENT_CIBLE');
  assert.equal((await gest.post('/api/documents-patrimoine', { ...base, lieu_id: L.bat, equipement_id: equip.id })).body.code, 'DOCUMENT_CIBLE');
  // 0.35.0 point 5 (PAT-04, DV-243) : un niveau porte ses plans d'étage (plans-etage.test.js) ; un site ou un local, rien.
  for (const id of [L.site, L.local]) assert.equal((await gest.post('/api/documents-patrimoine', { ...base, lieu_id: id })).body.code, 'DOCUMENT_LIEU');
  assert.equal((await gest.post('/api/documents-patrimoine', { ...base, lieu_id: L.batB })).status, 403, 'bâtiment de l’autre entité');
  assert.equal((await gest.post('/api/documents-patrimoine', { ...base, lieu_id: 999999 })).status, 404);
  assert.equal((await gest.post('/api/documents-patrimoine', { ...base, equipement_id: 999999 })).status, 404);
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu')).body.data[0].id;
  assert.equal((await gest.post('/api/documents-patrimoine', { ...base, lieu_id: L.bat, categorie_id: type })).body.code, 'VALEUR_INVALIDE');
  assert.equal((await gest.post('/api/documents-patrimoine', { ...base, lieu_id: L.bat, alerte_jours: 366 })).status, 400);
  assert.equal((await gest.post('/api/documents-patrimoine', { titre: '   ', lieu_id: L.bat })).status, 400, 'titre fait d’espaces');
  for (const c of [ouvrier, agent, lecteur]) assert.equal((await c.post('/api/documents-patrimoine', { ...base, lieu_id: L.bat })).status, 403);
});

test('versions : chaque dépôt crée la suivante ; la dernière fait foi ; l’ancienne reste téléchargeable ; contrôle du fichier', async () => {
  const futur = jour(200);
  const v1 = await deposer(gest, doc.id, { validite: jour(100) });
  assert.equal(v1.status, 201, JSON.stringify(v1.body));
  assert.equal(v1.body.data.version.numero, 1);
  assert.equal(v1.body.data.version.valide_jusqu_au, jour(100));
  const v2 = await deposer(gest, doc.id, { contenu: jpeg(), type: 'image/jpeg', nom: 'scan.jpg', validite: futur });
  assert.equal(v2.status, 201, JSON.stringify(v2.body));
  const d = v2.body.data;
  assert.equal(d.version.numero, 2);
  assert.equal(d.version.type, 'image/jpeg');
  assert.equal(d.valide_jusqu_au, futur, 'la validité est celle de la dernière version');
  assert.equal(d.validite, 'valide');
  assert.deepEqual(d.versions.map((v) => v.numero), [2, 1]);
  assert.equal(d.versions[1].valide_jusqu_au, jour(100), 'l’ancienne garde sa date');
  assert.equal(d.versions[0].nom, 'scan.jpg');
  // L'ouvrier lit l'ancienne version (PAT-03 : consultable).
  const f = await telecharger(ouvrier, d.versions[1].id);
  assert.equal(f.status, 200);
  assert.equal(f.headers.get('content-type'), 'application/pdf');
  assert.match(f.headers.get('content-disposition'), /^attachment/);
  assert.equal(f.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(Buffer.from(await f.arrayBuffer()), PDF);
  // Refus : type, date, droits, autre entité.
  assert.equal((await deposer(gest, doc.id, { contenu: Buffer.from('bonjour'), type: 'text/plain', nom: 'x.txt' })).status, 400);
  assert.equal((await deposer(gest, doc.id, { validite: '31/12/2027' })).status, 400);
  assert.equal((await deposer(ouvrier, doc.id)).status, 403);
  assert.equal((await deposer(respB, doc.id)).status, 403);
  assert.equal((await telecharger(agent, d.versions[0].id)).status, 403);
  assert.equal((await telecharger(respB, d.versions[0].id)).status, 403);
  assert.equal((await telecharger(ouvrier, 999999)).status, 404);
  // Sans date : version sans validité.
  const v3 = await deposer(resp, docEq.id);
  assert.equal(v3.status, 201, JSON.stringify(v3.body));
  assert.equal(v3.body.data.valide_jusqu_au, null);
  assert.equal(v3.body.data.validite, 'sans');
  // Journal : numéro, type, taille, validité ; jamais le nom du fichier.
  const j = journal('document_patrimoine.version').filter((x) => x.id === doc.id);
  assert.equal(j.length, 2);
  assert.deepEqual(Object.keys(j[1]).sort(), ['id', 'numero', 'octets', 'type', 'valide_jusqu_au']);
  assert.doesNotMatch(JSON.stringify(j), /scan|attestation chaudi/);
});

test('lecture : service technique et ouvriers ; ni l’agent ni le lecteur ; filtre par cible ; cloison', async () => {
  for (const c of [resp, gest, ouvrier]) {
    const l = await c.get(`/api/documents-patrimoine?lieu_id=${L.bat}`);
    assert.equal(l.status, 200, JSON.stringify(l.body));
    assert.deepEqual(l.body.data.map((x) => x.id), [doc.id], 'documents du bâtiment seul');
    assert.equal((await c.get(`/api/documents-patrimoine/${doc.id}`)).body.data.versions.length, 2);
  }
  assert.deepEqual((await ouvrier.get(`/api/documents-patrimoine?equipement_id=${equip.id}`)).body.data.map((x) => x.id), [docEq.id]);
  const tous = (await gest.get('/api/documents-patrimoine')).body.data.map((x) => x.id);
  assert.ok(tous.includes(doc.id) && tous.includes(docEq.id));
  for (const c of [agent, lecteur]) {
    assert.equal((await c.get('/api/documents-patrimoine')).status, 403);
    assert.equal((await c.get(`/api/documents-patrimoine/${doc.id}`)).status, 403);
  }
  assert.equal((await respB.get(`/api/documents-patrimoine/${doc.id}`)).status, 403);
  assert.equal((await respB.get(`/api/documents-patrimoine?lieu_id=${L.bat}`)).status, 403);
  assert.equal((await respB.get(`/api/documents-patrimoine?equipement_id=${equip.id}`)).status, 403);
  assert.ok((await respB.get('/api/documents-patrimoine')).body.data.every((x) => x.entite_id === eb.id));
});

test('modification : titre, catégorie, délai, date de la version en cours ; journal avant et après ; rien sans changement', async () => {
  assert.equal((await gest.put(`/api/documents-patrimoine/${docEq.id}`, { valide_jusqu_au: jour(10) })).status, 200, 'version sans date : date ajoutée');
  const vide = await gest.post('/api/documents-patrimoine', { lieu_id: L.bat2, titre: 'Plans du rez' });
  assert.equal((await gest.put(`/api/documents-patrimoine/${vide.body.data.id}`, { valide_jusqu_au: jour(10) })).body.code, 'DOCUMENT_SANS_VERSION');
  const avant = journal('document_patrimoine.update').length;
  const r = await resp.put(`/api/documents-patrimoine/${doc.id}`, { titre: 'Attestation PEB chaudière', alerte_jours: 60, valide_jusqu_au: jour(150) });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.titre, 'Attestation PEB chaudière');
  assert.equal(r.body.data.valide_jusqu_au, jour(150));
  assert.equal(r.body.data.versions[0].valide_jusqu_au, jour(150), 'la version en cours porte la date corrigée');
  assert.equal(r.body.data.versions[1].valide_jusqu_au, jour(100), 'l’ancienne ne change pas');
  const j = journal('document_patrimoine.update');
  assert.equal(j.length, avant + 1);
  assert.deepEqual(j.at(-1), { id: doc.id, avant: { titre: 'Attestation d’entretien de la chaudière', alerte_jours: 30, valide_jusqu_au: jour(200) },
    apres: { titre: 'Attestation PEB chaudière', alerte_jours: 60, valide_jusqu_au: jour(150) } });
  await resp.put(`/api/documents-patrimoine/${doc.id}`, { titre: 'Attestation PEB chaudière', alerte_jours: 60 });
  assert.equal(journal('document_patrimoine.update').length, avant + 1, 'rien sans changement');
  assert.equal((await ouvrier.put(`/api/documents-patrimoine/${doc.id}`, { titre: 'Y' })).status, 403);
  assert.equal((await respB.put(`/api/documents-patrimoine/${doc.id}`, { titre: 'Y' })).status, 403);
  assert.equal((await gest.put(`/api/documents-patrimoine/${doc.id}`, { lieu_id: L.bat2 })).status, 400, 'la cible ne change pas');
});

test('filtre de validité : proche, échue, valide, sans', async () => {
  const proche = await gest.post('/api/documents-patrimoine', { lieu_id: L.bat2, titre: 'Certificat ascenseur', categorie_id: cat('certificat'), alerte_jours: 30 });
  await deposer(gest, proche.body.data.id, { validite: jour(20) });
  const echue = await gest.post('/api/documents-patrimoine', { lieu_id: L.bat2, titre: 'Contrôle électrique', categorie_id: cat('certificat') });
  await deposer(gest, echue.body.data.id, { validite: jour(-1) });
  const auJour = await gest.post('/api/documents-patrimoine', { lieu_id: L.bat2, titre: 'Valide aujourd’hui' });
  await deposer(gest, auJour.body.data.id, { validite: jour(0) });
  const ids = async (v) => (await gest.get(`/api/documents-patrimoine?validite=${v}`)).body.data.map((x) => x.id);
  assert.ok((await ids('proche')).includes(proche.body.data.id));
  assert.ok((await ids('proche')).includes(auJour.body.data.id), 'le dernier jour de validité est proche, pas échu');
  assert.ok(!(await ids('proche')).includes(echue.body.data.id));
  assert.deepEqual((await ids('echue')).filter((id) => [proche.body.data.id, echue.body.data.id, auJour.body.data.id].includes(id)), [echue.body.data.id]);
  assert.ok((await ids('valide')).includes(doc.id));
  assert.equal((await gest.get(`/api/documents-patrimoine/${echue.body.data.id}`)).body.data.validite, 'echue');
  assert.equal((await gest.get('/api/documents-patrimoine?validite=perimee')).status, 400);
});

test('alertes : proche puis échue, une fois par date ; à qui gère les lieux de l’entité ; cloche et courriel ; date corrigée = nouvelle alerte', async () => {
  const d = (await resp.post('/api/documents-patrimoine', { lieu_id: L.bat, titre: 'Attestation chaudière 2027', categorie_id: cat('attestation'), alerte_jours: 30 })).body.data;
  await deposer(resp, d.id, { validite: jour(40) });
  const s = service();
  s.verifierValidites(new Date());
  assert.equal(notifs(gest.id, d.id).length, 0, 'pas encore dans le délai');
  // 15 jours plus tard : dans le délai de 30 jours.
  const plus = (n) => new Date(Date.now() + n * 86400000);
  s.verifierValidites(plus(15));
  for (const u of [gest, resp]) {
    const n = notifs(u.id, d.id);
    assert.equal(n.length, 1, `une alerte pour ${u.id}`);
    assert.equal(n[0].evenement, 'document.validite_proche');
    assert.equal(n[0].numero, d.reference);
    assert.equal(n[0].lien, `/patrimoine?lieu=${L.bat}`);
    assert.equal(n[0].lue_le, null);
    assert.equal(courriels(u.id, d.id).length, 1, 'courriel');
    assert.doesNotMatch(courriels(u.id, d.id)[0].corps, /Attestation chaudière/, 'pas de texte libre dans le courriel');
  }
  assert.equal(notifs(ouvrier.id, d.id).length, 0, 'l’ouvrier n’est pas averti');
  s.verifierValidites(plus(16));
  assert.equal(notifs(gest.id, d.id).length, 1, 'une seule fois');
  // Échue.
  s.verifierValidites(plus(41));
  const n = notifs(gest.id, d.id);
  assert.equal(n.length, 2);
  assert.equal(n[1].evenement, 'document.validite_echue');
  s.verifierValidites(plus(42));
  assert.equal(notifs(gest.id, d.id).length, 2);
  // Nouvelle version (renouvellement) : nouvelle date, nouvelles alertes le moment venu.
  await deposer(resp, d.id, { validite: jour(60) });
  s.verifierValidites(plus(45));
  assert.equal(notifs(gest.id, d.id).length, 3);
  assert.equal(notifs(gest.id, d.id)[2].evenement, 'document.validite_proche');
  // Équipement (délai 0, valide encore 10 jours) : échu au 11e jour, lien vers l'équipement.
  s.verifierValidites(plus(11));
  const neq = notifs(gest.id, docEq.id);
  assert.ok(neq.length >= 1);
  assert.equal(neq[0].lien, `/equipements?equipement=${equip.id}`);
});

test('alertes : aucune pour un délai 0 avant la date, un document retiré ou le module Patrimoine éteint', async () => {
  const s = service();
  const plus = (n) => new Date(Date.now() + n * 86400000);
  const zero = (await resp.post('/api/documents-patrimoine', { lieu_id: L.bat, titre: 'Sans alerte avant', alerte_jours: 0 })).body.data;
  await deposer(resp, zero.id, { validite: jour(5) });
  s.verifierValidites(plus(4));
  assert.equal(notifs(gest.id, zero.id).length, 0, 'délai 0 : pas d’alerte avant');
  s.verifierValidites(plus(6));
  assert.equal(notifs(gest.id, zero.id).length, 1, 'échue quand même');
  const retire = (await resp.post('/api/documents-patrimoine', { lieu_id: L.bat, titre: 'Retiré' })).body.data;
  await deposer(resp, retire.id, { validite: jour(1) });
  assert.equal((await resp.del(`/api/documents-patrimoine/${retire.id}`, { motif: 'Remplacé par un autre' })).status, 200);
  s.verifierValidites(plus(3));
  assert.equal(notifs(gest.id, retire.id).length, 0);
  const eteint = (await resp.post('/api/documents-patrimoine', { lieu_id: L.bat, titre: 'Module éteint' })).body.data;
  await deposer(resp, eteint.id, { validite: jour(2) });
  await admin.put('/api/modules/patrimoine', { actif: 0 });
  try {
    s.verifierValidites(plus(3));
    assert.equal(notifs(gest.id, eteint.id).length, 0);
    assert.equal((await resp.post('/api/documents-patrimoine', { lieu_id: L.bat, titre: 'Z' })).body.code, 'MODULE_DISABLED');
    assert.equal((await ouvrier.get(`/api/documents-patrimoine/${eteint.id}`)).status, 200, 'la lecture reste');
  } finally {
    await admin.put('/api/modules/patrimoine', { actif: 1 });
  }
});

test('retrait avec motif, puis remise en ligne ; l’ouvrier ne voit plus un document retiré ; rien n’est supprimé', async () => {
  assert.equal((await resp.del(`/api/documents-patrimoine/${docEq.id}`, { motif: '' })).status, 400);
  assert.equal((await ouvrier.del(`/api/documents-patrimoine/${docEq.id}`, { motif: 'x' })).status, 403);
  const r = await resp.del(`/api/documents-patrimoine/${docEq.id}`, { motif: 'Brûleur remplacé' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.is_active, 0);
  assert.equal((await ouvrier.get(`/api/documents-patrimoine/${docEq.id}`)).status, 404);
  assert.ok(!(await ouvrier.get(`/api/documents-patrimoine?equipement_id=${equip.id}`)).body.data.some((x) => x.id === docEq.id));
  assert.ok((await resp.get(`/api/documents-patrimoine?equipement_id=${equip.id}&inclure_inactifs=1`)).body.data.some((x) => x.id === docEq.id));
  assert.equal((await deposer(resp, docEq.id)).body.code, 'CANCELLED');
  assert.deepEqual(journal('document_patrimoine.deactivate').filter((x) => x.id === docEq.id).pop(), { id: docEq.id, motif_desactivation: 'Brûleur remplacé' });
  const back = await resp.put(`/api/documents-patrimoine/${docEq.id}`, { is_active: 1 });
  assert.equal(back.status, 200, JSON.stringify(back.body));
  assert.equal(back.body.data.is_active, 1);
  assert.equal(back.body.data.motif_desactivation, null);
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM patrimoine_document_versions WHERE document_id = ?').get(docEq.id).n, 1);
});

test('MCP : mêmes règles que l’API (lister, lire, créer, modifier, retirer en deux temps), cloison', async () => {
  const l = await tool(ouvrier, 'list_documents_patrimoine', { lieu_id: L.bat });
  assert.ok(l.data.some((x) => x.id === doc.id), JSON.stringify(l));
  assert.equal((await tool(ouvrier, 'get_document_patrimoine', { id: doc.id })).data.versions.length, 2);
  assert.equal((await tool(agent, 'list_documents_patrimoine', {})).code, 'FORBIDDEN');
  assert.equal((await tool(respB, 'get_document_patrimoine', { id: doc.id })).code, 'FORBIDDEN');
  const c = await tool(gest, 'create_document_patrimoine', { equipement_id: equip.id, titre: 'Rapport de combustion', categorie_id: cat('rapport') });
  assert.match(c.data.reference, /^DOC-\d{4}$/, JSON.stringify(c));
  assert.equal(journal('document_patrimoine.create').pop().titre, 'Rapport de combustion');
  assert.equal((await tool(gest, 'create_document_patrimoine', { lieu_id: L.local, titre: 'X' })).code, 'DOCUMENT_LIEU');
  assert.equal((await tool(respB, 'create_document_patrimoine', { lieu_id: L.bat, titre: 'X' })).code, 'FORBIDDEN');
  const u = await tool(gest, 'update_document_patrimoine', { id: c.data.id, alerte_jours: 90 });
  assert.equal(u.data.alerte_jours, 90);
  assert.equal((await tool(gest, 'update_document_patrimoine', { id: c.data.id, valide_jusqu_au: jour(5) })).code, 'DOCUMENT_SANS_VERSION');
  const p = await tool(gest, 'prepare_deactivate_document_patrimoine', { id: c.data.id, motif: 'Doublon' });
  assert.equal(p.data.action, 'deactivate_document_patrimoine', JSON.stringify(p));
  const conf = await tool(gest, 'confirm_deactivate_document_patrimoine', { confirmation_token: p.data.confirmation_token });
  assert.equal(conf.data.is_active, 0, JSON.stringify(conf));
  assert.equal(journal('document_patrimoine.deactivate').pop().motif_desactivation, 'Doublon');
  const prox = await tool(gest, 'list_documents_patrimoine', { validite: 'echue' });
  assert.ok(prox.data.every((x) => x.validite === 'echue'));
});

test('migration 035 sur une base 0.35.0 au point 3 : cloche, courriels et résumé recopiés à l’identique, objet « document_patrimoine » admis', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { spawnSync } = require('child_process');
  const { SOUS_PROCESSUS_MAX_MS } = require('./helpers');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gmao-m035-'));
  const env = { PATH: process.env.PATH, NODE_ENV: 'test', APP_TEST_MODE: '1', DB_PATH: path.join(dir, 'm.db') };
  const run = (code) => spawnSync(process.execPath, ['-e', code], { cwd: path.join(__dirname, '..'), env, encoding: 'utf8', timeout: SOUS_PROCESSUS_MAX_MS });
  // Base au point 3 : les migrations jusqu'à la 034 (la 035 et les suivantes retirées), une notification, un courriel et un
  // élément de résumé.
  const prep = run(`
    const d = require('./src/database');
    const k = d.MIGRATIONS.findIndex((m) => m[0] === '035_documents_patrimoine');
    if (k < 0) throw new Error('migration 035 introuvable');
    d.MIGRATIONS.splice(k);
    d.initDb().then((db) => {
      db.prepare("INSERT INTO entites (code, nom_fr, nom_nl) VALUES ('AA', 'AA', 'AA')").run();
      db.prepare("INSERT INTO users (email, first_name, last_name) VALUES ('u@exemple.test', 'U', 'U')").run();
      db.prepare("INSERT INTO notifications (user_id, entite_id, evenement, objet, objet_id, numero, lien) VALUES (1, 1, 'pret.confirmee', 'pret', 4, 'AA-PR-2026-00004', '/prets?pret=4')").run();
      db.prepare("INSERT INTO courriels (entite_id, user_id, destinataire, evenement, objet, objet_id, numero, sujet, corps, mode, etat) VALUES (1, 1, 'u@exemple.test', 'pret.confirmee', 'pret', 4, 'AA-PR-2026-00004', 'Sujet', 'Corps', 'test', 'test')").run();
      db.prepare("INSERT INTO resume_elements (user_id, entite_id, evenement, objet, objet_id, numero, lien) VALUES (1, 1, 'pret.confirmee', 'pret', 4, 'AA-PR-2026-00004', '/prets?pret=4')").run();
      let refus = 0;
      try { db.prepare("INSERT INTO notifications (user_id, entite_id, evenement, objet, objet_id, numero, lien) VALUES (1, 1, 'x.y', 'document_patrimoine', 1, 'DOC-0001', '/x')").run(); } catch (e) { refus = 1; }
      d.saveNow();
      console.log(JSON.stringify({ refus }));
    });`);
  assert.equal(prep.status, 0, prep.stderr);
  assert.equal(JSON.parse(prep.stdout.trim().split('\n').pop()).refus, 1, 'avant la 035, l’objet est refusé');
  const up = run(`require('./src/database').initDb().then((db) => {
    const ins = (t, cols, vals) => db.prepare('INSERT INTO ' + t + ' (' + cols + ') VALUES (' + vals + ')').run();
    ins('notifications', 'user_id, entite_id, evenement, objet, objet_id, numero, lien', "1, 1, 'document.validite_echue', 'document_patrimoine', 1, 'DOC-0001', '/patrimoine?lieu=1'");
    ins('courriels', 'entite_id, user_id, destinataire, evenement, objet, objet_id, numero, sujet, corps, mode, etat', "1, 1, 'u@exemple.test', 'document.validite_echue', 'document_patrimoine', 1, 'DOC-0001', 'S', 'C', 'test', 'test'");
    ins('resume_elements', 'user_id, entite_id, evenement, objet, objet_id, numero, lien', "1, 1, 'document.validite_echue', 'document_patrimoine', 1, 'DOC-0001', '/x'");
    console.log(JSON.stringify({
      migrations: db.prepare('SELECT name FROM schema_migrations ORDER BY id').all().map((m) => m.name),
      notifications: db.prepare('SELECT objet, numero, lien, lue_le FROM notifications ORDER BY id').all(),
      courriels: db.prepare('SELECT objet, numero, sujet, etat FROM courriels ORDER BY id').all(),
      resume: db.prepare('SELECT objet, numero FROM resume_elements ORDER BY id').all(),
      index: db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name IN ('notifications', 'courriels', 'resume_elements') AND sql IS NOT NULL ORDER BY name").all().map((x) => x.name),
      tables: db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name LIKE '%_035'").get().n,
    }));
  })`);
  assert.equal(up.status, 0, up.stderr);
  assert.match(up.stdout, /\[DB\] Migration 035_documents_patrimoine appliquée/);
  const out = JSON.parse(up.stdout.trim().split('\n').pop());
  assert.ok(out.migrations.includes('035_documents_patrimoine'));
  assert.equal(out.migrations.at(-1), '036_plan_pluriannuel', 'les migrations suivantes passent aussi (point 6)');
  assert.deepEqual(out.notifications.map((n) => [n.objet, n.numero]), [['pret', 'AA-PR-2026-00004'], ['document_patrimoine', 'DOC-0001']]);
  assert.equal(out.notifications[0].lien, '/prets?pret=4');
  assert.deepEqual(out.courriels.map((c) => [c.objet, c.numero, c.etat]), [['pret', 'AA-PR-2026-00004', 'test'], ['document_patrimoine', 'DOC-0001', 'test']]);
  assert.deepEqual(out.resume.map((r) => r.objet), ['pret', 'document_patrimoine']);
  for (const i of ['idx_notifications_user', 'idx_notifications_created', 'idx_courriels_etat', 'idx_resume_elements_user']) assert.ok(out.index.includes(i), `index ${i}`);
  assert.equal(out.tables, 0, 'aucune table de travail laissée');
});
