/**
 * Application installable (0.24.0, étape 20, point 0 ; cahier des charges ERG-10 ; standard v3.3, section 12.7) :
 * manifeste web composé à partir des paramètres de l'instance (nom, organisation, langue par défaut, couleur principale)
 * et icône de l'application réglable par l'administrateur.
 *
 * Icône : trois tailles en PNG carré (180 pixels pour l'écran d'accueil de l'iPhone, 192 et 512 pour le manifeste).
 * Le navigateur de l'administrateur recadre et réduit l'image choisie, puis dépose chaque taille ; le serveur ne fait pas
 * confiance à ce travail : PNG reconnu sur les premiers octets, structure parcourue, métadonnées retirées
 * (images.cleanPhoto), dimensions exactes de la taille annoncée, 512 Ko au plus. Les fichiers vont à côté des photos des
 * lieux (dossier `identite`), donc dans la sauvegarde de `backup.sh`. Sans icône déposée, chaque taille sert l'icône
 * livrée (config/icones). « Revenir à l'icône livrée » efface les fichiers déposés (suppression réelle).
 * Aucune donnée personnelle : l'icône et le manifeste se lisent sans session, comme la page de connexion.
 */
const fs = require('fs');
const path = require('path');
const { AppError } = require('../envelope');
const { logAudit } = require('../audit');
const { cleanPhoto } = require('../images');
const { PHOTOS_DIR } = require('../config');
const parametres = require('./parametres');

const TAILLES = [180, 192, 512];
const ICONE_MAX_OCTETS = 512 * 1024;
const DOSSIER = path.join(PHOTOS_DIR, 'identite');
const LIVREES = path.join(__dirname, '..', '..', 'config', 'icones');

const deposee = (t) => path.join(DOSSIER, `icone-${t}.png`);
const livree = (t) => path.join(LIVREES, `icone-${t}.png`);

const admin = (user) => { if (!user || user.role !== 'admin') throw new AppError(403, 'FORBIDDEN'); };

function taille(v) {
  const t = Number(v);
  if (!TAILLES.includes(t)) {
    throw new AppError(400, 'VALIDATION', null, { fr: 'Taille d’icône inconnue : 180, 192 ou 512 pixels.', nl: 'Onbekende pictogramgrootte: 180, 192 of 512 pixels.' });
  }
  return t;
}

/**
 * État de l'icône : tailles déposées et version. La version change à chaque dépôt ou retour à l'icône livrée ; elle
 * entre dans l'adresse des icônes du manifeste pour que le téléphone reprenne la nouvelle image.
 */
function etat() {
  const tailles = TAILLES.filter((t) => fs.existsSync(deposee(t)));
  const version = tailles.length ? String(Math.max(...tailles.map((t) => Math.floor(fs.statSync(deposee(t)).mtimeMs)))) : 'livree';
  return { personnalisee: tailles.length > 0, tailles_deposees: tailles, version };
}

/** Fichier à servir pour une taille : l'icône déposée si elle existe, sinon l'icône livrée. */
function fichier(t) {
  const n = taille(t);
  return fs.existsSync(deposee(n)) ? deposee(n) : livree(n);
}

/** Contrôle fait avant la lecture du fichier : administrateur et taille connue (rien n'est lu sinon). */
function avantDepot(user, t) {
  admin(user);
  taille(t);
}

function deposer(user, t, buf, annonce, channel = 'api') {
  admin(user);
  const n = taille(t);
  if (!Buffer.isBuffer(buf) || !buf.length) throw new AppError(400, 'FILE_MISSING');
  if (buf.length > ICONE_MAX_OCTETS) {
    throw new AppError(413, 'PAYLOAD_TOO_LARGE', null, { fr: 'Icône trop lourde : 512 Ko au plus par taille. Choisissez une image plus simple.', nl: 'Pictogram te zwaar: maximaal 512 kB per grootte. Kies een eenvoudiger afbeelding.' });
  }
  const propre = cleanPhoto(buf, annonce);
  if (propre.error === 'FILE_TYPE' || (!propre.error && propre.type !== 'image/png')) {
    throw new AppError(400, 'FILE_TYPE', null, { fr: 'L’icône doit être une image PNG.', nl: 'Het pictogram moet een PNG-afbeelding zijn.' });
  }
  if (propre.error) throw new AppError(400, propre.error);
  if (propre.width !== n || propre.height !== n) {
    throw new AppError(400, 'FILE_INVALID', { largeur: propre.width, hauteur: propre.height },
      { fr: `L’icône de ${n} pixels doit faire exactement ${n} × ${n} pixels.`, nl: `Het pictogram van ${n} pixels moet precies ${n} × ${n} pixels zijn.` });
  }
  fs.mkdirSync(DOSSIER, { recursive: true });
  const cible = deposee(n);
  const avant = fs.existsSync(cible);
  fs.writeFileSync(`${cible}.tmp`, propre.data);
  fs.renameSync(`${cible}.tmp`, cible);
  logAudit(user.id, 'parametre.icone', 'parametre', null, { taille_px: n, octets: propre.data.length, icone_remplacee: avant }, channel);
  return etat();
}

function retirer(user, channel = 'api') {
  admin(user);
  const avant = etat();
  for (const t of TAILLES) if (fs.existsSync(deposee(t))) fs.unlinkSync(deposee(t));
  logAudit(user.id, 'parametre.icone_retiree', 'parametre', null, { tailles_px: avant.tailles_deposees }, channel);
  return etat();
}

/**
 * Nom court (sous l'icône de l'écran d'accueil) : 12 caractères au plus, coupé à la fin d'un mot ; un premier mot plus
 * long est coupé à 12 caractères.
 */
function nomCourt(nom) {
  if (nom.length <= 12) return nom;
  let court = '';
  for (const mot of nom.split(/\s+/)) {
    const essai = court ? `${court} ${mot}` : mot;
    if (essai.length > 12) break;
    court = essai;
  }
  return court || nom.slice(0, 12);
}

/**
 * Manifeste web (W3C Web App Manifest), dans la langue par défaut de l'instance. Nom et organisation viennent des
 * paramètres ; la couleur du thème est la couleur principale de la palette ; l'application s'ouvre à la racine, sans
 * barre d'adresse. Les icônes portent la version de l'icône dans leur adresse.
 */
function manifeste() {
  const s = parametres.instanceSettings();
  const lang = s.app.default_lang === 'nl' ? 'nl' : 'fr';
  const nom = s.app[`name_${lang}`] || s.app.name_fr || 'GMAO';
  const v = etat().version;
  return {
    id: '/',
    name: nom,
    short_name: nomCourt(nom),
    description: s.app[`organisation_${lang}`] || '',
    lang,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: s.theme.primary,
    icons: [192, 512].map((t) => ({ src: `/api/icone/${t}?v=${v}`, sizes: `${t}x${t}`, type: 'image/png', purpose: 'any' })),
  };
}

module.exports = { TAILLES, ICONE_MAX_OCTETS, etat, fichier, avantDepot, deposer, retirer, manifeste, nomCourt };
