/**
 * Application installable (0.24.0, étape 20, point 0 ; ERG-10 ; standard v3.3, section 12.7) : manifeste web composé à
 * partir des paramètres de l'instance, icône livrée et icône déposée par l'administrateur (trois tailles, PNG carré,
 * contrôle serveur, métadonnées retirées), retour à l'icône livrée par l'API et par le MCP, journal sans contenu.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, client, setup, person } = require('./helpers');
const { jpeg, png } = require('./fixtures');
const { getDb } = require('../src/database');
const { PHOTOS_DIR } = require('../src/config');

let srv;
let admin;
let resp;
let ea;
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const outil = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const journal = (action) => getDb().prepare('SELECT details_json, channel FROM audit_log WHERE action = ? ORDER BY id').all(action);
const DOSSIER = path.join(PHOTOS_DIR, 'identite');

/** Dépôt d'une taille de l'icône, en multipart comme le navigateur. */
async function deposer(c, taille, buf, type = 'image/png') {
  const body = new FormData();
  body.append('fichier', new Blob([buf], { type }), 'icone.png');
  const headers = {};
  if (c.cookie) headers.Cookie = c.cookie;
  if (c.csrf) headers['X-CSRF-Token'] = c.csrf;
  const res = await fetch(`${srv.base}/api/parametres/icone/${taille}`, { method: 'POST', headers, body });
  return { status: res.status, body: await res.json() };
}

/** Dimensions lues dans l'en-tête IHDR d'un PNG servi. */
async function icone(taille, q = '') {
  const res = await fetch(`${srv.base}/api/icone/${taille}${q}`);
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, type: res.headers.get('content-type'), cache: res.headers.get('cache-control'), buf,
    largeur: buf.length > 24 ? buf.readUInt32BE(16) : 0, hauteur: buf.length > 24 ? buf.readUInt32BE(20) : 0 };
}

async function manifeste() {
  const res = await fetch(`${srv.base}/api/manifest.webmanifest`);
  return { status: res.status, type: res.headers.get('content-type'), cache: res.headers.get('cache-control'), json: await res.json() };
}

before(async () => {
  srv = await startServer();
  ({ admin, ea } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.icone@exemple.test', ea.id, [[ea.id, 'responsable']]);
});
after(() => srv.stop());

test('manifeste sans session : nom et organisation des paramètres, couleur principale, ouverture à la racine sans barre d’adresse', async () => {
  const m = await manifeste();
  assert.equal(m.status, 200);
  assert.match(m.type, /^application\/manifest\+json/);
  assert.equal(m.cache, 'no-cache');
  const pub = (await client(srv.base).get('/api/settings/public')).body.data;
  assert.equal(m.json.name, pub.app.name_fr);
  assert.equal(m.json.description, 'Commune fictive');
  assert.equal(m.json.lang, 'fr');
  assert.equal(m.json.theme_color, pub.theme.primary);
  assert.equal(m.json.start_url, '/');
  assert.equal(m.json.scope, '/');
  assert.equal(m.json.display, 'standalone');
  assert.equal(m.json.short_name, 'Gestion', 'nom court coupé à la fin d’un mot (« Gestion technique »)');
  assert.deepEqual(m.json.icons.map((i) => [i.src, i.sizes, i.type]), [
    ['/api/icone/192?v=livree', '192x192', 'image/png'], ['/api/icone/512?v=livree', '512x512', 'image/png']]);
  assert.equal(m.json.error, undefined, 'le manifeste n’est pas dans l’enveloppe : le navigateur lit le format du W3C');
  assert.deepEqual(pub.icone, { personnalisee: false, tailles_deposees: [], version: 'livree' });
});

test('le manifeste suit les paramètres : nom changé, langue par défaut en néerlandais', async () => {
  assert.equal((await admin.put('/api/parametres/app.name_nl', { valeur: 'Onderhoud' })).status, 200);
  assert.equal((await admin.put('/api/parametres/app.default_lang', { valeur: 'nl' })).status, 200);
  const m = (await manifeste()).json;
  assert.equal(m.name, 'Onderhoud');
  assert.equal(m.lang, 'nl');
  assert.equal(m.description, 'Fictieve gemeente');
  assert.equal((await admin.del('/api/parametres/app.default_lang', {})).status, 200);
  assert.equal((await manifeste()).json.lang, 'fr');
});

test('nom court : 12 caractères au plus, jamais coupé au milieu d’un mot sauf un premier mot trop long', () => {
  const { nomCourt } = require('../src/services/icone');
  assert.equal(nomCourt('GMAO'), 'GMAO');
  assert.equal(nomCourt('Gestion technique'), 'Gestion');
  assert.equal(nomCourt('GMAO de la commune'), 'GMAO de la');
  assert.equal(nomCourt('Onderhoudsbeheer'), 'Onderhoudsbe');
});

test('icône livrée sans session, en trois tailles exactes ; taille inconnue refusée', async () => {
  for (const t of [180, 192, 512]) {
    const i = await icone(t);
    assert.equal(i.status, 200, `taille ${t}`);
    assert.equal(i.type, 'image/png');
    assert.equal(i.cache, 'no-cache');
    assert.deepEqual([i.largeur, i.hauteur], [t, t]);
  }
  for (const t of ['64', 'abc', '1920']) assert.equal((await icone(t)).status, 400, `taille ${t}`);
});

test('dépôt réservé à l’administrateur, refusé avant toute lecture du fichier', async () => {
  assert.equal((await deposer(client(srv.base), 192, png({ width: 192, height: 192 }))).status, 401, 'sans session');
  const r = await deposer(resp, 192, png({ width: 192, height: 192 }));
  assert.equal(r.status, 403, 'responsable de l’entité : pas administrateur de l’instance');
  assert.equal(r.body.code, 'FORBIDDEN');
  assert.equal(fs.existsSync(path.join(DOSSIER, 'icone-192.png')), false);
  // Le refus vient avant la lecture : un fichier trop lourd d'un non-administrateur donne 403, pas 413.
  assert.equal((await deposer(resp, 192, Buffer.concat([png({ width: 192, height: 192 }), Buffer.alloc(600 * 1024)]))).status, 403);
  assert.equal((await resp.del('/api/parametres/icone')).status, 403);
  assert.equal((await outil(resp, 'prepare_reset_icone')).code, 'FORBIDDEN');
});

test('dépôt contrôlé : PNG seulement, dimensions exactes, 512 Ko au plus, taille connue', async () => {
  let r = await deposer(admin, 192, jpeg({ width: 192, height: 192 }), 'image/jpeg');
  assert.equal(r.status, 400);
  assert.equal(r.body.code, 'FILE_TYPE');
  r = await deposer(admin, 192, jpeg({ width: 192, height: 192 }), 'image/png');
  assert.equal(r.status, 400, 'JPEG annoncé comme PNG : le type se lit sur les premiers octets');
  assert.equal(r.body.code, 'FILE_TYPE');
  assert.match(r.body.message, /PNG/);
  r = await deposer(admin, 192, png({ width: 200, height: 200 }));
  assert.equal(r.status, 400);
  assert.equal(r.body.code, 'FILE_INVALID');
  assert.match(r.body.message, /192 × 192/);
  r = await deposer(admin, 512, png({ width: 512, height: 256 }));
  assert.equal(r.body.code, 'FILE_INVALID', 'image non carrée');
  r = await deposer(admin, 192, Buffer.concat([png({ width: 192, height: 192 }), Buffer.alloc(600 * 1024)]));
  assert.equal(r.status, 413);
  r = await deposer(admin, 64, png({ width: 64, height: 64 }));
  assert.equal(r.status, 400, 'taille inconnue');
  assert.match(r.body.message, /180, 192 ou 512/);
  assert.equal(fs.existsSync(DOSSIER) ? fs.readdirSync(DOSSIER).length : 0, 0, 'aucun fichier écrit par un refus');
});

test('service : un JPEG est refusé même sans type annoncé (contrôle sur les octets, en plus du filtre du formulaire)', () => {
  const icone = require('../src/services/icone');
  const u = { id: 1, role: 'admin' };
  assert.throws(() => icone.deposer(u, 192, jpeg({ width: 192, height: 192 }), null), (e) => e.code === 'FILE_TYPE');
  assert.throws(() => icone.deposer({ id: 2, role: 'agent' }, 192, png({ width: 192, height: 192 }), null), (e) => e.code === 'FORBIDDEN');
  assert.equal(fs.existsSync(path.join(DOSSIER, 'icone-192.png')), false);
});

test('icône déposée : servie à la place de l’icône livrée, sans métadonnées, version nouvelle dans le manifeste, journal sans contenu', async () => {
  for (const t of [180, 192, 512]) {
    const r = await deposer(admin, t, png({ width: t, height: t }));
    assert.equal(r.status, 200, `taille ${t} : ${JSON.stringify(r.body)}`);
  }
  const e = (await client(srv.base).get('/api/settings/public')).body.data.icone;
  assert.equal(e.personnalisee, true);
  assert.deepEqual(e.tailles_deposees, [180, 192, 512]);
  assert.match(e.version, /^\d+$/);
  const i = await icone(192);
  assert.deepEqual([i.largeur, i.hauteur], [192, 192]);
  assert.doesNotMatch(i.buf.toString('latin1'), /AUTEUR-PERSONNEL/, 'bloc texte retiré');
  assert.ok(i.buf.length < 200, 'c’est bien le PNG déposé (l’icône livrée est plus lourde)');
  const m = (await manifeste()).json;
  assert.equal(m.icons[0].src, `/api/icone/192?v=${e.version}`);
  const lignes = journal('parametre.icone');
  assert.equal(lignes.length, 3);
  assert.deepEqual(JSON.parse(lignes[0].details_json), { taille_px: 180, octets: JSON.parse(lignes[0].details_json).octets, icone_remplacee: false });
  for (const l of lignes) assert.doesNotMatch(l.details_json, /AUTEUR|IDAT|base64/);
  // Remplacement d'une taille : noté comme tel.
  assert.equal((await deposer(admin, 192, png({ width: 192, height: 192 }))).status, 200);
  assert.equal(JSON.parse(journal('parametre.icone').pop().details_json).icone_remplacee, true);
});

test('retour à l’icône livrée : fichiers effacés du disque, icône livrée servie, journal', async () => {
  const r = await admin.del('/api/parametres/icone');
  assert.equal(r.status, 200, 'route de l’icône, pas un paramètre nommé « icone »');
  assert.deepEqual(r.body.data, { personnalisee: false, tailles_deposees: [], version: 'livree' });
  assert.deepEqual(fs.readdirSync(DOSSIER), [], 'suppression réelle');
  assert.ok((await icone(192)).buf.length > 200, 'icône livrée');
  assert.equal((await manifeste()).json.icons[0].src, '/api/icone/192?v=livree');
  assert.deepEqual(JSON.parse(journal('parametre.icone_retiree').pop().details_json), { tailles_px: [180, 192, 512] });
});

test('MCP : reset_icone en deux appels (préparation puis confirmation), canal noté', async () => {
  assert.equal((await deposer(admin, 512, png({ width: 512, height: 512 }))).status, 200);
  const direct = await admin.mcp('tools/call', { name: 'reset_icone', arguments: {} });
  assert.equal(direct.body.result.isError, true, 'appel direct refusé');
  const p = await outil(admin, 'prepare_reset_icone');
  assert.ok(p.data.confirmation_token);
  assert.equal(fs.existsSync(path.join(DOSSIER, 'icone-512.png')), true, 'la préparation ne change rien');
  const c = await outil(admin, 'confirm_reset_icone', { confirmation_token: p.data.confirmation_token });
  assert.equal(c.data.personnalisee, false);
  assert.equal(fs.existsSync(path.join(DOSSIER, 'icone-512.png')), false);
  assert.equal(journal('parametre.icone_retiree').pop().channel, 'mcp');
});
