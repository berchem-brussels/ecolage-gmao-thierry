/**
 * 0.36.0 (étapes 28 et 29, point 5 ; PRE-04) : liste de contrôle sur le téléphone de l'ouvrier et chez le service.
 *   - Un point par carte : « Fait » / « Pas fait », mesure avec unité (bornes rappelées ; hors bornes dit en mots et par une
 *     icône), « Conforme » / « Non conforme » ; commentaire d'un point non conforme ; progression « n sur m ».
 *   - Chaque réponse part tout de suite (une action par point, file d'envoi sans réseau) ; null pour effacer n'est pas
 *     proposé à l'ouvrier.
 *   - Point non conforme : « Créer une fiche corrective » ; une fois créée, son numéro à la place du bouton.
 *   - Tâche terminée ou lecture seule : réponses lues, aucun champ.
 *   - recalculer() : même règle que le serveur (réponses, non-conformités, totaux) pour la copie de l'appareil ; appliquer()
 *     de la file d'envoi l'utilise pour une action « controles ».
 *   - Chez le service : la liste d'une tâche, absente quand la tâche n'en a pas.
 *   - FR et NL ; sans violation axe-core.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import axe from 'axe-core';
import { I18nProvider } from '../contexts/I18nContext';
import ListeControle, { ControlesService } from '../components/demandes/ListeControle';
import { recalculer, type BilanControles } from '../preventif';
import { appliquer, type ActionAppareil } from '../fileEnvoi';
import type { Intervention } from '../demandes';

const point = (ordre: number, libelle: string, type: 'case' | 'mesure' | 'conformite', extra: Record<string, unknown> = {}) => ({
  id: ordre, ordre, libelle, type, unite: null, valeur_min: null, valeur_max: null, coche: null, valeur: null, conforme: null, commentaire: null,
  repondu_par: null, repondu_le: null, demande_corrective_id: null, demande_corrective_numero: null, repondu: false, hors_bornes: false, non_conforme: false, ...extra,
});
const BILAN: BilanControles = recalculer({
  points: [
    point(1, 'Filtres remplacés', 'case'),
    point(2, 'Débit d’air', 'mesure', { unite: 'm³/h', valeur_min: 400, valeur_max: 600 }),
    point(3, 'Courroie', 'conformite'),
  ],
  total: 3, repondus: 0, non_conformes: 0, complete: false,
}, []);

let envois: { ordre: number; reponse: Record<string, unknown> }[] = [];
let correctives: number[] = [];
beforeEach(() => { envois = []; correctives = []; });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const AXE = { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } };
const violations = async (el: Element) => (await axe.run(el, AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);
const monter = (bilan: BilanControles, { modifiable = true, lang = 'fr' as 'fr' | 'nl' } = {}) => render(
  <I18nProvider defaultLang={lang}>
    <ListeControle bilan={bilan} modifiable={modifiable}
      envoyer={async (ordre, reponse) => { envois.push({ ordre, reponse }); return true; }}
      creerCorrective={async (ordre) => { correctives.push(ordre); return true; }} />
  </I18nProvider>,
);

describe('règle commune', () => {
  it('recalculer : réponses, hors bornes, non-conformités, totaux', () => {
    const b = recalculer(BILAN, [{ ordre: 1, coche: 1 }, { ordre: 2, valeur: 350 }]);
    expect(b.points.map((p) => [p.repondu, p.hors_bornes, p.non_conforme])).toEqual([[true, false, false], [true, true, true], [false, false, false]]);
    expect([b.repondus, b.non_conformes, b.complete]).toEqual([2, 1, false]);
    const c = recalculer(b, [{ ordre: 3, conforme: 0, commentaire: 'Fissurée' }, { ordre: 1, coche: 0 }]);
    expect([c.repondus, c.non_conformes, c.complete, c.points[2].commentaire]).toEqual([3, 3, true, 'Fissurée']);
    expect(recalculer(c, [{ ordre: 1, coche: null }]).points[0].repondu).toBe(false);
  });

  it('appliquer (file d’envoi) : une action « controles » met à jour la copie de la fiche', () => {
    const f = { tache: { id: 5, etat: 'en_cours', controles: BILAN }, demande: {} } as unknown as Intervention;
    const a = { type: 'controles', tache_id: 5, demande_numero: 'X', methode: 'PUT', chemin: '/taches/5/controles', corps: { reponses: [{ ordre: 3, conforme: 1 }] },
      cle: 'k', id: 'i', user_id: 1, fait_le: '2026-12-21T09:00:00.000Z' } as unknown as ActionAppareil;
    const g = appliquer(f, a);
    expect(g.tache.controles?.repondus).toBe(1);
    expect(g.tache.controles?.points[2].conforme).toBe(1);
  });
});

describe('liste de l’ouvrier', () => {
  it('trois types de points, envoi à chaque réponse, progression, hors bornes ; sans violation axe-core', async () => {
    const { container, rerender } = monter(BILAN);
    expect(screen.getByRole('heading', { name: 'Liste de contrôle' })).toBeInTheDocument();
    expect(screen.getByText('0 sur 3 points')).toBeInTheDocument();
    const p1 = screen.getByRole('group', { name: '1. Filtres remplacés' });
    fireEvent.click(within(p1).getByRole('radio', { name: 'Fait' }));
    await waitFor(() => expect(envois).toContainEqual({ ordre: 1, reponse: { coche: 1 } }));
    const p2 = screen.getByRole('group', { name: '2. Débit d’air' });
    expect(within(p2).getByText('Entre 400 et 600 m³/h')).toBeInTheDocument();
    const champ = within(p2).getByLabelText('Mesure (m³/h)');
    fireEvent.change(champ, { target: { value: '350' } });
    fireEvent.blur(champ);
    await waitFor(() => expect(envois).toContainEqual({ ordre: 2, reponse: { valeur: 350 } }));
    const p3 = screen.getByRole('group', { name: '3. Courroie' });
    fireEvent.click(within(p3).getByRole('radio', { name: 'Non conforme' }));
    await waitFor(() => expect(envois).toContainEqual({ ordre: 3, reponse: { conforme: 0 } }));
    expect(await violations(container)).toEqual([]);
    const apres = recalculer(BILAN, [{ ordre: 1, coche: 1 }, { ordre: 2, valeur: 350 }, { ordre: 3, conforme: 0 }]);
    rerender(<I18nProvider defaultLang="fr"><ListeControle bilan={apres} modifiable envoyer={async (o, r) => { envois.push({ ordre: o, reponse: r }); return true; }}
      creerCorrective={async (o) => { correctives.push(o); return true; }} /></I18nProvider>);
    expect(screen.getByText('3 sur 3 points · 2 non conformes')).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: '2. Débit d’air' })).getByText('Hors des bornes : non conforme')).toBeInTheDocument();
    const c3 = within(screen.getByRole('group', { name: '3. Courroie' }));
    fireEvent.change(c3.getByLabelText('Commentaire'), { target: { value: 'Fissurée' } });
    fireEvent.blur(c3.getByLabelText('Commentaire'));
    await waitFor(() => expect(envois).toContainEqual({ ordre: 3, reponse: { commentaire: 'Fissurée' } }));
    fireEvent.click(c3.getByRole('button', { name: /Créer une fiche corrective/ }));
    await waitFor(() => expect(correctives).toEqual([3]));
  });

  it('fiche corrective créée : son numéro ; tâche terminée : lecture seule ; NL', async () => {
    const b = recalculer(BILAN, [{ ordre: 1, coche: 1 }, { ordre: 2, valeur: 500 }, { ordre: 3, conforme: 0 }]);
    b.points[2] = { ...b.points[2], demande_corrective_id: 90, demande_corrective_numero: 'AA-DI-2026-00090' };
    monter(b, { modifiable: false });
    expect(screen.getByText('Fiche corrective AA-DI-2026-00090')).toBeInTheDocument();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByRole('button', { name: /fiche corrective/ })).toBeNull();
    expect(screen.getByText('500 m³/h')).toBeInTheDocument();
    expect(screen.getByText('Fait')).toBeInTheDocument();
    cleanup();
    monter(BILAN, { lang: 'nl' });
    expect(screen.getByRole('heading', { name: 'Controlelijst' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Gedaan' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio', { name: 'Niet conform' }).length).toBe(1);
  });
});

describe('D1 de la recette de la 0.36.0 : fiche corrective pendant qu’un commentaire s’enregistre', () => {
  const NC = recalculer(BILAN, [{ ordre: 1, coche: 1 }, { ordre: 2, valeur: 350 }, { ordre: 3, conforme: 0 }]);
  const monterLent = (bilan: BilanControles, resultat = true) => {
    const suite: string[] = [];
    let finir: () => void = () => {};
    render(<I18nProvider defaultLang="fr"><ListeControle bilan={bilan} modifiable
      envoyer={(ordre, r) => new Promise<boolean>((ok) => { suite.push(`envoi ${ordre} ${JSON.stringify(r)}`); finir = () => { suite.push('enregistré'); ok(resultat); }; })}
      creerCorrective={async (ordre) => { suite.push(`fiche ${ordre}`); return true; }} /></I18nProvider>);
    return { suite, finir: () => finir() };
  };
  const cliquer = (bouton: HTMLElement, champ: HTMLElement) => { fireEvent.mouseDown(bouton); fireEvent.blur(champ); fireEvent.mouseUp(bouton); fireEvent.click(bouton); };

  it('un seul clic, curseur encore dans le commentaire : la fiche part, après le commentaire', async () => {
    const { suite, finir } = monterLent(NC);
    const p = within(screen.getByRole('group', { name: '3. Courroie' }));
    fireEvent.change(p.getByLabelText('Commentaire'), { target: { value: 'Fissurée' } });
    cliquer(p.getByRole('button', { name: /Créer une fiche corrective/ }), p.getByLabelText('Commentaire'));
    await waitFor(() => expect(suite).toEqual(['envoi 3 {"commentaire":"Fissurée"}']));
    finir();
    await waitFor(() => expect(suite).toEqual(['envoi 3 {"commentaire":"Fissurée"}', 'enregistré', 'fiche 3']));
  });

  it('le doigt ne fait pas perdre le curseur : le commentaire part d’abord, une fois ; second appui sans effet', async () => {
    const { suite, finir } = monterLent(NC);
    const p = within(screen.getByRole('group', { name: '3. Courroie' }));
    fireEvent.change(p.getByLabelText('Commentaire'), { target: { value: 'Fissurée' } });
    const bouton = p.getByRole('button', { name: /Créer une fiche corrective/ });
    fireEvent.click(bouton);
    fireEvent.click(bouton);
    fireEvent.blur(p.getByLabelText('Commentaire'));
    await waitFor(() => expect(suite.length).toBe(1));
    finir();
    await waitFor(() => expect(suite).toEqual(['envoi 3 {"commentaire":"Fissurée"}', 'enregistré', 'fiche 3']));
  });

  it('commentaire refusé : aucune fiche sans lui ; un nouvel appui le renvoie', async () => {
    const { suite, finir } = monterLent(NC, false);
    const p = within(screen.getByRole('group', { name: '3. Courroie' }));
    fireEvent.change(p.getByLabelText('Commentaire'), { target: { value: 'Fissurée' } });
    const bouton = p.getByRole('button', { name: /Créer une fiche corrective/ });
    cliquer(bouton, p.getByLabelText('Commentaire'));
    await waitFor(() => expect(suite.length).toBe(1));
    finir();
    await waitFor(() => expect(bouton).toBeEnabled());
    fireEvent.click(bouton);
    await waitFor(() => expect(suite.filter((x) => x.startsWith('envoi')).length).toBe(2));
    expect(suite.some((x) => x.startsWith('fiche'))).toBe(false);
  });

  it('mesure corrigée puis clic : la fiche part après la mesure ; aucune si la mesure est revenue dans les bornes', async () => {
    for (const [valeur, attendu] of [['300', true], ['500', false]] as const) {
      const { suite, finir } = monterLent(NC);
      const p = within(screen.getByRole('group', { name: '2. Débit d’air' }));
      const champ = p.getByLabelText('Mesure (m³/h)');
      fireEvent.change(champ, { target: { value: valeur } });
      cliquer(p.getByRole('button', { name: /Créer une fiche corrective/ }), champ);
      await waitFor(() => expect(suite).toEqual([`envoi 2 {"valeur":${valeur}}`]));
      finir();
      await waitFor(() => expect(p.getByRole('button', { name: /Créer une fiche corrective/ })).toBeEnabled());
      expect(suite.includes('fiche 2')).toBe(attendu);
      cleanup();
    }
  });
});

describe('chez le service', () => {
  it('liste d’une tâche lue au serveur ; rien sans liste', async () => {
    let rendu: unknown = BILAN;
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, statusText: 'x', headers: new Headers(), json: async () => ({ data: rendu, meta: { envelope: 1 } }) })));
    const { unmount } = render(<I18nProvider defaultLang="fr"><ControlesService tacheId={5} etat="en_cours" /></I18nProvider>);
    expect(await screen.findByRole('heading', { name: 'Liste de contrôle' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Fait' })).toBeInTheDocument();
    unmount();
    rendu = { points: [], total: 0, repondus: 0, non_conformes: 0, complete: true };
    const { container } = render(<I18nProvider defaultLang="fr"><ControlesService tacheId={6} etat="en_cours" /></I18nProvider>);
    await waitFor(() => expect((fetch as unknown as { mock: { calls: unknown[] } }).mock.calls.length).toBeGreaterThan(1));
    expect(container.textContent).toBe('');
  });
});
