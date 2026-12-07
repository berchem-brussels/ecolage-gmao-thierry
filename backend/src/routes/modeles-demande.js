/** Modèles de demandes fréquentes (DEM-14 ; 0.26.0, étape 21 B, point 1) : cinq routes REST appelant la couche de service. */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const modeles = require('../services/modeles-demande');

const router = express.Router();
router.use(authMiddleware);

router.get('/', validateQuery(S.modeleDemandeList), handle((req, res) => {
  const { rows, pagination } = modeles.list(req.user, req.query);
  ok(res, rows, { resource: 'modeles-demande' }, pagination);
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, modeles.get(req.user, Number(req.params.id)), { resource: 'modeles-demande' });
}));

router.post('/', validate(S.modeleDemandeCreate), handle((req, res) => {
  ok(res, modeles.create(req.user, req.body), { resource: 'modeles-demande' }, null, 201);
}));

router.put('/:id', validateParams(idParam), validate(S.modeleDemandeUpdate), handle((req, res) => {
  ok(res, modeles.update(req.user, Number(req.params.id), req.body), { resource: 'modeles-demande' });
}));

/** DELETE = désactivation avec motif ; jamais de suppression physique. */
router.delete('/:id', validateParams(idParam), validate(S.modeleDeactivate), handle((req, res) => {
  ok(res, modeles.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'modeles-demande' });
}));

module.exports = router;
