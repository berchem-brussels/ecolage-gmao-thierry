/**
 * Compteurs et relevés (0.37.0, étape 31, point 4 ; CPT-01 à CPT-04) : liste, fiche, création, modification, désactivation ;
 * relevés (saisie, remplacement du compteur, annulation) ; consommations par mois ; exports. Même service que le MCP.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateParams, validateQuery, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const compteurs = require('../services/compteurs');
const exports_ = require('../services/exports');

const router = express.Router();
router.use(authMiddleware);
const META = { resource: 'compteurs' };
const id = (req) => Number(req.params.id);

router.get('/', validateQuery(S.compteurListe), handle((req, res) => {
  const r = compteurs.list(req.user, req.query);
  ok(res, r.rows, META, r.pagination);
}));
router.get('/export', validateQuery(S.compteurExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'compteurs', format, lang: req.user.lang,
    lire: (limit) => compteurs.list(req.user, { ...filtres, limit, offset: 0 }) }));
}));
router.get('/consommation', validateQuery(S.compteurConsommation), handle((req, res) => { ok(res, compteurs.consommation(req.user, req.query), META); }));
router.get('/consommation/export', validateQuery(S.compteurConsommationExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  const { compteurs: lignes } = compteurs.consommation(req.user, filtres);
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'consommations', format, lang: req.user.lang, options: { annee: filtres.annee },
    lire: (limit) => ({ rows: lignes.slice(0, limit), pagination: { total: lignes.length } }) }));
}));
router.post('/releves/:id/annuler', validateParams(idParam), validate(S.controleMotif), handle((req, res) => {
  ok(res, compteurs.annulerReleve(req.user, id(req), req.body.motif), META);
}));

router.get('/:id', validateParams(idParam), handle((req, res) => { ok(res, compteurs.get(req.user, id(req)), META); }));
router.post('/', validate(S.compteurCreate), handle((req, res) => { ok(res, compteurs.create(req.user, req.body), META, null, 201); }));
router.put('/:id', validateParams(idParam), validate(S.compteurUpdate), handle((req, res) => { ok(res, compteurs.update(req.user, id(req), req.body), META); }));
router.delete('/:id', validateParams(idParam), validate(S.controleMotif), handle((req, res) => { ok(res, compteurs.deactivate(req.user, id(req), req.body.motif), META); }));
router.get('/:id/releves', validateParams(idParam), validateQuery(S.compteurReleveListe), handle((req, res) => {
  const r = compteurs.listReleves(req.user, id(req), req.query);
  ok(res, r.rows, META, r.pagination);
}));
router.post('/:id/releves', validateParams(idParam), validate(S.compteurReleve), handle((req, res) => { ok(res, compteurs.relever(req.user, id(req), req.body), META, null, 201); }));
router.post('/:id/remplacement', validateParams(idParam), validate(S.compteurRemplacement), handle((req, res) => { ok(res, compteurs.remplacer(req.user, id(req), req.body), META, null, 201); }));

module.exports = router;
