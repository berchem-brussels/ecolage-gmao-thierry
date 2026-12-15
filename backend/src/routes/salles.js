/**
 * Salles réservables (SAL-01, SAL-02 ; 0.27.0, étape 22, point 1) : sept routes REST appelant la couche de service
 * (services/salles.js), chacune avec son outil MCP.
 */
const express = require('express');
const fichiers = require('../fichiers');
const { authMiddleware } = require('../auth');
const { PHOTO_MAX_OCTETS } = require('../config');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const salles = require('../services/salles');
const fermetures = require('../services/fermetures-salles');
const jetons = require('../services/jetons-salles');
const cles = require('../services/cles-salles');
const exports_ = require('../services/exports');

const router = express.Router();
router.use(authMiddleware);
const recevoirPlan = fichiers.recevoir({ maxOctets: PHOTO_MAX_OCTETS, types: fichiers.IMAGES });

router.get('/', validateQuery(S.salleList), handle((req, res) => {
  const { rows, pagination } = salles.list(req.user, req.query);
  ok(res, rows, { resource: 'salles' }, pagination);
}));

/** Recherche d'un créneau (SAL-02) : salles libres et ouvertes qui répondent aux critères. */
router.get('/recherche', validateQuery(S.salleRecherche), handle((req, res) => {
  const { rows, pagination, creneau } = salles.rechercher(req.user, req.query);
  ok(res, rows, { resource: 'salles', creneau }, pagination);
}));

// 0.29.0 (étape 24, point 1 ; SAL-11) : fermetures des salles (avant /:id).
router.get('/fermetures', validateQuery(S.fermetureList), handle((req, res) => {
  const { rows, pagination } = fermetures.list(req.user, req.query);
  ok(res, rows, { resource: 'fermetures' }, pagination);
}));
router.post('/fermetures/apercu', validate(S.fermetureCreate), handle((req, res) => {
  ok(res, fermetures.apercu(req.user, req.body), { resource: 'fermetures' });
}));
router.post('/fermetures', validate(S.fermetureCreate), handle((req, res) => {
  ok(res, fermetures.create(req.user, req.body), { resource: 'fermetures' }, null, 201);
}));
router.get('/fermetures/:id', validateParams(idParam), handle((req, res) => {
  ok(res, fermetures.get(req.user, Number(req.params.id)), { resource: 'fermetures' });
}));
router.delete('/fermetures/:id', validateParams(idParam), handle((req, res) => {
  ok(res, fermetures.lever(req.user, Number(req.params.id)), { resource: 'fermetures' });
}));

// 0.29.0 (étape 24, point 2 ; SAL-08, SAL-10, SEC-04) : jetons des flux d'agenda et des écrans d'affichage.
router.delete('/jetons/:id', validateParams(idParam), handle((req, res) => {
  ok(res, jetons.revoquer(req.user, Number(req.params.id)), { resource: 'jetons' });
}));
// 0.29.0 (étape 24, point 3 ; SAL-09) : clés et badges, remises et retours (avant /:id).
router.get('/cles', validateQuery(S.cleList), handle((req, res) => {
  const { rows, pagination } = cles.list(req.user, req.query);
  ok(res, rows, { resource: 'cles' }, pagination);
}));
router.post('/cles', validate(S.cleCreate), handle((req, res) => {
  ok(res, cles.create(req.user, req.body), { resource: 'cles' }, null, 201);
}));
router.get('/cles/:id', validateParams(idParam), handle((req, res) => {
  ok(res, cles.get(req.user, Number(req.params.id)), { resource: 'cles' });
}));
router.put('/cles/:id', validateParams(idParam), validate(S.cleUpdate), handle((req, res) => {
  ok(res, cles.update(req.user, Number(req.params.id), req.body), { resource: 'cles' });
}));
router.delete('/cles/:id', validateParams(idParam), validate(S.cleDeactivate), handle((req, res) => {
  ok(res, cles.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'cles' });
}));
router.get('/remises', validateQuery(S.remiseList), handle((req, res) => {
  const { rows, pagination } = cles.remises(req.user, req.query);
  ok(res, rows, { resource: 'remises' }, pagination);
}));
// Export Excel ou CSV de la liste des remises (IMP-03) : mêmes droits et mêmes filtres ; hors MCP comme les autres exports (E-17).
router.get('/remises/export', validateQuery(S.remiseExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'remises_cles', format, lang: req.user.lang,
    lire: (limit) => cles.remises(req.user, { ...filtres, limit, offset: 0 }) }));
}));
router.post('/remises', validate(S.remiseCreate), handle((req, res) => {
  ok(res, cles.remettre(req.user, req.body), { resource: 'remises' }, null, 201);
}));
router.get('/remises/:id', validateParams(idParam), handle((req, res) => {
  ok(res, cles.getRemise(req.user, Number(req.params.id)), { resource: 'remises' });
}));
router.post('/remises/:id/retour', validateParams(idParam), handle((req, res) => {
  ok(res, cles.rendre(req.user, Number(req.params.id)), { resource: 'remises' });
}));

router.get('/:id/jetons', validateParams(idParam), handle((req, res) => {
  ok(res, jetons.list(req.user, Number(req.params.id)), { resource: 'jetons' });
}));
router.post('/:id/jetons', validateParams(idParam), validate(S.jetonCreate), handle((req, res) => {
  ok(res, jetons.create(req.user, Number(req.params.id), req.body.type), { resource: 'jetons' }, null, 201);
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

// 0.32.0 (étape 26 bis ; SAL-01, SAL-07) : plan de la disposition d'une configuration de la salle. Lecture et dépôt hors
// MCP (fichier binaire, écart E-17, comme la photo d'un article) ; suppression par delete_plan_salle ; get_salle dit has_plan.
router.get('/:id/plans/:configuration_id', validateParams(S.sallePlanParams), handle((req, res) => {
  const { file, type } = salles.planFile(req.user, Number(req.params.id), Number(req.params.configuration_id));
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(file);
}));
/** Droits, module, cloison, salle active et configuration contrôlés avant la lecture du corps : un refus ne lit aucun octet. */
const avantPlan = handle((req, res, next) => { salles.peutDeposerPlan(req.user, Number(req.params.id), Number(req.params.configuration_id)); next(); });
router.post('/:id/plans/:configuration_id', validateParams(S.sallePlanParams), avantPlan, recevoirPlan, handle((req, res) => {
  const announced = fichiers.annonce(req, fichiers.IMAGES);
  ok(res, salles.setPlan(req.user, Number(req.params.id), Number(req.params.configuration_id), req.file.buffer, announced), { resource: 'salles' });
}));
router.delete('/:id/plans/:configuration_id', validateParams(S.sallePlanParams), handle((req, res) => {
  ok(res, salles.deletePlan(req.user, Number(req.params.id), Number(req.params.configuration_id)), { resource: 'salles' });
}));

/** DELETE = désactivation avec motif ; jamais de suppression physique. */
router.delete('/:id', validateParams(idParam), validate(S.salleDeactivate), handle((req, res) => {
  ok(res, salles.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'salles' });
}));

module.exports = router;
