/** Équipes du service technique (ROL-05, 0.19.0, étape 15, point 2) : cinq routes REST appelant la couche de service. */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const exports_ = require('../services/exports');
const equipes = require('../services/equipes');

const router = express.Router();
router.use(authMiddleware);

router.get('/', validateQuery(S.equipeList), handle((req, res) => {
  const { rows, pagination } = equipes.list(req.user, req.query);
  ok(res, rows, { resource: 'equipes' }, pagination);
}));

// 0.26.0 (étape 21 B, point 2 ; IMP-03) : export Excel ou CSV de la liste, mêmes droits et mêmes filtres (services/exports.js).
router.get('/export', validateQuery(S.equipeExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'equipes', format, lang: req.user.lang,
    lire: (limit) => equipes.list(req.user, { ...filtres, limit, offset: 0 }) }));
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, equipes.get(req.user, Number(req.params.id)), { resource: 'equipes' });
}));

router.post('/', validate(S.equipeCreate), handle((req, res) => {
  ok(res, equipes.create(req.user, req.body), { resource: 'equipes' }, null, 201);
}));

router.put('/:id', validateParams(idParam), validate(S.equipeUpdate), handle((req, res) => {
  ok(res, equipes.update(req.user, Number(req.params.id), req.body), { resource: 'equipes' });
}));

/** DELETE = désactivation avec motif ; jamais de suppression physique. */
router.delete('/:id', validateParams(idParam), validate(S.equipeDeactivate), handle((req, res) => {
  ok(res, equipes.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'equipes' });
}));

module.exports = router;
