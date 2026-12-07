/**
 * Journal d'audit en lecture seule, réservé à l'administrateur (standard v3.2, section 17.3). La liste rend aussi,
 * dans meta.actions, les actions présentes dans le journal pour le filtre de l'écran.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const exports_ = require('../services/exports');
const journal = require('../services/journal');

const router = express.Router();
router.use(authMiddleware);

router.get('/', validateQuery(S.auditList), handle((req, res) => {
  const { rows, pagination } = journal.list(req.user, req.query);
  ok(res, rows, { resource: 'audit', actions: journal.actions(req.user) }, pagination);
}));

// 0.26.0 (étape 21 B, point 2 ; IMP-03) : export Excel ou CSV de la liste, mêmes droits et mêmes filtres (services/exports.js).
router.get('/export', validateQuery(S.auditExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'journal', format, lang: req.user.lang,
    lire: (limit) => journal.list(req.user, { ...filtres, limit, offset: 0 }) }));
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, journal.get(req.user, Number(req.params.id)), { resource: 'audit' });
}));

module.exports = router;
