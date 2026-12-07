/**
 * Escalade (PRI-04), clôture automatique (CLO-02) et actions groupées (GES-07) ; version 0.26.0, étape 21 B, point 0.
 * Escalade : P1 et P2 hors délai de prise en charge, au responsable, une fois par échéance, P1 verrouillée, rattrapage
 * sans avis. Clôture automatique : réglage de l'entité, délai, système au journal et à l'historique, cause gardée, passage
 * désactivé respecté. Actions groupées : droits, quatre actions, refus demande par demande, cloison, journal, MCP.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');

let srv;
let admin;
let ea;
let eb;
let gest;
let resp;
let agent;
let o1;
let o2;
let gestB;
let agentB;
let lieu;
let lieuB;
let categorie;
let categorieB;
const V = {};
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const valeur = async (c, liste, code) => (await c.get(`/api/listes-valeurs?liste=${liste}&limit=200`)).body.data.find((v) => v.code === code).id;
const notifs = (userId, evenement) => getDb().prepare('SELECT * FROM notifications WHERE user_id = ? AND evenement = ? ORDER BY id').all(userId, evenement);
const courriels = (userId, evenement) => getDb().prepare('SELECT * FROM courriels WHERE user_id = ? AND evenement = ? ORDER BY id').all(userId, evenement);
const sql = (date) => date.toISOString().replace('T', ' ').slice(0, 19);
const etat = (id) => getDb().prepare('SELECT etat FROM demandes WHERE id = ?').get(id).etat;

async function deposer(c = agent, { danger = 0, l = lieu, cat = categorie } = {}) {
  const r = await c.post('/api/demandes', { lieu_id: l, categorie_id: cat.id, description: 'La lampe du couloir ne s’allume plus.', danger });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.data;
}
async function qualifiee(priorite = 'P3', c = gest) {
  const d = await deposer();
  const r = await c.post(`/api/demandes/${d.id}/qualifier`, { categorie_id: categorie.id, lieu_id: lieu, priorite, motif_priorite: 'Essai' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.data;
}
async function terminee() {
  const d = await qualifiee();
  const r = await gest.post(`/api/demandes/${d.id}/transitions`, { etat: 'terminee' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.data;
}
/** Demande à qualifier de priorité donnée, prise en charge dépassée depuis une heure. */
async function horsDelai(priorite, { danger = 0 } = {}) {
  const d = await deposer(agent, { danger });
  getDb().prepare('UPDATE demandes SET priorite = ?, prise_en_charge_le = ? WHERE id = ?').run(priorite, sql(new Date(Date.now() - 3600000)), d.id);
  return d;
}

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  gest = await person(srv.base, admin, 'gest.fm@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  resp = await person(srv.base, admin, 'resp.fm@exemple.test', ea.id, [[ea.id, 'responsable']]);
  agent = await person(srv.base, admin, 'agent.fm@exemple.test', ea.id);
  o1 = await person(srv.base, admin, 'o1.fm@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  o2 = await person(srv.base, admin, 'o2.fm@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  gestB = await person(srv.base, admin, 'gest.fmb@exemple.test', eb.id, [[eb.id, 'gestionnaire']]);
  agentB = await person(srv.base, admin, 'agent.fmb@exemple.test', eb.id);
  lieu = (await gest.post('/api/lieux', { nature: 'site', code: 'FM', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' })).body.data.id;
  lieuB = (await gestB.post('/api/lieux', { nature: 'site', code: 'FMB', nom_fr: 'Centre', nom_nl: 'Centrum' })).body.data.id;
  categorie = (await agent.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  categorieB = (await agentB.get('/api/categories?niveau=nature&q=eclairage')).body.data[0];
  V.piece = await valeur(gest, 'motif_attente', 'piece');
  V.usure = await valeur(gest, 'cause_panne', 'usure');
  V.usureB = await valeur(gestB, 'cause_panne', 'usure');
});
after(() => srv.stop());

test('escalade : P1 et P2 hors délai de prise en charge au responsable seulement, une fois par échéance ; P3 et demande qualifiée : rien', async () => {
  const avis = require('../src/services/avis');
  avis.verifierEscalades();
  const p1 = await horsDelai('P1');
  const p2 = await horsDelai('P2');
  const p3 = await horsDelai('P3');
  const q = await qualifiee('P2');
  getDb().prepare('UPDATE demandes SET prise_en_charge_le = ? WHERE id = ?').run(sql(new Date(Date.now() - 3600000)), q.id);
  assert.equal(avis.verifierEscalades(), 2);
  const n = notifs(resp.id, 'demande.escalade');
  assert.deepEqual(n.map((x) => [x.objet_id, x.variante]), [[p1.id, 'p1'], [p2.id, 'defaut']]);
  assert.equal(n[0].lien, `/demandes-entite?demande=${p1.id}`);
  assert.equal(notifs(gest.id, 'demande.escalade').length, 0, 'le gestionnaire n’est pas le destinataire');
  assert.equal(courriels(resp.id, 'demande.escalade').length, 2);
  const c = courriels(resp.id, 'demande.escalade')[0];
  assert.ok(c.sujet.includes(p1.numero) && !c.corps.includes('lampe'), 'numéro, jamais la description (NOT-06)');
  assert.ok(!notifs(resp.id, 'demande.escalade').some((x) => x.objet_id === p3.id));
  assert.equal(avis.verifierEscalades(), 0, 'une seule fois');
  // Réouverture (échéance recalculée, toujours dépassée) : une nouvelle escalade.
  getDb().prepare("UPDATE demandes SET etat = 'rouverte', prise_en_charge_le = ? WHERE id = ?").run(sql(new Date(Date.now() - 60000)), p2.id);
  assert.equal(avis.verifierEscalades(), 1);
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM demande_escalades WHERE demande_id = ?').get(p2.id).n, 2);
});

test('escalade : la P2 se coupe dans les préférences, la P1 arrive toujours ; sans responsable actif, tout le service', async () => {
  const avis = require('../src/services/avis');
  const r = await resp.put('/api/notifications/preferences', { preferences: [{ evenement: 'demande.escalade', cloche: 0, courriel: 0 }] });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.data.evenements.find((e) => e.code === 'demande.escalade').variantes_verrouillees, ['p1']);
  const avant = notifs(resp.id, 'demande.escalade').length;
  const p2 = await horsDelai('P2');
  const p1 = await horsDelai('P1');
  assert.equal(avis.verifierEscalades(), 2);
  const apres = notifs(resp.id, 'demande.escalade').slice(avant);
  assert.deepEqual(apres.map((x) => x.objet_id), [p1.id], 'P2 coupée, P1 verrouillée');
  assert.equal(courriels(resp.id, 'demande.escalade').filter((x) => x.objet_id === p1.id).length, 1);
  await resp.put('/api/notifications/preferences', { preferences: [{ evenement: 'demande.escalade', cloche: 1, courriel: 1 }] });
  // Entité BB sans responsable : le gestionnaire est averti.
  const d = await deposer(agentB, { l: lieuB, cat: categorieB });
  getDb().prepare("UPDATE demandes SET priorite = 'P1', prise_en_charge_le = ? WHERE id = ?").run(sql(new Date(Date.now() - 3600000)), d.id);
  assert.equal(avis.verifierEscalades(), 1);
  assert.deepEqual(notifs(gestB.id, 'demande.escalade').map((x) => x.objet_id), [d.id]);
  assert.equal(notifs(resp.id, 'demande.escalade').filter((x) => x.objet_id === d.id).length, 0, 'cloison');
});

test('escalade : rattrapage de la migration 024, demandes déjà hors délai notées sans avis', async () => {
  const avis = require('../src/services/avis');
  const d = await horsDelai('P1');
  const avant = notifs(resp.id, 'demande.escalade').length;
  assert.ok(avis.rattraperEscalades(getDb()) >= 1);
  assert.equal(avis.verifierEscalades(), 0);
  assert.equal(notifs(resp.id, 'demande.escalade').length, avant);
  assert.equal(getDb().prepare('SELECT personnes FROM demande_escalades WHERE demande_id = ?').get(d.id).personnes, 0);
});

test('clôture automatique : réglage 0 par défaut ; après N jours, « Clôturée » par le système, demandeur averti, cause gardée ; passage désactivé respecté', async () => {
  const cycle = require('../src/services/cycle');
  const vieille = await terminee();
  const recente = await terminee();
  getDb().prepare('UPDATE demandes SET etat_depuis = ?, cause_id = ? WHERE id = ?').run(sql(new Date(Date.now() - 8 * 86400000)), V.usure, vieille.id);
  getDb().prepare('UPDATE demandes SET etat_depuis = ? WHERE id = ?').run(sql(new Date(Date.now() - 2 * 86400000)), recente.id);
  assert.equal(cycle.cloturerAutomatiquement(), 0, 'réglage 0 : jamais');
  assert.equal(etat(vieille.id), 'terminee');
  assert.equal((await gest.put('/api/parametres-entite/demandes.cloture_auto_jours', { valeur: '7' })).status, 403, 'réglé par le responsable');
  const r = await resp.put('/api/parametres-entite/demandes.cloture_auto_jours', { valeur: '7' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(cycle.cloturerAutomatiquement(), 1);
  assert.equal(etat(vieille.id), 'cloturee');
  assert.equal(etat(recente.id), 'terminee', 'deux jours seulement');
  const d = getDb().prepare('SELECT cause_id, updated_by FROM demandes WHERE id = ?').get(vieille.id);
  assert.deepEqual([d.cause_id, d.updated_by], [V.usure, null], 'cause d’avant gardée, aucun agent');
  const h = getDb().prepare('SELECT de_etat, vers_etat, user_id, canal, motif_id FROM demande_historique WHERE demande_id = ? ORDER BY id DESC').get(vieille.id);
  assert.deepEqual(h, { de_etat: 'terminee', vers_etat: 'cloturee', user_id: null, canal: 'systeme', motif_id: null });
  const j = getDb().prepare("SELECT user_id, channel, details_json FROM audit_log WHERE action = 'demande.transition' AND entity_id = ? ORDER BY id DESC").get(vieille.id);
  assert.equal(j.user_id, null);
  assert.equal(j.channel, 'systeme');
  assert.deepEqual(JSON.parse(j.details_json), { numero: vieille.numero, de: 'terminee', vers: 'cloturee', commentaire_donne: 0, auto: 'cloture' });
  assert.equal(notifs(agent.id, 'demande.etat').filter((x) => x.objet_id === vieille.id).at(-1).variante, 'cloturee', 'le demandeur est averti');
  // Le demandeur lit « automatiquement » dans l'historique et peut donner son avis.
  const histo = (await agent.get(`/api/demandes/${vieille.id}/historique`)).body.data;
  assert.equal(histo.at(-1).auteur, 'systeme');
  assert.equal((await agent.post(`/api/demandes/${vieille.id}/avis`, { note: 4 })).status, 201);
  // Passage « Travaux terminés » → « Clôturée » désactivé : plus de clôture automatique.
  getDb().prepare('UPDATE demandes SET etat_depuis = ? WHERE id = ?').run(sql(new Date(Date.now() - 9 * 86400000)), recente.id);
  getDb().prepare("UPDATE demande_transitions SET is_active = 0 WHERE de_etat = 'terminee' AND vers_etat = 'cloturee' AND acteur = 'service'").run();
  try {
    assert.equal(cycle.cloturerAutomatiquement(), 0);
    assert.equal(etat(recente.id), 'terminee');
  } finally {
    getDb().prepare("UPDATE demande_transitions SET is_active = 1 WHERE de_etat = 'terminee' AND vers_etat = 'cloturee' AND acteur = 'service'").run();
  }
  assert.equal(cycle.cloturerAutomatiquement(), 1);
  await resp.put('/api/parametres-entite/demandes.cloture_auto_jours', { valeur: '0' });
});

test('actions groupées : droits et paramètres contrôlés avant tout', async () => {
  const d = await qualifiee();
  assert.equal((await agent.post('/api/demandes/actions-groupees', { action: 'attente', ids: [d.id], motif_id: V.piece })).status, 403);
  assert.equal((await gest.post('/api/demandes/actions-groupees', { action: 'attente', ids: [] })).status, 400);
  assert.equal((await gest.post('/api/demandes/actions-groupees', { action: 'attente', ids: Array.from({ length: 51 }, (_, i) => i + 1), motif_id: V.piece })).status, 400);
  assert.equal((await gest.post('/api/demandes/actions-groupees', { action: 'attente', ids: [d.id] })).status, 400, 'motif requis');
  assert.equal((await gest.post('/api/demandes/actions-groupees', { action: 'priorite', ids: [d.id], priorite: 'P2' })).status, 400, 'motif de la priorité requis');
  assert.equal((await gest.post('/api/demandes/actions-groupees', { action: 'affecter', ids: [d.id] })).body.code, 'AFFECTATION_REQUISE');
  assert.equal((await gest.post('/api/demandes/actions-groupees', { action: 'affecter', ids: [d.id], ouvriers: [o1.id], equipe_id: 1 })).body.code, 'AFFECTATION_DOUBLE');
  assert.equal(etat(d.id), 'qualifiee', 'rien n’a changé');
});

test('actions groupées : mise en attente et clôture demande par demande ; refus dits sans arrêter les autres ; cloison', async () => {
  const a = await qualifiee();
  const b = await qualifiee();
  const aq = await deposer();
  const dB = await deposer(agentB, { l: lieuB, cat: categorieB });
  const r = await gest.post('/api/demandes/actions-groupees', { action: 'attente', ids: [a.id, aq.id, b.id, dB.id, 999999], motif_id: V.piece, commentaire: 'Pièce commandée.' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const x = r.body.data;
  assert.deepEqual(x.faites.map((f) => f.id), [a.id, b.id]);
  assert.deepEqual(x.refusees.map((f) => [f.id, f.numero, f.code]), [[aq.id, aq.numero, 'TRANSITION_INTERDITE'], [dB.id, null, 'NOT_FOUND'], [999999, null, 'NOT_FOUND']]);
  assert.ok(x.refusees[0].message, 'message lisible');
  assert.deepEqual([etat(a.id), etat(b.id), etat(aq.id), etat(dB.id)], ['en_attente', 'en_attente', 'a_qualifier', 'a_qualifier']);
  const h = getDb().prepare("SELECT commentaire, commentaire_public, motif_id FROM demande_historique WHERE demande_id = ? AND vers_etat = 'en_attente'").get(a.id);
  assert.deepEqual(h, { commentaire: 'Pièce commandée.', commentaire_public: 1, motif_id: V.piece });
  // Clôture : une cause de la liste cause_panne ; d'une autre entité, refusée.
  const t = await terminee();
  assert.equal((await gest.post('/api/demandes/actions-groupees', { action: 'cloturer', ids: [t.id], motif_id: V.usureB })).body.data.refusees[0].code, 'VALEUR_INVALIDE');
  const c = (await gest.post('/api/demandes/actions-groupees', { action: 'cloturer', ids: [t.id, a.id], motif_id: V.usure })).body.data;
  assert.deepEqual(c.faites.map((f) => f.id), [t.id]);
  assert.deepEqual(c.refusees.map((f) => f.code), ['TRANSITION_INTERDITE'], 'en attente : pas de clôture directe');
  assert.equal(getDb().prepare('SELECT cause_id FROM demandes WHERE id = ?').get(t.id).cause_id, V.usure);
  const j = getDb().prepare("SELECT details_json, entite_id FROM audit_log WHERE action = 'demande.actions_groupees' ORDER BY id DESC").get();
  assert.deepEqual(JSON.parse(j.details_json), { action: 'cloturer', demandes: 2, faites: 1, refusees: 1 });
  assert.equal(j.entite_id, ea.id);
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'demande.transition' AND entity_id = ? AND details_json LIKE '%cloturee%'").get(t.id).n, 1, 'chaque action seule au journal');
});

test('actions groupées : priorité d’une demande qualifiée avec motif ; pas encore qualifiée : refusée', async () => {
  const a = await qualifiee('P3');
  const aq = await deposer();
  const r = (await gest.post('/api/demandes/actions-groupees', { action: 'priorite', ids: [a.id, aq.id], priorite: 'P2', motif_priorite: 'Plusieurs services touchés' })).body.data;
  assert.deepEqual(r.faites.map((f) => f.id), [a.id]);
  assert.deepEqual(r.refusees.map((f) => f.code), ['PAS_QUALIFIEE']);
  const d = getDb().prepare('SELECT priorite, motif_priorite, categorie_id, etat FROM demandes WHERE id = ?').get(a.id);
  assert.deepEqual(d, { priorite: 'P2', motif_priorite: 'Plusieurs services touchés', categorie_id: categorie.id, etat: 'qualifiee' });
});

test('actions groupées : affecter toutes les tâches « à faire » ; date gardée sans date donnée ; sans tâche à faire, refusée', async () => {
  const a = await qualifiee();
  const b = await qualifiee();
  const sans = await qualifiee();
  const t1 = (await gest.post(`/api/demandes/${a.id}/taches`, { titre: 'Remplacer la lampe' })).body.data;
  const t2 = (await gest.post(`/api/demandes/${a.id}/taches`, { titre: 'Vérifier l’interrupteur' })).body.data;
  const t3 = (await gest.post(`/api/demandes/${b.id}/taches`, { titre: 'Remplacer le tube' })).body.data;
  const demain = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(new Date(Date.now() + 86400000));
  assert.equal((await gest.put(`/api/taches/${t3.id}/affectation`, { ouvriers: [o2.id], date_prevue: demain, heure_debut: '09:00' })).status, 200);
  const r = (await gest.post('/api/demandes/actions-groupees', { action: 'affecter', ids: [a.id, b.id, sans.id], ouvriers: [o1.id] })).body.data;
  assert.deepEqual(r.faites.map((f) => f.id), [a.id, b.id]);
  assert.deepEqual(r.refusees.map((f) => f.code), ['AUCUNE_TACHE_A_AFFECTER']);
  const lire = (id) => getDb().prepare('SELECT date_prevue, heure_debut, (SELECT group_concat(user_id) FROM tache_ouvriers WHERE tache_id = t.id) AS ouvriers FROM demande_taches t WHERE id = ?').get(id);
  assert.deepEqual(lire(t1.id), { date_prevue: null, heure_debut: null, ouvriers: String(o1.id) });
  assert.deepEqual(lire(t2.id), { date_prevue: null, heure_debut: null, ouvriers: String(o1.id) });
  assert.deepEqual(lire(t3.id), { date_prevue: demain, heure_debut: '09:00', ouvriers: String(o1.id) }, 'date et heure gardées');
  // Avec une date : toutes la reçoivent ; la demande passe « Planifiée » par la table des passages.
  const r2 = (await gest.post('/api/demandes/actions-groupees', { action: 'affecter', ids: [a.id], ouvriers: [o2.id], date_prevue: demain })).body.data;
  assert.equal(r2.faites.length, 1);
  assert.deepEqual(lire(t1.id), { date_prevue: demain, heure_debut: null, ouvriers: String(o2.id) });
  assert.equal(etat(a.id), 'planifiee');
  assert.equal(notifs(o2.id, 'tache.affectation').filter((x) => x.objet_id === a.id).length, 1, 'avis à l’ouvrier, une ligne par demande');
});

test('actions groupées par le MCP : deux appels, description sans rien écrire', async () => {
  const a = await qualifiee();
  const dB = await deposer(agentB, { l: lieuB, cat: categorieB });
  const p = await tool(gest, 'prepare_actions_groupees_demandes', { action: 'attente', ids: [a.id, dB.id], motif_id: V.piece, commentaire: 'Texte' });
  assert.equal(p.data.action, 'actions_groupees_demandes');
  assert.deepEqual(p.data.demandes.map((x) => x.id), [a.id]);
  assert.equal(p.data.inconnues, 1);
  assert.equal(p.data.parametres.commentaire, 1, 'le texte n’est pas répété');
  assert.equal(etat(a.id), 'qualifiee');
  const c = await tool(gest, 'confirm_actions_groupees_demandes', { confirmation_token: p.data.confirmation_token });
  assert.deepEqual(c.data.faites.map((x) => x.id), [a.id]);
  assert.equal(etat(a.id), 'en_attente');
  assert.equal(getDb().prepare("SELECT channel FROM audit_log WHERE action = 'demande.actions_groupees' ORDER BY id DESC").get().channel, 'mcp');
});

test('migration 024 : table des escalades', () => {
  assert.ok(getDb().prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'demande_escalades'").get());
});
