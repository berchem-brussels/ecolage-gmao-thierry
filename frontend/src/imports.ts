/**
 * Imports CSV et Excel côté interface (0.38.0, étape 32 ; IMP-01) : types de l'API, colonnes reconnues d'office, lignes rangées
 * envoyées à la simulation puis à l'import, rapport à télécharger. Le serveur refait tous les contrôles.
 */
export interface ChampImport {
  cle: string; type: 'texte' | 'nombre' | 'date' | 'choix' | 'liste' | 'listes'; requis: 0 | 1; titre_fr: string; titre_nl: string; mots: string[];
  aide_fr: string | null; aide_nl: string | null; valeurs: { code: string; fr: string; nl: string }[] | null;
}
export interface TypeImport { code: string; titre_fr: string; titre_nl: string; ecran: string; lignes_max: number; /** 1 : l'import complète des fiches existantes (agents) au lieu d'en créer. */ rattache?: 0 | 1; champs: ChampImport[] }
export interface LigneFichier { n: number; c: string[] }
export interface FichierLu { feuilles: string[]; feuille: number; lignes: LigneFichier[] }
export type EtatLigne = 'cree' | 'present' | 'refuse';
export interface LigneRapport { ligne: number; etat: EtatLigne; id: number | null; code: string | null; nom: string; messages: string[] }
export interface Rapport { type: string; simulation: 0 | 1; total: number; crees: number; presents: number; refuses: number; lignes: LigneRapport[] }
export interface Envoi { lignes: { ligne: number; valeurs: Record<string, string> }[]; si_vide: Record<string, string>; nl_depuis_fr: 0 | 1 }

/** Minuscules, sans accents ni ponctuation, comme le serveur. */
export const simplifier = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Rang de la ligne des titres : la première qui a au moins deux cases remplies (un titre de document peut la précéder). */
export function rangTitres(lignes: LigneFichier[]): number {
  const i = lignes.findIndex((l) => l.c.filter(Boolean).length >= 2);
  return i < 0 ? 0 : i;
}

/** Colonne proposée pour chaque champ : titre exact d'abord, mots voisins ensuite ; une colonne ne sert qu'une fois. */
export function proposer(champs: ChampImport[], titres: string[]): Record<string, number> {
  const noms = titres.map(simplifier);
  const pris = new Set<number>();
  const out: Record<string, number> = {};
  for (const mots of [(c: ChampImport) => [c.titre_fr, c.titre_nl, c.cle], (c: ChampImport) => c.mots]) {
    for (const c of champs) {
      if (c.cle in out) continue;
      for (const m of mots(c).map(simplifier)) {
        const i = noms.findIndex((n, k) => n !== '' && n === m && !pris.has(k));
        if (i >= 0) { out[c.cle] = i; pris.add(i); break; }
      }
    }
  }
  return out;
}

/** Lignes de données rangées par champ ; une ligne dont aucune colonne choisie n'est remplie est passée. */
export function ranger(lignes: LigneFichier[], titres: number, colonnes: Record<string, number>): Envoi['lignes'] {
  return lignes.slice(titres + 1).map((l) => ({
    ligne: l.n, valeurs: Object.fromEntries(Object.entries(colonnes).map(([k, i]) => [k, l.c[i] || '']).filter(([, v]) => v !== '')),
  })).filter((l) => Object.keys(l.valeurs).length > 0);
}

/** Rapport en CSV pour Excel ; une apostrophe protège une valeur qui commencerait comme une formule. */
export function csvRapport(titres: string[], lignes: string[][]): Blob {
  const cellule = (v: string) => { const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return new Blob([`\ufeff${[titres, ...lignes].map((l) => l.map(cellule).join(';')).join('\r\n')}\r\n`], { type: 'text/csv;charset=utf-8' });
}

export const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
/** Type annoncé selon le nom : Windows en donne plusieurs à un CSV, ou aucun. */
export const typeFichier = (nom: string) => (/\.xlsx$/i.test(nom) ? XLSX : /\.(csv|txt)$/i.test(nom) ? 'text/csv' : 'application/octet-stream');
