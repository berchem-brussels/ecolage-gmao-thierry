/**
 * 0.34.0 (« Voir comme », point 1 ; DV-236) : un rôle voit l'écran d'une personne du rôle juste en dessous, en lecture seule.
 *   1. Hiérarchie lue dans config/roles.json (« voit_comme ») : Responsable → Gestionnaire technique → Chef d'équipe →
 *      Ouvrier. Un rôle sans « voit_comme » ne voit l'écran de personne.
 *   2. Personnes proposées : comptes actifs qui ont, dans l'entité active de l'acteur, le rôle juste en dessous d'un de ses
 *      rôles ; jamais l'acteur lui-même. Le rôle qui dirige une équipe (« equipes:diriger », chef d'équipe) ne voit que les
 *      ouvriers des équipes actives dont il est le chef.
 *   3. Pendant la vue, la session porte la personne vue, le rôle vu et le début (migration 032_voir_comme). Le contrôle
 *      d'accès (auth.js) donne à la requête l'identité de la personne vue et ce seul rôle, sans « demandeur » ni rôle
 *      d'instance (minimisation) ; toute écriture est refusée (403 VUE_LECTURE_SEULE), sauf la fin de la vue et la
 *      déconnexion ; la couche d'accès aux données refuse aussi toute écriture en base (lecture-seule.js).
 *   4. La vue est abandonnée d'office dès qu'elle n'est plus permise (personne vue désactivée ou sans ce rôle, acteur sans
 *      le rôle du dessus, ouvrier sorti des équipes du chef, entité désactivée).
 *   5. Journal au nom de l'acteur réel : début, fin, abandon, consultations (chemin sans paramètres, une fois par minute
 *      et par chemin) ; des identifiants seulement.
 *   6. Hors MCP (écart E-17) : la vue sert l'écran de l'application ; un client MCP lit déjà avec ses propres droits.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { ROLES, VOIT_COMME, rolesWith } = require('../roles');

/** Rôles actifs d'une personne dans une entité active (même règle que auth.rolesIn, sans dépendance circulaire). */
const rolesActifs = (userId, entiteId) => (entiteId ? getDb().prepare(`SELECT ur.role FROM user_roles ur JOIN entites e ON e.id = ur.entite_id
  WHERE ur.user_id = ? AND ur.entite_id = ? AND ur.is_active = 1 AND e.is_active = 1 ORDER BY ur.role`).all(userId, entiteId).map((r) => r.role) : []);

/** Vrai si l'un des rôles voit l'écran d'un rôle en dessous. */
const peutVoir = (roles) => roles.some((r) => VOIT_COMME[r]);

/** Personnes dont l'acteur peut voir l'écran dans l'entité : [{ user_id, prenom, nom, role }], triées par nom. */
function cibles(acteurId, entiteId, roles) {
  const db = getDb();
  const dirige = rolesWith('equipes:diriger');
  const vu = new Map();
  for (const r of roles) {
    const bas = VOIT_COMME[r];
    if (!bas) continue;
    const lignes = dirige.includes(r)
      ? db.prepare(`SELECT DISTINCT u.id AS user_id, u.first_name AS prenom, u.last_name AS nom FROM users u
          JOIN user_roles ur ON ur.user_id = u.id AND ur.entite_id = ? AND ur.role = ? AND ur.is_active = 1
          JOIN equipe_membres m ON m.user_id = u.id JOIN equipes q ON q.id = m.equipe_id
          WHERE u.is_active = 1 AND u.id <> ? AND q.entite_id = ? AND q.is_active = 1 AND q.chef_id = ?`).all(entiteId, bas, acteurId, entiteId, acteurId)
      : db.prepare(`SELECT DISTINCT u.id AS user_id, u.first_name AS prenom, u.last_name AS nom FROM users u
          JOIN user_roles ur ON ur.user_id = u.id AND ur.entite_id = ? AND ur.role = ? AND ur.is_active = 1
          WHERE u.is_active = 1 AND u.id <> ?`).all(entiteId, bas, acteurId);
    for (const l of lignes) vu.set(`${l.user_id}:${bas}`, { ...l, role: bas });
  }
  return [...vu.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || a.prenom.localeCompare(b.prenom, 'fr') || a.role.localeCompare(b.role));
}

/** Règle 4 : la vue de cette personne dans ce rôle est-elle (encore) permise à l'acteur ? */
const permise = (acteurId, entiteId, cibleId, role) => !!entiteId
  && cibles(acteurId, entiteId, rolesActifs(acteurId, entiteId)).some((c) => c.user_id === cibleId && c.role === role);

const libelle = (code) => {
  const r = ROLES.find((x) => x.code === code);
  return { label_fr: r ? r.label_fr : code, label_nl: r ? r.label_nl : code };
};

/** Liste des personnes proposées dans « Voir comme… ». */
function personnes(user) {
  if (user.vue) throw new AppError(409, 'VUE_EN_COURS');
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!peutVoir(user.roles)) throw new AppError(403, 'FORBIDDEN');
  return cibles(user.id, user.entiteId, user.roles).map((c) => ({ ...c, ...libelle(c.role) }));
}

/**
 * Début d'une vue : la session de l'acteur porte la personne et le rôle vus. 0.35.0 (R1, DV-238) : chaque ligne du journal
 * d'une vue porte « personne_vue » dans son détail, nommée par le journal ; « entity_id » reste la personne vue.
 */
function debut(user, body, channel = 'api') {
  if (user.vue) throw new AppError(409, 'VUE_EN_COURS');
  if (!user.entiteId) throw new AppError(403, 'NO_ENTITE');
  if (!peutVoir(user.roles)) throw new AppError(403, 'FORBIDDEN');
  if (!permise(user.id, user.entiteId, body.user_id, body.role)) throw new AppError(403, 'VUE_INTERDITE');
  getDb().prepare("UPDATE sessions SET vue_user_id = ?, vue_role = ?, vue_debut = datetime('now') WHERE id = ?").run(body.user_id, body.role, user.sid);
  logAudit(user.id, 'vue.debut', 'user', body.user_id, { role: body.role, personne_vue: body.user_id }, channel, user.entiteId);
  return { user_id: body.user_id, role: body.role };
}

/** Durée de la vue en secondes, depuis le début gardé sur la session. */
function duree(debutVue) {
  const r = getDb().prepare("SELECT CAST(strftime('%s', 'now') AS INTEGER) - CAST(strftime('%s', ?) AS INTEGER) AS s").get(debutVue);
  return r && Number.isFinite(r.s) ? Math.max(0, r.s) : null;
}

/** Retire la vue de la session (écriture permise pendant la vue, lecture-seule.js). */
const retirer = (sid) => getDb().prepare('UPDATE sessions SET vue_user_id = NULL, vue_role = NULL, vue_debut = NULL WHERE id = ?').run(sid);

/** Fin de la vue : l'acteur retrouve son écran. Sans vue en cours, rien ne change (idempotent). */
function fin(user, channel = 'api') {
  if (!user.vue) return { vue: null };
  retirer(user.sid);
  logAudit(user.vue.acteurId, 'vue.fin', 'user', user.vue.userId, { role: user.vue.role, personne_vue: user.vue.userId, duree_s: duree(user.vue.debut) }, channel, user.entiteId);
  return { vue: null };
}

/** Règle 4 : vue abandonnée d'office (appelé par le contrôle d'accès). */
function abandonner(sid, acteurId, entiteId, cibleId, role) {
  retirer(sid);
  logAudit(acteurId, 'vue.abandon', 'user', cibleId, { role, personne_vue: cibleId }, 'api', entiteId);
}

// Règle 5 : une consultation par minute et par chemin au plus, par session.
const DERNIERES = new Map();
function consultation(req) {
  const chemin = String(req.originalUrl || '').split('?')[0];
  if (!chemin.startsWith('/api/') || chemin === '/api/auth/me') return;
  const cle = `${req.user.sid}|${chemin}`;
  const maintenant = Date.now();
  if (DERNIERES.has(cle) && maintenant - DERNIERES.get(cle) < 60 * 1000) return;
  if (DERNIERES.size > 5000) DERNIERES.clear();
  DERNIERES.set(cle, maintenant);
  logAudit(req.user.vue.acteurId, 'vue.consultation', 'user', req.user.vue.userId, { role: req.user.vue.role, personne_vue: req.user.vue.userId, chemin }, 'api', req.user.entiteId);
}

module.exports = { VOIT_COMME, peutVoir, cibles, permise, personnes, debut, fin, abandonner, consultation, libelle, duree };
