/**
 * Référentiel des lieux (REF-01, REF-02) : cinq routes REST, l'arbre de l'entité active et la photo d'un lieu.
 * La photo arrive en formulaire multipart (champ `fichier`, JPEG ou PNG, 1 Mo au plus) par le lecteur commun de
 * fichiers.js, sur `multer` 2.x (écart E-16 fermé en 0.8.0) ; elle se lit par le seul cookie de session, comme une
 * balise image l'envoie.
 */
const express = require('express');
const fichiers = require('../fichiers');
const { authMiddleware } = require('../auth');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const { PHOTO_MAX_OCTETS } = require('../config');
const S = require('../schemas');
const exports_ = require('../services/exports');
const lieux = require('../services/lieux');
const equipements = require('../services/equipements');
const batiments = require('../services/batiments');
const documentsPatrimoine = require('../services/documents-patrimoine');

const router = express.Router();
router.use(authMiddleware);

const recevoirPhoto = fichiers.recevoir({ maxOctets: PHOTO_MAX_OCTETS, types: fichiers.IMAGES });

router.get('/', validateQuery(S.lieuList), handle((req, res) => {
  const { rows, pagination } = lieux.list(req.user, req.query);
  ok(res, rows, { resource: 'lieux' }, pagination);
}));

// 0.26.0 (étape 21 B, point 2 ; IMP-03) : export Excel ou CSV de la liste, mêmes droits et mêmes filtres (services/exports.js).
router.get('/export', validateQuery(S.lieuExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'lieux', format, lang: req.user.lang,
    lire: (limit) => lieux.list(req.user, { ...filtres, limit, offset: 0 }) }));
}));

router.get('/arbre', validateQuery(S.lieuArbre), handle((req, res) => {
  ok(res, lieux.arbre(req.user, req.query), { resource: 'lieux' });
}));

// 0.35.0 (étape 27, point 3 ; SUI-10, DV-241) : « Mon bâtiment », bâtiments dont la personne est responsable ; avant « /:id ».
router.get('/mon-batiment', validateQuery(S.monBatiment), handle((req, res) => {
  ok(res, batiments.monBatiment(req.user), { resource: 'lieux' });
}));

// Point 3 (PAT-01) : fiche d'un bâtiment (usages, année, données techniques, contacts).
router.get('/:id/fiche-batiment', validateParams(idParam), handle((req, res) => {
  ok(res, batiments.fiche(req.user, Number(req.params.id)), { resource: 'lieux' });
}));
router.put('/:id/fiche-batiment', validateParams(idParam), validate(S.ficheBatiment), handle((req, res) => {
  ok(res, batiments.majFiche(req.user, Number(req.params.id), req.body), { resource: 'lieux' });
}));

// Point 5 (PAT-04, DV-243) : plans d'étage d'un local (ceux de son niveau) ou d'un niveau ; même service que les documents.
router.get('/:id/plans-etage', validateParams(idParam), handle((req, res) => {
  ok(res, documentsPatrimoine.plansEtage(req.user, Number(req.params.id)), { resource: 'lieux' });
}));

// 0.35.0 (étape 27, point 2 ; PAT-02) : historique d'un lieu et de tout ce qu'il contient, pour le service technique ; son export.
router.get('/:id/historique', validateParams(idParam), validateQuery(S.historiqueQuery), handle((req, res) => {
  const { rows, pagination } = equipements.historiqueLieu(req.user, Number(req.params.id), req.query);
  ok(res, rows, { resource: 'lieux' }, pagination);
}));
router.get('/:id/historique/export', validateParams(idParam), validateQuery(S.historiqueExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'historique', format, lang: req.user.lang,
    lire: (limit) => equipements.historiqueLieu(req.user, Number(req.params.id), { ...filtres, limit: Math.min(limit, 5000), offset: 0 }) }));
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, lieux.get(req.user, Number(req.params.id)), { resource: 'lieux' });
}));

router.post('/', validate(S.lieuCreate), handle((req, res) => {
  ok(res, lieux.create(req.user, req.body), { resource: 'lieux' }, null, 201);
}));

router.put('/:id', validateParams(idParam), validate(S.lieuUpdate), handle((req, res) => {
  ok(res, lieux.update(req.user, Number(req.params.id), req.body), { resource: 'lieux' });
}));

/** DELETE = désactivation avec motif ; jamais de suppression physique du lieu. */
router.delete('/:id', validateParams(idParam), validate(S.lieuDeactivate), handle((req, res) => {
  ok(res, lieux.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'lieux' });
}));

router.get('/:id/photo', validateParams(idParam), handle((req, res) => {
  const { file, type } = lieux.photoFile(req.user, Number(req.params.id));
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(file);
}));

/** Droits, module, cloison et lieu actif contrôlés avant la lecture du corps : un refus ne lit aucun octet du fichier. */
const avantDepot = handle((req, res, next) => { lieux.peutDeposerPhoto(req.user, Number(req.params.id)); next(); });

router.post('/:id/photo', validateParams(idParam), avantDepot, recevoirPhoto, handle((req, res) => {
  const announced = fichiers.annonce(req, fichiers.IMAGES);
  ok(res, lieux.setPhoto(req.user, Number(req.params.id), req.file.buffer, announced), { resource: 'lieux' });
}));

/** Suppression réelle de la photo (standard v3.2, section 9.1) : fichier effacé, lien vidé, journal d'audit. */
router.delete('/:id/photo', validateParams(idParam), handle((req, res) => {
  ok(res, lieux.deletePhoto(req.user, Number(req.params.id)), { resource: 'lieux' });
}));

module.exports = router;
