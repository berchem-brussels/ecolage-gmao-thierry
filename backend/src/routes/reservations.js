/**
 * Réservations de salles (SAL-03 à SAL-06, SAL-12, SAL-13 ; 0.27.0, étape 23, point 2) : routes REST appelant la couche
 * de service (services/reservations.js), chacune avec son outil MCP sauf l'export (E-17, comme les autres exports).
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateQuery, validateParams, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const reservations = require('../services/reservations');
const exports_ = require('../services/exports');

const router = express.Router();
router.use(authMiddleware);

router.get('/', validateQuery(S.reservationList), handle((req, res) => {
  const { rows, pagination } = reservations.list(req.user, req.query);
  ok(res, rows, { resource: 'reservations' }, pagination);
}));

// Export Excel ou CSV de la liste affichée (IMP-03) : mêmes droits et mêmes filtres.
router.get('/export', validateQuery(S.reservationExport), handle(async (req, res) => {
  const { format, ...filtres } = req.query;
  exports_.envoyer(res, await exports_.produire(req.user, { liste: 'reservations', format, lang: req.user.lang,
    lire: (limit) => reservations.list(req.user, { ...filtres, limit, offset: 0 }) }));
}));

// Séries (SAL-04) : aperçu des dates et de leurs motifs de refus, puis enregistrement des dates retenues.
router.post('/serie/apercu', validate(S.reservationSerie), handle((req, res) => {
  ok(res, reservations.apercuSerie(req.user, req.body), { resource: 'reservations' });
}));

router.post('/serie', validate(S.reservationSerie), handle((req, res) => {
  ok(res, reservations.creerSerie(req.user, req.body), { resource: 'reservations' }, null, 201);
}));

// 0.29.0 (étape 24, point 2 ; SAL-08) : « Ajouter à mon agenda » : fichier .ics de la réservation (E-17 : même contenu
// que get_reservation par le MCP).
router.get('/:id/ical', validateParams(idParam), handle((req, res) => {
  const r = reservations.get(req.user, Number(req.params.id));
  const f = require('../services/invitations-salles').fichier(r, req.user.lang === 'nl' ? 'nl' : 'fr');
  res.set('Content-Disposition', `attachment; filename="${f.nom.replace(/[^A-Za-z0-9._-]/g, '_')}"`);
  res.type('text/calendar; charset=utf-8').send(f.texte);
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, reservations.get(req.user, Number(req.params.id)), { resource: 'reservations' });
}));

router.post('/', validate(S.reservationCreate), handle((req, res) => {
  ok(res, reservations.create(req.user, req.body), { resource: 'reservations' }, null, 201);
}));

router.post('/:id/confirmer', validateParams(idParam), validate(S.reservationConfirmation), handle((req, res) => {
  ok(res, reservations.confirmer(req.user, Number(req.params.id), 'api', new Date(), { serie: req.body.serie === 1 }), { resource: 'reservations' });
}));

router.post('/:id/refuser', validateParams(idParam), validate(S.reservationRefus), handle((req, res) => {
  ok(res, reservations.refuser(req.user, Number(req.params.id), req.body.motif), { resource: 'reservations' });
}));

router.post('/:id/annuler', validateParams(idParam), validate(S.reservationAnnulation), handle((req, res) => {
  ok(res, reservations.annuler(req.user, Number(req.params.id), req.body.motif, 'api', new Date(), { serie: req.body.serie === 1 }), { resource: 'reservations' });
}));

module.exports = router;
