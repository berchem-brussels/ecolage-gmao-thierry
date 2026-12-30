/**
 * Connexion locale, session (jeton opaque et jeton anti-CSRF par session), profil. La connexion Microsoft compatible avec Portal
 * (standard, section 8.6) vit dans routes/sso.js (gabarit 1.3.0) ; en mode « sso », le mot de passe n'est accepté que pour l'accès de secours.
 */
const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const { getDb } = require('../database');
const { openSession, closeSession, authMiddleware, csrfOf, fingerprint } = require('../auth');
const { validate } = require('../validation');
const { ok, fail, handle } = require('../envelope');
const { logAudit } = require('../audit');
const { TEST_MODE } = require('../config');
const S = require('../schemas');
const { L } = require('../i18n-server');
const { getSetting } = require('../settings');
const session = require('../services/session');
const vue = require('../services/vue');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: TEST_MODE ? 1000 : 15,
  standardHeaders: true,
  legacyHeaders: false,
  // 0.37.1 (V1) : la limite reste celle du standard (15 par quart d'heure et par adresse, réussies comprises) ; le refus dit
  // combien de minutes attendre, car quelqu'un qui change souvent de compte ne comprenait pas « Trop de tentatives ».
  handler: (req, res) => {
    const minutes = Math.max(1, Math.ceil(((req.rateLimit?.resetTime?.getTime() || Date.now()) - Date.now()) / 60000));
    const texte = Object.fromEntries(['fr', 'nl'].map((l) => [l, L(l, 'TOO_MANY_LOGIN').replace('{minutes}', minutes)]));
    fail(res, req, 429, 'TOO_MANY', { minutes }, texte);
  },
});

router.post('/login', loginLimiter, validate(S.login), handle((req, res) => {
  const db = getDb();
  const u = db.prepare('SELECT id, password_hash, is_admin_local FROM users WHERE email = ? AND is_active = 1').get(req.body.email.trim());
  if (!u || !u.password_hash || !u.password_hash.startsWith('$2') || !bcrypt.compareSync(req.body.password, u.password_hash)) {
    logAudit(u ? u.id : null, 'login.failure', 'user', u ? u.id : null, null);
    return fail(res, req, 401, 'LOGIN_FAILED');
  }
  if (getSetting('auth.mode') === 'sso' && !u.is_admin_local) return fail(res, req, 403, 'LOCAL_LOGIN_DISABLED');
  const { token, csrf } = openSession(req, res, u);
  logAudit(u.id, 'login.success', 'user', u.id, { method: 'local' });
  ok(res, { user: session.profil({ id: u.id, sid: fingerprint(token) }), token, csrf_token: csrf }, { resource: 'session' });
}));

router.post('/logout', authMiddleware, handle((req, res) => {
  // 0.34.0 : déconnexion pendant une vue : fin de la vue puis déconnexion, au nom de l'acteur réel.
  if (req.user.vue) vue.fin(req.user);
  const acteur = req.user.vue ? req.user.vue.acteurId : req.user.id;
  logAudit(acteur, 'logout', 'user', acteur, null);
  closeSession(req, res);
  ok(res, { closed: true }, { resource: 'session' });
}));

router.get('/me', authMiddleware, handle((req, res) => {
  ok(res, { ...session.profil(req.user), csrf_token: csrfOf(req.user.sid) }, { resource: 'session' });
}));

/** Entité active de la session (cahier des charges ROL-03) : seulement une entité où la personne a un rôle actif. */
router.put('/entite', authMiddleware, validate(S.entiteActive), handle((req, res) => {
  ok(res, session.choisirEntite(req.user, req.body.entite_id), { resource: 'session' });
}));

/**
 * 0.34.0 (« Voir comme », point 1 ; DV-236) : personnes du rôle juste en dessous dont on peut voir l'écran, début et fin
 * d'une vue en lecture seule (services/vue.js). Hors MCP (écart E-17 étendu) : la vue sert l'écran de l'application.
 */
router.get('/vue/personnes', authMiddleware, handle((req, res) => {
  ok(res, vue.personnes(req.user), { resource: 'vue' });
}));

router.post('/vue', authMiddleware, validate(S.vueDebut), handle((req, res) => {
  vue.debut(req.user, req.body);
  ok(res, { started: true }, { resource: 'vue' });
}));

router.post('/vue/fin', authMiddleware, validate(S.vueFin), handle((req, res) => {
  ok(res, vue.fin(req.user), { resource: 'vue' });
}));

/** Nouveautés de la version lues (note affichée à la première connexion après une mise à jour). */
router.put('/nouveautes', authMiddleware, validate(S.nouveautesLues), handle((req, res) => {
  ok(res, session.nouveautesLues(req.user), { resource: 'session' });
}));

/** Lieu de travail habituel, proposé d'office dans les demandes (REF-04, DV-42) ; null l'efface. */
router.put('/lieu-habituel', authMiddleware, validate(S.lieuHabituel), handle((req, res) => {
  ok(res, session.lieuHabituel(req.user, req.body.lieu_id), { resource: 'session' });
}));

/** 0.22.0 (étape 18, point 2 ; DV-210) : téléphone facultatif de la personne (null ou vide le retire). */
router.put('/telephone', authMiddleware, validate(S.telephone), handle((req, res) => {
  ok(res, session.telephone(req.user, req.body.telephone), { resource: 'session' });
}));

router.put('/password', authMiddleware, validate(S.changePassword), handle((req, res) => {
  const db = getDb();
  const u = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!u.password_hash || !bcrypt.compareSync(req.body.current_password, u.password_hash)) return fail(res, req, 400, 'BAD_PASSWORD');
  db.prepare("UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = datetime('now') WHERE id = ?")
    .run(bcrypt.hashSync(req.body.new_password, 10), req.user.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND id <> ?').run(req.user.id, req.user.sid);
  logAudit(req.user.id, 'password.change', 'user', req.user.id, null);
  ok(res, { changed: true }, { resource: 'session' });
}));

/** Préférences par utilisateur, en base (patron PILOT pref_utilisateur) : langue, niveau de détail, thème, vue du menu. */
// 0.28.0 : même fonction que l'outil MCP set_preferences_affichage (standard, section 7.4) ; vue du menu comprise (E-62).
router.put('/preferences', authMiddleware, validate(S.preferences), handle((req, res) => {
  ok(res, session.preferences(req.user, req.body), { resource: 'session' });
}));

module.exports = router;
