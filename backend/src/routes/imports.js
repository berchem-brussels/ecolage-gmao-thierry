/**
 * Imports CSV et Excel (0.38.0, étape 32 ; IMP-01, IMP-02) : listes importables, modèle à remplir, lecture du fichier, simulation,
 * import. Le fichier arrive en formulaire multipart par le lecteur commun (fichiers.js), n'est jamais gardé ni transporté par le
 * MCP (écart E-17) ; la simulation et l'import reçoivent des lignes, par l'API comme par le MCP.
 */
const express = require('express');
const fichiers = require('../fichiers');
const { authMiddleware } = require('../auth');
const { validate, validateQuery, validateParams } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const { FICHIER_MAX } = require('../imports/lecture');
const imports = require('../services/imports');
const { envoyer } = require('../services/exports');

const router = express.Router();
router.use(authMiddleware);
const META = { resource: 'imports' };

// Premier tri sur le type annoncé, que Windows donne de plusieurs façons à un CSV ; le contenu décide ensuite (lecture.js).
const recevoir = fichiers.recevoir({ maxOctets: FICHIER_MAX, types: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel', 'text/csv', 'text/plain', 'application/octet-stream'] });

router.get('/', handle((req, res) => { const rows = imports.list(req.user); ok(res, rows, META, { total: rows.length, limit: rows.length, offset: 0 }); }));
router.get('/:type/modele', validateParams(S.importType), handle(async (req, res) => { envoyer(res, await imports.modele(req.user, req.params.type)); }));
router.post('/:type/fichier', validateParams(S.importType), validateQuery(S.importFichier), handle((req, res, next) => { imports.peutImporter(req.user, req.params.type); next(); }), recevoir,
  handle(async (req, res) => { ok(res, await imports.lireFichier(req.user, req.params.type, req.file.buffer, req.query), META); }));
router.post('/:type/simuler', validateParams(S.importType), validate(S.importLignes), handle((req, res) => { ok(res, imports.simuler(req.user, req.params.type, req.body), META); }));
router.post('/:type', validateParams(S.importType), validate(S.importLignes), handle((req, res) => { ok(res, imports.executer(req.user, req.params.type, req.body), META, null, 201); }));

module.exports = router;
