/**
 * 0.34.0 (point 3 ; défaut mineur de la recette de la 0.33.1) : un guillemet ne reste jamais seul en bout ou en début de
 * ligne dans les notes de version (fenêtre « Nouveautés » et Aide, Nouveautés) : espaces insécables posés à l'affichage.
 */
import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { insecables } from '../typo';

describe('espaces insécables', () => {
  it('après « et avant », fine insécable avant ; ? ! et insécable avant :', () => {
    expect(insecables('coche « Installation de la salle », pour ; quoi ? oui ! Planning : x'))
      .toBe('coche « Installation de la salle », pour ; quoi ? oui ! Planning : x');
    expect(insecables('Werkbon: « Klaar tegen »')).toBe('Werkbon: « Klaar tegen »');
    expect(insecables('')).toBe('');
  });

  it('notes livrées : après le traitement, aucune espace ordinaire ne touche un guillemet (FR et NL, toutes les versions)', () => {
    const notes = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), '..', 'backend', 'config', 'notes-version.json'), 'utf8')).notes;
    const fautes: string[] = [];
    for (const n of notes) {
      for (const l of n.lignes) {
        for (const lang of ['fr', 'nl'] as const) {
          const x = insecables(l[lang]);
          if (/« |\s»(?<! »)| ;| :|« $/.test(x.replace(/ /g, '_'))) fautes.push(`${n.version} ${lang} ${l[lang]}`);
        }
      }
    }
    expect(fautes).toEqual([]);
  });

  it('la fenêtre « Nouveautés » et l’Aide passent les lignes par insecables()', () => {
    for (const f of ['src/components/NouveautesModal.tsx', 'src/pages/HelpPage.tsx']) {
      expect(fs.readFileSync(path.resolve(process.cwd(), f), 'utf8'), f).toMatch(/insecables\(lang === 'nl' \? l\.nl : l\.fr\)/);
    }
  });
});
