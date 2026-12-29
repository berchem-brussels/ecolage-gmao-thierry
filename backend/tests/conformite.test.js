/**
 * 0.37.0 (étape 30 ; REC-05, M-22, standard 16.3) : un test nommé par type de contrôle du registre docs/fr/CONFORMITE.md.
 *   - Les valeurs attendues sont écrites ici à la main, pas relues dans le catalogue : une fréquence ou un article changé
 *     dans la livraison sans relecture du texte fait échouer son test. Chaque ligne porte un exemple d'échéance.
 *   - Le registre (FR, NL, EN) cite chaque type avec son article et dit « à relire » ce qui l'est.
 *   - Aucune fréquence livrée n'est donnée comme validée par le conseiller en prévention.
 * Une valeur de ce fichier ne change qu'après relecture du texte légal.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
require('./helpers');
const { CATALOGUE } = require('../src/services/types-controle');
const { echeanceSuivante } = require('../src/services/preventif');

const DOCS = Object.fromEntries(['fr', 'nl', 'en'].map((l) => [l, fs.readFileSync(path.join(__dirname, '..', '..', 'docs', l, 'CONFORMITE.md'), 'utf8')]));
const RELIRE = { fr: 'À relire', nl: 'Na te lezen', en: 'To be reread' };

// code, article, fréquence, agrément, lu à la source, contrôle du, échéance attendue
const REGLES = [
  ['ELEC-BT', '6.5.2', 5, 'annee', 1, false, '2024-02-29', '2029-02-28'],
  ['ELEC-HT', '6.5', 1, 'annee', 1, false, '2026-03-15', '2027-03-15'],
  ['ASC-AN', '6, § 2, 1°', 1, 'annee', 1, false, '2026-05-04', '2027-05-04'],
  ['ASC-SEM', '6, § 2, 1°', 6, 'mois', 1, false, '2026-08-31', '2027-02-28'],
  ['ASC-TRI', '6, § 2, 2°', 3, 'mois', 1, false, '2026-11-30', '2027-02-28'],
  ['CHAUD-GAZ', '2.2.1, § 2, 3°', 2, 'annee', 1, true, '2026-10-01', '2028-10-01'],
  ['CHAUD-LS', '2.2.1, § 2, 4°', 1, 'annee', 1, true, '2026-10-01', '2027-10-01'],
  ['CLIM-12', '3.1.1', 15, 'annee', 1, true, '2020-06-10', '2035-06-10'],
  ['CLIM-100', '3.1.1', 5, 'annee', 1, true, '2024-06-10', '2029-06-10'],
  ['INC-EXT', 'III.3-22, § 1er', 1, 'annee', 0, true, '2026-01-20', '2027-01-20'],
  ['INC-DET', 'III.3-22, § 1er', 1, 'annee', 0, true, '2026-01-20', '2027-01-20'],
  ['ECL-SEC', 'III.3-11, § 3', null, null, 0, false],
  ['JEUX', '5 et 9', null, null, 0, true],
  ['LEV-AN', '281', 12, 'mois', 1, true, '2026-04-30', '2027-04-30'],
  ['LEV-TRI', '281', 3, 'mois', 1, true, '2026-01-31', '2026-04-30'],
  ['LEGIO', null, null, null, 0, false],
];

for (const [code, article, nombre, unite, agree, lu, fait, echeance] of REGLES) {
  test(`${code} : article, fréquence, agrément, échéance et ligne du registre`, () => {
    const x = CATALOGUE.types.find((y) => y.code === code);
    assert.ok(x, 'livré');
    assert.deepEqual([x.article, x.frequence_nombre, x.frequence_unite, x.organisme_agree, !!x.verifiee_le], [article, nombre, unite, agree, lu]);
    if (nombre) assert.equal(echeanceSuivante(fait, nombre, unite), echeance);
    else assert.ok(x.precision_fr && x.precision_nl, 'l’absence de fréquence est expliquée');
    for (const [l, doc] of Object.entries(DOCS)) {
      const ligne = doc.split('\n').find((y) => y.startsWith(`| ${code} |`));
      assert.ok(ligne, `registre ${l}`);
      if (article) assert.ok(ligne.includes(article), `article au registre ${l}`);
      assert.equal(ligne.includes(`| ${RELIRE[l]} |`), !lu, `lecture à la source au registre ${l}`);
    }
  });
}

test('registre : tous les types livrés et rien d’autre ; une référence sans lecture le dit ; aucune validation livrée', () => {
  assert.deepEqual(CATALOGUE.types.map((x) => x.code).sort(), REGLES.map((r) => r[0]).sort());
  for (const doc of Object.values(DOCS)) assert.equal(doc.split('\n').filter((y) => /^\| [A-Z]+(-[A-Z0-9]+)? \|/.test(y)).length, REGLES.length);
  for (const x of CATALOGUE.types) {
    if (!x.verifiee_le) assert.ok(x.precision_fr, `${x.code} : dit ce qui reste à relire`);
    assert.equal('validee_le' in x, false, `${x.code} : jamais livré comme validé`);
    assert.ok(!x.source_url || /^https:\/\/(\w+\.)?(emploi|werk|employment)\.(belgique|belgie|belgium)\.be\/|^https:\/\/(www\.)?werk\.belgie\.be\/|^https:\/\/environnement\.brussels\/|^https:\/\/gallilex\.cfwb\.be\//.test(x.source_url), `${x.code} : source d’une administration`);
  }
  assert.match(DOCS.fr, /ne se déclare pas « conforme »/);
});
