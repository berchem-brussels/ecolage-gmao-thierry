/**
 * Matériel prêtable (MAT-01, MAT-02, MAT-08 ; 0.30.0, étape 25, points 1 et 2) : routes REST appelant la couche de
 * service (services/materiel.js), chacune avec son outil MCP sauf le dépôt et la lecture de la photo (fichier binaire,
 * écart E-17, comme la photo d'un lieu). La photo se lit par le seul cookie de session, comme une balise image l'envoie.
 */
const express = require('express');
const fichiers = require('../fichiers');
const { authMiddleware } = require('../auth');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const { PHOTO_MAX_OCTETS } = require('../config');
const S = require('../schemas');
const materiel = require('../services/materiel');

const router = express.Router();
router.use(authMiddleware);
const recevoirPhoto = fichiers.recevoir({ maxOctets: PHOTO_MAX_OCTETS, types: fichiers.IMAGES });

router.get('/', validateQuery(S.materielList), handle((req, res) => {
  const { rows, pagination, periode } = materiel.list(req.user, req.query);
  ok(res, rows, { resource: 'materiel', ...(periode ? { periode } : {}) }, pagination);
}));

// Point 2 (MAT-08) : mises hors service de l'entité, et remise en service (avant /:id).
router.get('/hors-service', validateQuery(S.horsServiceList), handle((req, res) => {
  const { rows, pagination } = materiel.listHorsService(req.user, req.query);
  ok(res, rows, { resource: 'hors_service' }, pagination);
}));
router.get('/hors-service/:id', validateParams(idParam), handle((req, res) => {
  ok(res, materiel.getHorsService(req.user, Number(req.params.id)), { resource: 'hors_service' });
}));
router.post('/hors-service/:id/remise', validateParams(idParam), handle((req, res) => {
  ok(res, materiel.remettreEnService(req.user, Number(req.params.id)), { resource: 'hors_service' });
}));

// Point 1 : unités d'un article suivi à l'unité (avant /:id).
router.put('/unites/:id', validateParams(idParam), validate(S.uniteUpdate), handle((req, res) => {
  ok(res, materiel.modifierUnite(req.user, Number(req.params.id), req.body), { resource: 'materiel' });
}));
router.delete('/unites/:id', validateParams(idParam), validate(S.uniteDeactivate), handle((req, res) => {
  ok(res, materiel.desactiverUnite(req.user, Number(req.params.id), req.body.motif), { resource: 'materiel' });
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, materiel.get(req.user, Number(req.params.id)), { resource: 'materiel' });
}));
router.post('/', validate(S.materielCreate), handle((req, res) => {
  ok(res, materiel.create(req.user, req.body), { resource: 'materiel' }, null, 201);
}));
router.put('/:id', validateParams(idParam), validate(S.materielUpdate), handle((req, res) => {
  ok(res, materiel.update(req.user, Number(req.params.id), req.body), { resource: 'materiel' });
}));
/** DELETE = désactivation avec motif ; jamais de suppression physique. */
router.delete('/:id', validateParams(idParam), validate(S.materielDeactivate), handle((req, res) => {
  ok(res, materiel.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'materiel' });
}));
router.post('/:id/unites', validateParams(idParam), validate(S.uniteCreate), handle((req, res) => {
  ok(res, materiel.ajouterUnite(req.user, Number(req.params.id), req.body.numero), { resource: 'materiel' }, null, 201);
}));

// Point 2 (MAT-02) : disponibilité sur une période et calendrier de 14 jours.
router.get('/:id/disponibilite', validateParams(idParam), validateQuery(S.materielDisponibilite), handle((req, res) => {
  ok(res, materiel.disponibilite(req.user, Number(req.params.id), req.query), { resource: 'materiel' });
}));
router.get('/:id/calendrier', validateParams(idParam), validateQuery(S.materielCalendrier), handle((req, res) => {
  ok(res, materiel.calendrier(req.user, Number(req.params.id), req.query), { resource: 'materiel' });
}));
router.post('/:id/hors-service', validateParams(idParam), validate(S.horsServiceCreate), handle((req, res) => {
  ok(res, materiel.mettreHorsService(req.user, Number(req.params.id), req.body), { resource: 'hors_service' }, null, 201);
}));

// Photo de l'article (comme celle d'un lieu) : lecture et dépôt hors MCP (E-17), suppression par MCP.
router.get('/:id/photo', validateParams(idParam), handle((req, res) => {
  const { file, type } = materiel.photoFile(req.user, Number(req.params.id));
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(file);
}));
/** Droits, module, cloison et article actif contrôlés avant la lecture du corps : un refus ne lit aucun octet. */
const avantDepot = handle((req, res, next) => { materiel.peutDeposerPhoto(req.user, Number(req.params.id)); next(); });
router.post('/:id/photo', validateParams(idParam), avantDepot, recevoirPhoto, handle((req, res) => {
  const announced = fichiers.annonce(req, fichiers.IMAGES);
  ok(res, materiel.setPhoto(req.user, Number(req.params.id), req.file.buffer, announced), { resource: 'materiel' });
}));
router.delete('/:id/photo', validateParams(idParam), handle((req, res) => {
  ok(res, materiel.deletePhoto(req.user, Number(req.params.id)), { resource: 'materiel' });
}));

module.exports = router;
