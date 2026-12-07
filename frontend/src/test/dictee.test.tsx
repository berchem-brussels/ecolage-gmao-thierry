/**
 * Indication de dictée (0.25.0, étape 21 A, point 0 ; DV-219) : inventaire des grands champs du traitement des demandes,
 * phrase visible seulement sous un écran tactile, au-dessus du champ et reliée par aria-describedby, FR et NL, valeur
 * du formulaire intacte ; question de FAQ dans le mode d'emploi et dans la fiche « Ma journée ».
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import axe from 'axe-core';
import { Button, Form } from 'antd';
import ZoneTexte from '../components/ZoneTexte';
import { I18nProvider } from '../contexts/I18nContext';
import { translations } from '../i18n';
import aideGenerale from '../help/topics/help';
import aideJournee from '../help/topics/ma-journee';

const lire = (rel: string) => fs.readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

/** Chaque grand champ du traitement des demandes, par fichier ; un champ ajouté ou retiré se déclare ici. */
const INVENTAIRE: Record<string, { n: number; champs: string }> = {
  '../pages/NouvelleDemandePage.tsx': { n: 1, champs: 'description de la demande' },
  '../components/demandes/ActionsDemandeur.tsx': { n: 4, champs: 'complément, motif d’annulation, motif de réouverture, commentaire de l’avis' },
  '../components/demandes/FilMessages.tsx': { n: 1, champs: 'message du fil (réponse au demandeur ou note interne)' },
  '../components/demandes/ChangerEtat.tsx': { n: 2, champs: 'compte rendu, commentaire du changement d’état' },
  '../components/demandes/QualificationForm.tsx': { n: 2, champs: 'motif de la priorité, consignes' },
  '../components/demandes/FusionForm.tsx': { n: 1, champs: 'commentaire de fusion' },
  '../components/demandes/DecoupageForm.tsx': { n: 2, champs: 'description d’une partie, commentaire du découpage' },
  '../components/demandes/TachesDemande.tsx': { n: 3, champs: 'consignes de la tâche, compte rendu, motif d’annulation' },
  '../components/demandes/PrestationTache.tsx': { n: 1, champs: 'message au prestataire (0.25.0, point 1)' },
  '../pages/MaJourneePage.tsx': { n: 5, champs: 'compte rendu à la fin, précision d’attente, compte rendu « déjà faite », compte rendu, problème signalé' },
};

const tactile = (oui: boolean) => {
  const avant = window.matchMedia;
  window.matchMedia = ((q: string) => ({ ...avant(q), matches: oui && q === '(pointer: coarse)' })) as typeof window.matchMedia;
  return () => { window.matchMedia = avant; };
};
let remettre: (() => void) | null = null;
afterEach(() => { cleanup(); remettre?.(); remettre = null; });

function Formulaire({ lang = 'fr', onFinish }: { lang?: 'fr' | 'nl'; onFinish?: (v: { texte: string }) => void }) {
  return (
    <I18nProvider defaultLang={lang}>
      <Form layout="vertical" onFinish={onFinish}>
        <Form.Item name="texte" label="Compte rendu"><ZoneTexte rows={3} maxLength={2000} showCount aria-describedby="aide-existante" /></Form.Item>
        <span id="aide-existante">Aide du champ</span>
        <Button htmlType="submit">Envoyer</Button>
      </Form>
    </I18nProvider>
  );
}

describe('inventaire des grands champs (DV-219)', () => {
  it.each(Object.entries(INVENTAIRE))('%s : tous les grands champs portent l’indication de dictée', (fichier, { n }) => {
    const src = lire(fichier);
    expect(src).not.toMatch(/Input\.TextArea/);
    expect(src.match(/<ZoneTexte\b/g) || []).toHaveLength(n);
  });

  it('aucun Input.TextArea dans les composants du traitement des demandes', () => {
    const dossier = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'components', 'demandes');
    const fautifs = fs.readdirSync(dossier).filter((f) => f.endsWith('.tsx') && /Input\.TextArea/.test(fs.readFileSync(path.join(dossier, f), 'utf8')));
    expect(fautifs).toEqual([]);
  });

  it('la phrase n’est plus répétée dans l’aide du compte rendu de « Ma journée »', () => {
    expect(translations['journee.compte_rendu.aide'].fr).not.toMatch(/dict/i);
    expect(translations['journee.compte_rendu.aide'].nl).not.toMatch(/dicte/i);
  });
});

describe('affichage', () => {
  it('écran tactile : phrase au-dessus du champ, reliée au champ, sans faute d’accessibilité ; la valeur part avec le formulaire', async () => {
    remettre = tactile(true);
    let recu: { texte: string } | null = null;
    const { container } = render(<Formulaire onFinish={(v) => { recu = v; }} />);
    const aide = screen.getByText('Vous pouvez dicter : touchez le micro du clavier.');
    const champ = screen.getByLabelText('Compte rendu');
    expect(aide.compareDocumentPosition(champ) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(champ.getAttribute('aria-describedby')!.split(' ')).toEqual(['aide-existante', aide.closest('[data-aide-dictee]')!.id]);
    expect(aide.closest('[data-aide-dictee]')!.id).toBe(`${champ.id}-dictee`);
    expect(aide.closest('[data-aide-dictee]')!.querySelector('[aria-hidden]')).not.toBeNull();
    fireEvent.change(champ, { target: { value: 'Néon remplacé' } });
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer' }));
    await screen.findByDisplayValue('Néon remplacé');
    await new Promise((r) => setTimeout(r, 30));
    expect(recu).toEqual({ texte: 'Néon remplacé' });
    const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
  });

  it('en néerlandais', () => {
    remettre = tactile(true);
    render(<Formulaire lang="nl" />);
    expect(screen.getByText('U kunt dicteren: tik op de microfoon van het toetsenbord.')).toBeInTheDocument();
  });

  it('ordinateur (pointeur fin) : rien ne s’affiche et la description du champ reste celle d’origine', () => {
    remettre = tactile(false);
    render(<Formulaire />);
    expect(document.querySelector('[data-aide-dictee]')).toBeNull();
    expect(screen.getByLabelText('Compte rendu').getAttribute('aria-describedby')).toBe('aide-existante');
  });
});

describe('FAQ (DV-219)', () => {
  it.each([['mode d’emploi', aideGenerale], ['« Ma journée »', aideJournee]])('question sur la dictée dans %s, FR et NL', (_n, fiche) => {
    const q = fiche.faq.find((x) => /dicter/.test(x.q.fr));
    expect(q).toBeDefined();
    expect(q!.q.nl).toMatch(/dicteren/);
    for (const mot of ['Android', 'iPhone', 'Sans réseau', 'relisez']) expect(q!.a.fr).toContain(mot);
    for (const mot of ['Android', 'iPhone', 'Zonder netwerk', 'herlees']) expect(q!.a.nl).toContain(mot);
  });
});
