/**
 * Gardes de l'entité active (0.25.0, étape 21 A, point 2 ; PLA-09). Règles : services/gardes.js.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const gardes = require('../services/gardes');

const router = express.Router();
router.use(authMiddleware);

router.get('/', validateQuery(S.gardeList), handle((req, res) => {
  const { rows, pagination, maintenant } = gardes.list(req.user, req.query);
  ok(res, rows, { resource: 'gardes', maintenant }, pagination);
}));
router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, gardes.get(req.user, Number(req.params.id)), { resource: 'gardes' });
}));
router.post('/', validate(S.gardeCreate), handle((req, res) => {
  ok(res, gardes.create(req.user, req.body), { resource: 'gardes' }, null, 201);
}));
router.put('/:id', validateParams(idParam), validate(S.gardeUpdate), handle((req, res) => {
  ok(res, gardes.update(req.user, Number(req.params.id), req.body), { resource: 'gardes' });
}));
router.delete('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, gardes.remove(req.user, Number(req.params.id)), { resource: 'gardes' });
}));

module.exports = router;
