/**
 * Documents versionnés d'un bâtiment ou d'un équipement (0.35.0, étape 27, point 4 ; PAT-03, PAT-01, REF-05 ; DV-242) :
 * liste, fiche, création, modification, retrait (motif), dépôt d'une version (multipart, hors MCP, écart E-17) et
 * téléchargement authentifié d'une version, en cours ou ancienne. Le fichier est sous /versions/:id/fichier, avant
 * « /:id ». Même couche de service que le MCP.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateParams, validateQuery, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const documents = require('../services/documents-patrimoine');
const fichiers = require('../fichiers');
const { PIECE_MAX_OCTETS } = require('../config');
const { disposition } = require('./pieces');

const router = express.Router();
router.use(authMiddleware);

router.get('/', validateQuery(S.documentPatrimoineListe), handle((req, res) => {
  const r = documents.list(req.user, req.query);
  ok(res, r.rows, { resource: 'documents-patrimoine' }, r.pagination);
}));

router.get('/versions/:id/fichier', validateParams(idParam), handle((req, res) => {
  const { file, type, nom } = documents.fichier(req.user, Number(req.params.id));
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', disposition(nom));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.sendFile(file);
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, documents.get(req.user, Number(req.params.id)), { resource: 'documents-patrimoine' });
}));

router.post('/', validate(S.documentPatrimoineCreate), handle((req, res) => {
  ok(res, documents.create(req.user, req.body), { resource: 'documents-patrimoine' }, null, 201);
}));

router.put('/:id', validateParams(idParam), validate(S.documentPatrimoineUpdate), handle((req, res) => {
  ok(res, documents.update(req.user, Number(req.params.id), req.body), { resource: 'documents-patrimoine' });
}));

router.delete('/:id', validateParams(idParam), validate(S.documentPatrimoineDeactivate), handle((req, res) => {
  ok(res, documents.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'documents-patrimoine' });
}));

const avantFichier = handle((req, res, next) => { req.plafondsDocument = documents.peutDeposer(req.user, Number(req.params.id)); next(); });
const recevoirFichier = fichiers.recevoir({
  maxOctets: (req) => req.plafondsDocument.octets,
  types: (req) => req.plafondsDocument.types,
  contrat: { maxOctets: PIECE_MAX_OCTETS, types: [...fichiers.IMAGES, fichiers.PDF] },
});
router.post('/:id/versions', validateParams(idParam), validateQuery(S.documentPatrimoineVersion), avantFichier, recevoirFichier, handle((req, res) => {
  const annonce = fichiers.annonce(req, req.plafondsDocument.types);
  ok(res, documents.deposer(req.user, Number(req.params.id), req.query.valide_jusqu_au, req.file.buffer, annonce, req.file.originalname),
    { resource: 'documents-patrimoine' }, null, 201);
}));

module.exports = router;
