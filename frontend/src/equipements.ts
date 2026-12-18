/**
 * Équipements en arbre côté interface (0.35.0, étape 27, point 1 ; REF-05). Les règles font foi côté serveur
 * (services/equipements.js) ; elles servent ici à ne proposer que les gestes permis.
 */
export type Criticite = 'basse' | 'moyenne' | 'haute';
export type StatutEquipement = 'en_service' | 'hors_service' | 'reforme';

export interface LieuChemin { id: number; code: string; nom_fr: string; nom_nl: string; nature?: string }

export interface Equipement {
  id: number; entite_id: number; lieu_id: number; parent_id: number | null; code: string; nom_fr: string; nom_nl: string;
  categorie_id: number | null; categorie_code: string | null; categorie_libelle_fr: string | null; categorie_libelle_nl: string | null;
  marque: string | null; modele: string | null; numero_serie: string | null; mise_en_service: string | null; garantie_fin: string | null;
  fournisseur_id: number | null; fournisseur_nom: string | null; fournisseur_texte: string | null;
  criticite: Criticite; statut: StatutEquipement; has_photo: number; photo_at: string | null;
  lieu_code: string; lieu_nom_fr: string; lieu_nom_nl: string; lieu_nature: string;
  parent_code: string | null; parent_nom_fr: string | null; parent_nom_nl: string | null;
  nb_sous_equipements: number; sous_garantie: 0 | 1 | null; chemin: LieuChemin[];
  is_active: number; motif_desactivation: string | null; is_demo: number; created_at: string; updated_at: string;
  /** Fiche seulement : parents du plus haut au direct, sous-équipements directs. */
  parents?: LieuChemin[]; sous_equipements?: Equipement[];
}

export const CRITICITES: Criticite[] = ['basse', 'moyenne', 'haute'];
export const STATUTS_EQUIPEMENT: StatutEquipement[] = ['en_service', 'hors_service', 'reforme'];
/** Natures de lieu qui reçoivent un équipement (jamais un site). */
export const NATURES_EQUIPEMENT = ['batiment', 'niveau', 'local'];
/** Trois niveaux au plus : équipement, sous-équipement, pièce. */
export const PROFONDEUR_MAX = 3;
export const COULEUR_CRITICITE: Record<Criticite, string> = { basse: 'default', moyenne: 'blue', haute: 'red' };

const nom = (o: { nom_fr: string; nom_nl: string }, lang: string) => (lang === 'nl' ? o.nom_nl : o.nom_fr);

/** « CH-01 · Chaudière principale ». */
export const nomEquipement = (e: { code: string; nom_fr: string; nom_nl: string }, lang: string) => `${e.code} · ${nom(e, lang)}`;

/** Lieu d'un équipement, du bâtiment au local : « EQ-A › EQ-A-SS › EQ-A-SS-01 · Chaufferie ». */
export function ouEquipement(e: Pick<Equipement, 'chemin' | 'lieu_code' | 'lieu_nom_fr' | 'lieu_nom_nl'>, lang: string): string {
  const c = (e.chemin || []).filter((l) => l.nature !== 'site');
  if (!c.length) return `${e.lieu_code} · ${lang === 'nl' ? e.lieu_nom_nl : e.lieu_nom_fr}`;
  return [...c.slice(0, -1).map((l) => l.code), `${c[c.length - 1].code} · ${nom(c[c.length - 1], lang)}`].join(' › ');
}

export type Noeud = Equipement & { children?: Noeud[] };

/** Range une liste à plat en arbre (parent_id) ; un équipement dont le parent n'est pas dans la liste reste en tête. */
export function enArbre(rows: Equipement[]): Noeud[] {
  const parId = new Map<number, Noeud>(rows.map((r) => [r.id, { ...r }]));
  const racines: Noeud[] = [];
  for (const n of parId.values()) {
    const p = n.parent_id ? parId.get(n.parent_id) : undefined;
    if (p) (p.children ||= []).push(n); else racines.push(n);
  }
  return racines;
}
