/**
 * RGPD de l'interface ouvrier (0.22.0, étape 18, point 6 ; OUV-12, RGPD-05, RGPD-06) : garde-fous vérifiés sur le code.
 *   - Aucune géolocalisation : en-tête Permissions-Policy « geolocation=() » sur l'API et sur les pages (nginx) ; aucun
 *     appel à l'API de géolocalisation du navigateur ; aucune colonne de position dans le schéma ; le lieu d'une
 *     intervention est celui de la fiche.
 *   - Aucun indicateur nominatif de productivité (D-08) : aucune route ni outil MCP de classement ou de rendement ; aucune
 *     somme des heures réelles dans les requêtes ; la liste des interventions et le planning ne rendent pas de temps
 *     travaillé additionné par personne.
 * Un test qui échoue ici n'est pas à « réparer » dans le test : un tel ajout demande une décision écrite, l'avis du DPO
 * et la concertation syndicale (RGPD-05), ou ne se fait pas (RGPD-06).
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const { collectRoutes } = require('../src/openapi');
const { TOOLS } = require('../src/mcp');

const RACINE = path.join(__dirname, '..', '..');
let srv;
let admin;
let ea;

/** Fichiers source (hors tests, dépendances et fichiers construits). */
function sources(dir, ext) {
  const out = [];
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    if (f.isDirectory()) { if (!['node_modules', 'dist', 'test', 'tests', 'coverage'].includes(f.name)) out.push(...sources(p, ext)); }
    else if (ext.test(f.name)) out.push(p);
  }
  return out;
}

before(async () => {
  srv = await startServer();
  ({ admin, ea } = await setup(srv.base));
});
after(() => srv.stop());

test('OUV-12, RGPD-06 : le navigateur refuse la géolocalisation (API et pages)', async () => {
  const r = await fetch(`${srv.base}/api/health`);
  assert.equal(r.headers.get('permissions-policy'), 'geolocation=()');
  const nginx = fs.readFileSync(path.join(RACINE, 'frontend', 'nginx.conf'), 'utf8');
  assert.match(nginx, /^\s*add_header Permissions-Policy "geolocation=\(\)" always;/m);
  // Un add_header dans un bloc location remplacerait ceux du serveur : il n'y en a aucun.
  for (const bloc of nginx.match(/^\s*location\b[^{]*\{[^}]*\}/gm) || []) assert.doesNotMatch(bloc, /add_header/, bloc.split('\n')[0]);
});

test('OUV-12, RGPD-06 : aucun appel de géolocalisation dans le code ; aucune colonne de position', () => {
  const fichiers = [...sources(path.join(RACINE, 'frontend', 'src'), /\.(ts|tsx)$/), ...sources(path.join(RACINE, 'backend', 'src'), /\.js$/)];
  assert.ok(fichiers.length > 100);
  for (const f of fichiers) {
    assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /navigator\.geolocation|getCurrentPosition|watchPosition/, path.relative(RACINE, f));
  }
  const colonnes = getDb().prepare("SELECT m.name AS t, p.name AS c FROM sqlite_master m, pragma_table_info(m.name) p WHERE m.type = 'table'").all();
  assert.ok(colonnes.length > 100);
  const position = colonnes.filter((x) => /(^|_)(lat|latitude|lng|lon|longitude|gps|position_geo|geoloc)/i.test(x.c));
  assert.deepEqual(position, []);
});

test('RGPD-05 : aucune route ni outil de classement ou de productivité ; aucune somme des heures réelles', () => {
  const interdit = /productivit|classement|rendement|performance|palmares|ranking|leaderboard/i;
  for (const r of collectRoutes(srv.app)) assert.doesNotMatch(r.path, interdit, r.path);
  for (const t of TOOLS) assert.doesNotMatch(t.name, interdit, t.name);
  for (const f of sources(path.join(RACINE, 'backend', 'src'), /\.js$/)) {
    const s = fs.readFileSync(f, 'utf8');
    assert.doesNotMatch(s, /(SUM|AVG|TOTAL)\s*\([^)]*(debut_reel|fin_reelle|tache_pauses)/i, path.relative(RACINE, f));
  }
});

test('RGPD-05 : la liste des interventions et le planning ne rendent aucun temps travaillé additionné par personne', async () => {
  const resp = await person(srv.base, admin, 'resp.rgpd@exemple.test', ea.id, [[ea.id, 'responsable']]);
  const liste = await resp.get('/api/taches?vue=toutes');
  assert.equal(liste.status, 200);
  assert.equal('totaux' in liste.body.meta, false);
  const jour = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date());
  const planning = await resp.get(`/api/planning?du=${jour}&au=${jour}`);
  assert.equal(planning.status, 200, JSON.stringify(planning.body));
  const texte = JSON.stringify(planning.body.data);
  assert.doesNotMatch(texte, /duree_travail|debut_reel|fin_reelle|heures_realisees/, 'le planning montre la charge prévue, jamais le temps réel');
});
