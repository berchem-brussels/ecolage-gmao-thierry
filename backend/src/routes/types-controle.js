/**
 * Types de contrôle réglementaire (0.37.0, étape 30, point 1 ; CTL-01, CTL-05) : liste, fiche avec ses versions (« le » :
 * version applicable un jour donné), création, libellés et famille, version nouvelle, relecture (source, conseiller en
 * prévention), désactivation motivée ; export Excel ou CSV (fichier hors MCP, écart E-17 ; list_types_controle rend les
 * mêmes lignes). « /export » est avant « /:id ». Même couche de service que le MCP.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateParams, validateQuery, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const types = require('../services/types-controle');
const exports_ = require('../services/exports');

const router = express.Router();
router.use(authMiddleware);
const META = { resource: 'types-controle' };

router.get('/', validateQuery(S.typeControleListe), handle((req, res) => {
  const r = types.list(req.user, req.query);
  ok(res, r.rows, META, r.pagination);
}));

router.get('/export', validateQuery(S.typeControleExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'types_controle', format, lang: req.user.lang,
    lire: (limit) => types.list(req.user, { ...filtres, limit, offset: 0 }) }));
}));

router.get('/:id', validateParams(idParam), validateQuery(S.typeControleFiche), handle((req, res) => {
  ok(res, types.get(req.user, Number(req.params.id), req.query), META);
}));

router.post('/', validate(S.typeControleCreate), handle((req, res) => {
  ok(res, types.create(req.user, req.body), META, null, 201);
}));

router.put('/:id', validateParams(idParam), validate(S.typeControleUpdate), handle((req, res) => {
  ok(res, types.update(req.user, Number(req.params.id), req.body), META);
}));

router.post('/:id/versions', validateParams(idParam), validate(S.typeControleVersion), handle((req, res) => {
  ok(res, types.ajouterVersion(req.user, Number(req.params.id), req.body), META, null, 201);
}));

router.post('/:id/relecture', validateParams(idParam), validate(S.typeControleRelecture), handle((req, res) => {
  ok(res, types.noterRelecture(req.user, Number(req.params.id), req.body), META);
}));

router.delete('/:id', validateParams(idParam), validate(S.typeControleDeactivate), handle((req, res) => {
  ok(res, types.deactivate(req.user, Number(req.params.id), req.body.motif), META);
}));

module.exports = router;
