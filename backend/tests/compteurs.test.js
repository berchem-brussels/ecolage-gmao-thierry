/**
 * 0.37.0 (étape 31, point 4 ; CPT-01 à CPT-04) : compteurs, relevés, consommations, entretien à seuil d'heures.
 *   - Compteur : type et unité cohérents, EAN à 18 chiffres et sa clé, cible unique, référence par entité, désactivation.
 *   - Relevé : jamais à venir, un par jour, ni sous le précédent ni au-dessus du suivant, 24 heures par jour au plus, saut
 *     anormal à confirmer ; remplacement du compteur ; annulation avec un motif.
 *   - Consommation : prorata des jours, mois complets, comparaison sur les seuls mois complets, sous-compteurs à part, MWh.
 *   - Plan à compteur : premier des deux termes, une seule fiche, seuil suivant selon la base, annulation, module éteint.
 *   - Droits, déplacement d'un équipement, journal, exports, MCP.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const preventif = require('../src/services/preventif');
const compteurs = require('../src/services/compteurs');

let srv; let admin; let ea; let eb; let resp; let gest; let ouvrier; let agent; let respB;
const L = {}; const E = {}; let cat; let corps;
const U = '/api/compteurs';
const jourBxl = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(d);
const plus = (n, base = jourBxl()) => new Date(Date.parse(`${base}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const tool = async (c, name, args = {}) => { const r = JSON.parse((await c.mcp('tools/call', { name, arguments: args })).body.result.content[0].text); return r.data ?? r; };
const journal = (action) => getDb().prepare('SELECT entity_id, channel, details_json FROM audit_log WHERE action = ? ORDER BY id').all(action).map((x) => ({ id: x.entity_id, channel: x.channel, ...JSON.parse(x.details_json) }));
const base = (x = {}) => ({ type: 'electricite', unite: 'kWh', nom_fr: 'Compteur général', nom_nl: 'Hoofdmeter', lieu_id: L.bat, ...x });
const creer = async (x, c = gest) => { const r = await c.post(U, base(x)); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data; };
const heures = (x = {}) => creer({ type: 'heures', unite: 'h', nom_fr: 'Heures du groupe', nom_nl: 'Uren van de groep', lieu_id: undefined, equipement_id: E.groupe, ...x });
const relever = (id, valeur, date, plusDe = {}, c = ouvrier) => c.post(`${U}/${id}/releves`, { valeur, ...(date && { date_releve: date }), ...plusDe });
const releve = async (...a) => { const r = await relever(...a); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data; };
const refus = (r) => [r.status, r.body.code];
const planDe = async (id) => (await gest.get(`/api/plans-preventifs/${id}`)).body.data;
const creerPlan = async (x) => {
  const r = await gest.post('/api/plans-preventifs', { equipement_id: E.groupe, titre: 'Vidange du groupe', categorie_id: cat, corps_metier_id: corps, frequence_nombre: 1, frequence_unite: 'annee',
    prochaine_echeance: plus(300), declencheur: 'compteur', seuil_pas: 500, ...x });
  assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data;
};
const occurrences = (id) => getDb().prepare('SELECT * FROM preventif_occurrences WHERE plan_id = ? ORDER BY id').all(id);
/** Clé GS1 calculée autrement que dans le service (depuis la droite). */
const ean = (n17) => { let s = 0; for (let i = 16, k = 3; i >= 0; i -= 1, k = 4 - k) s += Number(n17[i]) * k; return `${n17}${(1000 - s) % 10}`; };

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp.cp@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest.cp@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  ouvrier = await person(srv.base, admin, 'ouv.cp@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  agent = await person(srv.base, admin, 'agent.cp@exemple.test', ea.id);
  respB = await person(srv.base, admin, 'resp.cpb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  const lieu = async (body, c = resp) => { const r = await c.post('/api/lieux', body); assert.equal(r.status, 201, JSON.stringify(r.body)); return r.body.data.id; };
  L.site = await lieu({ nature: 'site', code: 'CP', nom_fr: 'Site', nom_nl: 'Site' });
  L.bat = await lieu({ nature: 'batiment', parent_id: L.site, code: 'CP-A', nom_fr: 'École', nom_nl: 'School' });
  L.bat2 = await lieu({ nature: 'batiment', parent_id: L.site, code: 'CP-B', nom_fr: 'Dépôt', nom_nl: 'Depot' });
  L.siteB = await lieu({ nature: 'site', code: 'CPB', nom_fr: 'Autre', nom_nl: 'Ander' }, respB);
  E.groupe = (await resp.post('/api/equipements', { code: 'GE-01', nom_fr: 'Groupe', nom_nl: 'Groep', lieu_id: L.bat })).body.data.id;
  cat = (await resp.get('/api/categories?niveau=nature&q=ventilation')).body.data[0].id;
  corps = (await resp.get('/api/listes-valeurs?liste=corps_metier&q=chauffage')).body.data[0].id;
});
after(() => srv.stop());

test('compteur : unité du type, EAN et sa clé, cible unique, référence par entité, liste et recherche', async () => {
  const bon = ean('54144882000000012');
  const c = await creer({ ean: `${bon.slice(0, 6)} ${bon.slice(6)}` });
  assert.deepEqual([c.reference, c.ean, c.principal, c.batiment_code, c.dernier_releve, c.plans], ['CP-0001', bon, 1, 'CP-A', null, []]);
  assert.deepEqual(refus(await gest.post(U, base({ ean: bon }))), [409, 'COMPTEUR_DUPLICATE']);
  const faux = `${bon.slice(0, 17)}${(Number(bon[17]) + 1) % 10}`;
  for (const x of [{ ean: faux }, { ean: '123' }, { ean: ean('54144882000000099'), type: 'eau', unite: 'm³' }]) assert.deepEqual(refus(await gest.post(U, base(x))), [409, 'COMPTEUR_EAN'], JSON.stringify(x));
  for (const [type, unite] of [['electricite', 'm³'], ['eau', 'kWh'], ['heures', 'L'], ['mazout', 'm³']]) assert.deepEqual(refus(await gest.post(U, base({ type, unite }))), [409, 'COMPTEUR_UNITE']);
  assert.deepEqual(refus(await gest.post(U, base({ equipement_id: E.groupe }))), [409, 'CTL_CIBLE']);
  assert.equal((await gest.post(U, base({ lieu_id: L.siteB }))).status, 403);
  const h = await heures();
  assert.deepEqual([h.lieu_id, h.principal, h.equipement_code], [L.bat, 0, 'GE-01']);
  assert.equal((await creer({ lieu_id: L.siteB }, respB)).reference, 'CP-0001');
  assert.equal((await gest.get(`${U}?q=${bon.slice(4, 14)}`)).body.pagination.total, 1);
  assert.equal((await gest.get(`${U}?lieu_id=${L.site}&type=heures`)).body.data[0].id, h.id);
  assert.equal((await gest.get(`${U}?lieu_id=${L.bat2}`)).body.pagination.total, 0);
});

test('droits : agent refusé ; ouvrier lit et relève, ne gère pas et ne voit pas les consommations', async () => {
  const c = await creer({ nom_fr: 'Droits' });
  for (const u of [U, `${U}/${c.id}`, `${U}/${c.id}/releves`, `${U}/consommation?annee=2026`, `${U}/export?format=csv`]) assert.equal((await agent.get(u)).status, 403, u);
  assert.equal((await relever(c.id, 1, undefined, {}, agent)).status, 403);
  assert.equal((await ouvrier.get(`${U}/${c.id}`)).status, 200);
  assert.equal((await ouvrier.get(`${U}/consommation?annee=2026`)).status, 403);
  assert.equal((await ouvrier.post(U, base())).status, 403);
  assert.equal((await ouvrier.put(`${U}/${c.id}`, { nom_fr: 'X' })).status, 403);
  assert.equal((await ouvrier.del(`${U}/${c.id}`, { motif: 'X' })).status, 403);
  const r = await releve(c.id, 10);
  assert.equal((await ouvrier.post(`${U}/releves/${r.releve_id}/annuler`, { motif: 'X' })).status, 403);
  assert.equal((await ouvrier.post(`${U}/${c.id}/remplacement`, { valeur_fin: 12 })).status, 403);
});

test('relevé : pas à venir, un par jour, sous le précédent, au-dessus du suivant ; un relevé oublié s’ajoute', async () => {
  const c = await creer({ nom_fr: 'Relevés' });
  await releve(c.id, 100, plus(-20));
  await releve(c.id, 200, plus(-10));
  assert.deepEqual(refus(await relever(c.id, 300, plus(1))), [409, 'RELEVE_JOUR_FUTUR']);
  assert.deepEqual(refus(await relever(c.id, 200, plus(-10))), [409, 'RELEVE_DEJA']);
  const bas = await relever(c.id, 199.9);
  assert.deepEqual([bas.status, bas.body.code, bas.body.details], [409, 'RELEVE_INFERIEUR', { precedent: 200, precedent_le: plus(-10) }]);
  assert.deepEqual(refus(await relever(c.id, 201, plus(-15))), [409, 'RELEVE_SUPERIEUR']);
  await releve(c.id, 150.5, plus(-15));
  const l = (await gest.get(`${U}/${c.id}/releves`)).body.data;
  assert.deepEqual(l.map((x) => [x.date_releve, x.valeur, x.consommation, x.jours]), [[plus(-10), 200, 49.5, 5], [plus(-15), 150.5, 50.5, 5], [plus(-20), 100, null, null]]);
  assert.deepEqual((await gest.get(`${U}/${c.id}`)).body.data.dernier_releve.valeur, 200);
  await releve(c.id, 200);
  assert.equal((await relever(c.id, -1)).status, 400);
  assert.deepEqual(refus(await gest.put(`${U}/${c.id}`, { unite: 'MWh' })), [409, 'COMPTEUR_RELEVES']);
  assert.equal((await gest.put(`${U}/${c.id}`, { nom_fr: 'Relevés du mois' })).body.data.nom_fr, 'Relevés du mois');
});

test('heures : jamais plus de 24 par jour ; deux relevés à un jour d’écart admis jusqu’à 48', async () => {
  const c = await heures({ nom_fr: 'Vingt-quatre heures' });
  await releve(c.id, 1000, plus(-1));
  assert.deepEqual(refus(await relever(c.id, 1048.1)), [409, 'RELEVE_HEURES']);
  await releve(c.id, 1040);
});

test('saut anormal : demandé à confirmer avec la moyenne, puis gardé ; réglage 0 ; pas de contrôle sans recul', async () => {
  const c = await creer({ nom_fr: 'Saut' });
  await releve(c.id, 0, plus(-60));
  await releve(c.id, 5000, plus(-50)); // un seul intervalle : rien à comparer
  await releve(c.id, 5100, plus(-10));
  const r = await relever(c.id, 9000);
  assert.deepEqual([r.status, r.body.code, r.body.details], [409, 'RELEVE_A_CONFIRMER', { moyenne_jour: 102, releve_jour: 390, precedent: 5100, precedent_le: plus(-10) }]);
  await resp.put('/api/parametres-entite/compteurs.saut_facteur', { valeur: '0' });
  assert.equal((await gest.get(`${U}/${c.id}/releves`)).body.pagination.total, 3, 'rien d’enregistré');
  const d = await releve(c.id, 9000);
  await gest.post(`${U}/releves/${d.releve_id}/annuler`, { motif: 'Essai' });
  await resp.put('/api/parametres-entite/compteurs.saut_facteur', { valeur: '3' });
  await releve(c.id, 9000, undefined, { confirme: 1 });
  assert.deepEqual((await gest.get(`${U}/${c.id}/releves`)).body.data.map((x) => x.confirme), [1, 0, 0, 0]);
});

test('saut anormal : ni sur un seul intervalle, ni sur moins de 30 jours de recul', async () => {
  const c = await creer({ nom_fr: 'Un intervalle' });
  await releve(c.id, 0, plus(-60)); await releve(c.id, 10, plus(-10));
  await releve(c.id, 9000);
  const d = await creer({ nom_fr: 'Peu de recul' });
  await releve(d.id, 0, plus(-30)); await releve(d.id, 10, plus(-20)); await releve(d.id, 20, plus(-2));
  await releve(d.id, 9000);
});

test('remplacement : consommation sans trou, nouveau numéro, annulable en dernier seulement', async () => {
  const c = await creer({ nom_fr: 'Remplacé', numero_serie: 'ANCIEN' });
  assert.deepEqual(refus(await gest.post(`${U}/${c.id}/remplacement`, { valeur_fin: 5 })), [409, 'RELEVE_REMPLACEMENT']);
  await releve(c.id, 9900, plus(-30));
  const u = `${U}/${c.id}/remplacement`;
  assert.deepEqual(refus(await gest.post(u, { valeur_fin: 9800 })), [409, 'RELEVE_INFERIEUR']);
  assert.deepEqual(refus(await gest.post(u, { valeur_fin: 9950, date_releve: plus(-31) })), [409, 'RELEVE_REMPLACEMENT']);
  const r = await gest.post(u, { valeur_fin: 9950, valeur_debut: 3, date_releve: plus(-20), numero_serie: 'NEUF' });
  assert.deepEqual([r.status, r.body.data.numero_serie, r.body.data.dernier_releve.valeur], [201, 'NEUF', 3]);
  assert.deepEqual(refus(await relever(c.id, 9960, plus(-25))), [409, 'RELEVE_SUPERIEUR']);
  const oublie = await releve(c.id, 9930, plus(-25)); // avant le remplacement : comparé au dernier index de l'ancien
  await gest.post(`${U}/releves/${oublie.releve_id}/annuler`, { motif: 'Essai' });
  const apres = await releve(c.id, 43, plus(-10));
  assert.deepEqual((await gest.get(`${U}/${c.id}/releves`)).body.data.map((x) => x.consommation), [40, 50, null]);
  assert.deepEqual(refus(await gest.post(`${U}/releves/${r.body.data.releve_id}/annuler`, { motif: 'Faux' })), [409, 'RELEVE_DERNIER']);
  await gest.post(`${U}/releves/${apres.releve_id}/annuler`, { motif: 'Faux' });
  const a = await gest.post(`${U}/releves/${r.body.data.releve_id}/annuler`, { motif: 'Faux' });
  assert.deepEqual([a.status, a.body.data.numero_serie, a.body.data.dernier_releve.valeur], [200, 'ANCIEN', 9900]);
  assert.deepEqual(refus(await gest.post(`${U}/releves/${apres.releve_id}/annuler`, { motif: 'Faux' })), [409, 'CANCELLED']);
  assert.equal((await gest.get(`${U}/${c.id}/releves?annules=1`)).body.pagination.total, 4);
});

test('remplacement le jour du dernier relevé : un seul ce jour-là, sans division par zéro', async () => {
  const c = await creer({ nom_fr: 'Même jour', lieu_id: L.bat2, type: 'eau', unite: 'm³' });
  await releve(c.id, 10, plus(-5));
  assert.equal((await gest.post(`${U}/${c.id}/remplacement`, { valeur_fin: 12, date_releve: plus(-5) })).status, 201);
  assert.deepEqual(refus(await gest.post(`${U}/${c.id}/remplacement`, { valeur_fin: 1, date_releve: plus(-5) })), [409, 'RELEVE_REMPLACEMENT']);
  const l = (await gest.get(`${U}/${c.id}/releves`)).body.data;
  assert.deepEqual(l.map((x) => [x.consommation, x.jours]), [[2, 0], [null, null]]);
  const an = Number(plus(-5).slice(0, 4));
  const g = (await gest.get(`${U}/consommation?annee=${an}&compteur_id=${c.id}`)).body.data;
  assert.deepEqual(g.series, [], 'deux relevés du même jour : aucun jour couvert');
  await releve(c.id, 10);
  const total = async (a) => (await gest.get(`${U}/consommation?annee=${a}&compteur_id=${c.id}`)).body.data.compteurs[0].total || 0;
  const deuxAns = (await total(an)) + (Number(plus(0).slice(0, 4)) === an ? 0 : await total(an + 1));
  assert.ok(Math.abs(deuxAns - 12) < 0.01, `les 2 m³ du jour du remplacement comptent : ${deuxAns}`);
  await gest.del(`${U}/${c.id}`, { motif: 'Fin de l’essai' });
});

test('consommation : prorata des jours, année bissextile, mois complets seuls comparés', async () => {
  const c = await creer({ nom_fr: 'Conso', lieu_id: L.bat2 });
  // 1 par jour en 2024 (bissextile), 2 par jour en 2025 jusqu'au 1er juillet.
  await releve(c.id, 0, '2024-01-01'); await releve(c.id, 366, '2025-01-01'); await releve(c.id, 366 + 362, '2025-07-01');
  const { series, compteurs: lignes } = (await gest.get(`${U}/consommation?annee=2025&compteur_id=${c.id}`)).body.data;
  assert.equal(series.length, 1);
  const s = series[0];
  assert.deepEqual(s.mois.slice(0, 7).map((m) => [m.quantite, m.complet]), [[62, true], [56, true], [62, true], [60, true], [62, true], [60, true], [null, false]]);
  assert.deepEqual([s.precedente[1].quantite, s.precedente[11].quantite, s.total], [29, 31, 362]);
  assert.deepEqual(s.comparaison, { mois: [1, 2, 3, 4, 5, 6], quantite: 362, precedente: 182, ecart_pct: 98.9 });
  assert.deepEqual([lignes[0].total, lignes[0].total_precedent], [362, 366]);
  assert.deepEqual((await gest.get(`${U}/consommation?annee=2024&compteur_id=${c.id}`)).body.data.series[0].comparaison, { mois: [], quantite: 0, precedente: 0, ecart_pct: null }, 'rien en 2023');
  // Relevé au milieu d'un mois : couvert, pas complet.
  await releve(c.id, 728 + 14, '2025-07-15');
  const j = (await gest.get(`${U}/consommation?annee=2025&compteur_id=${c.id}`)).body.data.series[0].mois[6];
  assert.deepEqual([j.quantite, j.complet], [14, false]);
});

test('consommation d’un bâtiment : sous-compteur à part, MWh en kWh, un compteur non relevé rend le mois incomplet', async () => {
  const lieu = (await resp.post('/api/lieux', { nature: 'batiment', parent_id: L.site, code: 'CP-C', nom_fr: 'Hall', nom_nl: 'Hal' })).body.data.id;
  const a = await creer({ lieu_id: lieu }); const b = await creer({ lieu_id: lieu, unite: 'MWh' }); const sous = await creer({ lieu_id: lieu, principal: 0 });
  await releve(a.id, 0, '2025-01-01'); await releve(a.id, 310, '2025-02-01');
  await releve(b.id, 0, '2025-01-01'); await releve(b.id, 0.31, '2025-02-01');
  await releve(sous.id, 0, '2025-01-01'); await releve(sous.id, 100, '2025-02-01');
  const lire = async () => (await gest.get(`${U}/consommation?annee=2025&lieu_id=${lieu}`)).body.data;
  let r = await lire();
  assert.deepEqual([r.series.length, r.series[0].unite, r.series[0].compteurs, r.series[0].mois[0].quantite, r.series[0].mois[0].complet], [1, 'kWh', 2, 620, true]);
  assert.deepEqual(r.compteurs.map((x) => x.id).sort(), [a.id, b.id].sort());
  await releve(a.id, 590, '2025-03-01');
  r = await lire();
  assert.deepEqual([r.series[0].mois[1].quantite, r.series[0].mois[1].complet], [280, false]);
  assert.equal((await gest.get(`${U}/consommation?annee=2025&compteur_id=${sous.id}`)).body.data.series[0].total, 100);
});

test('plan à compteur : compteur d’heures en service, seuil au-dessus de l’index ; sinon refusé', async () => {
  const h = await heures(); const e = await creer({ nom_fr: 'Élec' });
  await releve(h.id, 1200, plus(-3));
  const essai = (x) => gest.post('/api/plans-preventifs', { equipement_id: E.groupe, titre: 'Vidange', categorie_id: cat, corps_metier_id: corps, frequence_nombre: 1, frequence_unite: 'annee', prochaine_echeance: plus(300), declencheur: 'compteur', ...x });
  for (const x of [{}, { compteur_id: h.id }, { compteur_id: e.id, seuil_pas: 500 }]) assert.deepEqual(refus(await essai(x)), [409, 'PREVENTIF_COMPTEUR'], JSON.stringify(x));
  assert.deepEqual(refus(await essai({ compteur_id: h.id, seuil_pas: 500, prochain_seuil: 1200 })), [409, 'PREVENTIF_SEUIL']);
  const autre = (await respB.get(U)).body.data[0].id;
  assert.equal((await essai({ compteur_id: autre, seuil_pas: 500 })).status, 403);
  const p = await creerPlan({ compteur_id: h.id });
  assert.deepEqual([p.declencheur, p.compteur_reference, p.seuil_pas, p.prochain_seuil, p.compteur_index], ['compteur', h.reference, 500, 1700, 1200]);
  assert.deepEqual(refus(await gest.del(`${U}/${h.id}`, { motif: 'Fin' })), [409, 'COMPTEUR_PLANS']);
  const c = await gest.put(`/api/plans-preventifs/${p.id}`, { declencheur: 'calendrier' });
  assert.deepEqual([c.body.data.compteur_id, c.body.data.prochain_seuil], [null, null]);
  assert.equal((await gest.del(`${U}/${h.id}`, { motif: 'Fin' })).status, 200);
  assert.deepEqual(refus(await relever(h.id, 1300)), [409, 'CANCELLED']);
  assert.equal((await gest.put(`${U}/${h.id}`, { is_active: 1 })).body.data.is_active, 1);
});

test('seuil atteint : une fiche pour aujourd’hui, échéance et seuil repartent ; rien avant', async () => {
  const h = await heures(); await releve(h.id, 1000, plus(-40));
  const p = await creerPlan({ compteur_id: h.id, prochain_seuil: 1500 });
  assert.deepEqual((await releve(h.id, 1499.9, plus(-15))).fiches, []);
  const r = await releve(h.id, 1510);
  assert.deepEqual([r.fiches.length, r.fiches[0].plan, r.fiches[0].echeance], [1, p.reference, jourBxl()]);
  const d = (await gest.get(`/api/demandes/${r.fiches[0].id}`)).body.data;
  assert.match(d.description, /Compteur : 1510 h, seuil 1500 h\./);
  assert.equal(d.etat, 'qualifiee');
  const x = await planDe(p.id);
  assert.deepEqual([x.prochain_seuil, x.prochaine_echeance], [2000, preventif.echeanceSuivante(jourBxl(), 1, 'annee')]);
  assert.equal(preventif.generer(), 0, 'le passage suivant ne la refait pas');
  assert.equal(occurrences(p.id).length, 1);
  const j = journal('plan_preventif.generation').at(-1);
  assert.deepEqual([j.index, j.seuil, j.channel], [1510, 1500, 'systeme']);
});

test('au plus tard au calendrier : la fiche se crée sans le seuil et les heures repartent du dernier index', async () => {
  const h = await heures(); await releve(h.id, 1000, plus(-40));
  const p = await creerPlan({ compteur_id: h.id, prochaine_echeance: plus(5), delai_generation_jours: 14 });
  await releve(h.id, 1200);
  assert.equal(occurrences(p.id).length, 0);
  assert.equal(preventif.generer(), 1);
  const x = await planDe(p.id);
  assert.deepEqual([occurrences(p.id)[0].echeance, occurrences(p.id)[0].seuil, x.prochain_seuil], [plus(5), null, 1700]);
});

test('base « réalisation » : pas de seconde fiche tant que la première n’est pas faite, puis tout repart de ce jour', async () => {
  const h = await heures(); await releve(h.id, 1000, plus(-60));
  const p = await creerPlan({ compteur_id: h.id, seuil_pas: 100, base_calcul: 'realisation' });
  const r = await releve(h.id, 1150, plus(-20));
  assert.equal(r.fiches.length, 1);
  assert.deepEqual((await releve(h.id, 1300, plus(-3))).fiches, []);
  assert.equal(preventif.generer(), 0);
  assert.equal((await planDe(p.id)).prochaine_echeance, jourBxl());
  const db = getDb();
  preventif.apresPassage(db, { demandeId: r.fiches[0].id, vers: 'terminee' });
  const x = await planDe(p.id);
  assert.deepEqual([x.prochain_seuil, x.prochaine_echeance], [1400, preventif.echeanceSuivante(jourBxl(), 1, 'annee')]);
});

test('relevé faux annulé : le seuil revient ; refait juste, pas de seconde fiche ; fiche annulée, elle se recrée', async () => {
  const h = await heures(); await releve(h.id, 1000, plus(-400));
  const p = await creerPlan({ compteur_id: h.id, prochain_seuil: 1500 });
  const faux = await releve(h.id, 5100, plus(-10));
  assert.deepEqual([faux.fiches.length, (await planDe(p.id)).prochain_seuil], [1, 5500]);
  await gest.post(`${U}/releves/${faux.releve_id}/annuler`, { motif: 'Mal lu' });
  assert.equal((await planDe(p.id)).prochain_seuil, 1500);
  assert.deepEqual((await releve(h.id, 1510, plus(-10))).fiches, [], 'la fiche de ce seuil existe');
  assert.equal((await planDe(p.id)).prochain_seuil, 2000);
  assert.equal(occurrences(p.id).length, 1);
  // Autre plan : relevé annulé et fiche annulée, le seuil redevient dû.
  const h2 = await heures(); await releve(h2.id, 1000, plus(-400));
  const p2 = await creerPlan({ compteur_id: h2.id, prochain_seuil: 1500 });
  const f2 = await releve(h2.id, 1600, plus(-10));
  await gest.post(`${U}/releves/${f2.releve_id}/annuler`, { motif: 'Mal lu' });
  getDb().prepare("UPDATE demandes SET etat = 'annulee' WHERE id = ?").run(f2.fiches[0].id);
  getDb().prepare('UPDATE preventif_occurrences SET echeance = ? WHERE plan_id = ?').run(plus(-10), p2.id);
  assert.equal((await releve(h2.id, 1505, plus(-9))).fiches.length, 1);
});

test('relevé faux et sa fiche annulés, dans les deux ordres et les deux bases : seuil et échéance d’avant reviennent', async () => {
  const annulerFiche = async (id) => { const r = await gest.post(`/api/demandes/${id}/transitions`, { etat: 'annulee', commentaire: 'Créée à tort' }); assert.equal(r.status, 200, JSON.stringify(r.body)); };
  for (const base_calcul of ['prevue', 'realisation']) {
    for (const ficheDabord of [false, true]) {
      const cas = `${base_calcul}, fiche d'abord ${ficheDabord}`;
      const h = await heures(); await releve(h.id, 1000, plus(-400));
      const p = await creerPlan({ compteur_id: h.id, prochain_seuil: 1500, base_calcul, prochaine_echeance: plus(90) });
      const faux = await releve(h.id, 5100, plus(-10));
      assert.equal(faux.fiches.length, 1, cas);
      const annulerLeReleve = async () => assert.equal((await gest.post(`${U}/releves/${faux.releve_id}/annuler`, { motif: 'Mal lu' })).status, 200);
      if (ficheDabord) { await annulerFiche(faux.fiches[0].id); await annulerLeReleve(); } else { await annulerLeReleve(); await annulerFiche(faux.fiches[0].id); }
      const x = await planDe(p.id);
      assert.deepEqual([x.prochain_seuil, x.prochaine_echeance], [1500, plus(90)], cas);
    }
  }
});

test('compteur remplacé : le seuil suit le nouvel index ; annulation du remplacement : il revient', async () => {
  const h = await heures(); await releve(h.id, 1400, plus(-40));
  const p = await creerPlan({ compteur_id: h.id, prochain_seuil: 1500 });
  const r = (await gest.post(`${U}/${h.id}/remplacement`, { valeur_fin: 1450, date_releve: plus(-20) })).body.data;
  assert.equal((await planDe(p.id)).prochain_seuil, 50);
  await gest.post(`${U}/releves/${r.releve_id}/annuler`, { motif: 'Faux' });
  assert.equal((await planDe(p.id)).prochain_seuil, 1500);
  // Seuil dépassé au remplacement même : la fiche se crée, et l'annulation rend le seuil d'avant.
  const s = (await gest.post(`${U}/${h.id}/remplacement`, { valeur_fin: 1520, date_releve: plus(-20) })).body.data;
  assert.equal(s.fiches.length, 1);
  assert.equal((await planDe(p.id)).prochain_seuil, 480);
  await gest.post(`${U}/releves/${s.releve_id}/annuler`, { motif: 'Faux' });
  assert.equal((await planDe(p.id)).prochain_seuil, 1500);
});

test('fréquence plus courte que le délai : le plan ne reste pas bloqué sur une échéance qui a déjà sa fiche', async () => {
  const h = await heures(); await releve(h.id, 1000, plus(-40));
  const p = await creerPlan({ compteur_id: h.id, seuil_pas: 100, frequence_nombre: 10, frequence_unite: 'jour', prochaine_echeance: plus(10), delai_generation_jours: 10 });
  assert.equal(preventif.generer(), 1);
  assert.equal((await releve(h.id, 1200)).fiches.length, 1);
  assert.equal((await planDe(p.id)).prochaine_echeance, plus(20));
});

test('module Compteurs éteint : plus d’écriture, le calendrier continue, le seuil dû se rattrape au retour', async () => {
  const h = await heures(); await releve(h.id, 1000, plus(-40));
  const p = await creerPlan({ compteur_id: h.id, prochain_seuil: 1050 });
  await admin.put('/api/modules/compteurs', { actif: 0 });
  assert.deepEqual(refus(await relever(h.id, 1100)), [403, 'MODULE_DISABLED']);
  getDb().prepare('INSERT INTO compteur_releves (compteur_id, entite_id, date_releve, valeur) VALUES (?, ?, ?, 1100)').run(h.id, ea.id, plus(-1));
  assert.equal(preventif.generer(), 0);
  await admin.put('/api/modules/compteurs', { actif: 1 });
  assert.equal(preventif.generer(), 1);
  assert.equal(occurrences(p.id)[0].seuil, 1050);
});

test('plan suspendu : rien au seuil ; calendrier : échéances d’un plan à compteur estimées', async () => {
  const h = await heures(); await releve(h.id, 1000, plus(-40));
  const p = await creerPlan({ compteur_id: h.id, prochain_seuil: 1050 });
  await gest.put(`/api/plans-preventifs/${p.id}`, { etat: 'suspendu' });
  assert.deepEqual((await releve(h.id, 1100)).fiches, []);
  const q = await creerPlan({ compteur_id: h.id, titre: 'Filtre' });
  const an = plus(300).slice(0, 4);
  const l = (await gest.get(`/api/plans-preventifs/calendrier?annee=${an}`)).body.data.plans.find((x) => x.id === q.id);
  assert.deepEqual(l.mois.flat().map((e) => [e.jour, e.estimee]), [[plus(300), true]]);
  await gest.del(`/api/plans-preventifs/${q.id}`, { motif: 'Essai' });
  await gest.del(`/api/plans-preventifs/${p.id}`, { motif: 'Essai' });
  await gest.del(`${U}/${h.id}`, { motif: 'Essai' });
  assert.deepEqual(refus(await gest.put(`/api/plans-preventifs/${p.id}`, { etat: 'actif' })), [409, 'PREVENTIF_COMPTEUR'], 'compteur hors service');
});

test('équipement déplacé : son compteur le suit', async () => {
  const e = (await resp.post('/api/equipements', { code: 'GE-02', nom_fr: 'Mobile', nom_nl: 'Mobiel', lieu_id: L.bat })).body.data.id;
  const h = await heures({ equipement_id: e });
  assert.equal((await resp.put(`/api/equipements/${e}`, { lieu_id: L.bat2 })).status, 200);
  assert.equal((await gest.get(`${U}/${h.id}`)).body.data.batiment_code, 'CP-B');
});

test('exports : compteurs et consommations, nombres en nombre, mois incomplets nommés, NL', async () => {
  const lire = async (u) => {
    const r = await fetch(`${srv.base}${u}`, { headers: { Cookie: gest.cookie } });
    assert.equal(r.status, 200, u);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(Buffer.from(await r.arrayBuffer())); return wb.worksheets[0];
  };
  const ws = await lire(`${U}/consommation/export?annee=2025&format=xlsx`);
  const t = ws.getRow(1).values;
  const ligne = ws.getSheetValues().find((r) => r && r[t.indexOf('Total 2025')] === 376);
  assert.equal(ligne[t.indexOf('Janvier')], 62);
  assert.equal(ligne[t.indexOf('Mois incomplets')], 'Juillet');
  const l = await lire(`${U}/export?format=xlsx`);
  assert.equal(l.name, 'Compteurs');
  assert.ok(l.rowCount > 5);
  const csv = await (await fetch(`${srv.base}${U}/export?format=csv&type=eau`, { headers: { Cookie: gest.cookie } })).text();
  assert.match(csv, /Code EAN/);
});

test('journal et MCP : écritures notées, références nommées, annulation en deux temps', async () => {
  const c = await tool(gest, 'create_compteur', { type: 'mazout', unite: 'L', nom_fr: 'Cuve', nom_nl: 'Tank', lieu_id: L.bat2 });
  const r = await tool(ouvrier, 'enregistrer_releve_compteur', { id: c.id, valeur: 12 });
  assert.equal(r.dernier_releve.valeur, 12);
  assert.equal((await tool(gest, 'list_releves_compteur', { id: c.id })).length, 1);
  const prep = await tool(gest, 'prepare_annuler_releve_compteur', { id: r.releve_id, motif: 'Faux' });
  await tool(gest, 'confirm_annuler_releve_compteur', { confirmation_token: prep.confirmation_token });
  assert.equal((await tool(gest, 'get_compteur', { id: c.id })).dernier_releve, null);
  for (const a of ['compteur.create', 'compteur.releve', 'compteur.releve_annule']) assert.ok(journal(a).some((x) => x.id === c.id && x.channel === 'mcp'), a);
  const j = (await admin.get('/api/audit?action=plan_preventif.create&limit=50')).body.data.find((x) => x.details.compteur_id);
  assert.match(JSON.stringify(j.references || j), /CP-0/);
});

test('EAN : clé GS1 des dix chiffres possibles, chaque erreur d’un chiffre refusée', () => {
  for (let k = 0; k < 10; k += 1) {
    const bon = ean(`5414488200000${String(1000 + k * 7)}`);
    assert.ok(compteurs.eanValide(bon), bon);
    for (let i = 0; i < 18; i += 1) assert.ok(!compteurs.eanValide(`${bon.slice(0, i)}${(Number(bon[i]) + 1) % 10}${bon.slice(i + 1)}`));
  }
});
