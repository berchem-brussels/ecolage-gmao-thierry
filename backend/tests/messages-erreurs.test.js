/**
 * Messages d'erreur (0.25.0, point 3) : chaque code levé par le serveur (new AppError(statut, 'CODE')) a son texte FR et NL
 * dans src/i18n-server.js, ou le donne lui-même en quatrième argument. Relevé après la 0.25.0 : quinze codes nouveaux et
 * ACTION_EN_COURS (0.24.0) répondaient par leur seul code.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { MESSAGES } = require('../src/i18n-server');

test('tout code d’erreur levé a son message FR et NL (ou un message propre à l’appel)', () => {
  const racine = path.join(__dirname, '..', 'src');
  const fichiers = [];
  const parcourir = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) parcourir(p); else if (f.name.endsWith('.js')) fichiers.push(p); } };
  parcourir(racine);
  const manquants = [];
  for (const f of fichiers) {
    const s = fs.readFileSync(f, 'utf8');
    for (const m of s.matchAll(/new AppError\(\d+, '([A-Z_0-9]+)'([^)]*)\)/g)) {
      const propre = /\{\s*fr:/.test(s.slice(m.index, m.index + 400).split('\n').slice(0, 3).join('\n'));
      if (!MESSAGES[m[1]] && !propre) manquants.push(`${path.relative(racine, f)} : ${m[1]}`);
    }
  }
  assert.deepEqual([...new Set(manquants)], []);
  for (const [code, t] of Object.entries(MESSAGES)) assert.ok(t.fr && t.nl, code);
});
