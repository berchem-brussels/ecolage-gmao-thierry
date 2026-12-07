/**
 * Préférences de notification (NOT-03, NOT-05) et gardes (PLA-09) ; 0.25.0, étape 21 A, point 2 : seuls les choix
 * changés partent ; un avis verrouillé ne se coupe pas ; résumé quotidien ; gardes listées, ajout envoyé en heure de
 * Bruxelles, boutons réservés à qui gère.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import PreferencesNotificationModal from '../components/PreferencesNotificationModal';
import GardesPanel from '../components/GardesPanel';
import { I18nProvider } from '../contexts/I18nContext';

const PREFS = {
  evenements: [
    { code: 'demande.nouvelle', libelle_fr: 'Demande nouvelle pour le service technique', libelle_nl: 'Nieuwe aanvraag', destinataires_fr: '', destinataires_nl: '', cloche: 1, courriel: 1, verrouille: 0, variantes_verrouillees: ['danger'] },
    { code: 'demande.message', libelle_fr: 'Nouveau message', libelle_nl: 'Nieuw bericht', destinataires_fr: '', destinataires_nl: '', cloche: 1, courriel: 1, verrouille: 0, variantes_verrouillees: [] },
    { code: 'demande.garde', libelle_fr: 'Alerte de garde hors des heures de service', libelle_nl: 'Wachtalarm', destinataires_fr: '', destinataires_nl: '', cloche: 1, courriel: 1, verrouille: 1, variantes_verrouillees: [] },
  ],
  resume_quotidien: 0, resume_heure: '07:00', resume_dernier: null, en_attente: 2,
};
const GARDES = [{ id: 4, user_id: 21, prenom: 'Olivier', nom: 'Ouvrier', telephone: '0470 11 22 33', debut: '2026-12-05 16:00', fin: '2026-12-07 08:00', en_cours: 1 }];

let appels: { url: string; method: string; body: unknown }[] = [];
beforeEach(() => {
  appels = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    appels.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const json = url.startsWith('/api/notifications/preferences') ? { data: PREFS, meta: { envelope: 1 } }
      : url.startsWith('/api/gardes') && method === 'GET' ? { data: GARDES, meta: { envelope: 1 }, pagination: { total: 1, limit: 200, offset: 0 } }
        : url.startsWith('/api/ouvriers') ? { data: [{ id: 21, prenom: 'Olivier', nom: 'Ouvrier' }, { id: 22, prenom: 'Odile', nom: 'Ouvrière' }], meta: { envelope: 1 }, pagination: { total: 2, limit: 200, offset: 0 } }
          : { data: { id: 5 }, meta: { envelope: 1 } };
    return { ok: true, status: 200, statusText: 'OK', headers: new Headers(), json: async () => json };
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('Mes notifications (NOT-03, NOT-05)', () => {
  it('seuls les choix changés partent ; l’alerte de garde est verrouillée ; le danger est dit ; résumé quotidien', async () => {
    const onClose = vi.fn();
    render(<I18nProvider defaultLang="fr"><PreferencesNotificationModal open onClose={onClose} /></I18nProvider>);
    expect(await screen.findByText('Alerte de garde hors des heures de service')).toBeInTheDocument();
    expect(screen.getByText('ne se désactive pas')).toBeInTheDocument();
    expect(screen.getByText('Un danger signalé arrive toujours, même si vous coupez cet avis.')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Cloche : Alerte de garde hors des heures de service' })).toBeDisabled();
    expect(screen.getByText(/2 avis attendent le prochain résumé/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('switch', { name: 'Courriel : Nouveau message' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Résumé quotidien' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(appels.some((a) => a.method === 'PUT')).toBe(true));
    expect(appels.find((a) => a.method === 'PUT')!.body).toEqual({ preferences: [{ evenement: 'demande.message', cloche: 1, courriel: 0 }], resume_quotidien: 1 });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});

describe('gardes (PLA-09)', () => {
  it('liste de la période : personne, téléphone à toucher, « de garde maintenant » ; sans droit, aucun bouton', async () => {
    render(<I18nProvider defaultLang="fr"><GardesPanel du="2026-12-01" au="2026-12-07" gere={false} /></I18nProvider>);
    expect(await screen.findByText('Olivier Ouvrier')).toBeInTheDocument();
    expect(screen.getByText('de garde maintenant')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /0470 11 22 33/ })).toHaveAttribute('href', 'tel:0470112233');
    expect(screen.getByText('Du 05/12/2026 16:00 au 07/12/2026 08:00')).toBeInTheDocument();
    expect(appels[0].url).toBe('/api/gardes?du=2026-12-01&au=2026-12-07&limit=200');
    expect(screen.queryByRole('button', { name: /Ajouter une garde/ })).toBeNull();
  });

  it('ajout par qui gère : personne, début et fin envoyés en « AAAA-MM-JJ HH:MM »', async () => {
    render(<I18nProvider defaultLang="fr"><GardesPanel du="2026-12-01" au="2026-12-07" gere /></I18nProvider>);
    fireEvent.click(await screen.findByRole('button', { name: /Ajouter une garde/ }));
    const fenetre = await screen.findByRole('dialog');
    fireEvent.mouseDown(within(fenetre).getByRole('combobox', { name: 'Personne de garde' }));
    fireEvent.click(await screen.findByText('Odile Ouvrière'));
    fireEvent.click(within(fenetre).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(appels.some((a) => a.url === '/api/gardes' && a.method === 'POST')).toBe(true));
    expect(appels.find((a) => a.method === 'POST')!.body).toEqual({ user_id: 22, debut: '2026-12-01 16:00', fin: '2026-12-02 08:00' });
  });
});
