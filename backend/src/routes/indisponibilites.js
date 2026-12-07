/**
 * Indisponibilités des ouvriers de l'entité active (0.21.0, étape 17, point 2 ; PLA-04). Règles : services/indisponibilites.js.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const exports_ = require('../services/exports');
const indispo = require('../services/indisponibilites');

const router = express.Router();
router.use(authMiddleware);

router.get('/', validateQuery(S.indispoList), handle((req, res) => {
  const { rows, pagination } = indispo.list(req.user, req.query);
  ok(res, rows, { resource: 'indisponibilites' }, pagination);
}));

// 0.26.0 (étape 21 B, point 2 ; IMP-03) : export Excel ou CSV de la liste, mêmes droits et mêmes filtres (services/exports.js).
router.get('/export', validateQuery(S.indispoExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'indisponibilites', format, lang: req.user.lang, options: { motif: indispo.gere(req.user) },
    lire: (limit) => indispo.list(req.user, { ...filtres, limit, offset: 0 }) }));
}));
router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, indispo.get(req.user, Number(req.params.id)), { resource: 'indisponibilites' });
}));
router.post('/', validate(S.indispoCreate), handle((req, res) => {
  ok(res, indispo.create(req.user, req.body), { resource: 'indisponibilites' }, null, 201);
}));
router.put('/:id', validateParams(idParam), validate(S.indispoUpdate), handle((req, res) => {
  ok(res, indispo.update(req.user, Number(req.params.id), req.body), { resource: 'indisponibilites' });
}));
router.delete('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, indispo.remove(req.user, Number(req.params.id)), { resource: 'indisponibilites' });
}));

module.exports = router;
