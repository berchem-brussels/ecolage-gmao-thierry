/**
 * Fiche fille (GES-10), matrice impact et urgence (PRI-05) et demandes fréquentes (DEM-14) ; 0.26.0, étape 21 B, point 1 :
 * priorité proposée par la matrice et suivie, impact et urgence envoyés ensemble, refus d'un seul ; fiche fille envoyée
 * avec la langue ; raccourcis rendus et choisis, bloc absent sans raccourci.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import QualificationForm from '../components/demandes/QualificationForm';
import FilleForm from '../components/demandes/FilleForm';
import RaccourcisDemande from '../components/demandes/RaccourcisDemande';
import { I18nProvider } from '../contexts/I18nContext';

vi.mock('../contexts/AuthContext', () => {
  const entite = { id: 1, code: 'AA', nom_fr: 'Administration fictive', nom_nl: 'Fictief bestuur', roles: ['agent', 'gestionnaire'] };
  const user = { id: 7, email: 'g@exemple.test', first_name: 'Gil', last_name: 'Gestion', entites: [entite], entite_active_id: 1, preferred_lang: 'fr' };
  return {
    useAuth: () => ({ user, loading: false, isAdmin: false, login: async () => {}, logout: async () => {}, refresh: async () => {}, savePreferences: async () => {},
      setEntite: async () => {}, nouveautesLues: async () => {}, entite, roles: entite.roles }),
    AuthProvider: ({ children }: { children: unknown }) => children,
  };
});

const chemin = [{ id: 1, code: 'MC', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' }, { id: 3, code: 'MC-12', nom_fr: 'Bureau 12', nom_nl: 'Bureau 12' }];
const MATRICE = { personne: { faible: 'P4', moyenne: 'P3', forte: 'P2' }, service: { faible: 'P3', moyenne: 'P3', forte: 'P2' }, batiment: { faible: 'P3', moyenne: 'P2', forte: 'P1' } };
const nature = { id: 11, entite_id: 1, parent_id: 10, niveau: 'nature', code: 'c11', libelle_fr: 'Lampe en panne', libelle_nl: 'Lamp defect', icone: 'ampoule', priorite_effective: 'P3', is_active: 1 };
const ARBRE = { total: 2, domaines: [{ id: 10, entite_id: 1, parent_id: null, niveau: 'domaine', code: 'c10', libelle_fr: 'Éclairage', libelle_nl: 'Verlichting', icone: 'eclair', priorite_effective: 'P3', is_active: 1, natures: [nature] }] };
const D = {
  id: 2, entite_id: 1, numero: 'AA-DI-2026-00002', etat: 'a_qualifier', priorite: 'P3', priorite_proposee: 'P3', danger: 0, categorie_id: 11, lieu_id: 3,
  lieu_code: 'MC-12', lieu_nom_fr: 'Bureau 12', lieu_nom_nl: 'Bureau 12', lieu_chemin: chemin, demandeur_prenom: 'Agathe', demandeur_nom: 'Agent',
  impact: null, urgence: null, matrice: MATRICE, photos_visibles: 1,
};
let appels: { url: string; method: string; body: unknown }[] = [];
let raccourcis: unknown = { modeles: [], habituelles: [] };
beforeEach(() => {
  appels = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    appels.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const page = (data: unknown[]) => ({ data, meta: { envelope: 1 }, pagination: { total: data.length, limit: 200, offset: 0 } });
    const json = url.startsWith('/api/categories/arbre') ? { data: ARBRE, meta: { envelope: 1 } }
      : url.startsWith('/api/priorites') ? page(['P1', 'P2', 'P3', 'P4'].map((code) => ({ code, libelle_fr: code, libelle_nl: code, fin: 10 })))
        : url.startsWith('/api/listes-valeurs') ? page([])
          : url.startsWith('/api/demandes/raccourcis') ? { data: raccourcis, meta: { envelope: 1 } }
            : { data: { ...D, id: 9, numero: 'AA-DI-2026-00009' }, meta: { envelope: 1 } };
    return { ok: true, status: 200, statusText: 'OK', headers: new Headers(), json: async () => json };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const monter = (el: React.ReactNode, lang: 'fr' | 'nl' = 'fr') => render(<I18nProvider defaultLang={lang}><MemoryRouter>{el}</MemoryRouter></I18nProvider>);

describe('matrice impact et urgence (PRI-05)', () => {
  it('impact et urgence proposent la priorité de la matrice, que la priorité suit ; les deux partent sans motif', async () => {
    monter(<QualificationForm d={D as never} onDone={vi.fn()} onCancel={vi.fn()} />);
    await screen.findByText('Priorité proposée : P3');
    fireEvent.click(screen.getByRole('radio', { name: 'Tout un bâtiment' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Forte' }));
    expect(await screen.findByText('Priorité proposée : P1 (selon l’impact et l’urgence)')).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'P1 · P1' })).toBeChecked();
    expect(screen.queryByLabelText(/Motif/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Qualifier' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST')).toBe(true));
    expect(appels.find((a) => a.method === 'POST')!.body).toMatchObject({ priorite: 'P1', impact: 'batiment', urgence: 'forte', motif_priorite: null });
  });

  it('un seul des deux : rien ne part, l’écran le dit ; « Effacer » revient à la catégorie', async () => {
    monter(<QualificationForm d={D as never} onDone={vi.fn()} onCancel={vi.fn()} />);
    await screen.findByText('Priorité proposée : P3');
    fireEvent.click(screen.getByRole('radio', { name: 'Une personne' }));
    fireEvent.click(screen.getByRole('button', { name: 'Qualifier' }));
    expect(await screen.findByText('Choisissez l’impact et l’urgence, ou effacez les deux.')).toBeInTheDocument();
    expect(appels.some((a) => a.method === 'POST')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Effacer l’impact et l’urgence' }));
    await waitFor(() => expect(screen.queryByText('Choisissez l’impact et l’urgence, ou effacez les deux.')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Qualifier' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST')).toBe(true));
    expect(appels.find((a) => a.method === 'POST')!.body).toMatchObject({ priorite: 'P3', impact: null, urgence: null });
  });

  it('sans matrice rendue (lecteur), le bloc n’apparaît pas', async () => {
    monter(<QualificationForm d={{ ...D, matrice: undefined } as never} onDone={vi.fn()} onCancel={vi.fn()} />);
    await screen.findByText('Priorité proposée : P3');
    expect(screen.queryByRole('radio', { name: 'Tout un bâtiment' })).toBeNull();
  });
});

describe('fiche fille (GES-10)', () => {
  it('description obligatoire ; envoi avec la langue, sans lieu ni catégorie par défaut', async () => {
    const onDone = vi.fn();
    monter(<FilleForm d={D as never} arbre={ARBRE.domaines as never} lieux={[]} onDone={onDone} onCancel={vi.fn()} />);
    expect(screen.getByText(/au nom de Agathe Agent, liée à la demande AA-DI-2026-00002/)).toBeInTheDocument();
    const bouton = screen.getByRole('button', { name: 'Créer la fiche fille' });
    expect(bouton).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Travail complémentaire à faire'), { target: { value: 'Remplacer aussi l’interrupteur.' } });
    fireEvent.click(bouton);
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(appels.find((a) => a.method === 'POST')).toEqual({ url: '/api/demandes/2/fille', method: 'POST', body: { description: 'Remplacer aussi l’interrupteur.', langue: 'fr' } });
  });
});

describe('demandes fréquentes (DEM-14)', () => {
  it('modèles et demandes habituelles en boutons ; un clic rend le raccourci choisi', async () => {
    raccourcis = {
      modeles: [{ id: 4, titre_fr: 'Ampoule à remplacer', titre_nl: 'Lamp te vervangen', categorie_id: 11, categorie_libelle_fr: 'Lampe en panne', categorie_libelle_nl: 'Lamp defect', categorie_icone: 'ampoule', description_fr: 'Ampoule grillée :', description_nl: null }],
      habituelles: [{ categorie_id: 11, categorie_libelle_fr: 'Lampe en panne', categorie_libelle_nl: 'Lamp defect', categorie_icone: 'ampoule', lieu_id: 3, lieu_chemin: chemin, nombre: 3 }],
    };
    const onModele = vi.fn();
    const onHabituelle = vi.fn();
    monter(<RaccourcisDemande entiteId={1} onModele={onModele} onHabituelle={onHabituelle} />, 'nl');
    fireEvent.click(await screen.findByRole('button', { name: /Lamp te vervangen/ }));
    expect(onModele).toHaveBeenCalledWith(expect.objectContaining({ id: 4 }));
    fireEvent.click(screen.getByRole('button', { name: /Lamp defect · Gemeentehuis › Bureau 12/ }));
    expect(onHabituelle).toHaveBeenCalledWith(expect.objectContaining({ lieu_id: 3 }));
    expect(screen.getByRole('heading', { name: 'Veelvoorkomende aanvragen' })).toBeInTheDocument();
  });

  it('sans raccourci, aucun bloc', async () => {
    raccourcis = { modeles: [], habituelles: [] };
    const { container } = monter(<RaccourcisDemande entiteId={1} onModele={vi.fn()} onHabituelle={vi.fn()} />);
    await waitFor(() => expect(appels.some((a) => a.url === '/api/demandes/raccourcis')).toBe(true));
    expect(container.querySelector('.dem-raccourcis')).toBeNull();
  });
});
