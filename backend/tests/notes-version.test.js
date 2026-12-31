/**
 * Notes de version à la première connexion après une mise à jour (standard v3.2, sections 13.1 et 17.8 ; écart E-07).
 * Compte existant : note rendue par le profil jusqu'au « lu » ; compte nouveau : aucune note en cours (décision du
 * 22/10/2026) ; lignes filtrées selon le public ; toutes les notes relisibles ; FR et NL ; MCP.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { startServer, setup, person, client, INSTALL } = require('./helpers');
const { getDb } = require('../src/database');
const { VERSION } = require('../src/config');
const notes = require('../src/services/notes-version');
/**
 * Notes d'une version précédente : les notes de la 0.14.0, de la 0.15.0, de la 0.16.0, de la 0.16.1, de la 0.17.0, de la 0.18.0 et de la 0.19.0, plus récentes, sont éprouvées
 * par leurs propres tests (fin du fichier).
 */
const avant014 = (n) => !['0.14.0', '0.15.0', '0.16.0', '0.16.1', '0.17.0', '0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version);

let srv;
let admin;
let ea;
let agent;
let resp;
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
// Note la plus récente qui a une ligne pour tout le monde : la plus récente que lit un demandeur (la 0.4.1 n'en a pas).
const CATALOGUE = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config', 'notes-version.json'), 'utf8')).notes;
const DERNIERE_TOUS_TOUTES = CATALOGUE.find((n) => n.lignes.some((l) => l.public === 'tous')).version;
const DERNIERE_TOUS = CATALOGUE.filter(avant014).find((n) => n.lignes.some((l) => l.public === 'tous')).version;
const relogin = async (email, password) => {
  const c = client(srv.base);
  const r = await c.post('/api/auth/login', { email, password });
  return { c, user: r.body.data.user };
};

before(async () => {
  srv = await startServer();
  ({ admin, ea } = await setup(srv.base));
  agent = await person(srv.base, admin, 'n.agent@exemple.test', ea.id);
  resp = await person(srv.base, admin, 'n.resp@exemple.test', ea.id, [[ea.id, 'responsable']]);
});
after(() => srv.stop());

test('catalogue des notes : version installée en tête, lignes FR et NL non vides, publics connus', () => {
  const brut = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config', 'notes-version.json'), 'utf8')).notes;
  assert.equal(brut[0].version, VERSION, 'la note de la version installée existe');
  const perms = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config', 'roles.json'), 'utf8')).roles.flatMap((r) => r.permissions));
  for (const n of brut) {
    assert.ok(n.lignes.length >= 1 && n.lignes.length <= 5, `${n.version} : une à cinq lignes`);
    for (const l of n.lignes) {
      assert.ok(l.fr.trim() && l.nl.trim(), n.version);
      assert.ok(l.public === 'tous' || l.public === 'admin' || perms.has(l.public), `${n.version} : public ${l.public}`);
    }
  }
  assert.ok(notes.comparer('0.10.0', '0.9.1') > 0);
  assert.equal(notes.comparer('0.3.0', '0.3.0'), 0);
});

test('compte nouveau : aucune note de la version en cours à sa première connexion', async () => {
  const me = (await agent.get('/api/auth/me')).body.data;
  assert.deepEqual(me.nouveautes, []);
  assert.equal(getDb().prepare('SELECT version_vue FROM users WHERE id = ?').get(agent.id).version_vue, VERSION);
});

test('compte qui a connu la 0.3.0 : notes de la 0.7.0, de la 0.5.2, de la 0.5.1, de la 0.5.0, de la 0.4.0 et de la 0.3.1, la plus récente en tête', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.3.0' WHERE id = ?").run(agent.id);
  const a = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(a.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0', '0.7.5', '0.7.1', '0.7.0', '0.5.2', '0.5.1', '0.5.0', '0.4.0', '0.3.1']);
  assert.match(a[12].lignes[0].fr, /Android/);
  await agent.put('/api/auth/nouveautes', {});
});

test('note de la 0.4.0 : le demandeur lit la ligne sur les délais ; le responsable, en plus, catégories et délais', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.3.1' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const a = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(a.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0', '0.7.5', '0.7.1', '0.7.0', '0.5.2', '0.5.1', '0.5.0', '0.4.0']);
  assert.equal(a[11].lignes.length, 1);
  assert.match(a[11].lignes[0].fr, /délai/);
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  const r040 = r.find((n) => n.version === '0.4.0');
  assert.equal(r040.lignes.length, 3);
  assert.ok(r040.lignes.some((l) => /Catégories et délais/.test(l.fr) && /Categorieën en termijnen/.test(l.nl)));
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.4.1 : rien pour le demandeur ; mention et simulateur pour le responsable ; journal pour l’administrateur', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.4.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  getDb().prepare("UPDATE users SET version_vue = '0.4.0' WHERE email = ?").run(INSTALL.email);
  assert.deepEqual((await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014).map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0', '0.7.5', '0.7.1', '0.7.0', '0.5.2', '0.5.1', '0.5.0'], 'aucune ligne de la 0.4.1 pour le demandeur');
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(r.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.1', '0.9.0', '0.8.0', '0.7.5', '0.7.1', '0.7.0', '0.5.2', '0.5.1', '0.5.0', '0.4.1']);
  assert.equal(r[12].lignes.length, 2);
  assert.ok(r[12].lignes.some((l) => /Valeur livrée/.test(l.fr) && /Geleverde waarde/.test(l.nl)));
  assert.ok(r[12].lignes.some((l) => /simulateur/.test(l.fr) && /Android/.test(l.fr)));
  const a = (await admin.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.ok(a.find((n) => n.version === '0.4.1').lignes.some((l) => /journal d'audit/.test(l.fr) && /oude en de nieuwe waarde/.test(l.nl)));
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
  await admin.put('/api/auth/nouveautes', {});
});

test('note de la 0.5.0 : dépôt et suivi pour tous ; demandes de l’entité et numérotation pour le responsable', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.4.1' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const a = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(a.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0', '0.7.5', '0.7.1', '0.7.0', '0.5.2', '0.5.1', '0.5.0']);
  assert.equal(a[10].lignes.length, 3, 'demandeur : lignes « tous »');
  assert.ok(a[10].lignes.some((l) => /Nouvelle demande/.test(l.fr) && /Nieuwe aanvraag/.test(l.nl)));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(r[11].lignes.length, 5, 'responsable : plus les demandes de l’entité et la numérotation');
  assert.ok(r[11].lignes.some((l) => /numérotation/.test(l.fr) && /nummering/.test(l.nl)));
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('compte qui a connu la version précédente : la note s’affiche, filtrée selon son public, jusqu’au « lu »', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.2.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const a = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(a[0].version, DERNIERE_TOUS, 'la plus récente qui le concerne en tête');
  assert.ok(a.every((n) => notes.comparer(n.version, '0.2.0') > 0 && notes.comparer(n.version, VERSION) <= 0), 'notes après la dernière lue, jusqu’à la version installée');
  const n030 = (l) => l.find((n) => n.version === '0.3.0');
  assert.equal(n030(a).lignes.length, 2, 'demandeur : lignes « tous » seulement');
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(n030(r).lignes.length, 3, 'responsable : plus la ligne de ses réglages');
  assert.ok(n030(r).lignes.some((l) => /Réglages de l'entité/.test(l.fr) && /Instellingen van de entiteit/.test(l.nl)));
  const lu = await agent.put('/api/auth/nouveautes', {});
  assert.equal(lu.status, 200);
  assert.deepEqual(lu.body.data.nouveautes.filter(avant014), []);
  assert.deepEqual((await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014), [], 'une seule fois');
  assert.ok(getDb().prepare("SELECT 1 FROM audit_log WHERE action = 'nouveautes.lues' AND user_id = ?").get(agent.id));
  const n = getDb().prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'nouveautes.lues'").get().n;
  await agent.put('/api/auth/nouveautes', {});
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'nouveautes.lues'").get().n, n, 'déjà lu : rien de plus');
});

test('la note est aussi rendue à la connexion, et l’administrateur voit ses lignes', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.2.0' WHERE email = ?").run(INSTALL.email);
  const { user } = await relogin(INSTALL.email, INSTALL.password);
  const lignes = user.nouveautes.flatMap((n) => n.lignes);
  assert.ok(lignes.some((l) => /Paramètres/.test(l.fr)));
  assert.ok(!lignes.some((l) => /Réglages de l'entité/.test(l.fr)), 'sans rôle de responsable : pas la ligne du responsable');
});

test('compte sans version notée : aucune note (jamais d’erreur)', async () => {
  getDb().prepare('UPDATE users SET version_vue = NULL WHERE id = ?').run(resp.id);
  assert.deepEqual((await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014), []);
});

test('toutes les notes relisibles, de la plus récente à la plus ancienne ; une version inconnue : 404', async () => {
  const l = (await agent.get('/api/notes-version')).body.data;
  assert.equal(l[0].version, DERNIERE_TOUS_TOUTES);
  // Depuis la 0.7.2 (note réservée à l'administrateur), seul l'administrateur lit à coup sûr la note de la version installée.
  assert.equal((await admin.get('/api/notes-version')).body.data[0].version, VERSION, 'l’administrateur lit la note de la version installée');
  assert.ok(l.length >= 3);
  assert.ok(l.every((n) => n.lignes.every((x) => x.fr && x.nl && !('public' in x))));
  assert.equal((await agent.get('/api/notes-version/0.1.0')).status, 200);
  assert.equal((await agent.get('/api/notes-version/9.9.9')).status, 404);
  assert.equal((await agent.get('/api/notes-version/abc')).status, 400);
});

test('notes par MCP : lecture et « lu »', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.2.0' WHERE id = ?").run(agent.id);
  assert.equal((await tool(agent, 'list_notes_version')).data.rows[0].version, DERNIERE_TOUS_TOUTES);
  assert.equal((await tool(agent, 'get_note_version', { version: '0.2.0' })).data.version, '0.2.0');
  const p = await tool(agent, 'marquer_nouveautes_lues');
  assert.deepEqual(p.data.nouveautes, []);
  assert.equal(getDb().prepare("SELECT channel FROM audit_log WHERE action = 'nouveautes.lues' ORDER BY id DESC").get().channel, 'mcp');
});

test('note de la 0.5.1 : liste des bâtiments refermable et message sous un champ obligatoire, pour tous, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.5.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const a = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(a.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0', '0.7.5', '0.7.1', '0.7.0', '0.5.2', '0.5.1']);
  assert.equal(a[9].lignes.length, 2);
  assert.ok(a[9].lignes.some((l) => /Masquer la liste/.test(l.fr) && /Lijst verbergen/.test(l.nl)));
  assert.ok(a[9].lignes.some((l) => /Ce champ est obligatoire/.test(l.fr) && /Dit veld is verplicht/.test(l.nl)));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(r.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.1', '0.9.0', '0.8.0', '0.7.5', '0.7.1', '0.7.0', '0.5.2', '0.5.1']);
  assert.equal(r[10].lignes.length, 2, 'aucune ligne réservée au responsable');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.5.2 : téléphone sans agrandissement au toucher d’un champ et message de l’adresse e-mail, pour tous, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.5.1' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const a = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(a.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0', '0.7.5', '0.7.1', '0.7.0', '0.5.2']);
  assert.equal(a[8].lignes.length, 2);
  assert.ok(a[8].lignes.some((l) => /deux doigts/.test(l.fr) && /twee vingers/.test(l.nl)));
  assert.ok(a[8].lignes.some((l) => /Adresse e-mail non valide/.test(l.fr) && /Ongeldig e-mailadres/.test(l.nl)));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(r.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.1', '0.9.0', '0.8.0', '0.7.5', '0.7.1', '0.7.0', '0.5.2']);
  assert.equal(r[9].lignes.length, 2, 'aucune ligne réservée au responsable');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.7.0 : formulaire complet pour tous ; fiche pour le service technique, questions et mentions pour le responsable, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.5.2' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const a = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(a.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0', '0.7.5', '0.7.1', '0.7.0']);
  assert.equal(a[7].lignes.length, 3, 'trois lignes pour tous, aucune réservée');
  for (const [fr, nl] of [[/Moi aussi/, /Ik ook/], [/Danger/, /Gevaar/], [/Pour quelqu'un d'autre/, /Voor iemand anders/], [/Reprendre/, /Verdergaan/], [/En savoir plus/, /Meer weten/]]) {
    assert.ok(a[7].lignes.some((l) => fr.test(l.fr) && nl.test(l.nl)), String(fr));
  }
  for (const l of a[7].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP/, 'sans jargon');
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(r[8].lignes.length, 5, 'le responsable lit aussi les lignes du service technique, des questions et des mentions');
  assert.ok(r[8].lignes.some((l) => /Catégories et délais/.test(l.fr) && /Categorieën en termijnen/.test(l.nl)));
  assert.ok(r[8].lignes.some((l) => /Protection des données/.test(l.fr) && /Gegevensbescherming/.test(l.nl)));
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.7.1 : brouillon gardé avec le lieu proposé pour tous ; texte livré de la mention pour le responsable, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.7.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const a = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(a.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0', '0.7.5', '0.7.1']);
  assert.equal(a[6].lignes.length, 1, 'une ligne pour tous');
  assert.ok(/Brouillon enregistré/.test(a[6].lignes[0].fr) && /Ontwerp bewaard/.test(a[6].lignes[0].nl));
  assert.doesNotMatch(`${a[6].lignes[0].fr} ${a[6].lignes[0].nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP/, 'sans jargon');
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(r[7].lignes.length, 2);
  assert.ok(r[7].lignes.some((l) => /Responsable du traitement/.test(l.fr) && /Verwerkingsverantwoordelijke/.test(l.nl)));
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.7.2 : une ligne pour l’administrateur seulement ; rien de plus pour le demandeur ni pour le responsable, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.7.1' WHERE id IN (?, ?)").run(agent.id, resp.id);
  getDb().prepare("UPDATE users SET version_vue = '0.7.1' WHERE email = ?").run(INSTALL.email);
  assert.deepEqual((await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014).map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0', '0.7.5'], '0.9.0, 0.8.0 et 0.7.5 pour le demandeur');
  assert.deepEqual((await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014).map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.1', '0.9.0', '0.8.0', '0.7.5'], '0.9.1, 0.9.0, 0.8.0 et 0.7.5 pour le responsable');
  const a = (await admin.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(a.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.10.0', '0.9.1', '0.9.0', '0.8.0', '0.7.5', '0.7.4', '0.7.3', '0.7.2']);
  assert.equal(a[10].lignes.length, 1);
  assert.ok(/EUPL-1\.2/.test(a[10].lignes[0].fr) && /EUPL-1\.2/.test(a[10].lignes[0].nl));
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
  await admin.put('/api/auth/nouveautes', {});
});

test('note de la 0.7.3 : une ligne pour l’administrateur seulement (correctif de sécurité) ; rien de plus pour le demandeur ni pour le responsable, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.7.2' WHERE id IN (?, ?)").run(agent.id, resp.id);
  getDb().prepare("UPDATE users SET version_vue = '0.7.2' WHERE email = ?").run(INSTALL.email);
  assert.deepEqual((await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014).map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0', '0.7.5'], '0.9.0, 0.8.0 et 0.7.5 pour le demandeur');
  assert.deepEqual((await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014).map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.1', '0.9.0', '0.8.0', '0.7.5'], '0.9.1, 0.9.0, 0.8.0 et 0.7.5 pour le responsable');
  const a = (await admin.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(a.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.10.0', '0.9.1', '0.9.0', '0.8.0', '0.7.5', '0.7.4', '0.7.3']);
  assert.equal(a[9].lignes.length, 1);
  assert.ok(/sécurité/.test(a[9].lignes[0].fr) && /Beveiligingscorrectie/.test(a[9].lignes[0].nl));
  for (const l of a[9].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|body-parser|npm/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
  await admin.put('/api/auth/nouveautes', {});
});

test('note de la 0.7.4 : une ligne pour l’administrateur seulement (noms dans le journal d’audit) ; rien de plus pour le demandeur ni pour le responsable, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.7.3' WHERE id IN (?, ?)").run(agent.id, resp.id);
  getDb().prepare("UPDATE users SET version_vue = '0.7.3' WHERE email = ?").run(INSTALL.email);
  assert.deepEqual((await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014).map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0', '0.7.5'], '0.9.0, 0.8.0 et 0.7.5 pour le demandeur');
  assert.deepEqual((await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014).map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.1', '0.9.0', '0.8.0', '0.7.5'], '0.9.1, 0.9.0, 0.8.0 et 0.7.5 pour le responsable');
  const a = (await admin.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(a.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.10.0', '0.9.1', '0.9.0', '0.8.0', '0.7.5', '0.7.4']);
  assert.equal(a[8].lignes.length, 1);
  assert.ok(/journal d'audit/.test(a[8].lignes[0].fr) && /auditlogboek/.test(a[8].lignes[0].nl));
  for (const l of a[8].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|lieu_id|categorie_id/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
  await admin.put('/api/auth/nouveautes', {});
});

test('note de la 0.7.5 : deux lignes pour tous (lieux récents, connexion), une de plus pour l’administrateur (journal), en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.7.4' WHERE id IN (?, ?)").run(agent.id, resp.id);
  getDb().prepare("UPDATE users SET version_vue = '0.7.4' WHERE email = ?").run(INSTALL.email);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(g.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0', '0.7.5']);
  assert.equal(g[5].lignes.length, 2);
  assert.ok(g[5].lignes.some((l) => /Vos lieux récents/.test(l.fr) && /Uw recente plaatsen/.test(l.nl)));
  assert.ok(g[5].lignes.some((l) => /Identifiants incorrects/.test(l.fr) && /Ongeldige aanmeldgegevens/.test(l.nl)));
  assert.equal((await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014)[5].lignes.length, 2);
  const a = (await admin.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(a.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.10.0', '0.9.1', '0.9.0', '0.8.0', '0.7.5']);
  assert.equal(a[7].lignes.length, 3);
  assert.ok(a[7].lignes.some((l) => /« Oui » ou « Non »/.test(l.fr) && /« Ja » of « Nee »/.test(l.nl)));
  for (const l of a[7].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|lieux_recents/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
  await admin.put('/api/auth/nouveautes', {});
});

test('note de la 0.8.0 : une ligne pour tous (photos), une de plus pour le responsable (réglages des pièces jointes), en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.7.5' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(g.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0', '0.8.0']);
  assert.equal(g[4].lignes.length, 1);
  assert.ok(/Ajouter une photo ou un document/.test(g[4].lignes[0].fr) && /Foto of document toevoegen/.test(g[4].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(r[5].lignes.length, 2);
  assert.ok(r[5].lignes.some((l) => /Pièces jointes des demandes/.test(l.fr) && /Bijlagen bij aanvragen/.test(l.nl)));
  for (const l of r[5].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|multer|pieces\./, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.9.0 : une ligne pour tous (prise en charge), deux pour le service technique, une pour le responsable, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.8.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(g.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.0']);
  assert.equal(g[3].lignes.length, 1);
  assert.ok(/Prise en charge/.test(g[3].lignes[0].fr) && /In behandeling/.test(g[3].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(r[4].lignes.length, 4, 'responsable : tous, service technique (2), réglages');
  assert.ok(r[4].lignes.some((l) => /Tableau de bord/.test(l.fr) && /Dashboard/.test(l.nl)));
  assert.ok(r[4].lignes.some((l) => /Qualifier/.test(l.fr) && /Kwalificeren/.test(l.nl)));
  for (const l of r[4].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|GES-|PRI-/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.9.1 : rien pour le demandeur ; compteurs pour le service technique ; libellé de l’état du journal pour l’administrateur, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.9.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  getDb().prepare("UPDATE users SET version_vue = '0.9.0' WHERE email = ?").run(INSTALL.email);
  assert.deepEqual((await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014).map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0'], 'aucune ligne de la 0.9.1 pour le demandeur');
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(r.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.9.1']);
  assert.equal(r[3].lignes.length, 1);
  assert.ok(/compteurs du tableau de bord/.test(r[3].lignes[0].fr) && /tellers van het dashboard/.test(r[3].lignes[0].nl));
  const a = (await admin.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  const n091 = a.find((n) => n.version === '0.9.1');
  assert.ok(n091.lignes.some((l) => /journal d'audit/.test(l.fr) && /À qualifier/.test(l.fr) && /Te kwalificeren/.test(l.nl)));
  for (const l of [...r[3].lignes, ...n091.lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|a_qualifier|qualifiee/, 'sans jargon ni code');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
  await admin.put('/api/auth/nouveautes', {});
});

test('note de la 0.10.0 : deux lignes pour l’administrateur seulement (connexion Microsoft, accès de secours) ; rien pour le demandeur ni pour le responsable, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.9.1' WHERE id IN (?, ?)").run(agent.id, resp.id);
  getDb().prepare("UPDATE users SET version_vue = '0.9.1' WHERE email = ?").run(INSTALL.email);
  assert.deepEqual((await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014).map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0'], 'rien de la 0.10.0 pour le demandeur');
  assert.deepEqual((await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014).map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0'], 'rien de la 0.10.0 pour le responsable');
  const a = (await admin.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(a.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0', '0.10.0']);
  assert.equal(a[3].lignes.length, 2);
  assert.ok(/Connexion Microsoft/.test(a[3].lignes[0].fr) && /Portal/.test(a[3].lignes[0].fr) && /Microsoft-aanmelding/.test(a[3].lignes[0].nl));
  assert.ok(/Accès de secours/.test(a[3].lignes[1].fr) && /Noodtoegang/.test(a[3].lignes[1].nl));
  for (const l of a[3].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|OpenID|OIDC|sso_optional|oid\b|Entra/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
  await admin.put('/api/auth/nouveautes', {});
});

test('note de la 0.11.0 : « Signaler » et nouveautés pour tous ; questions de l’entité pour le service technique ; files, délais et connexion pour l’administrateur, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.10.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  getDb().prepare("UPDATE users SET version_vue = '0.10.0' WHERE email = ?").run(INSTALL.email);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(g.map((n) => n.version), ['0.13.0', '0.12.0', '0.11.0']);
  assert.equal(g[2].lignes.length, 2, 'demandeur : les deux lignes pour tous');
  assert.ok(/« Signaler »/.test(g[2].lignes[0].fr) && /« Melden »/.test(g[2].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(r[2].lignes.length, 3, 'responsable : tous, plus les questions de son entité');
  assert.ok(r[2].lignes.some((l) => /questions des agents de votre entité/.test(l.fr) && /vragen van de medewerkers van uw entiteit/.test(l.nl)));
  const a = (await admin.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(a[2].lignes.length, 4, 'administrateur : tous, files et délais, connexion Microsoft');
  assert.ok(a[2].lignes.some((l) => /onglet « Tickets »/.test(l.fr) && /tabblad « Tickets »/.test(l.nl)));
  assert.ok(a[2].lignes.some((l) => /ID d'un secret/.test(l.fr)));
  for (const l of [...r[2].lignes, ...a[2].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|TCK|ITIL|business|SECRET_IS_ID|AADSTS/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
  await admin.put('/api/auth/nouveautes', {});
});

test('note de la 0.12.0 : aide par écran pour tous ; FAQ de l’entité pour le service technique ; réglages, journal et FAQ commune pour l’administrateur, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.11.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  getDb().prepare("UPDATE users SET version_vue = '0.11.0' WHERE email = ?").run(INSTALL.email);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(g.map((n) => n.version), ['0.13.0', '0.12.0']);
  assert.equal(g[1].lignes.length, 2, 'demandeur : les deux lignes pour tous');
  assert.ok(/« Aide »/.test(g[1].lignes[0].fr) && /« Help »/.test(g[1].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(r[1].lignes.length, 3, 'responsable : tous, plus la FAQ de son entité');
  assert.ok(r[1].lignes.some((l) => /Ajouter à la FAQ/.test(l.fr) && /Toevoegen aan de FAQ/.test(l.nl)));
  const a = (await admin.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(a[1].lignes.length, 4, 'administrateur : tous, réglages et journal, FAQ commune');
  for (const l of [...r[1].lignes, ...a[1].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|TCK|topic|HelpTopic|VALIDATION|tooltip/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
  await admin.put('/api/auth/nouveautes', {});
});

test('note de la 0.13.0 : téléphone et aide pour tous ; photo de l’endroit et « Sans photo » pour le service technique ; journal pour l’administrateur, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.12.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  getDb().prepare("UPDATE users SET version_vue = '0.12.0' WHERE email = ?").run(INSTALL.email);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.deepEqual(g.map((n) => n.version), ['0.13.0']);
  assert.equal(g[0].lignes.length, 2, 'demandeur : les deux lignes pour tous');
  assert.ok(/téléphone/.test(g[0].lignes[0].fr) && /telefoon/.test(g[0].lignes[0].nl));
  assert.ok(/iPhone comme Android/.test(g[0].lignes[0].fr) && /iPhone zoals Android/.test(g[0].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(r[0].lignes.length, 3, 'responsable : tous, plus la photo de l’endroit et « Sans photo »');
  assert.ok(r[0].lignes.some((l) => /photo de l'endroit/.test(l.fr) && /« Zonder foto »/.test(l.nl)));
  const a = (await admin.get('/api/auth/me')).body.data.nouveautes.filter(avant014);
  assert.equal(a[0].lignes.length, 3, 'administrateur : tous, plus le journal');
  assert.ok(a[0].lignes.some((l) => /Journal d'audit/.test(l.fr) && /Auditlogboek/.test(l.nl)));
  for (const l of [...r[0].lignes, ...a[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|TCK|has_photo|photo_lieu|motif_donne|MIME|JPEG/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
  await admin.put('/api/auth/nouveautes', {});
});

test('note de la 0.14.0 : suivi, avis et réouverture pour tous ; passages pour le service technique ; compteurs ; réglages pour le responsable, en FR et en NL', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.13.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.15.0', '0.16.0', '0.16.1', '0.17.0', '0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.14.0']);
  assert.equal(g[0].lignes.length, 2, 'demandeur : les deux lignes pour tous');
  assert.ok(/compléter/.test(g[0].lignes[0].fr) && /aanvullen/.test(g[0].lignes[0].nl));
  assert.ok(/rouvrez/.test(g[0].lignes[1].fr) && /heropen/.test(g[0].lignes[1].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.15.0', '0.16.0', '0.16.1', '0.17.0', '0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.equal(r[0].lignes.length, 5, 'responsable : tous, passages, compteurs et réglages');
  assert.ok(r[0].lignes.some((l) => /suspend le délai/.test(l.fr) && /schort de termijn op/.test(l.nl)));
  assert.ok(r[0].lignes.some((l) => /États des demandes/.test(l.fr)));
  for (const l of r[0].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|transition|codes_liste/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.15.0 : messages et suivi pour tous ; réponse, note interne et compteurs pour le service ; modèles pour le responsable', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.14.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.16.0', '0.16.1', '0.17.0', '0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.15.0']);
  assert.equal(g[0].lignes.length, 2, 'demandeur : les deux lignes pour tous');
  assert.ok(/écrivez au service technique/.test(g[0].lignes[0].fr) && /technische dienst/.test(g[0].lignes[0].nl));
  assert.ok(/Ne plus suivre/.test(g[0].lignes[1].fr) && /Niet meer volgen/.test(g[0].lignes[1].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.16.0', '0.16.1', '0.17.0', '0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.equal(r[0].lignes.length, 4, 'responsable : tous, fiche du service et modèles');
  assert.ok(r[0].lignes.some((l) => /note interne/.test(l.fr) && /interne nota/.test(l.nl)));
  assert.ok(r[0].lignes.some((l) => /Modèles de réponse/.test(l.fr) && /Antwoordmodellen/.test(l.nl)));
  for (const l of r[0].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|mention_|non_lus|abonnement/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.16.0 : validation et regroupement pour tous ; chef de service ; service technique ; administrateur', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.15.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  getDb().prepare("UPDATE users SET version_vue = '0.15.0' WHERE user_role = 'admin'").run();
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.16.1', '0.17.0', '0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.16.0']);
  assert.equal(g[0].lignes.length, 2, 'demandeur : les deux lignes pour tous');
  assert.ok(/accord de votre chef de service/.test(g[0].lignes[0].fr) && /diensthoofd/.test(g[0].lignes[0].nl));
  assert.ok(/regrouper/.test(g[0].lignes[1].fr) && /samenvoegen/.test(g[0].lignes[1].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.16.1', '0.17.0', '0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.equal(r[0].lignes.length, 3, 'responsable : tous et service technique (pas de ligne du chef de service)');
  assert.ok(r[0].lignes.some((l) => /Colonnes par état/.test(l.fr) && /Kolommen per status/.test(l.nl)));
  assert.ok(!r[0].lignes.some((l) => /Demandes à valider/.test(l.fr)), 'ligne du chef de service réservée à demandes:valider');
  const a = (await admin.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.16.1', '0.17.0', '0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.ok(a[0].lignes.some((l) => /Services et valideurs/.test(l.fr) && /Diensten en goedkeurders/.test(l.nl)));
  // Chef de service : public « demandes:valider » (rôle « valideur »), lu par le service des notes.
  const v = notes.aLire({ id: agent.id, role: 'agent', roles: ['valideur'] }).filter((n) => !['0.16.1', '0.17.0', '0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.ok(v[0].lignes.some((l) => /Demandes à valider/.test(l.fr) && /Goed te keuren aanvragen/.test(l.nl)));
  for (const l of [...r[0].lignes, ...a[0].lignes, ...v[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|fusionnee|issue_de|valideur_id|en_validation/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.16.1 : danger sans validation pour tous ; pièces jointes pour le chef de service', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.16.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.17.0', '0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.16.1']);
  assert.equal(g[0].lignes.length, 1, 'demandeur : la ligne pour tous');
  assert.ok(/Danger pour les personnes ou les biens/.test(g[0].lignes[0].fr) && /Gevaar voor personen of goederen/.test(g[0].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.17.0', '0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.equal(r[0].lignes.length, 1, 'responsable : pas de ligne du chef de service');
  const v = notes.aLire({ id: agent.id, role: 'agent', roles: ['valideur'] }).filter((n) => !['0.17.0', '0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.equal(v[0].version, '0.16.1');
  assert.ok(v[0].lignes.some((l) => /photos et les documents joints/.test(l.fr) && /foto's en documenten/.test(l.nl)));
  for (const l of v[0].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|valideur|en_validation|danger:/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.17.0 : cloche et choix de l’entité pour tous ; chef de service ; service technique ; administrateur', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.16.1' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.17.0']);
  assert.equal(g[0].lignes.length, 2, 'demandeur : les deux lignes pour tous');
  assert.ok(/cloche/.test(g[0].lignes[0].fr) && /bel/.test(g[0].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.equal(r[0].lignes.length, 3, 'responsable : tous et service technique');
  assert.ok(r[0].lignes.some((l) => /Service technique : la cloche/.test(l.fr)));
  const v = notes.aLire({ id: agent.id, role: 'agent', roles: ['valideur'] }).filter((n) => !['0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.ok(v[0].lignes.some((l) => /Chef de service : la cloche/.test(l.fr) && /Diensthoofd: de bel/.test(l.nl)));
  const adminId = getDb().prepare("SELECT id FROM users WHERE user_role = 'admin' ORDER BY id LIMIT 1").get().id;
  getDb().prepare("UPDATE users SET version_vue = '0.16.1' WHERE id = ?").run(adminId);
  const a = notes.aLire({ id: adminId, role: 'admin', roles: [] }).filter((n) => !['0.18.0', '0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.ok(a[0].lignes.some((l) => /onglet « Courriel »/.test(l.fr)));
  for (const n of [g[0], r[0], v[0], a[0]]) for (const l of n.lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|SMTP|valideur|notification\./, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.18.0 : recherche, assistant, visite guidée et exports, pour tous', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.17.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.18.0']);
  assert.equal(g[0].lignes.length, 4, 'demandeur : les quatre lignes pour tous');
  assert.ok(/loupe/.test(g[0].lignes[0].fr) && /vergrootglas/.test(g[0].lignes[0].nl));
  assert.ok(g[0].lignes.some((l) => /où en est ma demande/.test(l.fr) && /waar staat mijn aanvraag/.test(l.nl)));
  assert.ok(g[0].lignes.some((l) => /visite guidée/.test(l.fr) && /rondleiding/.test(l.nl)));
  assert.ok(g[0].lignes.some((l) => /Exporter/.test(l.fr) && /Exporteren/.test(l.nl)));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.19.0', '0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.equal(r[0].lignes.length, 4, 'responsable : les mêmes lignes');
  for (const l of g[0].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|localStorage|\bAPI\b/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.19.0 : visite et export pour tous ; équipes, prestataires et corps de métier selon le rôle', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.18.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.19.0']);
  assert.equal(g[0].lignes.length, 1, 'demandeur : la ligne pour tous');
  assert.ok(/visite guidée/.test(g[0].lignes[0].fr) && /rondleiding/.test(g[0].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.20.0', '0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.equal(r[0].lignes.length, 4, 'responsable : équipes, prestataires et qualification en plus');
  assert.ok(r[0].lignes.some((l) => /Équipes et prestataires/.test(l.fr) && /Ploegen en aannemers/.test(l.nl)));
  assert.ok(r[0].lignes.some((l) => /corps de métier/.test(l.fr) && /vakgebied/.test(l.nl)));
  for (const l of r[0].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|BCE|modulo/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.20.0 : visite et date prévue pour tous ; tâches, affectation et filtres pour le service technique', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.19.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.20.0']);
  assert.equal(g[0].lignes.length, 1, 'demandeur : la ligne pour tous');
  assert.ok(/menu/.test(g[0].lignes[0].fr) && /jour où l'ouvrier viendra/.test(g[0].lignes[0].fr) && /arbeider komt/.test(g[0].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.21.0', '0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.equal(r[0].lignes.length, 4, 'service technique : tâches, affectation et filtres en plus');
  assert.ok(r[0].lignes.some((l) => /tâches/.test(l.fr) && /taken/.test(l.nl)));
  assert.ok(r[0].lignes.some((l) => /Planifiée/.test(l.fr) && /Gepland/.test(l.nl)));
  assert.ok(r[0].lignes.some((l) => /« Équipe » et « Ouvrier »/.test(l.fr) && /« Ploeg » en « Arbeider »/.test(l.nl)));
  for (const l of [...g[0].lignes, ...r[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.21.0 : date déplacée pour tous ; planning, absences et heures des tâches selon le rôle', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.20.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.21.0']);
  assert.equal(g[0].lignes.length, 1, 'demandeur : la ligne pour tous');
  assert.ok(/nouvelle date/.test(g[0].lignes[0].fr) && /nieuwe datum/.test(g[0].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.21.1', '0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.equal(r[0].lignes.length, 4, 'service technique : planning, absences et heures en plus');
  assert.ok(r[0].lignes.some((l) => /Planning/.test(l.fr) && /Planning/.test(l.nl)));
  assert.ok(r[0].lignes.some((l) => /absences/.test(l.fr) && /afwezigheden/.test(l.nl)));
  assert.ok(r[0].lignes.some((l) => /heure de début/.test(l.fr) && /begin- en einduur/.test(l.nl)));
  for (const l of [...g[0].lignes, ...r[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.21.1 : heures de « Terminer la tâche » pour le service technique seulement', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.21.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  assert.deepEqual((await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version)), [], 'rien pour le demandeur');
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.21.2', '0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(r.map((n) => n.version), ['0.21.1']);
  assert.equal(r[0].lignes.length, 1);
  assert.ok(/Terminer la tâche/.test(r[0].lignes[0].fr) && /De taak beëindigen/.test(r[0].lignes[0].nl));
  assert.doesNotMatch(`${r[0].lignes[0].fr} ${r[0].lignes[0].nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-/, 'sans jargon');
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.21.2 : calendrier par l’icône pour tous ; « Terminer la tâche » pour le service technique', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.21.1' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.21.2']);
  assert.equal(g[0].lignes.length, 1, 'demandeur : la ligne pour tous');
  assert.ok(/icône/.test(g[0].lignes[0].fr) && /pictogram/.test(g[0].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.21.3', '0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(r.map((n) => n.version), ['0.21.2']);
  assert.equal(r[0].lignes.length, 2, 'service technique : « Terminer la tâche » en plus');
  assert.ok(r[0].lignes.some((l) => /Terminer la tâche/.test(l.fr) && /De taak beëindigen/.test(l.nl)));
  for (const l of [...g[0].lignes, ...r[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.21.3 : date non retenue et icône à gauche pour tous ; arrivée des demandes et fin des tâches pour le service technique', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.21.2' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.21.3']);
  assert.equal(g[0].lignes.length, 1, 'demandeur : la ligne pour tous');
  assert.ok(/non retenue|n'a pas retenue/.test(g[0].lignes[0].fr) && /links/.test(g[0].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.21.4', '0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(r.map((n) => n.version), ['0.21.3']);
  assert.equal(r[0].lignes.length, 3, 'service technique : arrivée des demandes et fin des tâches en plus');
  assert.ok(r[0].lignes.some((l) => /priorité absolue/.test(l.fr) && /absolute voorrang/.test(l.nl)));
  for (const l of [...g[0].lignes, ...r[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.21.4 : date refusée signalée à la sortie du champ, pour tous ; note de la 0.21.2 corrigée (icône à gauche)', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.21.3' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.21.4']);
  assert.equal(g[0].lignes.length, 1, 'demandeur : la ligne pour tous');
  assert.ok(/quittez le champ/.test(g[0].lignes[0].fr) && /veld verlaat/.test(g[0].lignes[0].nl));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.21.5', '0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(r.map((n) => n.version), ['0.21.4']);
  assert.equal(r[0].lignes.length, 1, 'service technique : la même ligne, rien de plus');
  for (const l of [...g[0].lignes, ...r[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-/, 'sans jargon');
  // R1 (recette 0.21.3) : la note de la 0.21.2 ne dit plus « à droite » ni « rechts »
  const brut = JSON.parse(fs.readFileSync(path.join(__dirname, '../config/notes-version.json'), 'utf8')).notes.find((n) => n.version === '0.21.2');
  assert.doesNotMatch(brut.lignes[0].fr, /à droite/);
  assert.doesNotMatch(brut.lignes[0].nl, /rechts van/);
  assert.match(brut.lignes[0].fr, /à gauche depuis la 0\.21\.3/);
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.21.5 : lieu à confirmer, demandes proches et dernière activité, en-tête sur tablette, pour tous', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.21.4' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.21.5']);
  assert.equal(g[0].lignes.length, 3, 'demandeur : les trois lignes pour tous');
  assert.ok(g[0].lignes.some((l) => /Oui, c'est ici/.test(l.fr) && /Ja, het is hier/.test(l.nl)));
  assert.ok(g[0].lignes.some((l) => /dernière activité/.test(l.fr) && /laatste activiteit/.test(l.nl)));
  const r = (await resp.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.22.0', '0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(r.map((n) => n.version), ['0.21.5']);
  assert.equal(r[0].lignes.length, 3, 'service technique : les mêmes lignes, rien de plus');
  for (const l of [...g[0].lignes, ...r[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-/, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
  await resp.put('/api/auth/nouveautes', {});
});

test('note de la 0.22.0 : avis, téléphone et documents pour tous ; ma journée pour l’ouvrier ; heures et photos pour le service ; documents pour le responsable', async () => {
  const ouvrier = await person(srv.base, admin, 'n.ouvrier@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  getDb().prepare("UPDATE users SET version_vue = '0.21.5' WHERE id IN (?, ?, ?)").run(agent.id, resp.id, ouvrier.id);
  const lire = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.22.1', '0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  const g = await lire(agent);
  assert.deepEqual(g.map((n) => n.version), ['0.22.0']);
  assert.equal(g[0].lignes.length, 2, 'demandeur : les deux lignes pour tous');
  assert.ok(g[0].lignes.some((l) => /Mon téléphone/.test(l.fr) && /Mijn telefoon/.test(l.nl)));
  assert.ok(g[0].lignes.some((l) => /Documents de référence/.test(l.fr) && /Referentiedocumenten/.test(l.nl)));
  const o = await lire(ouvrier);
  assert.equal(o[0].lignes.length, 3, 'ouvrier : en plus, « Ma journée »');
  assert.ok(o[0].lignes.some((l) => /Ma journée/.test(l.fr) && /Mijn dag/.test(l.nl)));
  const r = await lire(resp);
  assert.equal(r[0].lignes.length, 4, 'responsable : en plus, heures et photos, et la gestion des documents');
  assert.ok(r[0].lignes.some((l) => /Accès et clé/.test(l.fr) && /Toegang en sleutel/.test(l.nl)));
  assert.ok(r[0].lignes.some((l) => /choisissez les rôles/.test(l.fr) && /kiest de rollen/.test(l.nl)));
  assert.ok(!r[0].lignes.some((l) => /Ma journée/.test(l.fr)), 'pas « Ma journée » pour le responsable');
  for (const l of [...g[0].lignes, ...o[0].lignes, ...r[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-/, 'sans jargon');
  for (const c of [agent, resp, ouvrier]) await c.put('/api/auth/nouveautes', {});
});

test('note de la 0.22.1 : visite guidée pour tous ; consignes du service pour l’ouvrier et pour le service technique', async () => {
  const ouvrier = await person(srv.base, admin, 'n.ouvrier221@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  getDb().prepare("UPDATE users SET version_vue = '0.22.0' WHERE id IN (?, ?, ?)").run(agent.id, resp.id, ouvrier.id);
  const lire = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.23.0', '0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  const g = await lire(agent);
  assert.deepEqual(g.map((n) => n.version), ['0.22.1']);
  assert.equal(g[0].lignes.length, 1, 'demandeur : la visite guidée seulement');
  assert.match(g[0].lignes[0].fr, /visite guidée/);
  const o = await lire(ouvrier);
  assert.equal(o[0].lignes.length, 2, 'ouvrier : en plus, les consignes du service sur sa fiche');
  assert.ok(o[0].lignes.some((l) => /consignes du service/.test(l.fr) && /instructies van de dienst/.test(l.nl)));
  const r = await lire(resp);
  assert.equal(r[0].lignes.length, 2, 'service technique : en plus, ses consignes vues par l’ouvrier');
  assert.ok(r[0].lignes.some((l) => /écrites à la qualification/.test(l.fr) && /kwalificatie/.test(l.nl)));
  for (const l of [...g[0].lignes, ...o[0].lignes, ...r[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-/, 'sans jargon');
  for (const c of [agent, resp, ouvrier]) await c.put('/api/auth/nouveautes', {});
});

test('note de la 0.23.0 : intervenant et photos « après » pour tous ; fiche d’intervention pour l’ouvrier ; « Répartir » pour le chef ; service et responsable', async () => {
  const ouvrier = await person(srv.base, admin, 'n.ouvrier230@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  const chef = await person(srv.base, admin, 'n.chef230@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  getDb().prepare("UPDATE users SET version_vue = '0.22.1' WHERE id IN (?, ?, ?, ?)").run(agent.id, resp.id, ouvrier.id, chef.id);
  const lire = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.24.0', '0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  const g = await lire(agent);
  assert.deepEqual(g.map((n) => n.version), ['0.23.0']);
  assert.equal(g[0].lignes.length, 1, 'demandeur : la ligne pour tous');
  assert.match(g[0].lignes[0].fr, /qui intervient/);
  const o = await lire(ouvrier);
  assert.equal(o[0].lignes.length, 2, 'ouvrier : en plus, la fiche d’intervention');
  assert.ok(o[0].lignes.some((l) => /compte rendu/.test(l.fr) && /verslag/.test(l.nl)));
  const c = await lire(chef);
  assert.ok(c[0].lignes.some((l) => /Répartir/.test(l.fr) && /Verdelen/.test(l.nl)), 'chef : « Répartir »');
  const r = await lire(resp);
  assert.ok(r[0].lignes.some((l) => /Signature exigée/.test(l.fr) && /Handtekening vereist/.test(l.nl)), 'responsable : réglages');
  assert.ok(r[0].lignes.some((l) => /Sous chaque tâche/.test(l.fr)), 'service : lecture sous les tâches');
  assert.ok(!r[0].lignes.some((l) => /Répartir/.test(l.fr)), 'pas « Répartir » pour le responsable');
  for (const l of [...g[0].lignes, ...o[0].lignes, ...c[0].lignes, ...r[0].lignes]) {
    assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-/, 'sans jargon');
  }
  for (const x of [agent, resp, ouvrier, chef]) await x.put('/api/auth/nouveautes', {});
});

test('note de la 0.24.0 : application installable pour tous ; journée sans réseau pour l’ouvrier ; heures du geste pour le service ; icône pour l’administrateur', async () => {
  const ouvrier = await person(srv.base, admin, 'n.ouvrier240@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  getDb().prepare("UPDATE users SET version_vue = '0.23.0' WHERE id IN (?, ?, ?, ?)").run(agent.id, resp.id, ouvrier.id, admin.id);
  const lire = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.25.0', '0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  const g = await lire(agent);
  assert.deepEqual(g.map((n) => n.version), ['0.24.0']);
  assert.equal(g[0].lignes.length, 1, 'demandeur : la ligne pour tous');
  assert.match(g[0].lignes[0].fr, /écran d'accueil/);
  assert.match(g[0].lignes[0].nl, /startscherm/);
  const o = await lire(ouvrier);
  assert.equal(o[0].lignes.length, 3, 'ouvrier : en plus, la journée sans réseau et les actions à envoyer');
  assert.ok(o[0].lignes.some((l) => /Ma journée/.test(l.fr) && /Mijn dag/.test(l.nl)));
  const r = await lire(resp);
  assert.ok(r[0].lignes.some((l) => /heures/.test(l.fr)), 'service : heures du geste');
  assert.ok(!r[0].lignes.some((l) => /Ma journée/.test(l.fr)), 'pas la journée de l’ouvrier pour le responsable');
  const a = await lire(admin);
  assert.ok(a[0].lignes.some((l) => /icône/i.test(l.fr) && /pictogram/i.test(l.nl)), 'administrateur : icône');
  for (const l of [...g[0].lignes, ...o[0].lignes, ...r[0].lignes, ...a[0].lignes]) {
    assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-|service worker|IndexedDB/i, 'sans jargon');
  }
  for (const x of [agent, resp, ouvrier, admin]) await x.put('/api/auth/nouveautes', {});
});

test('note de la 0.25.0 : dictée et notifications pour tous ; prestataire pour qui traite ; bons pour le service ; gardes pour qui gère ; bon du jour pour l’ouvrier', async () => {
  const ouvrier = await person(srv.base, admin, 'n.ouvrier250@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  getDb().prepare("UPDATE users SET version_vue = '0.24.0' WHERE id IN (?, ?, ?)").run(agent.id, resp.id, ouvrier.id);
  const lire = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.26.0', '0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  const g = await lire(agent);
  assert.deepEqual(g.map((n) => n.version), ['0.25.0']);
  assert.equal(g[0].lignes.length, 2, 'demandeur : dictée et notifications');
  assert.ok(g[0].lignes.some((l) => /dicter/.test(l.fr) && /dicteren/.test(l.nl)));
  assert.ok(g[0].lignes.some((l) => /Mes notifications/.test(l.fr) && /Mijn meldingen/.test(l.nl)));
  const o = await lire(ouvrier);
  assert.equal(o[0].lignes.length, 3, 'ouvrier : en plus, le bon du jour, la garde et l’envoi au retour sur l’application');
  assert.ok(o[0].lignes.some((l) => /Bon du jour/.test(l.fr)));
  assert.ok(!o[0].lignes.some((l) => /prestataire/.test(l.fr)), 'pas le prestataire pour l’ouvrier');
  const r = await lire(resp);
  assert.ok(r[0].lignes.some((l) => /prestataire/.test(l.fr) && /aannemer/.test(l.nl)), 'service : prestataire');
  assert.ok(r[0].lignes.some((l) => /Gardes/.test(l.fr) && /Wachtdiensten/.test(l.nl)), 'responsable : gardes');
  assert.ok(!r[0].lignes.some((l) => /Ma journée/.test(l.fr)), 'pas la journée de l’ouvrier pour le responsable');
  for (const l of [...g[0].lignes, ...o[0].lignes, ...r[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-|PDF\b(?!\))/, 'sans jargon');
  for (const x of [agent, resp, ouvrier]) await x.put('/api/auth/nouveautes', {});
});

test('note de la 0.26.0 : demandes fréquentes et impression pour tous ; actions groupées et tournée pour qui traite ; escalade pour le responsable ; réglages pour qui les gère', async () => {
  getDb().prepare("UPDATE users SET version_vue = '0.25.0' WHERE id IN (?, ?)").run(agent.id, resp.id);
  const lire = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.27.0', '0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  const g = await lire(agent);
  assert.deepEqual(g.map((n) => n.version), ['0.26.0']);
  assert.equal(g[0].lignes.length, 1, 'demandeur : demandes fréquentes et impression');
  assert.match(g[0].lignes[0].fr, /demandes fréquentes/);
  assert.match(g[0].lignes[0].nl, /Afdrukken/);
  const r = await lire(resp);
  assert.equal(r[0].lignes.length, 4, 'responsable : les quatre lignes');
  assert.ok(r[0].lignes.some((l) => /tournée/.test(l.fr) && /ronde/.test(l.nl)), 'service : tournée');
  assert.ok(r[0].lignes.some((l) => /P1 ou P2/.test(l.fr)), 'responsable : escalade');
  assert.ok(r[0].lignes.some((l) => /clôture automatique/.test(l.fr)), 'responsable : réglages');
  for (const l of [...g[0].lignes, ...r[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-|PDF/, 'sans jargon');
  for (const x of [agent, resp]) await x.put('/api/auth/nouveautes', {});
});

test('note de la 0.27.0 : salles et préférences pour tous ; gestion des salles pour qui les gère ; lignes « salles » cachées si le module est éteint', async () => {
  const gestion = await person(srv.base, admin, 'n.salles270@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  const db = getDb();
  db.prepare("UPDATE users SET version_vue = '0.26.0' WHERE id IN (?, ?)").run(agent.id, gestion.id);
  const lire = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.28.0', '0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  const g = await lire(agent);
  assert.deepEqual(g.map((n) => n.version), ['0.27.0']);
  assert.equal(g[0].lignes.length, 2, 'demandeur : salles, préférences et impression');
  assert.ok(g[0].lignes.some((l) => /« Salles »/.test(l.fr) && /« Zalen »/.test(l.nl)));
  const s = await lire(gestion);
  assert.equal(s[0].lignes.length, 3, 'gestionnaire des réservations : en plus, rendre un local réservable');
  assert.ok(s[0].lignes.some((l) => /réservable/.test(l.fr) && /reserveerbaar/.test(l.nl)));
  for (const l of [...g[0].lignes, ...s[0].lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-|PDF/, 'sans jargon');
  db.prepare("INSERT INTO app_settings (key, value) VALUES ('module.salles', '0') ON CONFLICT (key) DO UPDATE SET value = '0'").run();
  try {
    const e = await lire(gestion);
    assert.equal(e[0].lignes.length, 1, 'module éteint : seule la ligne sans module reste');
    assert.doesNotMatch(e[0].lignes[0].fr, /Salles|réservable/);
  } finally { db.prepare("DELETE FROM app_settings WHERE key = 'module.salles'").run(); }
  for (const x of [agent, gestion]) await x.put('/api/auth/nouveautes', {});
});

test('note de la 0.28.0 : menu, style et mode d’emploi du kit pour tous ; mise à jour de sécurité pour l’administrateur seul', async () => {
  const db = getDb();
  const adminId = db.prepare("SELECT id FROM users WHERE user_role = 'admin' ORDER BY id LIMIT 1").get().id;
  db.prepare("UPDATE users SET version_vue = '0.27.0' WHERE id IN (?, ?)").run(agent.id, adminId);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.28.0']);
  assert.equal(g[0].lignes.length, 2, 'tous : le menu et le mode d’emploi');
  assert.ok(g[0].lignes.some((l) => /« Trouver un écran »/.test(l.fr) && /« Een scherm zoeken »/.test(l.nl) && /« Par parcours »/.test(l.fr) && /« Per traject »/.test(l.nl)));
  assert.ok(g[0].lignes.some((l) => /parcours pas à pas/.test(l.fr) && /stap-voor-stap/.test(l.nl)));
  const a = notes.aLire({ id: adminId, role: 'admin', roles: [] }).filter((n) => !['0.29.0', '0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.equal(a[0].version, '0.28.0');
  assert.equal(a[0].lignes.length, 3, 'administrateur : en plus, la mise à jour de sécurité');
  for (const l of a[0].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-|PDF|unzipper|kit/i, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
});

test('note de la 0.29.0 : invitations et services liés pour tous ; fermetures, adresses et clés pour qui gère les salles ; lignes cachées si le module est éteint', async () => {
  const gestion = await person(srv.base, admin, 'n.salles290@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  const db = getDb();
  db.prepare("UPDATE users SET version_vue = '0.28.0' WHERE id IN (?, ?)").run(agent.id, gestion.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual(g.map((n) => n.version), ['0.29.0']);
  assert.equal(g[0].lignes.length, 2, 'tous : invitations et services liés');
  assert.ok(g[0].lignes.some((l) => /« Ajouter à mon agenda »/.test(l.fr) && /« Aan mijn agenda toevoegen »/.test(l.nl)));
  const s = (await gestion.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.30.0', '0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.equal(s[0].lignes.length, 3, 'qui gère les salles : en plus, fermetures, adresses et clés');
  assert.ok(s[0].lignes.some((l) => /« Clés et badges »/.test(l.fr) && /« Sleutels en badges »/.test(l.nl)));
  for (const l of s[0].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-|PDF|iCalendar|\.ics|jeton|token/i, 'sans jargon');
  db.prepare("INSERT INTO app_settings (key, value) VALUES ('module.salles', '0') ON CONFLICT (key) DO UPDATE SET value = '0'").run();
  try {
    assert.equal((await gestion.get('/api/auth/me')).body.data.nouveautes.filter((n) => n.version === '0.29.0').length, 0, 'module éteint : rien des salles');
  } finally {
    db.prepare("UPDATE app_settings SET value = '1' WHERE key = 'module.salles'").run();
  }
  await agent.put('/api/auth/nouveautes', {});
});

test('note de la 0.30.0 : matériel, prêts et cause d’une annulation pour tous ; catalogue, arbitrage et hors service pour qui gère le matériel ; lignes cachées si le module est éteint', async () => {
  const gestion = await person(srv.base, admin, 'n.materiel300@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  const db = getDb();
  db.prepare("UPDATE users SET version_vue = '0.29.0' WHERE id IN (?, ?)").run(agent.id, gestion.id);
  const sans031 = (n) => !['0.31.0', '0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(sans031);
  assert.deepEqual(g.map((n) => n.version), ['0.30.0']);
  assert.equal(g[0].lignes.length, 3, 'tous : matériel, matériel avec une salle, cause d’une annulation');
  assert.ok(g[0].lignes.some((l) => /« Demander un prêt »/.test(l.fr) && /« Een uitlening aanvragen »/.test(l.nl)));
  const s = (await gestion.get('/api/auth/me')).body.data.nouveautes.filter(sans031);
  assert.equal(s[0].lignes.length, 4, 'qui gère le matériel : en plus, catalogue, arbitrage et hors service');
  for (const l of s[0].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-|PDF|iCalendar|\.ics|MAT-/i, 'sans jargon');
  db.prepare("INSERT INTO app_settings (key, value) VALUES ('module.materiel', '0') ON CONFLICT (key) DO UPDATE SET value = '0'").run();
  try {
    const sans = (await gestion.get('/api/auth/me')).body.data.nouveautes.filter(sans031);
    assert.deepEqual(sans.map((n) => n.lignes.length), [1], 'module éteint : seule la ligne des salles reste');
  } finally {
    db.prepare("UPDATE app_settings SET value = '1' WHERE key = 'module.materiel'").run();
  }
  await agent.put('/api/auth/nouveautes', {});
});

test('note de la 0.31.0 : bon et rappel pour tous ; remise et retour pour qui gère le matériel ; logistique pour le service technique ; rien si le module est éteint', async () => {
  const gestion = await person(srv.base, admin, 'n.materiel310@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  const responsable = await person(srv.base, admin, 'n.resp310@exemple.test', ea.id, [[ea.id, 'responsable']]);
  const db = getDb();
  db.prepare("UPDATE users SET version_vue = '0.30.0' WHERE id IN (?, ?, ?)").run(agent.id, gestion.id, responsable.id);
  const sans0311 = (n) => !['0.31.1', '0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(sans0311);
  assert.deepEqual(g.map((n) => n.version), ['0.31.0']);
  assert.equal(g[0].lignes.length, 1, 'tous : bon de prêt et rappel');
  const s = (await gestion.get('/api/auth/me')).body.data.nouveautes.filter(sans0311);
  assert.equal(s[0].lignes.length, 3, 'qui gère le matériel : en plus, remise et retour');
  assert.ok(s[0].lignes.some((l) => /« Remettre le matériel »/.test(l.fr) && /« Materiaal afgeven »/.test(l.nl)));
  const r = (await responsable.get('/api/auth/me')).body.data.nouveautes.filter(sans0311);
  assert.equal(r[0].lignes.length, 4, 'le responsable : en plus, la logistique en tâches');
  for (const l of r[0].lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-|MAT-|barème en centimes/i, 'sans jargon');
  db.prepare("INSERT INTO app_settings (key, value) VALUES ('module.materiel', '0') ON CONFLICT (key) DO UPDATE SET value = '0'").run();
  try {
    assert.equal((await gestion.get('/api/auth/me')).body.data.nouveautes.filter((n) => n.version === '0.31.0').length, 0, 'module éteint : rien du matériel');
  } finally {
    db.prepare("UPDATE app_settings SET value = '1' WHERE key = 'module.materiel'").run();
  }
  await agent.put('/api/auth/nouveautes', {});
});

test('note de la 0.31.1 : réservation pour tous, logistique pour le service technique, hors service pour qui gère le matériel ; modules éteints', async () => {
  const gestion = await person(srv.base, admin, 'n.materiel311@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  const responsable = await person(srv.base, admin, 'n.resp311@exemple.test', ea.id, [[ea.id, 'responsable']]);
  const db = getDb();
  db.prepare("UPDATE users SET version_vue = '0.31.0' WHERE id IN (?, ?, ?)").run(agent.id, gestion.id, responsable.id);
  const sans032 = (n) => !['0.32.0', '0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter(sans032);
  assert.deepEqual([g.map((n) => n.version), g[0].lignes.length], [['0.31.1'], 1], 'tous : la réservation');
  assert.equal((await gestion.get('/api/auth/me')).body.data.nouveautes.filter(sans032)[0].lignes.length, 2, 'qui gère le matériel : en plus, hors service');
  const r = (await responsable.get('/api/auth/me')).body.data.nouveautes.filter(sans032)[0];
  assert.equal(r.lignes.length, 3, 'le responsable : réservation, logistique, hors service');
  for (const l of r.lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-|MAT-|R1|R2/i, 'sans jargon');
  db.prepare("INSERT INTO app_settings (key, value) VALUES ('module.materiel', '0') ON CONFLICT (key) DO UPDATE SET value = '0'").run();
  try {
    assert.deepEqual((await responsable.get('/api/auth/me')).body.data.nouveautes.filter(sans032).map((n) => n.lignes.length), [1], 'matériel éteint : seule la ligne des salles');
  } finally {
    db.prepare("UPDATE app_settings SET value = '1' WHERE key = 'module.materiel'").run();
  }
  await agent.put('/api/auth/nouveautes', {});
});

test('note de la 0.32.0 : réservation pour tous, salles pour qui les gère, Ma journée pour l’ouvrier, logistique pour le service ; module des salles éteint', async () => {
  const gestion = await person(srv.base, admin, 'n.salles320@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  const responsable = await person(srv.base, admin, 'n.resp320@exemple.test', ea.id, [[ea.id, 'responsable']]);
  const ouvrierN = await person(srv.base, admin, 'n.ouv320@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  const db = getDb();
  db.prepare("UPDATE users SET version_vue = '0.31.1' WHERE id IN (?, ?, ?, ?)").run(agent.id, gestion.id, responsable.id, ouvrierN.id);
  const g = (await agent.get('/api/auth/me')).body.data.nouveautes.filter((n) => !['0.33.0', '0.33.1', '0.34.0', '0.35.0', '0.36.0', '0.37.0', '0.37.1', '0.38.0', '0.38.1'].includes(n.version));
  assert.deepEqual([g.map((n) => n.version), g[0].lignes.length], [['0.32.0'], 1], 'tous : la réservation');
  assert.equal((await gestion.get('/api/auth/me')).body.data.nouveautes.find((n) => n.version === '0.32.0').lignes.length, 2, 'qui gère les salles : en plus, consignes et plans');
  const o = (await ouvrierN.get('/api/auth/me')).body.data.nouveautes.find((n) => n.version === '0.32.0');
  assert.equal(o.lignes.length, 2, 'l’ouvrier : réservation et « Ma journée »');
  assert.ok(o.lignes.some((l) => /« Ma journée »/.test(l.fr) && /« Mijn dag »/.test(l.nl)));
  const r = (await responsable.get('/api/auth/me')).body.data.nouveautes.find((n) => n.version === '0.32.0');
  assert.equal(r.lignes.length, 3, 'le responsable : réservation, salles, logistique (pas « Ma journée »)');
  for (const l of r.lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-|SAL-|PNG|JPEG/i, 'sans jargon');
  db.prepare("INSERT INTO app_settings (key, value) VALUES ('module.salles', '0') ON CONFLICT (key) DO UPDATE SET value = '0'").run();
  try {
    assert.equal((await responsable.get('/api/auth/me')).body.data.nouveautes.filter((n) => n.version === '0.32.0').length, 0, 'salles éteintes : rien');
  } finally {
    db.prepare("UPDATE app_settings SET value = '1' WHERE key = 'module.salles'").run();
  }
  await agent.put('/api/auth/nouveautes', {});
});

// 0.33.0 (« démo ») : bon par demande pour le service, installation à échéance pour qui traite, réservation pour tous, salles pour qui les gère.
test('note de la 0.33.0 : réservation pour tous ; bon pour le service ; installation pour qui traite ; salles pour qui les gère ; module des salles éteint', async () => {
  const gestion = await person(srv.base, admin, 'n.salles330@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  const responsable = await person(srv.base, admin, 'n.resp330@exemple.test', ea.id, [[ea.id, 'responsable']]);
  const ouvrierN = await person(srv.base, admin, 'n.ouv330@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  const db = getDb();
  db.prepare("UPDATE users SET version_vue = '0.32.0' WHERE id IN (?, ?, ?, ?)").run(agent.id, gestion.id, responsable.id, ouvrierN.id);
  const note = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.find((n) => n.version === '0.33.0');
  const g = await note(agent);
  assert.equal(g.lignes.length, 1, 'tous : la réservation');
  assert.ok(/ajustez la disposition/.test(g.lignes[0].fr) && /past de opstelling aan/.test(g.lignes[0].nl));
  assert.ok((await note(gestion)).lignes.some((l) => /disposition fixe/.test(l.fr)), 'qui gère les salles');
  const r = await note(responsable);
  assert.ok(r.lignes.some((l) => /un bon par demande/.test(l.fr)) && r.lignes.some((l) => /Prête pour/.test(l.fr)), 'le responsable : bon et installation');
  for (const l of r.lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-|SAL-/i, 'sans jargon');
  assert.ok(!(await note(ouvrierN)).lignes.some((l) => /Prête pour/.test(l.fr)), 'pas l’installation pour l’ouvrier');
  db.prepare("INSERT INTO app_settings (key, value) VALUES ('module.salles', '0') ON CONFLICT (key) DO UPDATE SET value = '0'").run();
  try {
    const sans = await note(responsable);
    assert.deepEqual(sans.lignes.map((l) => /un bon par demande/.test(l.fr)), [true], 'salles éteintes : le bon seulement');
  } finally {
    db.prepare("UPDATE app_settings SET value = '1' WHERE key = 'module.salles'").run();
  }
  await agent.put('/api/auth/nouveautes', {});
});

// 0.33.1 (correctif de la recette de la 0.33.0) : bon sur une page pour le service, réservation pour tous, planning pour qui traite.
test('note de la 0.33.1 : réservation pour tous ; bon pour le service ; planning pour qui traite ; sans jargon ; module des salles éteint', async () => {
  const responsable = await person(srv.base, admin, 'n.resp331@exemple.test', ea.id, [[ea.id, 'responsable']]);
  const db = getDb();
  db.prepare("UPDATE users SET version_vue = '0.33.0' WHERE id IN (?, ?)").run(agent.id, responsable.id);
  const note = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.find((n) => n.version === '0.33.1');
  const g = await note(agent);
  assert.equal(g.lignes.length, 1, 'tous : la réservation');
  assert.ok(/Installation de la salle/.test(g.lignes[0].fr) && /Inrichting van de zaal/.test(g.lignes[0].nl));
  const r = await note(responsable);
  assert.equal(r.lignes.length, 3, 'le responsable : réservation, bon, planning');
  assert.ok(r.lignes.some((l) => /une page/.test(l.fr) && /één pagina/.test(l.nl)));
  for (const l of r.lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|\bDI\b|RGPD|AVG|MCP|\bAPI\b|DV-|SAL-|\bR[123]\b|\bD1\b/i, 'sans jargon');
  db.prepare("INSERT INTO app_settings (key, value) VALUES ('module.salles', '0') ON CONFLICT (key) DO UPDATE SET value = '0'").run();
  try {
    assert.deepEqual((await note(responsable)).lignes.map((l) => /une page/.test(l.fr)), [true], 'salles éteintes : le bon seulement');
  } finally {
    db.prepare("UPDATE app_settings SET value = '1' WHERE key = 'module.salles'").run();
  }
  await agent.put('/api/auth/nouveautes', {});
});

test('note de la 0.34.0 : « Voir comme » pour le service technique et pour le chef d’équipe ; journal pour l’administrateur ; rien pour le demandeur ; sans jargon', async () => {
  const responsable = await person(srv.base, admin, 'n.resp340@exemple.test', ea.id, [[ea.id, 'responsable']]);
  const chef = await person(srv.base, admin, 'n.chef340@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  const db = getDb();
  db.prepare("UPDATE users SET version_vue = '0.33.1' WHERE id IN (?, ?, ?, ?)").run(agent.id, responsable.id, chef.id, admin.id ?? 1);
  const note = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.find((n) => n.version === '0.34.0');
  assert.equal(await note(agent), undefined, 'rien pour le demandeur');
  const r = await note(responsable);
  assert.equal(r.lignes.length, 1);
  assert.ok(/gestionnaire technique/.test(r.lignes[0].fr) && /technisch beheerder/.test(r.lignes[0].nl));
  const c = await note(chef);
  assert.equal(c.lignes.length, 1);
  assert.ok(/ouvrier de vos équipes/.test(c.lignes[0].fr) && /arbeider van uw ploegen/.test(c.lignes[0].nl));
  const a = (await admin.get('/api/notes-version')).body.data.find((n) => n.version === '0.34.0');
  assert.ok(a.lignes.some((l) => /Journal/.test(l.fr) && /Logboek/.test(l.nl)));
  for (const l of [...r.lignes, ...c.lignes, ...a.lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|RGPD|AVG|MCP|\bAPI\b|DV-|403|session/i, 'sans jargon');
  await agent.put('/api/auth/nouveautes', {});
});

// 0.35.0 (étape 27, patrimoine) : équipement d'une demande et « Mon bâtiment » pour tous ; qualification, « Moi aussi » et
// historique pour qui traite ; équipements, fiche, documents, plans et plan pluriannuel pour qui gère les lieux ; rien si le
// module Patrimoine est éteint.
test('note de la 0.35.0 : équipement et « Mon bâtiment » pour tous ; qualification et historique pour qui traite ; patrimoine pour qui le gère ; module éteint', async () => {
  const responsable = await person(srv.base, admin, 'n.resp350@exemple.test', ea.id, [[ea.id, 'responsable']]);
  const db = getDb();
  db.prepare("UPDATE users SET version_vue = '0.34.0' WHERE id IN (?, ?)").run(agent.id, responsable.id);
  const note = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.find((n) => n.version === '0.35.0');
  const g = await note(agent);
  assert.equal(g.lignes.length, 2, 'tous : équipement d’une demande, « Mon bâtiment »');
  assert.ok(/équipement concerné/.test(g.lignes[0].fr) && /betrokken uitrusting/.test(g.lignes[0].nl));
  assert.ok(/Mon bâtiment/.test(g.lignes[1].fr) && /Mijn gebouw/.test(g.lignes[1].nl));
  const r = await note(responsable);
  assert.equal(r.lignes.length, 5, 'le responsable : les deux lignes pour tous, qualification, patrimoine, plan pluriannuel');
  assert.ok(r.lignes.some((l) => /Plan pluriannuel/.test(l.fr) && /Meerjarig onderhoudsplan/.test(l.nl)));
  for (const l of r.lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|RGPD|AVG|MCP|\bAPI\b|DV-|PAT-|REF-|SUI-|TVAC|\bPPE\b|\bDOC-/i, 'sans jargon');
  db.prepare("INSERT INTO app_settings (key, value) VALUES ('module.patrimoine', '0') ON CONFLICT (key) DO UPDATE SET value = '0'").run();
  try {
    assert.equal(await note(responsable), undefined, 'patrimoine éteint : aucune ligne de la 0.35.0');
  } finally {
    db.prepare("UPDATE app_settings SET value = '1' WHERE key = 'module.patrimoine'").run();
  }
  await agent.put('/api/auth/nouveautes', {});
});

test('note de la 0.36.0 : « Mon bâtiment » pour tous ; préventif pour qui traite ; liste de contrôle pour l’ouvrier ; sans jargon ; module éteint', async () => {
  const responsable = await person(srv.base, admin, 'n.resp360@exemple.test', ea.id, [[ea.id, 'responsable']]);
  const ouvrier = await person(srv.base, admin, 'n.ouv360@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  const db = getDb();
  db.prepare("UPDATE users SET version_vue = '0.35.0' WHERE id IN (?, ?, ?)").run(agent.id, responsable.id, ouvrier.id);
  const note = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.find((n) => n.version === '0.36.0');
  const g = await note(agent);
  assert.equal(g.lignes.length, 1, 'tous : « Mon bâtiment »');
  assert.ok(/Mon bâtiment/.test(g.lignes[0].fr) && /Mijn gebouw/.test(g.lignes[0].nl));
  const o = await note(ouvrier);
  assert.equal(o.lignes.length, 2, 'l’ouvrier : « Mon bâtiment », liste de contrôle');
  assert.ok(o.lignes.some((l) => /liste de contrôle/.test(l.fr) && /controlelijst/.test(l.nl)));
  const r = await note(responsable);
  assert.equal(r.lignes.length, 3, 'le responsable : « Mon bâtiment », préventif, calendrier');
  assert.ok(r.lignes.some((l) => /Préventif/.test(l.fr) && /Preventief/.test(l.nl)));
  assert.ok(r.lignes.some((l) => /Calendrier préventif/.test(l.fr) && /Preventieve kalender/.test(l.nl)));
  for (const l of [...r.lignes, ...o.lignes]) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|RGPD|AVG|MCP|\bAPI\b|DV-|PRE-|GES-|\bPP-/i, 'sans jargon');
  db.prepare("INSERT INTO app_settings (key, value) VALUES ('module.preventif', '0') ON CONFLICT (key) DO UPDATE SET value = '0'").run();
  try {
    assert.equal((await note(responsable)).lignes.length, 1, 'préventif éteint : « Mon bâtiment » seulement');
  } finally {
    db.prepare("UPDATE app_settings SET value = '1' WHERE key = 'module.preventif'").run();
  }
  await agent.put('/api/auth/nouveautes', {});
});

test('note de la 0.37.0 : listes entières pour tous ; contrôles pour qui traite ; relevé pour l’ouvrier ; consommations pour qui gère ; sans jargon ; modules éteints', async () => {
  const responsable = await person(srv.base, admin, 'n.resp370@exemple.test', ea.id, [[ea.id, 'responsable']]);
  const ouvrier = await person(srv.base, admin, 'n.ouv370@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  const db = getDb();
  db.prepare("UPDATE users SET version_vue = '0.36.0' WHERE id IN (?, ?, ?)").run(agent.id, responsable.id, ouvrier.id);
  const note = async (c) => (await c.get('/api/auth/me')).body.data.nouveautes.find((n) => n.version === '0.37.0');
  const g = await note(agent);
  assert.deepEqual([g.lignes.length, /200 lignes/.test(g.lignes[0].fr), /200 regels/.test(g.lignes[0].nl)], [1, true, true]);
  const o = await note(ouvrier);
  assert.equal(o.lignes.length, 2, 'l’ouvrier : listes, relevé');
  assert.ok(o.lignes.some((l) => /« Relever »/.test(l.fr) && /« Opnemen »/.test(l.nl)));
  const r = await note(responsable);
  assert.equal(r.lignes.length, 5);
  for (const l of r.lignes) assert.doesNotMatch(`${l.fr} ${l.nl}`, /GMAO|RGPD|AVG|MCP|\bAPI\b|DV-|CTL-|CPT-|\bCP-|\bCR-/i, 'sans jargon');
  const eteindre = (v) => { for (const m of ['controles', 'compteurs']) db.prepare("INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(`module.${m}`, v); };
  eteindre('0');
  try { assert.equal((await note(responsable)).lignes.length, 1, 'modules éteints : listes entières seulement'); } finally { eteindre('1'); }
  await agent.put('/api/auth/nouveautes', {});
});

test('note de la 0.37.1 : attente après trop de connexions pour tous ; consommations en début d’année pour qui gère les compteurs', async () => {
  const { getDb } = require('../src/database');
  const agent = getDb().prepare('SELECT id FROM users ORDER BY id LIMIT 1').get();
  getDb().prepare("UPDATE users SET version_vue = '0.37.0' WHERE id = ?").run(agent.id);
  const lignes = (roles) => (notes.aLire({ id: agent.id, role: 'agent', roles }).find((n) => n.version === '0.37.1')?.lignes || []).map((l) => l.fr);
  assert.equal(lignes(['agent']).length, 1);
  assert.match(lignes(['agent'])[0], /combien de minutes attendre/);
  assert.match(lignes(['gestionnaire']).join(' '), /« Consommations » s’ouvre sur l’année précédente/);
});

test('note de la 0.38.0 : scanner pour tous ; importer, étiqueter et régler selon le droit ; module éteint', async () => {
  const { getDb } = require('../src/database');
  const agent = getDb().prepare('SELECT id FROM users ORDER BY id LIMIT 1').get();
  getDb().prepare("UPDATE users SET version_vue = '0.37.1' WHERE id = ?").run(agent.id);
  const lignes = (roles, role = 'agent') => (notes.aLire({ id: agent.id, role, roles }).find((n) => n.version === '0.38.0')?.lignes || []).map((l) => l.fr);
  assert.equal(lignes(['agent']).length, 1);
  assert.match(lignes(['agent'])[0], /l’endroit déjà rempli/);
  assert.match(lignes(['ouvrier'])[1], /ouvrir sa fiche/);
  assert.match(lignes(['gestionnaire']).join(' '), /« Importer ».*« Étiquettes QR »/);
  assert.match(lignes(['gestionnaire_reservations']).join(' '), /« Importer »/);
  assert.doesNotMatch(lignes(['gestionnaire_reservations']).join(' '), /Étiquettes QR/);
  assert.match(lignes([], 'admin').join(' '), /rattache les agents/);
});

test('note de la 0.38.1 : nouveautés au-dessus de la fiche scannée pour tous ; « Importer » réparé pour qui peut importer', async () => {
  const { getDb } = require('../src/database');
  const agent = getDb().prepare('SELECT id FROM users ORDER BY id LIMIT 1').get();
  getDb().prepare("UPDATE users SET version_vue = '0.38.0' WHERE id = ?").run(agent.id);
  const lignes = (roles, role = 'agent') => (notes.aLire({ id: agent.id, role, roles }).find((n) => n.version === '0.38.1')?.lignes || []).map((l) => l.fr);
  assert.equal(lignes(['agent']).length, 1);
  assert.match(lignes(['agent'])[0], /au-dessus de la fiche ouverte/);
  assert.match(lignes(['gestionnaire'])[1], /« Importer » affiche bien les listes/);
});
