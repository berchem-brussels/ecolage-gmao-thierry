/**
 * 0.36.0 (étapes 28 et 29, point 2 ; PRE-02, PRE-03, TEC-04) : génération des fiches préventives.
 *   - Passage du contrôle des alertes (avis.js, toutes les 15 minutes ; aucun minuteur de plus) : un plan actif dont le jour
 *     de génération est atteint reçoit une fiche pour son échéance, une seule (idempotent) ; rien pour un plan suspendu,
 *     annulé ou dont le jour n'est pas venu, ni module éteint.
 *   - Fiche : canal « preventif », registre de l'entité, lieu et équipement du plan, au nom de l'auteur du plan, priorité du
 *     plan, échéance en fin du jour d'échéance, « Qualifiée » (prise en charge) avec une tâche (titre, consignes, corps de
 *     métier, durée) ; prestataire : tâche confiée, fiche « Confiée à une entreprise extérieure ».
 *   - Liste de contrôle copiée sur la tâche ; un plan modifié ensuite ne change pas la copie.
 *   - Échéance suivante : depuis l'échéance (avance à la création) ou depuis la réalisation (avance quand la fiche passe
 *     « Travaux terminés ») ; fiche annulée : le plan repart de l'échéance. Échéances manquées : une seule fiche, puis le
 *     plan saute à la première échéance qui n'est pas passée ; le saut est au journal.
 *   - « Créer la fiche maintenant » (en avance) et « Lancer la génération » (entité active) ; MCP ; droits ; cloison.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const preventif = require('../src/services/preventif');

let srv;
let admin;
let ea;
let eb;
let resp;
let gest;
let ouvrier;
let respB;
const L = {};
let equipement;
let corps;
let ventil;
let prestataire;
let catB;
let corpsB;

const jourBxl = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(d);
const plusJours = (n) => { const d = new Date(`${jourBxl()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const journal = (action) => getDb().prepare('SELECT entity_id, user_id, channel, details_json FROM audit_log WHERE action = ? ORDER BY id').all(action)
  .map((x) => ({ id: x.entity_id, user_id: x.user_id, channel: x.channel, ...JSON.parse(x.details_json) }));
const occurrences = (planId) => getDb().prepare('SELECT * FROM preventif_occurrences WHERE plan_id = ? ORDER BY echeance').all(planId);

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.gen@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.gen@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  ouvrier = await person(srv.base, admin, 'ouv.gen@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  respB = await person(srv.base, admin, 'resp.genb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const lieu = async (c, body) => { const r = await c.post('/api/lieux', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  L.site = await lieu(resp, { nature: 'site', code: 'GN', nom_fr: 'Site', nom_nl: 'Site' });
  L.bat = await lieu(resp, { nature: 'batiment', parent_id: L.site, code: 'GN-A', nom_fr: 'École', nom_nl: 'School' });
  L.siteB = await lieu(respB, { nature: 'site', code: 'GNB', nom_fr: 'CPAS', nom_nl: 'OCMW' });
  L.batB = await lieu(respB, { nature: 'batiment', parent_id: L.siteB, code: 'GNB-A', nom_fr: 'Siège', nom_nl: 'Zetel' });
  equipement = (await resp.post('/api/equipements', { code: 'CH-GN', nom_fr: 'Chaudière', nom_nl: 'Ketel', lieu_id: L.bat })).body.data;
  ventil = (await resp.get('/api/categories?niveau=nature&q=ventilation')).body.data[0];
  corps = (await resp.get('/api/listes-valeurs?liste=corps_metier&q=chauffage')).body.data[0];
  prestataire = (await resp.post('/api/prestataires', { nom: 'Chauffage Lambert', courriel: 'info@lambert.exemple.test' })).body.data;
  catB = (await respB.get('/api/categories?niveau=nature&q=ventilation')).body.data[0];
  corpsB = (await respB.get('/api/listes-valeurs?liste=corps_metier&q=chauffage')).body.data[0];
  assert.ok(equipement.id && ventil && corps && prestataire.id && catB && corpsB);
});
after(() => srv.stop());

const plan = async (c, extra = {}) => {
  const r = await c.post('/api/plans-preventifs', {
    equipement_id: equipement.id, titre: 'Entretien de la chaudière', categorie_id: ventil.id, corps_metier_id: corps.id, frequence_nombre: 1,
    frequence_unite: 'annee', prochaine_echeance: plusJours(5), consignes: 'Couper le gaz avant.', duree_estimee_min: 90, priorite: 'P2',
    points: [{ libelle: 'Brûleur nettoyé', type: 'case' }, { libelle: 'Pression', type: 'mesure', unite: 'bar', valeur_min: 1, valeur_max: 2.5 }],
    ...extra,
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.data;
};
const demande = (id) => getDb().prepare('SELECT * FROM demandes WHERE id = ?').get(id);
const tachesDe = (id) => getDb().prepare('SELECT * FROM demande_taches WHERE demande_id = ? ORDER BY rang').all(id);

test('passage : fiche « Qualifiée » au nom de l’auteur, tâche, liste copiée, échéance suivante, journal ; idempotent', async () => {
  const p = await plan(gest);
  const loin = await plan(gest, { prochaine_echeance: plusJours(60), titre: 'Plan lointain' });
  const susp = await plan(gest, { titre: 'Plan suspendu' });
  await gest.put(`/api/plans-preventifs/${susp.id}`, { etat: 'suspendu' });
  const n = preventif.generer();
  assert.ok(n >= 1);
  const [o] = occurrences(p.id);
  assert.equal(o.echeance, plusJours(5));
  const d = demande(o.demande_id);
  assert.equal(d.canal, 'preventif');
  assert.equal(d.etat, 'qualifiee');
  assert.equal(d.entite_id, ea.id);
  assert.match(d.numero, /-DI-/);
  assert.equal(d.lieu_id, L.bat);
  assert.equal(d.equipement_id, equipement.id);
  assert.equal(d.categorie_id, ventil.id);
  assert.equal(d.priorite, 'P2');
  assert.equal(d.demandeur_id, getDb().prepare('SELECT created_by FROM plans_preventifs WHERE id = ?').get(p.id).created_by);
  assert.equal(d.corps_metier_id, corps.id);
  assert.equal(d.consignes, 'Couper le gaz avant.');
  assert.ok(d.echeance_le, 'échéance de la fiche');
  assert.match(d.description, new RegExp(`${p.reference}.*Entretien de la chaudière`));
  const [t] = tachesDe(d.id);
  assert.equal(o.tache_id, t.id);
  assert.deepEqual([t.titre, t.consignes, t.corps_metier_id, t.duree_estimee_min, t.prestataire_id, t.date_prevue, t.etat],
    ['Entretien de la chaudière', 'Couper le gaz avant.', corps.id, 90, null, null, 'a_faire']);
  const controles = getDb().prepare('SELECT ordre, libelle, type, unite, valeur_min, valeur_max, coche, valeur, conforme FROM tache_controles WHERE tache_id = ? ORDER BY ordre').all(t.id);
  assert.deepEqual(controles, [
    { ordre: 1, libelle: 'Brûleur nettoyé', type: 'case', unite: null, valeur_min: null, valeur_max: null, coche: null, valeur: null, conforme: null },
    { ordre: 2, libelle: 'Pression', type: 'mesure', unite: 'bar', valeur_min: 1, valeur_max: 2.5, coche: null, valeur: null, conforme: null },
  ]);
  const apres = (await gest.get(`/api/plans-preventifs/${p.id}`)).body.data;
  assert.equal(apres.prochaine_echeance, preventif.echeanceSuivante(plusJours(5), 1, 'annee'), 'base « prévue » : avance à la création');
  assert.equal(apres.derniere_fiche.numero, d.numero, 'la fiche du plan rend la dernière fiche générée');
  const j = journal('plan_preventif.generation').find((x) => x.id === p.id);
  assert.deepEqual([j.channel, j.echeance, j.numero, j.sauts, j.anticipee], ['systeme', plusJours(5), d.numero, 0, 0]);
  assert.equal(occurrences(loin.id).length, 0, 'jour de génération pas encore venu');
  assert.equal(occurrences(susp.id).length, 0, 'suspendu');
  await gest.put(`/api/plans-preventifs/${p.id}`, { points: [{ libelle: 'Autre', type: 'case' }] });
  assert.equal(getDb().prepare('SELECT COUNT(*) AS n FROM tache_controles WHERE tache_id = ?').get(t.id).n, 2, 'la copie ne change pas');
  const avant = getDb().prepare("SELECT COUNT(*) AS n FROM demandes WHERE canal = 'preventif'").get().n;
  preventif.generer();
  assert.equal(getDb().prepare("SELECT COUNT(*) AS n FROM demandes WHERE canal = 'preventif'").get().n, avant, 'deuxième passage : rien de plus');
});

test('prestataire : tâche confiée, fiche « Confiée à une entreprise extérieure »', async () => {
  const p = await plan(gest, { corps_metier_id: null, prestataire_id: prestataire.id, titre: 'Ramonage' });
  preventif.generer();
  const [o] = occurrences(p.id);
  const d = demande(o.demande_id);
  assert.equal(d.etat, 'externe');
  assert.equal(tachesDe(d.id)[0].prestataire_id, prestataire.id);
});

test('base « réalisation » : le plan attend la fin des travaux, puis repart de leur date', async () => {
  const p = await plan(gest, { base_calcul: 'realisation', frequence_nombre: 6, frequence_unite: 'mois', titre: 'Contrôle semestriel' });
  preventif.generer();
  assert.equal((await gest.get(`/api/plans-preventifs/${p.id}`)).body.data.prochaine_echeance, plusJours(5), 'pas encore avancé');
  preventif.generer();
  assert.equal(occurrences(p.id).length, 1, 'une seule fiche tant que la première n’est pas terminée');
  const [o] = occurrences(p.id);
  const passer = (etat) => gest.post(`/api/taches/${o.tache_id}/etat`, { etat });
  assert.equal((await passer('en_cours')).status, 200);
  // 0.36.0 (point 5) : la liste de contrôle copiée doit être complète avant « Terminée ».
  assert.equal((await gest.put(`/api/taches/${o.tache_id}/controles`, { reponses: [{ ordre: 1, coche: 1 }, { ordre: 2, valeur: 1.8 }] })).status, 200);
  const fin = await passer('terminee');
  assert.equal(fin.status, 200, JSON.stringify(fin.body));
  assert.equal(demande(o.demande_id).etat, 'terminee');
  assert.equal(occurrences(p.id)[0].realisee_le, jourBxl());
  assert.equal((await gest.get(`/api/plans-preventifs/${p.id}`)).body.data.prochaine_echeance, preventif.echeanceSuivante(jourBxl(), 6, 'mois'));
});

test('fiche annulée (base « réalisation ») : le plan repart de l’échéance', async () => {
  const p = await plan(gest, { base_calcul: 'realisation', frequence_nombre: 3, frequence_unite: 'mois', titre: 'Contrôle trimestriel' });
  preventif.generer();
  const [o] = occurrences(p.id);
  const r = await gest.post(`/api/demandes/${o.demande_id}/transitions`, { etat: 'annulee', commentaire: 'Bâtiment fermé pour travaux' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await gest.get(`/api/plans-preventifs/${p.id}`)).body.data.prochaine_echeance, preventif.echeanceSuivante(plusJours(5), 3, 'mois'));
});

test('échéances manquées : une seule fiche, puis saut à la première échéance à venir, au journal', async () => {
  const p = await plan(gest, { frequence_nombre: 1, frequence_unite: 'mois', titre: 'Contrôle mensuel' });
  // 0.37.0 (point 0) : onze mois avant « dans vingt jours », pour que l'échéance suivante tombe toujours hors du délai de
  // création (14 jours) ; une date fixe (10/01/2026) faisait échouer ce test du 27 au 10 de chaque mois.
  const ancienne = preventif.echeanceSuivante(plusJours(20), -11, 'mois');
  getDb().prepare('UPDATE plans_preventifs SET prochaine_echeance = ? WHERE id = ?').run(ancienne, p.id);
  preventif.generer();
  const occ = occurrences(p.id);
  assert.deepEqual(occ.map((x) => x.echeance), [ancienne]);
  const suite = (await gest.get(`/api/plans-preventifs/${p.id}`)).body.data.prochaine_echeance;
  assert.ok(suite >= jourBxl(), suite);
  assert.ok(preventif.echeanceSuivante(suite, -1, 'mois') < jourBxl(), 'la première échéance à venir, pas une plus lointaine');
  const j = journal('plan_preventif.generation').find((x) => x.id === p.id);
  assert.ok(j.sauts >= 10, JSON.stringify(j));
  preventif.generer();
  assert.equal(occurrences(p.id).length, 1, 'pas de rafale');
});

test('échéance manquée et suivante déjà dans le délai de création : la fiche suivante se crée au passage d’après, une fois (0.37.0)', async () => {
  const p = await plan(gest, { frequence_nombre: 1, frequence_unite: 'mois', titre: 'Contrôle mensuel rapproché' });
  const ancienne = preventif.echeanceSuivante(plusJours(5), -3, 'mois');
  getDb().prepare('UPDATE plans_preventifs SET prochaine_echeance = ? WHERE id = ?').run(ancienne, p.id);
  preventif.generer();
  assert.deepEqual(occurrences(p.id).map((x) => x.echeance), [ancienne]);
  preventif.generer();
  preventif.generer();
  const dates = occurrences(p.id).map((x) => x.echeance);
  assert.equal(dates.length, 2, 'la manquée et la prochaine, rien de plus');
  assert.ok(dates[1] >= jourBxl() && dates[1] <= plusJours(14), dates[1]);
});

test('0.37.0 (D7) : équipement déplacé dans un autre bâtiment : son plan le suit et la fiche se crée au bon endroit', async () => {
  const autre = (await resp.post('/api/lieux', { nature: 'batiment', parent_id: L.site, code: 'GN-D', nom_fr: 'Dépôt', nom_nl: 'Depot' })).body.data.id;
  const eq = (await resp.post('/api/equipements', { code: 'DEP-GN', nom_fr: 'Groupe', nom_nl: 'Groep', lieu_id: L.bat })).body.data.id;
  const p = await gest.post('/api/plans-preventifs', { equipement_id: eq, titre: 'Entretien du groupe', categorie_id: ventil.id, corps_metier_id: corps.id, frequence_nombre: 1, frequence_unite: 'annee',
    prochaine_echeance: plusJours(3) });
  assert.equal(p.status, 201, JSON.stringify(p.body));
  assert.equal((await resp.put(`/api/equipements/${eq}`, { lieu_id: autre })).status, 200);
  assert.equal((await gest.get(`/api/plans-preventifs/${p.body.data.id}`)).body.data.lieu_code, 'GN-D');
  preventif.generer();
  const o = occurrences(p.body.data.id);
  assert.equal(o.length, 1, 'une fiche');
  assert.equal(getDb().prepare('SELECT lieu_id FROM demandes WHERE id = ?').get(o[0].demande_id).lieu_id, autre);
});

test('module éteint : aucune fiche', async () => {
  const p = await plan(gest, { titre: 'Pendant la coupure' });
  await admin.put('/api/modules/preventif', { actif: 0 });
  try { assert.equal(preventif.generer(), 0); } finally { await admin.put('/api/modules/preventif', { actif: 1 }); }
  assert.equal(occurrences(p.id).length, 0);
});

test('« Créer la fiche maintenant » : en avance, une fois, plan actif seulement ; droits et cloison', async () => {
  const p = await plan(gest, { prochaine_echeance: plusJours(200), titre: 'Contrôle à anticiper' });
  const r = await gest.post(`/api/plans-preventifs/${p.id}/generer`, {});
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.match(r.body.data.numero, /-DI-/);
  assert.equal(r.body.data.echeance, plusJours(200));
  assert.equal(journal('plan_preventif.generation').pop().anticipee, 1);
  assert.equal((await gest.get(`/api/plans-preventifs/${p.id}`)).body.data.prochaine_echeance, preventif.echeanceSuivante(plusJours(200), 1, 'annee'));
  const p2 = await plan(gest, { prochaine_echeance: plusJours(200), titre: 'Contrôle à anticiper bis', base_calcul: 'realisation' });
  assert.equal((await gest.post(`/api/plans-preventifs/${p2.id}/generer`, {})).status, 201);
  assert.equal((await gest.post(`/api/plans-preventifs/${p2.id}/generer`, {})).body.code, 'PREVENTIF_DEJA_GENERE');
  await gest.put(`/api/plans-preventifs/${p.id}`, { etat: 'suspendu' });
  assert.equal((await gest.post(`/api/plans-preventifs/${p.id}/generer`, {})).body.code, 'PREVENTIF_SUSPENDU');
  await gest.del(`/api/plans-preventifs/${p.id}`, { motif: 'Fin' });
  assert.equal((await gest.post(`/api/plans-preventifs/${p.id}/generer`, {})).body.code, 'CANCELLED');
  assert.equal((await ouvrier.post(`/api/plans-preventifs/${p2.id}/generer`, {})).status, 403);
  assert.equal((await respB.post(`/api/plans-preventifs/${p2.id}/generer`, {})).status, 403);
});

test('« Lancer la génération » : entité active seulement ; MCP ; droits', async () => {
  const a = await plan(gest, { titre: 'Pour le lancement' });
  const b = await respB.post('/api/plans-preventifs', { lieu_id: L.batB, titre: 'Plan du CPAS', categorie_id: catB.id, corps_metier_id: corpsB.id,
    frequence_nombre: 1, frequence_unite: 'annee', prochaine_echeance: plusJours(3) });
  assert.equal(b.status, 201, JSON.stringify(b.body));
  const r = await resp.post('/api/plans-preventifs/generation', {});
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.data.creees >= 1);
  assert.ok(r.body.data.numeros.length === r.body.data.creees);
  assert.equal(occurrences(a.id).length, 1);
  assert.equal(occurrences(b.body.data.id).length, 0, 'pas l’autre entité');
  assert.equal((await ouvrier.post('/api/plans-preventifs/generation', {})).status, 403);
  const m = await tool(respB, 'lancer_generation_preventive');
  assert.equal(m.data.creees, 1);
  assert.equal(occurrences(b.body.data.id).length, 1);
  const c = await plan(gest, { prochaine_echeance: plusJours(300), titre: 'Par le MCP' });
  const f = await tool(gest, 'generer_fiche_preventive', { id: c.id });
  assert.equal(f.data.echeance, plusJours(300));
  assert.equal((await tool(respB, 'generer_fiche_preventive', { id: c.id })).code, 'FORBIDDEN');
  assert.equal((await tool(ouvrier, 'lancer_generation_preventive')).code, 'FORBIDDEN');
});
