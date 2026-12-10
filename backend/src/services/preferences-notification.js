/**
 * Préférences de notification et résumé quotidien (cahier des charges NOT-03, NOT-05 ; version 0.25.0, étape 21 A,
 * point 2 ; DV-180).
 *   1. Chaque personne choisit, par événement du catalogue (config/notifications.json, événements disponibles d'un module
 *      actif), si elle reçoit la cloche et le courriel. Sans choix enregistré, elle reçoit tout (comportement des
 *      versions précédentes). Les préférences valent pour toutes ses entités.
 *   2. Limites fixées au catalogue par l'instance (NOT-03 : « une alerte P1 ne se désactive pas ») : un événement
 *      « verrouille » (danger parti sans validation, alerte de garde) ne se désactive pas (409 NOTIFICATION_VERROUILLEE) ;
 *      une variante « verrouillees » (demande nouvelle signalant un danger) part toujours, même si la personne a coupé
 *      l'événement pour les autres cas.
 *   3. Résumé quotidien (NOT-05) : la personne qui le choisit ne reçoit plus les courriels un par un ; chaque avis qui
 *      aurait fait un courriel attend (resume_elements) et un seul courriel les reprend chaque jour, au premier passage du
 *      contrôle de l'API après RESUME_HEURE (heure de Bruxelles), dans sa langue : numéro, nature de l'avis et lien (NOT-06).
 *      Un avis verrouillé part toujours tout de suite. Un résumé ne part qu'une fois par jour ; des avis qui attendent
 *      encore quand la personne renonce au résumé partent au résumé suivant. Compte inactif : ses avis en attente
 *      s'effacent sans envoi.
 *   4. Lecture et écriture par la personne seulement (session) ; API GET et PUT /api/notifications/preferences ; MCP.
 *      Journal notification.preferences : événements changés et choix, jamais rien d'autre.
 *   5. 0.27.0 (point 0, R1 de la recette de la 0.26.0, DV-222) : la personne ne voit et ne règle que les avis de ses
 *      rôles. Un événement qui porte « pour » (permissions) n'est listé que si l'un de ses rôles actifs, dans une entité
 *      active, a l'une de ces permissions ; sans « pour », il concerne tout le monde. Régler un autre avis : 409
 *      NOTIFICATION_INCONNUE. Les choix déjà enregistrés restent en base : un rôle rendu les retrouve.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { estActif } = require('../modules');
const { getSetting } = require('../settings');
const { ROLES } = require('../roles');
const CATALOGUE = require('../../config/notifications.json').evenements;

const PAR_CODE = new Map(CATALOGUE.map((e) => [e.code, e]));
const RESUME_HEURE = '07:00';

/** Règle 2 : avis qui ne se désactive pas (événement entier, ou cette variante). */
function verrouille(evenement, variante) {
  const e = PAR_CODE.get(evenement);
  if (!e) return false;
  return !!e.verrouille || (Array.isArray(e.verrouillees) && e.verrouillees.includes(variante || 'defaut'));
}

/** Règle 1 : choix de la personne pour un événement ; tout reçu sans choix enregistré. */
function de(db, userId, evenement) {
  const r = db.prepare('SELECT cloche, courriel FROM notification_preferences WHERE user_id = ? AND evenement = ?').get(userId, evenement);
  return r ? { cloche: r.cloche, courriel: r.courriel } : { cloche: 1, courriel: 1 };
}

const resumeActif = (db, userId) => !!db.prepare('SELECT resume_quotidien FROM notification_reglages WHERE user_id = ?').get(userId)?.resume_quotidien;

/** La cloche de cet avis s'écrit-elle pour cette personne ? */
const cloche = (db, userId, evenement, variante) => verrouille(evenement, variante) || de(db, userId, evenement).cloche === 1;

/**
 * Courriel de cet avis pour cette personne : « immediat », « resume » (règle 3) ou « aucun ».
 */
function courriel(db, userId, evenement, variante) {
  if (verrouille(evenement, variante)) return 'immediat';
  if (de(db, userId, evenement).courriel !== 1) return 'aucun';
  return resumeActif(db, userId) ? 'resume' : 'immediat';
}

/** Règle 3 : un avis attend le résumé de la personne (dans la transaction de l'appelant). */
function ajouterAuResume(db, { userId, entiteId, evenement, variante, objet, objetId, numero, lien }) {
  db.prepare(`INSERT INTO resume_elements (user_id, entite_id, evenement, variante, objet, objet_id, numero, lien) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(userId, entiteId || null, evenement, variante || 'defaut', objet, objetId, numero, lien);
}

const disponibles = () => CATALOGUE.filter((e) => e.disponible && (e.module === null || estActif(e.module)));

/** Règle 5 : permissions de la personne, tous ses rôles actifs dans des entités actives réunis. */
function permissionsDe(db, userId) {
  const roles = db.prepare(`SELECT DISTINCT ur.role FROM user_roles ur JOIN entites e ON e.id = ur.entite_id
    WHERE ur.user_id = ? AND ur.is_active = 1 AND e.is_active = 1`).all(userId).map((r) => r.role);
  return new Set(ROLES.filter((r) => roles.includes(r.code)).flatMap((r) => r.permissions));
}

/** Règles 1 et 5 : événements disponibles qui concernent les rôles de la personne. */
function pourLaPersonne(db, userId) {
  const perms = permissionsDe(db, userId);
  return disponibles().filter((e) => !Array.isArray(e.pour) || e.pour.some((p) => perms.has(p)));
}

/** Règle 4 : préférences de la personne. */
function lire(user) {
  if (!user || !user.id) throw new AppError(401, 'NO_TOKEN');
  const db = getDb();
  const reglage = db.prepare('SELECT resume_quotidien, resume_dernier FROM notification_reglages WHERE user_id = ?').get(user.id) || {};
  return {
    evenements: pourLaPersonne(db, user.id).map((e) => {
      const p = de(db, user.id, e.code);
      return { code: e.code, libelle_fr: e.libelle_fr, libelle_nl: e.libelle_nl, destinataires_fr: e.destinataires_fr, destinataires_nl: e.destinataires_nl,
        cloche: e.verrouille ? 1 : p.cloche, courriel: e.verrouille ? 1 : p.courriel, verrouille: e.verrouille ? 1 : 0, variantes_verrouillees: e.verrouillees || [] };
    }),
    resume_quotidien: reglage.resume_quotidien ? 1 : 0, resume_heure: RESUME_HEURE, resume_dernier: reglage.resume_dernier || null,
    en_attente: db.prepare('SELECT COUNT(*) AS n FROM resume_elements WHERE user_id = ?').get(user.id).n,
  };
}

/** Règles 1 à 4 : enregistre les choix envoyés (les autres restent) ; un événement verrouillé ne se coupe pas. */
function regler(user, { preferences = [], resume_quotidien: resume } = {}, channel = 'api') {
  if (!user || !user.id) throw new AppError(401, 'NO_TOKEN');
  const db = getDb();
  const codes = new Set(pourLaPersonne(db, user.id).map((e) => e.code));
  for (const p of preferences) {
    if (!codes.has(p.evenement)) throw new AppError(409, 'NOTIFICATION_INCONNUE', { evenement: p.evenement });
    if (PAR_CODE.get(p.evenement).verrouille && (p.cloche === 0 || p.courriel === 0)) throw new AppError(409, 'NOTIFICATION_VERROUILLEE', { evenement: p.evenement });
  }
  const changes = [];
  db.transaction(() => {
    for (const p of preferences) {
      const avant = de(db, user.id, p.evenement);
      const apres = { cloche: p.cloche ?? avant.cloche, courriel: p.courriel ?? avant.courriel };
      if (apres.cloche === avant.cloche && apres.courriel === avant.courriel) continue;
      db.prepare(`INSERT INTO notification_preferences (user_id, evenement, cloche, courriel) VALUES (?, ?, ?, ?)
        ON CONFLICT (user_id, evenement) DO UPDATE SET cloche = excluded.cloche, courriel = excluded.courriel, updated_at = datetime('now')`)
        .run(user.id, p.evenement, apres.cloche, apres.courriel);
      changes.push({ evenement: p.evenement, ...apres });
    }
    let resumeChange = null;
    if (resume !== undefined && (resume ? 1 : 0) !== (resumeActif(db, user.id) ? 1 : 0)) {
      db.prepare(`INSERT INTO notification_reglages (user_id, resume_quotidien) VALUES (?, ?)
        ON CONFLICT (user_id) DO UPDATE SET resume_quotidien = excluded.resume_quotidien, updated_at = datetime('now')`).run(user.id, resume ? 1 : 0);
      resumeChange = resume ? 1 : 0;
    }
    if (changes.length || resumeChange !== null) {
      logAudit(user.id, 'notification.preferences', 'user', user.id, { ...(changes.length ? { evenements: changes } : {}), ...(resumeChange !== null ? { resume_quotidien: resumeChange } : {}) },
        channel, user.entiteId || null);
    }
  })();
  return lire(user);
}

const TEXTE = {
  fr: { sujet: 'Résumé de vos avis du {date} ({n})', intro: 'Bonjour,\n\nVoici les avis reçus depuis votre dernier résumé :', fin: 'Le détail se lit dans l’application, après connexion.\nVous recevez ce résumé parce que vous l’avez choisi dans vos préférences de notification.' },
  nl: { sujet: 'Overzicht van uw meldingen van {date} ({n})', intro: 'Goedendag,\n\nHier zijn de meldingen die u sinds uw vorige overzicht ontving:', fin: 'De details leest u in de toepassing, na aanmelding.\nU ontvangt dit overzicht omdat u het in uw meldingsvoorkeuren gekozen hebt.' },
};
const jourBruxelles = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Brussels' }).format(date);
const heureBruxelles = (date) => new Intl.DateTimeFormat('fr-BE', { timeZone: 'Europe/Brussels', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);

/**
 * Règle 3 : un passage du contrôle (services/avis.js, toutes les 15 minutes) ; rend le nombre de résumés faits. Après
 * RESUME_HEURE, chaque personne qui a des avis en attente et pas encore de résumé aujourd'hui reçoit le sien.
 */
function envoyerResumes(maintenant = new Date()) {
  if (heureBruxelles(maintenant) < RESUME_HEURE) return 0;
  const db = getDb();
  const courrielSvc = require('./courriel');
  const notifications = require('./notifications');
  const jour = jourBruxelles(maintenant);
  const smtp = courrielSvc.mode() === 'smtp';
  const base = courrielSvc.adresseApplication();
  let n = 0;
  const personnes = db.prepare(`SELECT DISTINCT e.user_id FROM resume_elements e LEFT JOIN notification_reglages r ON r.user_id = e.user_id
    WHERE r.resume_dernier IS NULL OR r.resume_dernier < ?`).all(jour).map((x) => x.user_id);
  for (const uid of personnes) {
    db.transaction(() => {
      const u = db.prepare('SELECT id, email, preferred_lang, is_active FROM users WHERE id = ?').get(uid);
      const elements = db.prepare('SELECT * FROM resume_elements WHERE user_id = ? ORDER BY id').all(uid);
      db.prepare('DELETE FROM resume_elements WHERE user_id = ? AND id <= ?').run(uid, elements[elements.length - 1].id);
      db.prepare(`INSERT INTO notification_reglages (user_id, resume_dernier) VALUES (?, ?)
        ON CONFLICT (user_id) DO UPDATE SET resume_dernier = excluded.resume_dernier`).run(uid, jour);
      if (!u || !u.is_active || !u.email || (smtp && /\.invalid$/i.test(u.email))) return;
      const l = u.preferred_lang === 'nl' ? 'nl' : 'fr';
      const lignes = elements.map((x) => {
        const texte = notifications.texte({ evenement: x.evenement, variante: x.variante, numero: x.numero }, l);
        return `- ${texte}\n  ${base ? `${base}${x.lien}` : x.lien}`;
      });
      const app = getSetting(l === 'nl' ? 'app.name_nl' : 'app.name_fr') || 'GMAO';
      const sujet = TEXTE[l].sujet.replace('{date}', jour.split('-').reverse().join('/')).replace('{n}', String(elements.length));
      const corps = `${TEXTE[l].intro}\n\n${lignes.join('\n\n')}\n\n${TEXTE[l].fin}\n\n${app}`.slice(0, 10000);
      courrielSvc.mettreEnFile(db, { destinataire: u.email, userId: u.id, entiteId: null, langue: l, evenement: 'resume.quotidien', sujet, corps, auteurId: null });
      n += 1;
    })();
  }
  return n;
}

module.exports = { verrouille, de, cloche, courriel, ajouterAuResume, lire, regler, envoyerResumes, RESUME_HEURE };
