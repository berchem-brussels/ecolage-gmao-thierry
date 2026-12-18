/**
 * Sortie et retour du matériel prêté (0.31.0, étape 26 ; MAT-04 à MAT-06, LNG-06) : demande de logistique et ses tâches
 * à l'accord d'un prêt, annulée avec lui ; remise (quantités sorties, unités, personne qui reçoit), signature, bon de prêt
 * PDF dans la langue de l'emprunteur ; retour article par article (manquant, abîmé, état de chaque unité), chiffré au
 * barème, matériel hors service, demande de réparation, photos ; rappel de retour et retard ; journal sans texte libre ;
 * cloison ; MCP.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { png, jpeg } = require('./fixtures');
const { getDb } = require('../src/database');

let srv;
let admin;
let ea;
let eb;
let resp;
let resa;
let agent;
let agentNl;
let respB;
let local;
let stockage;
let chaises;
let sono;
let tonnelles;

const call = async (c, name, args = {}) => JSON.parse((await c.mcp('tools/call', { name, arguments: args })).body.result.content[0].text);
const journal = (action, id) => getDb().prepare('SELECT details_json FROM audit_log WHERE action = ? AND entity_id = ? ORDER BY id').all(action, id).map((x) => JSON.parse(x.details_json));
const notifs = (userId, ev) => getDb().prepare('SELECT * FROM notifications WHERE user_id = ? AND evenement = ? ORDER BY id').all(userId, ev);
const local8 = (d) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Brussels', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const jour = (n) => local8(new Date(Date.now() + n * 86400000));
const image = (buf = png({ width: 300, height: 120 })) => `data:image/png;base64,${buf.toString('base64')}`;

async function deposer(c, pretId, articleId = null) {
  const body = new FormData();
  body.append('fichier', new Blob([jpeg()], { type: 'image/jpeg' }), 'photo.jpg');
  const q = articleId ? `?article_id=${articleId}` : '';
  const res = await fetch(`${srv.base}/api/prets/${pretId}/photos${q}`, { method: 'POST', headers: { Cookie: c.cookie, 'X-CSRF-Token': c.csrf }, body });
  return { status: res.status, body: await res.json() };
}

/** Prêt accordé : demandé par c, accordé par resa. */
async function pretAccorde(c, extra = {}) {
  const r = await c.post('/api/prets', { debut: `${jour(3)} 10:00`, fin: `${jour(4)} 18:00`, objet: 'Fête de quartier', mode: 'retrait',
    lignes: [{ article_id: chaises.id, quantite: 40 }], ...extra });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const a = await resa.post(`/api/prets/${r.body.data.id}/confirmer`, {});
  assert.equal(a.status, 200, JSON.stringify(a.body));
  return a.body.data;
}

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.retour@exemple.test', ea.id, [[ea.id, 'responsable']]);
  resa = await person(srv.base, admin, 'resa.retour@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  agent = await person(srv.base, admin, 'agent.retour@exemple.test', ea.id);
  agentNl = await person(srv.base, admin, 'agentnl.retour@exemple.test', ea.id);
  respB = await person(srv.base, admin, 'resp.retourb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  getDb().prepare("UPDATE users SET preferred_lang = 'nl' WHERE id = ?").run(agentNl.id);
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'RT', nom_fr: 'Dépôt', nom_nl: 'Depot' })).body.data;
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  local = (await resp.post('/api/lieux', { nature: 'local', code: 'RT-1', nom_fr: 'Salle des fêtes', nom_nl: 'Feestzaal', parent_id: site.id, type_id: type })).body.data;
  stockage = (await resp.post('/api/lieux', { nature: 'local', code: 'RT-2', nom_fr: 'Réserve', nom_nl: 'Reserve', parent_id: site.id, type_id: type })).body.data;
  chaises = (await resa.post('/api/materiel', { code: 'CH', nom_fr: 'Chaise pliante', nom_nl: 'Klapstoel', suivi: 'quantite', quantite_totale: 300, preparation_h: 2,
    retour_h: 1, lieu_stockage_id: stockage.id, bareme_manque_cents: 2500, bareme_degat_cents: 800, conditions_fr: 'Rendre propre.', conditions_nl: 'Proper terugbrengen.' })).body.data;
  sono = (await resa.post('/api/materiel', { code: 'SO', nom_fr: 'Sono', nom_nl: 'Geluid', suivi: 'unite', unites: ['S1', 'S2', 'S3'], bareme_degat_cents: 15000 })).body.data;
  tonnelles = (await resa.post('/api/materiel', { code: 'TO', nom_fr: 'Tonnelle', nom_nl: 'Partytent', suivi: 'quantite', quantite_totale: 30 })).body.data;
  assert.ok(chaises && sono && tonnelles, 'catalogue prêt');
  assert.equal(chaises.bareme_manque_cents, 2500, 'barème gardé');
});
after(() => srv.stop());

let p1;
test('MAT-04 : prêt accordé proche : demande de logistique « À qualifier » et ses tâches datées ; service averti ; journal', async () => {
  p1 = await pretAccorde(agent, { mode: 'livraison', lieu_id: local.id, remarque: 'Grille côté parc', lignes: [{ article_id: chaises.id, quantite: 40 }, { article_id: tonnelles.id, quantite: 2 }] });
  assert.ok(p1.logistique, 'demande de logistique créée à l’accord');
  const d = getDb().prepare('SELECT * FROM demandes WHERE pret_id = ?').get(p1.id);
  assert.deepEqual([d.etat, d.demandeur_id, d.lieu_id], ['a_qualifier', agent.id, local.id]);
  assert.match(d.description, /Logistique du prêt AA-PR-\d{4}-\d{5}.*40 × Chaise pliante, 2 × Tonnelle/);
  const t = getDb().prepare('SELECT rang, titre, date_prevue, heure_debut, duree_estimee_min, consignes FROM demande_taches WHERE demande_id = ? ORDER BY rang').all(d.id);
  assert.deepEqual(t.map((x) => x.titre.split(' · ')[0]), ['Préparation du matériel', 'Livraison du matériel', 'Reprise du matériel', 'Contrôle et rangement du matériel']);
  // Livraison et reprise à l'heure du prêt ; préparation et rangement dans l'horaire de l'entité (0.31.1, R1) : leurs
  // dates dépendent du jour de la semaine, contrôlées sans date fixe ici et avec des dates fixes dans le test du plan.
  assert.deepEqual(t.slice(1, 3).map((x) => `${x.date_prevue} ${x.heure_debut} ${x.duree_estimee_min}`), [`${jour(3)} 09:00 60`, `${jour(4)} 18:00 60`]);
  const plage = (x) => { const h = Number(x.heure_debut.slice(0, 2)) * 60 + Number(x.heure_debut.slice(3, 5)); return [h, h + x.duree_estimee_min]; };
  for (const x of [t[0], t[3]]) {
    const [deb, fin] = plage(x);
    assert.ok(deb >= 8 * 60 && fin <= 16 * 60 + 30, `${x.titre} dans l'horaire : ${x.heure_debut}`);
    assert.ok(![0, 6].includes(new Date(`${x.date_prevue}T12:00:00Z`).getUTCDay()), `${x.titre} un jour ouvré : ${x.date_prevue}`);
  }
  assert.ok(`${t[0].date_prevue} ${t[0].heure_debut}` < `${jour(3)} 09:00`, 'préparation finie avant la livraison');
  assert.ok(`${t[3].date_prevue} ${t[3].heure_debut}` >= `${jour(4)} 19:00` || t[3].date_prevue > jour(4), 'rangement après la reprise');
  assert.equal(t[0].consignes, 'Grille côté parc');
  assert.ok(notifs(resp.id, 'demande.nouvelle').some((n) => n.objet_id === d.id), 'le service technique est averti');
  assert.equal(journal('demande.create', d.id)[0].pret_id, p1.id);
  assert.equal(journal('tache.create', getDb().prepare('SELECT id FROM demande_taches WHERE demande_id = ? AND rang = 1').get(d.id).id)[0].auto, 'pret');
  // Une seule par prêt : un second passage ne crée rien et ne lève rien.
  assert.equal(require('../src/services/logistique-prets').genererPour(p1.id), null);
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM demandes WHERE pret_id = ?').get(p1.id).n, 1);
});

test('MAT-04, R1 (0.31.1) : préparation et rangement placés dans l’horaire de l’entité, jamais à 05:00 ni le soir', () => {
  const { plan } = require('../src/services/logistique-prets');
  const e = chaises.entite_id;
  const maintenant = new Date('2027-01-04T10:00:00Z');
  const h = (pl) => pl.map((x) => `${x.cle} ${x.debut} ${x.duree}`);
  // Retrait le mercredi 13/01/2027 de 09:00 à 18:00, préparation et retour de 24 h (bornés à 4 h) : la préparation
  // ne tient pas entre 08:00 et 09:00, elle va la veille de 12:30 à 16:30 ; le rangement le lendemain à 08:00.
  assert.deepEqual(h(plan({ entite_id: e, mode: 'retrait', debut: '2027-01-13 09:00', fin: '2027-01-13 18:00' }, [{ preparation_h: 24, retour_h: 24 }], maintenant)),
    ['preparation 2027-01-12 12:30 240', 'rangement 2027-01-14 08:00 240']);
  // Lundi 11/01 à 08:30 : la préparation de 2 h va le vendredi d'avant (le week-end n'est pas ouvré).
  assert.deepEqual(h(plan({ entite_id: e, mode: 'retrait', debut: '2027-01-11 08:30', fin: '2027-01-11 12:00' }, [{ preparation_h: 2, retour_h: 1 }], maintenant)),
    ['preparation 2027-01-08 14:30 120', 'rangement 2027-01-11 12:00 60']);
  // Livraison : livraison et reprise à l'heure du prêt ; rangement d'une heure après la reprise de 15:00 à 16:00, qui
  // finirait à 17:00 : le jour ouvré suivant à 08:00.
  assert.deepEqual(h(plan({ entite_id: e, mode: 'livraison', debut: '2027-01-13 10:00', fin: '2027-01-13 15:00' }, [{ preparation_h: 2, retour_h: 1 }], maintenant)),
    ['preparation 2027-01-12 14:30 120', 'livraison 2027-01-13 09:00 60', 'reprise 2027-01-13 15:00 60', 'rangement 2027-01-14 08:00 60']);
  // Prêt accordé au dernier moment : jamais dans le passé (prochain quart d'heure).
  const tard = plan({ entite_id: e, mode: 'retrait', debut: '2027-01-04 12:00', fin: '2027-01-04 14:00' }, [{ preparation_h: 4, retour_h: 1 }], new Date('2027-01-04T10:05:00Z'));
  assert.equal(tard[0].debut, '2027-01-04 11:15', 'prochain quart d’heure, à 11:05 heure de Bruxelles');
});

test('MAT-04 : retrait : préparation et rangement seulement, au lieu de stockage ; prêt lointain : rien avant 14 jours, puis par le contrôle', async () => {
  const p = await pretAccorde(agent);
  const d = getDb().prepare('SELECT * FROM demandes WHERE pret_id = ?').get(p.id);
  assert.equal(d.lieu_id, stockage.id, 'lieu de stockage de l’article');
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM demande_taches WHERE demande_id = ?').get(d.id).n, 2);
  const loin = await pretAccorde(agent, { debut: `${jour(30)} 10:00`, fin: `${jour(31)} 10:00`, lignes: [{ article_id: chaises.id, quantite: 5 }] });
  assert.equal(loin.logistique, null, 'pas encore de logistique à 30 jours');
  const logistique = require('../src/services/logistique-prets');
  assert.equal(logistique.generer(new Date(Date.now() + 20 * 86400000)), 1, 'créée par le contrôle quand le prêt approche');
  assert.ok(getDb().prepare('SELECT 1 FROM demandes WHERE pret_id = ?').get(loin.id));
  assert.equal(logistique.generer(new Date(Date.now() + 20 * 86400000)), 0, 'jamais recréée');
  // Retrait d'un article sans lieu de stockage : pas de lieu, pas de demande (le journal du conteneur le dit).
  const sansLieu = await pretAccorde(agent, { lignes: [{ article_id: tonnelles.id, quantite: 1 }] });
  assert.equal(sansLieu.logistique, null);
});

test('MAT-04 : le prêt annulé annule sa demande de logistique et ses tâches', async () => {
  const p = await pretAccorde(agent, { lignes: [{ article_id: chaises.id, quantite: 1 }] });
  const r = await agent.post(`/api/prets/${p.id}/annuler`, {});
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const d = getDb().prepare('SELECT id, etat FROM demandes WHERE pret_id = ?').get(p.id);
  assert.equal(d.etat, 'annulee');
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM demande_taches WHERE demande_id = ? AND etat <> 'annulee'").get(d.id).n, 0);
});

let p2;
test('MAT-06 : remise : quantités sorties, unités, personne qui reçoit ; prêt « remis », plus annulable ; journal sans nom', async () => {
  p2 = await pretAccorde(agent, { lignes: [{ article_id: chaises.id, quantite: 30 }, { article_id: sono.id, quantite: 2 }] });
  assert.equal(p2.peut_remettre, 1);
  assert.equal(p2.peut_annuler, 1);
  assert.equal((await agent.post(`/api/prets/${p2.id}/remise`, { remis_a: 'Jean Dupont' })).status, 403, 'le demandeur ne remet pas');
  const [s1, s2, s3] = (await resa.get(`/api/materiel/${sono.id}`)).body.data.unites;
  assert.equal((await resa.post(`/api/prets/${p2.id}/remise`, { remis_a: 'Jean Dupont', lignes: [{ article_id: sono.id, quantite_sortie: 2, unites: [s1.id] }] })).body.code,
    'PRET_UNITES', 'une unité de moins que la quantité sortie');
  assert.equal((await resa.post(`/api/prets/${p2.id}/remise`, { remis_a: 'Jean Dupont', lignes: [{ article_id: chaises.id, quantite_sortie: 31 }] })).body.code, 'PRET_SORTIE');
  assert.equal((await resa.post(`/api/prets/${p2.id}/remise`, { remis_a: 'J' })).status, 400);
  const r = await resa.post(`/api/prets/${p2.id}/remise`, { remis_a: 'Jean Dupont',
    lignes: [{ article_id: chaises.id, quantite_sortie: 28 }, { article_id: sono.id, quantite_sortie: 2, unites: [s1.id, s2.id] }] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  p2 = r.body.data;
  assert.deepEqual([p2.etat, p2.remis_a, p2.peut_annuler, p2.peut_rendre], ['remis', 'Jean Dupont', 0, 1]);
  assert.deepEqual(p2.lignes.map((l) => [l.code, l.quantite_sortie, l.unites.map((u) => u.numero)]), [['CH', 28, []], ['SO', 2, ['S1', 'S2']]]);
  const j = journal('pret.remise', p2.id)[0];
  assert.deepEqual(j.lignes, [[chaises.id, 28], [sono.id, 2]]);
  assert.ok(!JSON.stringify(j).includes('Dupont'));
  assert.equal((await agent.post(`/api/prets/${p2.id}/annuler`, {})).body.code, 'PRET_ETAT');
  // Une unité sortie ne sort pas avec un autre prêt ; la fiche de l'article le dit.
  assert.equal((await resa.get(`/api/materiel/${sono.id}`)).body.data.unites.find((u) => u.id === s1.id).sortie, 1);
  const autre = await pretAccorde(agent, { lignes: [{ article_id: sono.id, quantite: 1 }] });
  assert.equal((await resa.post(`/api/prets/${autre.id}/remise`, { remis_a: 'Marie', lignes: [{ article_id: sono.id, unites: [s1.id] }] })).body.code, 'PRET_UNITES');
  assert.equal((await resa.post(`/api/prets/${autre.id}/remise`, { remis_a: 'Marie', lignes: [{ article_id: sono.id, unites: [s3.id] }] })).status, 200);
  // Trop tôt : plus de sept jours avant le début.
  const loin = await pretAccorde(agent, { debut: `${jour(20)} 10:00`, fin: `${jour(20)} 18:00`, lignes: [{ article_id: tonnelles.id, quantite: 1 }] });
  assert.equal(loin.peut_remettre, 0);
  assert.equal((await resa.post(`/api/prets/${loin.id}/remise`, { remis_a: 'Marie' })).body.code, 'PRET_REMISE_TROP_TOT');
});

test('MAT-06 : signature de la remise sur l’écran ; image pour qui gère seulement ; figée hors de l’état du moment', async () => {
  assert.equal((await resa.post(`/api/prets/${p2.id}/signature`, { moment: 'retour', signataire: 'Jean Dupont', image: image() })).body.code, 'PRET_SIGNATURE_FIGEE');
  assert.equal((await agent.post(`/api/prets/${p2.id}/signature`, { moment: 'remise', signataire: 'Jean Dupont', image: image() })).status, 403);
  const r = await resa.post(`/api/prets/${p2.id}/signature`, { moment: 'remise', signataire: 'Jean Dupont', image: image() });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.data.signatures.remise.signataire, 'Jean Dupont');
  const f = await fetch(`${srv.base}/api/prets/${p2.id}/signature/remise/fichier`, { headers: { Cookie: resa.cookie } });
  assert.equal(f.status, 200);
  assert.equal(f.headers.get('content-type'), 'image/png');
  assert.equal((await fetch(`${srv.base}/api/prets/${p2.id}/signature/remise/fichier`, { headers: { Cookie: agent.cookie } })).status, 403);
  assert.equal(journal('pret.signature', p2.id)[0].moment, 'remise');
  assert.ok(!JSON.stringify(journal('pret.signature', p2.id)).includes('Dupont'));
});

test('MAT-02 : un prêt remis retient la quantité sortie ; en retard, jusqu’à maintenant', async () => {
  const d = (await agent.get(`/api/materiel/${chaises.id}/disponibilite?debut=${jour(3)}%2012:00&fin=${jour(3)}%2013:00`)).body.data;
  assert.ok(d.prets.length === 0 && d.disponible <= 300 - 28, 'les 28 chaises sorties manquent');
});

test('MAT-05 : retour article par article : chiffré au barème, manquant et abîmé hors service, demande de réparation, avis, journal', async () => {
  const [s1, s2] = p2.lignes.find((l) => l.code === 'SO').unites;
  assert.equal((await resa.post(`/api/prets/${p2.id}/retour`, { lignes: [{ article_id: chaises.id, quantite_manquante: 20, quantite_abimee: 10 }] })).body.code, 'PRET_RETOUR');
  const avant = (await resa.get(`/api/materiel/${chaises.id}`)).body.data.hors_service;
  const r = await resa.post(`/api/prets/${p2.id}/retour`, { remarque: 'Rendu par le comité', reparation: 1,
    lignes: [{ article_id: chaises.id, quantite_manquante: 2, quantite_abimee: 3 }, { article_id: sono.id, unites: [{ unite_id: s2.unite_id, etat: 'abime' }] }] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const p = r.body.data;
  assert.equal(p.etat, 'rendu');
  const ch = p.lignes.find((l) => l.code === 'CH');
  assert.deepEqual([ch.quantite_manquante, ch.quantite_abimee, ch.montant_cents], [2, 3, 2 * 2500 + 3 * 800]);
  const so = p.lignes.find((l) => l.code === 'SO');
  assert.deepEqual(so.unites.map((u) => [u.numero, u.etat_retour]), [[s1.numero, 'complet'], [s2.numero, 'abime']]);
  assert.equal(so.montant_cents, 15000);
  assert.equal(p.montant_cents, 2 * 2500 + 3 * 800 + 15000);
  assert.equal((await resa.get(`/api/materiel/${chaises.id}`)).body.data.hors_service, avant + 5, 'manquant et abîmé hors service');
  const hs = getDb().prepare('SELECT * FROM materiel_hors_service WHERE pret_id = ? ORDER BY id').all(p2.id);
  assert.equal(hs.length, 3);
  assert.ok(p.reparation && p.reparation.id, 'demande de réparation créée');
  assert.deepEqual(hs.map((h) => h.demande_id === p.reparation.id), [false, true, true], 'l’abîmé est lié à la réparation, pas le manquant');
  // 0.31.1 (R4) : la liste « Hors service » et la fiche de l'article disent de quel prêt vient chaque ligne.
  const liste = (await resa.get('/api/materiel/hors-service?limit=200')).body.data.filter((h) => h.pret_id === p2.id);
  assert.equal(liste.length, 3);
  assert.ok(liste.every((h) => h.pret_numero === p2.numero), 'numéro du prêt rendu');
  assert.ok((await resa.get(`/api/materiel/${chaises.id}`)).body.data.hors_service_en_cours.some((h) => h.pret_numero === p2.numero));
  const rep = getDb().prepare('SELECT demandeur_id, etat, lieu_id FROM demandes WHERE id = ?').get(p.reparation.id);
  assert.deepEqual([rep.demandeur_id, rep.etat, rep.lieu_id], [resa.id, 'a_qualifier', stockage.id]);
  assert.equal(notifs(agent.id, 'pret.rendu').at(-1).variante, 'manques');
  const j = journal('pret.retour', p2.id)[0];
  assert.deepEqual([j.montant_cents, j.hors_service, j.remarque_donnee], [p.montant_cents, 3, 1]);
  assert.ok(!JSON.stringify(j).includes('comité'));
  assert.equal((await resa.post(`/api/prets/${p2.id}/retour`, {})).body.code, 'PRET_ETAT', 'une seule fois');
  // La réparation finie remet l'abîmé en service (MAT-08).
  getDb().prepare("UPDATE demandes SET etat = 'cloturee' WHERE id = ?").run(p.reparation.id);
  assert.equal((await resa.get(`/api/materiel/${chaises.id}`)).body.data.hors_service, avant + 2);
});

test('MAT-05 : retour sans manque : rien hors service, montant nul ; sans barème, la ligne le dit', async () => {
  const p = await pretAccorde(agent, { lignes: [{ article_id: tonnelles.id, quantite: 2 }] });
  assert.equal((await resa.post(`/api/prets/${p.id}/remise`, { remis_a: 'Marie' })).status, 200);
  const r = (await resa.post(`/api/prets/${p.id}/retour`, {})).body.data;
  assert.deepEqual([r.etat, r.montant_cents], ['rendu', null]);
  assert.equal(notifs(agent.id, 'pret.rendu').at(-1).variante, 'defaut');
  const q = await pretAccorde(agent, { lignes: [{ article_id: tonnelles.id, quantite: 1 }] });
  await resa.post(`/api/prets/${q.id}/remise`, { remis_a: 'Marie' });
  const s = (await resa.post(`/api/prets/${q.id}/retour`, { lignes: [{ article_id: tonnelles.id, quantite_manquante: 1 }] })).body.data;
  assert.deepEqual([s.montant_cents, s.lignes[0].montant_cents, s.lignes[0].bareme_manque_cents], [0, 0, null]);
});

test('MAT-05 : photos du retour : dépôt par qui gère, lecture par le demandeur, dix au plus, suppression en deux appels par le MCP', async () => {
  assert.equal((await deposer(agent, p2.id)).status, 403);
  const r = await deposer(resa, p2.id, chaises.id);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const photo = r.body.data.photos[0];
  assert.equal(photo.article_id, chaises.id);
  assert.equal((await fetch(`${srv.base}/api/prets/photos/${photo.id}/fichier`, { headers: { Cookie: agent.cookie } })).status, 200);
  assert.equal((await deposer(resa, p2.id, tonnelles.id)).body.code, 'PRET_ARTICLE');
  // Dix au plus : neuf photos de plus posées en base, la onzième est refusée.
  const db = getDb();
  const ent = db.prepare('SELECT entite_id FROM prets WHERE id = ?').get(p2.id).entite_id;
  const fausses = [];
  for (let i = 0; i < 9; i += 1) fausses.push(db.prepare("INSERT INTO pret_photos (entite_id, pret_id, article_id, fichier, type, octets) VALUES (?, ?, NULL, ?, 'image/png', 10)").run(ent, p2.id, `faux${i}.png`).lastInsertRowid);
  const trop = await deposer(resa, p2.id, chaises.id);
  assert.deepEqual([trop.status, trop.body.code], [409, 'PRET_PHOTOS_PLAFOND']);
  for (const id of fausses) db.prepare('DELETE FROM pret_photos WHERE id = ?').run(id);
  const prep = await call(resa, 'prepare_delete_photo_pret', { id: photo.id });
  const fin = await call(resa, 'confirm_delete_photo_pret', { confirmation_token: prep.data.confirmation_token });
  assert.equal(fin.data.photos.length, 0);
  assert.equal(journal('pret.photo_supprimee', p2.id).length, 1);
});

test('MAT-06, LNG-06 : bon de prêt et de retour PDF, dans la langue de l’emprunteur ; demandeur et qui gère ; cloison', async () => {
  const b = await fetch(`${srv.base}/api/prets/${p2.id}/bon`, { headers: { Cookie: agent.cookie } });
  assert.equal(b.status, 200);
  assert.equal(b.headers.get('content-type'), 'application/pdf');
  assert.match(b.headers.get('content-disposition'), /bon-de-pret\.pdf/);
  assert.equal((await b.arrayBuffer()).byteLength > 1000, true);
  const pNl = await pretAccorde(agentNl, { lignes: [{ article_id: tonnelles.id, quantite: 1 }] });
  const bn = await fetch(`${srv.base}/api/prets/${pNl.id}/bon`, { headers: { Cookie: resa.cookie } });
  assert.match(bn.headers.get('content-disposition'), /uitleenbon\.pdf/, 'langue de l’emprunteur');
  assert.match((await fetch(`${srv.base}/api/prets/${pNl.id}/bon?langue=fr`, { headers: { Cookie: resa.cookie } })).headers.get('content-disposition'), /bon-de-pret/);
  assert.equal((await fetch(`${srv.base}/api/prets/${pNl.id}/bon`, { headers: { Cookie: agent.cookie } })).status, 404, 'prêt d’un autre demandeur');
  assert.equal((await fetch(`${srv.base}/api/prets/${p2.id}/bon`, { headers: { Cookie: respB.cookie } })).status, 403, 'autre entité');
  assert.deepEqual(journal('pret.bon', pNl.id).map((j) => j.langue), ['nl', 'fr']);
});

test('Cloison : remise, retour, signature, photo d’un prêt d’une autre entité refusés', async () => {
  const p = await pretAccorde(agent, { lignes: [{ article_id: tonnelles.id, quantite: 1 }] });
  assert.equal((await respB.post(`/api/prets/${p.id}/remise`, { remis_a: 'Marie' })).status, 403);
  assert.equal((await respB.post(`/api/prets/${p.id}/retour`, {})).status, 403);
  assert.equal((await respB.post(`/api/prets/${p.id}/signature`, { moment: 'remise', signataire: 'Marie', image: image() })).status, 403);
  assert.equal((await deposer(respB, p.id)).status, 403);
});

test('Rappel de retour 24 heures avant la fin ; en retard : demandeur et gestionnaires, une fois ; filtre en_retard', async () => {
  const prets = require('../src/services/prets');
  const p = await pretAccorde(agent, { lignes: [{ article_id: tonnelles.id, quantite: 1 }] });
  await resa.post(`/api/prets/${p.id}/remise`, { remis_a: 'Marie' });
  // 0.35.0 : heure simulée fixée le jour de la fin (vers 13 h ou 14 h à Bruxelles), avant la fin à 18:00. Avant, « dans
  // quatre jours » suivait l'heure réelle : joué après 18 h, le prêt était déjà en retard et la fin du test échouait.
  const maintenant = new Date(`${jour(4)}T12:00:00Z`);
  assert.ok(prets.rappelsRetour(maintenant) >= 1);
  assert.equal(notifs(agent.id, 'materiel.rappel_retour').filter((n) => n.objet_id === p.id).length, 1);
  assert.equal(prets.rappelsRetour(maintenant), 0, 'rappel une fois');
  getDb().prepare(`UPDATE prets SET debut = ?, fin = ? WHERE id = ?`).run(`${jour(-3)} 10:00`, `${jour(-2)} 10:00`, p.id);
  assert.ok(prets.rappelsRetour() >= 1);
  assert.equal(notifs(resa.id, 'materiel.rappel_retour').filter((n) => n.objet_id === p.id && n.variante === 'retard').length, 1);
  assert.equal(prets.rappelsRetour(), 0, 'une fois');
  // En retard, le prêt retient encore le matériel aujourd'hui (jusqu'à maintenant plus le temps de retour).
  const dispo = (await resa.get(`/api/materiel/${tonnelles.id}/disponibilite?debut=${jour(0)}%2000:00&fin=${jour(1)}%2000:00`)).body.data;
  assert.ok(dispo.prets.some((x) => x.id === p.id), 'prêt en retard compté');
  const liste = (await resa.get('/api/prets?perimetre=entite&en_retard=1')).body.data;
  assert.deepEqual(liste.map((x) => [x.id, x.en_retard]), [[p.id, 1]]);
});

test('MCP : remettre_pret et retour_pret, mêmes règles que l’API', async () => {
  const p = await pretAccorde(agent, { lignes: [{ article_id: tonnelles.id, quantite: 1 }] });
  const r = await call(resa, 'remettre_pret', { id: p.id, remis_a: 'Marie' });
  assert.equal(r.data.etat, 'remis');
  const refus = await call(agent, 'retour_pret', { id: p.id });
  assert.equal(refus.code, 'FORBIDDEN');
  const fin = await call(resa, 'retour_pret', { id: p.id, lignes: [{ article_id: tonnelles.id, quantite_abimee: 1 }] });
  assert.equal(fin.data.etat, 'rendu');
  assert.deepEqual(fin.data.prets_touches, []);
});
