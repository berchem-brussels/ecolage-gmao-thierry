/**
 * Codes QR des lieux et des équipements (0.38.0, étape 32, point 3 ; DEM-13, OUV-11, D-03). L'étiquette porte une adresse courte,
 * « /qr/l/12 » ou « /qr/e/34 » : un numéro, aucun nom ni donnée. Règles :
 *   1. le code ne donne aucun droit : il faut être connecté, et avoir un rôle dans l'entité du lieu ou de l'équipement ;
 *   2. un numéro inconnu et un élément d'une entité où la personne n'a pas de rôle donnent la même réponse (404) ;
 *   3. l'entité est rendue : l'écran s'y place quand ce n'est pas l'entité active (une étiquette du CPAS lue depuis l'AC) ;
 *   4. un élément désactivé est rendu avec is_active = 0 et rien d'autre à faire que le dire ; son étiquette est à retirer ;
 *      « demande » dit si une demande peut se faire à ce lieu ;
 *   5. « ouvre » dit quoi montrer : la fiche de l'équipement pour le service technique (ouvriers, gestionnaires), la demande déjà
 *      remplie pour tous les autres, pour un lieu, et quand le module « patrimoine » est éteint ;
 *   6. pendant une vue (« Voir comme »), seule l'entité de la vue compte.
 */
const { getDb } = require('../database');
const { AppError } = require('../envelope');
const { rolesWith } = require('../roles');
const { estActif } = require('../modules');
const { chemin } = require('./demandes');

const TECHNIQUE = ['interventions:realiser', 'demandes:traiter', 'lieux:gerer'];

const LIRE = {
  lieu: 'SELECT id, entite_id, code, nom_fr, nom_nl, is_active, nature FROM lieux WHERE id = ?',
  equipement: 'SELECT id, entite_id, code, nom_fr, nom_nl, is_active, lieu_id FROM equipements WHERE id = ?',
};

function lire(user, quoi, id) {
  const db = getDb();
  const x = db.prepare(LIRE[quoi]).get(id);
  const entites = user.vue ? db.prepare('SELECT id, code, nom_fr, nom_nl FROM entites WHERE id = ?').all(user.entiteId).map((e) => ({ ...e, roles: user.roles })) : require('./session').entitesOf(user.id);
  const e = x && entites.find((y) => y.id === x.entite_id);
  if (!e) throw new AppError(404, 'NOT_FOUND');
  const l = quoi === 'lieu' ? x : db.prepare('SELECT id, code, nom_fr, nom_nl, nature, is_active FROM lieux WHERE id = ?').get(x.lieu_id);
  const a = (permission) => e.roles.some((r) => rolesWith(permission).includes(r));
  const demande = l.is_active && a('demandes:creer') ? 1 : 0;
  const fiche = quoi === 'equipement' && estActif('patrimoine') && TECHNIQUE.some(a);
  const { id: numero, code, nom_fr: fr, nom_nl: nl } = x;
  return {
    quoi, id: numero, code, nom_fr: fr, nom_nl: nl, is_active: x.is_active, demande, ouvre: !x.is_active ? null : fiche ? 'fiche' : demande ? 'demande' : null,
    entite: { id: e.id, code: e.code, nom_fr: e.nom_fr, nom_nl: e.nom_nl },
    lieu: { id: l.id, code: l.code, nom_fr: l.nom_fr, nom_nl: l.nom_nl, nature: l.nature, is_active: l.is_active, chemin: chemin(l.id) },
  };
}

module.exports = { lire };
