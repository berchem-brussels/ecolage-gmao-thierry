/**
 * Listes importables de l'organisation (0.38.0, étape 32, point 2 ; IMP-01, REF-04) : équipes (responsable), services et
 * rattachement des agents (administrateur). Voir types.js. Aucun compte n'est créé ici : les comptes viennent de Microsoft ou de
 * l'écran « Utilisateurs et rôles ». Un agent qui a déjà un service ou un lieu les garde.
 */
const { getDb } = require('../database');
const S = require('../schemas');
const O = require('./outils');

const { texte, dit, refus, normaliser, sansVide } = O;

const equipeType = {
  code: 'equipes', permission: 'equipes:gerer', module: null, ecran: '/equipes', champSchema: { chef_id: 'chef' },
  titre: dit('Équipes d’ouvriers', 'Ploegen van arbeiders'), fichier: dit('modele-equipes', 'model-ploegen'),
  champs: {
    code: { ...texte('Code', 'Code', ['code equipe', 'reference', 'id']), requis: true, max: 20 },
    nom_fr: { ...texte('Nom en français', 'Naam in het Frans', ['nom', 'nom fr', 'equipe', 'libelle', 'naam fr']), requis: true, max: 100 },
    nom_nl: { ...texte('Nom en néerlandais', 'Naam in het Nederlands', ['nom nl', 'naam', 'naam nl', 'ploeg', 'libelle nl']), max: 100 },
    chef: { ...texte('Chef d’équipe', 'Ploegbaas', ['chef', 'chef equipe', 'responsable']), max: 254, aide: dit('Courriel, ou prénom et nom. La personne a déjà le rôle « Chef d’équipe ».', 'E-mail, of voornaam en naam. De persoon heeft al de rol « Ploegbaas ».') },
    membres: { ...texte('Membres', 'Leden', ['ouvriers', 'agents', 'arbeiders', 'medewerkers']), max: 2000, aide: dit('Séparés par une virgule. L’horaire de l’équipe se règle ensuite à l’écran.', 'Gescheiden door een komma. Het uurrooster van de ploeg stelt u daarna op het scherm in.') },
  },
  exemples: [{ code: 'EX-ELEC', nom_fr: 'Équipe exemple', nom_nl: 'Voorbeeldploeg', chef: 'prenom.nom@exemple.be', membres: 'a.exemple@exemple.be, b.exemple@exemple.be' }],
  preparer: (user) => ({ user, personnes: O.indexPersonnes(user.entiteId), equipes: new Map(getDb().prepare('SELECT id, code, is_active FROM equipes WHERE entite_id = ?').all(user.entiteId).map((q) => [q.code.toLowerCase(), q])) }),
  traiter(ctx, v) {
    const x = ctx.equipes.get(v.code.toLowerCase());
    if (x) return { etat: 'present', id: x.id, code: x.code, actif: x.is_active };
    const { chef, membres, ...reste } = v;
    const q = ctx.enregistrer(S.equipeCreate, sansVide({ ...reste, chef_id: chef ? O.trouverPersonne(ctx.personnes, chef).id : undefined,
      ...(membres && { membres: [...new Set(O.separer(membres).map((m) => O.trouverPersonne(ctx.personnes, m).id))] }) }), (d) => require('../services/equipes').create(ctx.user, d, ctx.canal));
    ctx.equipes.set(q.code.toLowerCase(), { id: q.id, code: q.code, is_active: 1 });
    return { etat: 'cree', id: q.id, code: q.code, avis: [] };
  },
};

/* ---------- Listes de l'administrateur ---------- */

const garde = (m, k, faire) => { if (!m.has(k)) m.set(k, faire()); return m.get(k); };

const serviceType = {
  code: 'services', permission: 'services:gerer', admin: true, module: null, ecran: '/services', champSchema: { valideur_id: 'valideur' },
  titre: dit('Services de l’organisation', 'Diensten van de organisatie'), fichier: dit('modele-services', 'model-diensten'),
  champs: {
    entite: { ...texte('Entité', 'Entiteit', ['organisation', 'organisatie']), max: 200, aide: dit('Son code ou son nom. Vide : l’entité dans laquelle vous travaillez.', 'De code of de naam. Leeg: de entiteit waarin u werkt.') },
    code: { ...texte('Code', 'Code', ['code service', 'reference', 'id']), requis: true, max: 30 },
    nom_fr: { ...texte('Nom en français', 'Naam in het Frans', ['nom', 'nom fr', 'service', 'libelle', 'departement', 'naam fr']), requis: true, max: 150 },
    nom_nl: { ...texte('Nom en néerlandais', 'Naam in het Nederlands', ['nom nl', 'naam', 'naam nl', 'dienst', 'libelle nl']), max: 150 },
    valideur: { ...texte('Chef de service (valideur)', 'Diensthoofd (goedkeurder)', ['valideur', 'chef de service', 'responsable', 'diensthoofd', 'goedkeurder']), max: 254, aide: dit('Courriel, ou prénom et nom. La personne a déjà le rôle « Valideur ».', 'E-mail, of voornaam en naam. De persoon heeft al de rol « Goedkeurder ».') },
  },
  exemples: [{ code: 'EX-SERV', nom_fr: 'Service exemple', nom_nl: 'Voorbeelddienst', valideur: 'prenom.nom@exemple.be' }],
  preparer: (user) => ({
    user, personnes: new Map(), defaut: user.entiteId || getDb().prepare('SELECT entite_id FROM users WHERE id = ?').get(user.id).entite_id,
    entites: O.indexPar(getDb().prepare('SELECT id, code, nom_fr, nom_nl, is_active FROM entites').all(), (e) => [e.code, e.nom_fr, e.nom_nl].map(normaliser)),
  }),
  traiter(ctx, v) {
    const { entite, valideur, ...reste } = v;
    const e = entite ? O.unSeul(ctx.entites.get(normaliser(entite)), entite, dit('Entité', 'Entiteit'), (x) => x.code).id : ctx.defaut;
    if (!e) throw refus('IMPORT_SANS_ENTITE', 'Dites dans quelle entité (colonne « Entité »).', 'Zeg in welke entiteit (kolom « Entiteit »).');
    const x = getDb().prepare('SELECT id, code, is_active FROM services WHERE entite_id = ?').all(e).find((s) => s.code.toLowerCase() === v.code.toLowerCase());
    if (x) return { etat: 'present', id: x.id, code: x.code, actif: x.is_active };
    const s = ctx.enregistrer(S.serviceCreate, sansVide({ ...reste, entite_id: e, valideur_id: valideur ? O.trouverPersonne(garde(ctx.personnes, e, () => O.indexPersonnes(e)), valideur).id : undefined }),
      (d) => require('../services/services').create(ctx.user, d, ctx.canal));
    return { etat: 'cree', id: s.id, code: s.code, avis: [] };
  },
};

const agentType = {
  code: 'agents', permission: 'comptes:gerer', admin: true, rattache: true, module: null, ecran: '/users', nomme: 'courriel', doublon: dit('agent', 'medewerker'), champSchema: { service_id: 'service', lieu_habituel_id: 'lieu' },
  titre: dit('Rattachement des agents (service et lieu de travail)', 'Koppeling van de medewerkers (dienst en werkplek)'), fichier: dit('modele-agents', 'model-medewerkers'),
  champs: {
    courriel: { ...texte('Courriel de l’agent', 'E-mail van de medewerker', ['courriel', 'email', 'mail', 'e mail', 'agent', 'adresse mail', 'upn', 'compte']), requis: true, max: 254, aide: dit('Le compte existe déjà : l’import n’en crée aucun.', 'De account bestaat al: de import maakt er geen aan.') },
    service: { ...texte('Service (code ou nom)', 'Dienst (code of naam)', ['service', 'dienst', 'code service', 'departement']), max: 150, aide: dit('Un service de l’entité de l’agent.', 'Een dienst van de entiteit van de medewerker.') },
    lieu: { ...texte('Lieu de travail habituel (code ou nom)', 'Gewone werkplek (code of naam)', ['lieu', 'lieu habituel', 'lieu de travail', 'bureau', 'batiment', 'werkplek', 'plaats', 'gebouw']), max: 500, aide: dit('Proposé d’office dans ses demandes.', 'Wordt automatisch voorgesteld in zijn aanvragen.') },
  },
  exemples: [{ courriel: 'prenom.nom@exemple.be', service: 'EX-SERV', lieu: 'EX-B1' }],
  preparer: (user) => ({ user, services: new Map(), lieux: new Map() }),
  traiter(ctx, v) {
    const u = getDb().prepare('SELECT id, email, first_name, last_name, entite_id, service_id, lieu_habituel_id, is_active FROM users WHERE lower(email) = ?').get(v.courriel.toLowerCase());
    if (!u) throw refus('IMPORT_AGENT_ABSENT', `Aucun compte pour « ${v.courriel} » : créez-le d'abord, ou attendez sa première connexion.`, `Geen account voor « ${v.courriel} »: maak die eerst aan, of wacht op de eerste aanmelding.`);
    if (!v.service && !v.lieu) throw refus('IMPORT_AGENT_RIEN', 'Donnez un service ou un lieu de travail.', 'Geef een dienst of een werkplek op.');
    if (!u.entite_id) throw refus('IMPORT_AGENT_ENTITE', 'Ce compte n’a pas d’entité de rattachement.', 'Deze account heeft geen entiteit.');
    if (!u.is_active) return { etat: 'present', id: u.id, code: null, actif: 0 };
    const data = {};
    const avis = [];
    if (v.service) {
      const index = garde(ctx.services, u.entite_id, () => O.indexPar(getDb().prepare('SELECT id, code, nom_fr, nom_nl, is_active FROM services WHERE entite_id = ?').all(u.entite_id), (s) => [`c:${s.code.toLowerCase()}`, `n:${normaliser(s.nom_fr)}`, `n:${normaliser(s.nom_nl)}`]));
      const s = O.unSeul(index.get(`c:${v.service.toLowerCase()}`) || index.get(`n:${normaliser(v.service)}`), v.service, dit('Service', 'Dienst'), (x) => x.code);
      if (!u.service_id) { data.service_id = s.id; avis.push(dit(`Service : ${s.nom_fr}.`, `Dienst: ${s.nom_nl}.`)); }
      else if (u.service_id !== s.id) avis.push(dit('Il a déjà un autre service : il le garde. Changez-le à l’écran si besoin.', 'Hij heeft al een andere dienst: die blijft. Wijzig hem zo nodig op het scherm.'));
    }
    if (v.lieu) {
      const l = O.trouverLieu(garde(ctx.lieux, u.entite_id, () => O.indexLieux(u.entite_id)), v.lieu);
      if (!u.lieu_habituel_id) { data.lieu_habituel_id = l.id; avis.push(dit(`Lieu de travail : ${l.nom_fr}.`, `Werkplek: ${l.nom_nl}.`)); }
      else if (u.lieu_habituel_id !== l.id) avis.push(dit('Il a déjà un autre lieu de travail : il le garde.', 'Hij heeft al een andere werkplek: die blijft.'));
    }
    if (!Object.keys(data).length) return { etat: 'present', id: u.id, code: null, actif: 1, avis };
    ctx.enregistrer(S.userUpdate, data, (d) => require('../services/users').update(ctx.user, u.id, d, ctx.canal));
    return { etat: 'cree', id: u.id, code: null, avis };
  },
};

module.exports = { equipes: equipeType, services: serviceType, agents: agentType };
