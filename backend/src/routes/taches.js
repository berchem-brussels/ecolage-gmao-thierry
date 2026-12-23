/**
 * Tâches d'une demande (0.20.0, étape 16, point 1 ; CYC-03, DV-160) : fiche, modification et passage d'une tâche.
 * La liste d'une demande et la création sont sous /api/demandes/:id/taches (routes/demandes.js) ; GET /api/taches liste les
 * interventions de la personne (0.22.0). Même couche de service que le MCP.
 */
const express = require('express');
const { authMiddleware } = require('../auth');
const { validate, validateParams, validateQuery, idParam } = require('../validation');
const { ok, handle } = require('../envelope');
const S = require('../schemas');
const taches = require('../services/taches');
const photos = require('../services/photos-taches');
const signatures = require('../services/signatures-taches');
const bons = require('../services/bon-travail');
const prestations = require('../services/prestations');
const fichiers = require('../fichiers');
const { PIECE_MAX_OCTETS } = require('../config');
const { disposition } = require('./pieces');

const router = express.Router();
router.use(authMiddleware);
// 0.24.0 (étape 20, point 2 ; OUV-07) : actions faites sans réseau et envoyées plus tard (X-Action-Id, X-Fait-Le).
router.use(require('./actions-appareil').actionsAppareil);

/**
 * 0.22.0 (étape 18, point 5 bis ; OUV-04, DV-211) : photos avant et après d'une tâche. Le fichier et la suppression sont
 * sous /photos/:id (avant « /:id ») ; le dépôt arrive en formulaire multipart (champ « fichier »), le moment en paramètre
 * d'adresse (?moment=avant|apres), contrôlés avant la lecture du fichier (hors MCP, écart E-17).
 */
router.get('/photos/:id/fichier', validateParams(idParam), handle((req, res) => {
  const { file, type, nom } = photos.fichier(req.user, Number(req.params.id));
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', disposition(nom));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.sendFile(file);
}));
router.delete('/photos/:id', validateParams(idParam), handle((req, res) => {
  ok(res, photos.supprimer(req.user, Number(req.params.id)), { resource: 'taches' });
}));
router.get('/:id/photos', validateParams(idParam), handle((req, res) => {
  ok(res, photos.deTache(req.user, Number(req.params.id)), { resource: 'taches' });
}));
const avantPhoto = handle((req, res, next) => { req.plafondsPhotos = photos.peutAjouter(req.user, Number(req.params.id), req.query.moment); next(); });
const recevoirPhoto = fichiers.recevoir({
  maxOctets: (req) => req.plafondsPhotos.octets,
  types: (req) => req.plafondsPhotos.types,
  contrat: { maxOctets: PIECE_MAX_OCTETS, types: [...fichiers.IMAGES] },
});
router.post('/:id/photos', validateParams(idParam), validateQuery(S.tachePhoto), avantPhoto, recevoirPhoto, handle((req, res) => {
  const annonce = fichiers.annonce(req, req.plafondsPhotos.types);
  ok(res, photos.ajouter(req.user, Number(req.params.id), req.query.moment, req.file.buffer, annonce), { resource: 'taches' }, null, 201);
}));

/**
 * 0.25.0 (étape 21 A, point 1 ; PLA-07) : bons de travail en PDF, téléchargés (hors MCP, écart E-17) : journée d'un
 * ouvrier (avant « /:id ») et tâche. Rapports du prestataire (dépôt multipart, fichier, suppression) ; prestation et
 * envoi au prestataire (EXT-01 à EXT-03).
 */
const envoyerPdf = (res, { contenu, nom }) => {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', disposition(nom));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.send(contenu);
};
router.get('/bon-du-jour', validateQuery(S.tacheBonDuJour), handle(async (req, res) => {
  envoyerPdf(res, await bons.bonDuJour(req.user, req.query));
}));
router.get('/rapports/:id/fichier', validateParams(idParam), handle((req, res) => {
  const { file, type, nom } = prestations.fichierRapport(req.user, Number(req.params.id));
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', disposition(nom));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.sendFile(file);
}));
router.delete('/rapports/:id', validateParams(idParam), handle((req, res) => {
  ok(res, prestations.supprimerRapport(req.user, Number(req.params.id)), { resource: 'taches' });
}));
router.get('/:id/bon', validateParams(idParam), validateQuery(S.tacheBon), handle(async (req, res) => {
  envoyerPdf(res, await bons.bonTache(req.user, Number(req.params.id), req.query));
}));
router.get('/:id/prestation', validateParams(idParam), handle((req, res) => {
  ok(res, prestations.lire(req.user, Number(req.params.id)), { resource: 'taches' });
}));
router.put('/:id/prestation', validateParams(idParam), validate(S.tachePrestation), handle((req, res) => {
  ok(res, prestations.modifier(req.user, Number(req.params.id), req.body), { resource: 'taches' });
}));
const avantRapport = handle((req, res, next) => { req.plafondsRapport = prestations.peutDeposer(req.user, Number(req.params.id)); next(); });
const recevoirRapport = fichiers.recevoir({
  maxOctets: (req) => req.plafondsRapport.octets,
  types: (req) => req.plafondsRapport.types,
  contrat: { maxOctets: PIECE_MAX_OCTETS, types: [fichiers.PDF, ...fichiers.IMAGES] },
});
router.post('/:id/rapports', validateParams(idParam), avantRapport, recevoirRapport, handle((req, res) => {
  const annonce = fichiers.annonce(req, req.plafondsRapport.types);
  ok(res, prestations.deposer(req.user, Number(req.params.id), req.file.buffer, annonce, req.file.originalname), { resource: 'taches' }, null, 201);
}));
router.post('/:id/envoi-prestataire', validateParams(idParam), validate(S.tacheEnvoiPrestataire), handle(async (req, res) => {
  ok(res, await prestations.envoyer(req.user, Number(req.params.id), req.body), { resource: 'taches' }, null, 201);
}));

/** 0.22.0 (étape 18, point 1 ; OUV-01, E-55, DV-209) : interventions de la personne (jour, à venir, en retard, toutes). */
router.get('/', validateQuery(S.tacheListe), handle((req, res) => {
  const r = taches.listInterventions(req.user, req.query);
  ok(res, r.rows, { resource: 'taches', vue: r.vue, jour: r.jour }, r.pagination);
}));

/** 0.22.0 (étape 18, point 1 ; OUV-02) : fiche d'intervention, lue par l'ouvrier, le chef d'équipe ou le service. */
router.get('/:id/intervention', validateParams(idParam), handle((req, res) => {
  ok(res, taches.intervention(req.user, Number(req.params.id)), { resource: 'taches' });
}));

/** 0.22.0 (étape 18, point 2 ; OUV-03) : pause et reprise d'une tâche en cours ; correction des heures réelles. */
router.post('/:id/pause', validateParams(idParam), validate(S.tachePause), handle((req, res) => {
  ok(res, taches.pause(req.user, Number(req.params.id)), { resource: 'taches' });
}));
router.post('/:id/reprise', validateParams(idParam), validate(S.tachePause), handle((req, res) => {
  ok(res, taches.reprendre(req.user, Number(req.params.id)), { resource: 'taches' });
}));
router.put('/:id/heures', validateParams(idParam), validate(S.tacheHeures), handle((req, res) => {
  ok(res, taches.corrigerHeures(req.user, Number(req.params.id), req.body), { resource: 'taches' });
}));

/** 0.23.0 (étape 19, point 2 ; OUV-05) : mise en attente motivée d'une tâche et reprise ; la demande suit (règle 19). */
router.post('/:id/attente', validateParams(idParam), validate(S.tacheAttente), handle((req, res) => {
  ok(res, taches.mettreEnAttente(req.user, Number(req.params.id), req.body), { resource: 'taches' });
}));
router.post('/:id/fin-attente', validateParams(idParam), validate(S.tachePause), handle((req, res) => {
  ok(res, taches.reprendreApresAttente(req.user, Number(req.params.id)), { resource: 'taches' });
}));

/** 0.23.0 (étape 19, point 3 ; OUV-08) : demande signalée sur place depuis une intervention (règle 20). */
router.post('/:id/demande', validateParams(idParam), validate(S.tacheSignalement), handle((req, res) => {
  ok(res, taches.signaler(req.user, Number(req.params.id), req.body), { resource: 'taches' }, null, 201);
}));

/** 0.23.0 (étape 19, point 1 ; OUV-04, CLO-01) : compte rendu de la tâche, par l'intervenant ou le service ; jamais au demandeur. */
// 0.36.0 (étapes 28 et 29, point 5 ; PRE-04) : liste de contrôle d'une tâche préventive, fiche corrective d'un point.
router.get('/:id/controles', validateParams(idParam), handle((req, res) => {
  ok(res, require('../services/controles-taches').lire(req.user, Number(req.params.id)), { resource: 'taches' });
}));
router.put('/:id/controles', validateParams(idParam), validate(S.tacheControles), handle((req, res) => {
  ok(res, require('../services/controles-taches').repondre(req.user, Number(req.params.id), req.body), { resource: 'taches' });
}));
router.post('/:id/controles/:ordre/corrective', validateParams(S.tacheControleParams), validate(S.tacheCorrective), handle((req, res) => {
  ok(res, require('../services/controles-taches').corrective(req.user, Number(req.params.id), Number(req.params.ordre)), { resource: 'taches' }, null, 201);
}));

router.put('/:id/compte-rendu', validateParams(idParam), validate(S.tacheCompteRendu), handle((req, res) => {
  ok(res, taches.compteRendu(req.user, Number(req.params.id), req.body), { resource: 'taches' });
}));

/**
 * 0.23.0 (étape 19, point 4 ; OUV-09) : signature du responsable du local, dessinée sur l'écran (image PNG en JSON) ;
 * fichier lu par le service technique et l'intervenant, jamais par le demandeur (hors MCP, écart E-17).
 */
router.post('/:id/signature', validateParams(idParam), validate(S.tacheSignature), handle((req, res) => {
  ok(res, signatures.signer(req.user, Number(req.params.id), req.body), { resource: 'taches' });
}));
router.get('/:id/signature/fichier', validateParams(idParam), handle((req, res) => {
  const { file, type, nom } = signatures.fichier(req.user, Number(req.params.id));
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Disposition', disposition(nom));
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
  res.sendFile(file);
}));

router.get('/:id', validateParams(idParam), handle((req, res) => {
  ok(res, taches.get(req.user, Number(req.params.id)), { resource: 'taches' });
}));

router.put('/:id', validateParams(idParam), validate(S.tacheUpdate), handle((req, res) => {
  ok(res, taches.update(req.user, Number(req.params.id), req.body), { resource: 'taches' });
}));

/** Passage d'une tâche (à faire, en cours, terminée, annulée avec motif) ; peut faire passer la demande (règle 5). */
router.post('/:id/etat', validateParams(idParam), validate(S.tacheEtat), handle((req, res) => {
  ok(res, taches.passer(req.user, Number(req.params.id), req.body), { resource: 'taches' });
}));

/** Affectation à une équipe ou à des ouvriers, date et heure (PLA-01, DV-161) ; peut faire passer la demande « Planifiée ». */
router.put('/:id/affectation', validateParams(idParam), validate(S.tacheAffectation), handle((req, res) => {
  ok(res, taches.affecter(req.user, Number(req.params.id), req.body), { resource: 'taches' });
}));

/** Suggestion d'affectation (PLA-02, DV-162) : ouvriers triés par corps de métier, disponibilité et charge ; rien n'est écrit. */
router.get('/:id/suggestions', validateParams(idParam), validateQuery(S.tacheSuggestions), handle((req, res) => {
  ok(res, taches.suggestions(req.user, Number(req.params.id), req.query), { resource: 'taches' });
}));

module.exports = router;
