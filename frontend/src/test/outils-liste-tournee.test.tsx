/**
 * Versions imprimables (M-16) et tournée par bâtiment (PLA-08) ; 0.26.0, étape 21 B, point 2 : bouton « Imprimer » qui
 * ouvre l'impression du navigateur, en-tête d'impression (lignes imprimées sur le total), heures enchaînées comme le
 * serveur, corps envoyé pour la tournée, bilan des refus et des conflits, rien ne part sans ouvrier.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import dayjs from 'dayjs';
import OutilsListe, { EnteteImpression, useImpression } from '../components/OutilsListe';
import TourneeBatiment, { heuresTournee } from '../components/TourneeBatiment';
import { I18nProvider } from '../contexts/I18nContext';

const BATIMENT = { id: 3, code: 'MC', nom_fr: 'Maison communale', nom_nl: 'Gemeentehuis' };
const TACHES = [
  { id: 61, numero: 'AA-DI-2026-00011', rang: 1, titre: 'Changer le néon', duree_estimee_min: 60 },
  { id: 62, numero: 'AA-DI-2026-00012', rang: 1, titre: 'Vérifier la prise', duree_estimee_min: null },
  { id: 63, numero: 'AA-DI-2026-00013', rang: 2, titre: 'Fixer la porte', duree_estimee_min: 30 },
];
const OUVRIERS = [{ id: 22, prenom: 'Oscar', nom: 'Ouvrier' }, { id: 23, prenom: 'Olga', nom: 'Ouvrière' }];
let appels: { url: string; method: string; body: unknown }[] = [];
let reponse: unknown;
beforeEach(() => {
  appels = [];
  reponse = { reussies: 1, conflits: [{ ouvrier_id: 23, prenom: 'Olga', nom: 'Ouvrière', conflits: ['absent'] }], resultats: [
    { tache_id: 61, numero: 'AA-DI-2026-00011', rang: 1, titre: 'Changer le néon', ok: 1, heure_debut: null },
    { tache_id: 63, numero: 'AA-DI-2026-00013', rang: 2, titre: 'Fixer la porte', ok: 0, code: 'TACHE_FERMEE', message: 'Cette tâche est déjà fermée.' },
  ] };
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    appels.push({ url, method: init?.method || 'GET', body: init?.body ? JSON.parse(String(init.body)) : undefined });
    return { ok: true, status: 200, statusText: 'OK', headers: new Headers(), json: async () => ({ data: reponse, meta: { envelope: 1 } }) };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function Liste() {
  const { enImpression, imprimer } = useImpression();
  return (
    <I18nProvider defaultLang="fr">
      <OutilsListe chemin="/equipes/export" onImprimer={imprimer} />
      <EnteteImpression titre="Journal" affichees={50} total={180} />
      <span data-testid="etat">{enImpression ? 'impression' : 'ecran'}</span>
    </I18nProvider>
  );
}

describe('versions imprimables (M-16)', () => {
  it('« Imprimer » passe en mode impression, ouvre l’impression du navigateur, puis revient à l’écran', async () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    window.print = print;
    render(<Liste />);
    expect(screen.getByRole('button', { name: /Exporter/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Imprimer/ }));
    expect(screen.getByTestId('etat').textContent).toBe('impression');
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId('etat').textContent).toBe('ecran'));
  });

  it('en-tête d’impression : titre, date, lignes imprimées sur le total', () => {
    render(<Liste />);
    expect(screen.getByText('Journal')).toBeInTheDocument();
    expect(screen.getByText(/^Imprimé le \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/)).toBeInTheDocument();
    expect(screen.getByText('50 lignes sur 180 : la liste complète s’obtient par « Exporter ».')).toBeInTheDocument();
  });
});

describe('tournée par bâtiment (PLA-08)', () => {
  it('heures enchaînées par la durée, comme le serveur ; rien sans heure de début ; rien après 23:59', () => {
    expect(heuresTournee(TACHES, '08:00')).toEqual(['08:00', '09:00', '09:00']);
    expect(heuresTournee(TACHES, null)).toEqual([null, null, null]);
    expect(heuresTournee([{ ...TACHES[0], duree_estimee_min: 600 }, TACHES[1]], '20:00')).toEqual(['20:00', null]);
  });

  const monter = (onFait = vi.fn(), onClose = vi.fn()) => render(
    <I18nProvider defaultLang="fr">
      <TourneeBatiment batiment={BATIMENT} taches={TACHES} ouvriers={OUVRIERS} jour={dayjs('2099-06-08')} onClose={onClose} onFait={onFait} />
    </I18nProvider>,
  );

  it('ouvrier, jour, tâches décochables ; corps envoyé ; bilan des refus et des conflits ; planning rechargé', async () => {
    const onFait = vi.fn();
    monter(onFait);
    const fenetre = await screen.findByRole('dialog', { name: 'Tournée : MC · Maison communale' });
    await waitFor(() => expect(within(fenetre).getByRole('checkbox', { name: /Changer le néon/ })).toBeChecked());
    expect(within(fenetre).getByText(/sans heure — AA-DI-2026-00011 · Changer le néon/)).toBeInTheDocument();
    fireEvent.click(within(fenetre).getByRole('checkbox', { name: /Vérifier la prise/ }));
    fireEvent.mouseDown(within(fenetre).getByRole('combobox', { name: 'Ouvrier' }));
    fireEvent.click(await screen.findByText('Olga Ouvrière'));
    fireEvent.click(within(fenetre).getByRole('button', { name: 'Planifier la tournée' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST')).toBe(true));
    expect(appels.find((a) => a.method === 'POST')).toEqual({ url: '/api/planning/tournee', method: 'POST',
      body: { batiment_id: 3, ouvrier_id: 23, date_prevue: '2099-06-08', heure_debut: null, tache_ids: [61, 63] } });
    expect(await within(fenetre).findByText('1 tâche(s) planifiée(s).')).toBeInTheDocument();
    expect(within(fenetre).getByText(/AA-DI-2026-00013 · 2 · Fixer la porte — Non planifiée : Cette tâche est déjà fermée\./)).toBeInTheDocument();
    expect(within(fenetre).getByText(/Olga Ouvrière : Absent/)).toBeInTheDocument();
    expect(onFait).toHaveBeenCalledTimes(1);
  });

  it('rien ne part sans ouvrier', async () => {
    monter();
    const fenetre = await screen.findByRole('dialog');
    fireEvent.click(within(fenetre).getByRole('button', { name: 'Planifier la tournée' }));
    expect(await within(fenetre).findAllByText('Ce champ est obligatoire')).not.toHaveLength(0);
    expect(appels.some((a) => a.method === 'POST')).toBe(false);
  });
});
