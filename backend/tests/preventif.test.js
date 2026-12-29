/**
 * 0.36.0 (étapes 28 et 29, point 1 ; PRE-01, PRE-03) : plans préventifs.
 *   - Un plan vise un bâtiment, un niveau ou un local actif de l'entité (jamais un site : PREVENTIF_CIBLE), ou un
 *     équipement actif (son lieu est pris d'office ; un lieu donné en plus doit être le sien : PREVENTIF_EQUIPEMENT_LIEU).
 *   - Quoi : titre, catégorie précise et active (celle de la fiche générée), consignes, durée, priorité (P3 par défaut).
 *   - Qui : un corps de métier ou un prestataire actif, l'un des deux (PREVENTIF_QUI).
 *   - Quand : nombre et unité (jour, semaine, mois, année) ; échéance suivante depuis la date prévue (défaut) ou la date
 *     de réalisation (PRE-03) ; première échéance aujourd'hui ou plus tard (PREVENTIF_ECHEANCE_PASSEE) ; génération N
 *     jours avant (14 par défaut). Déclenchement par compteur : tests/compteurs.test.js.
 *   - Liste de contrôle : points ordonnés (case, mesure avec unité et bornes, conforme ou non) ; remplacée en entier.
 *   - Actif, suspendu, annulé avec motif (rien ne s'efface, remise en route possible) ; référence PP-0001 par entité.
 *   - Lecture : preventif:gerer ou demandes:traiter ; écriture : preventif:gerer et module Préventif actif.
 *   - Journal, MCP identique, cloison entre entités.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const { echeanceSuivante } = require('../src/services/preventif');

let srv;
let admin;
let ea;
let eb;
let resp;
let gest;
let ouvrier;
let chef;
let agent;
let lecteur;
let respB;
const L = {};
const E = {};
const C = {};
let corps;
let prestataire;
let prestataireInactif;
let ventil;
let extinct;

const jourBxl = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(d);
const plusJours = (n) => { const d = new Date(`${jourBxl()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const tool = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));
const journal = (action) => getDb().prepare('SELECT entity_id, details_json FROM audit_log WHERE action = ? ORDER BY id').all(action)
  .map((x) => ({ id: x.entity_id, ...JSON.parse(x.details_json) }));

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.pv@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.pv@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  ouvrier = await person(srv.base, admin, 'ouv.pv@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  chef = await person(srv.base, admin, 'chef.pv@exemple.test', ea.id, [[ea.id, 'chef_equipe']]);
  agent = await person(srv.base, admin, 'agent.pv@exemple.test', ea.id);
  lecteur = await person(srv.base, admin, 'lecteur.pv@exemple.test', ea.id, [[ea.id, 'lecteur']]);
  respB = await person(srv.base, admin, 'resp.pvb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const lieu = async (c, body) => { const r = await c.post('/api/lieux', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  const type = (await resp.get('/api/listes-valeurs?liste=type_lieu')).body.data[0].id;
  L.site = await lieu(resp, { nature: 'site', code: 'PV', nom_fr: 'Site', nom_nl: 'Site' });
  L.bat = await lieu(resp, { nature: 'batiment', parent_id: L.site, code: 'PV-A', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' });
  L.niv = await lieu(resp, { nature: 'niveau', parent_id: L.bat, code: 'PV-A-0', nom_fr: 'Rez', nom_nl: 'Gelijkvloers' });
  L.local = await lieu(resp, { nature: 'local', parent_id: L.niv, code: 'PV-A-0-01', nom_fr: 'Chaufferie', nom_nl: 'Stookplaats', type_id: type });
  L.bat2 = await lieu(resp, { nature: 'batiment', parent_id: L.site, code: 'PV-B', nom_fr: 'Bibliothèque', nom_nl: 'Bibliotheek' });
  L.siteB = await lieu(respB, { nature: 'site', code: 'PVB', nom_fr: 'CPAS', nom_nl: 'OCMW' });
  L.batB = await lieu(respB, { nature: 'batiment', parent_id: L.siteB, code: 'PVB-A', nom_fr: 'Siège', nom_nl: 'Zetel' });
  const eq = async (body) => { const r = await resp.post('/api/equipements', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  E.ch = await eq({ code: 'CH-PV', nom_fr: 'Chaudière', nom_nl: 'Ketel', lieu_id: L.local });
  E.vieux = await eq({ code: 'VX-PV', nom_fr: 'Ancien ventilo', nom_nl: 'Oude ventilator', lieu_id: L.local });
  assert.equal((await resp.del(`/api/equipements/${E.vieux}`, { motif: 'Démonté' })).status, 200);
  ventil = (await resp.get('/api/categories?niveau=nature&q=ventilation')).body.data[0];
  extinct = (await resp.get('/api/categories?niveau=nature&q=extincteur')).body.data[0];
  C.domaine = (await resp.get('/api/categories?niveau=domaine&q=chauffage')).body.data[0];
  C.b = (await respB.get('/api/categories?niveau=nature&q=extincteur')).body.data[0];
  corps = (await resp.get('/api/listes-valeurs?liste=corps_metier&q=chauffage')).body.data[0];
  prestataire = (await resp.post('/api/prestataires', { nom: 'Chauffage Dupont', courriel: 'contact@dupont.exemple.test' })).body.data;
  prestataireInactif = (await resp.post('/api/prestataires', { nom: 'Ancienne firme' })).body.data;
  assert.equal((await resp.del(`/api/prestataires/${prestataireInactif.id}`, { motif: 'Marché fini' })).status, 200);
  assert.ok(ventil && extinct && C.domaine && C.b && corps && prestataire.id);
});
after(() => srv.stop());

const base = () => ({
  equipement_id: E.ch, titre: 'Entretien annuel de la chaudière', categorie_id: ventil.id, prestataire_id: prestataire.id,
  frequence_nombre: 1, frequence_unite: 'annee', prochaine_echeance: plusJours(30),
});

test('échéance suivante (PRE-03) : jours, semaines, mois en fin de mois, années, 29 février', () => {
  assert.equal(echeanceSuivante('2027-01-10', 10, 'jour'), '2027-01-20');
  assert.equal(echeanceSuivante('2027-12-27', 2, 'semaine'), '2028-01-10');
  assert.equal(echeanceSuivante('2027-01-31', 1, 'mois'), '2027-02-28', 'fin de mois ramenée au dernier jour');
  assert.equal(echeanceSuivante('2028-01-31', 1, 'mois'), '2028-02-29', 'année bissextile');
  assert.equal(echeanceSuivante('2027-03-31', 6, 'mois'), '2027-09-30');
  assert.equal(echeanceSuivante('2027-11-15', 3, 'mois'), '2028-02-15');
  assert.equal(echeanceSuivante('2028-02-29', 1, 'annee'), '2029-02-28');
  assert.equal(echeanceSuivante('2027-06-01', 5, 'annee'), '2032-06-01');
});

test('création : équipement, lieu pris d’office, défauts, liste de contrôle, référence propre à l’entité, journal', async () => {
  const r = await gest.post('/api/plans-preventifs', {
    ...base(), consignes: 'Prévenir la conciergerie la veille.', duree_estimee_min: 120,
    points: [
      { libelle: 'Brûleur nettoyé', type: 'case' },
      { libelle: 'Pression du circuit', type: 'mesure', unite: 'bar', valeur_min: 1, valeur_max: 2.5 },
      { libelle: 'Évacuation des fumées', type: 'conformite' },
    ],
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const p = r.body.data;
  assert.match(p.reference, /^PP-\d{4}$/);
  assert.equal(p.lieu_id, L.local, 'lieu de l’équipement');
  assert.equal(p.lieu_code, 'PV-A-0-01');
  assert.equal(p.batiment_id, L.bat);
  assert.equal(p.equipement_code, 'CH-PV');
  assert.equal(p.categorie_id, ventil.id);
  assert.equal(p.prestataire_nom, 'Chauffage Dupont');
  assert.equal(p.corps_metier_id, null);
  assert.equal(p.priorite, 'P3', 'priorité par défaut');
  assert.equal(p.delai_generation_jours, 14, 'génération 14 jours avant par défaut');
  assert.equal(p.base_calcul, 'prevue', 'échéance suivante depuis la date prévue par défaut');
  assert.equal(p.etat, 'actif');
  assert.equal(p.prochaine_echeance, plusJours(30));
  assert.equal(p.generation_le, plusJours(16), 'date de génération : échéance moins le délai');
  assert.deepEqual(p.points.map((x) => [x.ordre, x.libelle, x.type, x.unite, x.valeur_min, x.valeur_max]), [
    [1, 'Brûleur nettoyé', 'case', null, null, null],
    [2, 'Pression du circuit', 'mesure', 'bar', 1, 2.5],
    [3, 'Évacuation des fumées', 'conformite', null, null, null],
  ]);
  const j = journal('plan_preventif.create').pop();
  assert.equal(j.id, p.id);
  assert.equal(j.reference, p.reference);
  assert.equal(j.equipement_id, E.ch);
  assert.equal(j.prestataire_id, prestataire.id);
  assert.equal(j.points, 3);
  const l = await resp.post('/api/plans-preventifs', {
    lieu_id: L.bat2, titre: 'Contrôle des extincteurs', categorie_id: extinct.id, corps_metier_id: corps.id, frequence_nombre: 6,
    frequence_unite: 'mois', prochaine_echeance: plusJours(0), base_calcul: 'realisation', delai_generation_jours: 0, priorite: 'P2',
  });
  assert.equal(l.status, 201, JSON.stringify(l.body));
  assert.equal(l.body.data.lieu_id, L.bat2);
  assert.equal(l.body.data.equipement_id, null);
  assert.equal(l.body.data.corps_metier_code, 'chauffage');
  assert.equal(l.body.data.base_calcul, 'realisation');
  assert.deepEqual(l.body.data.points, []);
  assert.equal(Number(l.body.data.reference.slice(3)), Number(p.reference.slice(3)) + 1);
  const b = await respB.post('/api/plans-preventifs', { lieu_id: L.batB, titre: 'Extincteurs du siège', categorie_id: C.b.id,
    corps_metier_id: (await respB.get('/api/listes-valeurs?liste=corps_metier&q=chauffage')).body.data[0].id, frequence_nombre: 1,
    frequence_unite: 'annee', prochaine_echeance: plusJours(60) });
  assert.equal(b.status, 201, JSON.stringify(b.body));
  assert.equal(b.body.data.reference, 'PP-0001', 'numérotation propre à l’autre entité');
});

test('refus : cible, équipement, catégorie, qui, compteur, échéance, points, droits', async () => {
  const code = async (c, body) => { const r = await c.post('/api/plans-preventifs', body); return [r.status, r.body.code]; };
  const { equipement_id: _e, ...sansCible } = base();
  assert.deepEqual(await code(gest, sansCible), [409, 'PREVENTIF_CIBLE']);
  assert.deepEqual(await code(gest, { ...sansCible, lieu_id: L.site }), [409, 'PREVENTIF_CIBLE'], 'pas un site');
  assert.deepEqual(await code(gest, { ...base(), lieu_id: L.bat2 }), [409, 'PREVENTIF_EQUIPEMENT_LIEU']);
  assert.equal((await code(gest, { ...base(), lieu_id: L.local }))[0], 201, 'lieu donné qui est celui de l’équipement');
  assert.deepEqual(await code(gest, { ...base(), equipement_id: E.vieux }), [409, 'EQUIPEMENT_INVALIDE']);
  assert.deepEqual(await code(gest, { ...sansCible, lieu_id: L.batB }), [403, 'FORBIDDEN'], 'cloison');
  assert.deepEqual(await code(gest, { ...base(), categorie_id: C.domaine.id }), [409, 'DEMANDE_CATEGORIE_A_PRECISER']);
  assert.deepEqual(await code(gest, { ...base(), categorie_id: C.b.id }), [403, 'FORBIDDEN']);
  assert.deepEqual(await code(gest, { ...base(), corps_metier_id: corps.id }), [409, 'PREVENTIF_QUI'], 'les deux');
  const { prestataire_id: _p, ...personne } = base();
  assert.deepEqual(await code(gest, personne), [409, 'PREVENTIF_QUI'], 'aucun');
  assert.deepEqual(await code(gest, { ...base(), prestataire_id: prestataireInactif.id }), [409, 'PRESTATAIRE_INVALIDE']);
  assert.deepEqual(await code(gest, { ...personne, corps_metier_id: extinct.id }), [409, 'VALEUR_INVALIDE']);
  assert.deepEqual(await code(gest, { ...base(), declencheur: 'compteur' }), [409, 'PREVENTIF_COMPTEUR']);
  assert.deepEqual(await code(gest, { ...base(), prochaine_echeance: plusJours(-1) }), [409, 'PREVENTIF_ECHEANCE_PASSEE']);
  assert.deepEqual(await code(gest, { ...base(), points: [{ libelle: 'X', type: 'case', unite: 'bar' }] }), [409, 'PREVENTIF_POINT']);
  assert.deepEqual(await code(gest, { ...base(), points: [{ libelle: 'X', type: 'mesure', valeur_min: 3, valeur_max: 2 }] }), [409, 'PREVENTIF_POINT']);
  assert.equal((await code(gest, { ...base(), frequence_unite: 'trimestre' }))[0], 400);
  assert.equal((await code(gest, { ...base(), frequence_nombre: 0 }))[0], 400);
  assert.equal((await code(gest, { ...base(), titre: 'ab' }))[0], 400, 'titre de trois caractères au moins, comme une tâche');
  assert.equal((await code(gest, { ...base(), duree_estimee_min: 10 }))[0], 400);
  assert.equal((await code(gest, { ...base(), points: Array.from({ length: 51 }, (_, i) => ({ libelle: `P${i}`, type: 'case' })) }))[0], 400);
  for (const c of [ouvrier, chef, agent, lecteur]) assert.equal((await c.post('/api/plans-preventifs', base())).status, 403);
});

test('lecture : service technique seulement ; liste filtrée et triée par échéance ; fiche', async () => {
  for (const c of [ouvrier, chef, agent, lecteur]) assert.equal((await c.get('/api/plans-preventifs')).status, 403);
  const l = await gest.get('/api/plans-preventifs?limit=200');
  assert.equal(l.status, 200);
  const echeances = l.body.data.map((p) => p.prochaine_echeance);
  assert.deepEqual(echeances, [...echeances].sort(), 'par échéance');
  assert.ok(l.body.data.every((p) => p.entite_id === ea.id));
  const parBat = (await gest.get(`/api/plans-preventifs?lieu_id=${L.bat}&limit=200`)).body.data;
  assert.ok(parBat.length >= 2, 'un bâtiment rend aussi les plans de ce qu’il contient');
  assert.ok(parBat.every((p) => p.batiment_id === L.bat));
  assert.ok((await gest.get(`/api/plans-preventifs?lieu_id=${L.bat2}`)).body.data.every((p) => p.lieu_id === L.bat2));
  assert.ok((await gest.get(`/api/plans-preventifs?equipement_id=${E.ch}`)).body.data.every((p) => p.equipement_id === E.ch));
  assert.ok((await gest.get(`/api/plans-preventifs?prestataire_id=${prestataire.id}`)).body.data.length >= 1);
  assert.ok((await gest.get(`/api/plans-preventifs?corps_metier_id=${corps.id}`)).body.data.every((p) => p.corps_metier_id === corps.id));
  const avant = (await gest.get(`/api/plans-preventifs?echeance_avant=${plusJours(10)}`)).body.data;
  assert.ok(avant.length >= 1 && avant.every((p) => p.prochaine_echeance <= plusJours(10)));
  const un = l.body.data[0];
  const f = await gest.get(`/api/plans-preventifs/${un.id}`);
  assert.equal(f.status, 200);
  assert.ok(Array.isArray(f.body.data.points));
  assert.equal((await respB.get(`/api/plans-preventifs/${un.id}`)).status, 403);
  assert.equal((await gest.get('/api/plans-preventifs/999999')).status, 404);
});

test('modification : champs, qui, liste remplacée, suspension et reprise, journal ; annulation avec motif et remise en route', async () => {
  const p = (await gest.post('/api/plans-preventifs', { ...base(), points: [{ libelle: 'A', type: 'case' }] })).body.data;
  const m = await gest.put(`/api/plans-preventifs/${p.id}`, { titre: 'Entretien et ramonage', prestataire_id: null, corps_metier_id: corps.id,
    frequence_nombre: 2, frequence_unite: 'annee', points: [{ libelle: 'B', type: 'conformite' }, { libelle: 'C', type: 'mesure', unite: '°C' }] });
  assert.equal(m.status, 200, JSON.stringify(m.body));
  assert.equal(m.body.data.titre, 'Entretien et ramonage');
  assert.equal(m.body.data.prestataire_id, null);
  assert.equal(m.body.data.corps_metier_id, corps.id);
  assert.deepEqual(m.body.data.points.map((x) => [x.ordre, x.libelle, x.type, x.unite]), [[1, 'B', 'conformite', null], [2, 'C', 'mesure', '°C']]);
  const j = journal('plan_preventif.update').pop();
  assert.deepEqual(j.avant.titre, 'Entretien annuel de la chaudière');
  assert.deepEqual(j.apres.frequence_nombre, 2);
  assert.deepEqual(j.points, { avant: 1, apres: 2 });
  assert.deepEqual((await gest.put(`/api/plans-preventifs/${p.id}`, { corps_metier_id: null })).body.code, 'PREVENTIF_QUI');
  assert.deepEqual((await gest.put(`/api/plans-preventifs/${p.id}`, { prochaine_echeance: plusJours(-3) })).body.code, 'PREVENTIF_ECHEANCE_PASSEE');
  assert.equal((await gest.put(`/api/plans-preventifs/${p.id}`, { equipement_id: null, lieu_id: L.bat })).status, 400, 'la cible ne change pas');
  const s = await gest.put(`/api/plans-preventifs/${p.id}`, { etat: 'suspendu' });
  assert.equal(s.body.data.etat, 'suspendu');
  assert.equal((await gest.put(`/api/plans-preventifs/${p.id}`, { etat: 'actif' })).body.data.etat, 'actif');
  const avantNb = journal('plan_preventif.update').length;
  const n = await gest.put(`/api/plans-preventifs/${p.id}`, { titre: 'Entretien et ramonage', points: [{ libelle: 'B', type: 'conformite' }, { libelle: 'C', type: 'mesure', unite: '°C' }] });
  assert.equal(n.status, 200);
  assert.equal(journal('plan_preventif.update').length, avantNb, 'rien au journal sans changement');
  assert.equal((await gest.del(`/api/plans-preventifs/${p.id}`, {})).status, 400, 'motif obligatoire');
  const a = await gest.del(`/api/plans-preventifs/${p.id}`, { motif: 'Chaudière remplacée par une pompe à chaleur' });
  assert.equal(a.status, 200);
  assert.equal(a.body.data.etat, 'annule');
  assert.equal(a.body.data.motif_annulation, 'Chaudière remplacée par une pompe à chaleur');
  assert.equal((await gest.put(`/api/plans-preventifs/${p.id}`, { titre: 'Autre titre' })).body.code, 'CANCELLED');
  assert.ok(!(await gest.get('/api/plans-preventifs?limit=200')).body.data.some((x) => x.id === p.id), 'annulé hors de la liste');
  assert.ok((await gest.get('/api/plans-preventifs?etat=annule&limit=200')).body.data.some((x) => x.id === p.id), 'sauf filtre');
  assert.deepEqual(journal('plan_preventif.deactivate').pop(), { id: p.id, etat: 'actif', motif_annulation: 'Chaudière remplacée par une pompe à chaleur' });
  const r = await gest.put(`/api/plans-preventifs/${p.id}`, { etat: 'actif' });
  assert.equal(r.body.data.etat, 'actif');
  assert.equal(r.body.data.motif_annulation, null);
  assert.deepEqual(journal('plan_preventif.reactivate').pop(), { id: p.id, reference: p.reference, etat: 'actif' });
  for (const c of [ouvrier, chef, agent, lecteur]) assert.equal((await c.put(`/api/plans-preventifs/${p.id}`, { titre: 'Pirate' })).status, 403);
  assert.equal((await respB.put(`/api/plans-preventifs/${p.id}`, { titre: 'Pirate' })).status, 403);
  assert.equal((await respB.del(`/api/plans-preventifs/${p.id}`, { motif: 'x' })).status, 403);
});

test('export Excel et CSV de la liste, mêmes filtres, journal sans contenu', async () => {
  const r = await fetch(`${srv.base}/api/plans-preventifs/export?format=csv&lieu_id=${L.bat2}`, { headers: { Cookie: gest.cookie } });
  assert.equal(r.status, 200);
  const t = (await r.text()).replace(/^\uFEFF/, '');
  const lignes = t.trim().split(/\r?\n/);
  assert.equal(lignes[0], 'Prochaine échéance;Fiche générée le;Référence;Titre;Lieu;Équipement;Catégorie;Fait par;Fréquence;Compteur;Prochain seuil (h);Priorité;État');
  assert.ok(lignes.length >= 2);
  assert.ok(lignes.some((l) => l.includes('Contrôle des extincteurs') && l.includes('PV-B · Bibliothèque') && l.includes(';Tous les 6 mois;;;P2;Actif')), t);
  const x = await fetch(`${srv.base}/api/plans-preventifs/export?format=xlsx`, { headers: { Cookie: resp.cookie } });
  assert.equal(x.status, 200);
  assert.equal((await fetch(`${srv.base}/api/plans-preventifs/export?format=csv`, { headers: { Cookie: ouvrier.cookie } })).status, 403);
  const j = getDb().prepare("SELECT details_json FROM audit_log WHERE action = 'export.liste' ORDER BY id DESC LIMIT 1").get();
  assert.equal(JSON.parse(j.details_json).liste, 'plans_preventifs');
});

test('module Préventif éteint : écriture refusée, lecture gardée', async () => {
  assert.equal((await admin.put('/api/modules/preventif', { actif: 0 })).status, 200);
  try {
    const r = await gest.post('/api/plans-preventifs', base());
    assert.deepEqual([r.status, r.body.code], [403, 'MODULE_DISABLED']);
    assert.equal((await gest.get('/api/plans-preventifs')).status, 200);
  } finally {
    assert.equal((await admin.put('/api/modules/preventif', { actif: 1 })).status, 200);
  }
});

test('MCP : mêmes lignes que l’API, création, modification, annulation en deux appels', async () => {
  const api = (await gest.get('/api/plans-preventifs?limit=200')).body.data;
  assert.deepEqual(await tool(gest, 'list_plans_preventifs'), { data: api });
  const c = await tool(gest, 'create_plan_preventif', { ...base(), titre: 'Par le MCP' });
  assert.match(c.data.reference, /^PP-/);
  assert.deepEqual((await tool(gest, 'get_plan_preventif', { id: c.data.id })).data, (await gest.get(`/api/plans-preventifs/${c.data.id}`)).body.data);
  assert.equal((await tool(gest, 'update_plan_preventif', { id: c.data.id, etat: 'suspendu' })).data.etat, 'suspendu');
  const prep = await tool(gest, 'prepare_deactivate_plan_preventif', { id: c.data.id, motif: 'Essai' });
  assert.ok(prep.data.confirmation_token, JSON.stringify(prep));
  assert.equal(prep.data.action, 'deactivate_plan_preventif');
  const done = await tool(gest, 'confirm_deactivate_plan_preventif', { confirmation_token: prep.data.confirmation_token });
  assert.equal(done.data.etat, 'annule');
  assert.equal((await tool(respB, 'get_plan_preventif', { id: c.data.id })).code, 'FORBIDDEN');
  assert.equal((await tool(ouvrier, 'list_plans_preventifs')).code, 'FORBIDDEN');
});

test('démonstration : plans préventifs sur les équipements et bâtiments de démo ; jamais réécrits ; --retirer les annule, la commande suivante les remet', () => {
  const fs = require('fs');
  const os = require('os');
  const path = require('path');
  const { spawnSync } = require('child_process');
  const { SOUS_PROCESSUS_MAX_MS } = require('./helpers');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gmao-demo-prev-'));
  const env = { PATH: process.env.PATH, NODE_ENV: 'test', APP_TEST_MODE: '1', DB_PATH: path.join(dir, 'd.db'), DEMO_ALLOWED: '1' };
  const run = (args = [], code = '') => spawnSync(process.execPath, code ? ['-e', code, ...args] : ['src/demo.js', ...args],
    { cwd: path.join(__dirname, '..'), env, encoding: 'utf8', timeout: SOUS_PROCESSUS_MAX_MS });
  const install = run([], `require('./src/database').initDb().then((db) => {
    const e1 = db.prepare("INSERT INTO entites (code, nom_fr, nom_nl) VALUES ('AC', 'A', 'A')").run().lastInsertRowid;
    db.prepare("INSERT INTO entites (code, nom_fr, nom_nl) VALUES ('CPAS', 'C', 'C')").run();
    db.prepare("INSERT INTO users (email, first_name, last_name, user_role, entite_id) VALUES ('x@exemple.test', 'x', 'x', 'admin', ?)").run(e1);
    require('./src/database').saveNow();
  })`);
  assert.equal(install.status, 0, install.stderr);
  const q = (sql) => JSON.parse(run([sql], "require('./src/database').initDb().then((db) => console.log(JSON.stringify(db.prepare(process.argv[1]).all())))").stdout.trim().split('\n').pop());
  const eq = run(['--equipements']);
  assert.equal(eq.status, 0, eq.stderr);
  assert.match(eq.stdout, /8 plan\(s\) préventif\(s\), 7 compteur\(s\) et 7 contrôle\(s\)/);
  const plans = q(`SELECT p.reference, n.code AS entite, l.code AS lieu, e.code AS equipement, c.code AS categorie, p.etat, p.is_demo, p.prochaine_echeance,
    p.delai_generation_jours, (SELECT COUNT(*) FROM plan_preventif_points x WHERE x.plan_id = p.id) AS points
    FROM plans_preventifs p JOIN entites n ON n.id = p.entite_id JOIN lieux l ON l.id = p.lieu_id LEFT JOIN equipements e ON e.id = p.equipement_id
    JOIN categories c ON c.id = p.categorie_id ORDER BY p.entite_id, p.reference`);
  assert.equal(plans.length, 8);
  assert.ok(plans.every((p) => p.is_demo === 1 && p.etat === 'actif' && p.prochaine_echeance >= jourBxl()));
  assert.deepEqual(plans.filter((p) => p.entite === 'AC').map((p) => p.reference), ['PP-0001', 'PP-0002', 'PP-0003', 'PP-0004', 'PP-0005', 'PP-0006']);
  assert.ok(plans.some((p) => p.equipement === 'AC-CH-01' && p.points >= 3), 'la chaudière, avec sa liste de contrôle');
  assert.ok(plans.filter((p) => p.prochaine_echeance <= plusJours(p.delai_generation_jours)).length >= 2, 'au moins deux fiches créées au démarrage suivant');
  const again = run(['--equipements']);
  assert.match(again.stdout, /0 plan\(s\) préventif\(s\), 0 compteur\(s\) et 0 contrôle\(s\)/);
  assert.equal(run(['--retirer']).status, 0);
  assert.deepEqual(q('SELECT DISTINCT etat FROM plans_preventifs'), [{ etat: 'annule' }]);
  assert.deepEqual(q('SELECT (SELECT SUM(is_active) FROM compteurs) AS c, (SELECT SUM(is_active) FROM controles) AS k'), [{ c: 0, k: 0 }]);
  assert.equal(run(['--equipements']).status, 0);
  assert.deepEqual(q("SELECT COUNT(*) AS n FROM plans_preventifs WHERE etat <> 'actif'"), [{ n: 0 }]);
  assert.equal(q('SELECT COUNT(*) AS n FROM plans_preventifs')[0].n, 8, 'rien de créé en double');
  // 0.37.0 : compteurs et contrôles remis ; index croissants ; le plan à compteur est à 40 heures de son seuil.
  assert.deepEqual(q('SELECT COUNT(*) AS n, SUM(is_active) AS actifs FROM compteurs'), [{ n: 7, actifs: 7 }]);
  assert.deepEqual(q('SELECT COUNT(*) AS n, SUM(is_active) AS actifs FROM controles'), [{ n: 7, actifs: 7 }]);
  assert.deepEqual(q('SELECT COUNT(*) AS n FROM compteur_releves a JOIN compteur_releves b ON b.compteur_id = a.compteur_id AND b.date_releve > a.date_releve AND b.valeur < a.valeur'), [{ n: 0 }]);
  assert.deepEqual(q("SELECT p.seuil_pas AS pas, p.prochain_seuil AS seuil, (SELECT MAX(valeur) FROM compteur_releves r WHERE r.compteur_id = p.compteur_id) AS derniere FROM plans_preventifs p WHERE p.declencheur = 'compteur'"), [{ pas: 500, seuil: 4500, derniere: 4460 }]);
  assert.deepEqual(q('SELECT COUNT(*) AS n FROM controle_remarques'), [{ n: 3 }]);
});
