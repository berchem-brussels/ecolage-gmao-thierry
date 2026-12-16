/**
 * 0.33.0 (« démo », point 3) : installation d'une salle planifiée par le chef de service. La tâche « installation » de la
 * logistique d'une réservation n'a ni jour ni heure imposés : elle porte une échéance « prête pour » (une heure avant le
 * début, ramenée à la fin de la dernière plage ouvrée de l'entité), deux ouvriers prévus et la durée d'installation de la
 * configuration. Une installation encore confiée à personne est signalée au service la veille de son échéance (une seule
 * fois par échéance). Échéance et ouvriers prévus d'une tâche ; planning des tâches non planifiées ; contrôles.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const logistique = require('../src/services/logistique-salles');
const avis = require('../src/services/avis');

let srv; let admin; let ea; let resa; let resp; let gest; let agent; let ouvrier;
let conf; let serv; let salle;

function prochain(jour, n = 7) {
  let d = new Date(Date.now() + n * 86400000);
  while ((d.getUTCDay() || 7) !== jour) d = new Date(d.getTime() + 86400000);
  return d.toISOString().slice(0, 10);
}
const MARDI = prochain(2, 3);
const plusJours = (date, n) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const valeurs = async (c, liste) => Object.fromEntries((await c.get(`/api/listes-valeurs?liste=${liste}&limit=200`)).body.data.map((v) => [v.code, v.id]));
const SEMAINE = [1, 2, 3, 4, 5].map((jour) => ({ jour, debut: '07:00', fin: '23:00' }));
const demandeDe = (reservationId) => getDb().prepare('SELECT * FROM demandes WHERE reservation_id = ?').get(reservationId);
const tachesDe = (demandeId) => getDb().prepare('SELECT * FROM demande_taches WHERE demande_id = ? ORDER BY rang').all(demandeId);
const avisDe = (userId, objetId) => getDb().prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND evenement = 'tache.installation_non_affectee' AND objet_id = ?")
  .get(userId, objetId).n;
/** Texte d'un PDF de pdfkit (opérateurs TJ, polices de base en Windows-1252). */
function textePdf(buf) {
  const zlib = require('zlib');
  const s = buf.toString('latin1');
  const morceaux = [];
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(s))) {
    const fin = s.indexOf('endstream', m.index + m[0].length);
    let data;
    try { data = zlib.inflateSync(Buffer.from(s.slice(m.index + m[0].length, fin), 'latin1')); } catch (e) { continue; }
    for (const tj of data.toString('latin1').matchAll(/\[([^\]]*)\]\s*TJ/g)) {
      morceaux.push(Buffer.concat([...tj[1].matchAll(/<([0-9a-fA-F]*)>/g)].map((h) => Buffer.from(h[1], 'hex'))).toString('latin1'));
    }
  }
  return morceaux.join(' ');
}
/** Plage ouvrée de l'entité un jour donné ({ o, c } en minutes) ou null. */
const plage = (date) => require('../src/services/logistique-prets').plages(ea.id)(date);

before(async () => {
  srv = await startServer();
  ({ admin, ea } = await setup(srv.base));
  resa = await person(srv.base, admin, 'resa.inst@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  resp = await person(srv.base, admin, 'resp.inst@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.inst@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  agent = await person(srv.base, admin, 'agent.inst@exemple.test', ea.id);
  ouvrier = await person(srv.base, admin, 'ouvrier.inst@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'IN', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  const local = (await resp.post('/api/lieux', { nature: 'local', code: 'IN-1', nom_fr: 'Salle du conseil', nom_nl: 'Raadzaal', parent_id: site.id, type_id: type })).body.data;
  conf = await valeurs(resp, 'configuration_salle');
  serv = await valeurs(resp, 'service_salle');
  const r = await resa.post('/api/salles', { lieu_id: local.id, horaires: SEMAINE, mode_confirmation: 'immediate', prevenance_min_h: 0,
    capacites: [{ configuration_id: conf.reunion, capacite: 24, duree_installation_min: 75 }, { configuration_id: conf.theatre, capacite: 40 }] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  salle = r.body.data;
});
after(() => srv.stop());

test('durée d’installation d’une configuration : rendue par la salle, gardée quand la capacité est renvoyée sans elle, bornée', async () => {
  assert.equal(salle.capacites.find((c) => c.configuration_id === conf.reunion).duree_installation_min, 75);
  assert.equal(salle.capacites.find((c) => c.configuration_id === conf.theatre).duree_installation_min, null);
  const m = await resa.put(`/api/salles/${salle.id}`, { capacites: [{ configuration_id: conf.reunion, capacite: 24 }, { configuration_id: conf.theatre, capacite: 40 }] });
  assert.equal(m.status, 200, JSON.stringify(m.body));
  assert.equal(m.body.data.capacites.find((c) => c.configuration_id === conf.reunion).duree_installation_min, 75, 'gardée');
  assert.equal((await resa.put(`/api/salles/${salle.id}`, { capacites: [{ configuration_id: conf.reunion, capacite: 24, duree_installation_min: 10 }] })).status, 400);
});

test('échéance « prête pour » : une heure avant le début, dans la plage ouvrée de l’entité ; sinon la fin de la dernière plage', () => {
  const h = plage(MARDI);
  assert.ok(h, 'le mardi est ouvré dans l’entité de test');
  // Début à 9:00 dans la plage : 8:00 si l'entité ouvre avant, sinon la fin de la veille ouvrée.
  const huit = 8 * 60;
  const attendu9 = huit >= h.o ? `${MARDI} ${hhmm(Math.min(h.c, huit))}` : null;
  if (attendu9) assert.equal(logistique.echeanceInstallation({ entite_id: ea.id, date: MARDI, heure_debut: '09:00' }), attendu9);
  // Début à 19:00 : la salle doit être prête avant la fin de la journée des ouvriers.
  assert.equal(logistique.echeanceInstallation({ entite_id: ea.id, date: MARDI, heure_debut: '19:00' }), `${MARDI} ${hhmm(Math.min(h.c, 18 * 60))}`);
  // Début très tôt (avant l'ouverture) : la fin de la dernière plage ouvrée qui précède.
  const tot = logistique.echeanceInstallation({ entite_id: ea.id, date: MARDI, heure_debut: hhmm(Math.max(60, h.o - 30)) });
  assert.ok(tot < `${MARDI} 00:00`, tot);
  let veille = plusJours(MARDI, -1);
  while (!plage(veille)) veille = plusJours(veille, -1);
  assert.equal(tot, `${veille} ${hhmm(plage(veille).c)}`);
});

let installation;
test('logistique : installation sans jour ni heure, échéance, deux ouvriers prévus, durée de la configuration ; dans le planning, à échéance d’abord', async () => {
  const r = await agent.post('/api/reservations', { salle_id: salle.id, date: MARDI, heure_debut: '19:00', heure_fin: '21:00', objet: 'Conseil', nombre: 20,
    configuration_id: conf.reunion, services: [serv.installation, serv.nettoyage] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const d = demandeDe(r.body.data.id);
  assert.ok(d, 'demande de logistique');
  const [t, nettoyage] = tachesDe(d.id);
  assert.deepEqual([t.date_prevue, t.heure_debut, t.duree_estimee_min, t.ouvriers_prevus], [null, null, 75, 2]);
  assert.equal(t.echeance, logistique.echeanceInstallation({ entite_id: ea.id, date: MARDI, heure_debut: '19:00' }));
  assert.equal(nettoyage.date_prevue, MARDI, 'le nettoyage reste daté');
  assert.equal(nettoyage.echeance, null);
  installation = { d, t, r: r.body.data };
  // Le bon de travail le dit aussi : échéance, ouvriers prévus, une ligne par ouvrier prévu.
  const bon = await fetch(`${srv.base}/api/demandes/${d.id}/bon`, { headers: { Cookie: gest.cookie } });
  assert.equal(bon.status, 200);
  const texte = textePdf(Buffer.from(await bon.arrayBuffer()));
  assert.ok(texte.includes('prête pour') && texte.includes('2 ouvriers prévus'), texte);
  const f = (await gest.get(`/api/taches/${t.id}`)).body.data;
  assert.equal(f.echeance, t.echeance);
  assert.equal(f.ouvriers_prevus, 2);
  // Planning : dans les tâches non planifiées, avec l'échéance, devant celles qui n'en ont pas.
  await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: d.categorie_id, lieu_id: d.lieu_id, priorite: 'P4' });
  const sans = (await agent.post('/api/demandes', { lieu_id: d.lieu_id, categorie_id: d.categorie_id, description: 'Une demande sans échéance de tâche.' })).body.data;
  await resp.post(`/api/demandes/${sans.id}/qualifier`, { categorie_id: d.categorie_id, lieu_id: d.lieu_id, priorite: 'P1' });
  await resp.post(`/api/demandes/${sans.id}/taches`, { titre: 'Tâche sans échéance' });
  const p = (await gest.get(`/api/planning?du=${MARDI}&au=${MARDI}`)).body.data;
  const np = p.non_planifiees;
  const i = np.findIndex((x) => x.id === t.id);
  assert.ok(i >= 0, 'installation non planifiée');
  assert.equal(np[i].echeance, t.echeance);
  assert.equal(np[i].ouvriers_prevus, 2);
  assert.ok(i < np.findIndex((x) => x.titre === 'Tâche sans échéance'), 'à échéance d’abord, même devant une P1');
});

test('alerte : installation confiée à personne, signalée au service au début de la dernière journée ouvrée avant l’échéance, une fois ; affectée : rien', async () => {
  const { t, d } = installation;
  const jour = t.echeance.slice(0, 10);
  let veille = plusJours(jour, -1);
  while (!plage(veille)) veille = plusJours(veille, -1);
  const local = (date, m) => {
    // Heure locale de Bruxelles → instant ; l'écart d'hiver ou d'été se retrouve en essayant les deux.
    for (const off of ['+01:00', '+02:00']) {
      const x = new Date(`${date}T${hhmm(m)}:00${off}`);
      if (require('../src/services/gardes').maintenantLocal(x) === `${date} ${hhmm(m)}`) return x;
    }
    throw new Error('heure locale introuvable');
  };
  const avant = local(veille, plage(veille).o - 1);
  assert.equal(avis.verifierInstallations(avant), 0, 'pas encore');
  const pendant = local(veille, plage(veille).o + 5);
  assert.equal(avis.verifierInstallations(pendant), 1, 'signalée');
  assert.equal(avisDe(gest.id, d.id), 1, 'au gestionnaire');
  assert.equal(avisDe(resp.id, d.id), 1, 'au responsable');
  assert.equal(avisDe(ouvrier.id, d.id), 0, 'jamais à l’ouvrier');
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM courriels WHERE user_id = ? AND evenement = 'tache.installation_non_affectee'").get(gest.id).n, 1, 'courriel');
  assert.equal(avis.verifierInstallations(pendant), 0, 'une seule fois');
  // Échéance changée : signalée de nouveau ; une tâche affectée ne l'est plus.
  const nouvelle = `${jour} 07:30`;
  assert.equal((await resp.put(`/api/taches/${t.id}`, { echeance: nouvelle })).status, 200);
  assert.equal(getDb().prepare('SELECT echeance_signalee FROM demande_taches WHERE id = ?').get(t.id).echeance_signalee, null);
  assert.equal(avis.verifierInstallations(pendant), 1, 'nouvelle échéance');
  await resp.put(`/api/taches/${t.id}`, { echeance: `${jour} 07:00` });
  assert.equal((await resp.put(`/api/taches/${t.id}/affectation`, { ouvriers: [ouvrier.id] })).status, 200);
  assert.equal(avis.verifierInstallations(pendant), 0, 'affectée : rien');
});

test('contrôles : échéance au bon format et date qui existe, ouvriers prévus de 1 à 10 ; journal', async () => {
  const { t } = installation;
  for (const echeance of ['2026-02-30 08:00', '2026-12-15 8:00', '2026-12-15T08:00', '2026-13-01 08:00']) {
    assert.equal((await resp.put(`/api/taches/${t.id}`, { echeance })).status, 400, echeance);
  }
  for (const n of [0, 11, 1.5]) assert.equal((await resp.put(`/api/taches/${t.id}`, { ouvriers_prevus: n })).status, 400, String(n));
  const ok = await resp.put(`/api/taches/${t.id}`, { ouvriers_prevus: 3, echeance: null });
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.deepEqual([ok.body.data.ouvriers_prevus, ok.body.data.echeance], [3, null]);
  const j = getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'tache.update' AND entity_id = ? ORDER BY id DESC").get(t.id);
  assert.match(j.details_json, /"ouvriers_prevus":3/);
  assert.equal((await agent.put(`/api/taches/${t.id}`, { ouvriers_prevus: 2 })).status, 403, 'le demandeur');
});

// 0.33.0 (« démo », point 4) : ajustement léger de la disposition par le demandeur ; disposition fixe (mariage).
test('ajustement : enregistré, rendu par la fiche, écrit dans la demande de logistique, la consigne, la fiche d’intervention et le bon ; fixe : refusé', async () => {
  const a = { tables: 8, chaises: 30, public_fond: 1, ecran: 'devant' };
  const r = await agent.post('/api/reservations', { salle_id: salle.id, date: MARDI, heure_debut: '14:00', heure_fin: '15:00', objet: 'Commission', nombre: 20,
    configuration_id: conf.reunion, services: [serv.installation], ajustement: a });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual(r.body.data.ajustement, a);
  assert.equal(r.body.data.ajust_tables, undefined, 'colonnes brutes non rendues');
  const d = demandeDe(r.body.data.id);
  assert.match(d.description, /Ajusté : 8 tables, 30 chaises, public au fond, écran devant\./);
  const [t] = tachesDe(d.id);
  assert.equal(t.consignes.split('\n')[0], 'Ajusté : 8 tables, 30 chaises, public au fond, écran devant');
  const f = (await gest.get(`/api/taches/${t.id}/intervention`)).body.data;
  assert.deepEqual(f.demande.mise_en_place.ajustement, a);
  const texte = textePdf(Buffer.from(await (await fetch(`${srv.base}/api/demandes/${d.id}/bon`, { headers: { Cookie: gest.cookie } })).arrayBuffer()));
  // Dans le commentaire (description de la demande) et dans la mise en place ; pas répété dans les instructions.
  assert.equal(texte.split('8 tables, 30 chaises, public au fond, écran devant').length - 1, 2, texte);
  const nl = textePdf(Buffer.from(await (await fetch(`${srv.base}/api/demandes/${d.id}/bon?langue=nl`, { headers: { Cookie: gest.cookie } })).arrayBuffer()));
  assert.ok(nl.includes('8 tafels, 30 stoelen, publiek achteraan, scherm vooraan'), nl);
  const j = getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'reservation.create' AND entity_id = ?").get(r.body.data.id).details_json;
  assert.match(j, /"ajustement":1/);
  // Vide : pas d'ajustement ; valeur inconnue : 400.
  const vide = await agent.post('/api/reservations', { salle_id: salle.id, date: MARDI, heure_debut: '16:00', heure_fin: '16:30', objet: 'Point', nombre: 4,
    configuration_id: conf.reunion, ajustement: { tables: null, chaises: null, public_fond: null, ecran: null } });
  assert.equal(vide.status, 201, JSON.stringify(vide.body));
  assert.equal(vide.body.data.ajustement, null);
  assert.equal((await agent.post('/api/reservations', { salle_id: salle.id, date: MARDI, heure_debut: '17:00', heure_fin: '17:30', objet: 'Point', nombre: 4,
    configuration_id: conf.reunion, ajustement: { ecran: 'plafond' } })).status, 400);
  // Disposition fixe : la fiche le dit, l'ajustement est refusé, la réservation telle quelle passe.
  const m = await resa.put(`/api/salles/${salle.id}`, { capacites: [{ configuration_id: conf.reunion, capacite: 24 }, { configuration_id: conf.theatre, capacite: 40, fixe: 1 }] });
  assert.equal(m.status, 200, JSON.stringify(m.body));
  assert.equal(m.body.data.capacites.find((c) => c.configuration_id === conf.theatre).fixe, 1);
  assert.equal(m.body.data.capacites.find((c) => c.configuration_id === conf.reunion).fixe, 0);
  const fixe = await agent.post('/api/reservations', { salle_id: salle.id, date: MARDI, heure_debut: '17:00', heure_fin: '17:30', objet: 'Mariage', nombre: 30,
    configuration_id: conf.theatre, ajustement: { chaises: 10 } });
  assert.equal(fixe.status, 409);
  assert.equal(fixe.body.code, 'RESERVATION_DISPOSITION_FIXE');
  assert.equal((await agent.post('/api/reservations', { salle_id: salle.id, date: MARDI, heure_debut: '17:00', heure_fin: '17:30', objet: 'Mariage', nombre: 30,
    configuration_id: conf.theatre })).status, 201);
});

// 0.33.1 (D1 de la recette de la 0.33.0) : le bon d'une installation réelle (consigne, plan, ajustement, écran et
// ordinateur, deux ouvriers, accès et clé, adresse) tient sur une page, feedback et signature compris.
test('bon d’une installation complète : une seule page, feedback et signature compris (D1)', async () => {
  const db = getDb();
  const local = db.prepare('SELECT lieu_id FROM salles WHERE id = ?').get(salle.id).lieu_id;
  const site = db.prepare('SELECT parent_id FROM lieux WHERE id = ?').get(local).parent_id;
  assert.equal((await resp.put(`/api/lieux/${site}`, { adresse: 'Rue Fictive 1', code_postal: '9999', commune: 'Démoville / Demostad' })).status, 200);
  assert.equal((await resp.put(`/api/lieux/${local}`, { acces: 'Clé au bureau de l’accueil (démo), entrée par la porte latérale' })).status, 200);
  const consigne = 'Tables en U pour 24 : huit places au fond, président au centre, huit de chaque côté ; place libre au milieu du U pour l’écran du service informatique (démo).';
  const m = await resa.put(`/api/salles/${salle.id}`, { capacites: [{ configuration_id: conf.reunion, capacite: 24, duree_installation_min: 75, consigne_fr: consigne,
    consigne_nl: 'Tafels in U-vorm voor 24: acht plaatsen achteraan, voorzitter in het midden, acht aan elke kant; vrije plaats in het midden van de U voor het scherm van de informaticadienst (demo).' },
    { configuration_id: conf.theatre, capacite: 40, fixe: 1 }] });
  assert.equal(m.status, 200, JSON.stringify(m.body));
  const fd = new FormData();
  fd.append('fichier', new Blob([require('fs').readFileSync(require('path').join(__dirname, '../src/demo/plans/plan-conseil-u24.png'))], { type: 'image/png' }), 'plan.png');
  const p = await fetch(`${srv.base}/api/salles/${salle.id}/plans/${conf.reunion}`, { method: 'POST', headers: { Cookie: resa.cookie, 'X-CSRF-Token': resa.csrf }, body: fd });
  assert.equal(p.status, 200, await p.text());
  const r = await agent.post('/api/reservations', { salle_id: salle.id, date: MARDI, heure_debut: '10:00', heure_fin: '12:00', objet: 'Recette', nombre: 20,
    configuration_id: conf.reunion, services: [serv.installation, serv.informatique], ajustement: { chaises: 20, public_fond: 1, ecran: 'devant' } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const d = demandeDe(r.body.data.id);
  const [t] = tachesDe(d.id);
  const second = await person(srv.base, admin, 'ouvrier2.inst@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  const a = await resp.put(`/api/taches/${t.id}/affectation`, { ouvriers: [ouvrier.id, second.id], equipe_id: null, date_prevue: MARDI, heure_debut: null, duree_estimee_min: 75 });
  assert.equal(a.status, 200, JSON.stringify(a.body));
  // 0.33.1 (R3) : planifiée, la tâche garde dans le planning son échéance et ses ouvriers prévus.
  const pl = (await gest.get(`/api/planning?du=${MARDI}&au=${MARDI}`)).body.data.taches.find((x) => x.id === t.id);
  assert.deepEqual([pl.echeance, pl.ouvriers_prevus], [t.echeance, 2]);
  for (const langue of ['fr', 'nl']) {
    const buf = Buffer.from(await (await fetch(`${srv.base}/api/demandes/${d.id}/bon?langue=${langue}`, { headers: { Cookie: gest.cookie } })).arrayBuffer());
    if (process.env.BON_APERCU) require('fs').writeFileSync(`${process.env.BON_APERCU}-${langue}.pdf`, buf);
    const pages = (buf.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
    const texte = textePdf(buf);
    assert.equal(pages, 1, `${langue} : ${pages} pages`);
    assert.ok(texte.includes(langue === 'nl' ? 'Feedback' : 'Feedback de la personne') && texte.includes(langue === 'nl' ? 'Handtekening' : 'Signature'), texte);
    // La consigne de la tâche (écrite en français) n'est pas répétée sous la mise en place du bon néerlandais.
    if (langue === 'nl') assert.ok(!texte.includes('Tables en U pour 24'), texte);
  }
});

// 0.33.1 (R2 de la recette de la 0.33.0) : un ajustement demande l'installation, comme les éléments à installer.
test('ajustement sans « Installation de la salle » cochée : le service est ajouté, la demande de logistique porte l’installation', async () => {
  const r = await agent.post('/api/reservations', { salle_id: salle.id, date: MARDI, heure_debut: '12:30', heure_fin: '13:30', objet: 'Ajustée', nombre: 10,
    configuration_id: conf.reunion, ajustement: { chaises: 10 } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.deepEqual(r.body.data.services.map((x) => x.code), ['installation']);
  const d = demandeDe(r.body.data.id);
  assert.ok(d, 'demande de logistique');
  assert.match(tachesDe(d.id)[0].consignes, /Ajusté : 10 chaises/);
  // Sans ajustement ni élément : aucun service ajouté.
  const sans = await agent.post('/api/reservations', { salle_id: salle.id, date: MARDI, heure_debut: '13:30', heure_fin: '14:00', objet: 'Telle quelle', nombre: 10,
    configuration_id: conf.reunion });
  assert.equal(sans.status, 201, JSON.stringify(sans.body));
  assert.deepEqual(sans.body.data.services, []);
});
