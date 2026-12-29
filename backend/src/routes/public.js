/**
 * Routes libres, sans session, en liste écrite et courte (standard v3.2, section 7.3) :
 * santé, version, paramètres publics de l'instance, assistant d'installation tant qu'aucun compte n'existe ;
 * connexion Microsoft (routes/sso.js, section 8.6). Le premier administrateur garde l'accès de secours par mot de passe.
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const { getDb } = require('../database');
const { validate } = require('../validation');
const { ok, fail, handle } = require('../envelope');
const { openSession } = require('../auth');
const { logAudit } = require('../audit');
const { VERSION } = require('../config');
const S = require('../schemas');
const { getSetting } = require('../settings');
const { DEFAULT_ROLE } = require('../roles');
const { seedEntite } = require('../services/listes-valeurs');
const categories = require('../services/categories');
const priorites = require('../services/priorites');
const calendrier = require('../services/calendrier');
const parametres = require('../services/parametres');
const { MODULES, cle: cleModule } = require('../modules');
const icone = require('../services/icone');

const router = express.Router();

const installed = () => getDb().prepare('SELECT COUNT(*) AS n FROM users').get().n > 0;

/**
 * Application installable (0.24.0, ERG-10) : manifeste web et icônes, sans session comme la page de connexion (aucune
 * donnée personnelle). Le manifeste n'est pas dans l'enveloppe : le navigateur lit le format du W3C tel quel. Ni l'un
 * ni l'autre ne se garde sans revalidation : un changement de nom ou d'icône se voit à la visite suivante.
 */
router.get('/manifest.webmanifest', handle((req, res) => {
  res.set('Cache-Control', 'no-cache');
  res.type('application/manifest+json').send(JSON.stringify(icone.manifeste()));
}));

router.get('/icone/:taille', handle((req, res) => {
  const f = icone.fichier(req.params.taille);
  res.set('Cache-Control', 'no-cache');
  res.type('image/png').sendFile(f);
}));

router.get('/health', (req, res) => ok(res, { status: 'ok', version: VERSION }, { version: VERSION }));
router.get('/version', (req, res) => ok(res, { version: VERSION }, { version: VERSION }));

router.get('/settings/public', handle((req, res) => {
  const s = parametres.publicSettings();
  const estInstalle = installed();
  // Tant que l'installation n'est pas faite, l'assistant reçoit les modules qu'il peut proposer (disponibles, hors noyau).
  const extra = estInstalle ? {} : {
    modules_installables: MODULES.filter((m) => m.disponible && !m.noyau).map((m) => ({
      code: m.code, libelle_fr: m.libelle_fr, libelle_nl: m.libelle_nl, description_fr: m.description_fr, description_nl: m.description_nl, actif_defaut: !!m.actif_defaut,
    })),
  };
  ok(res, { ...s, auth: { mode: getSetting('auth.mode') }, installed: estInstalle, version: VERSION, icone: icone.etat(), ...extra }, { resource: 'settings' });
}));

/**
 * Assistant d'installation, possible une seule fois tant que la base ne contient aucun compte :
 * nom du pouvoir local, première entité (les suivantes se créent dans l'écran Entités) et premier administrateur,
 * qui reçoit le rôle de demandeur dans cette entité comme tout compte (cahier des charges ROL-01).
 */
router.post('/install', validate(S.installation), handle((req, res) => {
  if (installed()) return fail(res, req, 409, 'INSTALL_CLOSED');
  const db = getDb();
  const b = req.body;
  const hash = bcrypt.hashSync(b.password, 10);
  const userId = db.transaction(() => {
    const e = db.prepare('INSERT INTO entites (code, nom_fr, nom_nl) VALUES (?, ?, ?)').run(b.entite_code, b.entite_nom_fr, b.entite_nom_nl);
    // La note de version en cours n'est pas montrée à un compte nouveau : version_vue part de la version installée.
    const lang = b.default_lang || parametres.defaut('app.default_lang');
    const r = db.prepare(`INSERT INTO users (email, first_name, last_name, user_role, entite_id, password_hash, version_vue, preferred_lang, is_admin_local)
      VALUES (?, ?, ?, 'admin', ?, ?, ?, ?, 1)`).run(b.email.trim(), b.first_name, b.last_name, e.lastInsertRowid, hash, VERSION, lang);
    db.prepare('UPDATE entites SET created_by = ?, updated_by = ? WHERE id = ?').run(r.lastInsertRowid, r.lastInsertRowid, e.lastInsertRowid);
    db.prepare('INSERT INTO user_roles (user_id, entite_id, role, created_by, updated_by) VALUES (?, ?, ?, ?, ?)')
      .run(r.lastInsertRowid, e.lastInsertRowid, DEFAULT_ROLE, r.lastInsertRowid, r.lastInsertRowid);
    const reglages = [['app.organisation_fr', b.organisation_fr], ['app.organisation_nl', b.organisation_nl]];
    if (b.default_lang) reglages.push(['app.default_lang', b.default_lang]);
    // Modules : chaque module disponible hors noyau reçoit l'état choisi ; sans choix, l'état livré s'applique.
    if (Array.isArray(b.modules)) {
      for (const m of MODULES.filter((x) => x.disponible && !x.noyau)) reglages.push([cleModule(m.code), b.modules.includes(m.code) ? '1' : '0']);
    }
    for (const [key, value] of reglages) {
      db.prepare('INSERT INTO app_settings (key, value, updated_by) VALUES (?, ?, ?)').run(key, value, r.lastInsertRowid);
    }
    seedEntite(e.lastInsertRowid);
    categories.seedEntite(e.lastInsertRowid);
    require('../services/questions-categorie').seedEntite(e.lastInsertRowid); // questions livrées (DEM-05)
    priorites.seedEntite(e.lastInsertRowid);
    calendrier.seedEntite(e.lastInsertRowid);
    require('../services/cycle').seedEntite(e.lastInsertRowid); // libellés livrés des états (CYC-04, 0.14.0)
    require('../services/types-controle').seedEntite(e.lastInsertRowid); // types de contrôle réglementaire livrés (CTL-01, 0.37.0)
    require('../services/modeles-reponse').seedEntite(e.lastInsertRowid); // modèles de réponse livrés (GES-09, 0.15.0)
    logAudit(r.lastInsertRowid, 'install.first_admin', 'user', r.lastInsertRowid, { email: b.email, entite: b.entite_code, langue: lang, modules: b.modules ?? null }, 'api', e.lastInsertRowid);
    return r.lastInsertRowid;
  })();
  const { csrf } = openSession(req, res, { id: userId });
  ok(res, { installed: true, csrf_token: csrf }, { resource: 'install' }, null, 201);
}));

/**
 * 0.29.0 (étape 24, point 2 ; SAL-08, SAL-10, SEC-04) : flux iCalendar et écran d'affichage d'une salle, sans session,
 * par un jeton aléatoire, haché en base, révocable, limité à une salle et en lecture seule (services/jetons-salles.js).
 * Un jeton inconnu ou révoqué rend 404. Jamais l'objet, le demandeur ni le numéro d'une réservation.
 */
router.get('/affichage/:jeton/salle.ics', handle((req, res) => {
  const f = require('../services/jetons-salles').flux(req.params.jeton, req.query.lang === 'nl' ? 'nl' : 'fr');
  if (!f) return fail(res, req, 404, 'NOT_FOUND');
  res.set('Cache-Control', 'no-cache');
  res.set('Content-Disposition', `inline; filename="${f.nom.replace(/[^A-Za-z0-9._-]/g, '_')}"`);
  return res.type('text/calendar; charset=utf-8').send(f.texte);
}));
router.get('/affichage/:jeton', handle((req, res) => {
  const e = require('../services/jetons-salles').ecran(req.params.jeton);
  if (!e) return fail(res, req, 404, 'NOT_FOUND');
  return ok(res, e, { resource: 'affichage' });
}));

router.PUBLIC_ROUTES = ['GET /api/health', 'GET /api/version', 'GET /api/settings/public', 'POST /api/install', 'POST /api/auth/login',
  'GET /api/auth/config', 'GET /api/auth/sso/start', 'GET /api/auth/callback',
  // 0.24.0 (ERG-10) : manifeste web et icônes de l'application installable.
  'GET /api/manifest.webmanifest', 'GET /api/icone/:taille',
  // 0.29.0 (SAL-08, SAL-10, SEC-04) : flux iCalendar et écran d'affichage d'une salle, par jeton.
  'GET /api/affichage/:jeton/salle.ics', 'GET /api/affichage/:jeton'];

module.exports = router;
