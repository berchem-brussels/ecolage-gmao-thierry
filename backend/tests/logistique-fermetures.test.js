/**
 * 0.29.0 (étape 24, point 1) : logistique des réservations (SAL-07 : services liés en tâches, demande de logistique au
 * service technique, 14 jours avant ; annulée avec la réservation) et fermetures des salles (SAL-11 : aperçu, créneaux
 * bloqués, réservations touchées annulées et prévenues, levée ; jours non ouvrés dans la semaine ; désactivation d'une
 * salle) ; cloison, journal sans texte libre, MCP.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const fs = require('fs');
const path = require('path');
const { getDb } = require('../src/database');
const { PIECES_DIR } = require('../src/config');
const logistique = require('../src/services/logistique-salles');

let srv; let admin; let ea; let eb; let resa; let resp; let agent; let agent2; let respB;
let conf; let serv; let motifs; let immediate; let avalider; let autre;

function prochain(jour, n = 7) {
  let d = new Date(Date.now() + n * 86400000);
  while ((d.getUTCDay() || 7) !== jour) d = new Date(d.getTime() + 86400000);
  return d.toISOString().slice(0, 10);
}
const PROCHE = prochain(3, 2);
const LOIN = prochain(3, 30);
const valeurs = async (c, liste) => Object.fromEntries((await c.get(`/api/listes-valeurs?liste=${liste}&limit=200`)).body.data.map((v) => [v.code, v.id]));
const call = async (c, name, args = {}) => JSON.parse((await c.mcp('tools/call', { name, arguments: args })).body.result.content[0].text);
const SEMAINE = [1, 2, 3, 4, 5].map((jour) => ({ jour, debut: '08:00', fin: '18:00' }));
const corps = (salle, extra = {}) => ({ salle_id: salle.id, date: PROCHE, heure_debut: '10:00', heure_fin: '12:00', objet: 'Réunion', nombre: 8, configuration_id: conf.reunion, ...extra });
const demandeDe = (reservationId) => getDb().prepare('SELECT * FROM demandes WHERE reservation_id = ?').get(reservationId);
const tachesDe = (demandeId) => getDb().prepare('SELECT * FROM demande_taches WHERE demande_id = ? ORDER BY rang').all(demandeId);
const courriels = (userId, ev) => getDb().prepare('SELECT * FROM courriels WHERE user_id = ? AND evenement = ? ORDER BY id').all(userId, ev);
const ics = (c) => {
  const p = JSON.parse(c.pieces || '[]').find((x) => x.type === 'text/calendar');
  return p ? fs.readFileSync(path.join(PIECES_DIR, p.fichier), 'utf8') : null;
};
const journal = (action, id) => getDb().prepare('SELECT details_json FROM audit_log WHERE action = ? AND entity_id = ? ORDER BY id').all(action, id).map((x) => JSON.parse(x.details_json));

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resa = await person(srv.base, admin, 'resa.log@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  resp = await person(srv.base, admin, 'resp.log@exemple.test', ea.id, [[ea.id, 'responsable']]);
  agent = await person(srv.base, admin, 'agent.log@exemple.test', ea.id);
  agent2 = await person(srv.base, admin, 'agent2.log@exemple.test', ea.id);
  respB = await person(srv.base, admin, 'resp.logb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu&limit=200')).body.data.find((v) => v.code === 'salle_reunion').id;
  const site = (await resp.post('/api/lieux', { nature: 'site', code: 'LG', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data;
  const local = async (code) => (await resp.post('/api/lieux', { nature: 'local', code, nom_fr: `Salle ${code}`, nom_nl: `Zaal ${code}`, parent_id: site.id, type_id: type })).body.data;
  conf = await valeurs(resp, 'configuration_salle');
  serv = await valeurs(resp, 'service_salle');
  motifs = await valeurs(resp, 'motif_fermeture_salle');
  immediate = (await resa.post('/api/salles', { lieu_id: (await local('LG-1')).id, capacites: [{ configuration_id: conf.reunion, capacite: 20 }], horaires: SEMAINE,
    mode_confirmation: 'immediate', tampon_avant_min: 45, tampon_apres_min: 15 })).body.data;
  avalider = (await resa.post('/api/salles', { lieu_id: (await local('LG-2')).id, capacites: [{ configuration_id: conf.reunion, capacite: 20 }], horaires: SEMAINE })).body.data;
  autre = (await resa.post('/api/salles', { lieu_id: (await local('LG-3')).id, capacites: [{ configuration_id: conf.reunion, capacite: 20 }], horaires: SEMAINE,
    mode_confirmation: 'immediate' })).body.data;
  assert.ok(immediate && avalider && autre, 'salles créées');
});
after(() => srv.stop());

let logi;
test('SAL-07 : réservation confirmée avec services, dans les 14 jours : demande de logistique à qualifier, une tâche par service, avant et après le créneau', async () => {
  const r = await agent.post('/api/reservations', corps(immediate, { services: [serv.installation, serv.nettoyage, serv.cles], services_remarque: 'Tables en U, 20 chaises.' }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const d = demandeDe(r.body.data.id);
  assert.ok(d, 'demande de logistique créée');
  logi = { reservation: r.body.data, demande: d };
  assert.equal(d.etat, 'a_qualifier', 'au service technique, sans le chef de service');
  assert.equal(d.demandeur_id, agent.id);
  assert.equal(d.lieu_id, immediate.lieu_id);
  assert.equal(getDb().prepare('SELECT code FROM categories WHERE id = ?').get(d.categorie_id).code, 'amenagement_local');
  assert.match(d.description, new RegExp(r.body.data.numero));
  const t = tachesDe(d.id);
  assert.equal(t.length, 3);
  const par = Object.fromEntries(t.map((x) => [x.titre.split(' · ')[0], x]));
  // 0.33.0 (« démo », point 3) : l'installation n'a ni jour ni heure imposés ; échéance « prête pour » une heure avant le
  // début (10:00 → 09:00, dans l'horaire de l'entité), deux ouvriers prévus, durée du tampon avant (45 minutes).
  const inst = par['Installation de la salle'];
  assert.deepEqual([inst.date_prevue, inst.heure_debut, inst.duree_estimee_min, inst.echeance, inst.ouvriers_prevus], [null, null, 45, `${PROCHE} 09:00`, 2]);
  assert.deepEqual([par['Clés ou badge'].heure_debut, par['Clés ou badge'].duree_estimee_min], ['09:15', 45]);
  assert.deepEqual([par['Nettoyage après'].heure_debut, par['Nettoyage après'].duree_estimee_min], ['12:00', 30], 'après le créneau, 30 minutes au moins');
  const corpsCode = (id) => (id ? getDb().prepare('SELECT code FROM listes_valeurs WHERE id = ?').get(id).code : null);
  assert.equal(corpsCode(par['Installation de la salle'].corps_metier_id), 'manutention');
  assert.equal(corpsCode(par['Nettoyage après'].corps_metier_id), 'proprete');
  assert.ok(t.every((x) => x.consignes === 'Tables en U, 20 chaises.'), 'la remarque devient la consigne');
  // Le service technique est averti comme d'une demande nouvelle ; la fiche de la réservation renvoie à la demande.
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND evenement = 'demande.nouvelle' AND objet_id = ?").get(resp.id, d.id).n, 1);
  const fiche = (await agent.get(`/api/reservations/${r.body.data.id}`)).body.data;
  assert.equal(fiche.logistique.numero, d.numero);
  const j = journal('demande.create', d.id)[0];
  assert.equal(j.reservation_id, r.body.data.id);
  assert.ok(journal('tache.create', t[0].id)[0].auto === 'reservation');
  // Jamais recréée.
  assert.equal(logistique.genererPour(r.body.data.id), null);
  assert.equal(logistique.generer(), 0);
});

test('SAL-07 : la demande de logistique qualifiée par le service passe « Planifiée » par la date de ses tâches ; une installation seule attend le chef', async () => {
  const r = await agent2.post('/api/reservations', corps(immediate, { heure_debut: '14:00', heure_fin: '15:00', services: [serv.cles] }));
  const d = demandeDe(r.body.data.id);
  const q = await resp.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: d.categorie_id, lieu_id: d.lieu_id, priorite: d.priorite });
  assert.equal(q.status, 200, JSON.stringify(q.body));
  assert.equal(q.body.data.etat, 'planifiee');
  // 0.33.0 (point 3) : l'installation n'est pas datée : la demande reste « Qualifiée » jusqu'à ce que le chef la planifie.
  const r2 = await agent2.post('/api/reservations', corps(autre, { heure_debut: '15:00', heure_fin: '16:00', services: [serv.installation] }));
  assert.equal(r2.status, 201, JSON.stringify(r2.body));
  const d2 = demandeDe(r2.body.data.id);
  const q2 = await resp.post(`/api/demandes/${d2.id}/qualifier`, { categorie_id: d2.categorie_id, lieu_id: d2.lieu_id, priorite: d2.priorite });
  assert.equal(q2.body.data.etat, 'qualifiee');
  // Annulée ensuite : les essais des fermetures comptent les réservations de cette salle.
  assert.equal((await agent2.post(`/api/reservations/${r2.body.data.id}/annuler`, { motif: null })).status, 200);
});

test('SAL-07 : réservation lointaine : rien tout de suite ; le contrôle des alertes la crée 14 jours avant ; sans service : jamais', async () => {
  const r = await agent.post('/api/reservations', corps(immediate, { date: LOIN, services: [serv.materiel] }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(demandeDe(r.body.data.id), undefined, 'trop loin');
  const sans = await agent.post('/api/reservations', corps(autre, { date: LOIN }));
  assert.equal(sans.status, 201);
  const avant = new Date(Date.parse(`${LOIN}T08:00:00Z`) - 10 * 86400000);
  assert.equal(logistique.generer(avant), 1);
  assert.ok(demandeDe(r.body.data.id));
  assert.equal(demandeDe(sans.body.data.id), undefined, 'sans service lié, pas de demande');
  assert.equal(tachesDe(demandeDe(r.body.data.id).id)[0].heure_debut, '09:15', 'matériel : pendant le tampon avant de 45 minutes');
});

test('SAL-07 : salle à validation : pas de demande en attente ; à la confirmation, oui ; refus : rien', async () => {
  const r = await agent2.post('/api/reservations', corps(avalider, { services: [serv.installation] }));
  assert.equal(r.body.data.etat, 'en_attente');
  assert.equal(demandeDe(r.body.data.id), undefined);
  await resa.post(`/api/reservations/${r.body.data.id}/confirmer`, {});
  const d = demandeDe(r.body.data.id);
  assert.ok(d);
  // 0.33.0 (point 3) : sans tampon ni durée de la configuration : 30 minutes ; prête pour 09:00.
  assert.deepEqual([tachesDe(d.id)[0].heure_debut, tachesDe(d.id)[0].duree_estimee_min, tachesDe(d.id)[0].echeance], [null, 30, `${PROCHE} 09:00`]);
  const r2 = await agent2.post('/api/reservations', corps(avalider, { heure_debut: '14:00', heure_fin: '15:00', services: [serv.installation] }));
  await resa.post(`/api/reservations/${r2.body.data.id}/refuser`, { motif: 'Salle prise par le collège' });
  assert.equal(demandeDe(r2.body.data.id), undefined);
  const j = journal('reservation.refuse', r2.body.data.id)[0];
  assert.equal(j.motif_donne, 1);
  assert.ok(!JSON.stringify(j).includes('collège'), 'le motif ne va pas au journal');
});

test('SAL-07 : réservation annulée : sa demande de logistique passe « Annulée » avec ses tâches', async () => {
  const a = await agent.post(`/api/reservations/${logi.reservation.id}/annuler`, { motif: null });
  assert.equal(a.status, 200, JSON.stringify(a.body));
  const d = demandeDe(logi.reservation.id);
  assert.equal(d.etat, 'annulee');
  assert.ok(tachesDe(d.id).every((t) => t.etat === 'annulee'));
  const h = getDb().prepare("SELECT canal, commentaire FROM demande_historique WHERE demande_id = ? AND vers_etat = 'annulee'").get(d.id);
  assert.equal(h.canal, 'systeme');
  assert.match(h.commentaire, new RegExp(logi.reservation.numero));
  assert.equal(journal('reservation.cancel', logi.reservation.id)[0].motif_donne, 0);
});

let fermeture;
test('SAL-11 : aperçu puis fermeture : réservations touchées annulées et prévenues, créneau bloqué, recherche sans la salle', async () => {
  const r = await agent.post('/api/reservations', corps(autre, { heure_debut: '14:00', heure_fin: '16:00', services: [serv.installation] }));
  assert.equal(r.status, 201);
  const intacte = await agent.post('/api/reservations', corps(autre, { heure_debut: '08:00', heure_fin: '09:00' }));
  const f = { salle_id: autre.id, du: PROCHE, au: PROCHE, heure_debut: '13:00', heure_fin: '18:00', motif_id: motifs.travaux };
  const ap = await resa.post('/api/salles/fermetures/apercu', f);
  assert.equal(ap.status, 200, JSON.stringify(ap.body));
  assert.deepEqual(ap.body.data.reservations.map((x) => x.numero), [r.body.data.numero], 'seule la réservation de l’après-midi');
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM salle_fermetures').get().n, 0, 'aperçu sans écriture');
  const c = await resa.post('/api/salles/fermetures', f);
  assert.equal(c.status, 201, JSON.stringify(c.body));
  fermeture = c.body.data;
  const annulee = (await agent.get(`/api/reservations/${r.body.data.id}`)).body.data;
  assert.equal(annulee.etat, 'annulee');
  assert.equal(annulee.motif, 'Salle fermée : Travaux');
  assert.equal((await agent.get(`/api/reservations/${intacte.body.data.id}`)).body.data.etat, 'confirmee');
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND evenement = 'reservation.annulee' AND objet_id = ?").get(agent.id, r.body.data.id).n, 1);
  // 0.30.0 (point 0, R1 et R2 de la recette de la 0.29.0) : le demandeur reçoit le fichier qui retire le rendez-vous de
  // son agenda, et le courriel dit la cause (fermeture de la salle), pas « par le gestionnaire des réservations ».
  const mail = courriels(agent.id, 'reservation.annulee').filter((c) => c.objet_id === r.body.data.id);
  assert.equal(mail.length, 1);
  assert.match(mail[0].sujet, /salle fermée/);
  assert.match(mail[0].corps, /fermeture de la salle/);
  assert.ok(!/gestionnaire des réservations/.test(mail[0].corps), mail[0].corps);
  const fichier = ics(mail[0]);
  assert.ok(fichier, 'fichier .ics joint au courriel du demandeur');
  assert.match(fichier, /STATUS:CANCELLED/);
  assert.match(fichier, new RegExp(`UID:${r.body.data.numero}@gmao`));
  assert.equal(demandeDe(r.body.data.id).etat, 'annulee', 'logistique annulée');
  const refus = await agent2.post('/api/reservations', corps(autre, { heure_debut: '15:00', heure_fin: '16:00' }));
  assert.equal(refus.body.code, 'RESERVATION_HORS_REGLES');
  assert.deepEqual(refus.body.details.motifs, ['fermeture']);
  const ids = async (q) => (await agent2.get(`/api/salles/recherche?${q}`)).body.data.map((s) => s.id);
  assert.ok(!(await ids(`date=${PROCHE}&debut=14:00&fin=15:00`)).includes(autre.id));
  assert.ok((await ids(`date=${PROCHE}&debut=10:00&fin=11:00`)).includes(autre.id), 'hors des heures fermées, la salle reste proposée');
  const j = journal('salle.fermeture', fermeture.id)[0];
  assert.deepEqual([j.annulees, j.motif_id, j.heure_debut], [1, motifs.travaux, '13:00']);
  assert.equal(journal('reservation.cancel', r.body.data.id)[0].par, 'fermeture');
  // Semaine : la fermeture se voit, pour tout le monde.
  const jour = (await agent2.get(`/api/salles/${autre.id}/semaine?du=${PROCHE}`)).body.data.jours.find((x) => x.date === PROCHE);
  assert.deepEqual(jour.fermetures.map((x) => [x.debut, x.fin, x.motif_libelle_fr]), [['13:00', '18:00', 'Travaux']]);
});

test('SAL-11 : toutes les salles, refus des dates et des heures incohérentes, cloison, droits ; levée', async () => {
  const toutes = await resa.post('/api/salles/fermetures', { salle_id: null, du: LOIN, au: LOIN, motif_id: motifs.elections });
  assert.equal(toutes.status, 201, JSON.stringify(toutes.body));
  for (const s of [immediate, avalider, autre]) {
    const m = await agent2.post('/api/reservations/serie/apercu', { ...corps(s, { date: LOIN }), repetition: { frequence: 'hebdomadaire', jusqu_au: LOIN } });
    assert.deepEqual(m.body.data.dates[0].motifs, ['fermeture'], 'série : date fermée montrée avant confirmation');
  }
  assert.equal((await resa.post('/api/salles/fermetures', { du: LOIN, au: PROCHE, motif_id: motifs.travaux })).body.code, 'FERMETURE_DATES');
  assert.equal((await resa.post('/api/salles/fermetures', { du: PROCHE, au: PROCHE, heure_debut: '10:00', motif_id: motifs.travaux })).body.code, 'FERMETURE_HEURES');
  assert.equal((await resa.post('/api/salles/fermetures', { du: '2020-01-01', au: '2020-01-02', motif_id: motifs.travaux })).body.code, 'FERMETURE_PASSEE');
  assert.equal((await agent.post('/api/salles/fermetures', { du: PROCHE, au: PROCHE, motif_id: motifs.travaux })).status, 403, 'un agent ne ferme pas');
  assert.equal((await agent.get('/api/salles/fermetures')).status, 200, 'un agent lit');
  assert.equal((await respB.get(`/api/salles/fermetures/${fermeture.id}`)).status, 403, 'cloison');
  assert.equal((await respB.del(`/api/salles/fermetures/${fermeture.id}`)).status, 403);
  const mB = await valeurs(respB, 'motif_fermeture_salle');
  assert.equal((await resa.post('/api/salles/fermetures', { salle_id: autre.id, du: PROCHE, au: PROCHE, motif_id: mB.travaux })).body.code, 'VALEUR_INVALIDE');
  const l = await resa.del(`/api/salles/fermetures/${fermeture.id}`);
  assert.equal(l.body.data.is_active, 0);
  assert.equal((await resa.del(`/api/salles/fermetures/${fermeture.id}`)).body.code, 'FERMETURE_LEVEE');
  const ok = await agent2.post('/api/reservations', corps(autre, { heure_debut: '15:00', heure_fin: '16:00' }));
  assert.equal(ok.status, 201, 'levée : le créneau est libre');
  const liste = (await resa.get(`/api/salles/fermetures?salle_id=${immediate.id}&is_active=1`)).body.data;
  assert.deepEqual(liste.map((x) => x.id), [toutes.body.data.id], 'la fermeture de toutes les salles vaut pour chacune');
});

test('SAL-11 : la semaine signale les jours fériés de l’administration (information)', async () => {
  const jours = (await agent.get(`/api/salles/${immediate.id}/semaine?du=2027-12-25`)).body.data.jours;
  const noel = jours.find((x) => x.date === '2027-12-25');
  assert.equal(noel.non_ouvre.nature, 'ferie');
  assert.ok(noel.non_ouvre.libelle_fr);
  assert.equal(jours.find((x) => x.date === '2027-12-22').non_ouvre, null);
});

test('désactiver une salle annule ses réservations à venir, avec le motif, et prévient', async () => {
  const r = await agent.post('/api/reservations', corps(immediate, { heure_debut: '16:30', heure_fin: '17:30' }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const resume = await call(resa, 'prepare_deactivate_salle', { id: immediate.id, motif: 'Dégât des eaux' });
  assert.ok(JSON.stringify(resume).includes(r.body.data.numero), `le résumé MCP annonce les réservations annulées : ${JSON.stringify(resume).slice(0, 300)}`);
  const d = await resa.del(`/api/salles/${immediate.id}`, { motif: 'Dégât des eaux' });
  assert.equal(d.status, 200, JSON.stringify(d.body));
  const x = (await agent.get(`/api/reservations/${r.body.data.id}`)).body.data;
  assert.equal(x.etat, 'annulee');
  assert.equal(x.motif, 'Salle désactivée : Dégât des eaux');
  assert.equal(journal('salle.deactivate', immediate.id)[0].annulees >= 1, true);
  // 0.30.0 (point 0, R1 et R2) : courriel qui dit la cause, avec le fichier qui retire le rendez-vous.
  const mail = courriels(agent.id, 'reservation.annulee').find((c) => c.objet_id === r.body.data.id);
  assert.match(mail.sujet, /plus réservable/);
  assert.ok(!/gestionnaire des réservations/.test(mail.corps));
  assert.match(ics(mail), /STATUS:CANCELLED/);
});

test('MCP : fermetures listées, aperçu ; module éteint : 403', async () => {
  const l = await call(resa, 'list_fermetures_salles', { limit: 10 });
  assert.ok(l.data.rows.length >= 2);
  const a = await call(resa, 'apercu_fermeture_salle', { du: LOIN, au: LOIN, motif_id: motifs.autre });
  assert.ok(Array.isArray(a.data.reservations));
  await admin.put('/api/modules/salles', { actif: 0 });
  assert.equal((await resa.get('/api/salles/fermetures')).status, 403);
  await admin.put('/api/modules/salles', { actif: 1 });
});
