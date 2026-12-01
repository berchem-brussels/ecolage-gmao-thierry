/**
 * Documents de référence de l'aide (0.22.0, étape 18, point 7 ; AID-01, standard section 13.2) : liste, fiche, création,
 * modification, retrait (motif), dépôt d'un fichier par langue (multipart, hors MCP, écart E-17) et téléchargement
 * authentifié. Le fichier est sous /fichiers/:id, avant « /:id ». Même couche de service que le MCP.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateParams, validateQuery, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const documents = require('../services/documents');
const fichiers = require('../fichiers');
const { PIECE_MAX_OCTETS } = require('../config');
const { disposition } = require('./pieces');

const router = express.Router();
router.use(authMiddleware);

router.get('/', validateQuery(S.documentListe), handle((req, res) => {
  const r = documents.list(req.user, req.query);
  ok(res, r.rows, { resource: 'documents', gestion: r.gestion });
}));

router.get('/fichiers/:id', validateParams(idParam), handle((req, res) => {
  const { file, type, nom } = documents.fichier(req.user, Number(req.params.id));
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', disposition(nom));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.sendFile(file);
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, documents.get(req.user, Number(req.params.id)), { resource: 'documents' });
}));

router.post('/', validate(S.documentCreate), handle((req, res) => {
  ok(res, documents.create(req.user, req.body), { resource: 'documents' }, null, 201);
}));

router.put('/:id', validateParams(idParam), validate(S.documentUpdate), handle((req, res) => {
  ok(res, documents.update(req.user, Number(req.params.id), req.body), { resource: 'documents' });
}));

router.delete('/:id', validateParams(idParam), validate(S.documentDeactivate), handle((req, res) => {
  ok(res, documents.deactivate(req.user, Number(req.params.id), req.body.motif), { resource: 'documents' });
}));

const avantFichier = handle((req, res, next) => { req.plafondsDocument = documents.peutDeposer(req.user, Number(req.params.id), req.query.langue); next(); });
const recevoirFichier = fichiers.recevoir({
  maxOctets: (req) => req.plafondsDocument.octets,
  types: (req) => req.plafondsDocument.types,
  contrat: { maxOctets: PIECE_MAX_OCTETS, types: [...fichiers.IMAGES, fichiers.PDF] },
});
router.post('/:id/fichiers', validateParams(idParam), validateQuery(S.documentFichier), avantFichier, recevoirFichier, handle((req, res) => {
  const annonce = fichiers.annonce(req, req.plafondsDocument.types);
  ok(res, documents.deposer(req.user, Number(req.params.id), req.query.langue, req.file.buffer, annonce, req.file.originalname), { resource: 'documents' }, null, 201);
}));

module.exports = router;
