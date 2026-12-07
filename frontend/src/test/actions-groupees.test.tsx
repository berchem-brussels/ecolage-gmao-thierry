/**
 * Actions groupées (GES-07) ; 0.26.0, étape 21 B, point 0 : barre et nombre de demandes cochées, corps envoyé pour
 * chaque action, bilan des demandes refusées avec leur raison, demandes faites rendues pour être décochées ; barre
 * absente sans sélection.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ActionsGroupees from '../components/demandes/ActionsGroupees';
import { I18nProvider } from '../contexts/I18nContext';

const OUVRIERS = [{ id: 21, prenom: 'Olivier', nom: 'Ouvrier' }, { id: 22, prenom: 'Odile', nom: 'Ouvrière' }];
const EQUIPES = [{ id: 3, code: 'ELEC', nom_fr: 'Électriciens', nom_nl: 'Elektriciens' }];
let appels: { url: string; method: string; body: unknown }[] = [];
let reponse: unknown;
beforeEach(() => {
  appels = [];
  reponse = { action: 'attente', total: 3, faites: [{ id: 1, numero: 'AC-DI-2026-00001' }, { id: 2, numero: 'AC-DI-2026-00002' }],
    refusees: [{ id: 3, numero: 'AC-DI-2026-00003', code: 'TRANSITION_INTERDITE', message: 'Ce changement d’état n’est pas permis depuis l’état actuel.' }] };
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    appels.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const json = url.startsWith('/api/listes-valeurs')
      ? { data: [{ id: 40, code: 'piece', libelle_fr: 'Pièce manquante', libelle_nl: 'Ontbrekend onderdeel', is_active: 1 }, { id: 41, code: 'usure', libelle_fr: 'Usure', libelle_nl: 'Slijtage', is_active: 1 }], meta: { envelope: 1 }, pagination: { total: 2, limit: 200, offset: 0 } }
      : { data: reponse, meta: { envelope: 1 } };
    return { ok: true, status: 200, statusText: 'OK', headers: new Headers(), json: async () => json };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const monter = (ids: number[], onDone = vi.fn()) => render(
  <I18nProvider defaultLang="fr"><ActionsGroupees ids={ids} equipes={EQUIPES} ouvriers={OUVRIERS} onDone={onDone} onVider={vi.fn()} /></I18nProvider>,
);

describe('actions groupées (GES-07)', () => {
  it('sans sélection, aucune barre', () => {
    monter([]);
    expect(screen.queryByRole('region', { name: 'Actions groupées' })).toBeNull();
  });

  it('mise en attente : motif en boutons, commentaire ; bilan des refusées ; faites rendues', async () => {
    const onDone = vi.fn();
    monter([1, 2, 3], onDone);
    const barre = screen.getByRole('region', { name: 'Actions groupées' });
    expect(within(barre).getByText('3 demandes sélectionnées')).toBeInTheDocument();
    fireEvent.click(within(barre).getByRole('button', { name: /Mettre en attente/ }));
    const fenetre = await screen.findByRole('dialog');
    fireEvent.click(await within(fenetre).findByRole('radio', { name: 'Pièce manquante' }));
    fireEvent.change(within(fenetre).getByLabelText(/Commentaire/), { target: { value: 'Commande en cours.' } });
    fireEvent.click(within(fenetre).getByRole('button', { name: 'Appliquer aux 3 demandes' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST')).toBe(true));
    expect(appels.find((a) => a.method === 'POST')).toEqual({ url: '/api/demandes/actions-groupees', method: 'POST', body: { action: 'attente', ids: [1, 2, 3], motif_id: 40, commentaire: 'Commande en cours.' } });
    expect(await within(fenetre).findByText('2 demande(s) sur 3 traitée(s).')).toBeInTheDocument();
    expect(within(fenetre).getByText('AC-DI-2026-00003')).toBeInTheDocument();
    expect(within(fenetre).getByText('Ce changement d’état n’est pas permis depuis l’état actuel.')).toBeInTheDocument();
    expect(onDone).toHaveBeenCalledWith([1, 2]);
  });

  it('affecter à des ouvriers sans date : seuls les ouvriers partent ; motif de priorité obligatoire', async () => {
    reponse = { action: 'affecter', total: 2, faites: [{ id: 1, numero: 'A' }, { id: 2, numero: 'B' }], refusees: [] };
    monter([1, 2]);
    fireEvent.click(screen.getByRole('button', { name: /Affecter/ }));
    const fenetre = await screen.findByRole('dialog');
    fireEvent.mouseDown(within(fenetre).getByRole('combobox', { name: 'Ouvriers (dix au plus)' }));
    fireEvent.click(await screen.findByText('Odile Ouvrière'));
    fireEvent.click(within(fenetre).getByRole('button', { name: 'Appliquer aux 2 demandes' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'POST')).toBe(true));
    expect(appels.find((a) => a.method === 'POST')!.body).toEqual({ action: 'affecter', ids: [1, 2], ouvriers: [22] });
    expect(await within(fenetre).findByText('2 demande(s) sur 2 traitée(s).')).toBeInTheDocument();
  });

  it('priorité : rien ne part sans motif', async () => {
    monter([5]);
    expect(screen.getByText('1 demande sélectionnée')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Changer la priorité/ }));
    const fenetre = await screen.findByRole('dialog');
    fireEvent.click(within(fenetre).getByRole('radio', { name: 'P2' }));
    fireEvent.click(within(fenetre).getByRole('button', { name: 'Appliquer à la demande' }));
    expect(await within(fenetre).findAllByText('Ce champ est obligatoire')).not.toHaveLength(0);
    expect(appels.some((a) => a.method === 'POST')).toBe(false);
  });
});
