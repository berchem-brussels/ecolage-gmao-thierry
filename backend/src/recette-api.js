/**
 * Contrôles automatiques après installation, partie « serveur » (0.12.0, DV-110 ; 0.14.0 : migration 012_cycle_de_vie ; 0.15.0 : migration 013_messages ; 0.16.0 : migration
 * 014_validation, table des services et passages du valideur ; 0.17.0 : migration 015_notifications et ses quatre tables ; 0.18.0 : aucune migration, exports refusés sans session ; 0.19.0 : migration 016_equipes_prestataires, ses sept tables,
 * corps de métier livrés, équipes et prestataires refusés sans session ; 0.20.0 : migration 017_taches, ses deux tables, passages
 * « Planifiée » par l'affectation, tâches refusées sans session ; 0.23.0 : migration 021_etape19 ; 0.24.0 : migration
 * 022_etape20 (table des actions reçues des appareils), manifeste et icône servis sans session ; 0.25.0 : migration
 * 023_etape21a (prestations des tâches, rapports, envois, pièces jointes des courriels) ; 0.26.0 : migration 024_etape21b (escalades) ; 0.27.0 : migration 025_salles (salles, réservations, séries) ; 0.28.0 : migration 026_menu_vue (vue du menu par personne) ; 0.29.0 : migration 027_etape24 (fermetures, participants, jetons, clés et badges, logistique) ; 0.22.0 : migrations 019_interventions et 020_documents,
 * leurs tables et colonnes, interventions et documents refusés sans session), lancés par recette.sh dans le
 * conteneur de l'API : `docker exec -i <app>-api node src/recette-api.js <version> <adresse>`.
 *
 * Lecture seule pour les données métier : rien n'est créé, modifié ni supprimé. Seules la connexion du compte de
 * démonstration et ses changements d'entité laissent leurs lignes ordinaires au journal (login.success, session.entite),
 * ce que le contrôle 9 vérifie justement. La base est lue en mémoire (sql.js), jamais réécrite.
 * Le mot de passe arrive sur l'entrée standard, tapé en clair dans recette.sh puis effacé de l'écran (0.14.0, DV-117) ;
 * il n'est ni affiché ni écrit. Un refus de connexion se dit en clair (mot de passe refusé, compte bloqué), jamais par
 * un code HTTP seul.
 * Sortie : une ligne « OK » ou « ECHEC » par contrôle, puis le bilan ; code de sortie 1 au moindre échec.
 */
const fs = require('fs');
const initSqlJs = require('sql.js');
const { DB_PATH } = require('./config');

const BASE = `http://127.0.0.1:${process.env.PORT || 3001}`;
const [, , VERSION_ATTENDUE, ADRESSE = 'multi-entites@demo.invalid'] = process.argv;
const resultats = [];
const note = (ok, n, texte, detail = '') => {
  resultats.push(ok);
  console.log(`${ok ? 'OK    ' : 'ECHEC '} ${n}. ${texte}${detail ? ` : ${detail}` : ''}`);
};

/** Client minimal : cookie de session et jeton anti-CSRF, comme le navigateur. */
function client() {
  let cookie = '';
  let csrf = '';
  return async (method, url, body) => {
    const h = { 'Content-Type': 'application/json' };
    if (cookie) h.Cookie = cookie;
    if (csrf) h['X-CSRF-Token'] = csrf;
    const r = await fetch(BASE + url, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const set = r.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const json = await r.json().catch(() => null);
    if (json && json.data && json.data.csrf_token) csrf = json.data.csrf_token;
    return { status: r.status, body: json };
  };
}

/** Explication lisible d'un échec de connexion du contrôle 7 (DV-117). */
function motifConnexion(status, longueur) {
  if (status === 200) return '';
  if (longueur === 0) return 'aucun mot de passe reçu, relancez le script et tapez-le avant Entrée';
  if (status === 401) return `mot de passe refusé, vérifiez la saisie (${longueur} caractère(s) reçu(s))`;
  if (status === 429) return 'trop d’essais, compte bloqué un moment : attendez quelques minutes avant de relancer';
  if (status === 403) return 'connexion par mot de passe fermée pour ce compte (mode Microsoft seul)';
  if (status === 400) return 'adresse ou mot de passe mal formé, vérifiez la saisie';
  return `connexion impossible (HTTP ${status})`;
}

async function lireBase() {
  const SQL = await initSqlJs();
  return new SQL.Database(fs.readFileSync(DB_PATH));
}

async function main() {
  const motDePasse = fs.readFileSync(0, 'utf8').split(/\r?\n/)[0];
  const anonyme = client();

  // 4. Version servie par l'API.
  const v = await anonyme('GET', '/api/version');
  note(v.body?.data?.version === VERSION_ATTENDUE, 4, `version de l'API ${VERSION_ATTENDUE}`, v.body?.data?.version);

  // 5. Migration de la version appliquée (lecture de schema_migrations et des tables nouvelles) ; 0.19.0 : migration
  // 016_equipes_prestataires, ses sept tables, corps de métier livrés dans chaque entité active, passages du valideur
  // toujours là (0.16.0). 0.20.0 : migration 017_taches, tables des tâches et des ouvriers d'une tâche, deux passages
  // « via affecter » (Qualifiée ↔ Planifiée, DV-161), tables de la 0.19.0 toujours là.
  // 0.21.0 : migration 018_planning, table des indisponibilités, colonnes des heures réelles et de la date annoncée.
  // 0.22.0 : migrations 019_interventions (pauses, photos des tâches, accès et clé, téléphone) et 020_documents (documents
  // de référence et leurs fichiers) ; tables et colonnes des versions précédentes toujours là.
  // 0.23.0 : migration 021_etape19 (compte rendu et attente des tâches, origine d'une demande signalée sur place, signature
  // exigée des catégories, table des signatures).
  // 0.24.0 : migration 022_etape20 (table actions_appareil : actions envoyées depuis un téléphone, jouées une seule fois).
  // 0.25.0 : migration 023_etape21a (prestataire, référence et coûts d'une tâche, rapports des prestataires, envois au
  // prestataire, pièces jointes d'un courriel, préférences de notification, résumé quotidien, gardes) ; passages « Confiée à
  // une entreprise extérieure » par l'affectation (4 de plus).
  // 0.26.0 : migration 024_etape21b (escalades des demandes urgentes non prises en charge ; fiche fille, impact et urgence,
  // modèles de demandes fréquentes).
  // 0.28.0 : migration 026_menu_vue (colonne users.ui_menu_view : vue du menu « Par thèmes » ou « Par parcours »).
  // 0.29.0 : migration 027_etape24 (fermetures des salles, participants, jetons des flux et des écrans, clés et badges et
  // leurs remises ; colonne demandes.reservation_id de la demande de logistique d'une réservation).
  // 0.30.0 : migration 028_etape25 (matériel prêtable, unités, hors service, prêts et leurs lignes).
  // 0.31.0 : migration 029_etape26 (table des prêts refaite : remise, retour, montant ; unités sorties, signatures et photos
  // d'un prêt ; quantité sortie des lignes ; barème des articles ; colonne demandes.pret_id de la logistique d'un prêt).
  // 0.32.0 : migration 030_etape26bis (consigne FR et NL par configuration de salle ; plans des dispositions ; éléments à
  // installer proposés par une salle et demandés par une réservation).
  // 0.33.0 : migration 031_demo (lieu d'enlèvement du matériel, échéance, ouvriers prévus et échéance signalée d'une tâche ;
  // durée d'installation et disposition fixe d'une configuration de salle ; ajustement de la disposition d'une réservation). R1 de la recette de la 0.32.0 : le message
  // disait « sur 45 » et « sur 28 » ; les totaux attendus sont désormais ceux de la condition (TABLES, COLONNES).
  // 0.34.0 : migration 032_voir_comme (personne vue, rôle vu et début de la vue sur la session).
  // 0.35.0 : migrations 033_equipements (équipements ; colonne demandes.equipement_id), 034_fiche_batiment (fiche, usages et
  // responsables d'un bâtiment), 035_documents_patrimoine (documents versionnés et leurs alertes), 036_plan_pluriannuel
  // (actions du plan pluriannuel d'entretien).
  // 0.36.0 : migration 037_preventif (plans préventifs, leurs points de contrôle, échéances générées, listes de contrôle des tâches).
  // 0.37.0 : migration 038_controles (types de contrôle réglementaire et leurs versions, posés dans chaque entité), 039_compteurs.
  const DERNIERE = '039_compteurs';
  const TABLES = 69;
  const COLONNES = 44;
  const db = await lireBase();
  const migr = db.exec("SELECT name FROM schema_migrations ORDER BY id DESC LIMIT 1")[0]?.values?.[0]?.[0];
  const colonnes = (table) => (db.exec(`PRAGMA table_info(${table})`)[0]?.values || []).map((x) => x[1]);
  const nouvelles = ['debut_reel', 'fin_reelle'].filter((x) => colonnes('demande_taches').includes(x)).length
    + ['date_prevue_connue', 'date_prevue_avant', 'date_prevue_modifiee_le'].filter((x) => colonnes('demandes').includes(x)).length
    + (colonnes('lieux').includes('acces') ? 1 : 0) + (colonnes('users').includes('telephone') ? 1 : 0)
    + ['compte_rendu', 'attente_motif_id'].filter((x) => colonnes('demande_taches').includes(x)).length
    + (colonnes('demandes').includes('origine_tache_id') ? 1 : 0) + (colonnes('categories').includes('signature') ? 1 : 0)
    + ['prestataire_id', 'prestation_reference', 'cout_prevu_cents', 'cout_reel_cents'].filter((x) => colonnes('demande_taches').includes(x)).length
    + (colonnes('courriels').includes('pieces') ? 1 : 0)
    + ['mere_id', 'impact', 'urgence'].filter((x) => colonnes('demandes').includes(x)).length
    + (colonnes('users').includes('ui_menu_view') ? 1 : 0)
    + (colonnes('demandes').includes('reservation_id') ? 1 : 0)
    + (colonnes('demandes').includes('pret_id') ? 1 : 0)
    + ['bareme_manque_cents', 'bareme_degat_cents'].filter((x) => colonnes('materiel_articles').includes(x)).length
    + ['remis_le', 'rendu_le', 'montant_cents'].filter((x) => colonnes('prets').includes(x)).length
    + (colonnes('pret_lignes').includes('quantite_sortie') ? 1 : 0)
    + ['consigne_fr', 'consigne_nl'].filter((x) => colonnes('salle_capacites').includes(x)).length
    + ['lieu_enlevement', 'echeance', 'ouvriers_prevus', 'echeance_signalee'].filter((x) => colonnes('demande_taches').includes(x)).length
    + ['duree_installation_min', 'fixe'].filter((x) => colonnes('salle_capacites').includes(x)).length
    + ['ajust_tables', 'ajust_chaises', 'ajust_public', 'ajust_ecran'].filter((x) => colonnes('reservations').includes(x)).length
    + ['vue_user_id', 'vue_role', 'vue_debut'].filter((x) => colonnes('sessions').includes(x)).length
    + (colonnes('demandes').includes('equipement_id') ? 1 : 0);
  const tables = db.exec("SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('compteurs', 'compteur_releves', 'types_controle', 'types_controle_versions', 'controles', 'controle_passages', 'controle_remarques', 'controle_rapports', 'controle_alertes', 'equipes', 'equipe_membres', 'equipe_horaires', 'ouvrier_profils', 'ouvrier_competences', 'prestataires', 'prestataire_corps', 'demande_taches', 'tache_ouvriers', 'indisponibilites', 'tache_pauses', 'tache_photos', 'documents', 'document_fichiers', 'tache_signatures', 'actions_appareil', 'tache_rapports', 'tache_envois', 'notification_preferences', 'notification_reglages', 'resume_elements', 'gardes', 'garde_alertes', 'demande_escalades', 'modeles_demande', 'salles', 'salle_capacites', 'salle_equipements', 'salle_horaires', 'reservations', 'reservation_services', 'reservation_series', 'salle_fermetures', 'reservation_participants', 'salle_jetons', 'salle_cles', 'cle_remises', 'materiel_articles', 'materiel_unites', 'materiel_hors_service', 'prets', 'pret_lignes', 'pret_unites', 'pret_signatures', 'pret_photos', 'salle_plans', 'salle_installations', 'reservation_installations', 'equipements', 'batiment_fiches', 'batiment_usages', 'batiment_responsables', 'patrimoine_documents', 'patrimoine_document_versions', 'patrimoine_document_alertes', 'plan_pluriannuel_actions', 'plans_preventifs', 'plan_preventif_points', 'preventif_occurrences', 'tache_controles')")[0]?.values?.[0]?.[0];
  const affecter = db.exec("SELECT COUNT(*) FROM demande_transitions WHERE via = 'affecter'")[0]?.values?.[0]?.[0] || 0;
  const sansCorps = db.exec("SELECT COUNT(*) FROM entites e WHERE e.is_active = 1 AND NOT EXISTS (SELECT 1 FROM listes_valeurs v WHERE v.entite_id = e.id AND v.liste = 'corps_metier')")[0]?.values?.[0]?.[0];
  const passages = db.exec("SELECT COUNT(*) FROM demande_transitions WHERE acteur = 'valideur'")[0]?.values?.[0]?.[0] || 0;
  note(migr === DERNIERE && tables === TABLES && nouvelles === COLONNES && affecter === 6 && sansCorps === 0 && passages === 2, 5, 'migrations 019_interventions à 039_compteurs appliquées, compteurs, types de contrôle réglementaire, échéancier, passages et remarques (0.37.0), plans préventifs et échéances générées (0.36.0), équipements et équipement d’une demande, fiche de bâtiment, documents versionnés, plan pluriannuel d’entretien (0.35.0), vue « Voir comme » gardée sur la session (0.34.0), lieu d’enlèvement, échéance et ouvriers prévus des tâches, durée d’installation et disposition fixe des configurations, ajustement des réservations (0.33.0), consignes, plans et éléments à installer des salles (0.32.0), remise, retour, signatures, photos des prêts, barème et logistique d’un prêt (0.31.0), matériel prêtable, hors service et prêts (0.30.0), fermetures des salles, participants, jetons des flux et des écrans, clés et badges, demande de logistique d’une réservation (0.29.0), vue du menu gardée par personne (0.28.0), tables des salles, des réservations et des séries (0.27.0), des modèles de demandes, des escalades, des gardes, des préférences de notification et du résumé quotidien, des rapports et des envois aux prestataires, des actions reçues des téléphones, des signatures, des pauses, des photos des tâches, des documents, des indisponibilités, des tâches, des équipes et des prestataires présentes, colonnes compte rendu, attente, origine sur place, signature exigée, accès et clé, téléphone, heures réelles et date annoncée, passages « Planifiée » et « Confiée à une entreprise extérieure » par l’affectation, prestataire, référence et coûts des tâches, pièces jointes des courriels, fiche mère, impact et urgence des demandes, corps de métier livrés, passages du valideur gardés',
    `${migr}, ${tables ?? 0} table(s) sur ${TABLES}, ${nouvelles} colonne(s) nouvelle(s) sur ${COLONNES}, ${affecter} passage(s) par l’affectation sur 6, ${sansCorps ?? '?'} entité(s) sans corps de métier, ${passages} passage(s) du valideur sur 2`);

  // 6. Refus sans session ; 0.18.0 : les trois exports Excel et CSV aussi ; 0.19.0 : équipes, ouvriers, prestataires ;
  // 0.20.0 : tâches (liste d'une demande, fiche, ouvriers proposés). 0.21.0 : planning et indisponibilités.
  // 0.22.0 : interventions de l'ouvrier, fiche d'intervention, photos d'une tâche, documents de référence.
  const sans = await Promise.all(['/api/demandes', '/api/faq', '/api/tickets', '/api/audit',
    '/api/demandes/export?format=csv', '/api/demandes/a-valider/export?format=csv', '/api/tickets/export?format=csv',
    '/api/equipes', '/api/ouvriers', '/api/prestataires', '/api/demandes/1/taches', '/api/taches/1', '/api/taches/1/suggestions', '/api/planning', '/api/indisponibilites', '/api/indisponibilites/1',
    '/api/taches', '/api/taches/1/intervention', '/api/taches/1/photos', '/api/documents', '/api/documents/1',
    '/api/taches/1/signature/fichier',
    // 0.27.0 : salles et réservations, et leur export.
    '/api/salles', '/api/salles/1', '/api/reservations', '/api/reservations/1', '/api/reservations/export?format=csv',
    // 0.30.0 : matériel et prêts.
    '/api/materiel', '/api/materiel/1', '/api/prets',
    // 0.31.0 : bon de prêt et photo du retour.
    '/api/prets/1/bon', '/api/prets/photos/1/fichier',
    // 0.37.0 : contrôles réglementaires, types de contrôle et compteurs.
    '/api/controles', '/api/controles/1', '/api/types-controle', '/api/compteurs', '/api/compteurs/1'].map((u) => anonyme('GET', u)));
  const pub = await anonyme('GET', '/api/settings/public');
  // 0.24.0 : le manifeste et l'icône de l'application sont publics (le téléphone les lit avant toute connexion).
  const manifeste = await anonyme('GET', '/api/manifest.webmanifest');
  const icone = await anonyme('GET', '/api/icone/192');
  const installable = manifeste.status === 200 && !!manifeste.body?.name && manifeste.body?.display === 'standalone' && icone.status === 200;
  note(sans.every((r) => r.status === 401) && !/business_roles|tickets\./.test(JSON.stringify(pub.body)) && installable, 6,
    'sans session : demandes, FAQ, tickets, journal, exports, équipes, ouvriers, prestataires, tâches, planning, indisponibilités, interventions, documents, salles, réservations, matériel, prêts, contrôles réglementaires et compteurs refusés (401), réglages des tickets jamais servis ; manifeste et icône de l’application servis', `${sans.map((r) => r.status).join(' ')} ; manifeste ${manifeste.status}, icône ${icone.status}`);

  // 7. Connexion du compte de démonstration et entités. L'heure de départ borne le contrôle 9 (0.27.0) : avant, une
  // connexion des cinq dernières minutes suffisait, celle d'un passage précédent de recette.sh comprise.
  const debut7 = horodatageSql(new Date());
  const c = client();
  const login = await c('POST', '/api/auth/login', { email: ADRESSE, password: motDePasse });
  const me = (await c('GET', '/api/auth/me')).body?.data;
  const entites = me?.entites || [];
  note(login.status === 200 && entites.length >= 2, 7, `connexion de ${ADRESSE}, rôles dans deux entités`, login.status === 200 ? entites.map((e) => e.code).join(', ') : motifConnexion(login.status, motDePasse.length));
  if (login.status !== 200 || entites.length < 2) return;
  const [a, b] = entites;
  const depart = me.entite_active_id;

  // 8. Cloison : un lieu et une demande de B ne se lisent pas depuis A ; la FAQ ne mélange pas les entités.
  await c('PUT', '/api/auth/entite', { entite_id: b.id });
  const lieuB = (await c('GET', '/api/lieux?limit=1')).body?.data?.[0];
  const demB = (await c('GET', '/api/demandes?perimetre=entite&limit=1')).body?.data?.[0];
  await c('PUT', '/api/auth/entite', { entite_id: a.id });
  const refus = [];
  if (lieuB) refus.push((await c('GET', `/api/lieux/${lieuB.id}`)).status);
  if (demB) refus.push((await c('GET', `/api/demandes/${demB.id}`)).status);
  const faqA = (await c('GET', '/api/faq?limit=200')).body?.data || [];
  const faqPropre = faqA.every((f) => f.entite_id === null || f.entite_id === a.id);
  note(refus.length > 0 && refus.every((s) => s === 403) && faqPropre, 8,
    `cloison ${a.code} / ${b.code} : objets de ${b.code} refusés depuis ${a.code} (403), FAQ sans l'autre entité`, `${refus.join(' ')}${faqPropre ? '' : ', FAQ mélangée'}`);

  // Remise dans l'état de départ : entité active d'origine, puis déconnexion.
  if (depart && depart !== a.id) await c('PUT', '/api/auth/entite', { entite_id: depart });
  await c('POST', '/api/auth/logout', {});

  // 9. Journal : la connexion du contrôle 7 y est, avec l'heure. Le serveur écrit la base une seconde après la
  // dernière écriture (sql.js), parfois plus sur un NAS chargé : on relit la base toutes les demi-secondes, pendant
  // ATTENTE_JOURNAL_MS au plus (0.27.0, point 0 ; échec au premier passage sur NIXUS avec une attente fixe de 2,5 s).
  const { valeur: ligne, essais } = await relire(async () => {
    const db2 = await lireBase();
    const req = db2.prepare(`SELECT a.created_at FROM audit_log a JOIN users u ON u.id = a.user_id
      WHERE a.action = 'login.success' AND u.email = ? AND a.created_at >= ? ORDER BY a.id DESC LIMIT 1`);
    req.bind([ADRESSE, debut7]);
    const v = req.step() ? req.get()[0] : null;
    req.free();
    db2.close();
    return v;
  });
  note(!!ligne, 9, 'journal d’audit : connexion du contrôle 7 inscrite', ligne ? `${ligne} UTC` : `absente après ${essais} lectures en ${ATTENTE_JOURNAL_MS / 1000} s`);

}

const ATTENTE_JOURNAL_MS = 10000;
/**
 * Relit (lire, qui rend une valeur ou null) toutes les pasMs jusqu'à une valeur, pendant delaiMs au plus (première
 * lecture tout de suite) ; rend la valeur trouvée (ou null) et le nombre de lectures.
 */
/** Instant au format de `created_at` du journal (UTC, « AAAA-MM-JJ HH:MM:SS »). */
function horodatageSql(d) {
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

async function relire(lire, { delaiMs = ATTENTE_JOURNAL_MS, pasMs = 500 } = {}) {
  const fin = Date.now() + delaiMs;
  let essais = 0;
  for (;;) {
    essais += 1;
    const valeur = await lire();
    if (valeur) return { valeur, essais };
    if (Date.now() + pasMs > fin) return { valeur: null, essais };
    await new Promise((r) => setTimeout(r, pasMs));
  }
}

if (require.main !== module) {
  module.exports = { motifConnexion, relire, horodatageSql, ATTENTE_JOURNAL_MS };
} else main()
  .catch((e) => { note(false, 0, 'erreur du script', e.message); })
  .finally(() => {
    const ko = resultats.filter((x) => !x).length;
    console.log(`SERVEUR ${resultats.length - ko}/${resultats.length}`);
    process.exit(ko ? 1 : 0);
  });
