/**
 * Tâche confiée à un prestataire et bons de travail (0.25.0, étape 21 A, point 1 ; PLA-07, EXT-01 à EXT-03) : « Confier
 * à » un prestataire, résumé, prestation (référence, coûts en centimes, rapports), envoi avec photos et mode test,
 * « Terminer » sans heures, « Bon de travail (PDF) » téléchargé sous le nom donné par le serveur ; 0.33.0 : bon de la
 * demande, bon de la tâche pour le prestataire seulement, lieu d'enlèvement du matériel.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import TachesDemande from '../components/demandes/TachesDemande';
import { I18nProvider } from '../contexts/I18nContext';
import type { Demande, Tache } from '../demandes';

const tache = (extra: Partial<Tache> = {}): Tache => ({
  id: 5, demande_id: 1, rang: 1, titre: 'Remplacer la chaudière', consignes: null, corps_metier_id: null, corps_metier_code: null,
  corps_metier_libelle_fr: null, corps_metier_libelle_nl: null, duree_estimee_min: null, etat: 'a_faire', motif_annulation: null, annulation_auto: null,
  etat_depuis: '2026-12-01 08:00:00', passages: ['en_cours', 'terminee', 'annulee'], equipe_id: null, equipe_code: null, equipe_nom_fr: null, equipe_nom_nl: null,
  ouvriers: [], date_prevue: null, heure_debut: null, signature: null, ...extra,
});
const demande = (taches: Tache[]): Demande => ({ id: 1, entite_id: 1, numero: 'AA-DI-2026-00001', etat: 'qualifiee', taches, taches_modifiables: 1, corps_metier_id: null } as unknown as Demande);

const PRESTATION = {
  tache_id: 5, prestataire: { id: 3, nom: 'Chauffage Fictif', numero_entreprise: null, langue: 'nl', contact_nom: 'Jan', telephone: '02 000 00 00', courriel: 'jan@chauffage.exemple.test', reference_marche: 'M-12', is_active: 1 },
  reference: 'BC-42', cout_prevu_cents: 125000, cout_reel_cents: null, rapports: [{ id: 9, nom: 'rapport.pdf', type: 'application/pdf', octets: 20480, created_at: '2026-12-02 10:00:00', auteur_prenom: 'Rémi', auteur_nom: 'R' }],
  envois: [], photos: [{ source: 'piece', id: 4, nom: 'fuite.jpg', octets: 300000 }, { source: 'tache', id: 7, nom: 'avant-7.jpg', moment: 'avant', octets: 200000 }],
  modifiable: 1, rapport_possible: 1, envoi_possible: 1, courriel_mode: 'test', rapports_max: 10, photos_max: 10,
};

let appels: { url: string; method: string; body: unknown }[] = [];
beforeEach(() => {
  appels = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: { method?: string; body?: string }) => {
    const method = init?.method || 'GET';
    appels.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const ok = (data: unknown, extra: Record<string, unknown> = {}) => ({ ok: true, status: 200, statusText: 'OK', headers: new Headers(), json: async () => ({ data, meta: { envelope: 1 }, ...extra }) });
    if (url.endsWith('/bon')) {
      return { ok: true, status: 200, statusText: 'OK', headers: new Headers({ 'Content-Disposition': 'attachment; filename="AA-DI-2026-00001-1-bon.pdf"' }), blob: async () => new Blob(['%PDF-'], { type: 'application/pdf' }) };
    }
    if (url.startsWith('/api/prestataires')) return ok([{ id: 3, nom: 'Chauffage Fictif', langue: 'nl', is_active: 1 }], { pagination: { total: 1, limit: 200, offset: 0 } });
    if (url.startsWith('/api/ouvriers') || url.startsWith('/api/equipes') || url.startsWith('/api/listes-valeurs')) return ok([], { pagination: { total: 0, limit: 200, offset: 0 } });
    if (url.includes('/suggestions')) return ok({ ouvriers: [] });
    if (url.endsWith('/envoi-prestataire')) return ok({ envoi: { mode: 'test' }, prestation: { ...PRESTATION, envois: [{ id: 1, destinataire: 'jan@chauffage.exemple.test', langue: 'nl', photos: 1, message_donne: 1, mode: 'test', created_at: '2026-12-04 12:00:00', auteur_prenom: 'Rémi', auteur_nom: 'R' }] } });
    if (url.endsWith('/prestation')) return ok(method === 'PUT' ? { ...PRESTATION, cout_reel_cents: 131050 } : PRESTATION);
    return ok({ id: 5, demande_passage_auto: 'externe', conflits: [] });
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const rendre = (taches: Tache[], onChange = vi.fn()) => render(<I18nProvider defaultLang="fr"><TachesDemande d={demande(taches)} onChange={onChange} /></I18nProvider>);

describe('tâche confiée à un prestataire (EXT-01)', () => {
  it('« Confier à » un prestataire : la liste des prestataires actifs, l’affectation envoie prestataire_id seul', async () => {
    rendre([tache()]);
    fireEvent.click(screen.getByRole('button', { name: 'Affecter' }));
    fireEvent.click(await screen.findByRole('radio', { name: 'Prestataire' }));
    const choix = await screen.findByRole('combobox', { name: 'Prestataire' });
    fireEvent.mouseDown(choix);
    fireEvent.click(await screen.findByText('Chauffage Fictif (NL)'));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(appels.some((a) => a.url === '/api/taches/5/affectation' && a.method === 'PUT')).toBe(true));
    const corps = appels.find((a) => a.url === '/api/taches/5/affectation')!.body as Record<string, unknown>;
    expect(corps).toMatchObject({ prestataire_id: 3, ouvriers: [], equipe_id: null });
  });

  it('tâche confiée : résumé, prestation (référence, coûts, rapports), coût réel envoyé en centimes', async () => {
    rendre([tache({ prestataire_id: 3, prestataire_nom: 'Chauffage Fictif' })]);
    expect(screen.getByText(/Prestataire Chauffage Fictif/)).toBeInTheDocument();
    expect(await screen.findByText('Prestation : Chauffage Fictif')).toBeInTheDocument();
    expect(screen.getByText('Référence du bon de commande ou du marché : BC-42')).toBeInTheDocument();
    expect(screen.getByText(/Coût prévu : 1\s?250,00\s€/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /rapport\.pdf/ })).toHaveAttribute('href', '/api/taches/rapports/9/fichier');
    const section = screen.getByRole('region', { name: 'Prestation' });
    fireEvent.click(within(section).getByRole('button', { name: 'Modifier' }));
    const champs = await within(section).findAllByRole('spinbutton');
    expect(champs).toHaveLength(2); // coût prévu, coût réel
    fireEvent.change(champs[1], { target: { value: '1310,50' } });
    fireEvent.click(within(section).getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(appels.some((a) => a.url === '/api/taches/5/prestation' && a.method === 'PUT')).toBe(true));
    expect(appels.find((a) => a.url === '/api/taches/5/prestation' && a.method === 'PUT')!.body).toEqual({ reference: 'BC-42', cout_prevu_cents: 125000, cout_reel_cents: 131050 });
  });

  it('envoi au prestataire : mode test dit, destinataire et langue, photos choisies, message ; l’envoi s’affiche « simulé »', async () => {
    rendre([tache({ prestataire_id: 3, prestataire_nom: 'Chauffage Fictif' })]);
    fireEvent.click(await screen.findByRole('button', { name: /Envoyer au prestataire/ }));
    const fenetre = await screen.findByRole('dialog');
    expect(within(fenetre).getByText('Mode test : le courriel est retenu dans le journal des courriels, rien ne part.')).toBeInTheDocument();
    expect(within(fenetre).getByText(/jan@chauffage\.exemple\.test/)).toBeInTheDocument();
    expect(within(fenetre).getByText('Langue du courriel : Nederlands')).toBeInTheDocument();
    fireEvent.click(within(fenetre).getByRole('checkbox', { name: /Photo avant/ }));
    fireEvent.change(within(fenetre).getByLabelText('Message au prestataire (facultatif)'), { target: { value: 'Clé à l’accueil.' } });
    // RGPD-11 : le demandeur n'est transmis que coché ; décoché par défaut.
    const caseDemandeur = within(fenetre).getByRole('checkbox', { name: 'Transmettre le nom et le téléphone du demandeur' });
    expect(caseDemandeur).not.toBeChecked();
    fireEvent.click(caseDemandeur);
    fireEvent.click(within(fenetre).getByRole('button', { name: 'Envoyer au prestataire' }));
    await waitFor(() => expect(appels.some((a) => a.url === '/api/taches/5/envoi-prestataire')).toBe(true));
    expect(appels.find((a) => a.url === '/api/taches/5/envoi-prestataire')!.body).toEqual({ photos: [{ source: 'tache', id: 7 }], message: 'Clé à l’accueil.', demandeur: 1 });
    expect(await screen.findByText('simulé')).toBeInTheDocument();
  });

  it('« Terminer » une tâche à faire confiée à un prestataire : sans fenêtre d’heures', async () => {
    rendre([tache({ prestataire_id: 3, prestataire_nom: 'Chauffage Fictif' })]);
    fireEvent.click(screen.getByRole('button', { name: 'Terminer' }));
    await waitFor(() => expect(appels.some((a) => a.url === '/api/taches/5/etat' && a.method === 'POST')).toBe(true));
    expect(appels.find((a) => a.url === '/api/taches/5/etat')!.body).toEqual({ etat: 'terminee' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

// 0.33.0 (« démo », point 1) : un bon par demande, aux rubriques du bon 3P ; le bon d'une tâche ne reste que pour le prestataire.
describe('bon de travail (PLA-07)', () => {
  const capter = () => {
    const clics: string[] = [];
    const avant = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function clic(this: HTMLAnchorElement) { clics.push(this.download); };
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    return { clics, rendre: () => { HTMLAnchorElement.prototype.click = avant; } };
  };

  it('« Bon de travail (PDF) » de la demande : un seul bouton, le PDF du serveur sous son nom ; absent sans tâche active', async () => {
    const c = capter();
    try {
      rendre([tache(), tache({ id: 6, rang: 2, etat: 'annulee', passages: ['a_faire'], motif_annulation: 'Doublon' })]);
      const boutons = screen.getAllByRole('button', { name: /Bon de travail \(PDF\)/ });
      expect(boutons).toHaveLength(1);
      fireEvent.click(boutons[0]);
      await waitFor(() => expect(c.clics).toEqual(['AA-DI-2026-00001-1-bon.pdf']));
      expect(appels.some((a) => a.url === '/api/demandes/1/bon')).toBe(true);
      expect(appels.some((a) => a.url === '/api/taches/5/bon')).toBe(false);
      cleanup();
      rendre([tache({ id: 6, etat: 'annulee', passages: ['a_faire'], motif_annulation: 'Doublon' })]);
      expect(screen.queryByRole('button', { name: /Bon de travail \(PDF\)/ })).toBeNull();
    } finally { c.rendre(); }
  });

  it('tâche confiée à un prestataire : « Bon pour le prestataire (PDF) », le bon de sa seule tâche', async () => {
    const c = capter();
    try {
      rendre([tache({ prestataire_id: 3, prestataire_nom: 'Chauffage Fictif' })]);
      fireEvent.click(await screen.findByRole('button', { name: 'Bon pour le prestataire (PDF)' }));
      await waitFor(() => expect(appels.some((a) => a.url === '/api/taches/5/bon')).toBe(true));
    } finally { c.rendre(); }
  });

  // 0.33.0 (« démo », point 3) : échéance et ouvriers prévus sur la tâche ; ouvriers prévus modifiables.
  it('échéance « Prête pour » et ouvriers prévus montrés ; ouvriers prévus envoyés à l’enregistrement ; aide dans « Affecter »', async () => {
    rendre([tache({ echeance: '2099-01-12 16:00', ouvriers_prevus: 2 })]);
    expect(screen.getByText(/^Prête pour .* 16:00$/)).toBeInTheDocument();
    expect(screen.getByText('2 ouvriers prévus')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Affecter' }));
    expect(await screen.findByText('2 ouvriers prévus pour cette tâche.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    const champ = await screen.findByRole('spinbutton', { name: /Ouvriers prévus/ });
    expect(champ).toHaveValue('2');
    fireEvent.change(champ, { target: { value: '3' } });
    const messagesAvant = screen.queryAllByText('Tâche modifiée').length;
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(appels.some((a) => a.url === '/api/taches/5' && a.method === 'PUT')).toBe(true));
    expect(appels.find((a) => a.url === '/api/taches/5' && a.method === 'PUT')!.body).toMatchObject({ ouvriers_prevus: 3 });
    // 0.35.0 point 5 : fin de l'enregistrement attendue (un message de réussite de plus ; ceux d'antd restent d'un test à l'autre) ; sinon, sur une machine chargée, ce rendu
    // pouvait arriver après la fin du fichier (« window is not defined », vu une fois sur la suite complète).
    await waitFor(() => expect(screen.queryAllByText('Tâche modifiée').length).toBe(messagesAvant + 1));
  });

  it('lieu d’enlèvement du matériel : montré sur la tâche, envoyé à l’enregistrement, retiré vide', async () => {
    rendre([tache({ lieu_enlevement: 'Dépôt des Alcyons' })]);
    expect(screen.getByText('Dépôt des Alcyons')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }));
    const champ = await screen.findByRole('textbox', { name: /Lieu d’enlèvement du matériel/ });
    expect(champ).toHaveValue('Dépôt des Alcyons');
    fireEvent.change(champ, { target: { value: '  ' } });
    const messagesAvant = screen.queryAllByText('Tâche modifiée').length;
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
    await waitFor(() => expect(appels.some((a) => a.url === '/api/taches/5' && a.method === 'PUT')).toBe(true));
    expect(appels.find((a) => a.url === '/api/taches/5' && a.method === 'PUT')!.body).toMatchObject({ lieu_enlevement: null });
    // 0.35.0 point 5 : fin de l'enregistrement attendue (un message de réussite de plus ; ceux d'antd restent d'un test à l'autre) ; sinon, sur une machine chargée, ce rendu
    // pouvait arriver après la fin du fichier (« window is not defined », vu une fois sur la suite complète).
    await waitFor(() => expect(screen.queryAllByText('Tâche modifiée').length).toBe(messagesAvant + 1));
  });
});
