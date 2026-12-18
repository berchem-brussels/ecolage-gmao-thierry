/**
 * Équipements en arbre (REF-05 ; 0.35.0, étape 27 A, point 1 ; DV-239) : liste, export, fiche, création, modification,
 * désactivation et photo d'un équipement (services/equipements.js). La photo arrive en formulaire multipart (champ
 * `fichier`, JPEG ou PNG) par le lecteur commun de fichiers.js, comme celle d'un lieu, et se lit par le seul cookie de
 * session ; elle n'est pas transportée par le MCP (écart E-17).
 */
const express = require('express');
const fichiers = require('../fichiers');
const { authMiddleware } = require('../auth');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const { PHOTO_MAX_OCTETS } = require('../config');
const S = require('../schemas');
const exports_ = require('../services/exports');
const equipements = require('../services/equipements');

const router = express.Router();
router.use(authMiddleware);

const recevoirPhoto = fichiers.recevoir({ maxOctets: PHOTO_MAX_OCTETS, types: fichiers.IMAGES });

router.get('/', validateQuery(S.equipementList), handle((req, res) => {
  const { rows, pagination } = equipements.list(req.user, req.query);
  ok(res, rows, { resource: 'equipements' }, pagination);
}));

// Export Excel ou CSV de la liste, mêmes droits et mêmes filtres (IMP-03, services/exports.js).
router.get('/export', validateQuery(S.equipementExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'equipements', format, lang: req.user.lang,
    lire: (limit) => equipements.list(req.user, { ...filtres, limit, offset: 0 }) }));
}));

// Point 2 (PAT-02) : historique de l'équipement et de ses sous-équipements, pour le service technique ; son export.
router.get('/:id/historique', validateParams(idParam), validateQuery(S.historiqueQuery), handle((req, res) => {
  const { rows, pagination } = equipements.historique(req.user, Number(req.params.id), req.query);
  ok(res, rows, { resource: 'equipements' }, pagination);
}));
router.get('/:id/historique/export', validateParams(idParam), validateQuery(S.historiqueExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'historique', format, lang: req.user.lang,
    lire: (limit) => equipements.historique(req.user, Number(req.params.id), { ...filtres, limit: Math.min(limit, 5000), offset: 0 }) }));
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, equipements.get(req.user, Number(req.params.id)), { resource: 'equipements' });
}));

router.post('/', validate(S.equipementCreate), handle((req, res) => {
  ok(res, equipements.create(req.user, req.body), { resource: 'equipements' }, null, 201);
}));

router.put('/:id', validateParams(idParam), validate(S.equipementUpdate), handle((req, res) => {
  ok(res, equipements.update(req.user, Number(req.params.id), req.body), { resource: 'equipements' });
}));

/** DELETE = désactivation avec motif ; jamais de suppression physique de l'équipement. */
router.delete('/:id', validateParams(idParam), validate(S.equipementDeactivate), handle((req, res) => {
  ok(res, equipements.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'equipements' });
}));

router.get('/:id/photo', validateParams(idParam), handle((req, res) => {
  const { file, type } = equipements.photoFile(req.user, Number(req.params.id));
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(file);
}));

/** Droits, module, cloison et équipement actif contrôlés avant la lecture du corps : un refus ne lit aucun octet. */
const avantDepot = handle((req, res, next) => { equipements.peutDeposerPhoto(req.user, Number(req.params.id)); next(); });

router.post('/:id/photo', validateParams(idParam), avantDepot, recevoirPhoto, handle((req, res) => {
  const announced = fichiers.annonce(req, fichiers.IMAGES);
  ok(res, equipements.setPhoto(req.user, Number(req.params.id), req.file.buffer, announced), { resource: 'equipements' });
}));

/** Suppression réelle de la photo (standard v3.2, section 9.1) : fichier effacé, lien vidé, journal d'audit. */
router.delete('/:id/photo', validateParams(idParam), handle((req, res) => {
  ok(res, equipements.deletePhoto(req.user, Number(req.params.id)), { resource: 'equipements' });
}));

module.exports = router;
