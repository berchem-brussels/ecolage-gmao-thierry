/**
 * Import d'une liste depuis un fichier CSV ou Excel (0.38.0, étape 32 ; IMP-01, IMP-02 ; standard, sections 13.4 et 17.6).
 *   1. Trois étapes : le fichier est lu (lireFichier, rien n'est gardé) ; la personne dit quelle colonne va où ; les lignes
 *      ainsi rangées sont simulées puis importées. L'écran et le MCP envoient les mêmes lignes au même service.
 *   2. La simulation joue le vrai import dans une transaction, puis l'annule : elle ne peut pas annoncer autre chose que ce que
 *      l'import fera, tant que personne ne change la base entre les deux.
 *   3. Une ligne refusée n'arrête pas les autres : elle s'annule seule et le rapport dit pourquoi, avec son numéro dans le
 *      fichier. Une erreur inattendue du serveur, elle, annule tout l'import.
 *   4. Rejouer un fichier ne crée rien (IMP-02) : une ligne déjà connue est « déjà présente » et reste comme elle est dans
 *      l'application. Un import ne modifie, ne réactive et ne désactive jamais rien.
 *   5. Deux lignes du fichier qui désignent la même chose : la première compte, la seconde est refusée (elle se corrige).
 *   6. Droits : ceux de l'écran de la liste (permission, module allumé, entité active), refaits ici et dans le service appelé.
 *   7. Nom néerlandais absent : refus, ou nom français repris si la personne l'a demandé ; la ligne le dit (LNG-02).
 *   8. Journal : chaque création y est comme à l'écran, plus une ligne « import.liste » (liste et nombres, jamais le contenu).
 */
const ExcelJS = require('exceljs');
const { getDb } = require('../database');
const { AppError, messageOf } = require('../envelope');
const { ajv, nettoyer } = require('../validation');
const { logAudit } = require('../audit');
const { assertActif, estActif } = require('../modules');
const { rolesWith } = require('../roles');
const { TYPES } = require('../imports/types');
const lecture = require('../imports/lecture');
const { morceaux, normaliser, refus, separer } = require('../imports/outils');

const NL_REPRIS = { fr: 'Nom néerlandais repris du français : à traduire.', nl: 'Nederlandse naam overgenomen uit het Frans: te vertalen.' };
const L = (lang, x) => x[lang === 'nl' ? 'nl' : 'fr'];

const aRole = (user, permission) => user.roles.some((r) => rolesWith(permission).includes(r));
/** Le droit de l'écran de la liste, et celui d'importer ; les listes de l'administrateur ne demandent pas de rôle dans l'entité. */
const peut = (user, t) => (t.admin ? user.role === 'admin' : !!user.entiteId && aRole(user, 'imports:utiliser') && aRole(user, t.permission));

function typePour(user, code) {
  if (!user.entiteId && user.role !== 'admin') throw new AppError(403, 'NO_ENTITE');
  if (!Object.prototype.hasOwnProperty.call(TYPES, code)) throw new AppError(404, 'NOT_FOUND');
  const t = TYPES[code];
  if (!peut(user, t)) throw new AppError(403, 'FORBIDDEN');
  if (t.module) assertActif(t.module);
  return t;
}

const valeursListe = (entiteId, liste) => getDb().prepare('SELECT id, code, libelle_fr AS fr, libelle_nl AS nl FROM listes_valeurs WHERE entite_id = ? AND liste = ? AND is_active = 1 ORDER BY ordre, libelle_fr')
  .all(entiteId, liste);

const estListe = (c) => c.type === 'liste' || c.type === 'listes';

/** Description d'une liste importable, pour l'écran et le MCP. */
function decrire(user, t) {
  return {
    code: t.code, titre_fr: t.titre.fr, titre_nl: t.titre.nl, ecran: t.ecran, lignes_max: lecture.LIGNES_MAX, rattache: t.rattache ? 1 : 0,
    champs: Object.entries(t.champs).map(([cle, c]) => ({
      cle, type: c.type, requis: c.requis ? 1 : 0, titre_fr: c.titre.fr, titre_nl: c.titre.nl, mots: c.mots,
      aide_fr: c.aide ? c.aide.fr : null, aide_nl: c.aide ? c.aide.nl : null,
      valeurs: c.type === 'choix' ? c.valeurs.map(({ code, fr, nl }) => ({ code, fr, nl }))
        : estListe(c) ? valeursListe(user.entiteId, c.liste).map(({ code, fr, nl }) => ({ code, fr, nl })) : null,
    })),
  };
}

/** Listes que la personne peut importer dans l'entité active. */
function list(user) {
  if (!user.entiteId && user.role !== 'admin') throw new AppError(403, 'NO_ENTITE');
  const permis = Object.values(TYPES).filter((t) => peut(user, t));
  if (!permis.length) throw new AppError(403, 'FORBIDDEN');
  return permis.filter((t) => !t.module || estActif(t.module)).map((t) => decrire(user, t));
}

/** Contrôle fait avant la lecture du corps : un refus ne lit aucun octet. */
const peutImporter = (user, code) => { typePour(user, code); };

async function lireFichier(user, code, buf, options) {
  typePour(user, code);
  return lecture.lire(buf, options);
}

/* ---------- Valeurs d'une ligne ---------- */

const invalide = (fr, nl) => new AppError(400, 'IMPORT_VALEUR', undefined, { fr, nl });

/** Date écrite JJ/MM/AAAA (ou - ou .) ou AAAA-MM-JJ ; null si ce n'est pas un jour du calendrier. */
function dateDe(s) {
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(s);
  let a; let mo; let j;
  if (m) [, a, mo, j] = m.map(Number);
  else {
    m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(s);
    if (!m) return null;
    [, j, mo, a] = m.map(Number);
  }
  const d = new Date(Date.UTC(a, mo - 1, j));
  return a >= 1900 && a <= 2100 && d.getUTCMonth() === mo - 1 && d.getUTCDate() === j ? d.toISOString().slice(0, 10) : null;
}

/** Nombre écrit « 1 234,5 » ou « 1234.5 » ; null sinon (« 1.234,5 » compris, sans deviner). */
function nombreDe(s) {
  const x = s.replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
  return /^-?\d+(\.\d+)?$/.test(x) ? Number(x) : null;
}

/** Tables de reconnaissance des choix et des listes, préparées une fois par import. */
function reconnaissances(user, t) {
  const out = {};
  for (const [cle, c] of Object.entries(t.champs)) {
    if (c.type === 'choix') out[cle] = new Map(c.valeurs.flatMap((v) => [v.code, v.fr, v.nl, ...v.mots].map((m) => [normaliser(m), v.code])));
    if (estListe(c)) {
      out[cle] = new Map();
      // Le code d'abord, puis les libellés : un libellé ne prend jamais la place du code d'une autre valeur.
      const valeurs = valeursListe(user.entiteId, c.liste);
      for (const v of valeurs) out[cle].set(normaliser(v.code), v.id);
      for (const v of valeurs) for (const m of [v.fr, v.nl]) if (!out[cle].has(normaliser(m))) out[cle].set(normaliser(m), v.id);
    }
  }
  return out;
}

/** Texte des cellules → valeurs typées ; une case vide prend la valeur « si vide », sinon rien. */
function convertir(t, connus, brut, defauts) {
  const v = {};
  for (const [cle, c] of Object.entries(t.champs)) {
    const s = String(brut[cle] ?? '').trim() || String(defauts[cle] ?? '').trim();
    if (!s) {
      if (c.requis) throw invalide(`« ${c.titre.fr} » est vide.`, `« ${c.titre.nl} » is leeg.`);
      continue;
    }
    if (c.type === 'texte') {
      if (s.length > c.max) throw invalide(`« ${c.titre.fr} » dépasse ${c.max} caractères.`, `« ${c.titre.nl} » is langer dan ${c.max} tekens.`);
      v[cle] = s;
    } else if (c.type === 'nombre') {
      v[cle] = nombreDe(s);
      if (v[cle] === null) throw invalide(`« ${c.titre.fr} » : « ${s} » n'est pas un nombre.`, `« ${c.titre.nl} »: « ${s} » is geen getal.`);
    } else if (c.type === 'date') {
      v[cle] = dateDe(s);
      if (v[cle] === null) throw invalide(`« ${c.titre.fr} » : « ${s} » n'est pas une date (écrivez JJ/MM/AAAA).`, `« ${c.titre.nl} »: « ${s} » is geen datum (schrijf DD/MM/JJJJ).`);
    } else {
      // Plusieurs valeurs : la cellule entière d'abord, un libellé peut contenir une virgule.
      const plusieurs = c.type === 'listes' && !connus[cle].has(normaliser(s));
      const ids = (plusieurs ? separer(s) : [s]).map((x) => ({ x, id: connus[cle].get(normaliser(x)) }));
      const inconnu = ids.find((x) => x.id === undefined);
      v[cle] = c.type === 'listes' ? [...new Set(ids.map((x) => x.id))] : ids[0] && ids[0].id;
      if (inconnu) {
        throw estListe(c)
          ? invalide(`« ${c.titre.fr} » : « ${inconnu.x} » n'est pas dans la liste de l'entité (écran Listes de valeurs).`, `« ${c.titre.nl} »: « ${inconnu.x} » staat niet in de lijst van de entiteit (scherm Waardelijsten).`)
          : invalide(`« ${c.titre.fr} » : « ${inconnu.x} » n'est pas reconnu (${c.valeurs.map((x) => x.fr).join(', ')}).`, `« ${c.titre.nl} »: « ${inconnu.x} » wordt niet herkend (${c.valeurs.map((x) => x.nl).join(', ')}).`);
      }
    }
  }
  return v;
}

const verificateurs = new Map();
/** Passe par le schéma de la route de création, puis par son service : aucune règle propre à l'import. */
function enregistrerPour(t) {
  return (schema, data, creer) => {
    if (!verificateurs.has(schema)) verificateurs.set(schema, ajv.compile(schema));
    const check = verificateurs.get(schema);
    const propre = nettoyer(data);
    if (!check(propre)) {
      const cle = (check.errors[0].instancePath || '').split('/')[1] || check.errors[0].params?.missingProperty || '';
      const c = t.champs[cle] || t.champs[(t.champSchema || {})[cle]];
      throw c ? invalide(`« ${c.titre.fr} » n'est pas valable${cle === 'code' ? ` (lettres sans accent, chiffres, . _ + - ; ${c.max} caractères au plus)` : ''}.`,
        `« ${c.titre.nl} » is niet geldig${cle === 'code' ? ` (letters zonder accent, cijfers, . _ + -; hoogstens ${c.max} tekens)` : ''}.`) : new AppError(400, 'VALIDATION');
    }
    return creer(propre);
  };
}

/* ---------- Import ---------- */

const ANNULE = Symbol('simulation');

/**
 * Joue l'import. `lignes` : [{ ligne: numéro dans le fichier, valeurs: { champ: texte } }] ; `si_vide` : valeur d'un champ
 * quand la case est vide ; `nl_depuis_fr` : 1 pour reprendre le nom français (règle 7).
 */
function jouer(user, code, { lignes, si_vide: defauts = {}, nl_depuis_fr: nlRepris = 0 }, { simulation, canal = 'api' }) {
  const t = typePour(user, code);
  for (const o of [defauts, ...lignes.map((l) => l.valeurs)]) for (const k of Object.keys(o)) if (!Object.prototype.hasOwnProperty.call(t.champs, k)) throw new AppError(400, 'VALIDATION', [k]);
  const lang = user.lang;
  const connus = reconnaissances(user, t);
  const rapport = new Map();
  const noter = (l, r) => rapport.set(l.rang, {
    ligne: l.ligne, etat: r.etat, id: simulation && r.etat === 'cree' ? null : r.id ?? null, code: r.code ?? (l.v && l.v.code) ?? null,
    nom: (l.v && !t.nomme && (lang === 'nl' ? l.v.nom_nl || l.v.nom_fr : l.v.nom_fr)) || String(l.valeurs[t.nomme] || l.valeurs.nom_fr || l.valeurs.nom_nl || ''), messages: r.messages || [],
  });
  const refuser = (l, e) => {
    if (!(e instanceof AppError) || e.status >= 500) throw e;
    noter(l, { etat: 'refuse', messages: [messageOf(lang, e)] });
  };

  // 0.38.1 (recette de la 0.38.0, D3) : un parent présent dans le fichier mais pas créé se dit, avec le numéro de sa ligne.
  const parentPasCree = (l, e) => {
    const parent = t.parent && ['IMPORT_LIEU_ABSENT', 'IMPORT_PRINCIPAL_ABSENT'].includes(e.code) && t.parent(l.v);
    if (!parent) return e;
    const m = morceaux(parent).map(normaliser);
    const nomme = (x, mot) => ['code', 'nom_fr', 'nom_nl'].some((k) => normaliser(x.valeurs[k] || '') === mot);
    const au = lignes.findIndex((x, rang) => {
      if (rang === l.rang || !nomme(x, m[m.length - 1]) || ['cree', 'present'].includes(rapport.get(rang)?.etat)) return false;
      const dans = morceaux(x.valeurs.dans || '').map(normaliser);
      return m.length < 2 || !dans.length || dans[dans.length - 1] === m[m.length - 2];
    });
    if (au < 0) return e;
    return refus('IMPORT_PARENT_REFUSE', `« ${parent} » est à la ligne ${lignes[au].ligne} du fichier, mais cette ligne est refusée : corrigez-la d'abord.`,
      `« ${parent} » staat op regel ${lignes[au].ligne} van het bestand, maar die regel is geweigerd: verbeter die eerst.`);
  };

  let attente = [];
  lignes.forEach((brute, rang) => {
    const l = { ...brute, rang };
    try {
      const v = convertir(t, connus, l.valeurs, defauts);
      if (t.champs.nom_nl && !v.nom_nl) {
        if (!nlRepris) throw invalide(`« ${t.champs.nom_nl.titre.fr} » est vide : traduisez-le, ou cochez la reprise du nom français.`, `« ${t.champs.nom_nl.titre.nl} » is leeg: vertaal hem, of vink de overname van de Franse naam aan.`);
        v.nom_nl = v.nom_fr;
        l.repris = true;
      }
      l.v = v;
      attente.push(l);
    } catch (e) { refuser(l, e); }
  });

  if (t.ordre) attente.sort((a, b) => t.ordre(a.v, b.v));

  const db = getDb();
  const executer = db.transaction(() => {
    const ctx = Object.assign(t.preparer(user, attente), { canal, enregistrer: enregistrerPour(t) });
    const vus = new Map();
    const traiter = (l) => {
      try {
        // Le doublon se voit dans la transaction de la ligne : une ligne refusée n'a rien écrit.
        const r = db.transaction(() => {
          const x = t.traiter(ctx, l.v);
          const deja = vus.get(x.id);
          if (deja) {
            const quoi = t.doublon || (x.sans_code ? { fr: 'nom au même endroit', nl: 'naam op dezelfde plek' } : { fr: 'code', nl: 'code' });
            throw invalide(`Même ${quoi.fr} que la ligne ${deja} du fichier${x.sans_code ? ' : donnez un code aux deux pour les distinguer' : ''}.`,
              `Zelfde ${quoi.nl} als regel ${deja} van het bestand${x.sans_code ? ': geef beide een code om ze te onderscheiden' : ''}.`);
          }
          return x;
        })();
        vus.set(r.id, l.ligne);
        const messages = (r.avis || []).map((a) => L(lang, a));
        if (r.etat === 'cree' && l.repris) messages.push(L(lang, NL_REPRIS));
        if (r.etat === 'present' && !r.actif) messages.push(L(lang, { fr: 'Désactivé dans l’application : il le reste.', nl: 'Gedeactiveerd in de toepassing: dat blijft zo.' }));
        noter(l, { ...r, messages });
      } catch (e) { refuser(l, parentPasCree(l, e)); }
    };
    // Les parents avant les enfants, quel que soit l'ordre du fichier ; ce qui s'attend en rond passe tel quel et se fait refuser.
    while (attente.length) {
      const enAttente = { codes: new Map(), noms: new Map() };
      const compter = (m, k, n) => { if (k) m.set(k, (m.get(k) || 0) + n); };
      const noms = (l) => new Set([normaliser(l.v.nom_fr), normaliser(l.v.nom_nl)]);
      for (const l of attente) { compter(enAttente.codes, (l.v.code || '').toLowerCase(), 1); for (const n of noms(l)) compter(enAttente.noms, n, 1); }
      for (const [k, n] of enAttente.codes) if (!n) enAttente.codes.delete(k);
      const suite = [];
      for (const l of attente) {
        if (t.attend && t.attend(ctx, l.v, enAttente)) { suite.push(l); continue; }
        traiter(l);
        const c = (l.v.code || '').toLowerCase();
        compter(enAttente.codes, c, -1);
        if (c && enAttente.codes.get(c) <= 0) enAttente.codes.delete(c);
        for (const n of noms(l)) compter(enAttente.noms, n, -1);
      }
      if (suite.length === attente.length) { suite.forEach(traiter); break; }
      attente = suite;
    }
    if (simulation) throw ANNULE;
    const n = compte();
    logAudit(user.id, 'import.liste', null, null, { liste: code, lignes: lignes.length, crees: n.crees, presents: n.presents, refuses: n.refuses }, canal, user.entiteId);
  });
  function compte() {
    const n = { crees: 0, presents: 0, refuses: 0 };
    for (const r of rapport.values()) n[{ cree: 'crees', present: 'presents', refuse: 'refuses' }[r.etat]] += 1;
    return n;
  }
  try { executer(); } catch (e) { if (e !== ANNULE) throw e; }
  return {
    type: code, simulation: simulation ? 1 : 0, total: lignes.length, ...compte(),
    lignes: [...rapport.entries()].sort((a, b) => a[0] - b[0]).map(([, r]) => r),
  };
}

const simuler = (user, code, data, canal = 'api') => jouer(user, code, data, { simulation: true, canal });
const executer = (user, code, data, canal = 'api') => jouer(user, code, data, { simulation: false, canal });

/* ---------- Modèle à remplir ---------- */

/** Classeur modèle : une feuille à remplir (titres et exemples), une feuille qui explique chaque colonne et ses valeurs. */
async function modele(user, code) {
  const t = typePour(user, code);
  const lang = user.lang;
  const d = decrire(user, t);
  const wb = new ExcelJS.Workbook();
  wb.creator = 'GMAO';
  const ws = wb.addWorksheet(L(lang, { fr: 'À remplir', nl: 'In te vullen' }), { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = d.champs.map((c) => ({ header: `${lang === 'nl' ? c.titre_nl : c.titre_fr}${c.requis ? ' *' : ''}`, key: c.cle, width: Math.max(16, Math.min(36, (lang === 'nl' ? c.titre_nl : c.titre_fr).length + 4)), style: { numFmt: '@' } }));
  ws.getRow(1).font = { bold: true };
  for (const e of t.exemples) {
    ws.addRow(Object.fromEntries(d.champs.map((c) => {
      const v = c.valeurs && c.valeurs.find((x) => x.code === e[c.cle]);
      return [c.cle, v ? v[lang === 'nl' ? 'nl' : 'fr'] : e[c.cle] ?? ''];
    }))).font = { italic: true, color: { argb: 'FF595959' } };
  }
  const aide = wb.addWorksheet(L(lang, { fr: 'Explications', nl: 'Uitleg' }));
  aide.columns = [{ header: L(lang, { fr: 'Colonne', nl: 'Kolom' }), width: 40 }, { header: L(lang, { fr: 'Obligatoire', nl: 'Verplicht' }), width: 14 },
    { header: L(lang, { fr: 'À savoir', nl: 'Goed om te weten' }), width: 60 }, { header: L(lang, { fr: 'Valeurs admises', nl: 'Toegelaten waarden' }), width: 70 }];
  aide.getRow(1).font = { bold: true };
  for (const c of d.champs) {
    const type = c.type === 'date' ? L(lang, { fr: 'Date JJ/MM/AAAA. ', nl: 'Datum DD/MM/JJJJ. ' }) : c.type === 'nombre' ? L(lang, { fr: 'Nombre. ', nl: 'Getal. ' }) : '';
    aide.addRow([lang === 'nl' ? c.titre_nl : c.titre_fr, c.requis ? L(lang, { fr: 'Oui', nl: 'Ja' }) : '', `${type}${(lang === 'nl' ? c.aide_nl : c.aide_fr) || ''}`,
      `${c.type === 'listes' ? L(lang, { fr: 'Plusieurs valeurs possibles, séparées par une virgule : ', nl: 'Meerdere waarden mogelijk, gescheiden door een komma: ' }) : ''}${(c.valeurs || []).map((v) => v[lang === 'nl' ? 'nl' : 'fr']).join(', ')}`]).alignment = { wrapText: true, vertical: 'top' };
  }
  aide.addRow([]);
  aide.addRow([L(lang, { fr: 'Effacez les lignes d’exemple (en italique) avant de remplir.', nl: 'Wis de voorbeeldregels (cursief) voor u invult.' })]).font = { bold: true };
  return { buffer: Buffer.from(await wb.xlsx.writeBuffer()), fichier: `${L(lang, t.fichier)}.xlsx`, lignes: t.exemples.length, type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
}

module.exports = { list, peutImporter, lireFichier, simuler, executer, modele, dateDe, nombreDe };
