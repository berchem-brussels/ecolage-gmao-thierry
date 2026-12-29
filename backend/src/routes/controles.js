/**
 * Contrôles réglementaires (0.37.0, étape 30, point 2 ; CTL-02, CTL-03) : échéancier, fiche avec ses passages, création,
 * modification, retrait ; passage enregistré ou annulé, rapport (multipart, hors MCP, écart E-17) ; remarques suivies
 * jusqu'à leur levée, fiche d'intervention ; export. Les chemins fixes sont avant « /:id ». Même service que le MCP.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateParams, validateQuery, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const controles = require('../services/controles');
const exports_ = require('../services/exports');
const fichiers = require('../fichiers');
const { PIECE_MAX_OCTETS } = require('../config');
const { disposition } = require('./pieces');

const router = express.Router();
router.use(authMiddleware);
const META = { resource: 'controles' };
const id = (req) => Number(req.params.id);

router.get('/', validateQuery(S.controleListe), handle((req, res) => {
  const r = controles.list(req.user, req.query);
  ok(res, r.rows, META, r.pagination);
}));

router.get('/export', validateQuery(S.controleExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'controles', format, lang: req.user.lang,
    lire: (limit) => controles.list(req.user, { ...filtres, limit, offset: 0 }) }));
}));

// Point 3 (CTL-04) : tableau de conformité ; son export Excel a trois feuilles (par bâtiment, contrôles, remarques ouvertes).
router.get('/conformite', validateQuery(S.controleConformite), handle((req, res) => { ok(res, controles.conformite(req.user, req.query), META); }));
router.get('/conformite/export', validateQuery(S.controleConformiteExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  const { lignes } = controles.conformite(req.user, filtres);
  const gardes = new Set(lignes.map((l) => l.batiment_id));
  const page = (rows) => (limit) => ({ rows: rows.slice(0, limit), pagination: { total: rows.length } });
  const suivis = controles.list(req.user, { lieu_id: filtres.lieu_id, famille: filtres.famille, limit: Number.MAX_SAFE_INTEGER }).rows.filter((c) => gardes.has(c.batiment_id));
  const ids = new Set(suivis.map((c) => c.id));
  const remarques = controles.listRemarques(req.user, { limit: Number.MAX_SAFE_INTEGER }).rows.filter((r) => ids.has(r.controle_id));
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'conformite', format, lang: req.user.lang, lire: page(lignes),
    feuilles: [{ liste: 'controles', lire: page(suivis) }, { liste: 'remarques_controle', lire: page(remarques) }] }));
}));

router.get('/remarques', validateQuery(S.controleRemarqueListe), handle((req, res) => {
  const r = controles.listRemarques(req.user, req.query);
  ok(res, r.rows, META, r.pagination);
}));
router.post('/remarques/:id/lever', validateParams(idParam), validate(S.controleRemarqueLever), handle((req, res) => {
  ok(res, controles.lever(req.user, id(req), req.body), META);
}));
router.post('/remarques/:id/rouvrir', validateParams(idParam), validate(S.controleRemarqueRouvrir), handle((req, res) => {
  ok(res, controles.rouvrir(req.user, id(req), req.body), META);
}));
router.post('/remarques/:id/fiche', validateParams(idParam), validate(S.controleRemarqueFiche), handle((req, res) => {
  ok(res, controles.creerFiche(req.user, id(req), req.body), META, null, 201);
}));

router.get('/rapports/:id/fichier', validateParams(idParam), handle((req, res) => {
  const { file, type, nom } = controles.fichier(req.user, id(req));
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', disposition(nom));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.sendFile(file);
}));

const avantFichier = handle((req, res, next) => { req.plafondsRapport = controles.peutDeposer(req.user, id(req)); next(); });
const recevoirFichier = fichiers.recevoir({
  maxOctets: (req) => req.plafondsRapport.octets,
  types: (req) => req.plafondsRapport.types,
  contrat: { maxOctets: PIECE_MAX_OCTETS, types: [...fichiers.IMAGES, fichiers.PDF] },
});
router.post('/passages/:id/rapports', validateParams(idParam), avantFichier, recevoirFichier, handle((req, res) => {
  ok(res, controles.deposer(req.user, id(req), req.file.buffer, fichiers.annonce(req, req.plafondsRapport.types), req.file.originalname), META, null, 201);
}));
router.post('/passages/:id/annuler', validateParams(idParam), validate(S.controleMotif), handle((req, res) => {
  ok(res, controles.annulerPassage(req.user, id(req), req.body.motif), META);
}));

router.get('/:id', validateParams(idParam), handle((req, res) => { ok(res, controles.get(req.user, id(req)), META); }));
router.post('/', validate(S.controleCreate), handle((req, res) => { ok(res, controles.create(req.user, req.body), META, null, 201); }));
router.put('/:id', validateParams(idParam), validate(S.controleUpdate), handle((req, res) => { ok(res, controles.update(req.user, id(req), req.body), META); }));
router.delete('/:id', validateParams(idParam), validate(S.controleMotif), handle((req, res) => { ok(res, controles.deactivate(req.user, id(req), req.body.motif), META); }));
router.post('/:id/passages', validateParams(idParam), validate(S.controlePassage), handle((req, res) => {
  ok(res, controles.enregistrer(req.user, id(req), req.body), META, null, 201);
}));

module.exports = router;
