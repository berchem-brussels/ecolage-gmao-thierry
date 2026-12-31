/**
 * 0.38.0 (étape 32, point 2 ; IMP-01, IMP-02, REF-04) : les dix autres listes importables. Pour chacune : création par le service
 * de l'écran, simulation égale à l'import, rejeu sans doublon, fiche désactivée laissée telle quelle, refus qui disent quoi corriger,
 * droits, module, cloison entre entités, modèle relu.
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, setup, person } = require('./helpers');
const { getDb } = require('../src/database');
const lecture = require('../src/imports/lecture');

let srv; let admin; let ea; let eb; let resp; let gest; let resa; let respB; let ouvrier; let chef; let agent; let libre;
const L = (ligne, valeurs) => ({ ligne, valeurs });
const un = (sql, ...p) => getDb().prepare(sql).get(...p);
const n = (table, e = ea) => un(`SELECT COUNT(*) AS n FROM ${table} WHERE entite_id = ?`, e.id).n;
const lieu = (code, e = ea) => un('SELECT * FROM lieux WHERE entite_id = ? AND code = ?', e.id, code);
const demain = (j = 30) => new Date(Date.now() + j * 86400000).toISOString().slice(0, 10);
const ean = (b) => { const s = [...b].reduce((t, c, i) => t + Number(c) * (i % 2 ? 1 : 3), 0); return b + ((10 - (s % 10)) % 10); };

/** Simule, importe, compare les deux, rejoue : rien de neuf la seconde fois. Rend le rapport de l'import. */
async function jouer(c, type, lignes, etats, options = {}) {
  const envoi = { lignes: lignes.map((v, i) => L(i + 2, v)), ...options };
  const table = { salles: 'salles', materiel: 'materiel_articles', prestataires: 'prestataires', compteurs: 'compteurs', releves: 'compteur_releves', controles: 'controles', plans_preventifs: 'plans_preventifs', equipes: 'equipes', services: 'services' }[type];
  const total = () => (table ? un(`SELECT COUNT(*) AS n FROM ${table}`).n : 0);
  const avant = total();
  const audit = () => un('SELECT COUNT(*) AS n FROM audit_log').n;
  const traces = audit();
  const s = (await c.post(`/api/imports/${type}/simuler`, envoi)).body;
  assert.ok(s.data, JSON.stringify(s));
  assert.deepEqual([total(), audit()], [avant, traces], 'la simulation n’écrit rien');
  const r = (await c.post(`/api/imports/${type}`, envoi)).body.data;
  const vue = (x) => x.lignes.map((l) => [l.ligne, l.etat, l.nom, l.code, l.messages]);
  assert.deepEqual(vue(s.data), vue(r), 'la simulation dit ce que fait l’import');
  assert.deepEqual(r.lignes.map((l) => l.etat), etats, JSON.stringify(r.lignes, null, 1));
  if (table) assert.equal(total(), avant + r.crees);
  const bis = (await c.post(`/api/imports/${type}`, envoi)).body.data;
  assert.equal(bis.crees, 0, JSON.stringify(bis.lignes));
  if (table) assert.equal(total(), avant + r.crees, 'rejeu sans doublon');
  return r;
}
const motifs = (r, attendus) => attendus.forEach(([i, m]) => assert.match(r.lignes[i].messages[0] || '', m, `ligne ${i}`));

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  resp = await person(srv.base, admin, 'resp@exemple.test', ea.id, [[ea.id, 'responsable']]);
  gest = await person(srv.base, admin, 'gest@exemple.test', ea.id, [[ea.id, 'gestionnaire']]);
  resa = await person(srv.base, admin, 'resa@exemple.test', ea.id, [[ea.id, 'gestionnaire_reservations']]);
  respB = await person(srv.base, admin, 'respb@exemple.test', eb.id, [[eb.id, 'responsable']]);
  ouvrier = await person(srv.base, admin, 'ouvrier@exemple.test', ea.id, [[ea.id, 'ouvrier']]);
  chef = await person(srv.base, admin, 'chef@exemple.test', ea.id, [[ea.id, 'chef_equipe'], [ea.id, 'valideur']]);
  agent = await person(srv.base, admin, 'agent@exemple.test', ea.id);
  libre = await person(srv.base, admin, 'libre@exemple.test', ea.id);
  await admin.put(`/api/users/${chef.id}`, { first_name: 'Zoé', last_name: 'Chef' });
  const lieux = [
    { nature: 'site', code: 'S', nom_fr: 'Centre', nom_nl: 'Centrum' }, { nature: 'batiment', code: 'B1', nom_fr: 'Maison', nom_nl: 'Huis', dans: 'S' }, { nature: 'batiment', code: 'B2', nom_fr: 'Annexe', nom_nl: 'Bijgebouw', dans: 'S' },
    ...['L1', 'L2', 'L3', 'L4'].map((c) => ({ nature: 'local', code: c, nom_fr: `Salle ${c}`, nom_nl: `Zaal ${c}`, dans: 'B1', type: 'bureau' })),
  ];
  for (const c of [resp, respB]) assert.equal((await c.post('/api/imports/lieux', { lignes: lieux.map((v, i) => L(i + 2, v)) })).body.data.crees, 7);
  assert.equal((await resp.post('/api/imports/equipements', { lignes: [L(2, { code: 'CH1', nom_fr: 'Chaudière', nom_nl: 'Ketel', lieu: 'B1' }), L(3, { code: 'CH2', nom_fr: 'Groupe', nom_nl: 'Groep', lieu: 'B2' })] })).body.data.crees, 2);
});
after(() => srv.stop());

test('salles : capacités par configuration, valeurs multiples, local seulement, rejeu', async () => {
  const lignes = [
    { lieu: 'L1', capacites: 'Réunion 20, théâtre : 40 personnes', equipements: 'Écran ou projecteur, visio', pmr: 'x', mode_confirmation: 'Immédiate' },
    { lieu: 'Maison > Salle L2', capacites: '15', configuration: 'Réunion' },
    { lieu: 'L3', capacites: '15' }, { lieu: 'L3', capacites: 'Trapèze 12' }, { lieu: 'L3', capacites: 'beaucoup' }, { lieu: 'B1', capacites: 'Réunion 5' },
    { lieu: 'L3', capacites: 'Réunion 5', equipements: 'visio, jacuzzi' }, { lieu: 'L3', capacites: 'Réunion 5', regles_fr: 'Seul' }, { lieu: 'L3', capacites: 'Réunion 5, reunion 6' }, { lieu: 'L3', capacites: 'Réunion 90000' }, { lieu: 'L1', capacites: 'Réunion 1' },
  ];
  const r = await jouer(resa, 'salles', lignes, ['cree', 'cree', ...Array(9).fill('refuse')]);
  motifs(r, [[2, /pour quelle configuration/], [3, /« Trapèze » : elle n'est pas dans la liste/], [4, /par exemple/], [5, /n'est pas un local/], [6, /« jacuzzi » n'est pas dans la liste/], [9, /Capacité » n'est pas valable/], [10, /Même local que la ligne 2/]]);
  const s = un('SELECT * FROM salles WHERE id = ?', r.lignes[0].id);
  assert.deepEqual([s.pmr, s.mode_confirmation, s.lieu_id], [1, 'immediate', lieu('L1').id]);
  const f = (await resa.get(`/api/salles/${s.id}`)).body.data;
  assert.deepEqual(f.capacites.map((c) => c.capacite).sort(), [20, 40]);
  assert.equal(f.equipements.length, 2);
  assert.equal(r.lignes[0].nom, 'L1');
  await resa.del(`/api/salles/${s.id}`, { motif: 'Travaux' });
  const bis = (await resa.post('/api/imports/salles', { lignes: [L(2, lignes[0])] })).body.data;
  assert.match(bis.lignes[0].messages[0], /Désactivé dans l’application/);
  assert.equal(un('SELECT is_active FROM salles WHERE id = ?', s.id).is_active, 0);
});

test('matériel : quantité ou unités déduites, montants en euros, code unique', async () => {
  const b = { nom_fr: 'Chaise', nom_nl: 'Stoel' };
  const r = await jouer(resa, 'materiel', [
    { ...b, code: 'CHAISE', quantite_totale: '120', lieu_stockage: 'Annexe', bareme_manque: '12,35', preparation_h: '4' }, { ...b, code: 'PROJ', unites: '01; 02,03' },
    { ...b, code: 'X1' }, { ...b, code: 'X2', unites: 'a, A' }, { ...b, code: 'X3', quantite_totale: '2,5' }, { ...b, code: 'é' }, { ...b, code: 'X4', quantite_totale: '1', lieu_stockage: 'Nulle part' },
    { ...b, code: 'X5', quantite_totale: '1', unites: '1' }, { ...b, code: 'X6', quantite_totale: '1', bareme_manque: '-5' }, { ...b, code: 'chaise', quantite_totale: '3' },
  ], ['cree', 'cree', ...Array(8).fill('refuse')]);
  motifs(r, [[2, /quantité totale/], [3, /écrit deux fois/], [4, /Quantité » n'est pas valable/], [5, /20 caractères/], [6, /n'existe ni/], [8, /Montant d’un manque \(€\) » n'est pas valable/], [9, /Même code que la ligne 2/]]);
  const a = un("SELECT * FROM materiel_articles WHERE code = 'CHAISE'");
  assert.deepEqual([a.suivi, a.quantite_totale, a.bareme_manque_cents, a.preparation_h, a.lieu_stockage_id], ['quantite', 120, 1235, 4, lieu('B2').id]);
  assert.equal(un("SELECT COUNT(*) AS n FROM materiel_unites u JOIN materiel_articles a ON a.id = u.article_id WHERE a.code = 'PROJ'").n, 3);
});

test('prestataires : numéro d’entreprise sous toutes ses écritures, même nom reconnu, homonyme au numéro différent admis', async () => {
  const r = await jouer(resp, 'prestataires', [
    { nom: 'Alpha SA', numero_entreprise: 'BE 0123.456.749', langue: 'Néerlandais', corps_metier: 'Électricité, plomberie', courriel: 'a@exemple.test' }, { nom: 'Beta' },
    { nom: 'Autre nom', numero_entreprise: '0123456749' }, { nom: 'BETA' }, { nom: 'Gamma', numero_entreprise: '0123.456.748' }, { nom: 'Delta', courriel: 'pas-un-courriel' },
  ], ['cree', 'cree', 'refuse', 'refuse', 'refuse', 'refuse']);
  motifs(r, [[2, /Même prestataire que la ligne 2/], [3, /ligne 3/], [5, /Courriel » n'est pas valable/]]);
  const p = un("SELECT * FROM prestataires WHERE nom = 'Alpha SA'");
  assert.deepEqual([p.numero_entreprise, p.langue], ['0123.456.749', 'nl']);
  assert.equal(un('SELECT COUNT(*) AS n FROM prestataire_corps WHERE prestataire_id = ?', p.id).n, 2);
  const s = (await resp.post('/api/imports/prestataires/simuler', { lignes: [L(2, { nom: 'Beta', numero_entreprise: '0200.000.041' }), L(3, { nom: 'Alpha SA', numero_entreprise: '0200.000.041' })] })).body.data;
  assert.match(s.lignes[0].messages[0], /sans numéro d’entreprise/);
  assert.notEqual(s.lignes[1].etat, 'present', 'même nom, autre numéro : une autre société');
});

test('compteurs : lieu ou équipement, unité habituelle, EAN contrôlé, sous-compteur, rejeu', async () => {
  const e = ean('54144882000000001');
  const c = { nom_fr: 'Général', nom_nl: 'Hoofdmeter' };
  const r = await jouer(gest, 'compteurs', [
    { ...c, type: 'Électricité', lieu: 'B1', ean: `${e.slice(0, 8)} ${e.slice(8)}`, numero_serie: 'N-77' }, { ...c, type: 'eau', lieu: 'B1', principal: 'non' }, { nom_fr: 'Heures', nom_nl: 'Uren', type: 'heures', equipement: 'CH1' },
    { ...c, type: 'gaz', unite: 'L', lieu: 'B1' }, { ...c, type: 'electricite', lieu: 'B2', ean: '541448820000000000' }, { ...c, type: 'eau' }, { ...c, type: 'eau', equipement: 'CH1', lieu: 'B2' }, { ...c, type: 'eau', equipement: 'ZZ' }, { ...c, type: 'eau', lieu: 'B1' }, { nom_fr: 'Autre nom', nom_nl: 'x', type: 'electricite', lieu: 'B2', ean: e },
  ], ['cree', 'cree', 'cree', ...Array(7).fill('refuse')]);
  motifs(r, [[3, /unité/], [4, /EAN/], [5, /un lieu ou un équipement/], [6, /n'est pas celui de l'équipement CH1 \(B1\)/], [7, /« ZZ » : introuvable/], [8, /Même compteur que la ligne 3/], [9, /Même compteur que la ligne 2/]]);
  const lire = (i) => un('SELECT * FROM compteurs WHERE id = ?', r.lignes[i].id);
  assert.deepEqual([lire(0).unite, lire(0).ean, lire(0).principal, lire(1).unite, lire(1).principal, lire(2).unite, lire(2).principal, lire(2).lieu_id], ['kWh', e, 1, 'm³', 0, 'h', 0, lieu('B1').id]);
});

test('relevés : dans n’importe quel ordre, autre index du même jour refusé, relevé annulé jamais remis, saut à confirmer', async () => {
  const r = await jouer(gest, 'releves', [
    { compteur: 'CP-0001', date: '01/03/2026', valeur: '300' }, { compteur: 'n-77', date: '01/01/2026', valeur: '100,5' }, { compteur: ean('54144882000000001'), date: '01/02/2026', valeur: '200' },
    { compteur: 'CP-0001', date: '15/02/2026', valeur: '150' }, { compteur: 'CP-0001', date: '01/02/2026', valeur: '201' }, { compteur: 'CP-9999', date: '01/02/2026', valeur: '1' }, { compteur: 'CP-0001', date: '01/01/2099', valeur: '900' },
    { compteur: 'Général', date: '01/02/2026', valeur: '5' }, { compteur: 'CP-0001', date: '01/04/2026', valeur: '-4' }, { compteur: 'CP-0001', date: '01/04/2026', valeur: '99999' },
  ], ['cree', 'cree', 'cree', ...Array(7).fill('refuse')]);
  motifs(r, [[3, /sous le précédent/], [4, /Un autre index est déjà noté/], [5, /introuvable/], [6, /à venir/], [7, /plusieurs correspondent \(CP-000/], [8, /Index » n'est pas valable/], [9, /bien plus forte/]]);
  // Du plus récent au plus ancien dans le fichier : l'index impossible est vu quand même (plus de 24 h par jour).
  const h = (await gest.post('/api/imports/releves/simuler', { lignes: [L(2, { compteur: 'Heures', date: '02/01/2025', valeur: '5000' }), L(3, { compteur: 'Heures', date: '01/01/2025', valeur: '10' })] })).body.data;
  assert.deepEqual(h.lignes.map((l) => [l.ligne, l.etat]), [[2, 'refuse'], [3, 'cree']], JSON.stringify(h));
  const ok = (await gest.post('/api/imports/releves', { lignes: [L(2, { compteur: 'CP-0001', date: '01/04/2026', valeur: '99999', confirme: 'oui' })] })).body.data;
  assert.equal(ok.crees, 1, JSON.stringify(ok));
  getDb().prepare("UPDATE compteur_releves SET annule = 1, motif_annulation = 'faux' WHERE id = ?").run(ok.lignes[0].id);
  const bis = (await gest.post('/api/imports/releves', { lignes: [L(2, { compteur: 'CP-0001', date: '01/04/2026', valeur: '99999', confirme: 'oui' })] })).body.data;
  assert.deepEqual([bis.crees, bis.presents], [0, 1]);
  assert.match(bis.lignes[0].messages[0], /annulé dans l’application/);
});

test('contrôles : type par code ou nom, cible, organisme connu ; un contrôle retiré reste retiré', async () => {
  const t = un('SELECT * FROM types_controle WHERE entite_id = ? AND is_active = 1 ORDER BY id LIMIT 1', ea.id);
  const o = un('SELECT * FROM types_controle WHERE entite_id = ? AND is_active = 1 ORDER BY id DESC LIMIT 1', ea.id);
  const r = await jouer(gest, 'controles', [
    { type_controle: t.code.toLowerCase(), equipement: 'CH1', prochaine_echeance: '30/06/2027', prestataire: 'alpha sa' }, { type_controle: o.libelle_nl, lieu: 'B2', prochaine_echeance: '2025-01-01' },
    { type_controle: 'Inventé', lieu: 'B2', prochaine_echeance: '30/06/2027' }, { type_controle: t.code, lieu: 'B2', prochaine_echeance: '30/06/2027', prestataire: 'Inconnu' }, { type_controle: t.code, equipement: 'Chaudière', prochaine_echeance: '01/01/2030' }, { type_controle: t.code, lieu: 'B2' },
  ], ['cree', 'cree', 'refuse', 'refuse', 'refuse', 'refuse']);
  motifs(r, [[2, /Type de contrôle « Inventé » : introuvable/], [3, /Prestataire « Inconnu » : introuvable/], [4, /ligne 2/], [5, /Prochaine échéance » est vide/]]);
  const c = un('SELECT * FROM controles WHERE id = ?', r.lignes[0].id);
  assert.equal(c.prochaine_echeance, '2027-06-30', 'la date d’une ligne déjà connue ne remplace rien');
  assert.ok(c.prestataire_id);
  getDb().prepare("UPDATE controles SET is_active = 0, motif_desactivation = 'x' WHERE id = ?").run(c.id);
  const bis = (await gest.post('/api/imports/controles', { lignes: [L(2, { type_controle: t.code, equipement: 'CH1', prochaine_echeance: '30/06/2027' })] })).body.data;
  assert.deepEqual([bis.crees, bis.presents], [0, 1]);
});

test('plans préventifs : catégorie par nom ou chemin, qui, points, compteur d’heures ; seuil atteint par un relevé importé', async () => {
  const cat = un(`SELECT c.*, p.libelle_fr AS p_fr FROM categories c JOIN categories p ON p.id = c.parent_id WHERE c.entite_id = ? AND c.is_active = 1 AND p.is_active = 1 ORDER BY c.id LIMIT 1`, ea.id);
  const b = { categorie: `${cat.p_fr} > ${cat.libelle_fr}`, frequence_nombre: '1', frequence_unite: 'ans', prochaine_echeance: demain() };
  const r = await jouer(gest, 'plans_preventifs', [
    { ...b, titre: 'Entretien', equipement: 'CH1', corps_metier: 'chauffage', points: 'Filtre ; Pression, à froid', priorite: 'p2' }, { ...b, titre: 'Entretien', equipement: 'CH2', prestataire: '0123456749', categorie: cat.code },
    { ...b, titre: 'Toutes les 100 h', equipement: 'CH1', corps_metier: 'chauffage', compteur: 'Heures', seuil_pas: '100' },
    { ...b, titre: 'Sans qui', lieu: 'B1' }, { ...b, titre: 'Deux', lieu: 'B1', corps_metier: 'chauffage', prestataire: 'Beta' }, { ...b, titre: 'Passé', lieu: 'B1', corps_metier: 'chauffage', prochaine_echeance: '01/01/2020' },
    { ...b, titre: 'Catégorie', lieu: 'B1', corps_metier: 'chauffage', categorie: 'Rien' }, { ...b, titre: 'Site', lieu: 'S', corps_metier: 'chauffage' }, { ...b, titre: 'Seuil', lieu: 'B1', corps_metier: 'chauffage', seuil_pas: '10' }, { ...b, titre: 'ENTRETIEN', equipement: 'CH1', corps_metier: 'chauffage' }, { ...b, titre: 'Fréquence', lieu: 'B1', corps_metier: 'chauffage', frequence_nombre: '0' },
  ], ['cree', 'cree', 'cree', ...Array(8).fill('refuse')]);
  motifs(r, [[6, /Catégorie « Rien » : introuvable/], [8, /demande un compteur d’heures/], [9, /Même plan au même endroit que la ligne 2/], [10, /Tous les \(nombre\) » n'est pas valable/]]);
  const p = un('SELECT * FROM plans_preventifs WHERE id = ?', r.lignes[0].id);
  assert.deepEqual([p.categorie_id, p.priorite, p.frequence_unite], [cat.id, 'P2', 'annee']);
  assert.deepEqual(getDb().prepare('SELECT libelle FROM plan_preventif_points WHERE plan_id = ? ORDER BY ordre').all(p.id).map((x) => x.libelle), ['Filtre', 'Pression, à froid']);
  const h = un('SELECT * FROM plans_preventifs WHERE id = ?', r.lignes[2].id);
  assert.deepEqual([h.declencheur, h.seuil_pas, h.prochain_seuil], ['compteur', 100, 100]);
  const avant = n('demandes');
  const releve = { lignes: [L(2, { compteur: 'Heures', date: '01/06/2026', valeur: '120' })] };
  const s = (await gest.post('/api/imports/releves/simuler', releve)).body.data;
  assert.match(s.lignes[0].messages[0], /une fiche préventive est créée/);
  assert.equal(n('demandes'), avant, 'la fiche simulée n’existe pas');
  assert.equal((await gest.post('/api/imports/releves', releve)).body.data.crees, 1);
  assert.equal(n('demandes'), avant + 1);
});

test('équipes : chef et membres par courriel ou par nom, rôle exigé', async () => {
  const b = { nom_fr: 'Équipe', nom_nl: 'Ploeg' };
  const r = await jouer(resp, 'equipes', [
    { ...b, code: 'ELEC', chef: 'Chef Zoé', membres: 'OUVRIER@exemple.test, chef@exemple.test' }, { ...b, code: 'E2', chef: 'agent@exemple.test' }, { ...b, code: 'E3', membres: 'agent@exemple.test' },
    { ...b, code: 'E4', membres: 'respb@exemple.test' }, { ...b, code: 'E5', chef: 'Prénom Nom' }, { ...b, code: 'E' },
  ], ['cree', 'refuse', 'refuse', 'refuse', 'refuse', 'refuse']);
  motifs(r, [[1, /Chef d’équipe/], [2, /ouvriers/], [3, /introuvable/], [4, /plusieurs correspondent/], [5, /Code » n'est pas valable/]]);
  assert.equal(un('SELECT chef_id FROM equipes WHERE id = ?', r.lignes[0].id).chef_id, chef.id);
  assert.equal(un('SELECT COUNT(*) AS n FROM equipe_membres WHERE equipe_id = ?', r.lignes[0].id).n, 2);
});

test('services et agents : administrateur, entité choisie ; un rattachement complète et ne remplace jamais', async () => {
  const b = { nom_fr: 'Population', nom_nl: 'Bevolking' };
  const r = await jouer(admin, 'services', [
    { ...b, code: 'POP', entite: ea.code, valideur: 'chef@exemple.test' }, { code: 'ETAT', nom_fr: 'État civil', nom_nl: 'Burgerlijke stand', entite: ea.code }, { ...b, code: 'POP', entite: 'Centre fictif' }, { ...b, code: 'X1', entite: 'Mars' }, { ...b, code: 'X2', entite: ea.code, valideur: 'agent@exemple.test' }, { ...b, code: 'X3', entite: eb.code, valideur: 'chef@exemple.test' },
  ], ['cree', 'cree', 'cree', 'refuse', 'refuse', 'refuse']);
  motifs(r, [[3, /Entité « Mars » : introuvable/], [4, /Valideur/], [5, /introuvable/]]);
  assert.equal(un('SELECT entite_id FROM services WHERE id = ?', r.lignes[2].id).entite_id, eb.id);
  const u = (id) => un('SELECT service_id, lieu_habituel_id FROM users WHERE id = ?', id);
  const comptes = un('SELECT COUNT(*) AS n FROM users').n;
  await admin.put(`/api/users/${libre.id}`, { service_id: r.lignes[1].id });
  const a = await jouer(admin, 'agents', [
    { courriel: 'Agent@Exemple.test', service: 'population', lieu: 'Maison' }, { courriel: 'libre@exemple.test', service: 'POP', lieu: 'L4' }, { courriel: 'ouvrier@exemple.test', lieu: 'B2' },
    { courriel: 'fantome@exemple.test', service: 'POP' }, { courriel: 'gest@exemple.test' }, { courriel: 'gest@exemple.test', service: 'Rien' }, { courriel: 'respb@exemple.test', service: 'ETAT' }, { courriel: 'agent@exemple.test', lieu: 'L4' },
  ], ['cree', 'cree', 'cree', ...Array(5).fill('refuse')]);
  motifs(a, [[1, /déjà un autre service : il le garde/], [3, /Aucun compte/], [4, /un service ou un lieu/], [5, /introuvable/], [6, /introuvable/], [7, /Même agent que la ligne 2/]]);
  assert.deepEqual(u(agent.id), { service_id: r.lignes[0].id, lieu_habituel_id: lieu('B1').id });
  assert.deepEqual(u(libre.id), { service_id: r.lignes[1].id, lieu_habituel_id: lieu('L4').id });
  assert.equal(un('SELECT COUNT(*) AS n FROM users').n, comptes, 'aucun compte créé');
  // Une ligne refusée comme doublon n'a rien écrit, même quand elle apporte autre chose que la première.
  const d = (await admin.post('/api/imports/agents', { lignes: [L(2, { courriel: 'gest@exemple.test', service: 'POP' }), L(3, { courriel: 'gest@exemple.test', lieu: 'B1' })] })).body.data;
  assert.deepEqual(d.lignes.map((l) => l.etat), ['cree', 'refuse']);
  assert.equal(u(gest.id).lieu_habituel_id, null);
  const t = (await admin.get('/api/imports')).body.data;
  assert.equal(t.find((x) => x.code === 'agents').rattache, 1);
});

test('lieu habituel réglé par l’administrateur : lieux de l’entité de la personne, sans rôle dans cette entité', async () => {
  const x = await person(srv.base, admin, 'neuf@exemple.test', eb.id);
  const u = `/api/users/${x.id}`;
  const vus = (await admin.get(`${u}/lieux?q=salle%20l3`)).body.data;
  assert.deepEqual(vus.map((l) => [l.id, l.chemin.map((c) => c.code)]), [[lieu('L3', eb).id, ['S', 'B1', 'L3']]]);
  assert.deepEqual(Object.keys(vus[0]).sort(), ['chemin', 'code', 'id', 'nature', 'nom_fr', 'nom_nl']);
  assert.equal((await resp.get(`${u}/lieux`)).status, 403);
  assert.equal((await x.get(`${u}/lieux`)).status, 403);
  assert.equal((await admin.get('/api/users/99999/lieux')).status, 404);
  assert.throws(() => require('../src/services/users').lieuxPossibles({ id: x.id, role: 'agent', entiteId: eb.id, roles: ['responsable'] }, x.id), (e) => e.status === 403, 'le service contrôle aussi, sans la route');
  assert.equal((await admin.put(u, { lieu_habituel_id: vus[0].id })).status, 200);
  assert.equal((await admin.get(u)).body.data.lieu_habituel.code, 'L3');
  assert.equal((await admin.put(u, { lieu_habituel_id: lieu('L3').id })).body.code, 'LIEU_HABITUEL_INVALIDE', 'pas un lieu de l’autre entité');
  assert.equal((await admin.put(u, { lieu_habituel_id: null })).status, 200);
  assert.equal((await admin.get(u)).body.data.lieu_habituel, null);
  const m = await admin.mcp('tools/call', { name: 'list_lieux_user', arguments: { id: x.id, q: 'annexe' } });
  assert.deepEqual(JSON.parse(m.body.result.content[0].text).data.map((l) => l.code), ['B2']);
  // Un administrateur sans rôle dans aucune entité importe encore ses deux listes.
  const nu = await person(srv.base, admin, 'admin2@exemple.test', ea.id);
  await admin.put(`/api/users/${nu.id}`, { user_role: 'admin' });
  getDb().prepare('UPDATE user_roles SET is_active = 0 WHERE user_id = ?').run(nu.id);
  assert.deepEqual((await nu.get('/api/imports')).body.data.map((t) => t.code), ['services', 'agents']);
  const r = (await nu.post('/api/imports/agents', { lignes: [L(2, { courriel: 'neuf@exemple.test', lieu: 'Annexe' })] })).body;
  assert.equal(r.data.crees, 1, JSON.stringify(r));
});

test('droits : chacun voit ses listes et rien d’autre ; module éteint ; cloison', async () => {
  const listes = async (c) => { const r = await c.get('/api/imports'); return r.status === 200 ? r.body.data.map((x) => x.code).sort() : r.status; };
  assert.deepEqual(await listes(resp), ['compteurs', 'controles', 'equipements', 'equipes', 'lieux', 'materiel', 'plans_preventifs', 'prestataires', 'releves', 'salles']);
  assert.deepEqual(await listes(gest), ['compteurs', 'controles', 'equipements', 'lieux', 'plans_preventifs', 'releves']);
  assert.deepEqual(await listes(resa), ['materiel', 'salles']);
  assert.deepEqual((await listes(admin)).filter((x) => ['services', 'agents'].includes(x)), ['agents', 'services']);
  for (const c of [ouvrier, chef, agent]) assert.equal(await listes(c), 403);
  const v = { lignes: [L(2, {})] };
  for (const [c, t] of [[resp, 'services'], [resp, 'agents'], [gest, 'equipes'], [gest, 'prestataires'], [resa, 'lieux'], [ouvrier, 'releves']]) assert.equal((await c.post(`/api/imports/${t}/simuler`, v)).status, 403, t);
  for (const t of ['releves', 'controles']) {
    const x = (await respB.post(`/api/imports/${t}/simuler`, { lignes: [L(2, t === 'releves' ? { compteur: 'CP-0001', date: '01/01/2026', valeur: '1' } : { type_controle: 'x', equipement: 'CH1', prochaine_echeance: '01/01/2030' })] })).body.data;
    assert.match(x.lignes[0].messages[0], /introuvable/);
  }
  assert.match((await respB.post('/api/imports/equipes/simuler', { lignes: [L(2, { code: 'EQ', nom_fr: 'x', nom_nl: 'x', chef: 'chef@exemple.test' })] })).body.data.lignes[0].messages[0], /introuvable/, 'le nom d’un agent de l’autre entité ne se confirme pas');
  await admin.put('/api/modules/salles', { actif: 0 });
  const eteint = await resa.post('/api/imports/salles/simuler', v);
  if (require('../src/modules').estActif('salles')) assert.fail('module toujours actif');
  assert.equal(eteint.status, 403);
  assert.deepEqual(await listes(resa), ['materiel']);
  await admin.put('/api/modules/salles', { actif: 1 });
});

test('modèles : chaque liste a le sien, relu par l’application, avec les mêmes colonnes dans les deux langues', async () => {
  for (const [c, codes] of [[resp, ['salles', 'materiel', 'prestataires', 'compteurs', 'releves', 'controles', 'plans_preventifs', 'equipes']], [admin, ['services', 'agents']]]) {
    for (const lang of ['fr', 'nl']) {
      await c.put('/api/auth/preferences', { preferred_lang: lang });
      const types = (await c.get('/api/imports')).body.data;
      for (const code of codes) {
        const r = await fetch(`${srv.base}/api/imports/${code}/modele`, { headers: { Cookie: c.cookie } });
        assert.equal(r.status, 200, code);
        const lu = await lecture.lire(Buffer.from(await r.arrayBuffer()));
        const t = types.find((x) => x.code === code);
        assert.deepEqual(lu.lignes[0].c.map((x) => x.replace(/ \*$/, '')), t.champs.map((x) => x[`titre_${lang}`]), code);
        assert.ok(lu.lignes.length > 1, `${code} : un exemple`);
        for (const x of t.champs) for (const k of ['titre_fr', 'titre_nl']) assert.ok(x[k], `${code}.${x.cle}.${k}`);
      }
    }
    await c.put('/api/auth/preferences', { preferred_lang: 'fr' });
  }
});
