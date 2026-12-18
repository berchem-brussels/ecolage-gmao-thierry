/**
 * Profil de la personne connectée et choix de l'entité active (cahier des charges ROL-03).
 * Le profil donne les entités où la personne a au moins un rôle actif, avec ses rôles dans chacune ;
 * les listes et les écrans ne montrent que les données de l'entité active.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { rolesIn, setActiveEntite } = require('../auth');
const notes = require('./notes-version');
const demandes = require('./demandes');
const parametresEntite = require('./parametres-entite');
const tickets = require('./tickets');
const vue = require('./vue');
const batiments = require('./batiments');

const PROFILE = 'id, email, first_name, last_name, user_role, entite_id, preferred_lang, ui_mode, theme, ui_menu_view, must_change_password, lieu_habituel_id, telephone';

function entitesOf(userId) {
  const db = getDb();
  return db.prepare(`SELECT DISTINCT e.id, e.code, e.nom_fr, e.nom_nl FROM entites e JOIN user_roles ur ON ur.entite_id = e.id
    WHERE ur.user_id = ? AND ur.is_active = 1 AND e.is_active = 1 ORDER BY e.code`).all(userId)
    .map((e) => ({ ...e, roles: rolesIn(userId, e.id) }));
}

function profil(user) {
  if (user.vue) return profilVue(user);
  const db = getDb();
  const p = db.prepare(`SELECT ${PROFILE} FROM users WHERE id = ?`).get(user.id);
  const s = db.prepare('SELECT entite_id FROM sessions WHERE id = ?').get(user.sid);
  const entites = entitesOf(user.id);
  const active = s && entites.some((e) => e.id === s.entite_id) ? s.entite_id : null;
  // Nouveautés non lues depuis la dernière mise à jour, filtrées selon le rôle d'instance et les rôles de l'entité active.
  const nouveautes = notes.aLire({ id: user.id, role: p.user_role, roles: active ? rolesIn(user.id, active) : [] });
  // Lieu proposé d'office dans le formulaire de demande, pour l'entité active (REF-04, DV-42).
  const lieu_propose = active ? demandes.lieuPropose({ id: user.id, entiteId: active }) : null;
  // Derniers lieux des demandes de la personne dans l'entité active, en raccourcis du choix d'un lieu (0.7.5, DV-74).
  const lieux_recents = active ? demandes.lieuxRecents({ id: user.id, entiteId: active }) : [];
  // Numéro à appeler en cas de danger (DEM-06, 0.7.0) : téléphone d'urgence de l'entité active, sinon celui du service.
  const telephone_urgence = active ? (parametresEntite.valeur(active, 'urgence.telephone') || parametresEntite.valeur(active, 'contact.telephone') || null) : null;
  // Mentions d'information et contact du DPO de l'entité active (RGPD-10, 0.7.0) : formulaire, aide et MCP.
  const protection_donnees = active ? parametresEntite.protectionDonnees(active) : null;
  // Files de tickets que la personne traite dans l'entité active (R6, 0.12.0) : l'écran Tickets ne demande les compteurs
  // qu'à qui traite au moins une file, au lieu d'essuyer un refus joint ensuite comme « dernière erreur » à ses tickets.
  const files_tickets = tickets.handlerQueues({ id: user.id, role: p.user_role, entiteId: active, roles: active ? rolesIn(user.id, active) : [] });
  // 0.34.0 (« Voir comme ») : vrai si l'un des rôles de l'entité active voit l'écran d'un rôle en dessous.
  const voir_comme = active ? vue.peutVoir(rolesIn(user.id, active)) : false;
  // 0.35.0 (étape 27, point 3 ; SUI-10) : bâtiments dont la personne est responsable dans l'entité active (menu « Mon bâtiment »).
  const batiments_responsable = batiments.nombreResponsable(user.id, active);
  return { ...p, entites, entite_active_id: active, nouveautes, lieu_propose, lieux_recents, telephone_urgence, protection_donnees, files_tickets, voir_comme, batiments_responsable, vue: null };
}

/**
 * 0.34.0 (« Voir comme », point 1 ; DV-236) : profil rendu pendant une vue. Identité et données de la personne vue,
 * avec son seul rôle vu dans l'entité active ; préférences d'affichage de l'acteur (il lit dans sa langue, son thème) ;
 * ni nouveautés, ni changement de mot de passe imposé, ni téléphone de la personne (minimisation) ; « vue » dit qui
 * regarde, qui est vu et dans quel rôle.
 */
function profilVue(user) {
  const db = getDb();
  const p = db.prepare(`SELECT ${PROFILE} FROM users WHERE id = ?`).get(user.id);
  const a = db.prepare('SELECT id, first_name, last_name, preferred_lang, ui_mode, theme, ui_menu_view FROM users WHERE id = ?').get(user.vue.acteurId);
  const e = db.prepare('SELECT id, code, nom_fr, nom_nl FROM entites WHERE id = ?').get(user.entiteId);
  const entiteId = user.entiteId;
  const roles = [user.vue.role];
  return {
    ...p,
    preferred_lang: a.preferred_lang, ui_mode: a.ui_mode, theme: a.theme, ui_menu_view: a.ui_menu_view, must_change_password: 0, telephone: null,
    entites: [{ ...e, roles }], entite_active_id: entiteId, nouveautes: [],
    lieu_propose: demandes.lieuPropose({ id: user.id, entiteId }),
    lieux_recents: demandes.lieuxRecents({ id: user.id, entiteId }),
    telephone_urgence: parametresEntite.valeur(entiteId, 'urgence.telephone') || parametresEntite.valeur(entiteId, 'contact.telephone') || null,
    protection_donnees: parametresEntite.protectionDonnees(entiteId),
    files_tickets: tickets.handlerQueues({ id: user.id, role: 'agent', entiteId, roles }),
    voir_comme: false,
    batiments_responsable: batiments.nombreResponsable(p.id, entiteId),
    vue: {
      acteur: { id: a.id, prenom: a.first_name, nom: a.last_name },
      personne: { id: p.id, prenom: p.first_name, nom: p.last_name },
      role: user.vue.role, ...vue.libelle(user.vue.role), debut: user.vue.debut,
    },
  };
}

function choisirEntite(user, entiteId, channel = 'api') {
  if (user.vue) throw new AppError(403, 'VUE_LECTURE_SEULE');
  if (!setActiveEntite(user, entiteId)) throw new AppError(403, 'FORBIDDEN');
  logAudit(user.id, 'session.entite', 'entite', entiteId, null, channel, entiteId);
  return profil(user);
}

/** Nouveautés lues : la version installée devient la dernière lue ; rend le profil, sans nouveautés à lire. */
function nouveautesLues(user, channel = 'api') {
  notes.marquerLues(user, channel);
  return profil(user);
}

/** Lieu de travail habituel choisi par la personne ; rend le profil. */
function lieuHabituel(user, lieuId, channel = 'api') {
  demandes.choisirLieuHabituel(user, lieuId, channel);
  return profil(user);
}

/**
 * 0.22.0 (étape 18, point 2 ; OUV-02, DV-210) : téléphone facultatif de la personne, saisi par elle seule ; lu sur la fiche
 * d'intervention et par le service technique. Espaces retirés aux bords, vide ou null le retire ; le journal note seulement
 * qu'il a été donné ou retiré, jamais le numéro.
 */
function telephone(user, valeur, channel = 'api') {
  const db = getDb();
  const tel = typeof valeur === 'string' && valeur.trim() ? valeur.trim() : null;
  const avant = db.prepare('SELECT telephone FROM users WHERE id = ?').get(user.id).telephone;
  if (tel !== avant) {
    db.prepare("UPDATE users SET telephone = ?, updated_at = datetime('now') WHERE id = ?").run(tel, user.id);
    logAudit(user.id, 'user.telephone', 'user', user.id, { telephone_donne: tel ? 1 : 0 }, channel, null);
  }
  return profil(user);
}

/**
 * Préférences d'affichage de la personne (langue, niveau de détail, thème ; vue du menu depuis la 0.28.0, E-62) : corps
 * déjà validé par le schéma « preferences » (liste blanche des colonnes). Préférence d'affichage : pas de ligne au journal.
 */
const PREFERENCES = ['preferred_lang', 'ui_mode', 'theme', 'ui_menu_view'];
function preferences(user, body) {
  const db = getDb();
  for (const k of PREFERENCES) {
    if (k in body) db.prepare(`UPDATE users SET ${k} = ?, updated_at = datetime('now') WHERE id = ?`).run(body[k], user.id);
  }
  return profil(user);
}

module.exports = { profil, choisirEntite, entitesOf, nouveautesLues, lieuHabituel, telephone, preferences };
