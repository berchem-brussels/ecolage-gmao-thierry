/**
 * Construction de l'application Express, séparée du démarrage pour que les tests l'utilisent telle quelle.
 * Ordre : proxy, en-têtes, limites, routes libres, routes protégées, MCP, contrat, erreurs (standard v3.2, sections 6 et 10).
 */
const express = require('express');
const rateLimit = require('express-rate-limit');
const { authMiddleware } = require('./auth');
const { ok, fail, AppError } = require('./envelope');
const { TEST_MODE, VERSION } = require('./config');

function buildApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((req, res, next) => {
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    // 0.22.0 (point 6 ; OUV-12, RGPD-06) : aucune géolocalisation, même demandée par un script.
    res.setHeader('Permissions-Policy', 'geolocation=()');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // Tickets : capture jointe en data URL (2 Mo au plus avant encodage), seule exception au plafond de 256 ko (gabarit 1.3.0).
  app.use('/api/tickets', express.json({ limit: '4mb' }));
  // 0.38.0 (étape 32 ; IMP-01) : lignes d'un import (2 000 au plus), lues dans le fichier par l'application puis renvoyées rangées.
  app.use('/api/imports', express.json({ limit: '4mb' }));
  app.use(express.json({ limit: '256kb' }));

  const limiter = (limit) => rateLimit({
    windowMs: 60 * 1000, limit: TEST_MODE ? 100000 : limit, standardHeaders: true, legacyHeaders: false,
    handler: (req, res) => fail(res, req, 429, 'TOO_MANY'),
  });
  const reads = limiter(3000);
  const writes = limiter(120);
  app.use('/api/', (req, res, next) => (req.method === 'GET' ? reads : writes)(req, res, next));

  const publicRouter = require('./routes/public');
  app.use('/api', publicRouter);
  app.use('/api', require('./routes/sso'));
  // 0.17.0 (étape 13, point 2) : courriel, réglages et journal des envois.
  app.use('/api', require('./routes/courriels'));
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/entites', require('./routes/entites'));
  app.use('/api/roles', require('./routes/roles'));
  app.use('/api/roles-utilisateurs', require('./routes/roles-utilisateurs'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/listes-valeurs', require('./routes/listes-valeurs'));
  // 0.15.0 (point 4, GES-09) : modèles de réponse au demandeur.
  app.use('/api/modeles-reponse', require('./routes/modeles-reponse'));
  // 0.26.0 (étape 21 B, point 1 ; DEM-14) : modèles de demandes fréquentes.
  app.use('/api/modeles-demande', require('./routes/modeles-demande'));
  app.use('/api/services', require('./routes/services'));
  app.use('/api/equipes', require('./routes/equipes'));
  app.use('/api/ouvriers', require('./routes/ouvriers'));
  app.use('/api/indisponibilites', require('./routes/indisponibilites'));
  app.use('/api/planning', require('./routes/planning'));
  app.use('/api/prestataires', require('./routes/prestataires'));
  // 0.27.0 (étape 22, point 1 ; SAL-01, SAL-02) : salles réservables.
  app.use('/api/salles', require('./routes/salles'));
  // 0.27.0 (étape 23, point 2 ; SAL-03 à 06, 12, 13) : réservations de salles.
  app.use('/api/reservations', require('./routes/reservations'));
  // 0.30.0 (étape 25 ; MAT-01 à 03, 08, 09) : matériel prêtable et prêts.
  app.use('/api/materiel', require('./routes/materiel'));
  app.use('/api/prets', require('./routes/prets'));
  // 0.25.0 (étape 21 A, point 2 ; PLA-09) : gardes de l'entité.
  app.use('/api/gardes', require('./routes/gardes'));
  app.use('/api/lieux', require('./routes/lieux'));
  // 0.35.0 (étape 27 A, point 1 ; REF-05) : équipements en arbre.
  app.use('/api/equipements', require('./routes/equipements'));
  app.use('/api/qr', require('./routes/qr')); // 0.38.0 (étape 32, point 3 ; DEM-13, OUV-11)
  app.use('/api/imports', require('./routes/imports')); // 0.38.0 (étape 32 ; IMP-01)
  app.use('/api/categories', require('./routes/categories'));
  app.use('/api/questions-categorie', require('./routes/questions-categorie'));
  app.use('/api/priorites', require('./routes/priorites'));
  app.use('/api/horaires', require('./routes/horaires'));
  app.use('/api/jours-non-ouvres', require('./routes/jours-non-ouvres'));
  app.use('/api/jours-feries', require('./routes/jours-feries'));
  app.use('/api/echeances', require('./routes/echeances'));
  app.use('/api/demandes', require('./routes/demandes'));
  app.use('/api/taches', require('./routes/taches'));
  // 0.22.0 (étape 18, point 7 ; AID-01) : documents de référence de l'aide.
  app.use('/api/documents', require('./routes/documents'));
  // 0.35.0 (étape 27, point 4 ; PAT-03) : documents versionnés d'un bâtiment ou d'un équipement.
  app.use('/api/documents-patrimoine', require('./routes/documents-patrimoine'));
  // Point 6 (PAT-07) : plan pluriannuel d'entretien par bâtiment.
  app.use('/api/plan-pluriannuel', require('./routes/plan-pluriannuel'));
  // 0.36.0 (étapes 28 et 29, PRE-01 à PRE-06) : plans préventifs.
  app.use('/api/plans-preventifs', require('./routes/plans-preventifs'));
  app.use('/api/controles', require('./routes/controles')); // 0.37.0 (étape 30, point 2)
  app.use('/api/compteurs', require('./routes/compteurs')); // 0.37.0 (étape 31, point 4)
  app.use('/api/types-controle', require('./routes/types-controle')); // 0.37.0 (étape 30)
  app.use('/api/etats-demande', require('./routes/etats-demande'));
  app.use('/api/pieces', require('./routes/pieces'));
  app.use('/api/vues-demandes', require('./routes/vues-demandes'));
  app.use('/api/notifications', require('./routes/notifications'));
  app.use('/api/modeles-courriel', require('./routes/modeles-courriel'));
  app.use('/api/parametres', require('./routes/parametres'));
  app.use('/api/modules', require('./routes/modules'));
  app.use('/api/parametres-entite', require('./routes/parametres-entite'));
  app.use('/api/audit', require('./routes/audit'));
  app.use('/api/notes-version', require('./routes/notes-version'));
  app.use('/api/tickets', require('./routes/tickets'));
  app.use('/api/faq', require('./routes/faq'));

  const { handleRpc } = require('./mcp');
  const mcpLimiter = rateLimit({
    windowMs: 60 * 1000, limit: Number(process.env.MCP_RATE_MAX || 60), standardHeaders: true, legacyHeaders: false,
    keyGenerator: (req) => `u${req.user.id}`, handler: (req, res) => fail(res, req, 429, 'TOO_MANY'),
  });
  app.post('/api/mcp', authMiddleware, mcpLimiter, async (req, res) => {
    const out = await handleRpc(req.body || {}, { user: req.user, version: VERSION });
    if (out === null) return res.status(202).end();
    res.json(out);
  });

  const { buildOpenApi } = require('./openapi');
  app.get('/api/openapi.json', authMiddleware, (req, res) => res.json(buildOpenApi(app, VERSION, publicRouter.PUBLIC_ROUTES)));

  app.use('/api', (req, res) => fail(res, req, 404, 'NOT_FOUND'));

  // Gestionnaire d'erreurs unique : code et libellé traduit, détail au journal seulement.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof AppError) return fail(res, req, err.status, err.code, err.details, err.texte);
    if (err && err.type === 'entity.parse.failed') return fail(res, req, 400, 'BAD_JSON');
    if (err && err.type === 'entity.too.large') return fail(res, req, 413, 'PAYLOAD_TOO_LARGE');
    if (err && /FOREIGN KEY constraint failed/i.test(String(err.message))) return fail(res, req, 409, 'REFERENCE_INVALID');
    console.error('[ERREUR]', err && err.stack ? err.stack : err);
    fail(res, req, 500, 'INTERNAL');
  });

  return app;
}

module.exports = { buildApp, ok };
