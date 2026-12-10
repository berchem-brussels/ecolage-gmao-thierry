/**
 * Salles réservables (SAL-01, SAL-02 ; 0.27.0, étape 22, point 1) : sept routes REST appelant la couche de service
 * (services/salles.js), chacune avec son outil MCP.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const salles = require('../services/salles');

const router = express.Router();
router.use(authMiddleware);

router.get('/', validateQuery(S.salleList), handle((req, res) => {
  const { rows, pagination } = salles.list(req.user, req.query);
  ok(res, rows, { resource: 'salles' }, pagination);
}));

/** Recherche d'un créneau (SAL-02) : salles libres et ouvertes qui répondent aux critères. */
router.get('/recherche', validateQuery(S.salleRecherche), handle((req, res) => {
  const { rows, pagination, creneau } = salles.rechercher(req.user, req.query);
  ok(res, rows, { resource: 'salles', creneau }, pagination);
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, salles.get(req.user, Number(req.params.id)), { resource: 'salles' });
}));

/** Semaine d'une salle (SAL-02, grille de disponibilité). */
router.get('/:id/semaine', validateParams(idParam), validateQuery(S.salleSemaine), handle((req, res) => {
  ok(res, salles.semaine(req.user, Number(req.params.id), req.query), { resource: 'salles' });
}));

router.post('/', validate(S.salleCreate), handle((req, res) => {
  ok(res, salles.create(req.user, req.body), { resource: 'salles' }, null, 201);
}));

router.put('/:id', validateParams(idParam), validate(S.salleUpdate), handle((req, res) => {
  ok(res, salles.update(req.user, Number(req.params.id), req.body), { resource: 'salles' });
}));

/** DELETE = désactivation avec motif ; jamais de suppression physique. */
router.delete('/:id', validateParams(idParam), validate(S.salleDeactivate), handle((req, res) => {
  ok(res, salles.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'salles' });
}));

module.exports = router;
