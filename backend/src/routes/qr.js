/** Lecture d'un code QR posé sur un lieu ou un équipement (0.38.0, étape 32, point 3 ; DEM-13, OUV-11) : services/qr.js. */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validateParams } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const qr = require('../services/qr');

const router = express.Router();
router.use(authMiddleware);

router.get('/:quoi/:id', validateParams(S.qrParams), handle((req, res) => {
  ok(res, qr.lire(req.user, req.params.quoi, Number(req.params.id)), { resource: 'qr' });
}));

module.exports = router;
