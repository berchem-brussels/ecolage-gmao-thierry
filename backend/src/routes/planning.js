/**
 * Planning de l'entité active (0.21.0, étape 17, point 3 ; PLA-03). Règles : services/planning.js.
 * 0.26.0 (point 2) : export de la période (IMP-03) et tournée par bâtiment (PLA-08), seule écriture, par taches.affecter.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateQuery } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const exports_ = require('../services/exports');
const planning = require('../services/planning');

const router = express.Router();
router.use(authMiddleware);

router.get('/', validateQuery(S.planningQuery), handle((req, res) => {
  ok(res, planning.lire(req.user, req.query), { resource: 'planning' });
}));

// 0.26.0 (étape 21 B, point 2 ; IMP-03) : tâches datées de la période, en Excel ou en CSV.
router.get('/export', validateQuery(S.planningExport), handle(async (req, res) => {
  const { format, ...periode } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'planning', format, lang: req.user.lang,
    lire: () => planning.lignes(req.user, periode) }));
}));

// 0.26.0 (point 2 ; PLA-08, M-09) : tournée par bâtiment ; chaque affectation passe par taches.affecter.
router.post('/tournee', validate(S.planningTournee), handle((req, res) => {
  ok(res, planning.tournee(req.user, req.body), { resource: 'planning' });
}));

module.exports = router;
