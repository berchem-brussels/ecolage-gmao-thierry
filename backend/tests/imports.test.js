/**
 * 0.38.0 (étape 32, point 1 ; IMP-01, IMP-02) : imports CSV et Excel. Transactions imbriquées, lecture du fichier (encodages,
 * séparateurs, dates, formules, fichiers hostiles), simulation égale à l'import et sans trace, rejeu sans doublon, parents dans
 * n'importe quel ordre, refus ligne par ligne, droits, module, cloison, MCP en deux appels.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
const JSZip = require('jszip');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const lecture = require('../src/imports/lecture');
const { dateDe, nombreDe } = require('../src/services/imports');

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
let srv; let admin; let ea; let eb; let gest; let gestB; let agent;

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  gest = await person(srv.base, admin, 'gest.imp@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  gestB = await person(srv.base, admin, 'gestb.imp@exemple.test', eb.id, [[eb.id, 'gestionnaire']]);
  agent = await person(srv.base, admin, 'agent.imp@exemple.test', ea.id);
});
after(() => srv.stop());

const deposer = async (c, type, buf, { mime = 'text/csv', feuille } = {}) => {
  const f = new FormData();
  f.append('fichier', new Blob([buf], { type: mime }), 'liste');
  const r = await fetch(`${srv.base}/api/imports/${type}/fichier${feuille === undefined ? '' : `?feuille=${feuille}`}`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body: f });
  return { status: r.status, body: await r.json() };
};
const L = (ligne, valeurs) => ({ ligne, valeurs });
const compte = (sql, ...p) => getDb().prepare(sql).get(...p).n;
const nbLieux = (e = ea) => compte('SELECT COUNT(*) AS n FROM lieux WHERE entite_id = ?', e.id);
const lieu = (code, e = ea) => getDb().prepare('SELECT * FROM lieux WHERE entite_id = ? AND code = ?').get(e.id, code);
const refusLecture = (buf, code) => assert.rejects(lecture.lire(buf), (e) => { assert.equal(e.code, code); return true; });

test('transactions imbriquées : l’intérieure s’annule seule, l’extérieure annule tout, la suivante repart', () => {
  const db = getDb();
  const lire = () => db.prepare("SELECT key FROM app_settings WHERE key LIKE 'essai.%' ORDER BY key").all().map((x) => x.key);
  const poser = (k) => db.prepare("INSERT INTO app_settings (key, value) VALUES (?, '1')").run(k);
  db.transaction(() => {
    poser('essai.a');
    assert.throws(() => db.transaction(() => { poser('essai.b'); throw new Error('non'); })(), /non/);
    db.transaction(() => { poser('essai.c'); db.transaction(() => poser('essai.d'))(); })();
  })();
  assert.deepEqual(lire(), ['essai.a', 'essai.c', 'essai.d']);
  assert.throws(() => db.transaction(() => { db.transaction(() => poser('essai.e'))(); throw new Error('tout'); })(), /tout/);
  assert.deepEqual(lire(), ['essai.a', 'essai.c', 'essai.d'], 'rien du second essai');
  db.prepare("DELETE FROM app_settings WHERE key LIKE 'essai.%'").run();
  assert.equal(db.transaction(() => 7)(), 7);
});

test('dates et nombres : écritures belges admises, le reste refusé plutôt que deviné', () => {
  assert.equal(dateDe('5/3/2024'), '2024-03-05');
  assert.equal(dateDe('05-03-2024'), '2024-03-05');
  assert.equal(dateDe('2024-03-05'), '2024-03-05');
  for (const x of ['31/02/2024', '3/2024', '05/03/24', '12/13/2024', 'hier', '01/01/0200']) assert.equal(dateDe(x), null, x);
  assert.equal(nombreDe('1 234,5'), 1234.5);
  assert.equal(nombreDe('18.5'), 18.5);
  for (const x of ['1.234,5', '12 m²', '', 'x']) assert.equal(nombreDe(x), null, x);
});

test('CSV : UTF-8, Windows-1252 et UTF-16 ; point-virgule, virgule, tabulation ; guillemets et numéros de ligne', async () => {
  const lignes = async (b) => (await lecture.lire(b)).lignes;
  const attendu = [{ n: 1, c: ['Nom', 'Été'] }, { n: 2, c: ['Bâtiment', 'é;x'] }];
  assert.deepEqual(await lignes(Buffer.from('\ufeffNom;Été\r\nBâtiment;"é;x"\r\n')), attendu);
  assert.deepEqual(await lignes(Buffer.from('Nom;Été\r\nBâtiment;"é;x"', 'latin1')), attendu);
  assert.deepEqual(await lignes(Buffer.from('\ufeffNom\tÉté\r\nBâtiment\té;x', 'utf16le')), attendu);
  assert.deepEqual(await lignes(Buffer.from('Nom,Été\nBâtiment,é;x')), attendu);
  assert.deepEqual(await lignes(Buffer.from('sep=,\nNom,Été\n')), [{ n: 1, c: ['Nom', 'Été'] }]);
  const m = await lignes(Buffer.from('a;b\n"x\ny";2\n;;\n"dit ""oui""";3\n'));
  assert.deepEqual(m, [{ n: 1, c: ['a', 'b'] }, { n: 2, c: ['x\ny', '2'] }, { n: 5, c: ['dit "oui"', '3'] }]);
  assert.deepEqual((await lignes(Buffer.from("a;b\n'=1+1;'été\n")))[1].c, ['=1+1', "'été"], 'apostrophe de nos exports retirée, pas les autres');
  await refusLecture(Buffer.from('a;b\n"jamais fermé;2\n'), 'IMPORT_GUILLEMET');
  assert.deepEqual(await lignes(Buffer.from('Liste des lieux, 2026\nNom;Note\nA;un, deux\n')), [{ n: 1, c: ['Liste des lieux, 2026', ''] }, { n: 2, c: ['Nom', 'Note'] }, { n: 3, c: ['A', 'un, deux'] }]);
  await refusLecture(Buffer.from('\n;;\n'), 'IMPORT_VIDE');
  await refusLecture(Buffer.from(`${Array(61).fill('x').join(';')}\n`), 'IMPORT_COLONNES');
  await refusLecture(Buffer.from(`a\n${'x\n'.repeat(2100)}`), 'IMPORT_LIGNES');
  await refusLecture(Buffer.from(`a\n${'x'.repeat(2001)}\n`), 'IMPORT_CELLULE');
});

test('Excel : dates, formules, texte enrichi, feuille masquée, seconde feuille ; validation et fusion de colonnes entières sans blocage', async () => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Lieux');
  ws.addRow(['Nom', 'Date', 'Calcul', 'Riche', 'Oui', 'Lien', 'Erreur']);
  ws.addRow(['A', new Date(Date.UTC(2024, 1, 29)), { formula: 'B1*2', result: 0.1 + 0.2 }, { richText: [{ text: 'gr' }, { text: 'as' }] }, true, { text: 'ici', hyperlink: 'http://x.test' }, { error: '#N/A' }]);
  wb.addWorksheet('Cachée', { state: 'hidden' }).addRow(['secret']);
  wb.addWorksheet('Deux').addRow(['seconde']);
  const zip = await JSZip.loadAsync(await wb.xlsx.writeBuffer());
  const xml = await zip.file('xl/worksheets/sheet1.xml').async('string');
  zip.file('xl/worksheets/sheet1.xml', xml.replace('</sheetData>', '</sheetData><mergeCells count="1"><mergeCell ref="A5:XFD1048576"/></mergeCells><dataValidations count="1"><dataValidation type="list" sqref="A2:XFD1048576"><formula1>"a,b"</formula1></dataValidation></dataValidations>'));
  const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  const t = Date.now();
  const r = await lecture.lire(buf);
  assert.ok(Date.now() - t < 5000, 'pas de développement cellule par cellule');
  assert.deepEqual(r.feuilles, ['Lieux', 'Deux']);
  assert.deepEqual(r.lignes[1].c, ['A', '2024-02-29', '0.3', 'gras', 'oui', 'ici', '']);
  assert.deepEqual((await lecture.lire(buf, { feuille: 1 })).lignes, [{ n: 1, c: ['seconde'] }]);
});

test('fichiers hostiles ou inadaptés : refusés avant exceljs, avec la marche à suivre', async () => {
  const simple = async (ajout) => {
    const wb = new ExcelJS.Workbook();
    wb.addWorksheet('A').addRow(['x']);
    const zip = await JSZip.loadAsync(await wb.xlsx.writeBuffer());
    ajout(zip);
    return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  };
  const bombe = await simple((z) => z.file('xl/worksheets/sheet9.xml', Buffer.alloc(60 * 1024 * 1024)));
  assert.ok(bombe.length < 200000, 'petite sur le disque');
  // Refusée sans avoir été dépliée en entier : la mémoire est protégée, pas seulement le résultat.
  const zlib = require('zlib');
  const vrai = zlib.inflateRawSync;
  let deplie = 0;
  zlib.inflateRawSync = (...a) => { const r = vrai(...a); deplie = Math.max(deplie, r.length); return r; };
  try { await refusLecture(bombe, 'IMPORT_TROP_LOURD'); } finally { zlib.inflateRawSync = vrai; }
  assert.ok(deplie <= lecture.DEPLIE_MAX, `${deplie} octets dépliés`);
  await refusLecture(await simple((z) => z.file('xl/vbaProject.bin', 'x')), 'IMPORT_MACROS');
  await refusLecture(await simple((z) => z.file('xl/styles.xml', '<!DOCTYPE a [<!ENTITY b "c">]><a/>')), 'IMPORT_ILLISIBLE');
  await refusLecture(await simple((z) => { for (let i = 0; i < 320; i += 1) z.file(`x/${i}.txt`, 'a'); }), 'IMPORT_TROP_LOURD');
  const docx = await new JSZip().file('word/document.xml', '<a/>').generateAsync({ type: 'nodebuffer' });
  await refusLecture(docx, 'IMPORT_FORMAT');
  await refusLecture(Buffer.concat([Buffer.from('504b0304', 'hex'), Buffer.alloc(100)]), 'IMPORT_ILLISIBLE');
  const bon = await simple(() => {});
  await refusLecture(bon.subarray(0, bon.length - 60), 'IMPORT_ILLISIBLE');
  await refusLecture(Buffer.concat([Buffer.from('d0cf11e0a1b11ae1', 'hex'), Buffer.alloc(100)]), 'IMPORT_XLS');
  await refusLecture(Buffer.from('%PDF-1.4 x'), 'IMPORT_FORMAT');
  await refusLecture(Buffer.from([1, 0, 2, 0, 3]), 'IMPORT_FORMAT');
  // Répertoire du zip altéré octet par octet : toujours un refus propre ou une lecture, jamais une erreur interne.
  for (let i = bon.length - 200; i < bon.length; i += 1) {
    const x = Buffer.from(bon); x[i] ^= 0xff;
    await lecture.lire(x).catch((e) => assert.match(String(e.code), /^IMPORT_/, `octet ${i} : ${e.stack}`));
  }
});

test('dépôt par la route : lu et non gardé ; droits, module, entité et taille contrôlés', async () => {
  const csv = Buffer.from('Nature;Nom\nSite;Mairie\n');
  const r = await deposer(gest, 'lieux', csv);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.data.lignes.map((l) => l.c), [['Nature', 'Nom'], ['Site', 'Mairie']]);
  assert.equal((await deposer(gest, 'lieux', csv, { mime: 'application/vnd.ms-excel' })).status, 200, 'type annoncé par Excel pour un CSV');
  assert.equal((await deposer(gest, 'lieux', csv, { mime: 'image/png' })).body.code, 'FILE_TYPE');
  assert.equal((await deposer(agent, 'lieux', csv)).status, 403);
  assert.equal((await deposer(gest, 'demandes', csv)).status, 404);
  assert.equal((await deposer(gest, 'constructor', csv)).status, 404);
  assert.equal((await deposer(gest, 'lieux', Buffer.alloc(2 * 1024 * 1024 + 10, 65))).status, 413);
  assert.equal((await agent.get('/api/imports')).status, 403);
  assert.equal((await agent.post('/api/imports/lieux', { lignes: [L(2, { nom_fr: 'x' })] })).status, 403);
  assert.equal((await gest.post('/api/imports/lieux', { lignes: [L(2, { mot_de_passe: 'x' })] })).status, 400, 'champ inconnu');
  await admin.put('/api/modules/patrimoine', { actif: false });
  const ferme = await gest.post('/api/imports/lieux', { lignes: [L(2, { nom_fr: 'x' })] });
  const liste = await gest.get('/api/imports');
  await admin.put('/api/modules/patrimoine', { actif: true });
  assert.equal(ferme.body.code, 'MODULE_DISABLED', JSON.stringify(ferme.body));
  assert.deepEqual(liste.body.data.filter((x) => ['lieux', 'equipements'].includes(x.code)), []);
  const l = (await gest.get('/api/imports')).body.data;
  assert.deepEqual(l.map((x) => x.code).slice(0, 2), ['lieux', 'equipements']);
  assert.ok(l[0].champs.find((c) => c.cle === 'type').valeurs.some((v) => v.code === 'bureau'));
});

const PATRIMOINE = [
  L(2, { nature: 'Local', nom_fr: 'Bureau 1', nom_nl: 'Kantoor 1', dans: 'Rez', type: 'Bureau', surface_m2: '18,5' }),
  L(3, { nature: 'étage', code: 'IM-B1-R0', nom_fr: 'Rez', nom_nl: 'Gelijkvloers', dans: 'IM-B1' }),
  L(4, { nature: 'Gebouw', code: 'IM-B1', nom_fr: 'Maison', nom_nl: 'Huis', dans: 'IM-S1' }),
  L(5, { nature: 'site', code: 'IM-S1', nom_fr: 'Centre', nom_nl: 'Centrum', adresse: 'Rue A 1', code_postal: '1082', commune: 'Berchem' }),
  L(6, { nature: 'local', nom_fr: 'Bureau 2', nom_nl: 'Kantoor 2', dans: 'im-b1-r0', type: 'kantoor', acces: 'Clé 12' }),
];

test('simulation : même rapport que l’import et aucune trace ; parents dans n’importe quel ordre ; rejeu sans doublon', async () => {
  const avant = nbLieux();
  const journal = compte('SELECT COUNT(*) AS n FROM audit_log');
  const s = await gest.post('/api/imports/lieux/simuler', { lignes: PATRIMOINE });
  assert.equal(s.status, 200, JSON.stringify(s.body));
  assert.deepEqual([s.body.data.crees, s.body.data.presents, s.body.data.refuses], [5, 0, 0], JSON.stringify(s.body.data.lignes));
  assert.equal(nbLieux(), avant);
  assert.equal(compte('SELECT COUNT(*) AS n FROM audit_log'), journal, 'la simulation ne laisse rien au journal');
  const r = await gest.post('/api/imports/lieux', { lignes: PATRIMOINE });
  assert.equal(r.status, 201);
  const sansId = (d) => d.lignes.map(({ id, ...x }) => x);
  assert.deepEqual(sansId(r.body.data), sansId(s.body.data));
  assert.ok(r.body.data.lignes.every((l) => l.id));
  assert.equal(nbLieux(), avant + 5);
  assert.equal(lieu('IM-B1').adresse, 'Rue A 1', 'règle du service : adresse du site reprise');
  // Le code donné suit l'ordre de traitement : « Bureau 1 », qui attend son étage, passe après « Bureau 2 ».
  const b1 = lieu('IM-B1-R0-L02');
  assert.equal(b1.nom_fr, 'Bureau 1');
  assert.equal(b1.surface_m2, 18.5);
  assert.equal(b1.parent_id, lieu('IM-B1-R0').id);
  assert.equal(lieu('IM-B1-R0-L01').acces, 'Clé 12');
  const j = getDb().prepare("SELECT details_json, entite_id FROM audit_log WHERE action = 'import.liste' ORDER BY id DESC LIMIT 1").get();
  assert.deepEqual(JSON.parse(j.details_json), { liste: 'lieux', lignes: 5, crees: 5, presents: 0, refuses: 0 });
  assert.equal(j.entite_id, ea.id);
  const bis = (await gest.post('/api/imports/lieux', { lignes: PATRIMOINE })).body.data;
  assert.deepEqual([bis.crees, bis.presents, bis.refuses], [0, 5, 0]);
  assert.equal(nbLieux(), avant + 5);
});

test('une ligne connue reste comme elle est dans l’application, désactivée comprise', async () => {
  const l = lieu('IM-B1-R0-L02');
  await gest.put(`/api/lieux/${l.id}`, { nom_fr: 'Renommé' });
  await gest.del(`/api/lieux/${l.id}`, { motif: 'essai' });
  const r = (await gest.post('/api/imports/lieux', { lignes: [L(2, { nature: 'local', code: 'im-b1-r0-l02', nom_fr: 'Autre', nom_nl: 'Ander', dans: 'IM-B1', type: 'bureau' })] })).body.data;
  assert.equal(r.presents, 1);
  assert.match(r.lignes[0].messages[0], /Désactivé/);
  assert.equal(lieu('IM-B1-R0-L02').nom_fr, 'Renommé');
  assert.equal(lieu('IM-B1-R0-L02').is_active, 0);
});

test('refus ligne par ligne, raison lisible ; les autres lignes passent', async () => {
  const base = { nature: 'local', nom_nl: 'X', dans: 'IM-B1', type: 'bureau' };
  const cas = [
    [{ ...base, nom_fr: 'R1', dans: 'Nulle part' }, /n'existe ni dans l'application ni dans le fichier/],
    [{ ...base, nom_fr: 'R2', type: 'Piscine' }, /« Piscine » n'est pas dans la liste/],
    [{ ...base, nom_fr: 'R3', type: '' }, /[Tt]ype/],
    [{ ...base, nom_fr: 'R4', surface_m2: 'grand' }, /n'est pas un nombre/],
    [{ ...base, nom_fr: 'R5', code: 'é è' }, /lettres sans accent/],
    [{ ...base, nom_fr: '' }, /Nom en français » est vide/],
    [{ ...base, nom_fr: 'R7', nom_nl: '' }, /Nom en néerlandais » est vide/],
    [{ ...base, nom_fr: 'R8', nature: 'cave' }, /n'est pas reconnu \(Site, Bâtiment/],
    [{ ...base, nom_fr: 'R9', dans: '' }, /Dites dans quel lieu/],
    [{ ...base, nom_fr: 'R10', nature: 'niveau', dans: 'IM-S1' }, /ne peut pas contenir/],
    [{ ...base, nom_fr: 'R11', nature: 'site' }, /Un site ne se range sous aucun lieu/],
    [{ ...base, nom_fr: 'R12', surface_m2: '-4' }, /Surface \(m²\) » n'est pas valable/],
    [{ ...base, nom_fr: 'R13', code: 'IM-S1' }, /déjà celui d'un autre lieu/],
    [{ ...base, nom_fr: 'Tourne', code: 'IM-T1', nature: 'niveau', dans: 'IM-T1' }, /ni dans l'application ni dans le fichier/],
  ];
  const avant = nbLieux();
  const r = (await gest.post('/api/imports/lieux', { lignes: [...cas.map(([v], i) => L(i + 2, v)), L(99, { ...base, nom_fr: 'Passe' })] })).body.data;
  cas.forEach(([, motif], i) => { assert.equal(r.lignes[i].etat, 'refuse', `${i} ${JSON.stringify(r.lignes[i])}`); assert.match(r.lignes[i].messages[0], motif); });
  assert.deepEqual([r.crees, r.refuses], [1, cas.length]);
  assert.equal(nbLieux(), avant + 1);
});

test('0.38.1 (D3) : parent présent dans le fichier mais refusé : la ligne à corriger est nommée ; absent partout : dit comme avant', async () => {
  const loc = { nature: 'local', nom_nl: 'X', type: 'bureau' };
  const r = (await gest.post('/api/imports/lieux/simuler', { lignes: [
    L(4, { ...loc, nom_fr: 'P1', dans: 'Bâtiment refusé > 1er étage' }),
    L(5, { ...loc, nom_fr: 'P2', dans: 'IM-REF' }),
    L(16, { nature: 'niveau', nom_fr: '1er étage', nom_nl: '1ste verdieping', dans: 'Bâtiment refusé' }),
    L(17, { nature: 'batiment', code: 'IM-REF', nom_fr: 'Bâtiment refusé', nom_nl: '', dans: 'IM-S1' }),
    L(18, { ...loc, nom_fr: 'P3', dans: 'Autre bâtiment > 1er étage' }),
  ] })).body.data;
  const dit = (n) => r.lignes.find((l) => l.ligne === n).messages[0];
  assert.match(dit(4), /est à la ligne 16 du fichier, mais cette ligne est refusée/);
  assert.match(dit(5), /est à la ligne 17 du fichier/);
  assert.match(dit(16), /est à la ligne 17 du fichier/);
  assert.match(dit(17), /Nom en néerlandais » est vide/);
  assert.match(dit(18), /ni dans l'application ni dans le fichier/, 'un niveau du même nom dans un autre bâtiment ne compte pas');
  const e = (await gest.post('/api/imports/equipements/simuler', { lignes: [
    L(2, { code: 'IM-P9', nom_fr: 'X', nom_nl: 'X', principal: 'IM-P8' }), L(3, { code: 'IM-P8', nom_fr: 'X', nom_nl: 'X' })] })).body.data;
  assert.match(e.lignes[0].messages[0], /est à la ligne 3 du fichier/);
});

test('deux lignes identiques : la seconde est refusée ; nom ambigu : refusé, le chemin le lève ; code homonyme : signalé', async () => {
  const v = (nom, dans, o = {}) => ({ nature: 'local', nom_fr: nom, nom_nl: nom, dans, type: 'bureau', ...o });
  const r = (await gest.post('/api/imports/lieux', { lignes: [
    L(2, v('Jumeau', 'IM-B1')), L(3, v('jumeau', 'IM-B1')), L(4, v('A', 'IM-B1', { code: 'IM-D1' })), L(5, v('B', 'IM-B1', { code: 'im-d1' })),
    L(6, { nature: 'batiment', code: 'IM-B2', nom_fr: 'Annexe', nom_nl: 'Bijgebouw', dans: 'Centre' }),
    L(7, { nature: 'niveau', nom_fr: 'Rez', nom_nl: 'Gelijkvloers', dans: 'Annexe' }),
    L(8, v('Ambigu', 'Rez')), L(9, v('Clair', 'Annexe > Rez')), L(10, v('Export', 'IM-S1 · Centre › IM-B2 · Annexe')), L(11, v('Jumeau', 'IM-B1', { code: 'IM-J2' })),
  ] })).body.data;
  const par = Object.fromEntries(r.lignes.map((l) => [l.ligne, l]));
  assert.match(par[3].messages[0], /ligne 2 du fichier.*donnez un code/);
  assert.match(par[5].messages[0], /ligne 4 du fichier/);
  assert.match(par[8].messages[0], /Plusieurs lieux s'appellent « Rez » \(IM-B1-R0, IM-B2-N01\)/);
  for (const n of [2, 4, 6, 7, 9, 10, 11]) assert.equal(par[n].etat, 'cree', JSON.stringify(par[n]));
  assert.equal(lieu(par[9].code).parent_id, lieu('IM-B2-N01').id);
  assert.match(par[11].messages[0], /même nom existe déjà/);
});

test('valeurs « si la case est vide » et nom français repris : liste plate sans nature, type ni néerlandais', async () => {
  const lignes = [L(2, { nom_fr: 'Local A' }), L(3, { nom_fr: 'Local B', type: 'Cuisine' })];
  const r = (await gest.post('/api/imports/lieux', { lignes, si_vide: { nature: 'local', type: 'stockage', dans: 'IM-B2' }, nl_depuis_fr: 1 })).body.data;
  assert.equal(r.crees, 2, JSON.stringify(r.lignes));
  assert.ok(r.lignes[0].messages.some((m) => /à traduire/.test(m)));
  const types = r.lignes.map((l) => getDb().prepare('SELECT v.code FROM lieux l JOIN listes_valeurs v ON v.id = l.type_id WHERE l.id = ?').get(l.id).code);
  assert.deepEqual(types, ['stockage', 'cuisine']);
  assert.equal(lieu(r.lignes[0].code).nom_nl, 'Local A');
});

test('cloison : un lieu de l’autre entité n’est ni trouvé ni touché ; même code admis dans les deux', async () => {
  const avantA = nbLieux(ea);
  const absent = (await gestB.post('/api/imports/lieux', { lignes: [L(2, { nature: 'batiment', nom_fr: 'Z', nom_nl: 'Z', dans: 'IM-S1' })] })).body.data;
  assert.match(absent.lignes[0].messages[0], /n'existe ni dans l'application/);
  const r = (await gestB.post('/api/imports/lieux', { lignes: PATRIMOINE })).body.data;
  assert.equal(r.crees, 5, JSON.stringify(r));
  assert.equal(nbLieux(ea), avantA);
  assert.equal(lieu('IM-S1', eb).entite_id, eb.id);
  assert.match((await gestB.post('/api/imports/equipements', { lignes: [L(2, { code: 'Q', nom_fr: 'Q', nom_nl: 'Q', lieu: 'IM-B2' })] })).body.data.lignes[0].messages[0], /n'existe ni/);
});

test('équipements : sous-équipement avant son principal, fournisseur connu ou libre, dates, rejeu', async () => {
  const p = (await admin.post('/api/roles-utilisateurs', { user_id: gest.id, entite_id: ea.id, role: 'responsable' })).status;
  assert.equal(p, 201);
  assert.equal((await gest.post('/api/prestataires', { nom: 'Chauffage Dupont' })).status, 201);
  const lignes = [
    L(2, { code: 'IM-CH-BR', nom_fr: 'Brûleur', nom_nl: 'Brander', principal: 'im-ch' }),
    L(3, { code: 'IM-CH', nom_fr: 'Chaudière', nom_nl: 'Ketel', lieu: 'Maison', fournisseur: 'chauffage dupont', mise_en_service: '15/09/2021', garantie_fin: '2026-09-14', criticite: 'Hoog' }),
    L(4, { code: 'IM-EX', nom_fr: 'Extincteur', nom_nl: 'Blusser', lieu: 'IM-B1-R0', fournisseur: 'Inconnu SA' }),
    L(5, { code: 'IM-X1', nom_fr: 'X', nom_nl: 'X', lieu: 'IM-S1' }),
    L(6, { code: 'IM-X2', nom_fr: 'X', nom_nl: 'X', lieu: 'IM-B1', mise_en_service: '01/01/2024', garantie_fin: '01/01/2023' }),
    L(7, { code: 'IM-X3', nom_fr: 'X', nom_nl: 'X', principal: 'ABSENT' }),
    L(8, { code: 'IM-X4', nom_fr: 'X', nom_nl: 'X', principal: 'IM-CH', lieu: 'IM-B2' }),
    L(9, { code: 'IM-X5', nom_fr: 'X', nom_nl: 'X' }),
  ];
  const s = (await gest.post('/api/imports/equipements/simuler', { lignes })).body.data;
  const r = (await gest.post('/api/imports/equipements', { lignes })).body.data;
  assert.deepEqual(r.lignes.map((l) => l.etat), ['cree', 'cree', 'cree', 'refuse', 'refuse', 'refuse', 'refuse', 'refuse'], JSON.stringify(r.lignes));
  assert.deepEqual(s.lignes.map((l) => [l.etat, l.messages]), r.lignes.map((l) => [l.etat, l.messages]));
  const e = (c) => getDb().prepare('SELECT * FROM equipements WHERE entite_id = ? AND code = ?').get(ea.id, c);
  assert.equal(e('IM-CH-BR').parent_id, e('IM-CH').id);
  assert.equal(e('IM-CH-BR').lieu_id, e('IM-CH').lieu_id);
  assert.ok(e('IM-CH').fournisseur_id);
  assert.equal(e('IM-EX').fournisseur_texte, 'Inconnu SA');
  assert.deepEqual([e('IM-CH').mise_en_service, e('IM-CH').garantie_fin, e('IM-CH').criticite], ['2021-09-15', '2026-09-14', 'haute']);
  assert.equal(e('IM-X4'), undefined, 'refus après la création : la ligne s’annule');
  const bis = (await gest.post('/api/imports/equipements', { lignes: lignes.slice(0, 3) })).body.data;
  assert.deepEqual([bis.crees, bis.presents], [0, 3]);
});

test('modèle Excel : relu par l’application, ses exemples s’importent ; en néerlandais aussi', async () => {
  for (const [type, nb] of [['lieux', 4], ['equipements', 2]]) {
    const r = await fetch(`${srv.base}/api/imports/${type}/modele`, { headers: { Cookie: gest.cookie } });
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-disposition'), /modele-/);
    const lu = (await deposer(gest, type, Buffer.from(await r.arrayBuffer()), { mime: XLSX })).body.data;
    assert.equal(lu.feuilles.length, 2);
    const champs = (await gest.get('/api/imports')).body.data.find((x) => x.code === type).champs;
    assert.deepEqual(lu.lignes[0].c.map((x) => x.replace(/ \*$/, '')), champs.map((c) => c.titre_fr));
    const lignes = lu.lignes.slice(1).map((l) => L(l.n, Object.fromEntries(champs.map((c, i) => [c.cle, l.c[i]]))));
    const x = (await gest.post(`/api/imports/${type}`, { lignes })).body.data;
    assert.equal(x.crees, nb, JSON.stringify(x.lignes));
  }
  await gest.put('/api/auth/preferences', { preferred_lang: 'nl' });
  const nl = await fetch(`${srv.base}/api/imports/lieux/modele`, { headers: { Cookie: gest.cookie } });
  assert.match(nl.headers.get('content-disposition'), /model-plaatsen/);
  const refus = (await gest.post('/api/imports/lieux/simuler', { lignes: [L(2, { nature: 'lokaal', nom_fr: 'a', nom_nl: 'a', dans: 'zz' })] })).body.data;
  assert.match(refus.lignes[0].messages[0], /bestaat noch in de toepassing/);
  await gest.put('/api/auth/preferences', { preferred_lang: 'fr' });
});

test('MCP : simulation, puis import en deux appels ; l’appel direct n’existe pas', async () => {
  const appel = async (name, args) => { const r = await gest.mcp('tools/call', { name, arguments: args }); return { err: r.body.result.isError, ...JSON.parse(r.body.result.content[0].text) }; };
  const args = { type: 'lieux', lignes: [L(1, { nature: 'site', code: 'MCP-S', nom_fr: 'Site MCP', nom_nl: 'Site MCP' })] };
  assert.equal((await appel('simuler_import', args)).data.crees, 1);
  assert.equal((await appel('executer_import', args)).code, 'NOT_FOUND');
  const p = await appel('prepare_executer_import', args);
  assert.equal(p.data.crees, 1);
  assert.equal(lieu('MCP-S'), undefined);
  const c = await appel('confirm_executer_import', { confirmation_token: p.data.confirmation_token });
  assert.equal(c.data.crees, 1, JSON.stringify(c));
  assert.equal(getDb().prepare("SELECT channel FROM audit_log WHERE action = 'lieu.create' AND entity_id = ?").get(lieu('MCP-S').id).channel, 'mcp');
});

test('erreur inattendue du serveur : tout l’import s’annule', async () => {
  const lieux = require('../src/services/lieux');
  const vrai = lieux.create;
  let n = 0;
  lieux.create = (...a) => { n += 1; if (n === 2) throw new Error('panne simulée'); return vrai(...a); };
  const avant = nbLieux();
  const erreur = console.error; console.error = () => {};
  const r = await gest.post('/api/imports/lieux', { lignes: ['P1', 'P2'].map((x, i) => L(i + 2, { nature: 'site', code: `PANNE-${x}`, nom_fr: x, nom_nl: x })) });
  console.error = erreur;
  lieux.create = vrai;
  assert.equal(r.status, 500);
  assert.equal(nbLieux(), avant);
  assert.equal(getDb().prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
});

test('2 000 lignes, enfants avant parents : simulées et importées dans un délai raisonnable', async () => {
  const lignes = [];
  for (let b = 0; b < 20; b += 1) {
    for (let l = 0; l < 98; l += 1) lignes.push(L(lignes.length + 2, { nature: 'local', nom_fr: `Local ${l}`, nom_nl: `Lokaal ${l}`, dans: `GR-B${b} > Etage`, type: 'bureau' }));
    lignes.push(L(lignes.length + 2, { nature: 'niveau', nom_fr: 'Etage', nom_nl: 'Verdiep', dans: `GR-B${b}` }));
    lignes.push(L(lignes.length + 2, { nature: 'batiment', code: `GR-B${b}`, nom_fr: `Grand ${b}`, nom_nl: `Groot ${b}`, dans: 'IM-S1' }));
  }
  const t = Date.now();
  const s = (await gest.post('/api/imports/lieux/simuler', { lignes })).body.data;
  const ms = Date.now() - t;
  assert.deepEqual([s.crees, s.refuses], [2000, 0], JSON.stringify(s.lignes.find((l) => l.etat !== 'cree')));
  console.log(`# import de 2 000 lignes simulé en ${ms} ms`);
  assert.ok(ms < 20000, `${ms} ms`);
});
