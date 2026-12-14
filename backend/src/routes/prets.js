/**
 * Prêts de matériel (MAT-03 ; 0.30.0, étape 25, point 3) : routes REST appelant la couche de service
 * (services/prets.js), chacune avec son outil MCP.
 * 0.31.0 (étape 26, points 2 et 3 ; MAT-05, MAT-06) : remise et retour (outils remettre_pret, retour_pret) ; photos du
 * retour (liste dans la fiche, suppression par delete_photo_pret) ; hors MCP (écart E-17) : dépôt et fichier d'une photo,
 * signature dessinée sur l'écran et son image, bon de prêt en PDF.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle, AppError } = require('../envelope');
const S = require('../schemas');
const prets = require('../services/prets');
const bons = require('../services/bon-pret');
const fichiers = require('../fichiers');
const { PIECE_MAX_OCTETS } = require('../config');
const { disposition } = require('./pieces');

const router = express.Router();
router.use(authMiddleware);

const envoyerFichier = (res, { file, type, nom }) => {
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', disposition(nom));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.sendFile(file);
};

router.get('/', validateQuery(S.pretList), handle((req, res) => {
  const { rows, pagination } = prets.list(req.user, req.query);
  ok(res, rows, { resource: 'prets' }, pagination);
}));
// Photos du retour : fichier et suppression sous /photos/:id, avant « /:id ».
router.get('/photos/:id/fichier', validateParams(idParam), handle((req, res) => {
  envoyerFichier(res, prets.fichierPhoto(req.user, Number(req.params.id)));
}));
router.delete('/photos/:id', validateParams(idParam), handle((req, res) => {
  ok(res, prets.supprimerPhoto(req.user, Number(req.params.id)), { resource: 'prets' });
}));
router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, prets.get(req.user, Number(req.params.id)), { resource: 'prets' });
}));
router.post('/', validate(S.pretCreate), handle((req, res) => {
  ok(res, prets.create(req.user, req.body), { resource: 'prets' }, null, 201);
}));
router.post('/:id/confirmer', validateParams(idParam), validate(S.pretConfirmation), handle((req, res) => {
  ok(res, prets.confirmer(req.user, Number(req.params.id), req.body), { resource: 'prets' });
}));
router.post('/:id/refuser', validateParams(idParam), validate(S.pretRefus), handle((req, res) => {
  ok(res, prets.refuser(req.user, Number(req.params.id), req.body.motif), { resource: 'prets' });
}));
router.post('/:id/annuler', validateParams(idParam), validate(S.pretAnnulation), handle((req, res) => {
  ok(res, prets.annuler(req.user, Number(req.params.id), req.body.motif), { resource: 'prets' });
}));
router.post('/:id/remise', validateParams(idParam), validate(S.pretRemise), handle((req, res) => {
  ok(res, prets.remettre(req.user, Number(req.params.id), req.body), { resource: 'prets' });
}));
router.post('/:id/retour', validateParams(idParam), validate(S.pretRetour), handle((req, res) => {
  ok(res, prets.rendre(req.user, Number(req.params.id), req.body), { resource: 'prets' });
}));
router.post('/:id/signature', validateParams(idParam), validate(S.pretSignature), handle((req, res) => {
  ok(res, prets.signer(req.user, Number(req.params.id), req.body), { resource: 'prets' });
}));
router.get('/:id/signature/:moment/fichier', handle((req, res) => {
  const id = Number(req.params.id);
  if (!/^[1-9]\d{0,9}$/.test(req.params.id)) throw new AppError(400, 'VALIDATION');
  envoyerFichier(res, prets.fichierSignature(req.user, id, req.params.moment));
}));
router.get('/:id/bon', validateParams(idParam), validateQuery(S.pretBon), handle(async (req, res) => {
  const { contenu, nom } = await bons.bonPret(req.user, Number(req.params.id), req.query);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', disposition(nom));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.send(contenu);
}));
const avantPhoto = handle((req, res, next) => {
  req.plafondsPhoto = prets.peutAjouterPhoto(req.user, Number(req.params.id), req.query.article_id ? Number(req.query.article_id) : null);
  next();
});
const recevoirPhoto = fichiers.recevoir({
  maxOctets: (req) => req.plafondsPhoto.octets,
  types: (req) => req.plafondsPhoto.types,
  contrat: { maxOctets: PIECE_MAX_OCTETS, types: [...fichiers.IMAGES] },
});
router.post('/:id/photos', validateParams(idParam), validateQuery(S.pretPhoto), avantPhoto, recevoirPhoto, handle((req, res) => {
  const annonce = fichiers.annonce(req, req.plafondsPhoto.types);
  ok(res, prets.ajouterPhoto(req.user, Number(req.params.id), req.query.article_id ? Number(req.query.article_id) : null, req.file.buffer, annonce),
    { resource: 'prets' }, null, 201);
}));

module.exports = router;
