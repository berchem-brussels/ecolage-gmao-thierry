/** Serveur MCP : authentification, parité avec l'API, droits, confirmation en deux appels (standard v3.2, section 7.4). */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { startServer, client, setup, person } = require('./helpers');
const { collectRoutes } = require('../src/openapi');
const { TOOLS } = require('../src/mcp');

let srv;
let admin;
let agent;
let ea;
let eb;
const parse = (r) => JSON.parse(r.body.result.content[0].text);
const call = async (c, name, args = {}) => parse(await c.mcp('tools/call', { name, arguments: args }));

before(async () => {
  srv = await startServer();
  ({ admin, ea, eb } = await setup(srv.base));
  agent = await person(srv.base, admin, 'a@exemple.test', ea.id, [[eb.id, 'lecteur']]);
});
after(() => srv.stop());

test('sans session : 401', async () => {
  assert.equal((await client(srv.base).mcp('initialize', {})).status, 401);
});

test('initialize et liste des outils, descriptions FR et NL', async () => {
  const init = await agent.mcp('initialize', {});
  assert.equal(init.status, 200);
  assert.equal(init.body.result.serverInfo.name, 'gmao');
  assert.match(init.body.result.instructions, /get_profile/);
  const list = await agent.mcp('tools/list', {});
  for (const t of list.body.result.tools) assert.match(t.description, / \/ NL : /, t.name);
});

/**
 * Routes binaires hors du MCP (écart E-17) : le dépôt et la lecture d'un fichier (photo d'un lieu, pièce jointe d'une
 * demande, 0.8.0), que le corps JSON-RPC limité à 256 ko ne porte pas. Les effacements ont leur outil
 * (delete_lieu_photo, delete_piece) ; la fiche et la liste des pièces aussi (get_piece, list_pieces_brouillon).
 */
// 0.14.0 (point 5) : photo ajoutée à une demande envoyée, même lecteur de fichiers que le brouillon (écart E-17 étendu).
const HORS_MCP = new Set(['POST /api/lieux/:id/photo', 'GET /api/lieux/:id/photo', 'POST /api/demandes/brouillon/pieces', 'GET /api/pieces/:id/fichier', 'POST /api/demandes/:id/pieces',
  // 0.15.0 (point 1) : pièce jointe en attente du prochain message du fil (écart E-17 étendu).
  'POST /api/demandes/:id/messages/pieces',
  // 0.18.0 (point 2, IMP-03) : exports Excel et CSV, fichiers binaires ; mêmes données par list_demandes,
  // list_demandes_a_valider et list_tickets (écart E-17 étendu).
  'GET /api/demandes/export', 'GET /api/demandes/a-valider/export', 'GET /api/tickets/export',
  // 0.26.0 (point 2, IMP-03, M-16) : exports des autres listes ; mêmes lignes par les outils de liste (écart E-17 étendu).
  'GET /api/lieux/export', 'GET /api/equipes/export', 'GET /api/ouvriers/export', 'GET /api/prestataires/export',
  'GET /api/indisponibilites/export', 'GET /api/planning/export', 'GET /api/audit/export', 'GET /api/users/export',
  'GET /api/categories/export', 'GET /api/services/export', 'GET /api/reservations/export',
  // 0.29.0 (étape 24, point 3 ; SAL-09) : export des clés et badges remis ; mêmes lignes par list_remises_cles.
  'GET /api/salles/remises/export',
  // 0.22.0 (point 5 bis, OUV-04) : dépôt et fichier d'une photo de tâche (écart E-17 étendu) ; liste et suppression par MCP.
  'POST /api/taches/:id/photos', 'GET /api/taches/photos/:id/fichier',
  // 0.22.0 (point 7, AID-01) : dépôt et téléchargement d'un fichier de document de référence (écart E-17 étendu).
  'POST /api/documents/:id/fichiers', 'GET /api/documents/fichiers/:id',
  // 0.23.0 (point 4, OUV-09) : signature dessinée sur l'écran et son image (écart E-17 étendu) ; get_intervention dit si
  // elle est exigée et donnée.
  'POST /api/taches/:id/signature', 'GET /api/taches/:id/signature/fichier',
  // 0.24.0 (point 0, ERG-10) : dépôt d'une taille de l'icône de l'application (écart E-17 étendu) ; retour à l'icône
  // livrée par reset_icone.
  'POST /api/parametres/icone/:taille',
  // 0.25.0 (étape 21 A, point 1 ; PLA-07, EXT-01) : bons de travail PDF (journée, tâche), dépôt et fichier d'un rapport de
  // prestataire (écart E-17 étendu) ; prestation, envoi et suppression d'un rapport par MCP.
  'GET /api/taches/bon-du-jour', 'GET /api/taches/:id/bon', 'POST /api/taches/:id/rapports', 'GET /api/taches/rapports/:id/fichier',
  // 0.29.0 (étape 24, point 2 ; SAL-08) : fichier .ics d'une réservation, « Ajouter à mon agenda » (écart E-17 étendu) ;
  // mêmes données par get_reservation.
  'GET /api/reservations/:id/ical',
  // 0.30.0 (étape 25, point 1 ; MAT-01) : dépôt et lecture de la photo d'un article, comme celle d'un lieu (écart E-17
  // étendu) ; suppression par delete_materiel_photo, fiche par get_materiel.
  'POST /api/materiel/:id/photo', 'GET /api/materiel/:id/photo',
  // 0.31.0 (étape 26, points 2 et 3 ; MAT-05, MAT-06) : photo du retour (dépôt, fichier), signature de la remise ou du
  // retour dessinée sur l'écran et son image, bon de prêt en PDF (écart E-17 étendu) ; get_pret dit les signatures et
  // les photos, delete_photo_pret supprime une photo.
  'POST /api/prets/:id/photos', 'GET /api/prets/photos/:id/fichier', 'POST /api/prets/:id/signature', 'GET /api/prets/:id/signature/:moment/fichier',
  'GET /api/prets/:id/bon',
  // 0.32.0 (étape 26 bis ; SAL-01, SAL-07) : dépôt et lecture du plan d'une configuration de salle, comme la photo d'un
  // article (écart E-17 étendu) ; suppression par delete_plan_salle, présence par get_salle (has_plan).
  'POST /api/salles/:id/plans/:configuration_id', 'GET /api/salles/:id/plans/:configuration_id',
  // 0.33.0 (« démo », point 1) : bon de travail d'une demande en PDF, aux rubriques du bon 3P (écart E-17 étendu) ; mêmes
  // données par get_demande et get_intervention.
  'GET /api/demandes/:id/bon',
  // 0.34.0 (« Voir comme » ; DV-236) : personnes proposées, début et fin d'une vue en lecture seule de l'écran d'une
  // personne du rôle juste en dessous (écart E-17 étendu) : la vue sert l'écran de l'application ; un client MCP lit avec
  // ses propres droits, et toute écriture, MCP compris, est refusée pendant une vue.
  'GET /api/auth/vue/personnes', 'POST /api/auth/vue', 'POST /api/auth/vue/fin',
  // 0.35.0 (étape 27 A, point 1 ; REF-05) : export d'une liste, dépôt et lecture de la photo d'un équipement, comme pour
  // un lieu (écart E-17 étendu) ; mêmes lignes par list_equipements, suppression par delete_equipement_photo.
  'GET /api/equipements/export', 'POST /api/equipements/:id/photo', 'GET /api/equipements/:id/photo',
  // Point 2 (PAT-02) : export de l'historique d'un équipement ou d'un lieu ; mêmes lignes par get_historique_equipement et get_historique_lieu.
  'GET /api/equipements/:id/historique/export', 'GET /api/lieux/:id/historique/export',
  // Point 4 (PAT-03) : dépôt d'une version et lecture de son fichier, comme un document de référence (écart E-17 étendu) ;
  // fiche, versions, modification et retrait par get_document_patrimoine, update_document_patrimoine et
  // deactivate_document_patrimoine.
  'POST /api/documents-patrimoine/:id/versions', 'GET /api/documents-patrimoine/versions/:id/fichier',
  // Point 6 (PAT-07) : export du plan pluriannuel pour le budget (écart E-17 étendu) ; mêmes lignes par
  // list_actions_pluriannuelles et mêmes totaux par get_synthese_plan_pluriannuel.
  'GET /api/plan-pluriannuel/export',
  // 0.36.0 (point 1) : export de la liste des plans préventifs (mêmes lignes par list_plans_preventifs).
  'GET /api/plans-preventifs/export',
  // 0.37.0 (étape 30, point 1) : export des types de contrôle (mêmes lignes par list_types_controle).
  'GET /api/types-controle/export',
  // Point 2 : export de l'échéancier (list_controles), rapport d'un passage (dépôt et lecture ; nom et taille par get_controle).
  'GET /api/controles/export', 'POST /api/controles/passages/:id/rapports', 'GET /api/controles/rapports/:id/fichier',
  // Point 3 : export du tableau de conformité (get_conformite_batiments).
  'GET /api/controles/conformite/export',
  // Point 4 : exports des compteurs (list_compteurs) et des consommations (get_consommation).
  'GET /api/compteurs/export', 'GET /api/compteurs/consommation/export',
  // 0.38.0 (étape 32 ; IMP-01) : fichier à importer (lu, jamais gardé) et modèle Excel à remplir ; les lignes passent par simuler_import et
  // executer_import, les colonnes par list_imports.
  'POST /api/imports/:type/fichier', 'GET /api/imports/:type/modele']);

test('parité : chaque route de ressource a son outil ; chaque outil a sa route', () => {
  const routes = collectRoutes(srv.app)
    .filter((r) => /^\/api\/(entites|roles|roles-utilisateurs|users|listes-valeurs|lieux|categories|questions-categorie|priorites|horaires|jours-non-ouvres|jours-feries|echeances|demandes|pieces|vues-demandes|parametres|modules|parametres-entite|audit|notes-version|settings\/auth|settings\/courriel|courriels|modeles-courriel|tickets|faq|etats-demande|modeles-reponse|modeles-demande|services|notifications|equipes|ouvriers|prestataires|taches|indisponibilites|planning|documents|gardes|salles|reservations|materiel|prets|equipements|documents-patrimoine|plan-pluriannuel|plans-preventifs|types-controle|controles|compteurs|imports|qr)(\/|$)/.test(r.path) || ['/api/auth/me', '/api/auth/entite', '/api/auth/nouveautes', '/api/auth/lieu-habituel', '/api/auth/telephone', '/api/auth/preferences', '/api/auth/vue/personnes', '/api/auth/vue', '/api/auth/vue/fin'].includes(r.path))
    .map((r) => `${r.method} ${r.path}`)
    .filter((r) => !HORS_MCP.has(r));
  assert.equal(HORS_MCP.size, 64, 'la liste des exceptions ne grandit pas sans écart consigné (E-17, étendu en 0.14.0, 0.15.0, 0.18.0, 0.22.0, 0.23.0, 0.24.0, 0.25.0, 0.26.0, 0.27.0, 0.29.0, 0.30.0, 0.31.0, 0.32.0, 0.33.0, 0.34.0, 0.35.0, 0.36.0, 0.37.0 et 0.38.0)');
  const covered = TOOLS.map((t) => t.route);
  for (const r of routes) assert.ok(covered.includes(r), `route sans outil MCP : ${r}`);
  for (const c of covered) assert.ok(routes.includes(c), `outil sans route : ${c}`);
});

test('0.28.0 (E-62) : préférences d’affichage par MCP, vue du menu comprise, même règle que l’API', async () => {
  const r = await call(agent, 'set_preferences_affichage', { ui_menu_view: 'journey' });
  assert.equal(r.data.ui_menu_view, 'journey');
  assert.equal((await call(agent, 'get_profile')).data.ui_menu_view, 'journey');
  const refus = await call(agent, 'set_preferences_affichage', { ui_menu_view: 'colonnes' });
  assert.equal(refus.code, 'VALIDATION');
  await call(agent, 'set_preferences_affichage', { ui_menu_view: 'themes' });
});

test('profil et changement d’entité active par MCP', async () => {
  const p = await call(agent, 'get_profile');
  assert.equal(p.data.entite_active_id, ea.id);
  const s = await call(agent, 'select_entite', { entite_id: eb.id });
  assert.equal(s.data.entite_active_id, eb.id);
  assert.equal((await call(agent, 'select_entite', { entite_id: 999 })).code, 'FORBIDDEN');
  await call(agent, 'select_entite', { entite_id: ea.id });
});

test('lecture des entités et du catalogue des rôles par MCP', async () => {
  const l = await call(agent, 'list_entites');
  assert.deepEqual(l.data.rows.map((e) => e.code), ['AA', 'BB']);
  assert.equal((await call(agent, 'get_role', { code: 'ouvrier' })).data.label_nl, 'Arbeider');
  assert.equal((await call(agent, 'list_roles')).data.length, 11);
});

test('mêmes droits que l’API : un agent ne crée ni entité, ni rôle, ni compte', async () => {
  for (const [name, args] of [
    ['list_users', {}], ['create_entite', { code: 'ZZ', nom_fr: 'x', nom_nl: 'y' }],
    ['create_role_utilisateur', { user_id: agent.id, entite_id: ea.id, role: 'responsable' }], ['list_roles_utilisateurs', {}],
  ]) assert.equal((await call(agent, name, args)).code, 'FORBIDDEN', name);
});

test('administration par MCP : entité et rôle créés sous l’identité de l’administrateur, canal journalisé', async () => {
  const e = await call(admin, 'create_entite', { code: 'MC', nom_fr: 'Par MCP', nom_nl: 'Via MCP' });
  assert.equal(e.data.code, 'MC');
  const g = await call(admin, 'create_role_utilisateur', { user_id: agent.id, entite_id: ea.id, role: 'ouvrier' });
  assert.equal(g.data.role, 'ouvrier');
  const { getDb } = require('../src/database');
  assert.equal(getDb().prepare("SELECT channel FROM audit_log WHERE action = 'role.grant' AND entity_id = ?").get(g.data.id).channel, 'mcp');
});

test('validation des arguments : champ inconnu refusé', async () => {
  assert.equal((await call(admin, 'create_entite', { code: 'XX', nom_fr: 'x', nom_nl: 'y', is_active: 0 })).code, 'VALIDATION');
});

test('désactivation et retrait en deux appels ; appel direct refusé ; jeton à usage unique', async () => {
  const id = (await call(admin, 'create_entite', { code: 'DX', nom_fr: 'À désactiver', nom_nl: 'Te deactiveren' })).data.id;
  const direct = await admin.mcp('tools/call', { name: 'deactivate_entite', arguments: { id, motif: 'test' } });
  assert.equal(direct.body.result.isError, true);
  const p = await call(admin, 'prepare_deactivate_entite', { id, motif: 'Essai' });
  assert.ok(p.data.confirmation_token);
  assert.equal(p.data.entite.is_active, 1);
  const c = await call(admin, 'confirm_deactivate_entite', { confirmation_token: p.data.confirmation_token });
  assert.equal(c.data.is_active, 0);
  assert.equal((await call(admin, 'confirm_deactivate_entite', { confirmation_token: p.data.confirmation_token })).code, 'CONFIRMATION');
  const role = (await call(admin, 'list_roles_utilisateurs', { user_id: agent.id, role: 'ouvrier' })).data.rows[0];
  const pr = await call(admin, 'prepare_retirer_role_utilisateur', { id: role.id, motif: 'Essai' });
  assert.equal((await call(admin, 'confirm_retirer_role_utilisateur', { confirmation_token: pr.data.confirmation_token })).data.is_active, 0);
});

test('le jeton de confirmation est lié à la personne qui l’a demandé', async () => {
  const z = await admin.post('/api/users', { email: 'z@exemple.test', first_name: 'Z', last_name: 'Z', entite_id: ea.id });
  const p = await call(admin, 'prepare_deactivate_user', { id: z.body.data.id });
  assert.equal((await call(agent, 'confirm_deactivate_user', { confirmation_token: p.data.confirmation_token })).code, 'CONFIRMATION');
});

// 0.20.0 : plafond des appels MCP (60 par minute et par personne, app.js, MCP_RATE_MAX) : le 61e est refusé (429), une
// autre personne n'est pas touchée. Dernier test du fichier : il épuise le plafond de la personne.
test('plafond MCP : 60 appels par minute et par personne, le suivant refusé (429) ; une autre personne passe', async () => {
  const p = await person(srv.base, admin, 'plafond.mcp@exemple.test', ea.id);
  const codes = [];
  for (let i = 0; i < 61; i += 1) codes.push((await p.mcp('tools/list', {})).status);
  assert.equal(codes.filter((c) => c === 200).length, 60, codes.join(','));
  assert.equal(codes[60], 429);
  assert.equal((await agent.mcp('tools/list', {})).status, 200, 'plafond propre à chaque personne');
});
