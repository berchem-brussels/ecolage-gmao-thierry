/**
 * Plan pluriannuel d'entretien (0.35.0, étape 27, point 6 ; PAT-07, M-11 ; DV-244) : liste, synthèse par bâtiment et par
 * année, export Excel ou CSV pour le budget (hors MCP, écart E-17), fiche, création, modification, abandon avec motif.
 * « /synthese » et « /export » sont avant « /:id ». Même couche de service que le MCP.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateParams, validateQuery, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const plan = require('../services/plan-pluriannuel');
const exports_ = require('../services/exports');

const router = express.Router();
router.use(authMiddleware);

router.get('/', validateQuery(S.actionPluriannuelleListe), handle((req, res) => {
  const r = plan.list(req.user, req.query);
  ok(res, r.rows, { resource: 'plan-pluriannuel' }, r.pagination);
}));

router.get('/synthese', validateQuery(S.actionPluriannuelleSynthese), handle((req, res) => {
  ok(res, plan.synthese(req.user, req.query), { resource: 'plan-pluriannuel' });
}));

router.get('/export', validateQuery(S.actionPluriannuelleExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'plan_pluriannuel', format, lang: req.user.lang,
    lire: (limit) => plan.list(req.user, { ...filtres, limit, offset: 0 }) }));
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, plan.get(req.user, Number(req.params.id)), { resource: 'plan-pluriannuel' });
}));

router.post('/', validate(S.actionPluriannuelleCreate), handle((req, res) => {
  ok(res, plan.create(req.user, req.body), { resource: 'plan-pluriannuel' }, null, 201);
}));

router.put('/:id', validateParams(idParam), validate(S.actionPluriannuelleUpdate), handle((req, res) => {
  ok(res, plan.update(req.user, Number(req.params.id), req.body), { resource: 'plan-pluriannuel' });
}));

router.delete('/:id', validateParams(idParam), validate(S.actionPluriannuelleDeactivate), handle((req, res) => {
  ok(res, plan.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'plan-pluriannuel' });
}));

module.exports = router;
