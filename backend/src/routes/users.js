/** Comptes : réservés à l'administrateur, sauf la lecture de sa propre fiche (standard v3.2, section 8.4). */
const express = require('express');
const { authMiddleware, requireRole } = require('../auth');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const exports_ = require('../services/exports');
const users = require('../services/users');

const router = express.Router();
router.use(authMiddleware);

router.get('/', requireRole('admin'), validateQuery(S.userList), handle((req, res) => {
  const { rows, pagination } = users.list(req.user, req.query);
  ok(res, rows, { resource: 'users' }, pagination);
}));

// 0.26.0 (étape 21 B, point 2 ; IMP-03) : export Excel ou CSV de la liste, mêmes droits et mêmes filtres (services/exports.js).
router.get('/export', requireRole('admin'), validateQuery(S.userExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'utilisateurs', format, lang: req.user.lang,
    lire: (limit) => users.listExport(req.user, { ...filtres, limit, offset: 0 }) }));
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, users.get(req.user, Number(req.params.id)), { resource: 'users' });
}));

// 0.38.0 (REF-04, E-25) : lieux parmi lesquels l'administrateur choisit le lieu de travail habituel de la personne.
router.get('/:id/lieux', requireRole('admin'), validateParams(idParam), validateQuery(S.userLieux), handle((req, res) => {
  const { rows, pagination } = users.lieuxPossibles(req.user, Number(req.params.id), req.query);
  ok(res, rows, { resource: 'lieux' }, pagination);
}));

router.post('/', requireRole('admin'), validate(S.userCreate), handle((req, res) => {
  ok(res, users.create(req.user, req.body), { resource: 'users' }, null, 201);
}));

router.put('/:id', requireRole('admin'), validateParams(idParam), validate(S.userUpdate), handle((req, res) => {
  ok(res, users.update(req.user, Number(req.params.id), req.body), { resource: 'users' });
}));

/** DELETE = désactivation ; le compte reste en base. */
router.delete('/:id', requireRole('admin'), validateParams(idParam), handle((req, res) => {
  ok(res, users.deactivate(req.user, Number(req.params.id)), { resource: 'users' });
}));

module.exports = router;
