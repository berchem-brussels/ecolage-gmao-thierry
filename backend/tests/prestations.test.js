/**
 * Tâche confiée à un prestataire, bon de travail PDF et envoi au prestataire (0.25.0, étape 21 A, point 1 ; PLA-07,
 * EXT-01 à EXT-03) : affectation exclusive et état « Confiée à une entreprise extérieure » ; référence et coûts ;
 * rapports joints ; envoi par courriel (mode test retenu, pièces jointes en SMTP) ; bons de la tâche et de la journée,
 * dans la langue de l'ouvrier ou du prestataire, contenu limité ; droits.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { startServer, setup, person } = require('./helpers');
const { jpeg } = require('./fixtures');
const { getDb } = require('../src/database');
const { PIECES_DIR } = require('../src/config');

let srv;
let admin;
let ea;
let eb;
let resp;
let gestB;
let chef;
let o1;
let o2;
let agent;
let lieu;
let eclairage;
let presta;
let prestaNl;
let prestaSansCourriel;
let prestaB;

const jour = (n) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + n * 86400000));
const etatDemande = (id) => getDb().prepare('SELECT etat FROM demandes WHERE id = ?').get(id).etat;

/** Windows-1252 (le décodeur de Node sans ICU complet rend les octets 0x80 à 0x9F tels quels). */
const CP1252 = { 0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž',
  0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ' };
const cp1252 = (buf) => [...buf].map((o) => CP1252[o] || String.fromCharCode(o)).join('');

/** Texte d'un PDF de pdfkit : flux décompressés, chaînes des opérateurs TJ décodées en Windows-1252, une ligne par TJ. */
function textePdf(buf) {
  const s = buf.toString('latin1');
  const lignes = [];
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(s))) {
    const debut = m.index + m[0].length;
    const fin = s.indexOf('endstream', debut);
    let data;
    try { data = zlib.inflateSync(Buffer.from(s.slice(debut, fin), 'latin1')); } catch (e) { continue; }
    for (const tj of data.toString('latin1').matchAll(/\[([^\]]*)\]\s*TJ/g)) {
      const morceaux = [...tj[1].matchAll(/<([0-9a-fA-F]*)>/g)].map((h) => Buffer.from(h[1], 'hex'));
      lignes.push(cp1252(Buffer.concat(morceaux)));
    }
  }
  return lignes.join('\n');
}

async function brut(c, url) {
  const res = await fetch(srv.base + url, { headers: { Cookie: c.cookie } });
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, type: res.headers.get('content-type'), disposition: res.headers.get('content-disposition'), buf };
}

async function deposer(c, tacheId, contenu, type, nom) {
  const fd = new FormData();
  fd.append('fichier', new Blob([contenu], { type }), nom);
  const res = await fetch(`${srv.base}/api/taches/${tacheId}/rapports`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body: fd });
  return { status: res.status, body: await res.json() };
}

const PDF_MINI = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n', 'latin1');

async function demande({ qualifier = true } = {}) {
  const d = (await agent.post('/api/demandes', { lieu_id: lieu, categorie_id: eclairage.id, description: 'Le néon du couloir clignote près de la salle 12.' })).body.data;
  if (qualifier) {
    const q = await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: eclairage.id, lieu_id: lieu, priorite: 'P2', motif_priorite: 'Motif interne secret', consignes: 'Couper le courant au tableau.' });
    assert.equal(q.status, 200, JSON.stringify(q.body));
  }
  const t = (await resp.post(`/api/demandes/${d.id}/taches`, { titre: 'Remplacer le néon', consignes: 'Échelle de 3 m.' })).body.data;
  return { d, t };
}
const affecter = (t, corps, c = resp) => c.put(`/api/taches/${t.id}/affectation`, corps);

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.pr@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gestB = await person(srv.base, admin, 'gest.pr.b@exemple.test', eb.id, [[eb.id, 'responsable']]);
  chef = await person(srv.base, admin, 'chef.pr@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  o1 = await person(srv.base, admin, 'o1.pr@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.pr@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.pr@exemple.test', ea.id);
  assert.equal((await o2.put('/api/auth/preferences', { preferred_lang: 'nl' })).status, 200);
  assert.equal((await resp.put('/api/auth/telephone', { telephone: '+32 2 111 11 11' })).status, 200);
  lieu = (await resp.post('/api/lieux', { nature: 'site', code: 'PR', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis', adresse: 'Avenue de la Gare 1', code_postal: '1082', commune: 'Berchem', acces: 'Clé au bureau 4, code alarme 1234' })).body.data.id;
  eclairage = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  presta = (await resp.post('/api/prestataires', { nom: 'Électricité Fictive', langue: 'fr', courriel: 'devis@electricite.exemple.test', reference_marche: 'M-2026-01' })).body.data;
  prestaNl = (await resp.post('/api/prestataires', { nom: 'Fictieve Elektriciteit', langue: 'nl', courriel: 'offerte@elek.exemple.test' })).body.data;
  prestaSansCourriel = (await resp.post('/api/prestataires', { nom: 'Sans Courriel', langue: 'fr' })).body.data;
  prestaB = (await gestB.post('/api/prestataires', { nom: 'Autre entité', langue: 'fr', courriel: 'b@exemple.test' })).body.data;
  assert.ok(presta.id && prestaNl.id && prestaSansCourriel.id && prestaB.id);
});
after(() => srv.stop());

test('affectation à un prestataire : seul, de l’entité, actif ; la demande passe « Confiée à une entreprise extérieure » et en revient', async () => {
  const { d, t } = await demande();
  assert.equal(etatDemande(d.id), 'qualifiee');
  assert.equal((await affecter(t, { prestataire_id: presta.id, ouvriers: [o1.id] })).body.code, 'AFFECTATION_DOUBLE');
  assert.equal((await affecter(t, { prestataire_id: prestaB.id })).body.code, 'PRESTATAIRE_INVALIDE');
  const r = await affecter(t, { prestataire_id: presta.id, date_prevue: jour(3) });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.prestataire_id, presta.id);
  assert.equal(r.body.data.prestataire_nom, 'Électricité Fictive');
  assert.equal(r.body.data.demande_passage_auto, 'externe');
  assert.equal(etatDemande(d.id), 'externe');
  const journal = getDb().prepare("SELECT details_json AS details FROM audit_log WHERE action = 'tache.affecter' AND entity_id = ? ORDER BY id DESC").get(t.id);
  assert.equal(JSON.parse(journal.details).apres.prestataire_id, presta.id);
  // Référence et coûts, puis retour à une équipe interne : ils s'effacent et la demande revient « Planifiée » (datée).
  assert.equal((await resp.put(`/api/taches/${t.id}/prestation`, { reference: 'BC-2026-0042', cout_prevu_cents: 125000 })).status, 200);
  const r2 = await affecter(t, { ouvriers: [o1.id], date_prevue: jour(3) });
  assert.equal(r2.status, 200);
  assert.equal(r2.body.data.demande_passage_auto, 'planifiee');
  assert.equal(r2.body.data.prestataire_id, null);
  assert.equal(r2.body.data.prestation_reference, null);
  assert.equal(r2.body.data.cout_prevu_cents, null);
  // Sans date et sans personne : « Qualifiée ».
  assert.equal((await affecter(t, { prestataire_id: presta.id })).body.data.demande_passage_auto, 'externe');
  assert.equal((await affecter(t, {})).body.data.demande_passage_auto, 'qualifiee');
});

test('un prestataire désactivé depuis reste sur la tâche tant qu’on ne le change pas ; le chef d’équipe ne confie jamais à un prestataire', async () => {
  const { t } = await demande();
  const p = (await resp.post('/api/prestataires', { nom: 'Bientôt inactif', langue: 'fr' })).body.data;
  assert.equal((await affecter(t, { prestataire_id: p.id })).status, 200);
  assert.equal((await resp.del(`/api/prestataires/${p.id}`, { motif: 'Fin du contrat' })).status, 200);
  assert.equal((await affecter(t, { prestataire_id: p.id, date_prevue: jour(5) })).status, 200, 'même prestataire, date changée');
  const t2 = (await demande()).t;
  assert.equal((await affecter(t2, { prestataire_id: p.id })).body.code, 'PRESTATAIRE_INVALIDE');
  const equipe = (await resp.post('/api/equipes', { code: 'PRX', nom_fr: 'Équipe PR', nom_nl: 'Ploeg PR', chef_id: chef.id, membres: [o1.id] })).body.data;
  assert.equal((await affecter(t2, { equipe_id: equipe.id })).status, 200);
  const c = await chef.put(`/api/taches/${t2.id}/affectation`, { prestataire_id: presta.id });
  assert.equal(c.status, 403);
});

test('tâche confiée : hors du planning et de « Ma journée » ; terminée par le service sans heures, la demande passe « Travaux terminés »', async () => {
  const { d, t } = await demande();
  assert.equal((await affecter(t, { prestataire_id: presta.id, date_prevue: jour(0) })).status, 200);
  const planning = (await resp.get(`/api/planning?du=${jour(0)}&au=${jour(0)}`)).body.data;
  assert.ok(!planning.taches.some((x) => x.id === t.id), 'pas dans la grille');
  assert.ok(!planning.non_planifiees.some((x) => x.id === t.id), 'pas dans les tâches à planifier');
  assert.ok(!(await o1.get('/api/taches?vue=jour')).body.data.some((x) => x.id === t.id));
  const fin = await resp.post(`/api/taches/${t.id}/etat`, { etat: 'terminee' });
  assert.equal(fin.status, 200, JSON.stringify(fin.body));
  assert.equal(fin.body.data.debut_reel, null);
  assert.equal(fin.body.data.fin_reelle, null);
  assert.equal(fin.body.data.demande_etat, 'terminee');
  // Heures données : contrôlées comme pour une tâche interne.
  const { t: t2 } = await demande();
  assert.equal((await affecter(t2, { prestataire_id: presta.id })).status, 200);
  assert.equal((await resp.post(`/api/taches/${t2.id}/etat`, { etat: 'terminee', debut: '2026-01-05T10:00:00Z' })).body.code, 'TACHE_HEURES_REQUISES');
  void d;
});

test('référence et coûts : service seulement, tâche confiée, demande non fermée ; une clé absente se garde ; journal sans donnée personnelle', async () => {
  const { t } = await demande();
  assert.equal((await resp.put(`/api/taches/${t.id}/prestation`, { reference: 'X' })).body.code, 'SANS_PRESTATAIRE');
  assert.equal((await affecter(t, { prestataire_id: presta.id })).status, 200);
  let r = await resp.put(`/api/taches/${t.id}/prestation`, { reference: '  BC-2026-0042  ', cout_prevu_cents: 125000 });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.reference, 'BC-2026-0042');
  r = await resp.put(`/api/taches/${t.id}/prestation`, { cout_reel_cents: 131050 });
  assert.deepEqual([r.body.data.reference, r.body.data.cout_prevu_cents, r.body.data.cout_reel_cents], ['BC-2026-0042', 125000, 131050]);
  assert.equal((await resp.put(`/api/taches/${t.id}/prestation`, { cout_prevu_cents: -1 })).status, 400);
  assert.equal((await o1.put(`/api/taches/${t.id}/prestation`, { reference: 'Y' })).status, 403);
  assert.equal((await o1.get(`/api/taches/${t.id}/prestation`)).status, 403, 'l’ouvrier ne lit pas la prestation');
  assert.equal((await agent.get(`/api/taches/${t.id}/prestation`)).status, 403, 'le demandeur non plus');
  const j = JSON.parse(getDb().prepare("SELECT details_json AS details FROM audit_log WHERE action = 'tache.prestation' AND entity_id = ? ORDER BY id DESC").get(t.id).details);
  assert.deepEqual(j.apres, { cout_reel_cents: 131050 });
  const p = (await resp.get(`/api/taches/${t.id}/prestation`)).body.data;
  assert.equal(p.prestataire.nom, 'Électricité Fictive');
  assert.equal(p.prestataire.reference_marche, 'M-2026-01');
  assert.equal(p.modifiable, 1);
  assert.equal(p.courriel_mode, 'test');
});

test('rapports du prestataire : PDF ou photo, contenu contrôlé, lu et supprimé par le service, fichier effacé', async () => {
  const { t } = await demande();
  assert.equal((await deposer(resp, t.id, PDF_MINI, 'application/pdf', 'rapport.pdf')).body.code, 'SANS_PRESTATAIRE');
  assert.equal((await affecter(t, { prestataire_id: presta.id })).status, 200);
  const a = await deposer(resp, t.id, PDF_MINI, 'application/pdf', 'Rapport d’intervention.pdf');
  assert.equal(a.status, 201, JSON.stringify(a.body));
  assert.equal(a.body.data.nom, 'Rapport dintervention.pdf');
  const b = await deposer(resp, t.id, jpeg(), 'image/jpeg', 'photo-chantier.jpg');
  assert.equal(b.status, 201, JSON.stringify(b.body));
  assert.equal((await deposer(resp, t.id, Buffer.from('pas un pdf'), 'application/pdf', 'faux.pdf')).body.code, 'FILE_TYPE');
  const actif = Buffer.from('%PDF-1.4\n1 0 obj<</OpenAction<</S/JavaScript/JS(app.alert(1))>>>>endobj\n%%EOF\n', 'latin1');
  assert.equal((await deposer(resp, t.id, actif, 'application/pdf', 'actif.pdf')).body.code, 'FILE_ACTIVE');
  assert.equal((await deposer(o1, t.id, PDF_MINI, 'application/pdf', 'o.pdf')).status, 403);
  const p = (await resp.get(`/api/taches/${t.id}/prestation`)).body.data;
  assert.deepEqual(p.rapports.map((x) => x.nom), ['Rapport dintervention.pdf', 'photo-chantier.jpg']);
  const f = await brut(resp, `/api/taches/rapports/${a.body.data.id}/fichier`);
  assert.equal(f.status, 200);
  assert.equal(f.type, 'application/pdf');
  assert.match(f.disposition, /^attachment/);
  assert.equal((await brut(o1, `/api/taches/rapports/${a.body.data.id}/fichier`)).status, 403);
  const fichier = getDb().prepare('SELECT fichier FROM tache_rapports WHERE id = ?').get(a.body.data.id).fichier;
  assert.ok(fs.existsSync(path.join(PIECES_DIR, fichier)));
  assert.equal((await resp.del(`/api/taches/rapports/${a.body.data.id}`)).status, 200);
  assert.ok(!fs.existsSync(path.join(PIECES_DIR, fichier)), 'fichier effacé du disque');
  const j = getDb().prepare("SELECT details_json AS details FROM audit_log WHERE action = 'tache.rapport' AND entity_id = ?").all(t.id);
  assert.equal(j.length, 2);
  assert.ok(!j[0].details.includes('Rapport'), 'le nom du fichier n’est pas au journal');
});

test('envoi au prestataire (mode test) : courriel retenu dans sa langue, bon PDF et photos choisies en pièces jointes, envoi gardé', async () => {
  const { d, t } = await demande();
  assert.equal((await affecter(t, { prestataire_id: prestaNl.id, date_prevue: jour(4), heure_debut: '09:00' })).status, 200);
  assert.equal((await resp.put(`/api/taches/${t.id}/prestation`, { reference: 'BC-77' })).status, 200);
  // Une photo « avant » de la tâche, déposée par le service.
  const fd = new FormData();
  fd.append('fichier', new Blob([jpeg()], { type: 'image/jpeg' }), 'avant.jpg');
  const ph = await fetch(`${srv.base}/api/taches/${t.id}/photos?moment=avant`, { method: 'POST', headers: { Cookie: resp.cookie, 'X-CSRF-Token': resp.csrf }, body: fd });
  assert.equal(ph.status, 201);
  const possibles = (await resp.get(`/api/taches/${t.id}/prestation`)).body.data.photos;
  assert.equal(possibles.length, 1);
  assert.equal(possibles[0].fichier, undefined, 'le nom du fichier sur le disque ne sort pas');
  const autre = await demande();
  const fd2 = new FormData();
  fd2.append('fichier', new Blob([jpeg()], { type: 'image/jpeg' }), 'x.jpg');
  const phAutre = (await (await fetch(`${srv.base}/api/taches/${autre.t.id}/photos?moment=avant`, { method: 'POST', headers: { Cookie: resp.cookie, 'X-CSRF-Token': resp.csrf }, body: fd2 })).json()).data.photos[0];
  assert.equal((await resp.post(`/api/taches/${t.id}/envoi-prestataire`, { photos: [{ source: 'tache', id: phAutre.id }] })).body.code, 'PHOTO_INVALIDE');
  assert.equal((await o1.post(`/api/taches/${t.id}/envoi-prestataire`, {})).status, 403);
  const r = await resp.post(`/api/taches/${t.id}/envoi-prestataire`, { photos: [{ source: possibles[0].source, id: possibles[0].id }], message: 'Merci de passer avant 10 h.' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.data.envoi.mode, 'test');
  assert.equal(r.body.data.envoi.langue, 'nl');
  assert.equal(r.body.data.envoi.photos, 1);
  const c = getDb().prepare('SELECT * FROM courriels WHERE id = ?').get(r.body.data.envoi.courriel_id);
  assert.equal(c.etat, 'test');
  assert.equal(c.destinataire, 'offerte@elek.exemple.test');
  assert.equal(c.evenement, 'prestataire.envoi');
  assert.ok(c.sujet.startsWith(`${d.numero} — gevraagde interventie`), c.sujet);
  for (const attendu of ['Goedendag', 'BC-77', 'Merci de passer avant 10 h.', '09:00', '+32 2 111 11 11', 'Avenue de la Gare 1']) assert.ok(c.corps.includes(attendu), attendu);
  for (const interdit of ['Motif interne secret', 'code alarme']) assert.ok(!c.corps.includes(interdit), interdit);
  const pieces = JSON.parse(c.pieces);
  assert.deepEqual(pieces.map((p) => [p.type, p.genere]), [['application/pdf', 1], ['image/jpeg', 0]]);
  assert.ok(pieces[0].nom.endsWith('-werkbon.pdf'), pieces[0].nom);
  const bon = fs.readFileSync(path.join(PIECES_DIR, pieces[0].fichier));
  const texte = textePdf(bon);
  assert.ok(texte.includes('Werkbon'), texte);
  assert.ok(texte.includes('Fictieve Elektriciteit'));
  assert.ok(!texte.includes('code alarme'), 'pas d’accès ni de clé pour le prestataire');
  assert.ok(!texte.includes('agent.pr@exemple.test'), 'pas le contact du demandeur');
  // Journal des courriels (administrateur) : liste des pièces, jamais le fichier sur le disque.
  const vu = (await admin.get(`/api/courriels/${c.id}`)).body.data;
  assert.deepEqual(vu.pieces.map((p) => p.type), ['application/pdf', 'image/jpeg']);
  assert.ok(!JSON.stringify(vu).includes(pieces[0].fichier));
  const p = (await resp.get(`/api/taches/${t.id}/prestation`)).body.data;
  assert.equal(p.envois.length, 1);
  assert.equal(p.envois[0].message_donne, 1);
  const j = getDb().prepare("SELECT details_json AS details FROM audit_log WHERE action = 'tache.envoi_prestataire' AND entity_id = ?").get(t.id).details;
  assert.ok(!j.includes('Merci') && !j.includes('offerte@'), 'ni message ni adresse au journal');
});

test('RGPD-11 : le demandeur n’est transmis au prestataire que sur choix du gestionnaire (courriel et bon)', async () => {
  assert.equal((await agent.put('/api/auth/telephone', { telephone: '+32 2 999 99 99' })).status, 200);
  const { t } = await demande();
  assert.equal((await affecter(t, { prestataire_id: presta.id })).status, 200);
  const sans = await resp.post(`/api/taches/${t.id}/envoi-prestataire`, {});
  const c1 = getDb().prepare('SELECT corps, pieces FROM courriels WHERE id = ?').get(sans.body.data.envoi.courriel_id);
  assert.ok(!c1.corps.includes('+32 2 999 99 99') && !c1.corps.includes('Demandeur'), c1.corps);
  assert.ok(!textePdf(fs.readFileSync(path.join(PIECES_DIR, JSON.parse(c1.pieces)[0].fichier))).includes('+32 2 999 99 99'));
  const avec = await resp.post(`/api/taches/${t.id}/envoi-prestataire`, { demandeur: 1 });
  const c2 = getDb().prepare('SELECT corps, pieces FROM courriels WHERE id = ?').get(avec.body.data.envoi.courriel_id);
  assert.ok(c2.corps.includes('Demandeur : Prénom Nom, +32 2 999 99 99'), c2.corps);
  assert.ok(textePdf(fs.readFileSync(path.join(PIECES_DIR, JSON.parse(c2.pieces)[0].fichier))).includes('+32 2 999 99 99'));
  assert.deepEqual(avec.body.data.prestation.envois.map((e) => e.demandeur_transmis), [1, 0]);
  const j = JSON.parse(getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'tache.envoi_prestataire' AND entity_id = ? ORDER BY id DESC").get(t.id).details_json);
  assert.equal(j.demandeur_transmis, 1);
});

test('envoi refusé : prestataire sans courriel, tâche terminée ; envoi par le MCP en deux appels', async () => {
  const { t } = await demande();
  assert.equal((await affecter(t, { prestataire_id: prestaSansCourriel.id })).status, 200);
  assert.equal((await resp.post(`/api/taches/${t.id}/envoi-prestataire`, {})).body.code, 'PRESTATAIRE_SANS_COURRIEL');
  assert.equal((await resp.get(`/api/taches/${t.id}/prestation`)).body.data.envoi_possible, 0);
  const { t: t2 } = await demande();
  assert.equal((await affecter(t2, { prestataire_id: presta.id })).status, 200);
  const call = async (name, args) => JSON.parse((await resp.mcp('tools/call', { name, arguments: args })).body.result.content[0].text);
  const prep = await call('prepare_envoyer_tache_prestataire', { id: t2.id });
  assert.equal(prep.data.destinataire, 'devis@electricite.exemple.test');
  assert.equal(prep.data.courriel_mode, 'test');
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM tache_envois WHERE tache_id = ?').get(t2.id).n, 0, 'rien avant la confirmation');
  const conf = await call('confirm_envoyer_tache_prestataire', { confirmation_token: prep.data.confirmation_token });
  assert.equal(conf.data.envoi.mode, 'test', JSON.stringify(conf));
  assert.equal((await resp.post(`/api/taches/${t2.id}/etat`, { etat: 'terminee' })).status, 200);
  assert.equal((await resp.post(`/api/taches/${t2.id}/envoi-prestataire`, {})).body.code, 'TACHE_FERMEE');
});

test('envoi en SMTP : le bon et les photos partent en pièces jointes, lues en mémoire', async () => {
  const nodemailer = require('nodemailer');
  const courriel = require('../src/services/courriel');
  const vraie = nodemailer.createTransport;
  const recus = [];
  nodemailer.createTransport = () => ({ sendMail: async (m) => { recus.push(m); return {}; }, close() {} });
  try {
    assert.equal((await admin.put('/api/settings/courriel', { mode: 'smtp', host: 'smtp.exemple.test', port: 25, securite: 'aucune', from: 'gmao@exemple.test' })).status, 200);
    const { t } = await demande();
    assert.equal((await affecter(t, { prestataire_id: presta.id })).status, 200);
    const r = await resp.post(`/api/taches/${t.id}/envoi-prestataire`, {});
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal(r.body.data.envoi.mode, 'smtp');
    for (let i = 0; i < 20 && !recus.length; i += 1) { await courriel.traiter(); await new Promise((x) => setTimeout(x, 20)); }
    const vers = (m) => m.to.address === 'devis@electricite.exemple.test';
    for (let i = 0; i < 20 && !recus.some(vers); i += 1) { await courriel.traiter(); await new Promise((x) => setTimeout(x, 20)); }
    const pour = recus.filter(vers);
    assert.equal(pour.length, 1);
    recus.splice(0, recus.length, ...pour);
    assert.equal(recus[0].attachments.length, 1);
    assert.equal(recus[0].attachments[0].contentType, 'application/pdf');
    assert.ok(Buffer.isBuffer(recus[0].attachments[0].content));
    assert.ok(recus[0].attachments[0].content.subarray(0, 5).toString() === '%PDF-');
    assert.equal(recus[0].attachments[0].path, undefined, 'aucun chemin de fichier donné à nodemailer');
  } finally {
    nodemailer.createTransport = vraie;
    await admin.put('/api/settings/courriel', { mode: 'test' });
  }
});

// 0.33.0 (« démo », point 1) : hors version prestataire, le bon d'une tâche est celui de sa demande, aux rubriques du bon 3P.
test('bon de travail d’une tâche : bon de sa demande aux rubriques du bon 3P, langue de la personne ou forcée ; droits de l’intervenant', async () => {
  const { d, t } = await demande();
  assert.equal((await affecter(t, { ouvriers: [o1.id], date_prevue: jour(2), heure_debut: '07:30' })).status, 200);
  const b = await brut(resp, `/api/taches/${t.id}/bon`);
  assert.equal(b.status, 200);
  assert.equal(b.type, 'application/pdf');
  assert.match(b.disposition, /^attachment/);
  assert.match(b.disposition, new RegExp(`${d.numero}-bon\\.pdf`));
  assert.equal(b.buf.subarray(0, 5).toString(), '%PDF-');
  const texte = textePdf(b.buf);
  for (const attendu of ['BON DE TRAVAIL', `N° ${d.numero}`, 'Demandé le', 'Urgence', 'Rendez-vous planifié', 'Objet et commentaire', 'Remplacer le néon',
    'Échelle de 3 m.', 'Couper le courant au tableau.', 'Le néon du couloir clignote', 'Clé au bureau 4', 'Avenue de la Gare 1', '07:30',
    'Déroulement du dossier', 'Gestionnaire', 'Personnel et équipe', 'Heures prestées', 'Remarques', 'Instructions', 'Lieu d’enlèvement du matériel',
    'Feedback de la personne chargée des travaux', 'Signature', `BON DE TRAVAIL N° ${d.numero} — Page 1 sur 1`]) assert.ok(texte.includes(attendu), `${attendu}\n${texte}`);
  assert.ok(!texte.includes('Motif interne secret'), 'jamais le motif de la priorité');
  const nl = textePdf((await brut(resp, `/api/taches/${t.id}/bon?langue=nl`)).buf);
  assert.ok(nl.includes('WERKBON') && nl.includes('Toegang en sleutel') && nl.includes('Gepresteerde uren'), nl);
  assert.equal((await brut(o1, `/api/taches/${t.id}/bon`)).status, 200, 'l’ouvrier de la tâche');
  assert.equal((await brut(o2, `/api/taches/${t.id}/bon`)).status, 404, 'un autre ouvrier');
  assert.equal((await brut(agent, `/api/taches/${t.id}/bon`)).status, 403, 'le demandeur');
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'demande.bon' AND entity_id = ?").get(d.id).n, 3);
});

test('bon d’une demande : titre du bon 3P, toutes les tâches pour le service, les siennes pour l’ouvrier, lieu d’enlèvement ; droits', async () => {
  const { d, t } = await demande();
  const t2 = (await resp.post(`/api/demandes/${d.id}/taches`, { titre: 'Évacuer l’ancien néon', lieu_enlevement: 'Dépôt de la rue des Alcyons' })).body.data;
  assert.equal(t2.lieu_enlevement, 'Dépôt de la rue des Alcyons');
  assert.equal((await affecter(t, { ouvriers: [o1.id], date_prevue: jour(3), heure_debut: '08:00' })).status, 200);
  assert.equal((await affecter(t2, { ouvriers: [o2.id], date_prevue: jour(4), heure_debut: '10:00' })).status, 200);
  const cat = getDb().prepare('SELECT c.libelle_fr, m.libelle_fr AS mere FROM demandes d JOIN categories c ON c.id = d.categorie_id LEFT JOIN categories m ON m.id = c.parent_id WHERE d.id = ?').get(d.id);
  const r = await brut(resp, `/api/demandes/${d.id}/bon`);
  assert.equal(r.status, 200);
  const texte = textePdf(r.buf);
  const titre = ['BON DE TRAVAIL', cat.mere, cat.libelle_fr].filter(Boolean).join(' – ');
  assert.ok(texte.includes(titre), `${titre}\n${texte}`);
  for (const attendu of ['Remplacer le néon', 'Évacuer l’ancien néon', 'Dépôt de la rue des Alcyons', '2 tâches']) assert.ok(texte.includes(attendu), `${attendu}\n${texte}`);
  const ouvrier = textePdf((await brut(o1, `/api/demandes/${d.id}/bon`)).buf);
  assert.ok(ouvrier.includes('Remplacer le néon') && !ouvrier.includes('Évacuer l’ancien néon'), 'l’ouvrier ne voit que sa tâche');
  assert.equal((await brut(agent, `/api/demandes/${d.id}/bon`)).status, 403, 'le demandeur');
  const o3 = await person(srv.base, admin, 'o3.pr@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  assert.equal((await brut(o3, `/api/demandes/${d.id}/bon`)).status, 404, 'un ouvrier sans tâche de la demande');
  assert.equal((await brut(gestB, `/api/demandes/${d.id}/bon`)).status, 403, 'autre entité');
  // Une demande sans tâche : la cloison tient sans le contrôle des tâches.
  const seule = (await agent.post('/api/demandes', { lieu_id: lieu, categorie_id: eclairage.id, description: 'Demande encore sans aucune tâche.' })).body.data;
  assert.equal((await brut(resp, `/api/demandes/${seule.id}/bon`)).status, 200, 'le service, avant toute tâche');
  assert.ok(textePdf((await brut(resp, `/api/demandes/${seule.id}/bon`)).buf).includes('Aucune tâche planifiée.'));
  assert.equal((await brut(gestB, `/api/demandes/${seule.id}/bon`)).status, 403, 'autre entité, demande sans tâche');
  assert.equal((await brut(resp, '/api/demandes/999999/bon')).status, 404);
  // Lieu d'enlèvement : modifié, retiré ; texte jamais au journal.
  assert.equal((await resp.put(`/api/taches/${t2.id}`, { lieu_enlevement: 'Atelier' })).body.data.lieu_enlevement, 'Atelier');
  assert.equal((await resp.put(`/api/taches/${t2.id}`, { lieu_enlevement: '' })).body.data.lieu_enlevement, null);
  assert.equal((await resp.put(`/api/taches/${t2.id}`, { lieu_enlevement: 'x'.repeat(201) })).status, 400);
  const journal = getDb().prepare("SELECT details_json FROM audit_log WHERE entity_type = 'tache' AND entity_id = ? ORDER BY id").all(t2.id).map((x) => x.details_json).join(' ');
  assert.ok(!journal.includes('Alcyons') && !journal.includes('Atelier'), journal);
  assert.ok(journal.includes('lieu_enlevement_modifie'), journal);
  assert.equal((await resp.get(`/api/taches/${t2.id}/intervention`)).body.data.tache.lieu_enlevement, null);
});

test('bons de la journée : un bon par demande, par heure, dans la langue de l’ouvrier ; pile du service (tous) ; portée', async () => {
  const j = jour(6);
  const a = await demande();
  const b = await demande();
  const a2 = (await resp.post(`/api/demandes/${a.d.id}/taches`, { titre: 'Contrôler le tableau' })).body.data;
  assert.equal((await affecter(a.t, { ouvriers: [o2.id], date_prevue: j, heure_debut: '13:00' })).status, 200);
  assert.equal((await affecter(a2, { ouvriers: [o2.id], date_prevue: j, heure_debut: '14:00' })).status, 200);
  assert.equal((await affecter(b.t, { ouvriers: [o2.id], date_prevue: j, heure_debut: '08:00' })).status, 200);
  const r = await brut(resp, `/api/taches/bon-du-jour?date=${j}&ouvrier_id=${o2.id}`);
  assert.equal(r.status, 200);
  const texte = textePdf(r.buf);
  assert.ok(texte.includes('WERKBON'), 'langue de l’ouvrier (NL)');
  const i1 = texte.indexOf(b.d.numero);
  const i2 = texte.indexOf(a.d.numero);
  assert.ok(i1 >= 0 && i2 > i1, '08:00 avant 13:00');
  assert.equal(texte.split(`WERKBON Nr. ${a.d.numero} — Pagina 1 van`).length - 1, 1, 'deux tâches du jour, un seul bon pour la demande');
  assert.ok(textePdf((await brut(resp, `/api/taches/bon-du-jour?date=${j}&ouvrier_id=${o2.id}&langue=fr`)).buf).includes('BON DE TRAVAIL'));
  const tous = textePdf((await brut(resp, `/api/taches/bon-du-jour?date=${j}&tous=1&langue=fr`)).buf);
  assert.ok(tous.includes(`BON DE TRAVAIL N° ${a.d.numero}`) && tous.includes(`BON DE TRAVAIL N° ${b.d.numero}`), 'pile du service');
  assert.equal((await brut(o2, `/api/taches/bon-du-jour?date=${j}`)).status, 200, 'l’ouvrier, pour lui-même');
  assert.equal((await brut(o2, `/api/taches/bon-du-jour?date=${j}&tous=1`)).status, 403, 'la pile du service, pas pour l’ouvrier');
  assert.equal((await brut(o1, `/api/taches/bon-du-jour?date=${j}&ouvrier_id=${o2.id}`)).status, 404, 'un ouvrier, pour un autre');
  assert.equal((await brut(agent, `/api/taches/bon-du-jour?date=${j}`)).status, 403, 'le demandeur');
  const vide = textePdf((await brut(o1, `/api/taches/bon-du-jour?date=${jour(9)}`)).buf);
  assert.ok(vide.includes('Aucune tâche prévue ce jour-là.'), vide);
  assert.equal((await brut(gestB, `/api/taches/bon-du-jour?date=${j}&ouvrier_id=${o2.id}`)).status, 404, 'autre entité');
});

test('migration 023 : appliquée une fois, colonnes et tables présentes', () => {
  const db = getDb();
  assert.ok(db.prepare("SELECT 1 FROM schema_migrations WHERE name = '023_etape21a'").get());
  const cols = db.prepare('PRAGMA table_info(demande_taches)').all().map((c) => c.name);
  for (const c of ['prestataire_id', 'prestation_reference', 'cout_prevu_cents', 'cout_reel_cents']) assert.ok(cols.includes(c), c);
  assert.ok(db.prepare('PRAGMA table_info(courriels)').all().some((c) => c.name === 'pieces'));
  for (const t of ['tache_rapports', 'tache_envois']) assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(t), t);
});

// 0.27.0 (point 0) : bon joint au courriel du prestataire regardé (non testé à la recette de la 0.26.0, DV-222) ; heure
// d'impression jj/mm/aaaa hh:mm dans les deux langues, heure de Bruxelles, été comme hiver.
test('bon de travail : heure d’impression jj/mm/aaaa, heure de Bruxelles, FR et NL', () => {
  const { horodatage } = require('../src/services/bon-travail');
  assert.equal(horodatage('fr', new Date('2026-12-07T17:53:00Z')), '07/12/2026 à 18:53');
  assert.equal(horodatage('nl', new Date('2026-12-07T17:53:00Z')), '07/12/2026 om 18:53');
  assert.equal(horodatage('fr', new Date('2026-07-01T06:05:00Z')), '01/07/2026 à 08:05');
});
