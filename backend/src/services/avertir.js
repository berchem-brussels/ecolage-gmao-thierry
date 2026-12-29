/**
 * Avertissement du service (cloche et courriel) à toutes les personnes d'une entité qui portent une permission (0.37.0,
 * étape 30, point 2) : partagé par la validité des documents (PAT-03) et les échéances des contrôles (CTL-02).
 *   - Personnes actives, avec un rôle actif qui porte la permission dans cette entité ; courriel selon la préférence de
 *     chacune (tout de suite, résumé quotidien, aucun) ; jamais à une adresse « .invalid » en envoi réel.
 *   - Contenu minimal (NOT-06) : référence, lieu ou équipement, date. À appeler dans une transaction.
 */
const { rolesWith } = require('../roles');
const { rolesIn } = require('../auth');

function porteurs(db, entiteId, permission) {
  const roles = rolesWith(permission);
  const inQ = roles.map(() => '?').join(', ') || "''";
  return db.prepare(`SELECT DISTINCT ur.user_id FROM user_roles ur JOIN users u ON u.id = ur.user_id
    WHERE ur.entite_id = ? AND ur.is_active = 1 AND u.is_active = 1 AND ur.role IN (${inQ}) ORDER BY ur.user_id`).all(entiteId, ...roles).map((r) => r.user_id);
}

const dateLisible = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** lieu : { fr, nl } ; date : AAAA-MM-JJ. */
function avertir(db, { evenement, entiteId, permission, objet, objetId, numero, lien, lieu, date }) {
  const notifications = require('./notifications');
  const courriel = require('./courriel');
  const modeles = require('./modeles-courriel');
  const preferences = require('./preferences-notification');
  const personnes = porteurs(db, entiteId, permission);
  notifications.notifier(db, { evenement, entiteId, objet, objetId, numero, destinataires: personnes.map((userId) => ({ userId, lien })) });
  const smtp = courriel.mode() === 'smtp';
  const entite = db.prepare('SELECT nom_fr, nom_nl FROM entites WHERE id = ?').get(entiteId);
  for (const userId of personnes) {
    const u = db.prepare('SELECT id, email, preferred_lang, is_active FROM users WHERE id = ?').get(userId);
    if (!u || !u.is_active || !u.email || (smtp && /\.invalid$/i.test(u.email)) || !rolesIn(u.id, entiteId).length) continue;
    const voie = preferences.courriel(db, u.id, evenement, 'defaut');
    if (voie === 'aucun') continue;
    if (voie === 'resume') {
      preferences.ajouterAuResume(db, { userId: u.id, entiteId, evenement, variante: 'defaut', objet, objetId, numero, lien });
      continue;
    }
    const lang = u.preferred_lang === 'nl' ? 'nl' : 'fr';
    const c = modeles.composer(evenement, lang, { numero, lieu: lieu[lang], delai: dateLisible(date), entite: entite ? entite[`nom_${lang}`] : '', lien });
    courriel.mettreEnFile(db, { destinataire: u.email, userId: u.id, entiteId, langue: lang, evenement, objet, objetId, numero, sujet: c.sujet, corps: c.corps, auteurId: null });
  }
}

module.exports = { avertir };
