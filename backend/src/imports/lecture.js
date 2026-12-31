/**
 * Lecture d'un fichier reçu pour un import (0.38.0, étape 32, point 1 ; IMP-01 ; standard, sections 10.2 et 13.4).
 * Première lecture d'un classeur Excel reçu par l'application : le fichier est jugé avant d'être confié à `exceljs`.
 *   1. Le contenu décide, jamais le nom ni le type annoncé : classeur Excel (.xlsx), sinon texte (CSV). Un ancien .xls, un
 *      fichier protégé par mot de passe et un classeur à macros sont refusés, avec la marche à suivre.
 *   2. Un .xlsx est un zip : chaque élément est décompressé ici avec un plafond, avant exceljs. Un petit fichier qui se
 *      déplie en centaines de mégaoctets est refusé sans remplir la mémoire (mesuré : 2,2 Mo dépliés en 41 Mo, 600 Mo de
 *      mémoire et 4 s pour exceljs).
 *   3. Les validations, fusions et mises en forme conditionnelles ne sont pas lues : exceljs les développe cellule par
 *      cellule, et une seule plage « toute la colonne » suffit à bloquer le serveur.
 *   4. Seules les valeurs sont lues : résultat enregistré d'une formule, jamais son calcul ; date en AAAA-MM-JJ.
 *   5. CSV : UTF-8 (avec ou sans marque), UTF-16 ou Windows-1252 ; séparateur « ; », « , » ou tabulation reconnu sur les
 *      premières lignes ; guillemets doublés et retours à la ligne entre guillemets admis.
 *   6. Rien n'est gardé : ni fichier sur le disque, ni ligne en base.
 */
const zlib = require('zlib');
const ExcelJS = require('exceljs');
const { AppError } = require('../envelope');

const FICHIER_MAX = 2 * 1024 * 1024;
const DEPLIE_MAX = 16 * 1024 * 1024;
const ENTREES_MAX = 300;
const LIGNES_MAX = 2000;
const COLONNES_MAX = 60;
const CELLULE_MAX = 2000;
const FEUILLES_MAX = 20;
const IGNORES = ['dataValidations', 'mergeCells', 'conditionalFormatting', 'extLst', 'hyperlinks', 'drawing', 'legacyDrawing', 'tableParts', 'picture', 'cols'];

/** Éléments du zip, lus dans son répertoire central : [{ nom, methode, compresse, debut }]. */
function entrees(buf) {
  let fin = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i -= 1) if (buf.readUInt32LE(i) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new AppError(400, 'IMPORT_ILLISIBLE');
  const nombre = buf.readUInt16LE(fin + 10);
  if (nombre > ENTREES_MAX) throw new AppError(400, 'IMPORT_TROP_LOURD');
  const out = [];
  let p = buf.readUInt32LE(fin + 16);
  for (let k = 0; k < nombre; k += 1) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new AppError(400, 'IMPORT_ILLISIBLE');
    const n = buf.readUInt16LE(p + 28);
    const local = buf.readUInt32LE(p + 42);
    if (buf.readUInt32LE(local) !== 0x04034b50) throw new AppError(400, 'IMPORT_ILLISIBLE');
    out.push({
      nom: buf.toString('utf8', p + 46, p + 46 + n), methode: buf.readUInt16LE(p + 10), compresse: buf.readUInt32LE(p + 20),
      debut: local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28),
    });
    p += 46 + n + buf.readUInt16LE(p + 30) + buf.readUInt16LE(p + 32);
  }
  return out;
}

/** Règle 2 : déplie chaque élément sous un plafond commun ; refuse macros, objets et déclarations DOCTYPE. */
function controlerClasseur(buf) {
  let total = 0;
  let liste;
  try { liste = entrees(buf); } catch (e) { throw e instanceof AppError ? e : new AppError(400, 'IMPORT_ILLISIBLE'); }
  if (!liste.some((e) => e.nom === 'xl/workbook.xml')) throw new AppError(400, 'IMPORT_FORMAT');
  for (const e of liste) {
    if (/vbaProject\.bin$|^xl\/(activeX|embeddings)\//i.test(e.nom)) throw new AppError(400, 'IMPORT_MACROS');
    const brut = buf.subarray(e.debut, e.debut + e.compresse);
    let contenu;
    if (e.methode === 0) contenu = brut;
    else if (e.methode === 8) {
      try { contenu = zlib.inflateRawSync(brut, { maxOutputLength: Math.max(1, DEPLIE_MAX - total) }); } catch (err) {
        throw new AppError(400, err.code === 'ERR_BUFFER_TOO_LARGE' ? 'IMPORT_TROP_LOURD' : 'IMPORT_ILLISIBLE');
      }
    } else throw new AppError(400, 'IMPORT_ILLISIBLE');
    total += contenu.length;
    if (total > DEPLIE_MAX) throw new AppError(400, 'IMPORT_TROP_LOURD');
    if (/\.(xml|rels|vml)$/i.test(e.nom) && contenu.includes('<!DOCTYPE')) throw new AppError(400, 'IMPORT_ILLISIBLE');
  }
}

/** Texte d'une valeur de cellule exceljs (règle 4). */
function texteDe(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : v.toISOString().slice(0, 10);
  if (typeof v === 'boolean') return v ? 'oui' : 'non';
  if (typeof v === 'number') return String(Math.round(v * 1e9) / 1e9);
  if (typeof v === 'object') {
    if (v.error) return '';
    if (Array.isArray(v.richText)) return v.richText.map((r) => r.text || '').join('');
    if (v.text !== undefined) return texteDe(v.text);
    if ('formula' in v || 'sharedFormula' in v) return texteDe(v.result);
    return '';
  }
  return String(v);
}
/** Espaces retirés (insécables compris) ; l'apostrophe que nos exports CSV mettent devant une formule possible aussi. */
const propre = (s) => String(s).replace(/\u0000/g, '').replace(/^[\s\u00a0\ufeff]+|[\s\u00a0]+$/g, '').replace(/^'(?=[=+\-@])/, '');

/** Lignes non vides, bornées ; numéro de ligne du fichier gardé pour le rapport. */
function borner(lignes) {
  const out = [];
  let colonnes = 0;
  for (const { n, c } of lignes) {
    const cellules = c.map(propre);
    while (cellules.length && !cellules[cellules.length - 1]) cellules.pop();
    if (!cellules.length) continue;
    if (cellules.length > COLONNES_MAX) throw new AppError(400, 'IMPORT_COLONNES');
    if (cellules.some((x) => x.length > CELLULE_MAX)) throw new AppError(400, 'IMPORT_CELLULE', undefined, { fr: `Ligne ${n} : une case dépasse ${CELLULE_MAX} caractères.`, nl: `Regel ${n}: een cel is langer dan ${CELLULE_MAX} tekens.` });
    // Le plafond compte les lignes de données ; les titres et quelques lignes d'en-tête passent en plus.
    if (out.length >= LIGNES_MAX + 20) throw new AppError(400, 'IMPORT_LIGNES');
    colonnes = Math.max(colonnes, cellules.length);
    out.push({ n, c: cellules });
  }
  if (!out.length) throw new AppError(400, 'IMPORT_VIDE');
  for (const l of out) while (l.c.length < colonnes) l.c.push('');
  return out;
}

async function lireClasseur(buf, feuille) {
  controlerClasseur(buf);
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(buf, { ignoreNodes: IGNORES }); } catch (e) { throw new AppError(400, 'IMPORT_ILLISIBLE'); }
  const visibles = wb.worksheets.filter((w) => w.state === 'visible' || !w.state).slice(0, FEUILLES_MAX);
  if (!visibles.length) throw new AppError(400, 'IMPORT_VIDE');
  const ws = visibles[feuille];
  if (!ws) throw new AppError(400, 'VALIDATION');
  const lignes = [];
  ws.eachRow((row, n) => {
    // Une cellule isolée très à droite ne fait pas parcourir des milliers de colonnes vides.
    if (row.cellCount > COLONNES_MAX && row.actualCellCount) {
      let derniere = 0;
      row.eachCell((cell, k) => { if (propre(texteDe(cell.value))) derniere = k; });
      if (derniere > COLONNES_MAX) throw new AppError(400, 'IMPORT_COLONNES');
    }
    const c = [];
    for (let k = 1; k <= Math.min(row.cellCount, COLONNES_MAX); k += 1) c.push(texteDe(row.getCell(k).value));
    lignes.push({ n, c });
  });
  return { feuilles: visibles.map((w) => w.name), feuille, lignes: borner(lignes) };
}

/** Texte d'un CSV selon son encodage (règle 5). */
function decoder(buf) {
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  if (buf.includes(0)) throw new AppError(400, 'IMPORT_FORMAT');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { return new TextDecoder('windows-1252').decode(buf); }
}

/** Cellules d'un CSV ; rend aussi le numéro de la ligne du fichier où commence chaque enregistrement. */
function decouper(texte, sep, max = Infinity) {
  const out = [];
  let c = [];
  let v = '';
  let guillemets = false;
  let ligne = 1;
  let debut = 1;
  const finLigne = () => { c.push(v); out.push({ n: debut, c }); c = []; v = ''; };
  for (let i = 0; i < texte.length; i += 1) {
    const x = texte[i];
    if (x === '\n') ligne += 1;
    if (guillemets) {
      if (x !== '"') v += x;
      else if (texte[i + 1] === '"') { v += '"'; i += 1; } else guillemets = false;
    } else if (x === '"' && !v.trim()) { guillemets = true; v = ''; } else if (x === sep) { c.push(v); v = ''; } else if (x === '\n' || x === '\r') {
      if (x === '\r' && texte[i + 1] === '\n') { i += 1; ligne += 1; } else if (x === '\r') ligne += 1;
      finLigne();
      debut = ligne;
      if (out.length >= max) return out;
    } else v += x;
  }
  if (guillemets) throw new AppError(400, 'IMPORT_GUILLEMET', undefined, { fr: `Un guillemet ouvert à la ligne ${debut} n'est jamais fermé : corrigez le fichier, ou enregistrez-le en Excel.`, nl: `Een aanhalingsteken op regel ${debut} wordt nooit gesloten: verbeter het bestand, of sla het op als Excel.` });
  if (v || c.length) finLigne();
  return out;
}

/** Séparateur qui coupe le plus les dix premières lignes ; à égalité, ou sans aucune coupure, « ; ». */
function separateur(texte) {
  // Excel écrit parfois « sep=; » en première ligne.
  const dit = /^\ufeff?sep=(.)\r?\n/i.exec(texte);
  if (dit) return { sep: dit[1], reste: texte.slice(dit[0].length) };
  let mieux = { sep: ';', note: 0 };
  for (const sep of [';', ',', '\t']) {
    let lignes;
    try { lignes = decouper(texte.slice(0, 20000), sep, 10); } catch (e) { continue; }
    const note = lignes.reduce((n, l) => n + l.c.length - 1, 0);
    if (note > mieux.note) mieux = { sep, note };
  }
  return { sep: mieux.sep, reste: texte };
}

function lireTexte(buf) {
  const texte = decoder(buf).replace(/^\ufeff/, '');
  const { sep, reste } = separateur(texte);
  // Garde-fou avant tout découpage : une ligne de fichier compte au moins un caractère.
  return { feuilles: [], feuille: 0, lignes: borner(decouper(reste, sep, LIGNES_MAX * 5)) };
}

/** Lit le fichier reçu : { feuilles, feuille, lignes: [{ n, c: [texte] }] }. */
async function lire(buf, { feuille = 0 } = {}) {
  if (!Buffer.isBuffer(buf) || !buf.length) throw new AppError(400, 'FILE_MISSING');
  if (buf.length > FICHIER_MAX) throw new AppError(413, 'IMPORT_TROP_LOURD');
  if (buf.length > 4 && buf.readUInt32LE(0) === 0x04034b50) return lireClasseur(buf, feuille);
  // Ancien .xls, ou .xlsx protégé par mot de passe : même enveloppe OLE.
  if (buf.length > 8 && buf.readUInt32BE(0) === 0xd0cf11e0) throw new AppError(400, 'IMPORT_XLS');
  if (buf.toString('latin1', 0, 5) === '%PDF-') throw new AppError(400, 'IMPORT_FORMAT');
  return lireTexte(buf);
}

module.exports = { lire, texteDe, FICHIER_MAX, LIGNES_MAX, COLONNES_MAX, CELLULE_MAX, DEPLIE_MAX };
