/** Services des entités et leur valideur (ROL-04, 0.16.0, point 1) : cinq routes REST de l'administrateur. */
const express = require('express');
const { authMiddleware, requireRole } = require('../auth');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const exports_ = require('../services/exports');
const services = require('../services/services');

const router = express.Router();
router.use(authMiddleware, requireRole('admin'));

router.get('/', validateQuery(S.serviceList), handle((req, res) => {
  const { rows, pagination } = services.list(req.user, req.query);
  ok(res, rows, { resource: 'services' }, pagination);
}));

// 0.26.0 (étape 21 B, point 2 ; IMP-03) : export Excel ou CSV de la liste, mêmes droits et mêmes filtres (services/exports.js).
router.get('/export', validateQuery(S.serviceExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'services', format, lang: req.user.lang,
    lire: (limit) => services.listExport(req.user, { ...filtres, limit, offset: 0 }) }));
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, services.get(req.user, Number(req.params.id)), { resource: 'services' });
}));

router.post('/', validate(S.serviceCreate), handle((req, res) => {
  ok(res, services.create(req.user, req.body), { resource: 'services' }, null, 201);
}));

router.put('/:id', validateParams(idParam), validate(S.serviceUpdate), handle((req, res) => {
  ok(res, services.update(req.user, Number(req.params.id), req.body), { resource: 'services' });
}));

/** DELETE = désactivation avec motif ; jamais de suppression physique. */
router.delete('/:id', validateParams(idParam), validate(S.serviceDeactivate), handle((req, res) => {
  ok(res, services.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'services' });
}));

module.exports = router;
