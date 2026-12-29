/**
 * Dépendances du serveur (standard v3.2, section 10.2 ; écarts E-24 et E-30).
 * Le verrou ne doit jamais redescendre sous les versions corrigées en 0.7.3 : body-parser (haute, GHSA-27r3-jxmh-p828),
 * fast-uri et qs (modérées). Mise à jour ciblée du verrou, sans `npm audit fix` ni changement de version majeure.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const VERROU = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package-lock.json'), 'utf8')).packages;
const MINIMA = { 'body-parser': '1.20.9', 'fast-uri': '3.1.9', qs: '6.16.2' };
const num = (v) => v.split('.').map(Number);
const auMoins = (v, min) => {
  const [a, b] = [num(v), num(min)];
  for (let i = 0; i < 3; i += 1) if (a[i] !== b[i]) return a[i] > b[i];
  return true;
};

test('verrou du serveur : body-parser, fast-uri et qs aux versions corrigées ou au-delà, à chaque emplacement', () => {
  for (const [nom, min] of Object.entries(MINIMA)) {
    const trouves = Object.entries(VERROU).filter(([k]) => k === `node_modules/${nom}` || k.endsWith(`/node_modules/${nom}`));
    assert.ok(trouves.length >= 1, `${nom} présent dans le verrou`);
    for (const [k, p] of trouves) assert.ok(auMoins(p.version, min), `${k} ${p.version} < ${min}`);
  }
});

test('verrou du serveur : Express reste en version 4 (standard, section 4)', () => {
  assert.equal(num(VERROU['node_modules/express'].version)[0], 4);
});

test('verrou du serveur : `multer` en version 2 (E-16 ; la ligne 1.x est dépréciée par son éditeur), sur busboy', () => {
  assert.equal(num(VERROU['node_modules/multer'].version)[0], 2);
  assert.ok(VERROU['node_modules/busboy'], 'busboy, lecteur multipart de multer');
  assert.ok(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).dependencies.multer.startsWith('^2.'));
});

test('0.17.0 : `nodemailer` en version 10.1.4 ou au-delà (série 8 du standard vulnérable, écart E-48, accord de Renaud attendu)', () => {
  const v = VERROU['node_modules/nodemailer'].version;
  assert.ok(auMoins(v, '10.1.4'), `nodemailer ${v}`);
  assert.ok(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).dependencies.nodemailer.startsWith('^10.'));
});

test('0.9.0 : chaque fichier de test du dossier tests est joué par « npm test » (aucune suite oubliée)', () => {
  const script = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).scripts.test;
  const fichiers = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js'));
  assert.ok(fichiers.length >= 30);
  for (const f of fichiers) assert.ok(script.includes(`tests/${f}`), `${f} absent du script de test`);
});

test('0.28.0 : `unzipper` sous `exceljs` forcé en 0.12.4 ou au-delà, à chaque emplacement (avis haut GHSA-2756-j7rr-9464, E-50, DV-224)', () => {
  // exceljs 4.4.0 demande unzipper ^0.10.11 (Zip Slip, corrigé en 0.12.4, hors de sa plage) : forçage par « overrides ».
  const trouves = Object.entries(VERROU).filter(([k]) => k === 'node_modules/unzipper' || k.endsWith('/node_modules/unzipper'));
  assert.ok(trouves.length >= 1, 'unzipper présent dans le verrou');
  for (const [k, p] of trouves) assert.ok(auMoins(p.version, '0.12.4'), `${k} ${p.version} < 0.12.4`);
  assert.equal(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).overrides?.unzipper, '^0.12.4');
});

test('0.18.0 : `exceljs` du stack en version 4.4.0 ou au-delà (TEC-03 ; `uuid` 8 en dessous, écart E-50)', () => {
  const v = VERROU['node_modules/exceljs'].version;
  assert.ok(auMoins(v, '4.4.0'), `exceljs ${v}`);
  assert.equal(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8')).dependencies.exceljs, '^4.4.0');
});

test('0.37.0 : `react-router` de l’interface en 6.30.6 ou au-delà, toujours en version 6 (E-09 ; standard, section 4)', () => {
  const v = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'package-lock.json'), 'utf8')).packages;
  for (const nom of ['react-router', 'react-router-dom']) {
    const { version } = v[`node_modules/${nom}`];
    assert.ok(auMoins(version, '6.30.6'), `${nom} ${version}`);
    assert.equal(num(version)[0], 6);
  }
  assert.ok(auMoins(v['node_modules/@remix-run/router'].version, '1.23.3'));
});
