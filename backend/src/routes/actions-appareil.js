/**
 * Actions faites sans réseau et envoyées plus tard par le téléphone (0.24.0, étape 20, point 2 ; cahier des charges OUV-07).
 *
 * Deux en-têtes, admis seulement sur les écritures des tâches (POST et PUT de /api/taches) :
 * - X-Action-Id : identifiant aléatoire (UUID) que le téléphone donne à chaque action. Le serveur garde la réponse rendue
 *   (table actions_appareil, une ligne par personne et par identifiant) : une action qui revient (réponse perdue en route,
 *   réseau coupé au mauvais moment) reçoit la même réponse sans être refaite (en-tête X-Action-Rejouee: 1). Une action
 *   encore en cours répond 409 ACTION_EN_COURS ; une erreur du serveur (5xx) n'est pas gardée et peut être renvoyée.
 * - X-Fait-Le : heure du geste (ISO 8601), posée pour la requête par horloge.js. Admise dans une fenêtre : 72 heures en
 *   arrière au plus (week-end compris), 2 minutes en avant au plus (horloge du téléphone un peu en avance) ; hors fenêtre,
 *   400 FAIT_LE. Les services refusent un geste antérieur au début de la tâche ou de sa pause (409 GESTE_AVANT).
 *
 * Sans ces en-têtes, rien ne change : l'écran avec réseau et le MCP passent comme avant.
 * Les réponses gardées sont effacées après 7 jours (à chaque action nouvelle) : elles ne servent qu'à la reprise d'un
 * envoi et contiennent la tâche telle que rendue à l'intervenant.
 */
const { getDb } = require('../database');
const { AppError, handle } = require('../envelope');
const horloge = require('../horloge');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ARRIERE_MS = 72 * 3600 * 1000;
const AVANT_MS = 2 * 60 * 1000;
const GARDE_JOURS = 7;

/** Heure du geste lue et contrôlée ; null sans en-tête. */
function lireFaitLe(valeur, maintenant = Date.now()) {
  if (valeur === undefined || valeur === null || valeur === '') return null;
  const d = new Date(String(valeur));
  if (!/^\d{4}-\d{2}-\d{2}T/.test(String(valeur)) || Number.isNaN(d.getTime())) {
    throw new AppError(400, 'FAIT_LE', null, { fr: 'Heure du geste illisible.', nl: 'Tijdstip van de handeling onleesbaar.' });
  }
  if (d.getTime() > maintenant + AVANT_MS) {
    throw new AppError(400, 'FAIT_LE', null, { fr: "Heure du geste dans le futur : vérifiez l'heure du téléphone.", nl: 'Tijdstip van de handeling in de toekomst: controleer het uur van de telefoon.' });
  }
  if (d.getTime() < maintenant - ARRIERE_MS) {
    throw new AppError(400, 'FAIT_LE', null, { fr: 'Action faite il y a plus de 72 heures : elle ne peut plus être enregistrée. Prévenez le service technique.', nl: 'Handeling van meer dan 72 uur geleden: ze kan niet meer worden opgeslagen. Verwittig de technische dienst.' });
  }
  return d;
}

const actionsAppareil = handle((req, res, next) => {
  const cle = req.get('X-Action-Id');
  const fait = req.get('X-Fait-Le');
  if (cle === undefined && fait === undefined) return next();
  if (!['POST', 'PUT'].includes(req.method)) throw new AppError(400, 'VALIDATION');
  if (cle !== undefined && !UUID.test(cle)) throw new AppError(400, 'VALIDATION', null, { fr: "Identifiant d'action illisible.", nl: 'Actie-identificatie onleesbaar.' });
  const faitLe = lireFaitLe(fait);
  const suite = () => horloge.avec(faitLe, next);
  if (cle === undefined) return suite();

  const db = getDb();
  const deja = db.prepare('SELECT id, statut, reponse_json FROM actions_appareil WHERE user_id = ? AND cle = ?').get(req.user.id, cle);
  if (deja && deja.statut !== null) {
    res.set('X-Action-Rejouee', '1');
    return res.status(deja.statut).json(JSON.parse(deja.reponse_json));
  }
  if (deja) throw new AppError(409, 'ACTION_EN_COURS');
  db.prepare("DELETE FROM actions_appareil WHERE created_at < datetime('now', ?)").run(`-${GARDE_JOURS} days`);
  const ligne = db.prepare('INSERT INTO actions_appareil (user_id, cle, route, fait_le) VALUES (?, ?, ?, ?)')
    .run(req.user.id, cle, `${req.method} ${req.baseUrl}${req.route ? req.route.path : req.path}`.slice(0, 200), faitLe ? faitLe.toISOString() : null).lastInsertRowid;
  const json = res.json.bind(res);
  res.json = (corps) => {
    if (res.statusCode >= 500) db.prepare('DELETE FROM actions_appareil WHERE id = ?').run(ligne);
    else db.prepare('UPDATE actions_appareil SET statut = ?, reponse_json = ? WHERE id = ?').run(res.statusCode, JSON.stringify(corps), ligne);
    return json(corps);
  };
  return suite();
});

module.exports = { actionsAppareil, lireFaitLe, ARRIERE_MS, AVANT_MS };
