/**
 * Plans préventifs (0.36.0, étapes 28 et 29, point 1 ; PRE-01, PRE-03) : liste, fiche avec sa liste de contrôle, création,
 * modification (suspension et reprise comprises), annulation avec motif ; export Excel ou CSV de la liste (fichier hors
 * MCP, écart E-17 ; list_plans_preventifs rend les mêmes lignes). « /export » est avant « /:id ». Même couche de service
 * que le MCP.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateParams, validateQuery, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const preventif = require('../services/preventif');
const exports_ = require('../services/exports');

const router = express.Router();
router.use(authMiddleware);

router.get('/', validateQuery(S.planPreventifListe), handle((req, res) => {
  const r = preventif.list(req.user, req.query);
  ok(res, r.rows, { resource: 'plans-preventifs' }, r.pagination);
}));

// 0.36.0 (point 3 ; PRE-05) : calendrier annuel (avant « /:id »).
router.get('/calendrier', validateQuery(S.planPreventifCalendrier), handle((req, res) => {
  ok(res, preventif.calendrier(req.user, req.query), { resource: 'plans-preventifs' });
}));

router.get('/export', validateQuery(S.planPreventifExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'plans_preventifs', format, lang: req.user.lang,
    lire: (limit) => preventif.list(req.user, { ...filtres, limit, offset: 0 }) }));
}));

// 0.36.0 (point 2 ; PRE-02) : « Lancer la génération » pour l'entité active, « Créer la fiche maintenant » pour un plan.
router.post('/generation', validate(S.planPreventifGeneration), handle((req, res) => {
  ok(res, preventif.lancer(req.user), { resource: 'plans-preventifs' });
}));

router.post('/:id/generer', validateParams(idParam), validate(S.planPreventifGeneration), handle((req, res) => {
  ok(res, preventif.genererMaintenant(req.user, Number(req.params.id)), { resource: 'plans-preventifs' }, null, 201);
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, preventif.get(req.user, Number(req.params.id)), { resource: 'plans-preventifs' });
}));

router.post('/', validate(S.planPreventifCreate), handle((req, res) => {
  ok(res, preventif.create(req.user, req.body), { resource: 'plans-preventifs' }, null, 201);
}));

router.put('/:id', validateParams(idParam), validate(S.planPreventifUpdate), handle((req, res) => {
  ok(res, preventif.update(req.user, Number(req.params.id), req.body), { resource: 'plans-preventifs' });
}));

router.delete('/:id', validateParams(idParam), validate(S.planPreventifDeactivate), handle((req, res) => {
  ok(res, preventif.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'plans-preventifs' });
}));

module.exports = router;
