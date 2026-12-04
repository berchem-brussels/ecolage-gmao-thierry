/**
 * Paramètres de l'instance (ADM-01), réservés à l'administrateur ; la couche de service porte le contrôle.
 * Le catalogue est fermé (config/parametres-instance.json) : ni création ni suppression d'une clé.
 * PUT règle une valeur ; DELETE rend le défaut livré (annulation de la valeur de l'instance, standard v3.2 section 7.3).
 * 0.24.0 : icône de l'application (dépôt d'une taille, retour à l'icône livrée).
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateQuery, validateParams } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const parametres = require('../services/parametres');
const icone = require('../services/icone');
const fichiers = require('../fichiers');

const router = express.Router();
router.use(authMiddleware);

/**
 * Icône de l'application (0.24.0, ERG-10) : une taille par dépôt (180, 192 ou 512 pixels, PNG carré), champ `fichier`.
 * Déclarées avant /:cle, qui prendrait sinon « icone » pour une clé. Le dépôt reçoit un fichier : hors MCP (E-17) ;
 * le retour à l'icône livrée a son outil (reset_icone). L'icône se lit sans session par GET /api/icone/:taille.
 */
const avantIcone = handle((req, res, next) => { icone.avantDepot(req.user, req.params.taille); next(); });
const recevoirIcone = fichiers.recevoir({ maxOctets: icone.ICONE_MAX_OCTETS, types: ['image/png'] });

router.post('/icone/:taille', avantIcone, recevoirIcone, handle((req, res) => {
  ok(res, icone.deposer(req.user, req.params.taille, req.file.buffer, fichiers.annonce(req, ['image/png'])), { resource: 'parametres' });
}));

router.delete('/icone', handle((req, res) => {
  ok(res, icone.retirer(req.user), { resource: 'parametres' });
}));

router.get('/', validateQuery(S.parametreList), handle((req, res) => {
  const { rows, pagination } = parametres.list(req.user, req.query);
  ok(res, rows, { resource: 'parametres' }, pagination);
}));

router.get('/:cle', validateParams(S.parametreParams), handle((req, res) => {
  ok(res, parametres.get(req.user, req.params.cle), { resource: 'parametres' });
}));

router.put('/:cle', validateParams(S.parametreParams), validate(S.parametreUpdate), handle((req, res) => {
  ok(res, parametres.update(req.user, req.params.cle, req.body.valeur), { resource: 'parametres' });
}));

router.delete('/:cle', validateParams(S.parametreParams), validate(S.parametreReset), handle((req, res) => {
  ok(res, parametres.reset(req.user, req.params.cle), { resource: 'parametres' });
}));

module.exports = router;
